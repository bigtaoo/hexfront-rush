// Where everything came from and went to, by day: the simulation's books. Reports and the checks for
// bad cases read these and nothing else.

export interface Entry {
  day: number;
  /** What moved ('crowns', 'gems', 'card0' to 'card3' by rarity) and why ('match', 'idle'). */
  k: string;
  src: string;
  n: number;
}

export class Ledger {
  private readonly sums = new Map<string, number[]>();

  constructor(days: number) {
    this.days = days;
  }
  readonly days: number;

  /** `n` below 0: spent. */
  add(day: number, k: string, src: string, n: number): void {
    if (!n) return;
    const key = `${k}|${src}|${n > 0 ? 'in' : 'out'}`;
    let row = this.sums.get(key);
    if (!row) this.sums.set(key, (row = new Array<number>(this.days + 1).fill(0)));
    row[day]! += Math.abs(n);
  }

  /** The sum of a good over the days `from` to `to`, by source. */
  by(k: string, way: 'in' | 'out', from = 1, to = this.days): Map<string, number> {
    const out = new Map<string, number>();
    for (const [key, row] of this.sums) {
      const [good, src, w] = key.split('|');
      if (good !== k || w !== way) continue;
      const n = row.slice(from, to + 1).reduce((a, b) => a + b, 0);
      if (n > 0) out.set(src!, n);
    }
    return out;
  }

  total(k: string, way: 'in' | 'out', from = 1, to = this.days): number {
    return [...this.by(k, way, from, to).values()].reduce((a, b) => a + b, 0);
  }
}
