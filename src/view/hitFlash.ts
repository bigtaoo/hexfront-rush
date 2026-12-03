// The white flash on whatever was just hit (a troop, a guard, a building): a quick fade, not a
// light switched on for HIT_FLASH ticks and off again. Read off the sim's tick and the frame's alpha,
// so it fades smoothly between ticks, holds still while the match is paused and runs at the replay's
// speed like the fight it belongs to.

import type { Container } from 'pixi.js';
import { TICK_RATE } from '../sim/fixed';
import { HIT_FLASH } from '../sim/rules';
import { easeInQuad } from './ease';

/** How long the flash takes to fade out, seconds: a little longer than the sim's HIT_FLASH, since
 *  the tail of the fade is faint enough that the old hard cut at HIT_FLASH lasted longer to the eye. */
export const FLASH_S = (HIT_FLASH + 2) / TICK_RATE;

/** 0..1: how bright the hit flash is `alpha` of the way past tick `tick`, for a hit taken on tick
 *  `hitT`. 1 the moment of the hit, falling fast at first and gently to 0 by FLASH_S. */
export function hitFlash(tick: number, hitT: number, alpha: number): number {
  const age = (tick - hitT + alpha) / TICK_RATE;
  if (!(age >= 0) || age >= FLASH_S) return 0;
  return easeInQuad(1 - age / FLASH_S);
}

/** Show a flash sprite at `k` of its full brightness `max` (hidden at 0, so it costs no draw). */
export function showFlash(s: Container, k: number, max: number): void {
  s.visible = k > 0;
  if (k > 0) s.alpha = max * k;
}
