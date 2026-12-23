// Phase 5 of the proposed numbers: gear, mounts, skins and collections, which META-PLAN.md 5.7 leaves
// open until the first phases' data is in. So these are only as deep as the pace needs: what comes in,
// what a step costs, what it is worth. Each is to be moved to core/economy/<id>.ts.

import { SKINS_ECONOMY } from '../../src/app/meta/core/economy/skins';

// ---------------- economy/gear.ts (GEAR_ECONOMY, beside GEAR_FULL_FORGE) ----------------
export const GEAR_P = {
  slots: 6,
  /** Pieces dropped per arena win (percent chance) and per expedition match won; a piece's grade
   *  by weight (common to legendary); a grade in hand gives way only to a better one. */
  arenaDrop: 12, expedDrop: 40, odds: [55, 30, 12, 3],
  /** Forging stones for salvaging a piece of each grade. */
  salvage: [2, 5, 14, 50],
  lvMax: 20,
  /** Stones and crowns from level i to i + 1: a + b x i. */
  stones: { a: 3, b: 1.5 }, crowns: { a: 60, b: 25 },
  /** Percent for all troops: a slot's grade, and each forged level. */
  grade: [0.2, 0.4, 0.7, 1.1], perLevel: 0.05,
};

// ---------------- economy/mounts.ts (MOUNTS_ECONOMY) ----------------
export const MOUNTS_P = {
  /** Eggs: so many for an expedition won to the end of this many matches; the pass's own are in its
   *  table (free(lv, true)). The first ones as the mounts open. The grade an egg turns out, percent. */
  expedAt: 3, expedEggs: 1, first: 3,
  eggs: [{ grade: 1, odds: 84 }, { grade: 2, odds: 13 }, { grade: 3, odds: 3 }],
  /** Two of a grade make one of the next. The main one's worth at the top in percent for all troops
   *  (the stag's: the eight are worth the same), a grade's part of it, a helper's part of its own. */
  gradeMax: 9, full: 6.3, curve: [10, 14, 19, 25, 33, 44, 58, 76, 100], helper: 30,
};

// ---------------- economy/skins.ts (SKINS_ECONOMY) ----------------
/** The game's own table is filled, so there is nothing left to propose. */
export const SKINS_P = { ...SKINS_ECONOMY };
