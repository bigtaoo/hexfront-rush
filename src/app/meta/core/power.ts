// A setup's strength as one whole number, read off the very numbers the match is played with (so it
// cannot promise what the match does not hold): the player's beside their name, a rival's on the
// versus screen, a stage's recommended one. The weights are economy/power.ts.

import { UNIT_KEYS, UNITS } from '../../../sim/rules';
import { POWER } from './economy/power';
import { STD_GOLD, type MetaSide } from './loadoutDraft';

const SAY: readonly number[] = UNIT_KEYS.map((k) => POWER.rarity[UNITS[k].rarity]!);
const SAYS = SAY.reduce((a, b) => a + b, 0);

/** The troops' multiplier: hp and damage are worth the same, so a troop is their geometric mean. */
function troops(s: MetaSide): number {
  let sum = 0;
  SAY.forEach((w, i) => (sum += w * Math.sqrt((s.unitHp?.[i] ?? 100) * (s.unitAtk?.[i] ?? 100))));
  return sum / SAYS / 100;
}

const more = (v: number | undefined): number => (v ?? 100) / 100 - 1;

export const Power = {
  STANDARD: POWER.STANDARD,

  /** The power of a side (loadout.compile, RivalLoadout.forPower); the empty side is STANDARD. */
  of(s: MetaSide): number {
    const p = POWER;
    const share = 1 + p.units * (troops(s) - 1)
      + p.castle * more(s.castle) + p.income * more(s.income) + p.tower * more(s.tower) + p.guard * more(s.guard) + p.raze * more(s.raze)
      + (p.gold10 * ((s.gold ?? STD_GOLD) - STD_GOLD)) / 10 + p.towers * (s.towers ?? 0)
      + ((s.barracks ?? -1) >= 0 ? p.barracks[s.barracks!]! : 0) + (s.relic ? p.relic * (s.relicLv ?? 1) : 0);
    return Math.max(1, Math.round(p.STANDARD * share));
  },
};
