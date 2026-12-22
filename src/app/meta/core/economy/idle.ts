// The mine cart: the numbers (owner: the `idle` session, phase 1; META-PLAN.md 6.4). Tables only,
// no logic and no save: the calibration changes what is in here and nothing else. As `econ`
// simulated them (docs/meta/econ.md 4.4): more than this and the cart outgrows the matches.
//
// Whole hours throughout, and `rushHours` a divisor of both `cardHours` and `planHours` or the
// other way round (idle/haul.ts counts them on one grid).

export const IDLE_ECONOMY = {
  /** Crowns an hour: the cart itself, each level of the gold mine, each big tier of the arena. */
  base: 6,
  perMine: 0.3,
  perTier: 2,
  /** A troop card this often, and its rarity's odds (common, rare, epic, legendary). */
  cardHours: 2,
  cardOdds: [65, 35, 0, 0],
  /** A building plan this often. */
  planHours: 6,
  /** The cart is full after this long, and loads no more. */
  capHours: 8,
  /** What one quick haul (the ad `idle_rush`, economy/ads.ts) brings at once. */
  rushHours: 2,
} as const;
