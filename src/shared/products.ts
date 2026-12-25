// Everything sold for money, by the id it has in every host's console: the one list the shop, the
// pass, the hosts' config and the console are written from. An id here is for good: a purchase
// that was cut short is found again by it. What each one costs and gives is in the economy tables
// (economy/shop.ts, economy/pass.ts); a system registers it at the till under its id here.

/** once: bought one time and never consumed (Product.owned). many: consumed as soon as it is given. */
export type ProductKind = 'once' | 'many';

export const PRODUCTS = {
  // shop
  first_pack: 'once',
  gems_1: 'many', gems_2: 'many', gems_3: 'many', gems_4: 'many', gems_5: 'many', gems_6: 'many',
  month_card: 'many',
  no_ads: 'once',
  /** The limited offers: the week's own, after a new big tier, after lost matches, a few cards short. */
  offer_week: 'many', offer_tier: 'many', offer_supply: 'many', offer_cards: 'many',
  // pass
  pass_gold: 'many', pass_king: 'many',
  /** From the advanced pass to the supreme one, for the difference. */
  pass_up: 'many',
  fund_growth: 'once', fund_tier: 'once',
} as const satisfies Record<string, ProductKind>;

export type ProductId = keyof typeof PRODUCTS;
export const PRODUCT_IDS = Object.keys(PRODUCTS) as readonly ProductId[];
