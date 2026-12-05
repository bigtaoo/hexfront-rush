// What a live Graphics was last drawn from, so it is redrawn only when that changes. Clearing a
// GraphicsContext and drawing it again marks it dirty, and Pixi then rebuilds its whole geometry
// (every rounded rect, gradient fill and outline) on the next render: the match HUD did that to
// five contexts every frame while nothing on them moved (2026-12-05: hud.ts, hudTop.ts, hudStatus.ts).
//
// A reading is the numbers a drawing depends on, in a fixed order: start(), add() each one, then
// changed() says whether any differs from the last reading. The numbers are compared exactly: the
// glides that move them (hudFx.ts glide) land on their target, so a still HUD reads the same.

export class DrawSig {
  private vals: number[] = [];
  private i = 0;
  private diff = true;

  /** Begins a reading. */
  start(): this {
    this.i = 0;
    this.diff = false;
    return this;
  }

  /** One number of the reading (a boolean as 0 or 1). */
  add(v: number | boolean): this {
    const n = typeof v === 'number' ? v : v ? 1 : 0;
    if (this.i >= this.vals.length) {
      this.vals.push(n);
      this.diff = true;
    } else if (!Object.is(this.vals[this.i], n)) {
      this.vals[this.i] = n;
      this.diff = true;
    }
    this.i++;
    return this;
  }

  /** Whether this reading differs from the last one (the first always does). */
  changed(): boolean {
    if (this.i !== this.vals.length) {
      this.vals.length = this.i;
      this.diff = true;
    }
    return this.diff;
  }

  /** Forgets the last reading, so the next one counts as changed. */
  reset(): void {
    this.vals.length = 0;
    this.diff = true;
  }
}
