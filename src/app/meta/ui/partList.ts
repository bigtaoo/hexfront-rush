// What the meta game shows that is no panel of the shell's: pieces in the game's own screens (the
// results, the campaign's map and brief) and marks laid over the pages. Panels are in panelList.ts;
// showcase/measureReal.mjs goes through both lists and stops when either has something it never opens.

/** Each with the element it is measured in. */
const parts = {
  'rewards.strip': '#result', // ResultStrip: what the match brought
  'arena.climb': '#result', // ClimbStrip, put there by ClimbShow: what the match did to the climb
  'elite.map': '#campaign', // EliteScreens: the third tab, each stage's power and card, the day's repeat
  'elite.brief': '#brief', // both powers, the way to grow, what each goal pays
  'elite.lost': '#result', // the advice after a loss
  'home.guide': '.m-home-say', // GuideMark: the words; the ring is meant to lie over its thing
  'shop.late': '#meta :is(.m-layer.dialog:not(.leaving), .m-toast)', // Checkout.late: paid for, and come with nobody at a button
  'ui.dots': '#meta', // RedDot with a count past nine
} as const satisfies Record<string, string>;

export type PartId = keyof typeof parts;
export const PARTS: Readonly<Record<PartId, string>> = parts;
export const PART_IDS = Object.keys(parts) as readonly PartId[];
