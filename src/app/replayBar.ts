// The recordings (boot.ts makes the one Recordings): where every match is kept and, on a local host,
// the bar that drives a replay being watched (watchBar.ts, watchCtl.ts) while the debug overlay
// shows why a troop is where it is.
//
//   - every match goes to this browser's store (replayStore.ts) and, on the dev server, to its disk
//     (data/local-replays, server/replayDisk.ts); the web build on a portal keeps the browser's store
//     only, and the Playgama build none (rule 3.2.1: no IndexedDB, only the Bridge's storage, host.ts):
//     there the match being played is still recorded, for Hexfront.replay() and the replay upload
//   - a replay file dropped on the page plays
//   - the menu's "REC" button lists them (the browser's and the disk's): watch one, export it
//     (recordList.ts)
//   - ?replay=last | <id> | <url>  watches one on load; &tick=N seeks there paused, &unit=ID
//     selects a troop, &overlay=all|off picks the overlay
//   - while watching: the bar (play/pause, a tick back or on, a second, ten, any speed, a slider and
//     a tick box to seek, the overlay, export); a click on the board selects the nearest troop and
//     the panel under the bar reads out its state; keys: space pauses, `.`/`,` a tick on/back,
//     shift with them a second
//   - a replay from another engine version is refused with a notice that says which, not played
//     wrong (Game.watch); one that drifts from its own hashes while watched says so on the bar
//
// None of it is in the HTML: a portal page never builds it. It is plain DOM with inline styles
// (replayDom.ts), kept out of the game's panels.

import type { Replay } from '../sim/replay';
import { ENGINE_VERSION } from '../sim/rules';
import type { Game } from './game';
import { playgamaBuild } from './host';
import { RecordList } from './recordList';
import { BOX, DISK, el } from './replayDom';
import { readJsonFile, recordOf, replayFromJson, versionNote } from './replayFile';
import { idbStore, type RecordStore, type ReplayRecord } from './replayStore';
import { WatchBar } from './watchBar';
import { WatchCtl } from './watchCtl';

/** Recording sinks for every host; the replay bar, the list and `?replay=` on local hosts. The
 *  browser's store is left out where `portal` (the Playgama build) forbids writing IndexedDB. */
export class Recordings {
  readonly ctl: WatchCtl;
  readonly store: RecordStore | null;
  private toast: HTMLDivElement | null = null;
  /** The record each replay watched came in, for the bar's export. */
  private readonly known = new WeakMap<Replay, ReplayRecord>();

  constructor(
    private readonly g: Game,
    private readonly local: boolean,
    dev: boolean,
    portal = playgamaBuild(),
  ) {
    const store = (this.store = portal ? null : idbStore());
    if (store) g.recorder.sinks.push((r) => store.put(r));
    if (local && dev) {
      g.recorder.sinks.push((r) =>
        fetch(DISK, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(r) }).then((res) => {
          if (!res.ok) throw new Error(`disk ${res.status}`);
        }),
      );
    }
    g.recorder.listen(document, window);
    const ctl = (this.ctl = new WatchCtl(g));
    if (!local) return;

    const bar = new WatchBar(g, ctl, this.known);
    g.app.ticker.add(() => {
      ctl.sync();
      bar.update();
    }, undefined, 1); // before Game.frame draws, so the overlay is in step with the board
    new RecordList(g, this, dev);
    // a replay file dropped on the page plays (an exported record, Hexfront.replay() saved, a shelf file)
    document.addEventListener('dragover', (e) => e.preventDefault());
    document.addEventListener('drop', (e) => {
      e.preventDefault();
      const file = e.dataTransfer?.files[0];
      if (!file) return;
      void readJsonFile(file).then((j) => this.watchJson(j, file.name));
    });
    void this.fromUrl(dev);
  }

  notice(text: string, ms = 12000): void {
    console.warn(`[hexfront] ${text}`);
    if (!this.local) return;
    this.toast?.remove();
    const t = (this.toast = el('div', `${BOX}left:50%;top:12px;transform:translateX(-50%);max-width:min(90vw,720px);padding:10px 14px;border-color:#f59e0b;color:#fde68a;cursor:pointer;`, text));
    t.addEventListener('click', () => t.remove());
    document.body.append(t);
    setTimeout(() => t.remove(), ms);
  }

  /** Watches a replay, or says why not; `rec`, the record it came in, is what the bar exports. */
  watch(rep: Replay, rec?: ReplayRecord): boolean {
    if (rec) this.known.set(rep, rec);
    if (rep.v !== ENGINE_VERSION) {
      this.notice(versionNote(rep.v));
      return false;
    }
    if (!this.g.watch(rep)) return false;
    this.ctl.sync();
    return true;
  }

  /** Watches what a parsed JSON value holds (a record, a bare replay, a shelf document), keeping
   *  the record when it is one; `from` names it in the notice when it holds no replay. */
  watchJson(x: unknown, from: string): boolean {
    const rep = replayFromJson(x);
    if (!rep) {
      this.notice(`${from} holds no replay`);
      return false;
    }
    return this.watch(rep, recordOf(x, rep));
  }

  /** `?replay=` on load: watches the recording it names, at `&tick`, with `&unit` and `&overlay`. */
  private async fromUrl(dev: boolean): Promise<void> {
    const q = new URLSearchParams(location.search);
    const name = q.get('replay');
    if (!name) return;
    let got: unknown = null;
    try {
      got = await loadNamed(this.store, name, dev);
    } catch (err) {
      console.warn('[hexfront] ?replay', err);
    }
    if (!got) return this.notice(`?replay=${name}: no such recording`);
    if (!this.watchJson(got, `?replay=${name}`)) return;
    const ctl = this.ctl;
    const ov = q.get('overlay');
    if (ov === 'all' || ov === 'off' || ov === 'sel') ctl.overlay = ov;
    const tick = parseInt(q.get('tick') ?? '', 10);
    if (Number.isFinite(tick) || q.has('paused')) ctl.setPaused(true);
    if (Number.isFinite(tick)) ctl.seek(tick);
    const unit = parseInt(q.get('unit') ?? '', 10);
    if (unit > 0) ctl.select(unit);
    ctl.sync();
  }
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
