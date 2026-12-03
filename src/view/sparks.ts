// The sparks thrown off the top bar's tug-bar split while it moves (hudTop.ts). Aged by the
// frame's dt, like every effect of the bar (hudFx.ts).

/** A spark thrown off where the two sides of the tug bar meet. */
export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
}
/** The most sparks alive at once. */
export const SPARK_CAP = 14;
/** Sparks a second at full push (the split moving at a tenth of the bar a second). */
export const SPARK_RATE = 26;

/** The sparks off the split: thrown while it moves, toward the side giving ground, by quality
 *  (`mul` 0 throws none). Aged by dt, so a paused game neither throws nor ages any. */
export class Sparks {
  readonly list: Spark[] = [];
  private owed = 0;
  constructor(private rand: () => number = Math.random) {}

  /** `push`: how fast the split moves, bar widths a second (+ toward the rival's end). */
  update(dt: number, x: number, y: number, h: number, push: number, mul: number): void {
    if (dt <= 0) return;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const s = this.list[i]!;
      s.age += dt;
      if (s.age >= s.life) {
        this.list.splice(i, 1);
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 60 * dt;
      s.vx *= Math.exp(-3 * dt);
    }
    const k = Math.min(1, Math.abs(push) * 10);
    this.owed += k * SPARK_RATE * mul * dt;
    if (k === 0 || mul <= 0) this.owed = 0;
    const dir = Math.sign(push) || 1;
    while (this.owed >= 1) {
      this.owed -= 1;
      if (this.list.length >= SPARK_CAP) continue;
      const R = this.rand;
      this.list.push({
        x: x + (R() - 0.5) * h * 0.5,
        y: y + (R() - 0.5) * h * 0.8,
        vx: dir * (20 + R() * 45),
        vy: -(25 + R() * 40),
        age: 0,
        life: 0.25 + R() * 0.25,
      });
    }
  }
  clear(): void {
    this.list.length = 0;
    this.owed = 0;
  }
}
