// A top-bar badge's pop (hudTop.ts): it grows when its count goes up and dips when it goes down,
// aged by the frame's dt; with reduced motion on (motion.ts) it holds still.

import { popScale } from './hudFx';
import { reduceMotion } from './motion';

/** One side's pops: what it showed last and how long ago it last changed. */
export class Pop {
  last: number | null = null;
  age = Infinity;
  amp = 0;
  /** Takes the value now shown; sets a pop off when it changed. */
  see(v: number, up: number, down: number): void {
    if (this.last !== null && v !== this.last) {
      this.age = 0;
      this.amp = v > this.last ? up : down;
    }
    this.last = v;
  }
  tick(dt: number): number {
    this.age += Math.max(0, dt);
    return reduceMotion() ? 1 : popScale(this.age, this.amp);
  }
}
