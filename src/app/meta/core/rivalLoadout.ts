// A rival of a given strength (the arena's, the expedition's, an elite stage's): the same kind of
// side the player's own build compiles into, so the two meet on the same road and are measured by
// the same Power. Where its strength sits follows its style, and which troops it is best at
// follows the seed: two rivals of one power are not one rival.

import { Prng } from '../../../sim/prng';
import type { MetaSide } from './loadoutDraft';
import { UNITS_N } from './metaState';
import { Power } from './power';

/** How a rival's buildings grow with its strength, by ai.ts AI_STYLES index (balanced, builder,
 *  warlord, turtle, gambler): each part's multiplier is the rival's power, over the standard
 *  side's, to this. What is then missing is its troops'. */
const LEAN: readonly { castle: number; income: number; tower: number; guard: number; raze: number }[] = [
  { castle: 0.7, income: 0.12, tower: 0.7, guard: 0.8, raze: 0.15 },
  { castle: 0.7, income: 0.25, tower: 0.9, guard: 0.7, raze: 0.05 },
  { castle: 0.4, income: 0.08, tower: 0.3, guard: 0.5, raze: 0.4 },
  { castle: 1.2, income: 0.08, tower: 1.2, guard: 1.2, raze: 0 },
  { castle: 0.5, income: 0.2, tower: 0.5, guard: 0.5, raze: 0.25 },
];
export const RIVAL_STYLES = LEAN.length;
/** How far a troop's own multiplier strays from the rival's average, of what it has over 100. */
const STRAY = 0.35;
/** The income's floor for a rival weaker than the standard side. */
const FLOOR = 50;
const TOP = 400;

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, Math.round(v)));

/** Below the standard side the troops cannot go (loadoutSide.ts), and a castle of less hp is not
 *  felt: the weakness is the income's, to FLOOR and no further. */
function weak(power: number): MetaSide {
  let income = 100;
  while (income > FLOOR && Power.of({ income }) > power) income--;
  return income === 100 ? {} : { income };
}

export const RivalLoadout = {
  /** A side of `power` (Power's number; the standard side is 1000) in `style`, the same for the
   *  same three. Exact to a point or two from 1000 to 12000, past the strongest of a full build's
   *  rivals; below 1000 to five, a percent of income being ten points. */
  forPower(power: number, style: number, seed: number): MetaSide {
    const p = power / Power.STANDARD, st = clamp(style, 0, RIVAL_STYLES - 1);
    if (p <= 1) return { ...weak(power), style: st };
    const lean = LEAN[st]!, rng = new Prng(seed);
    const part = (e: number, hi = TOP): number => clamp(100 * p ** e, 100, hi);
    const side: MetaSide = { style: st };
    for (const k of ['castle', 'income', 'tower', 'guard', 'raze'] as const) {
      const v = part(lean[k], k === 'raze' ? 200 : TOP);
      if (v !== 100) side[k] = v; // standard is left out, as everywhere
    }
    const stray = Array.from({ length: 2 * UNITS_N }, () => 1 + (STRAY * (rng.int(201) - 100)) / 100);
    const troops = (over: number): MetaSide => {
      const row = (from: number): number[] => Array.from({ length: UNITS_N }, (_, i) => clamp(100 + over * stray[from + i]!, 100, TOP));
      return { ...side, unitHp: row(0), unitAtk: row(UNITS_N) };
    };
    // as much over 100 as the power asks for, halved down to; the most that is not over it
    let lo = 0, hi = 2 * TOP;
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      if (Power.of(troops(mid)) <= power) lo = mid;
      else hi = mid;
    }
    const best = troops(lo);
    // a percent on every troop at once is a few points: the last of them go on one troop at a time,
    // and one that would be too much for what is left is passed over for a smaller
    for (let i = 0; i < 2 * UNITS_N && Power.of(best) < power; i++) {
      const row = i % 2 ? best.unitAtk! : best.unitHp!, u = i >> 1, was = row[u]!;
      row[u] = Math.min(TOP, was + 1);
      if (Power.of(best) > power) row[u] = was;
    }
    return best;
  },
};
