// What the meta game gives and takes: one shape for every grant and every price, so the wallet, the
// reward rows and the telemetry never need to know which system a thing came from. Plain data only.

/** Things that are counted and spent. */
export const GOODS = [
  'crowns', 'gems', 'ticket', 'plans', // crowns, gems, recruit tickets, building plans
  'card', // a troop's cards; id: its UNIT_KEYS index
  'medal', // expedition medals
  'shard', // relic shards
  'breakcard', // a troop's breakthrough card; id: its UNIT_KEYS index
  'forge', 'egg', // forging stones, mount eggs
] as const;
export type Good = (typeof GOODS)[number];

/** A piece of gear's number: where it is worn (0-5) and its grade (0-3), in one. The seed of its
 *  affixes, its level and the rest are the piece's own (metaState.ts). */
export const gearId = (slot: number, grade: number): number => slot + 6 * grade;
export const gearSlot = (id: number): number => id % 6;
export const gearGrade = (id: number): 0 | 1 | 2 | 3 => Math.min(3, Math.floor(id / 6)) as 0 | 1 | 2 | 3;

/** How many there are of the kinds numbered from 0: gear (six places by four grades), skins (six
 *  castles, four flags), collection pieces (four sets of three). Relics and frames start at 1. */
export const GEAR_N = 24;
export const SKINS_N = 10;
export const PIECES_N = 12;

/** Things that are only ever given: experience, and single pieces kept for good (id: which one). */
export const KEEPSAKES = ['xp', 'relic', 'gear', 'skin', 'piece', 'frame'] as const;
export type Keepsake = (typeof KEEPSAKES)[number];

export type RewardKind = Good | Keepsake;
export const REWARD_KINDS: readonly RewardKind[] = [...GOODS, ...KEEPSAKES];

export interface Reward {
  k: RewardKind;
  /** Which one, for the kinds that have several (card, breakcard, relic, gear, skin, piece, frame). */
  id?: number;
  /** How many, a whole number above 0. */
  n: number;
}

export interface Cost {
  k: Good;
  id?: number;
  n: number;
}
