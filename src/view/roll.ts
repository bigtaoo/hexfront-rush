// A number that rolls to its new value instead of jumping (hud.ts: the gold), eased and aged by
// the frame's dt (hudFx.ts).

import { easeOutCubic } from './ease';

/** How long a number takes to roll to a new value, seconds: the gold. */
export const ROLL_S = 0.25;
/** A value easing to its target over `dur` seconds (easeOutCubic): a number counting up or down
 *  to what it now is, a bar filling. A target set while it is still rolling starts a new roll from
 *  where it is drawn, so it never jumps backwards. */
export class Roll {
  /** The value as drawn. */
  v = 0;
  private from = 0;
  private to = 0;
  private t = 1;
  private live = false;
  constructor(private dur = ROLL_S) {}
  /** The value now true. `snap` (a new match, reduced motion, a fresh quest) lands on it at once. */
  set(target: number, snap = false): void {
    if (!this.live || snap) {
      this.live = true;
      this.from = this.to = this.v = target;
      this.t = 1;
      return;
    }
    if (target === this.to) return;
    this.from = this.v;
    this.to = target;
    this.t = 0;
  }
  tick(dt: number): number {
    if (this.t < 1 && dt > 0) {
      this.t = Math.min(1, this.t + dt / this.dur);
      this.v = this.t >= 1 ? this.to : this.from + (this.to - this.from) * easeOutCubic(this.t);
    }
    return this.v;
  }
  /** Still on its way. */
  get moving(): boolean {
    return this.t < 1;
  }
  get target(): number {
    return this.to;
  }
}
