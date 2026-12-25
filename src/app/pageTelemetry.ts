// The page's own listeners for the funnel telemetry (telemetry.ts) and for performance_sample
// (perfSample.ts): the first tap and the page going to the background, with the screen each
// happened on, and the faults the frame times are reported with. boot.ts makes one for the game,
// and the frame loop calls frame() on every drawn frame and fault() on a fault it caught (that never
// reaches the window's error event: the frame loop catches it, faultGuard.ts). A frame of over a
// second goes out on its own as long_frame, with what the match was doing (stallWatch.ts, D188).
// It also hands Telemetry what it cannot see itself (D201–D206): the tiles each side holds, the
// save for the new player's firsts, the menu's clicks and the page coming back.

import { faultReport } from '../shared/faultReport';
import { FaultTele } from './faultTele';
import type { Game } from './game';
import { PerfSampler } from './perfSample';
import { playerFacts } from './playerFacts';
import { StallWatch } from './stallWatch';
import { TICK_RATE } from '../sim/fixed';
import { countSession, GAME_VERSION } from './telemetry';
import { enemyOf } from '../sim/rules';
import { MENU_TARGETS } from './funnel';
import { Milestones } from './milestones';

export class PageTelemetry {
  private readonly perf: PerfSampler;
  private readonly stall: StallWatch;

  constructor(
    private readonly g: Game,
    fps: () => number,
    /** The quality level's name (quality.ts LEVELS). */
    level: () => string,
    /** When the last atlas page went up to the GPU (ms on performance.now's clock, -1: none) and
     *  which (gpuWarm.ts): a stall soon after one is the GPU still at it (D345). */
    warmed: () => readonly [number, number] = () => [-1, -1],
    private readonly doc: Document = document,
    win: Window = window,
  ) {
    const perf = (this.perf = new PerfSampler((data) => g.platform.track('performance_sample', data), fps, GAME_VERSION));
    this.stall = new StallWatch((data) => g.platform.track('long_frame', data), () => {
      const eng = g.eng;
      const down = g.matchEvents.downAt;
      const [at, page] = warmed();
      return {
        match_sec: eng ? Math.round(eng.playedTicks() / TICK_RATE) : -1,
        since_bld_down_ms: down < 0 ? -1 : Math.round(performance.now() - down),
        since_warm_ms: at < 0 ? -1 : Math.round(performance.now() - at),
        warm_page: page,
        quality: level(),
        units: eng ? eng.units.filter((u) => u.alive).length : -1,
        mode: g.mode,
      };
    }, GAME_VERSION);
    new FaultTele((name, data) => g.platform.track(name, data), () => this.screen()).listen(win, faultReport, (kind) => perf.fault(kind));
    g.app.canvas.addEventListener('webglcontextlost', () => perf.fault('webgl_context_loss'));
    countSession(g.save);
    g.persist();
    g.tele.who = g.ads.tele.who = () => playerFacts(g.save);
    g.tele.tiles = () => {
      const t = g.eng?.team;
      const me = t?.[g.localTeam];
      const foe = t?.[enemyOf(g.localTeam)];
      return me && foe ? [me.tiles, foe.tiles] : null;
    };
    g.tele.milestones = new Milestones(g.save, () => g.persist(), (name, data) => g.platform.track(name, data));
    doc.getElementById('briefBack')?.addEventListener('click', () => g.tele.briefBack());
    doc.addEventListener('pointerdown', () => g.tele.tap(this.screen()), { capture: true, passive: true });
    doc.addEventListener('click', (e) => this.menuClick(e.target), { capture: true, passive: true });
    doc.addEventListener('visibilitychange', () => {
      if (!doc.hidden) return g.tele.shown(this.screen());
      perf.flush(performance.now());
      this.stall.gap();
      this.hidden();
    });
  }

  /** The screen the player is on, as the events name it. */
  screen(): string {
    const g = this.g;
    if (g.state !== 'match') return g.state;
    if (g.mode === 'watch') return 'replay';
    return g.pause.userPause ? 'pause' : 'match';
  }

  /** menu_click when `target` is (in) one of the menu's entrances. */
  menuClick(target: EventTarget | null): void {
    const id = target instanceof Element ? target.closest('button[id]')?.id : undefined;
    const name = id ? MENU_TARGETS[id] : undefined;
    if (name) this.g.tele.menu(name, this.screen(), this.g.save.sessions);
  }

  /** page_hidden for the game as it stands. */
  hidden(): void {
    this.g.tele.hidden(this.screen(), this.g.tut ? this.g.tut.step : -1, this.g.meta.home.where);
  }

  /** A drawn frame at `now`: it counts while a match is being played, by the player (not a replay),
   *  on a visible page, with nothing paused. */
  frame(now: number): void {
    const g = this.g;
    const active = g.state === 'match' && g.mode !== 'watch' && !g.paused && !this.doc.hidden;
    this.perf.frame(now, active);
    this.stall.frame(now, active);
  }

  /** A fault the frame loop caught. */
  fault(): void {
    this.perf.fault('js_error');
  }
}
