// What a building brings at a level, read off its table (core/economy/city.ts): so much for every
// level after the first, and something of its own from the levels in `steps` on. The match is
// set up from here; what the pages say of a level is read off the finished side (city.ts, played), so
// they cannot promise what a match does not get.

import { CITY_ECONOMY as E } from '../core/economy/city';
import type { Building } from '../core/metaState';

export interface Gain {
  /** Percent, all its levels together; may be a fraction, which a match rounds (city.ts, played). */
  level: number;
  /** What the last step reached brings; `NONE` of the building before there is any. */
  step: number;
}

export interface Milestone {
  /** The level it comes with. */
  at: number;
  value: number;
}

const EACH: Readonly<Record<Building, number>> = { castle: E.castle.hp, mine: E.mine.income, tower: E.tower.dmg, barracks: E.barracks.hp };
const STEP: Readonly<Record<Building, readonly number[]>> = { castle: E.castle.guard, mine: E.mine.gold, tower: E.tower.towers, barracks: E.barracks.rarity };
/** What a step's value is while it brings nothing: a barracks of rarity 0 is one already. */
export const NONE: Readonly<Record<Building, number>> = { castle: 0, mine: 0, tower: 0, barracks: -1 };

/** Percent for a single level of `b`. */
export const each = (b: Building): number => EACH[b];

export function gainOf(b: Building, lv: number): Gain {
  const reached = E.steps.filter((at) => lv >= at).length;
  // a sum of tenths is a hair off a tenth: 0.4 * 3 is 1.2000000000000002
  return { level: Math.round(EACH[b] * (lv - 1) * 1000) / 1000, step: STEP[b][reached - 1] ?? NONE[b] };
}

/** The steps of `b` that bring something; one that leaves everything as it was is none. */
export function milestones(b: Building): Milestone[] {
  return E.steps
    .map((at, i) => ({ at, value: STEP[b][i] ?? NONE[b] }))
    .filter(({ value }, i, all) => value !== (all[i - 1]?.value ?? NONE[b]));
}

/** The first of them above level `lv`; null when there is none left. */
export const nextMilestone = (b: Building, lv: number): Milestone | null => milestones(b).find((m) => m.at > lv) ?? null;
