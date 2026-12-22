// A rival of a given strength (the arena's, the expedition's, an elite stage's): the same kind of
// side the player's own build compiles into, so the two meet on the same road and are measured by
// the same Power. Where its strength sits follows its style, and which troops it is best at
// follows the seed: two rivals of one power are not one rival.

import { Prng } from '../../../sim/prng';
import { POWER } from './economy/power';
import type { MetaSide } from './loadoutDraft';
import { UNITS_N } from './metaState';
import { Power } from './power';

/** How a rival's strength is spread, by ai.ts AI_STYLES index (balanced, builder, warlord, turtle,
 *  gambler); each line adds up to 1. */
const SPREAD: readonly { units: number; castle: number; income: number; tower: number; guard: number; raze: number }[] = [
  { units: 0.74, castle: 0.06, income: 0.08, tower: 0.04, guard: 0.04, raze: 0.04 },
  { units: 0.68, castle: 0.06, income: 0.14, tower: 0.06, guard: 0.04, raze: 0.02 },
  { units: 0.82, castle: 0.03, income: 0.06, tower: 0.01, guard: 0.02, raze: 0.06 },
  { units: 0.66, castle: 0.12, income: 0.05, tower: 0.08, guard: 0.08, raze: 0.01 },
  { units: 0.76, castle: 0.04, income: 0.12, tower: 0.02, guard: 0.02, raze: 0.04 },
];
export const RIVAL_STYLES = SPREAD.length;
/** How far a troop's own multiplier strays from the rival's average, of what it has over 100. */
const STRAY = 0.35;
/** The castle's, the income's and the gold's floor for a rival weaker than the standard side. */
const FLOOR = 50;

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, Math.round(v)));

/** Below the standard side the troops cannot go (loadoutSide.ts): the weakness is the castle's hp
 *  and the income's, to FLOOR and no further. */
function weak(short: number): MetaSide {
  const v = clamp(100 * (1 - short / (POWER.castle + POWER.income)), FLOOR, 100);
  return v === 100 ? {} : { castle: v, income: v };
}

export const RivalLoadout = {
  /** A side of `power` (Power's number; the standard side is 1000) in `style`, the same for the
   *  same three. Exact to a point or two from 920 to 3500; past that
   *  the troops are at the channel's own bound (400%), and it falls short by more and more. */
  forPower(power: number, style: number, seed: number): MetaSide {
    const over = power / Power.STANDARD - 1;
    const st = clamp(style, 0, RIVAL_STYLES - 1);
    if (over <= 0) return { ...weak(-over), style: st };
    const s = SPREAD[st]!, rng = new Prng(seed);
    const part = (share: number, weight: number, hi = 400): number => clamp(100 * (1 + (over * share) / weight), 100, hi);
    const side: MetaSide = {
      style: st,
      castle: part(s.castle, POWER.castle), income: part(s.income, POWER.income),
      tower: part(s.tower, POWER.tower), guard: part(s.guard, POWER.guard), raze: part(s.raze, POWER.raze, 200),
    };
    const base = (100 * over * s.units) / POWER.units;
    const troop = (): number => clamp(100 + base * (1 + (STRAY * (rng.int(201) - 100)) / 100), 100, 400);
    side.unitHp = Array.from({ length: UNITS_N }, troop);
    side.unitAtk = Array.from({ length: UNITS_N }, troop);
    // the straying and the rounding are made good a percent at a time, going round the troops
    for (let i = 0, still = 0; still < 2 * UNITS_N; i++) {
      const off = power - Power.of(side), row = i % 2 ? side.unitAtk : side.unitHp, u = (i >> 1) % UNITS_N;
      const next = clamp(row[u]! + Math.sign(off), 100, 400);
      if (!off || next === row[u]) still = off ? still + 1 : 2 * UNITS_N;
      else {
        row[u] = next;
        still = 0;
      }
      if (i > 20000) break;
    }
    return side;
  },
};
