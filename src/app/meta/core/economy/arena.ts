// The arena: the numbers (owner: the `arena` session, phase 2; META-PLAN.md 6.1, docs/meta/econ.md
// 4.7). Every list of six goes by the big tier: bronze, silver, gold, platinum, diamond, king.
// Tables only, no logic and no save: the calibration changes what is in here and nothing else.

import { g, type Gift } from '../gift';
import { SMALL_TIERS } from '../tierTable';

/** One copy of a skin (economy/skins.ts); left out of a version that has none yet (ArenaSystem). */
const skin = (id: number): Gift => ({ ...g('skin', 1), id });
/** Reaching gold flies the wolf, diamond opens the dragon's castle, king the crown. */
const SKIN_AT: Readonly<Record<number, number>> = { 6: 7, 12: 3, 15: 9 };

/** Rank 0 is where everybody starts and pays nothing; the first small tier of a big one pays gems,
 *  tickets and the big tier's avatar frame (id 1 silver to 5 king) on top. */
const road = (rank: number): Gift[] => [
  g('crowns', 60 + 30 * rank),
  g('plans', 3 + rank),
  ...(rank % SMALL_TIERS ? [] : [g('ticket', 2), g('gems', 60 + 15 * rank), { ...g('frame', 1), id: rank / SMALL_TIERS }]),
  ...(rank in SKIN_AT ? [skin(SKIN_AT[rank]!)] : []),
];

export const ARENA_ECONOMY = {
  /** Points for a win and lost with a defeat: at even odds a loss costs less than half a win in the
   *  first two tiers, and as much from diamond on. */
  win: [15, 15, 15, 15, 15, 15],
  lose: [6, 6, 10, 10, 15, 15],
  /** Points on top of a win from this many in a row on; the last line reached counts. */
  streak: [{ from: 3, more: 5 }, { from: 5, more: 10 }],
  /** What a small tier takes. The king's is never used up: there the points only grow. */
  tier: [60, 80, 100, 120, 140, 140],
  /** A lost promotion match leaves this many percent of a full tier. */
  promoKeep: 80,
  /** What reaching a small tier (1 to 15) for the first time ever gives, taken on the tier road. */
  road,
  /** At the season's end, by the highest big tier of the season. */
  season: [
    [g('crowns', 200), g('gems', 40)],
    [g('crowns', 400), g('gems', 80)],
    [g('crowns', 700), g('gems', 120), g('ticket', 1), skin(7)],
    [g('crowns', 1100), g('gems', 160), g('ticket', 2), skin(7)],
    [g('crowns', 1600), g('gems', 220), g('ticket', 3), skin(3)],
    [g('crowns', 2200), g('gems', 300), g('ticket', 5), skin(9)],
  ],
} as const;
