// What was paid for and came by itself, as the save keeps it until the player has been told
// (shop/lateGoods.ts): a list of purchases, each with what it gave. Shown as it stands, so a line
// that names no real thing is dropped here.

import { UNIT_KEYS } from '../../../sim/rules';
import { COUNT_MAX, type Field } from './fields';
import { GEAR_N, PIECES_N, REWARD_KINDS, SKINS_N, type Reward, type RewardKind } from './reward';

export interface Late {
  /** The product's id. */
  id: string;
  /** Empty for what is not a thing to hold: no ads, a fund, a pass. */
  items: Reward[];
}

/** Notes a save holds; past that the oldest go. */
export const LATE_MAX = 20;
/** Things one note lists: more than any product gives. */
const ITEMS_MAX = 20;

/** The kinds that say which one, and the numbers they go by. */
const WHICH: Partial<Record<RewardKind, readonly [lo: number, hi: number]>> = {
  card: [0, UNIT_KEYS.length - 1], breakcard: [0, UNIT_KEYS.length - 1], gear: [0, GEAR_N - 1],
  skin: [0, SKINS_N - 1], piece: [0, PIECES_N - 1], relic: [1, 400], frame: [1, 400],
};

const within = (v: unknown, lo: number, hi: number): v is number => Number.isSafeInteger(v) && (v as number) >= lo && (v as number) <= hi;

function item(v: unknown): Reward | null {
  const r = (v ?? {}) as Record<string, unknown>, k = REWARD_KINDS.find((x) => x === r.k);
  if (!k || !within(r.n, 1, COUNT_MAX)) return null;
  const which = WHICH[k];
  if (!which) return { k, n: r.n };
  return within(r.id, ...which) ? { k, id: r.id, n: r.n } : null;
}

function note(v: unknown): Late | null {
  const r = (v ?? {}) as Record<string, unknown>;
  if (typeof r.id !== 'string' || !/^\w{1,40}$/.test(r.id) || !Array.isArray(r.items)) return null;
  const items = r.items.map(item).filter((x) => x !== null).slice(0, ITEMS_MAX);
  return items.length || !r.items.length ? { id: r.id, items } : null;
}

export const lateNotes = (): Field<Late[]> => ({
  fresh: () => [],
  clean: (v) => (Array.isArray(v) ? v.map(note).filter((x) => x !== null).slice(-LATE_MAX) : []),
});
