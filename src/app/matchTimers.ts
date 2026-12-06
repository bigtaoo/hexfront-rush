// The game's few short clocks, in seconds of the display: the menu's demo match standing finished
// (it holds DEMO_HOLD so its last blow reads, then a fresh one starts), the refused-buy slip and the
// gold pill's red rim (events.ts needGold), and the wait from a match's end to its results panel
// (events.ts sets it, longer when the end is loud). Game holds one (Game.timers) and steps it each
// frame the sim runs.

import { PHASE_END } from '../sim/rules';
import type { Game } from './game';

/** The menu's demo match holds this long once it is over, so its last blow reads. */
export const DEMO_HOLD = 2.5;

export class MatchTimers {
  /** The refused-buy slip is up for this much longer (a second tap inside it says it quietly). */
  needGoldT = 0;
  /** Seconds until the results panel comes up after the end; 0: none due. */
  pendingResult = 0;
  /** How long the menu's demo match has stood finished. */
  private demoEnd = 0;

  constructor(private readonly g: Game) {}

  /** A fresh match: nothing due. The slip and the rim fade on by themselves. */
  reset(): void {
    this.pendingResult = 0;
    this.demoEnd = 0;
  }

  /** Before the frame's ticks: the menu's demo match, once over, gives way to a fresh one after
   *  DEMO_HOLD (the castle has just fallen: the blow lands and the smoke clears first). */
  demo(dt: number): void {
    const g = this.g;
    if (g.mode !== 'demo' || g.eng.phase !== PHASE_END) return;
    this.demoEnd += dt;
    if (this.demoEnd >= DEMO_HOLD) g.newDemo();
  }

  /** After the frame's ticks: the slip and the rim run at the sim's pace (a replay at 4× fades
   *  them 4× as fast), the wait for the results at the display's. */
  update(dt: number, pace: number): void {
    const g = this.g;
    if (this.needGoldT > 0) this.needGoldT -= dt * pace;
    if (g.ui.goldFlash > 0) g.ui.goldFlash -= dt * pace;
    if (this.pendingResult > 0) {
      this.pendingResult -= dt;
      if (this.pendingResult <= 0 && g.state === 'match' && g.eng.result) g.showResult(g.eng.result);
    }
  }
}
