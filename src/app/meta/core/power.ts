// A setup's strength as one whole number, read off the very numbers the match is played with (so it
// cannot promise what the match does not hold): the player's beside their name, a rival's on the
// versus screen, a stage's recommended one. The weights are economy/power.ts.

import { POWER } from './economy/power';
import { STD_GOLD, type MetaSide } from './loadoutDraft';

const SAYS = POWER.say.reduce((a, b) => a + b, 0);
const PARTS = ['castle', 'income', 'tower', 'guard', 'raze'] as const;

/** The troops' multiplier: each one's hp and damage by their shares, then the mean by its say. */
function troops(s: MetaSide): number {
  const { say, hpShare } = POWER;
  let sum = 0;
  say.forEach((w, i) => (sum += w * ((s.unitHp?.[i] ?? 100) / 100) ** hpShare * ((s.unitAtk?.[i] ?? 100) / 100) ** (1 - hpShare)));
  return sum / SAYS;
}

export const Power = {
  STANDARD: POWER.STANDARD,

  /** The power of a side (loadout.compile, RivalLoadout.forPower); the empty side is STANDARD. */
  of(s: MetaSide): number {
    const p = POWER;
    let share = troops(s) ** p.units;
    for (const k of PARTS) share *= ((s[k] ?? 100) / 100) ** p[k];
    const start = (p.gold10 * ((s.gold ?? STD_GOLD) - STD_GOLD)) / 10 + p.towers * (s.towers ?? 0)
      + ((s.barracks ?? -1) >= 0 ? p.barracks[s.barracks!]! : 0) + (s.relic ? p.relic * (s.relicLv ?? 1) : 0);
    return Math.max(1, Math.round(p.STANDARD * share * Math.exp(start)));
  },
};
