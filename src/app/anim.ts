// The DOM's own animations: the panels coming and going (dom.ts show) and the results' reveal
// (result.ts). They run on the Web Animations API with the
// curves of view/ease.ts: a curve is sampled into keyframes the browser joins with straight lines,
// so a panel, a chip and a token on the board all move the same way, and none of them inlines a
// cubic-bezier of its own. Reduced motion (view/motion.ts) keeps the fades and drops the rest:
// nothing rises, nothing pops, and the reveal is one short fade.

import { easeInQuad, easeOutBack, easeOutCubic } from '../view/ease';

type Frame = Record<string, string | number>;

/** Steps a curve is cut into: at 12 the straight pieces are under a pixel apart on a 16 px rise. */
const STEPS = 12;

/** `curve` sampled at STEPS + 1 even offsets, each one turned into a keyframe by `at`. */
export function sampled(curve: (k: number) => number, at: (e: number) => Frame, steps = STEPS): Frame[] {
  const out: Frame[] = [];
  for (let i = 0; i <= steps; i++) out.push({ ...at(curve(i / steps)), offset: i / steps });
  return out;
}

const lerp = (a: number, b: number, e: number): number => a + (b - a) * e;
const px = (v: number): string => `${Math.round(v * 100) / 100}px`;
const num = (v: number): number => Math.round(v * 1000) / 1000;

/** A panel coming in: a fade and a short rise (only the fade with reduced motion). */
export const enterFrames = (calm: boolean, rise = 12): Frame[] =>
  sampled(easeOutCubic, (e): Frame => (calm ? { opacity: num(e) } : { opacity: num(e), transform: `translateY(${px(lerp(rise, 0, e))})` }));

/** A panel's contents rising into place under its fade (the fade is the panel's own). */
export const riseFrames = (rise = 12): Frame[] => sampled(easeOutCubic, (e) => ({ transform: `translateY(${px(lerp(rise, 0, e))})` }));

/** A panel going: a fade, quicker than the way in. */
export const exitFrames = (): Frame[] => sampled(easeInQuad, (e) => ({ opacity: num(1 - e) }));

/** A result's piece popping in: rising into place from `rise` px below, a little past it and back
 *  (easeOutBack). The fade is over in the first third, so the overshoot is seen at full colour.
 *  A rise, not a growth: a piece scaled up from small is drawn again at its full size when it lands,
 *  fourteen of them at once, and on a phone's GPU (the Galaxy A16) that held the screen for a
 *  second of 100 ms frames; a moved piece is drawn once (D195). */
export const popFrames = (calm: boolean, rise = 18): Frame[] =>
  calm
    ? sampled(easeOutCubic, (e) => ({ opacity: num(e) }))
    : sampled((k) => k, (k) => ({ opacity: num(easeOutCubic(Math.min(1, k * 3))), transform: `translateY(${px(lerp(rise, 0, easeOutBack(k)))})` }));

/** The browser can animate here (not in a test's node, nor an old engine). */
const can = (el: Element): boolean => typeof (el as HTMLElement).animate === 'function';

/** Plays `frames` on `el` over `ms` after `delay`; the first frame holds through the delay. */
export function play(el: Element, frames: Frame[], ms: number, delay = 0, extra: KeyframeAnimationOptions = {}): Animation | null {
  if (!can(el)) return null;
  return (el as HTMLElement).animate(frames as Keyframe[], { duration: ms, delay, fill: 'backwards', ...extra });
}
