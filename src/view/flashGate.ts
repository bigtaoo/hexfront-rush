// How often one piece may flash white when hit. The sim stamps hitT on every blow, and the flash
// (hitFlash.ts) restarted on each one: a troop in a melee, a building under a volley, took a blow
// every few ticks and strobed white the whole fight, which was hard to look at. Now a blow lights
// the flash only if the last flash this piece showed started FLASH_GAP_S ago or more; the blows in
// between still hurt (the hp bar drops) but do not flash again. Per piece and
// view only: the sim's hitT is untouched, so replays and the engine are as they were.

import { TICK_RATE } from '../sim/fixed';
import { hitFlash } from './hitFlash';

/** The least time between the starts of two flashes on one piece, seconds. A flash lasts about a
 *  fifth of a second (hitFlash.ts FLASH_S), so a piece under steady fire is lit at most a quarter of
 *  the time, in short separate blinks instead of a strobe. */
export const FLASH_GAP_S = 0.8;
const GAP_TICKS = Math.round(FLASH_GAP_S * TICK_RATE);

export class FlashGate {
  /** The tick the flash being shown started on (a hit that was let through). */
  private start = -Infinity;

  /** 0..1: the flash brightness for a piece last hit on tick `hitT`, `alpha` past tick `tick`. */
  at(tick: number, hitT: number, alpha: number): number {
    // a later hit lights a new flash only once the gap has passed; an earlier one than the flash
    // shown means time went back (a replay sought backwards), so it is taken as it is
    if (hitT < this.start || hitT - this.start >= GAP_TICKS) this.start = hitT;
    return hitFlash(tick, this.start, alpha);
  }
}
