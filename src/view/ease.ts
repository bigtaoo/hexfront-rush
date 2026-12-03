// Shared easing curves for the view and the DOM-side helpers. Each takes k in [0,1] (clamped) and
// returns the eased fraction; easeOutBack overshoots past 1 on the way. One home for these so a
// pop, a slide and a fade across the HUD, the overlays and the buildings move the same way.

export const clamp01 = (k: number): number => (k <= 0 ? 0 : k >= 1 ? 1 : k);
export const smoothstep = (k: number): number => {
  const t = clamp01(k);
  return t * t * (3 - 2 * t);
};
export const easeInQuad = (k: number): number => {
  const t = clamp01(k);
  return t * t;
};
export const easeOutQuad = (k: number): number => {
  const t = clamp01(k);
  return t * (2 - t);
};
export const easeOutCubic = (k: number): number => {
  const t = 1 - clamp01(k);
  return 1 - t * t * t;
};
/** Overshoots by about 10% at s = 1.70158 before settling at 1: for pops and banners. */
export const easeOutBack = (k: number, s = 1.70158): number => {
  const t = clamp01(k) - 1;
  return 1 + t * t * ((s + 1) * t + s);
};
