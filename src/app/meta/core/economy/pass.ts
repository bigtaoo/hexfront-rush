// The season pass: the numbers (owner: the `pass` session, phase 3; META-PLAN.md 9). Where they come
// from: docs/meta/econ.md 4.11, run for a month of days in scripts/lab (npm run econ). The two funds'
// numbers are the shop's (shop.ts, `growth` and `tier`).

import { g, type Gift } from '../gift';

/** The free track's reward for reaching level `lv`. With `mounts` (the player has them: phase 5) every
 *  fifth level's crowns are eggs, twelve a season (the `mounts` session's; docs/meta/mounts.md).
 *  With `skin` (nothing is sold where the player is) the season's castle skin is on this side's last level:
 *  there is no other way to it there, and it is not only looks (D695). */
const free = (lv: number, mounts = false, skin = false): Gift[] => {
  if (skin && lv === 30) return [...free(lv), g('skin', 1)];
  if (mounts && lv % 5 === 4) return [g('egg', 2)];
  if (lv % 10 === 0) return [g('ticket', 2), g('gems', 50)];
  if (lv % 5 === 0) return [g('gems', 50)];
  return [[g('crowns', 100)], [g('plans', 4)], [g('card', 6, 1)], [g('card', 3, 2)], [g('crowns', 100)]][lv % 5]!;
};

export const PASS_ECONOMY = {
  /** Levels in a season, and the activity one takes (a full day of tasks is 110). */
  levels: 30, activity: 80,
  /** The supreme pass: the levels it jumps ahead at once, and as many more it goes on for past the
   *  last one, so that none of the jump is lost to whoever reaches the end anyway. */
  jump: 10,
  /** The products' price tiers, US cents; the price of going from one to the other is between them. */
  advanced: 499, supreme: 999,
  free,
  /** The paid track: as much again on top, so twice in all, and the season's castle skin at 30. */
  paid: (lv: number, mounts = false): Gift[] => (lv === 30 ? [...free(lv), g('skin', 1)] : free(lv, mounts)),
  /** Gems in the place of that skin for as long as the game has none to put on (phase 5). */
  skinGems: 300,
  /** Gems in the place of the supreme pass's avatar frame, from a player's second one on. */
  frameGems: 200,
};
