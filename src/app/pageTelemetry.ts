// The page's own listeners for the funnel telemetry (telemetry.ts) and for performance_sample
// (perfSample.ts): the first tap and the page going to the background, with the screen each
// happened on, and the faults the frame times are reported with. boot.ts makes one for the game,
// and the frame loop calls frame() on every drawn frame and fault() on a fault it caught (that never
// reaches the window's error event: the frame loop catches it, faultGuard.ts).

import type { Game } from './game';
import { PerfSampler } from './perfSample';
import { countSession, GAME_VERSION } from './telemetry';

export class PageTelemetry {
  private readonly perf: PerfSampler;

  constructor(
    private readonly g: Game,
    fps: () => number,
    private readonly doc: Document = document,
    win: Window = window,
  ) {
    const perf = (this.perf = new PerfSampler((data) => g.platform.track('performance_sample', data), fps, GAME_VERSION));
    win.addEventListener('error', () => perf.fault('js_error'));
    win.addEventListener('unhandledrejection', () => perf.fault('unhandled_rejection'));
    g.app.canvas.addEventListener('webglcontextlost', () => perf.fault('webgl_context_loss'));
    countSession(g.save);
    g.persist();
    doc.getElementById('briefBack')?.addEventListener('click', () => g.tele.briefBack());
    doc.addEventListener('pointerdown', () => g.tele.tap(this.screen()), { capture: true, passive: true });
    doc.addEventListener('visibilitychange', () => {
      if (!doc.hidden) return;
      perf.flush(performance.now());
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

  /** page_hidden for the game as it stands. */
  hidden(): void {
    this.g.tele.hidden(this.screen(), this.g.tut ? this.g.tut.step : -1);
  }

  /** A drawn frame at `now`: it counts while a match is being played, by the player (not a replay),
   *  on a visible page, with nothing paused. */
  frame(now: number): void {
    const g = this.g;
    this.perf.frame(now, g.state === 'match' && g.mode !== 'watch' && !g.paused && !this.doc.hidden);
  }

  /** A fault the frame loop caught. */
  fault(): void {
    this.perf.fault('js_error');
  }
}
