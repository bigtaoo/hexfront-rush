// Ways to grow: where a side's strength comes from. A build is a direction, not a size: `at(t)` is
// the side `t` steps along it (t = 0 the standard side), and sideOf() finds the step at which a
// power formula gives it the number asked for. Equal power out of different builds is how a
// formula is put to the test: if its weights are right, they meet at 50:50.

import { UNIT_KEYS, UNITS } from '../../../src/sim/rules';
import type { Side } from '../loadoutArg';

export type Build = (t: number) => Side;
export type Formula = (s: Side) => number;

const cap = (v: number, hi: number): number => Math.min(hi, Math.round(100 * v));
const all = (v: number): number[] => UNIT_KEYS.map(() => cap(v, 400));
/** The troops with a true flag at `v`, the rest standard. */
const some = (v: number, on: (i: number) => boolean): number[] => UNIT_KEYS.map((_, i) => (on(i) ? cap(v, 400) : 100));

const rarity = (i: number): number => UNITS[UNIT_KEYS[i]!].rarity;
const common = (i: number): boolean => rarity(i) === 0;
const rare = (i: number): boolean => rarity(i) === 1;
const epic = (i: number): boolean => rarity(i) >= 2;

export const BUILDS: Record<string, Build> = {
  troops: (t) => ({ unitHp: all(1 + t), unitAtk: all(1 + t) }),
  hp: (t) => ({ unitHp: all(1 + t) }),
  atk: (t) => ({ unitAtk: all(1 + t) }),
  common: (t) => ({ unitHp: some(1 + t, common), unitAtk: some(1 + t, common) }),
  rare: (t) => ({ unitHp: some(1 + t, rare), unitAtk: some(1 + t, rare) }),
  epic: (t) => ({ unitHp: some(1 + t, epic), unitAtk: some(1 + t, epic) }),
  /** Troops and every building together, the way the plan's four buildings and fifteen levels go. */
  player: (t) => ({
    unitHp: all(1 + 1.1 * t), unitAtk: all(1 + t), castle: cap(1 + t, 1000), income: cap(1 + 0.13 * t, 1000),
    tower: cap(1 + t, 400), guard: cap(1 + t, 400), gold: 60 + Math.round(50 * Math.min(1.2, t)),
  }),
  miner: (t) => ({ unitHp: all(1 + 0.6 * t), unitAtk: all(1 + 0.6 * t), income: cap(1 + 0.4 * t, 1000), gold: 60 + Math.round(100 * Math.min(1, t)) }),
  turtle: (t) => ({ unitHp: all(1 + 0.6 * t), unitAtk: all(1 + 0.4 * t), castle: cap(1 + 2 * t, 1000), tower: cap(1 + 2 * t, 400), guard: cap(1 + 2 * t, 400) }),
  raider: (t) => ({ unitHp: all(1 + 0.5 * t), unitAtk: all(1 + t), raze: cap(1 + t, 200) }),
};

/** The side of `build` whose power by `f` is `power`, to the nearest percent the channel can say,
 *  and then a percent on one troop after another until the number is met. */
export function sideOf(f: Formula, build: Build, power: number): Side {
  let lo = 0, hi = 4;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (f(build(mid)) < power) lo = mid;
    else hi = mid;
  }
  const s = build(lo);
  for (const list of [s.unitHp, s.unitAtk]) {
    for (let i = 0; list && i < list.length; i++) {
      if (list[i]! >= 400 || list[i] === 100) continue;
      list[i]!++;
      if (f(s) > power) list[i]!--;
    }
  }
  return s;
}
