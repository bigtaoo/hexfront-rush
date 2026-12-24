// Phase 2 of the proposed numbers: the arena, the expedition, the tasks with the check-in and the
// achievements. Each table is to be moved to src/app/meta/core/economy/<id>.ts (see econTables1.ts).

import { ACHIEVEMENTS } from '../../src/app/achievements';
import { g, type Gift } from './econGift';

// ---------------- economy/arena.ts (ARENA_ECONOMY) ----------------
export const ARENA_P = {
  /** Points per big tier (bronze to king). */
  win: [15, 15, 15, 15, 15, 15],
  lose: [6, 6, 10, 10, 15, 15],
  /** Points on top of a win from this many wins in a row. */
  streak: [{ from: 3, more: 5 }, { from: 5, more: 10 }],
  /** Points that fill a small tier; after a lost promotion match, this percent of them is left. */
  tier: [60, 80, 100, 120, 140, 140], promoKeep: 80,
  /** The tier road: once per small tier (its rank, 1 to 15), and on top for a big tier's first. */
  road: (rank: number): Gift[] => [g('crowns', 60 + 30 * rank), g('plans', 3 + rank), ...(rank % 3 ? [] : [g('ticket', 2), g('gems', 60 + 15 * rank), g('frame', 1)])],
  /** Phase 3: at the turn of the month, by the season's highest big tier. */
  season: [
    [g('crowns', 200), g('gems', 40)],
    [g('crowns', 400), g('gems', 80)],
    [g('crowns', 700), g('gems', 120), g('ticket', 1)],
    [g('crowns', 1100), g('gems', 160), g('ticket', 2)],
    [g('crowns', 1600), g('gems', 220), g('ticket', 3)],
    [g('crowns', 2200), g('gems', 300), g('ticket', 5)],
  ],
};

// ---------------- economy/exped.ts (EXPED_ECONOMY) ----------------
export const EXPED_P = {
  /** The five rivals' power, percent of the run's base: the player's tier's, or `own` percent of
   *  the player's own power when that is more. */
  rivals: [90, 100, 110, 120, 130],
  own: 90,
  /** The buffs, one after every fight won but the last; and the least hp the castle goes on with. */
  buffs: { gold: 30, army: 10, heal: 20, guard: 25, wreck: 20, income: 10 },
  castleMin: 10,
  /** For each match won. */
  steps: [
    [g('crowns', 25), g('medal', 8)],
    [g('crowns', 30), g('medal', 10), g('plans', 1)],
    [g('crowns', 40), g('medal', 14), g('plans', 1)],
    [g('crowns', 50), g('medal', 18), g('plans', 2)],
    [g('crowns', 70), g('medal', 26), g('plans', 3)],
  ],
  /** The medal shop: what a purchase costs and how many a day. A card is of the troop picked. */
  shop: {
    plans: { price: 10, n: 2, daily: 3 },
    common: { price: 8, n: 4, daily: 2 },
    rare: { price: 12, n: 3, daily: 2 },
    epic: { price: 18, n: 2, daily: 2 },
    legendary: { price: 30, n: 1, daily: 2 },
    /** Relic shards, from the commander level the relics open at. */
    shards: { price: 12, n: 2, daily: 1 },
    /** For crowns, not medals: without it crowns pile up from the second month on (econ.md 4.8). */
    plansForCrowns: { price: 400, n: 2, daily: 2 },
  },
};

// ---------------- economy/tasks.ts (TASKS_ECONOMY) ----------------
export const TASKS_P = {
  /** Activity of the two fixed tasks and of each of the four drawn. */
  activity: { login: 10, match: 20, drawn: 20, drawnN: 4 },
  day: [
    { at: 30, gift: [g('crowns', 40)] },
    { at: 60, gift: [g('crowns', 40), g('plans', 2)] },
    { at: 100, gift: [g('crowns', 60), g('ticket', 1)] },
  ],
  week: [
    { at: 150, gift: [g('crowns', 100), g('plans', 10)] },
    { at: 300, gift: [g('crowns', 200), g('card', 6, 2)] },
    { at: 500, gift: [g('gems', 100), g('card', 2, 3)] },
  ],
  /** The seven-day card. */
  checkin: [
    [g('crowns', 50)], [g('plans', 3)], [g('card', 6, 1)], [g('gems', 30)], [g('crowns', 120)], [g('card', 4, 2)], [g('ticket', 5)],
  ],
  /** The twelve there are, and those to be added: how many of them, and what each kind gives. */
  achievements: [
    { of: 'the twelve of achievements.ts', n: ACHIEVEMENTS.length, gift: [g('gems', 30), g('crowns', 60)] },
    { of: 'growth and arena, easy (first days)', n: 8, gift: [g('gems', 20), g('crowns', 60)] },
    { of: 'growth and arena, middle (first month)', n: 8, gift: [g('gems', 40), g('crowns', 150)] },
    { of: 'growth and arena, long (third month on)', n: 6, gift: [g('gems', 80), g('crowns', 400)] },
  ] as { of: string; n: number; gift: Gift[] }[],
};

