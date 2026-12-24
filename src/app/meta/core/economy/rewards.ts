// The match rewards: the numbers (owner: the `rewards` session, phase 1; META-PLAN.md 7.1): crowns,
// experience and cards per mode, the reward cards' odds, the campaign's one-time rewards (paid by
// `commander`, which reads `campaign` and `welcomeXpPerStar` here). Tables only, no logic and no save:
// the calibration changes what is in here and nothing else. As `econ` simulated them (docs/meta/econ.md 4.5).

import { g, gifts, type Gift } from '../gift';

/** A campaign goal's one-time reward, by chapter (0 to 5): the clear, the events' star, the par's. */
const clear = (c: number, boss: boolean): Gift[] => gifts(g('crowns', 40 + 20 * c), g('plans', 2 + c), g('gems', boss ? 30 : 0));
const events = (c: number): Gift[] => gifts(g('crowns', 20 + 5 * c), g('plans', 1));
const par = (c: number): Gift[] => gifts(g('crowns', 20 + 5 * c), g('gems', 5));

export const REWARDS_ECONOMY = {
  win: { crowns: 30, xp: 20, cards: 4 },
  lose: { crowns: 10, xp: 10, cards: 2 },
  /** Which of the fielded troops a card is of: weight per rarity. */
  cardWeight: [10, 7, 4, 2],
  /** Percent of the crowns, per big tier in the arena and per difficulty in a quick match (an easy
   *  one farmed all day must not pay like a real one). */
  arenaPct: [100, 120, 140, 160, 180, 200],
  quickPct: [50, 80, 100, 120],
  /** A campaign stage won before, played again below one's power (D559): percent of the crowns by the
   *  stage's recommended power as a percent of one's own. From `from` up all of them, `less` points off
   *  for every tenth begun below it, never under `least`; below `cardsUnder` only `cards` cards. */
  stage: { from: 90, less: 15, least: 40, cardsUnder: 70, cards: 2 },
  /** A match against a friend (D400): what a lost match pays, won or lost, with no reward cards and no
   *  first win, and nothing under this many seconds. Two devices of one player giving up in turn would
   *  otherwise be the best paid game there is. */
  onlineMinSecs: 60,
  /** And so many of them a UTC day; the next ones are experience alone (D560). */
  onlineDaily: 5,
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
  /** One time only: the tutorial's match, and each goal of each campaign stage. The tutorial's cards
   *  are the militia's (troop 0, not rarity 0): the guide's first step is to upgrade it (D562). */
  tutorial: [{ ...g('card', 4), id: 0 }, g('crowns', 40)],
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
} as const;
