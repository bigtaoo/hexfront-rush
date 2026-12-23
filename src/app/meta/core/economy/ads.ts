// The meta game's rewarded placements (META-PLAN.md section 9), each with its uses a day. The ids
// are the Bridge's too: vite.playgama.config.js names the same four (adPlacements.test.ts).

export const META_ADS = {
  /** Turns over the rest of the reward cards after a match. */
  flip_all: 3,
  /** Two hours of the mine cart at once. */
  idle_rush: 3,
  /** One more pull. */
  free_pull: 1,
  /** Two hours less for an egg in its nest (economy/mounts.ts). */
  hatch_rush: 3,
} as const;
export type MetaAd = keyof typeof META_ADS;
export const META_AD_IDS = Object.keys(META_ADS) as MetaAd[];

/** What the month card gives without an ad (still within the day's uses). */
export const CARD_FREE: ReadonlySet<MetaAd> = new Set<MetaAd>(['flip_all', 'idle_rush']);
