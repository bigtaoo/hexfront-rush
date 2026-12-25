// Phase 3 of the proposed numbers: the shop and the season's pass. Prices are in US cents. Each table
// is to be moved to src/app/meta/core/economy/<id>.ts (see econTables1.ts).

import { g, type Gift } from './econGift';

// ---------------- economy/shop.ts (SHOP_ECONOMY) ----------------
export const SHOP_P = {
  first: { cents: 99, gift: [g('card', 1, 3), g('gems', 300), g('frame', 1)] },
  /** The first purchase of each pack gives twice the gems. */
  gems: [
    { cents: 99, gems: 100 }, { cents: 299, gems: 320 }, { cents: 499, gems: 550 },
    { cents: 999, gems: 1200 }, { cents: 1999, gems: 2600 }, { cents: 4999, gems: 7000 },
  ],
  /** `pulls`: free pulls a day on top. The plan has none; econ.md says what one would do. */
  card: { cents: 499, days: 30, now: 300, daily: 100, idleHours: 4, pulls: Number(process.env.CARD_PULLS) || 0 },
  /** Commander levels, and tiers' first: gems, about ten times what the price buys. */
  growth: { cents: 499, at: [5, 10, 15, 20, 25, 30], gems: [300, 500, 700, 1000, 1300, 1700] },
  tier: { cents: 499, at: [3, 6, 9, 12, 15], gems: [500, 800, 1100, 1400, 1700] },
  noAds: { cents: 299 },
  /** Gems for goods, each with a price and how often a day: the day's limit is what keeps money
   *  from buying the whole climb at once. */
  trade: {
    crowns: { price: 60, gift: g('crowns', 300), daily: 3 },
    plans: { price: 60, gift: g('plans', 6), daily: 3 },
  },
  /** The limited offers a heavy spender takes: one a week. */
  offer: { cents: 499, gift: [g('gems', 600), g('ticket', 5), g('plans', 30), g('crowns', 1500)] as Gift[] },
};

// ---------------- economy/pass.ts (PASS_ECONOMY) ----------------
/** The free track's reward at pass level `lv` (1 to 30). */
const free = (lv: number, _mounts = false, skin = false): Gift[] => {
  if (skin && lv === 30) return [...free(lv), g('skin', 1)];
  if (lv % 10 === 0) return [g('ticket', 2), g('gems', 50)];
  if (lv % 5 === 0) return [g('gems', 50)];
  return [[g('crowns', 100)], [g('plans', 4)], [g('card', 6, 1)], [g('card', 3, 2)], [g('crowns', 100)]][lv % 5]!;
};
export const PASS_P = {
  levels: 30, activity: 80,
  /** Levels the top one jumps ahead, and rewards beyond the last level it can use them for. */
  jump: 10,
  advanced: 499, supreme: 999,
  free,
  /** The paid track: as much again on top, so twice in all, and the season's castle skin at 30. */
  paid: (lv: number, _mounts = false): Gift[] => (lv === 30 ? [...free(lv), g('skin', 1)] : free(lv)),
};
