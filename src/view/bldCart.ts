// A mine's cart (D146). A mine pays every five seconds with a hop and a few coin-lights jumping out
// of the cart of gold at its door (bldIdle.ts, D143); now the cart itself tips out over its rail as
// they jump, and rocks back. Like the barracks' door (bldDoor.ts), the tipped cart is a few patches
// laid over the still (tools/art3d/builds.py model_mine, pose.py CART_DEG, tools/art3d/patches.py),
// and the level cart is the still itself.
//
// All of it is read off the mine's timer, the tick of its last payout and alpha: a paused game holds
// the cart where it is, and nothing here reaches the sim.

const ease = (k: number): number => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

export const CART = {
  /** The tip over the last moments before the mine pays (s): full over as the coins jump. */
  inS: 0.18,
  /** It stays over while they are in the air, and rocks back level (s). */
  holdS: 0.12,
  backS: 0.4,
  /** The tipped frames in the atlas: frame i is the cart (i + 1) / FRAMES of the way over. */
  frames: 3,
} as const;

/** How far over (0 level, 1 fully) a mine's cart is `left` s before it pays, or `since` s after it
 *  last paid. Either may be null. A mine pays every five seconds, so the rock back is long over
 *  before the next tip begins. */
export function cartTip(left: number | null, since: number | null): number {
  if (since !== null && since >= 0 && since < CART.holdS + CART.backS) return 1 - ease((since - CART.holdS) / CART.backS);
  if (left !== null && left >= 0 && left < CART.inS) return ease(1 - left / CART.inS);
  return 0;
}
