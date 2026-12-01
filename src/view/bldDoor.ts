// A barracks' door (D145). The barracks pictures are renders of carved models, and the one thing in
// them that should move when a troop leaves is the door: it swings open as the troop comes due,
// stands open while the light carrying the troop flies out of it (birth.ts), and swings shut.
//
// The door frames are renders of the same model with the leaf hung on its hinge and turned out
// (tools/art3d/builds.py _door, pose.py DOOR_DEG), cut down to the box around the door
// (tools/art3d/patches.py): a patch laid over the still at the still's own anchor, so a frame costs the
// atlas the door's box and not a building's. The closed door is the still itself -- no patch.
//
// Like the barracks' crouch (bldIdle.ts), all of it is read off spawnT, the tick and alpha: a paused
// game holds the door where it is, and nothing here reaches the sim.

import { BIRTH } from './birth';

export const DOOR = {
  /** The swing open over the last moments before a troop leaves (s). */
  openS: 0.3,
  /** It stands open while the troop's light flies out of it, and a breath more (s). */
  holdS: BIRTH.fly + 0.05,
  /** The swing shut (s). */
  closeS: 0.35,
  /** A door that opened for a troop that did not come (the team is at its cap) waits this long and
   *  then swings shut over RELAX: the barracks is not left gaping for as long as the cap lasts. */
  waitS: 0.35,
  relaxS: 0.45,
  /** The swing open when the door was shut as the troop left (it waited at the cap and the door
   *  closed meanwhile): quick, so the light still comes out of an open door. */
  quickS: 0.12,
  /** The open frames in the atlas: frame i is the door (i + 1) / FRAMES of the way open. */
  frames: 3,
} as const;

const ease = (k: number): number => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

/** How open a door is that opened for a troop `waited` s ago and is still waiting for it (spawnT
 *  stands at 0 at the cap): fully at first, shut after waitS + relaxS. */
export function doorHeld(waited: number): number {
  return 1 - ease((waited - DOOR.waitS) / DOOR.relaxS);
}

/** How open (0 shut, 1 fully) a barracks' door is `left` s before its next troop, or `since` s
 *  after its last one; `from` is how open it stood as that troop left (below 1 only after a wait at
 *  the cap). Either time may be null. No troop trains in under five seconds, so the swing shut
 *  after one troop is always over before the swing open for the next begins. */
export function doorOpen(left: number | null, since: number | null, from = 1): number {
  if (since !== null && since >= 0 && since < DOOR.holdS + DOOR.closeS) {
    const rise = from + (1 - from) * ease(since / DOOR.quickS);
    const fall = 1 - ease((since - DOOR.holdS) / DOOR.closeS);
    return Math.min(rise, fall);
  }
  if (left !== null && left >= 0 && left < DOOR.openS) return ease(1 - left / DOOR.openS);
  return 0;
}

/** Which picture a part this far along (a door this open, a cart this far over: 0 to 1) shows
 *  out of `frames` patches: 0 the still, 1..frames the patches. The nearest step, so a door just
 *  off shut is still shut and one nearly open is open. */
export function partFrame(at: number, frames: number): number {
  return Math.max(0, Math.min(frames, Math.round(at * frames)));
}

/** Which picture a door this open shows (partFrame over the door's frames). */
export const doorFrame = (open: number): number => partFrame(open, DOOR.frames);

