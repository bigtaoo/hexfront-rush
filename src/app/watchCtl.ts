// Driving a replay being watched, for finding out what went wrong in a match (local hosts only;
// watchBar.ts is its buttons): pause, step a tick at a time, any speed, seek to any tick back or
// forth (replayCursor.ts), select a troop and see why it is where it is (view/debugLayer.ts: its
// route, its target, the crowd's push; with `all`, every push and the troops that stand stuck).
//
// While a replay is watched the engine carries a CrowdProbe (sim/unitDebug.ts), which the sim fills
// and never reads, and every tick is fed to a StandWatch (the rule of `npm run stuck`). Neither
// touches the state the hashes cover, so the replay plays as it was played (the cursor checks).

import type { Engine } from '../sim/engine';
import type { Replay } from '../sim/replay';
import { STAND_WIN, StandWatch } from '../sim/standWatch';
import { newProbe } from '../sim/unitDebug';
import type { Fx } from './events';
import type { Game } from './game';
import { ReplayCursor } from './replayCursor';

export type Overlay = 'off' | 'sel' | 'all';
export const BAR_SPEEDS = [0.25, 0.5, 1, 2, 4, 8, 16] as const;
/** Steps at most this long show their effects; longer ones jump. */
const VISUAL_STEP = 30;

export class WatchCtl {
  /** The speed it plays at when not paused. */
  speed = 1;
  overlay: Overlay = 'sel';
  cursor: ReplayCursor | null = null;
  private rep: Replay | null = null;
  private readonly probe = newProbe();
  private stand = new StandWatch();
  /** Where a seek is going (-1: none): the stuck watch only needs the last STAND_WIN ticks of it. */
  private seekTo = -1;

  constructor(private readonly g: Game) {
    g.onTick = (e) => this.ticked(e);
  }

  /** A replay is being watched. */
  get active(): boolean {
    return this.g.mode === 'watch' && !!this.g.watchMode.rep;
  }
  get replay(): Replay | null {
    return this.rep;
  }
  /** Paused is the game's watch speed at 0 (the HUD's speed button unpauses too). */
  get paused(): boolean {
    return this.active && this.g.watchMode.speed === 0;
  }
  get sel(): number {
    return this.g.renderer.debug.sel;
  }

  /** Once a frame: picks up a replay newly being watched, keeps the probe on its engine and the
   *  overlay in step. */
  sync(): void {
    const g = this.g, dbg = g.renderer.debug;
    if (!this.active) {
      dbg.on = false;
      if (this.rep) {
        this.rep = null;
        this.cursor = null;
        if (g.eng?.probe === this.probe) g.eng.probe = null;
      }
      return;
    }
    if (g.watchMode.rep !== this.rep) {
      this.rep = g.watchMode.rep;
      this.cursor = new ReplayCursor(g.watchMode.rep!);
      this.stand = new StandWatch();
      this.speed = g.watchMode.speed || 1;
      dbg.sel = 0;
      dbg.clearTrail();
    }
    if (g.watchMode.speed) this.speed = g.watchMode.speed;
    g.eng.probe = this.probe;
    dbg.on = this.overlay !== 'off';
    dbg.all = this.overlay === 'all';
    dbg.probe = this.probe;
    dbg.stuck = (id) => this.stand.stuckFor(id);
  }

  private ticked(e: Engine): void {
    if (!this.active || !this.cursor || this.g.watchMode.rep !== this.rep) return;
    this.cursor.note(e);
    // a long seek feeds only its last stretch: StandWatch and the trail start afresh at the gap
    if (this.seekTo < 0 || this.seekTo - e.tick <= STAND_WIN + 30) {
      this.stand.see(e);
      this.g.renderer.debug.noteTick(e);
    }
  }

  stuckFor(id: number): number {
    return this.stand.stuckFor(id);
  }

  setPaused(p: boolean): void {
    this.g.watchMode.setSpeed(p ? 0 : this.speed);
    // a paused frame draws the tick it stands on, not partway to the next
    if (p) this.g.loop.standOnTick();
  }

  setSpeed(s: number): void {
    const was = this.paused;
    this.speed = s;
    if (!was) this.g.watchMode.setSpeed(s);
  }

  /** `n` ticks on (paused after). */
  step(n: number): void {
    if (!this.active) return;
    this.setPaused(true);
    if (n < 0) return this.seek(this.g.eng.tick + n);
    this.runTo(this.g.eng.tick + n, n <= VISUAL_STEP ? 'visual' : 'none');
  }

  /** Straight to `tick` (clamped to the replay), keeping the pause as it is. */
  seek(tick: number): void {
    const g = this.g, rep = this.rep, cur = this.cursor;
    if (!this.active || !rep || !cur) return;
    const t = Math.max(0, Math.min(rep.endTick, Math.trunc(tick)));
    const e = cur.from(g.eng, t);
    if (e !== g.eng) this.install(e);
    this.runTo(t, t - g.eng.tick <= VISUAL_STEP ? 'visual' : 'none');
  }

  /** Watch `e` (the same match at another tick) in place of the engine on screen. */
  private install(e: Engine): void {
    const g = this.g;
    e.probe = this.probe;
    g.eng = e;
    g.stats.reset(e);
    g.timers.pendingResult = 0;
    g.renderer.resync(e);
    this.stand = new StandWatch();
    if (g.state === 'result') {
      g.state = 'match';
      g.show(null);
    }
  }

  private runTo(t: number, fx: Fx): void {
    const g = this.g;
    this.seekTo = t;
    try {
      while (g.eng.tick < t) {
        const cmds = g.source.take(g.eng.tick);
        if (!cmds) break;
        g.loop.simStep(cmds, fx);
      }
    } finally {
      this.seekTo = -1;
    }
    g.loop.standOnTick();
  }

  /** Select the troop nearest the world point (x, y), within `r` world units; 0 clears. */
  pick(x: number, y: number, r: number): number {
    let best = 0, bd = r * r;
    for (const u of this.g.eng.units) {
      if (!u.alive) continue;
      const d = (u.x - x) * (u.x - x) + (u.y - y) * (u.y - y);
      if (d <= bd) {
        bd = d;
        best = u.id;
      }
    }
    this.select(best);
    return best;
  }

  select(id: number): void {
    const dbg = this.g.renderer.debug;
    dbg.sel = id;
    dbg.clearTrail();
  }
}
