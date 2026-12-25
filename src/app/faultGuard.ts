// A frame that throws (after Potion Siege's game/faultGuard.ts): one bad frame must never leave a
// frozen canvas. Game holds one (Game.fault), built with its way back to the menu; the frame loop
// hands it each fault (handle). Each fault says whether to report it (once per REPORT_GAP_MS) and
// what to do (decide): recover (end what was running and put the menu up afresh), wait (a recovery
// just ran, give its screen a moment), or, once recoveries stop helping (STRIKES of them inside
// STRIKE_MS), restart the page. Where it cannot restart (it restarted a moment ago and the fault
// came back: restartMark.ts, which also says where the mark is kept), it rests for STRIKE_MS and
// then recovers again, so a fault on every frame never turns into a reload loop.

import { faultReport } from '../shared/faultReport';
import { faultDetail } from './faultText';
import { RestartMark } from './restartMark';

export const REPORT_GAP_MS = 30_000;
export const RECOVER_GAP_MS = 1_000;
export const STRIKES = 4;
export const STRIKE_MS = 20_000;

export type FaultAction = 'recover' | 'wait' | 'restart';

export class FaultGuard {
  private reported = -Infinity;
  private recoveries: number[] = [];
  private restUntil = -Infinity;

  constructor(
    /** Ends whatever ran and puts the menu up afresh. */
    private readonly recover: () => void,
    private readonly now: () => number = Date.now,
    private readonly restarts: RestartMark = new RestartMark(),
  ) {}

  /** A frame threw: reports it when decide() says so, then waits, recovers or reloads the page,
   *  noting the restart first. Never throws itself. */
  handle(err: unknown): void {
    const { report, act } = this.decide();
    if (report) {
      console.error(err);
      faultReport.report('frame', faultDetail(err));
    }
    if (act === 'wait') return;
    if (act === 'restart') {
      this.restarts.mark(this.now());
      location.reload();
      return;
    }
    try {
      this.recover();
    } catch (again) {
      console.error(again);
    }
  }

  /** What this fault calls for, and whether to report it. */
  decide(): { report: boolean; act: FaultAction } {
    const t = this.now();
    const report = t - this.reported >= REPORT_GAP_MS;
    if (report) this.reported = t;
    const last = this.recoveries[this.recoveries.length - 1] ?? -Infinity;
    if (t < this.restUntil || t - last < RECOVER_GAP_MS) return { report, act: 'wait' };
    this.recoveries = [...this.recoveries.filter((at) => t - at < STRIKE_MS), t];
    if (this.recoveries.length < STRIKES) return { report, act: 'recover' };
    this.recoveries = [];
    if (!this.restarts.lately(t)) return { report, act: 'restart' };
    this.restUntil = t + STRIKE_MS;
    return { report, act: 'wait' };
  }
}
