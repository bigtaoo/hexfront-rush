// What the codex's mastery unlocks (D302): titles shown under the player's record and colours for
// their banner, a ladder on the tiers added up (mastery.ts masteryTotal, 60 at most), beside the
// stars' own ladder (unlocks.ts). No new art: a title is words, a colour is two hex codes painted
// on the banner the stars gave. Pure cosmetics, none touches a match.
//
// A new player lights about sixteen entries in their first match, so the first title comes with
// it; tier 2s come over the next handful of matches (the colours and titles up to 40), and the
// last steps want gold rims, the 30-to-50-match stretch mastery.ts aims tier 3 at.

export interface Paint {
  cloth: string;
  trim: string;
}

/** The banner's colours, in the order they unlock; 0 is the banner's own (unlocks.ts BANNERS). */
export const PAINTS: readonly (Paint | null)[] = [
  null,
  { cloth: '#1f3d6b', trim: '#e9c46a' },
  { cloth: '#2d5a3a', trim: '#d8a24a' },
  { cloth: '#7a2e5c', trim: '#f1e3b5' },
  { cloth: '#e8e2d0', trim: '#8a5a2b' },
  { cloth: '#1c1a19', trim: '#f0c64a' },
];

/** How many titles there are (text keys ttl_0 ..). */
export const TITLE_COUNT = 6;

export type MasteryReward = { kind: 'title'; key: number; at: number } | { kind: 'paint'; key: number; at: number };

/** The ladder, by tiers: a title, then a colour, and so on; the last title is every gold rim. */
export const MASTERY_UNLOCKS: readonly MasteryReward[] = [
  { kind: 'title', key: 0, at: 8 },
  { kind: 'paint', key: 1, at: 16 },
  { kind: 'title', key: 1, at: 20 },
  { kind: 'paint', key: 2, at: 26 },
  { kind: 'title', key: 2, at: 30 },
  { kind: 'paint', key: 3, at: 35 },
  { kind: 'title', key: 3, at: 40 },
  { kind: 'paint', key: 4, at: 45 },
  { kind: 'title', key: 4, at: 50 },
  { kind: 'paint', key: 5, at: 55 },
  { kind: 'title', key: 5, at: 60 },
];

const at = (kind: MasteryReward['kind'], i: number): number => MASTERY_UNLOCKS.find((u) => u.kind === kind && u.key === i)?.at ?? 0;
export const titleAt = (i: number): number => at('title', i);
export const paintAt = (i: number): number => at('paint', i);

export const titleOpen = (i: number, tiers: number): boolean => i >= 0 && i < TITLE_COUNT && tiers >= titleAt(i);
export const paintOpen = (i: number, tiers: number): boolean => i >= 0 && i < PAINTS.length && tiers >= paintAt(i);

/** The title shown: the one chosen if it is open; with none chosen (-1), the highest open one;
 *  -1 when none is. */
export function shownTitle(chosen: number, tiers: number): number {
  if (chosen >= 0 && titleOpen(chosen, tiers)) return chosen;
  let best = -1;
  for (let i = 0; i < TITLE_COUNT; i++) if (titleOpen(i, tiers)) best = i;
  return best;
}

/** The colours shown: the ones chosen if they are open, else the banner's own (0). */
export const shownPaint = (chosen: number, tiers: number): number => (paintOpen(chosen, tiers) ? chosen : 0);

/** What the tiers unlocked that `before` had not (the results' notice). */
export const newMasteryRewards = (before: number, after: number): MasteryReward[] =>
  MASTERY_UNLOCKS.filter((u) => u.at > before && u.at <= after);

/** The next reward still ahead, or null when every one is had. */
export const nextMasteryReward = (tiers: number): MasteryReward | null => MASTERY_UNLOCKS.find((u) => u.at > tiers) ?? null;

/** Progress toward the next reward, from the last one reached (or 0); frac 1 when all are had. */
export function masteryProgress(tiers: number): { from: number; to: number; left: number; frac: number } {
  const next = nextMasteryReward(tiers);
  if (!next) return { from: tiers, to: tiers, left: 0, frac: 1 };
  let from = 0;
  for (const u of MASTERY_UNLOCKS) if (u.at <= tiers) from = u.at;
  return { from, to: next.at, left: next.at - tiers, frac: (tiers - from) / (next.at - from) };
}
