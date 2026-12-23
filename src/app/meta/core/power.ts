// A setup's strength as one whole number, read off the very numbers the match is played with (so it
// cannot promise what the match does not hold): the player's beside their name, a rival's on the
// versus screen, a stage's recommended one. The weights are economy/power.ts.

import { BANNER, BANNER_LV_MAX } from '../../../sim/traits';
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

/** What the breakthroughs and the banner add; the other relics are counted by the fields they set. */
function grown(s: MetaSide): number {
  const p = POWER, lv = s.relic === BANNER ? Math.min(BANNER_LV_MAX, s.relicLv ?? 0) : 0;
  return p.trait.reduce((sum, w, i) => sum + w * (s.trait?.[i] ?? 0), 0) + (lv > 0 ? p.banner + p.bannerLv * (lv - 1) : 0);
}

export const Power = {
  STANDARD: POWER.STANDARD,

  /** The power of a side (loadout.compile, RivalLoadout.forPower); the empty side is STANDARD. */
  of(s: MetaSide): number {
    const p = POWER;
    let share = troops(s) ** p.units;
    for (const k of PARTS) share *= ((s[k] ?? 100) / 100) ** p[k];
    const start = (p.gold10 * ((s.gold ?? STD_GOLD) - STD_GOLD)) / 10 + p.towers * (s.towers ?? 0)
      + ((s.barracks ?? -1) >= 0 ? p.barracks[s.barracks!]! : 0) + grown(s);
    return Math.max(1, Math.round(p.STANDARD * share * Math.exp(start)));
  },
};
