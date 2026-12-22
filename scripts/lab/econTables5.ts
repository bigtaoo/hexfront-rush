// Phase 5 of the proposed numbers: gear, mounts, skins and collections, which META-PLAN.md 5.7 leaves
// open until the first phases' data is in. So these are only as deep as the pace needs: what comes in,
// what a step costs, what it is worth. Each is to be moved to core/economy/<id>.ts.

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
  /** Eggs: one for an expedition won to the end of this many matches, and from the pass a season. */
  expedAt: 3, passEggs: 10,
  /** Two of a grade make one of the next: a grade-n mount is 2^(n-1) eggs. The main one's worth in
   *  percent for all troops per grade; each helper counts for this percent of its own. */
  gradeMax: 9, perGrade: 0.7, helper: 30,
};

// ---------------- economy/skins.ts (SKINS_ECONOMY) ----------------
export const SKINS_P = {
  /** Percent for all troops of a skin worn, and per star (a spare copy each). */
  pct: 1, perStar: 0.4, starMax: 5,
  /** A collection set done, how many sets, and how many days of play one takes. */
  sets: 6, setDays: 18, setPct: { castle: 1.5, tower: 1.5 },
};
