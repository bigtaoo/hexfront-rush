// Ways to grow: where a side's strength comes from. A build is a direction, not a size: `at(t)` is
// the side `t` steps along it (t = 0 the standard side), and sideOf() finds the step at which a
// power formula gives it the number asked for. Equal power out of different builds is how a
// formula is put to the test: if its weights are right, they meet at 50:50.

import { LoadoutDraft } from '../../../src/app/meta/core/loadoutDraft';
import { UNIT_KEYS, UNITS } from '../../../src/sim/rules';
import type { Side } from '../loadoutArg';

export type Build = (t: number) => Side;
export type Formula = (s: Side) => number;

const cap = (v: number, hi: number): number => Math.min(hi, Math.round(100 * v));
const all = (v: number): number[] => UNIT_KEYS.map(() => cap(v, 400));
/** The troops with a true flag at `v`, the rest standard. */
const some = (v: number, on: (i: number) => boolean): number[] => UNIT_KEYS.map((_, i) => (on(i) ? cap(v, 400) : 100));

/** Gold at the start, with the lead the game gives for it. */
const start = (more: number): Side => {
  const gold = 60 + Math.round(more), lead = LoadoutDraft.lead(gold);
  return lead > 0 ? { gold, lead } : { gold };
};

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
    tower: cap(1 + t, 400), guard: cap(1 + t, 400), ...start(50 * Math.min(1.2, t)),
  }),
  miner: (t) => ({ unitHp: all(1 + 0.6 * t), unitAtk: all(1 + 0.6 * t), income: cap(1 + 0.4 * t, 1000), ...start(100 * Math.min(1, t)) }),
  turtle: (t) => ({ unitHp: all(1 + 0.6 * t), unitAtk: all(1 + 0.4 * t), castle: cap(1 + 2 * t, 1000), tower: cap(1 + 2 * t, 400), guard: cap(1 + 2 * t, 400) }),
  raider: (t) => ({ unitHp: all(1 + 0.5 * t), unitAtk: all(1 + t), raze: cap(1 + t, 200) }),
};

/** Breakthroughs the way levels bring them, one troop a little after another: at +16%, +36% and
 *  +56% (levels 5, 10 and 15 at 4% a level). */
const broken = (t: number): number[] => UNIT_KEYS.map((_, i) => [0.16, 0.36, 0.56].filter((at) => t >= at + 0.015 * (i - 4.5)).length);
/** All thirty breakthroughs, one after another, by t = 0.3. */
const early = (t: number): number[] => UNIT_KEYS.map((_, i) => [0, 1, 2].filter((n) => t >= 0.01 * (10 * n + i + 1)).length);
const banner = (lv: number): Side => (lv >= 1 ? { relic: 1, relicLv: Math.min(10, Math.floor(lv)) } : {});

/** Ways with traits and relics in them (engine 44), next to the ones without. */
export const GROWN: Record<string, Build> = {
  ...BUILDS,
  /** Troops with their breakthroughs; and everything a player has, with them and the banner. */
  levels: (t) => ({ ...BUILDS.troops!(t), trait: broken(t) }),
  whole: (t) => ({ ...BUILDS.player!(t), trait: broken(t), ...banner(1 + 12 * t) }),
  /** The traits before anything else, then troops; the banner likewise; both. */
  traits: (t) => ({ ...BUILDS.troops!(Math.max(0, t - 0.3)), trait: early(t) }),
  banner: (t) => ({ ...BUILDS.troops!(Math.max(0, t - 0.1)), ...banner(100 * t) }),
  both: (t) => ({ ...BUILDS.troops!(Math.max(0, t - 0.4)), trait: early(t - 0.1), ...banner(100 * t) }),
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
