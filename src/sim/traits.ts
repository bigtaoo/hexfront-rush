// The numbers of what a player's growth adds beyond percentages (D480): each troop's trait at its
// three strengths, and the banner relic's squad. Texts that name a number read it from here, so
// they cannot drift from what the match does. What the numbers do is Traits (traitWork.ts).

import { ticks } from './fixed';
import type { UnitKey } from './rules';

/** The one number each troop's trait turns on, after one, two and three breakthroughs. */
export const TRAITS: Record<UnitKey, readonly [number, number, number]> = {
  /** Every how many-th troop of a militia barracks brings one more along. */
  militia: [5, 3, 2],
  /** The stone bounces to another enemy close by, for this percent of its damage; what is less than
   *  a whole point is kept for the next stone. */
  slinger: [8, 16, 24],
  /** How many blows after it takes the field a shield takes nothing from. */
  shield: [3, 6, 9],
  /** Every how many-th shot is two arrows. */
  bowman: [4, 3, 2],
  /** Each cast mends so many more hurt friends in reach. (More casts were worth nothing: a healer
   *  that goes on healing is a healer that does not fight.) */
  healer: [1, 2, 3],
  /** The enemy troops beside its target take this percent of the blow. */
  ogre: [30, 50, 70],
  /** How much wider its orb bursts, percent. */
  adept: [20, 40, 60],
  /** Broken, it lets out a militia with this percent of a militia's hp: a crew that wore the ram
   *  is a tough one. */
  breaker: [100, 200, 300],
  /** Falling, it deals this much to every enemy troop about it. */
  colossus: [60, 120, 180],
  /** The first time it falls it gets up again with this percent of its hp, past 100 the bigger for it,
   *  and the flames deal half of that hp to every enemy troop about it. */
  drake: [100, 150, 200],
};
/** The strongest a trait gets: one step for each breakthrough. */
export const TRAIT_MAX = 3;

/** A trait's number after `lv` breakthroughs: 0 without any. */
export const traitStep = (type: UnitKey, lv: number): number => (lv > 0 ? TRAITS[type][Math.min(lv, TRAIT_MAX) - 1]! : 0);

/** The relic the engine itself plays (SideLoadout.relic). The others work through the setup's and
 *  the loadout's own fields, so the engine must not act on their numbers too. */
export const BANNER = 1;
/** A squad comes with every full minute of play, and none at the start: troops that are there before
 *  the first card take ground so fast that the rival's comeback income (rules.ts comebackPct) pays
 *  them back in full, and the side with the banner won no more than without (docs/meta/engine-2.md). */
export const BANNER_EVERY = ticks(60);
/** Past this level the banner grows no further. */
export const BANNER_LV_MAX = 10;
/** Troops in the banner's squad: three, and one more at levels 4, 7 and 10; none at level 0. */
export const bannerCount = (lv: number): number => (lv < 1 ? 0 : 3 + Math.trunc((Math.min(lv, BANNER_LV_MAX) - 1) / 3));
/** The squad's hp, percent: 5 more for each level past the first, so every level gives something. */
export const bannerHp = (lv: number): number => 100 + 5 * Math.max(0, Math.min(lv, BANNER_LV_MAX) - 1);
