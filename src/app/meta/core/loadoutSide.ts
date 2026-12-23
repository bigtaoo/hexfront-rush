// The loadout channel's fields as the app writes them (META-PLAN.md section 3): what every meta
// system folds into, and all a match is told about them. sim/setup.ts SideSetup takes the same
// names; a field left out is its standard value there.

export interface LoadoutSide {
  /** Per troop, in UNIT_KEYS order: hp and damage, whole percent of the standard troop, 100-400. */
  unitHp?: number[];
  unitAtk?: number[];
  /** The watchtowers' damage, 100-400. */
  tower?: number;
  /** The castle guard's hp and damage, 100-400. */
  guard?: number;
  /** The damage every troop does to buildings, 100-200. */
  raze?: number;
  /** Per troop, in UNIT_KEYS order: how many breakthroughs it has had, 0-3; the sim gives it its
   *  trait at that strength (sim/traits.ts). */
  trait?: number[];
  /** The relic taken into the match (0: none) and its level. The sim plays number 1, the banner,
   *  itself; the others put what they do into the fields above and SideSetup's. */
  relic?: number;
  relicLv?: number;
  /** Tiles this side may lead by before the rival's comeback counts them, 0-20 (0: the rule as it is). */
  lead?: number;
}
