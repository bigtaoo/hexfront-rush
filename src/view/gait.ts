// The gait: how long each of a troop's rendered cycles runs and which frame of it is showing at a
// given moment. Pure arithmetic over the sim's clock, with no Pixi in it, so the field, the troop
// view and the castle guard all read the same walk, blow, breath, turn and topple off one file.

import { TICK_RATE } from '../sim/fixed';
import { LUNGE_TICKS } from '../sim/rules';
import { TILE } from '../sim/hex';
import { Pen } from './pen';

/** A filled circle of radius 1, scaled to size. */
export const dotCtx = (color: string) => Pen.shared(`dot|${color}`, (p: Pen) => p.circle(0, 0, 1, color));

/** Frames in the rendered walk cycle (tools/art3d/pose.py WALK) and in the strike (STRIKE). */
export const WALK_FRAMES = 6;
/** Frames in the rendered strike (tools/art3d/pose.py STRIKE). */
export const STRIKE_FRAMES = 6;
/** When each of the five ACTION frames of a strike is done with, in seconds from the blow. `_a0`
 *  is not in here: it is the guard, the pose a troop in a fight stands in between blows, and it
 *  is held for as long as the cooldown lasts rather than played for a slice of a second.
 *
 *  They are not evenly spaced, and that is most of what this table is for. The two that matter
 *  are the cock (`_a2`, 65ms) and the HIT (`_a3`, 65ms) - anticipation and impact are the two
 *  poses an eye actually reads a blow from, and a frame that is gone in 40ms is not read at all.
 *  The hit starts at 0.11s, just behind the body: a six-frame piece's shove is lungeK over
 *  STRIKE_S (unitView, guardView), which peaks three tenths in, at 0.099s - the weight goes in,
 *  then the weapon lands. The sim's blow itself lands on the strike's FIRST tick (troops.ts deals
 *  the damage and starts the lunge together), so the piece struck flashes from 0s for HIT_FLASH
 *  (0.133s): the hit frame comes up in the last of that flash, not at its peak.
 *
 *  Long enough that the whole thing is 0.33s and not 0.167s. The old four frames were crammed
 *  into the sim's lunge window at 24fps, which is faster than the walk this same troop plays at
 *  a stroll, and the follow-through had nowhere to live. */
export const STRIKE_T = [0.045, 0.11, 0.175, 0.245, 0.33];
export const STRIKE_S = STRIKE_T[STRIKE_T.length - 1];
/** Frames in the walk away from the camera (tools/art3d/pose.py, cycle 'u'). */
export const BACK_FRAMES = 6;
/** How much of a piece's movement has to be up-screen before it is drawn from behind, and how
 *  far back down before it faces us again. The six hex directions give a vertical share of either
 *  0 (the sideways pair) or 0.866 (the four diagonals), so neither threshold is anywhere near a
 *  direction a piece actually walks in and only steering jitter ever crosses one.
 *
 *  The band is wide and holds what it had, standing still (0) included: a piece that pauses on
 *  its way up the board - waiting on a tile, shouldering past another - would otherwise spin
 *  round to face us and back again for every step it misses. */
const AWAY_ON = -0.45, AWAY_OFF = 0.25;
/** Whether a piece that was `prev` turned away is turned away now, moving `vy` up-screen (-1 is
 *  straight away from the camera, +1 straight towards it). Between the two thresholds it keeps
 *  what it had. */
export function awayNext(prev: boolean, vy: number): boolean {
  return vy < AWAY_ON ? true : vy > AWAY_OFF ? false : prev;
}
/** Which way a step (dx, dy in the sim) goes in depth on THIS screen, -1 straight up it (away from
 *  the camera) to +1 straight down it: the sim's y, turned over for the red side, whose camera
 *  flips the board top to bottom (camera.ts `flip`). Reading the sim's y as it stood had a red
 *  player's own army marching up the screen face first - backwards - and the blue army coming
 *  down at them with its back turned (D152). Zero for a piece that did not move. */
export function screenVy(dx: number, dy: number, flip: boolean, turned = false): number {
  const d = Math.hypot(dx, dy);
  // on a board lying on its side (camera.ts `turned`, D186) depth is the sim's x
  return d > 0 ? (turned ? dx : flip ? -dy : dy) / d : 0;
}
/** Which way a piece faces (+1 right, -1 left) on a board lying on its side (camera.ts `turned`,
 *  D186), given the way it was facing and a step it takes or the way to what it is hitting, in
 *  screen terms (camera.ts stepX, stepY). The sim's `face` is a sign of its x, which lying down is
 *  up and down the screen: read as it stood, every army would march sideways on to its enemy. A
 *  step that is mostly up or down the screen keeps the facing it had, as the sim's 50-unit dead
 *  band does upright, so a piece walking straight across does not flicker. */
export function turnedFace(prev: number, sx: number, sy: number): number {
  return Math.abs(sx) > 0.25 * Math.hypot(sx, sy) ? (sx > 0 ? 1 : -1) : prev;
}
/** The mirror sign of a back frame for a piece facing `face` (+ walking right, - left). Every front
 *  frame is drawn facing right and shown as it is for a piece going right; the back frames are
 *  drawn walking up and to the LEFT (tools/art3d/pose.py yaw_deg, 180 + yaw), so they take the
 *  other sign. Drawn the front's way round (180 - yaw, D132-D167) a piece seen from behind had its
 *  weapon hand on the trailing side: the bowman walked up-right aiming his arrow back down-left and
 *  the sling and the sword swung out behind (D168). At face 0 (mid-turn) the front frames take +1,
 *  so the back ones take -1: still the other sign. */
export function backSign(face: number): number {
  return face < 0 ? 1 : -1;
}
/** Frames in the rendered topple (tools/art3d/pose.py FALL), and the share of DEATH_S they play
 *  over: the piece is down well before it has finished fading out. */
export const FALL_FRAMES = 3, FALL_S = 0.55;
/** Frames in the rendered breath a standing troop plays (tools/art3d/pose.py IDLE), and how long
 *  one whole breath takes. */
export const IDLE_FRAMES = 2, IDLE_S = 2.2;
/** Which breath frame a troop standing at `time` shows, '' being the still it stands in.
 *
 *  The two drawn frames are the weight over one foot and then over the other, and the still is the
 *  pose between them, so the cycle is four beats -- still, i0, still, i1 -- and two pictures buy a
 *  breath that goes out and comes back rather than a two-frame flicker. At 2.2 s that is a beat
 *  every 0.55 s: a man shifting his weight while he waits, not a man marking time.
 *
 *  Why this is needed at all: a troop that is not walking had exactly one picture, so a squad
 *  waiting for the wave was a row of statues. The only motion it had was a 0.8 degree rock in the
 *  sprite's own rotation, which at 40 px is less than a pixel at the shoulder. */
/** The kinds of drawn frame a piece has: strike, walk, back walk, breath, topple. */
type FrameKind = 'a' | 'w' | 'u' | 'i' | 'd';
/** Each kind's frame names, made once: built with a template every frame, the name of the frame a
 *  troop shows was a new string per troop per frame (D189). */
const TAGS: Record<FrameKind, string[]> = { a: [], w: [], u: [], i: [], d: [] };
for (const k of Object.keys(TAGS) as FrameKind[]) for (let n = 0; n < 16; n++) TAGS[k].push(`_${k}${n}`);
/** The name of frame `n` of a kind: `ftag('w', 3)` is `_w3`. */
export function ftag(kind: FrameKind, n: number): string {
  return TAGS[kind][n] ?? `_${kind}${n}`;
}
export function idleTag(time: number): string {
  const b = Math.floor((((time % IDLE_S) + IDLE_S) % IDLE_S) / (IDLE_S / (2 * IDLE_FRAMES)));
  return b & 1 ? ftag('i', (b >> 1) % IDLE_FRAMES) : '';
}
/** The share of the topple the piece spends still on its feet. The first drawn frame is already
 *  a third of the way over, so cutting to it on the frame of death snapped the figure into a
 *  lean; a struck toy stands for an instant, then goes. */
const FALL_HOLD = 0.18;
/** Which topple frame a piece `k` (0..1 of DEATH_S) into its death shows, '' while it still
 *  stands. A fall accelerates, so the three frames are spaced by p squared rather than evenly:
 *  it hangs on the first and goes over through the other two. Shared with the castle guard
 *  (sprites.ts), which topples the same way. */
export function fallTag(k: number): string {
  const p = (Math.min(1, k / FALL_S) - FALL_HOLD) / (1 - FALL_HOLD);
  return p <= 0 ? '' : ftag('d', Math.min(FALL_FRAMES - 1, Math.floor(p * p * FALL_FRAMES)));
}
/** How long a fallen troop takes to tip over and fade. */
export const DEATH_S = 0.5;
/** The blow lasts LUNGE_TICKS in the sim; the view plays it out in seconds so it is smooth at any
 *  frame rate. The sim's flag is on or off, and reading it straight put the piece into the lunge
 *  pose on one frame and yanked it out of it on another — a pop in both directions. */
export const LUNGE_S = LUNGE_TICKS / TICK_RATE;
/** How fast a piece turns round, in `face` per second: a wooden figure pivots on its base, and
 *  the straight mirror flip this replaces popped from one profile to the other on a single frame.
 *  Without turn frames in the atlas it goes edge-on instead, never thinner than TURN_MIN of its
 *  width - which is the sheet-of-paper flip `turnTag` below replaces wherever it can. */
export const TURN_RATE = 11, TURN_MIN = 0.12;
/** `face` at the two views the atlas carries besides the still: the still stands for a whole
 *  face of 1, `_t1` for half way round, `_t0` for head-on, and each is shown while the piece is
 *  nearer it than its neighbours. */
const TURN_SIDE = 0.75, TURN_FRONT = 0.25;
/** Which of them a piece turned this far is drawn as, '' being the still it already has.
 *
 *  A troop is one picture facing right that the board mirrors to face left, so a turn had nothing
 *  in between: squashing it to a sliver and back was the only move left, and it read as a sheet
 *  of paper flipping. The renders now carry two more views of every troop (tools/art3d/pose.py
 *  `swivel`), so the swing is five drawn steps - still, half, head-on, half mirrored, still
 *  mirrored - at full width throughout, and the mirror happens on the head-on view, which is
 *  symmetrical and cannot show it. */
export function turnTag(faceCur: number): string {
  const m = Math.abs(faceCur);
  return m >= TURN_SIDE ? '' : m < TURN_FRONT ? '_t0' : '_t1';
}
/** The blow's shape: out fast over the first third, back over the rest, 0 at both ends. */
export function lungeK(k: number): number {
  return k < 0.3 ? Math.sin((k / 0.3) * (Math.PI / 2)) : Math.cos((((k - 0.3) / 0.7) * Math.PI) / 2);
}

/** Tiles covered per hop: the hop keeps pace with the feet, so a slow giant plods and a quick
 *  troop trots (one rate for all looked like every troop was scurrying). */
export const STRIDE = 0.4;
/** Where in the walk cycle a walker is at time `t`, 0..1 and always climbing. The foot phase above
 *  is a sine of it, so it cannot tell the first half of the cycle from the second: rendered frames
 *  picked off the sine would play forward, then backwards, which is the rocking they replace. */
export function walkPhase(t: number, speed: number): number {
  const perS = (speed * TICK_RATE) / TILE / STRIDE;
  return (t * perS * 0.5) % 1;
}
