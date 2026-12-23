// What the matches of all the stages say together: win = 1 / (1 + (loadout / even) ^ steep), one
// steepness for every stage and an even point for each stage and kind of map (its own, others).
// Maximum likelihood by Newton's steps; a little pull towards "the loadout is the recommended power"
// (as much as a handful of matches) keeps a stage won every time from running off.

import type { Row } from './eliteMatch';
import { ownMap } from './eliteMatch';

export interface Played {
  id: number;
  /** ln(loadout / recommended). */
  x: number;
  rows: readonly Row[];
}

export interface Fit {
  steep: number;
  /** ln(even loadout / recommended) by stage: on its own map, on others, and where the two together
   *  are won half the time. */
  own: number[];
  others: number[];
  even: number[];
}

const PULL = 1;
const logistic = (z: number): number => 1 / (1 + Math.exp(-z));

export function fit(played: readonly Played[], stages: number): Fit {
  // win ~ logistic(a[g] - steep * x), g = 2 * id + (0 own, 1 others)
  const a = new Array<number>(2 * stages).fill(0);
  let steep = 4;
  const cells = played.flatMap((p) => [true, false].map((own) => {
    const rows = p.rows.filter((r) => ownMap(r.i) === own);
    return { g: 2 * p.id + (own ? 0 : 1), x: p.x, n: rows.length, won: rows.reduce((s, r) => s + r.win, 0) };
  })).filter((c) => c.n);
  for (let round = 0; round < 60; round++) {
    a.forEach((_, g) => {
      let d = -PULL * a[g]!, dd = PULL;
      for (const c of cells) {
        if (c.g !== g) continue;
        const p = logistic(a[g]! - steep * c.x);
        d += c.won - c.n * p;
        dd += c.n * p * (1 - p);
      }
      a[g]! += d / dd;
    });
    let d = 0, dd = 1e-6;
    for (const c of cells) {
      const p = logistic(a[c.g]! - steep * c.x);
      d -= (c.won - c.n * p) * c.x;
      dd += c.n * p * (1 - p) * c.x ** 2;
    }
    steep = Math.max(1, Math.min(12, steep + d / dd));
  }
  const own = Array.from({ length: stages }, (_, id) => a[2 * id]! / steep), others = own.map((_, id) => a[2 * id + 1]! / steep);
  const even = own.map((o, id) => {
    let lo = Math.min(o, others[id]!), hi = Math.max(o, others[id]!);
    for (let k = 0; k < 40; k++) {
      const mid = (lo + hi) / 2;
      if (logistic(steep * (o - mid)) + logistic(steep * (others[id]! - mid)) > 1) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  });
  return { steep, own, others, even };
}

/** A share of `n` with its 95% interval (Wilson), in percent. */
export function share(won: number, n: number): { pct: number; lo: number; hi: number } {
  const z = 1.96, p = won / (n || 1), d = 1 + z * z / (n || 1), mid = (p + z * z / (2 * (n || 1))) / d;
  const half = (z * Math.sqrt((p * (1 - p)) / (n || 1) + z * z / (4 * (n || 1) ** 2))) / d;
  return { pct: 100 * p, lo: 100 * (mid - half), hi: 100 * (mid + half) };
}

export const median = (xs: readonly number[]): number => [...xs].sort((x, y) => x - y)[xs.length >> 1] ?? 0;
