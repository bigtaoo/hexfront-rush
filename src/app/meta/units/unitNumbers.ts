// What a loadout makes of a troop's standard numbers, as the board has them (sim/sidePower.ts): its hp
// is a whole number, while a blow carries the hundredths it could not deal over to the next. So a blow
// is told to a tenth here: cut to whole numbers, a level of the slinger's would look like nothing.

import { UNIT_KEYS, UNITS } from '../../../sim/rules';
import type { SideLoadout } from '../../../sim/setup';
import { pctOf } from '../../../sim/sidePower';

export interface UnitNumbers {
  hp: number;
  dmg: number;
  /** What one cast mends; 0 for everyone but the healer. */
  heal: number;
}

const tenth = (n: number, pct: number): number => Math.round((n * pct) / 10) / 10;

export function unitNumbers(u: number, by: SideLoadout): UnitNumbers {
  const { hp, dmg, heal } = UNITS[UNIT_KEYS[u]!], atk = by.unitAtk?.[u] ?? 100;
  return { hp: pctOf(hp, by.unitHp?.[u] ?? 100), dmg: tenth(dmg, atk), heal: tenth(heal, atk) };
}
