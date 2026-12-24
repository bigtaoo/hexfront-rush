// The commander's numbers (owner: the `commander` session). The curve is a first draft: a match is
// worth 10 to 20 experience, so level 6 (tasks) comes on the first day or the next, 8 (the expedition)
// on the second or third, 30 in about a month, 60 in about four.

import { FRAME } from '../frames';
import { g, type Gift } from '../gift';

export const COMMANDER_MAX = 60;
/** The level whose reward has the commander's own avatar frame in it. */
export const FRAME_LV = 30;

/** The experience it takes to go from level `lv` to the next. */
export const xpStep = (lv: number): number => 20 + 10 * (lv - 1);

/** The experience, ever, at which level `lv` begins (level 1: 0). */
export const xpAt = (lv: number): number => (lv - 1) * 20 + 5 * (lv - 1) * (lv - 2);

/** The level `xp` amounts to, 1 to COMMANDER_MAX. The save keeps the experience alone. */
export function commanderLevel(xp: number): number {
  let lv = 1;
  while (lv < COMMANDER_MAX && xp >= xpAt(lv + 1)) lv++;
  return lv;
}

/** What reaching level `lv` (2 to COMMANDER_MAX) pays, once: gems, tickets and good cards every fifth
 *  and tenth level, crowns and plans in between (docs/meta/econ.md 4.6; all of it together: 8122
 *  crowns, 222 plans, 600 gems, 18 tickets, 33 epic and 21 legendary cards), and at FRAME_LV the
 *  avatar frame. */
function road(lv: number): Gift[] {
  if (lv % 10 === 0) {
    const gifts = [g('gems', 60), g('ticket', 2), g('card', 2 + Math.floor(lv / 20), 3)];
    return lv === FRAME_LV ? [...gifts, { ...g('frame', 1), id: FRAME.commander }] : gifts;
  }
  if (lv % 5 === 0) return [g('gems', 40), g('ticket', 1), g('card', 3 + Math.floor(lv / 10), 2)];
  return lv % 2 ? [g('crowns', 30 + 8 * lv)] : [g('plans', 2 + Math.floor(lv / 4)), g('crowns', 10 + 2 * lv)];
}

export const COMMANDER_ECONOMY = { road } as const;

/** What a stage's recommended power is read from: the stand-in's win rate on it in percent, on the
 *  standard setup (npm run campaign's target curve: a start per chapter, `step` less every stage,
 *  `boss` less on the seventh, `hard` less on Hard), and how steeply a power edge turns into wins,
 *  1 / (1 + (theirs / mine) ^ steep): measured by `calib` (docs/meta/calib.md 4.3), and what econ
 *  reckons with (ECON_STEEP). */
export const STAGE_POWER = { chapter: [96, 85, 75, 65, 55, 45], step: 1.5, boss: 14, hard: 18, least: 5, steep: 5.45 } as const;
