// The screen shake when a building falls. Trauma (Juice.shake, 0..1) is kicked by the collapse and
// decays linearly; the offset is drawn from it on easeIn, so a big blow shakes hard for a moment and
// settles softly rather than stopping dead. It is capped (two castles' worth of buildings falling
// in one tick used to add up to a lurch), halved below the high quality level, nothing with reduced
// motion, and kicked only by a collapse the player can see: a barracks falling off screen shook a
// board where nothing had happened.

import type { Camera } from './camera';
import { clamp01, easeInQuad } from './ease';
import { fxShake } from './fx';
import { reduceMotion } from './motion';

/** The most a shake ever moves the board, pixels, and the size at full trauma before the cap. */
export const SHAKE_CAP = 10, SHAKE_PX = 14;
/** How fast trauma decays, per second. */
export const SHAKE_DECAY = 1.6;

/** The board's offset at `trauma`, pixels: 0 with reduced motion. */
export function shakePx(trauma: number): number {
  if (!(trauma > 0) || reduceMotion()) return 0;
  return Math.min(SHAKE_CAP, easeInQuad(clamp01(trauma)) * SHAKE_PX) * fxShake();
}

/** Trauma after a kick of `k` at screen point (x, y): kicked only when that point is on the field
 *  (between the two rails, with a margin of most of a tile for the building's own height) and
 *  motion is wanted. */
export function kickShake(trauma: number, k: number, cam: Pick<Camera, 'W' | 'H' | 'hudTop' | 'hudBot' | 'scale'>, x: number, y: number): number {
  if (reduceMotion()) return 0;
  const m = cam.scale * 0.6;
  const on = x >= -m && x <= cam.W + m && y >= cam.hudTop - m && y <= cam.H - cam.hudBot + m;
  return on ? Math.min(1, trauma + k) : trauma;
}
