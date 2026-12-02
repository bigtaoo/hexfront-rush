// The recordings on a local host (boot.ts calls wireRecordings): where every match is kept, and the
// bar that drives a replay being watched (watchCtl.ts) while the debug overlay shows why a troop is
// where it is.
//
//   - every match goes to this browser's store (replayStore.ts) and, on the dev server, to its disk
//     (data/local-replays, server/replayDisk.ts); the web build on a portal keeps the browser's store
//     only, and the Playgama build none (rule 3.2.1: no IndexedDB, only the Bridge's storage, host.ts):
//     there the match being played is still recorded, for Hexfront.replay() and the replay upload
//   - a replay file dropped on the page plays
//   - the menu's "REC" button lists them (the browser's and the disk's): watch one, export it
//   - ?replay=last | <id> | <url>  watches one on load; &tick=N seeks there paused, &unit=ID
//     selects a troop, &overlay=all|off picks the overlay
//   - while watching: the bar (play/pause, a tick back or on, a second, ten, any speed, a slider and
//     a tick box to seek, the overlay, export); a click on the board selects the nearest troop and
//     the panel under the bar reads out its state; keys: space pauses, `.`/`,` a tick on/back,
//     shift with them a second
//   - a replay from another engine version is refused with a notice that says which, not played
//     wrong (Game.watch); one that drifts from its own hashes while watched says so on the bar
//
// None of it is in the HTML: a portal page never builds it. It is plain DOM with inline styles,
// kept out of the game's panels.

import { TICK_RATE } from '../sim/fixed';
import type { Replay } from '../sim/replay';
import { ENGINE_VERSION, UNITS } from '../sim/rules';
import { unitPlan } from '../sim/unitDebug';
import type { Game } from './game';
import { playgamaBuild } from './host';
import { readJsonFile, recordOf, replayFromJson, versionNote } from './replayFile';
import { downloadRecord, idbStore, type RecordMeta, type RecordStore, type ReplayRecord } from './replayStore';
import { BAR_SPEEDS, type Overlay, WatchCtl } from './watchCtl';

const DISK = '/__replays';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, css: string, text = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  e.style.cssText = css;
  if (text) e.textContent = text;
  return e;
};
const BOX = 'position:fixed;z-index:60;background:rgba(10,16,30,.92);color:#e5e7eb;font:12px/1.4 ui-monospace,Consolas,monospace;border:1px solid #334155;border-radius:6px;';
const BTN = 'background:#1e293b;color:#e5e7eb;border:1px solid #475569;border-radius:4px;padding:2px 7px;margin:0 2px;font:inherit;cursor:pointer;';
const clock = (t: number): string => {
  const s = Math.floor(t / TICK_RATE);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export interface Recordings {
  ctl: WatchCtl;
  store: RecordStore | null;
  /** Watches a replay, or says why not; `rec`, the record it came in, is what the bar exports. */
  watch(rep: Replay, rec?: ReplayRecord): boolean;
  /** Watches what a parsed JSON value holds (a record, a bare replay, a shelf document), keeping
   *  the record when it is one; `from` names it in the notice when it holds no replay. */
  watchJson(x: unknown, from: string): boolean;
  notice(text: string, ms?: number): void;
}

/** Recording sinks for every host; the replay bar, the list and `?replay=` on local hosts. The
 *  browser's store is left out where `portal` (the Playgama build) forbids writing IndexedDB. */
export function wireRecordings(g: Game, local: boolean, dev: boolean, portal = playgamaBuild()): Recordings {
  const store = portal ? null : idbStore();
  if (store) g.recorder.sinks.push((r) => store.put(r));
  if (local && dev) {
    g.recorder.sinks.push((r) =>
      fetch(DISK, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(r) }).then((res) => {
        if (!res.ok) throw new Error(`disk ${res.status}`);
      }),
    );
  }
  g.recorder.listen(document, window);
  const ctl = new WatchCtl(g);

  let toast: HTMLDivElement | null = null;
  const notice = (text: string, ms = 12000): void => {
    console.warn(`[hexfront] ${text}`);
    if (!local) return;
    toast?.remove();
    const t = (toast = el('div', `${BOX}left:50%;top:12px;transform:translateX(-50%);max-width:min(90vw,720px);padding:10px 14px;border-color:#f59e0b;color:#fde68a;cursor:pointer;`, text));
    t.addEventListener('click', () => t.remove());
    document.body.append(t);
    setTimeout(() => t.remove(), ms);
  };
  const known = new WeakMap<Replay, ReplayRecord>();
  const watch = (rep: Replay, rec?: ReplayRecord): boolean => {
    if (rec) known.set(rep, rec);
    if (rep.v !== ENGINE_VERSION) {
      notice(versionNote(rep.v));
      return false;
    }
    if (!g.watch(rep)) return false;
    ctl.sync();
    return true;
  };
  const watchJson = (x: unknown, from: string): boolean => {
    const rep = replayFromJson(x);
    if (!rep) {
      notice(`${from} holds no replay`);
      return false;
    }
    return watch(rep, recordOf(x, rep));
  };
  const out: Recordings = { ctl, store, watch, watchJson, notice };
  if (!local) return out;

  const bar = new Bar(g, ctl, known);
  g.app.ticker.add(() => {
    ctl.sync();
    bar.update();
  }, undefined, 1); // before Game.frame draws, so the overlay is in step with the board
  wireList(g, out, dev);
  // a replay file dropped on the page plays (an exported record, Hexfront.replay() saved, a shelf file)
  document.addEventListener('dragover', (e) => e.preventDefault());
  document.addEventListener('drop', (e) => {
    e.preventDefault();
    const file = e.dataTransfer?.files[0];
    if (!file) return;
    void readJsonFile(file).then((j) => watchJson(j, file.name));
  });
  void fromUrl(out, dev);
  return out;
}

/** The record or file `?replay=` names, as JSON (replayFromJson reads it). */
async function loadNamed(store: RecordStore | null, name: string, dev: boolean): Promise<unknown> {
  if (name === 'last') {
    const [mine] = (await store?.list().catch(() => [])) ?? [];
    if (mine) return store!.get(mine.id);
    if (!dev) return null;
    const [file] = (await (await fetch(DISK)).json()) as { name: string }[];
    name = file ? file.name : '';
    if (!name) return null;
  }
  const kept = await store?.get(name.replace(/\.json$/, '')).catch(() => null);
  if (kept) return kept;
  const url = /[/:]/.test(name) ? name : dev ? `${DISK}/${encodeURIComponent(name)}` : '';
  if (!url) return null;
  const res = await fetch(url);
  return res.ok ? ((await res.json()) as unknown) : null;
}

async function fromUrl(R: Recordings, dev: boolean): Promise<void> {
  const q = new URLSearchParams(location.search);
  const name = q.get('replay');
  if (!name) return;
  let got: unknown = null;
  try {
    got = await loadNamed(R.store, name, dev);
  } catch (err) {
    console.warn('[hexfront] ?replay', err);
  }
  if (!got) return R.notice(`?replay=${name}: no such recording`);
  if (!R.watchJson(got, `?replay=${name}`)) return;
  const ov = q.get('overlay');
  if (ov === 'all' || ov === 'off' || ov === 'sel') R.ctl.overlay = ov;
  const tick = parseInt(q.get('tick') ?? '', 10);
  if (Number.isFinite(tick) || q.has('paused')) R.ctl.setPaused(true);
  if (Number.isFinite(tick)) R.ctl.seek(tick);
  const unit = parseInt(q.get('unit') ?? '', 10);
  if (unit > 0) R.ctl.select(unit);
  R.ctl.sync();
}

/** The menu's list of recordings. */
function wireList(g: Game, R: Recordings, dev: boolean): void {
  const btn = el('button', `${BTN}position:fixed;z-index:60;left:8px;bottom:8px;opacity:.75;`, 'REC');
  btn.title = 'Recorded matches (local hosts only)';
  const panel = el('div', `${BOX}left:8px;bottom:40px;max-height:70vh;overflow:auto;padding:8px;display:none;min-width:340px;`);
  document.body.append(btn, panel);
  /** A row's action, its failure said on screen (the store or the dev server gone meanwhile). */
  const act = (what: string, fn: () => Promise<unknown>) => (): void =>
    void fn().catch((err: unknown) => R.notice(`${what}: ${err instanceof Error ? err.message : String(err)}`));
  const row = (label: string, meta: string, open: () => void, exp: () => void): HTMLDivElement => {
    const r = el('div', 'display:flex;gap:6px;align-items:center;padding:2px 0;border-bottom:1px solid #1e293b;');
    r.append(el('span', 'flex:1;white-space:nowrap;', label), el('span', 'color:#94a3b8;', meta));
    const w = el('button', BTN, '▶'), x = el('button', BTN, '⤓');
    w.title = 'watch';
    x.title = 'export';
    w.onclick = () => {
      panel.style.display = 'none';
      open();
    };
    x.onclick = exp;
    r.append(w, x);
    return r;
  };
  const fill = async (): Promise<void> => {
    panel.replaceChildren(el('div', 'color:#94a3b8;margin-bottom:4px;', `this browser (engine v${ENGINE_VERSION})`));
    const mine: RecordMeta[] = (await R.store?.list().catch(() => [])) ?? [];
    if (!mine.length) panel.append(el('div', 'color:#64748b;', 'none yet: play a match'));
    for (const m of mine) {
      const meta = `${m.mode} ${m.end} ${clock(m.ticks)}${m.v !== ENGINE_VERSION ? ` v${m.v}!` : ''}`;
      const get = async (): Promise<ReplayRecord> => {
        const r = await R.store!.get(m.id);
        if (!r) throw new Error('no longer in this browser');
        return r;
      };
      panel.append(
        row(
          `${m.id.slice(4, 13)} ${m.label}`,
          meta,
          act(m.id, async () => R.watchJson(await get(), m.id)),
          act(m.id, async () => downloadRecord(await get())),
        ),
      );
    }
    if (!dev) return;
    panel.append(el('div', 'color:#94a3b8;margin:8px 0 4px;', 'dev server disk (data/local-replays)'));
    try {
      const files = ((await (await fetch(DISK)).json()) as { name: string; size: number }[]).slice(0, 30);
      for (const f of files) {
        const url = `${DISK}/${encodeURIComponent(f.name)}`;
        panel.append(
          row(
            f.name.replace(/\.json$/, ''),
            `${Math.ceil(f.size / 1024)} kB`,
            act(f.name, async () => {
              const res = await fetch(url);
              if (!res.ok) throw new Error(`disk ${res.status}`);
              R.watchJson(await res.json(), f.name);
            }),
            () => window.open(url, '_blank'),
          ),
        );
      }
    } catch {
      panel.append(el('div', 'color:#64748b;', 'no disk (not the dev server?)'));
    }
  };
  btn.onclick = () => {
    const open = panel.style.display === 'none';
    panel.style.display = open ? 'block' : 'none';
    if (open) void fill();
  };
  g.app.ticker.add(() => {
    const show = g.state === 'menu';
    btn.style.display = show ? '' : 'none';
    if (!show) panel.style.display = 'none';
  });
}

/** The bar over a replay being watched, and the selected troop's panel under it. */
class Bar {
  private readonly root = el('div', `${BOX}left:8px;top:8px;padding:6px;display:none;max-width:calc(100vw - 16px);`);
  private readonly info = el('pre', `${BOX}left:8px;top:84px;margin:0;padding:6px 8px;display:none;white-space:pre;pointer-events:none;`);
  private readonly play = el('button', BTN);
  private readonly speed = el('select', BTN);
  private readonly ov = el('select', BTN);
  private readonly slider = el('input', 'width:100%;margin:4px 0 0;');
  private readonly tickIn = el('input', `${BTN}width:64px;`);
  private readonly label = el('span', 'margin-left:6px;');
  private readonly warn = el('span', 'margin-left:8px;color:#f87171;');
  private shown = -2;
  private infoKey = '';
  private down: { x: number; y: number } | null = null;

  constructor(
    private readonly g: Game,
    private readonly ctl: WatchCtl,
    private readonly known: WeakMap<Replay, ReplayRecord>,
  ) {
    const b = (text: string, title: string, fn: () => void): HTMLButtonElement => {
      const x = el('button', BTN, text);
      x.title = title;
      x.onclick = (e) => {
        e.stopPropagation();
        x.blur(); // else Space, the pause key, would press it again
        fn();
      };
      return x;
    };
    const s = TICK_RATE;
    this.play.onclick = (e) => {
      e.stopPropagation();
      this.play.blur();
      ctl.setPaused(!ctl.paused);
    };
    for (const v of BAR_SPEEDS) this.speed.append(new Option(`${v}×`, String(v)));
    this.speed.onchange = () => ctl.setSpeed(Number(this.speed.value));
    for (const v of ['off', 'sel', 'all'] as const) this.ov.append(new Option(`overlay: ${v}`, v));
    this.ov.onchange = () => {
      ctl.overlay = this.ov.value as Overlay;
      ctl.sync();
    };
    this.slider.type = 'range';
    this.slider.min = '0';
    this.slider.oninput = () => ctl.seek(Number(this.slider.value));
    this.tickIn.type = 'number';
    this.tickIn.min = '0';
    this.tickIn.title = 'tick (Enter seeks)';
    this.tickIn.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') ctl.seek(Number(this.tickIn.value));
    };
    const row = el('div', 'display:flex;align-items:center;flex-wrap:wrap;gap:2px;');
    row.append(
      b('-1s', 'a second back', () => ctl.step(-s)),
      b('-1t', 'a tick back (,)', () => ctl.step(-1)),
      this.play,
      b('+1t', 'a tick on (.)', () => ctl.step(1)),
      b('+1s', 'a second on', () => ctl.step(s)),
      b('+10s', 'ten seconds on', () => ctl.step(10 * s)),
      this.speed,
      this.tickIn,
      this.ov,
      b('⤓', 'export this replay as a record', () => this.export()),
      this.label,
      this.warn,
    );
    this.root.append(row, this.slider);
    for (const ev of ['pointerdown', 'pointerup', 'wheel', 'click'] as const) this.root.addEventListener(ev, (e) => e.stopPropagation());
    document.body.append(this.root, this.info);

    const cv = g.app.canvas;
    cv.addEventListener('pointerdown', (e) => {
      this.down = { x: e.clientX, y: e.clientY };
    });
    cv.addEventListener('pointerup', (e) => {
      const d = this.down;
      this.down = null;
      if (!ctl.active || !d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) return;
      const rect = cv.getBoundingClientRect();
      const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
      const p = g.renderer.screenToWorld(sx, sy), q = g.renderer.screenToWorld(sx + 30, sy);
      ctl.pick(p.x, p.y, Math.abs(q.x - p.x));
    });
    // Captured, and kept from going on: controls.ts listens on window too, and its Space toggles
    // the overview (canLook holds while watching), so one press would pause and swing the camera.
    window.addEventListener(
      'keydown',
      (e) => {
        if (!ctl.active || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
        const n = e.shiftKey ? s : 1;
        if (e.key === ' ') {
          if (!e.repeat) ctl.setPaused(!ctl.paused);
        } else if (e.key === '.' || e.key === '>') ctl.step(n);
        else if (e.key === ',' || e.key === '<') ctl.step(-n);
        else return;
        e.preventDefault();
        e.stopImmediatePropagation();
      },
      true,
    );
  }

  private export(): void {
    const rep = this.ctl.replay;
    if (!rep) return;
    const rec = this.known.get(rep);
    if (rec) return downloadRecord(rec);
    const at = Date.now();
    downloadRecord({ kind: 'hexfront-replay', id: `watched-${at}`, at, build: 'watched', mode: 'solo', label: 'watched', team: 0, end: 'quit', replay: rep });
  }

  update(): void {
    const { g, ctl } = this;
    const on = ctl.active;
    this.root.style.display = on ? '' : 'none';
    if (!on) {
      this.info.style.display = 'none';
      this.shown = -2;
      return;
    }
    const rep = ctl.replay!, t = g.eng.tick;
    this.play.textContent = ctl.paused ? '▶' : '❚❚';
    this.speed.value = String(ctl.speed);
    this.ov.value = ctl.overlay;
    if (this.shown !== t) {
      this.shown = t;
      this.slider.max = String(rep.endTick);
      this.slider.value = String(t);
      if (document.activeElement !== this.tickIn) this.tickIn.value = String(t);
      this.label.textContent = `t ${t}/${rep.endTick}  ${clock(t)}/${clock(rep.endTick)}`;
      const dv = ctl.cursor?.diverged ?? -1;
      this.warn.textContent = dv >= 0 ? `⚠ hash differs from the recording at t ${dv}: not what was played` : '';
    }
    this.drawInfo();
  }

  /** The selected troop's state, as `npm run replay -- --unit` prints it. */
  private drawInfo(): void {
    const { g, ctl } = this, e = g.eng, id = ctl.sel;
    const u = id ? e.units.find((x) => x.id === id) : undefined;
    const key = `${id}:${e.tick}:${u?.alive}`;
    if (key === this.infoKey) return;
    this.infoKey = key;
    if (!id) {
      this.info.style.display = 'none';
      return;
    }
    this.info.style.display = '';
    if (!u || !u.alive) {
      this.info.textContent = `#${id}: ${u ? 'dead' : 'not on the field'} at t ${e.tick}`;
      return;
    }
    const p = unitPlan(e, u), tile = e.tiles[u.tile];
    const at = (i: number): string => (i >= 0 && e.tiles[i] ? `${e.tiles[i]!.c},${e.tiles[i]!.r}` : '-');
    const pr = e.probe && e.probe.tick === e.tick - 1 ? e.probe.push.get(u.id) : undefined;
    const v = (a?: [number, number]): string => (a ? `${a[0]},${a[1]}` : '-');
    const stuck = ctl.stuckFor(u.id);
    this.info.textContent = [
      `#${u.id} ${u.type} team ${u.team}  hp ${u.hp}/${u.maxhp}  speed ${UNITS[u.type].speed}/t`,
      `pos ${u.x},${u.y}  tile ${tile ? `${tile.c},${tile.r}` : '-'}${p.offGrid ? '  OFF GRID' : ''}`,
      `doing ${p.doing}  tgt ${p.tgt || '-'}  dist ${p.tgtDist}  reach ${p.reach}`,
      `step ${at(p.step)}  route ${p.route.length ? p.route.slice(0, 8).map(at).join(' ') + (p.route.length > 8 ? ' …' : '') : '-'}`,
      `push walk ${v(pr?.walk)}  raw ${v(pr?.raw)}  cap ${v(pr?.cap)}  got ${v(pr?.got)}`,
      stuck ? `STUCK ${stuck} ticks` : '',
    ].filter(Boolean).join('\n');
  }
}
