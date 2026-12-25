// What a recruiting pool is: plain data, whole. The rolling (roll.ts), the paying (recruit.ts) and both
// panels read a pool and know none by name, so another one is another file: a `pool.ts` in its own
// system's directory with a Pool as its default export (poolList.ts finds it).

import type { MetaAd } from '../core/economy/ads';
import type { MetaEvents } from '../core/metaBus';
import type { MetaState } from '../core/metaState';
import type { Good, Reward } from '../core/reward';
import type { SystemId } from '../core/systems';
import type { IconName } from '../ui/iconList';
import type { Rarity } from '../ui/words';

/** One thing a pull can give. */
export interface Prize {
  give: Reward;
  /** What it is called and looks like, where the reward's own kind does not say it (a relic's own
   *  name): a key of the meta words, an icon of the kit's list. */
  word?: string;
  icon?: IconName;
}

/** What comes equally often: a rarity. */
export interface Lot {
  /** How often, a whole number: the chance is its share of all the pool's lots. */
  weight: number;
  rarity: Rarity;
  /** What it is one of, each as likely as the next. */
  prizes: readonly Prize[];
  /** A key of the meta words for what the odds call it; the rarity's name without. */
  word?: string;
}

export interface Pool {
  /** Its name on the bus and in the telemetry. */
  id: MetaEvents['pull']['pool'];
  /** Whose it is: the pool is there when that system is open to the player (metaGate.ts), and the
   *  pools stand in the systems' order. */
  system: SystemId;
  /** Its record in the save, and the word that goes into every seed. No two pools share either. */
  save: { [K in keyof MetaState]: MetaState[K] extends MetaState['pull'] ? K : never }[keyof MetaState];
  seed: string;
  /** Gems for one pull, and for ten at once. */
  one: number;
  ten: number;
  /** The good that is one pull each; none: gems only. */
  ticket?: Good;
  /** Pulls a day for nothing: the save knows the day of the last, so 1 or 0. */
  freeDaily: number;
  /** The same for a week, Monday to Sunday, where there is none a day; nothing: none. */
  freeWeekly?: number;
  /** The rewarded ad that is one pull. */
  ad?: MetaAd;
  /** The lots, the best last: that one is what the guarantee gives. */
  lots: readonly Lot[];
  /** The last lot comes with this pull at the latest, counted from the last time it did. */
  pity: number;
  /** Keys of the meta words: its name on the switcher; "{n} pulls to a certain ..."; the same when it
   *  is the very next pull; what the odds say under the table, a line each ({n}: `pity`, {p}: the
   *  best lot's share of all pulls with the guarantee counted in). */
  words: { name: string; sure: string; next: string; rules: readonly string[] };
}
