// When a troop's health bar is drawn (D313). A bar used to stay up from a troop's first scratch to
// its death, so by mid-game every troop that had ever been in a fight carried one: twelve to
// twenty-two bars over the front (seeds 11, 17, 22), and in a lull between pushes all of them on
// troops nothing had touched for seconds. Now a bar shows while its troop is being fought -- hit
// in the last BAR_HOLD seconds -- and fades out after; the next hit brings it straight back. What
// is left over the front is where the blows are landing. A troop at full health has no bar at
// all, as before.

/** How long a bar stays up after the last hit (s). Melee strikes come about once a second and a
 *  volley about as often (the slowest blow, a colossus, every 1.6 s), so a troop in a fight is hit
 *  inside this. */
export const BAR_HOLD = 2;
/** How long it takes to fade out after that (s). */
export const BAR_FADE = 0.4;

/** The bar's opacity for a troop at `hp` (0..1) last hit `since` seconds ago. */
export function barAlpha(hp: number, since: number): number {
  if (hp >= 1) return 0;
  if (since <= BAR_HOLD) return 1;
  if (since >= BAR_HOLD + BAR_FADE) return 0;
  return 1 - (since - BAR_HOLD) / BAR_FADE;
}
