// The looks the campaign's stars unlock (D243): pure cosmetics, none of them touches a match's
// numbers. The quick match's board themes (meadow from the start, then desert and snow: the theme
// is only which seed is drawn, sim/map.ts picks it from the seed) and the banners beside the
// player's record -- a cloth colour and an emblem cut from the atlas's first page (no new art).
// Stars are the Normal and the Hard campaign's together (campaignUi.ts allStars), 252 at most.

export interface Banner {
  /** The cloth and its trim. */
  cloth: string;
  trim: string;
  /** The emblem: a frame of the atlas's first page (loaded before the menu). */
  emblem: string;
}

/** The banners, in the order they unlock. The colours keep clear of the two teams' blue and red
 *  only where it matters: the first is the player's own blue, as on the board. */
export const BANNERS: readonly Banner[] = [
  { cloth: '#3f6db3', trim: '#e9c46a', emblem: 'star' },
  { cloth: '#4f8a3c', trim: '#f1e3b5', emblem: 'oak' },
  { cloth: '#c08a2e', trim: '#5a3518', emblem: 'chest' },
  { cloth: '#a8403a', trim: '#f1e3b5', emblem: 'camp' },
  { cloth: '#6b4c9a', trim: '#e9c46a', emblem: 'mystery' },
  { cloth: '#2f8a8a', trim: '#f4f4f4', emblem: 'snowpine' },
  { cloth: '#3b3330', trim: '#d8a24a', emblem: 'warband' },
  { cloth: '#d9b13b', trim: '#6b3d17', emblem: 'hoard' },
];

export type Unlock = { kind: 'theme'; key: string; at: number } | { kind: 'banner'; key: number; at: number };

/** The ladder: what unlocks at how many stars, in that order. Steps close together at first (a
 *  stage or two each) and wider apart later; the last one asks for the whole Normal campaign. */
export const UNLOCKS: readonly Unlock[] = [
  { kind: 'theme', key: 'meadow', at: 0 },
  { kind: 'banner', key: 0, at: 0 },
  { kind: 'theme', key: 'desert', at: 5 },
  { kind: 'banner', key: 1, at: 10 },
  { kind: 'theme', key: 'snow', at: 18 },
  { kind: 'banner', key: 2, at: 27 },
  { kind: 'banner', key: 3, at: 40 },
  { kind: 'banner', key: 4, at: 60 },
  { kind: 'banner', key: 5, at: 85 },
  { kind: 'banner', key: 6, at: 105 },
  { kind: 'banner', key: 7, at: 126 },
];

/** Stars a board theme needs (0 for one not on the ladder: never locked). */
export const themeAt = (key: string): number => UNLOCKS.find((u) => u.kind === 'theme' && u.key === key)?.at ?? 0;
export const bannerAt = (i: number): number => UNLOCKS.find((u) => u.kind === 'banner' && u.key === i)?.at ?? 0;

export const themeOpen = (key: string, stars: number): boolean => stars >= themeAt(key);
export const bannerOpen = (i: number, stars: number): boolean => i >= 0 && i < BANNERS.length && stars >= bannerAt(i);

/** The next unlock still ahead at `stars`, or null when every one is had. */
export const nextUnlock = (stars: number): Unlock | null => UNLOCKS.find((u) => u.at > stars) ?? null;

/** Progress toward the next unlock: from the last step reached (or 0) to the next; 1 when done. */
export function unlockProgress(stars: number): { from: number; to: number; left: number; frac: number } {
  const next = nextUnlock(stars);
  if (!next) return { from: stars, to: stars, left: 0, frac: 1 };
  let from = 0;
  for (const u of UNLOCKS) if (u.at <= stars) from = u.at;
  return { from, to: next.at, left: next.at - stars, frac: (stars - from) / (next.at - from) };
}

/** What `stars` unlocked that `seen` had not: the results' notice. */
export const newUnlocks = (seen: number, stars: number): Unlock[] => UNLOCKS.filter((u) => u.at > seen && u.at <= stars);

/** The board theme a quick match is drawn for: the chosen one if it is open, else '' (random). */
export const pickedTheme = (chosen: string, stars: number): string => (chosen && themeOpen(chosen, stars) ? chosen : '');

/** The banner shown: the chosen one if it is open, else the first. */
export const shownBanner = (chosen: number, stars: number): number => (bannerOpen(chosen, stars) ? chosen : 0);

/** The board's toy that stands for a theme in the pickers (all on the atlas's first page). */
export const THEME_FIG: Readonly<Record<string, string>> = { meadow: 'oak', desert: 'cactus', snow: 'snowpine' };
