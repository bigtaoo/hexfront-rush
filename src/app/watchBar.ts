// The bar over a replay being watched on a local host, and the selected troop's panel under it
// (replayBar.ts makes it, watchCtl.ts is what it drives): play/pause, a tick back or on, a second,
// ten, any speed, a slider and a tick box to seek, the overlay, export; a click on the board selects
// the nearest troop and the panel reads out its state, as `npm run replay -- --unit` prints it;
// keys: space pauses, `.`/`,` a tick on/back, shift with them a second.

import { TICK_RATE } from '../sim/fixed';
import type { Replay } from '../sim/replay';
import { UNITS } from '../sim/rules';
import type { Game } from './game';
import { BOX, BTN, clock, el } from './replayDom';
import { downloadRecord, type ReplayRecord } from './replayStore';
import { BAR_SPEEDS, type Overlay, type WatchCtl } from './watchCtl';

/** The bar over a replay being watched, and the selected troop's panel under it. */
export class WatchBar {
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
  /** The bar has been hidden and nothing has shown it since. */
  private off = false;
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
      ctl.pick(p.x, p.y, Math.hypot(q.x - p.x, q.y - p.y)); // either way up (D186)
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
    if (!on) {
      // written once on the way out, not on every frame of every match that is not a replay
      if (this.off) return;
      this.off = true;
      this.root.style.display = 'none';
      this.info.style.display = 'none';
      this.shown = -2;
      return;
    }
    this.off = false;
    this.root.style.display = '';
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
    const p = e.unitDebug.unitPlan(u), tile = e.tiles[u.tile];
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
