// A hurt building smokes (D149). The hp bar says how hurt it is, but only to whoever reads it; a small
// puff of smoke off the roof now and then says "this one is going" at a glance, from across the board, the way
// a burning house does. It starts at half hp and thickens a little under a quarter -- never more than
// two or three puffs in the air per building, because the board can hold a dozen hurt buildings
// in a siege and a dozen columns of smoke would bury it (the user's rule: effects stay thin and few).
//
// It is decoration in the fx layer's sense: its rate is scaled by fxAmbient(), so the battery saver
// (0) shows none, and it counts time, not frames, so a paused game (dt 0) does not pile it up.

/** Below this share of hp a building smokes; below `heavyAt` it smokes darker and more often. */
export const SMOKE = {
  at: 0.5,
  heavyAt: 0.25,
  /** Seconds between two puffs, light and heavy (a range, so no two buildings puff in step). */
  every: [1.1, 1.6] as const,
  heavyEvery: [0.55, 0.8] as const,
  /** Where on the picture it rises from: across the middle of its width, a little below the top
   *  third (shares of the picture's width and height, from the middle of its foot). Off the top of
   *  the picture it would rise off the flags; lower down it is smoke out of a wall. */
  spanX: 0.3,
  fromY: [0.55, 0.7] as const,
};

/** How badly a building at this share of hp smokes: 0 not at all, 1 a light grey puff, 2 darker and more often. */
export function smokeLevel(k: number): 0 | 1 | 2 {
  if (!(k > 0) || k >= SMOKE.at) return 0;
  return k < SMOKE.heavyAt ? 2 : 1;
}

/** Seconds to the next puff at this level. */
export function smokeGap(level: 1 | 2, r = Math.random()): number {
  const [a, b] = level === 2 ? SMOKE.heavyEvery : SMOKE.every;
  return a + r * (b - a);
}
