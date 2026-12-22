// The commander's numbers (owner: the `commander` session). The curve is a first draft: a match is
// worth 10 to 20 experience, so level 5 (tasks) comes on the first day, 8 (the expedition) on the
// second or third, 30 in about a month, 60 in about four.

export const COMMANDER_MAX = 60;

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
