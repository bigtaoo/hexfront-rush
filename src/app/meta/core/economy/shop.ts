// The shop: the numbers (owner: the `shop` session, phase 3; META-PLAN.md 9), as `econ` simulated
// them (docs/meta/econ.md 4.10): the products, what each gives, the trade for gems. The two funds
// are sold and paid out by `pass`, which reads `growth` and `tier` here; the simulation knows every
// field by its name. Tables only, no logic and no save: the calibration changes what is in here and
// nothing else. Prices are in US cents.

import { g } from '../gift';

export const SHOP_ECONOMY = {
  first: { cents: 99, gift: [g('card', 1, 3), g('gems', 300), g('frame', 1)] },
  /** The first purchase of each pack gives twice the gems. */
  gems: [
    { cents: 99, gems: 100 }, { cents: 299, gems: 320 }, { cents: 499, gems: 550 },
    { cents: 999, gems: 1200 }, { cents: 1999, gems: 2600 }, { cents: 4999, gems: 7000 },
  ],
  /** The month card: gems at once and per day, hours the mine cart holds on top, free pulls a day. */
  card: { cents: 499, days: 30, now: 300, daily: 100, idleHours: 4, pulls: 0 },
  /** The growth fund: commander levels, and the gems at each. */
  growth: { cents: 499, at: [5, 10, 15, 20, 25, 30], gems: [300, 500, 700, 1000, 1300, 1700] },
  /** The tier fund: small tiers reached for the first time (the first of each big tier), likewise. */
  tier: { cents: 499, at: [3, 6, 9, 12, 15], gems: [500, 800, 1100, 1400, 1700] },
  noAds: { cents: 299 },
  /** Gems for goods, each with a price and how often a day: the day's limit is what keeps money
   *  from buying the whole climb at once. */
  trade: {
    crowns: { price: 60, gift: g('crowns', 300), daily: 3 },
    plans: { price: 60, gift: g('plans', 6), daily: 3 },
  },
  /** A limited offer, one a week in the simulation. */
  offer: { cents: 499, gift: [g('gems', 600), g('ticket', 5), g('plans', 30), g('crowns', 1500)] },
};
