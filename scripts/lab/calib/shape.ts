// Which power formula tells the winner best, on the random cases already played: the log odds of a
// match are taken as k x ln(power a / power b), k fitted for each formula. The higher the log
// likelihood the better; the ladder's lines want k at 6 or under (docs/meta/calib.md).
//   node --import ./scripts/tsResolve.mjs scripts/lab/calib/shape.ts

import { FORMULAS } from './formulas';
import { logit } from './logit';
import { RowStore } from './rowStore';
import { SUITES } from './suites';

const store = new RowStore();
for (const [name, f] of Object.entries(FORMULAS)) {
  const out: string[] = [];
  for (const which of ['low', 'high', '']) {
    const x: number[][] = [], wins: number[] = [];
    for (const c of SUITES.random!()) {
      if (which && c.name !== which) continue;
      for (const p of store.first(c)) {
        const { a, b } = c.sides(p[0]!.i);
        x.push([Math.log(f(a) / f(b))]);
        wins.push(p[0]!.win + p[1]!.win);
      }
    }
    const r = logit(x, wins);
    out.push(`${which || 'both'} k ${r.b[0]!.toFixed(2)} ±${(1.96 * r.se[0]!).toFixed(2)} ll ${r.ll.toFixed(1)}`);
  }
  console.log(`${name.padEnd(12)} ${out.join('   ')}`);
}
