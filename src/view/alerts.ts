// Two warnings that live in screen space, not on the board: their measures and curves. The two
// pictures are goldSlip.ts (GoldSlip) and castleEdge.ts (CastleEdge), one class to a file.
//
// 金币不足 is a slip on the gold pill, not a word floated off the tapped card: the card is where
// the finger is (so under it, on a phone), and the problem is in the pill. The slip grows out of the
// pill's top edge, shakes with it and shares its red rim, so the pill and the slip read as one
// thing saying "this, here, is short". A second tap inside the same window adds a light shake and
// keeps the slip up; it never stacks a second slip.
//
// The castle under attack while the camera is somewhere else: a red glow on the edge of the field
// facing the castle, with a chevron pointing at it. It sits under the HUD's rails, so a castle off
// the top or bottom of the field glows out from behind the bar.

import { clamp01, easeInQuad, easeOutBack, easeOutQuad } from './ease';
import { motion } from './motion';

/** The screen and the HUD's two rails round the field, screen pixels (the camera has them all). */
export interface Rails {
  W: number;
  H: number;
  hudTop: number;
  hudBot: number;
}

/** The gold pill's red rim (hud.ts draws it on the pill while `goldFlash` lasts). */
export const GOLD_RED = '#f87171';
/** The least gap between the gold slip's body and the screen's side, px. */
const SLIP_EDGE = 8;
/** How far the slip's body moves sideways off its tail, px. The tail stays on the pill's middle
 *  (`cx`, the pill as hud.ts drew it: Juice.goldPill), which hud.ts moves off the screen's middle
 *  to clear the round buttons; a slip wider than the room on one side slides its body the other way
 *  to stay on screen, but never so far that the tail leaves its straight edge (`reach`: half the
 *  body less its rounded end and the tail). `half`: half the body's width. */
export function slipShift(cx: number, half: number, W: number, reach: number): number {
  const lo = SLIP_EDGE + half - cx, hi = W - SLIP_EDGE - half - cx;
  const dx = lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, 0));
  const r = Math.max(0, reach);
  return Math.max(-r, Math.min(r, dx));
}

/** A refused buy's shake (Juice.goldShake), seconds; a repeat tap's lighter one. */
export const GOLD_SHAKE = 0.4, GOLD_SHAKE_LIGHT = 0.2;
/** How far the pill (and the slip on it) is pushed sideways with `s` s of shake left: a fast
 *  wobble whose size falls off on easeIn, so it settles rather than stopping dead. Nothing with
 *  reduced motion (the red rim says it alone). */
export function goldShakePx(s: number): number {
  if (!(s > 0) || motion.reduce()) return 0;
  return Math.sin(s * 60) * 22 * GOLD_SHAKE * easeInQuad(s / GOLD_SHAKE);
}

/** How long the slip stays (the same window as the repeat tap, matchTimers.ts needGoldT), its fade in,
 *  its pop and its fade out, seconds. */
export const SLIP_LIFE = 1.2;
const SLIP_IN = 0.12, SLIP_OUT = 0.25;
/** How long the slip's pop takes, s (a repeat tap keeps the slip up without popping it again). */
export const SLIP_POP = 0.28;
/** A box's top and bottom edges, screen px (the hint slip, for the gold slip to clear). */
export interface Span {
  top: number;
  bottom: number;
}
/** The least gap between the gold slip and the hint slip, px. */
const SLIP_GAP = 4;
/** Where the gold slip's tail tip goes (view y) and whether it has its tail. It stands on the pill's
 *  top edge (`pillTop`) unless its body (`h` tall over a `tail`, at its biggest pop) would touch
 *  the hint slip (`hint`); then it goes just above the hint with no tail, still over the bar it is
 *  about. A two-line German hint on a 360 x 640 phone used to sit under the slip's top edge. */
export function slipTip(pillTop: number, h: number, tail: number, hint: Span | null): { y: number; tail: boolean } {
  const y = pillTop - 1;
  if (hint && y - tail - h < hint.bottom + SLIP_GAP && y > hint.top - SLIP_GAP) return { y: hint.top - SLIP_GAP, tail: false };
  return { y, tail: true };
}

/** The least time between two quiet repeat-tap sounds, seconds. */
export const REPEAT_GAP = 0.45;

/** The slip's biggest pop (slipLook's scale at its height): what its room is measured at. */
export const SLIP_PEAK = 1.05;
/** The slip's look `t` s into its life: its opacity and scale. */
export function slipLook(t: number, calm = false): { alpha: number; scale: number } {
  if (!(t >= 0) || t >= SLIP_LIFE) return { alpha: 0, scale: 1 };
  const inK = clamp01(t / SLIP_IN), out = 1 - easeInQuad((t - (SLIP_LIFE - SLIP_OUT)) / SLIP_OUT);
  return { alpha: Math.min(inK, out), scale: calm ? 1 : 0.7 + 0.3 * easeOutBack(t / SLIP_POP, 2) };
}

/** How long the castle glow takes to die away, its rise, and the least time between two cues. */
export const EDGE_LIFE = 0.9;
const EDGE_IN = 0.08;
export const CASTLE_CUE_GAP = 2;

/** The glow's strength `t` s after the last hit on the castle. */
export function edgeLook(t: number): number {
  if (!(t >= 0) || t >= EDGE_LIFE) return 0;
  return t < EDGE_IN ? easeOutQuad(t / EDGE_IN) : easeInQuad(1 - (t - EDGE_IN) / (EDGE_LIFE - EDGE_IN));
}

/** The glow's clock after a new hit, from `t` where it was: back to its rise from dark, but a glow
 *  still lit goes straight to full (a siege's steady blows used to drop it to nothing at each one
 *  and flicker it back over EDGE_IN), and one still rising keeps rising. */
export function edgeRelit(t: number): number {
  return t >= 0 && t < EDGE_LIFE ? Math.min(t, EDGE_IN) : 0;
}

/** The field: the screen between the two rails, `m` px in from every side. */
const field = (cam: Rails, m: number) => ({
  x0: m, x1: cam.W - m, y0: cam.hudTop + m, y1: cam.H - cam.hudBot - m,
});

/** Whether a screen point is on the field, `m` px in from its edges. */
export function onField(cam: Rails, x: number, y: number, m = 0): boolean {
  const r = field(cam, m);
  return x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;
}

/** Where the line from the field's middle towards (x, y) leaves the field, `m` px in from its
 *  edges, and the line's angle. */
export function edgePoint(cam: Rails, x: number, y: number, m = 0): { x: number; y: number; a: number } {
  const r = field(cam, m);
  const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
  const dx = x - cx, dy = y - cy;
  const a = Math.atan2(dy, dx);
  const kx = dx === 0 ? Infinity : (dx > 0 ? r.x1 - cx : r.x0 - cx) / dx;
  const ky = dy === 0 ? Infinity : (dy > 0 ? r.y1 - cy : r.y0 - cy) / dy;
  const k = Math.min(kx, ky, 1e9);
  return { x: cx + dx * k, y: cy + dy * k, a };
}
