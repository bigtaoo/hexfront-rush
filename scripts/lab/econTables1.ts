// Phase 1 of the proposed numbers, one table per system, each to be moved to src/app/meta/core/
// economy/<id>.ts by the session that owns it. The names of the fields are part of the proposal:
// econTables.ts takes a real table's field instead of the one here as soon as it is there.

import { g, gifts, type Gift } from './econGift';

// ---------------- economy/units.ts (UNITS_ECONOMY) ----------------
export const UNITS_P = {
  /** Percent of the standard hp and damage a level adds (`calib` decides; the plan says 6). */
  hp: 4, atk: 4,
  /** Cards from level i + 1 to i + 2, per rarity (common, rare, epic, legendary). */
  cards: [
    [4, 8, 16, 30, 50, 70, 100, 140, 190, 250, 330, 430, 560, 720],
    [2, 4, 8, 15, 25, 36, 52, 72, 98, 130, 170, 220, 285, 365],
    [2, 3, 5, 9, 14, 20, 28, 38, 50, 66, 86, 110, 140, 180],
    [1, 2, 4, 6, 10, 14, 19, 26, 34, 44, 56, 72, 92, 120],
  ],
  /** Crowns for the same steps, the same for every troop. */
  crowns: [20, 40, 70, 120, 190, 280, 400, 550, 730, 950, 1200, 1500, 1850, 2250],
  /** Crowns for a card of a troop at the top level (it has nothing left to do). */
  spare: [2, 4, 10, 60],
};

// ---------------- economy/city.ts (CITY_ECONOMY) ----------------
export const CITY_P = {
  /** From level i + 1 to i + 2, the same for all four buildings. */
  plans: [3, 4, 6, 8, 10, 12, 14, 17, 20, 22, 25, 27, 29, 32, 34, 37, 39, 41, 43, 45, 47, 49, 51, 54, 57, 60, 63, 66, 69],
  crowns: [40, 70, 110, 150, 190, 230, 270, 300, 330, 360, 390, 420, 450, 480, 560, 680, 800, 930, 1060, 1200, 1350, 1500, 1650, 1800, 1950, 2100, 2250, 2400, 2550],
  /** Percent per level above the first. */
  castle: { hp: 3, guard: [25, 50, 100] },
  mine: { income: 0.4, gold: [15, 30, 50] },
  tower: { dmg: 3, towers: [0, 1, 2] },
  /** The rarity of the barracks that stands from the start (-1: none). */
  barracks: { hp: 0.5, rarity: [-1, 0, 1] },
  /** The levels the steps above come at. */
  steps: [10, 20, 30],
};

// ---------------- economy/recruit.ts (RECRUIT_ECONOMY) ----------------
export const RECRUIT_P = {
  one: 100, ten: 900,
  /** Percent per rarity; a legendary at the latest on this pull. */
  odds: [55, 30, 12, 3], pity: 30,
  /** Cards a pull of each rarity gives (all of one troop). */
  cards: [10, 6, 4, 2],
  freeDaily: 1,
};

// ---------------- economy/idle.ts (IDLE_ECONOMY) ----------------
export const IDLE_P = {
  /** Crowns an hour: base + the mine's level x perMine + the big tier (0 to 5) x perTier. */
  base: 6, perMine: 0.3, perTier: 2,
  /** A card every so many hours, and its rarity's odds; a plan every so many. */
  cardHours: 2, cardOdds: [65, 35, 0, 0], planHours: 6,
  /** Hours it holds; the month card's are the perk's (Perks.idleHours). */
  capHours: 8, rushHours: 2,
};

// ---------------- economy/rewards.ts (REWARDS_ECONOMY) ----------------
/** A campaign goal's one-time reward, by chapter (0 to 5): the clear, the events' star, the par's. */
const clear = (c: number, boss: boolean): Gift[] => gifts(g('crowns', 40 + 20 * c), g('plans', 2 + c), g('gems', boss ? 30 : 0));
const events = (c: number): Gift[] => gifts(g('crowns', 20 + 5 * c), g('plans', 1));
const par = (c: number): Gift[] => gifts(g('crowns', 20 + 5 * c), g('gems', 5));

export const REWARDS_P = {
  win: { crowns: 30, xp: 20, cards: 4 },
  lose: { crowns: 10, xp: 10, cards: 2 },
  /** Which of the fielded troops a card is of: weight per rarity. */
  cardWeight: [10, 7, 4, 2],
  /** Percent of the crowns, per big tier in the arena and per difficulty in a quick match (an easy
   *  one farmed all day must not pay like a real one). */
  arenaPct: [100, 120, 140, 160, 180, 200],
  quickPct: [50, 80, 100, 120],
  /** The first win of the day, per mode. */
  firstWin: [g('crowns', 20)],
  /** The face-down cards after a win: weight and what is under it. */
  flip: [
    { w: 34, gift: g('crowns', 40) },
    { w: 34, gift: g('card', 4) },
    { w: 24, gift: g('plans', 3) },
    { w: 5, gift: g('ticket', 1) },
    { w: 3, gift: g('gems', 20) },
  ],
  /** One time only: the tutorial's match, and each goal of each campaign stage. */
  tutorial: [g('card', 4, 0), g('crowns', 40)],
  campaign: {
    normal: { clear, events, par },
    hard: {
      clear: (c: number, boss: boolean): Gift[] => gifts(g('crowns', 80 + 30 * c), g('plans', 4 + c), g('gems', boss ? 50 : 0)),
      events: (c: number): Gift[] => gifts(g('crowns', 30 + 10 * c), g('plans', 2)),
      par: (c: number): Gift[] => gifts(g('crowns', 30 + 10 * c), g('gems', 10)),
    },
  },
  /** What a player from before the meta game gets on top of the goals they hold (which are paid as
   *  the campaign pays them): experience per star. */
  welcomeXpPerStar: 6,
};

// ---------------- economy/commander.ts (the road; the curve is there already) ----------------
/** What reaching commander level `lv` (2 to 60) gives, once. */
export function roadGift(lv: number): Gift[] {
  if (lv % 10 === 0) return [g('gems', 60), g('ticket', 2), g('card', 2 + Math.floor(lv / 20), 3)];
  if (lv % 5 === 0) return [g('gems', 40), g('ticket', 1), g('card', 3 + Math.floor(lv / 10), 2)];
  return lv % 2 ? [g('crowns', 30 + 8 * lv)] : [g('plans', 2 + Math.floor(lv / 4)), g('crowns', 10 + 2 * lv)];
}
export const COMMANDER_P = { road: roadGift };
