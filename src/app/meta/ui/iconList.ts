// Every picture the meta screens of all five releases ask for, by its frozen name (docs/meta/kit.md,
// "Icons"). A screen asks MetaIcon.ts for a name; until the picture is drawn a wooden block with a
// letter stands in its place, so no screen waits for the art and none breaks without it. To hand one
// in: put <name>.webp, at this list's size, into icons/ next to this file. Nothing else changes.
//
// All of them in the look of art/STYLE.md: a carved, painted wooden toy, lit from the upper left,
// transparent around it, no text in the picture, no blue. They are drawn at a half to a third of this
// size on the screen, so the shape must read at 40 px.

/** The sizes a picture is delivered in, by what it is for. */
export const ICON_SIZE = {
  /** A thing in a tile, a row or a pill. */
  tile: [128, 128],
  /** A page of the bottom bar, an entry at the side of the home page. */
  nav: [128, 128],
  /** An emblem shown alone: a tier, a chest. */
  badge: [256, 256],
  /** The picture of a whole panel: a building, the minecart. */
  hero: [512, 512],
  /** A banner's picture, across a card of the adventure page. */
  banner: [720, 280],
  /** A playing card, upright. */
  card: [192, 256],
} as const satisfies Record<string, readonly [number, number]>;
export type IconUse = keyof typeof ICON_SIZE;

export interface IconSpec {
  use: IconUse;
  /** A picture the game already has that says the same until this one is drawn. */
  stand?: string;
}

const icon = (use: IconUse, stand?: string): IconSpec => (stand ? { use, stand } : { use });

/** The pictures with a name of their own. What each one shows is written for whoever draws it in
 *  tools/art3d/icondesc.json: a player's phone has no use for it. */
export const ICONS = {
  // the five pages
  nav_shop: icon('nav'),
  nav_units: icon('nav'),
  nav_battle: icon('nav', 'ui/icons/swords.webp'),
  nav_city: icon('nav', 'ui/icons/castle.webp'),
  nav_adventure: icon('nav'),

  // rewards and prices (core/reward.ts), the kinds that are not numbered
  rw_crowns: icon('tile', 'ui/crown.webp'),
  rw_gems: icon('tile'),
  rw_ticket: icon('tile'),
  rw_plans: icon('tile'),
  rw_medal: icon('tile', 'ui/icons/medal.webp'),
  rw_shard: icon('tile'),
  rw_forge: icon('tile'),
  rw_egg: icon('tile'),
  rw_xp: icon('tile', 'ui/star.webp'),

  // the recruit table and the results' three cards
  card_back: icon('card'),
  card_back_relic: icon('card'),
  card_common: icon('card'),
  card_rare: icon('card'),
  card_epic: icon('card'),
  card_legendary: icon('card'),
  card_any: icon('tile', 'ui/icons/cards.webp'),
  in_recruit: icon('nav'),

  // the castle page: the four buildings
  bld_castle: icon('hero', 'ui/icons/castle.webp'),
  bld_mine: icon('hero', 'ui/icons/pickaxe.webp'),
  bld_tower: icon('hero'),
  bld_barracks: icon('hero', 'ui/icons/swords.webp'),

  // the gold mine's cart, on the home page and in its panel
  cart_empty: icon('hero'),
  cart_half: icon('hero'),
  cart_full: icon('hero'),

  // chests: the tasks' milestones, the shop, the roads; each closed and open
  chest_wood: icon('badge', 'ui/icons/chest.webp'),
  chest_wood_open: icon('badge'),
  chest_silver: icon('badge'),
  chest_silver_open: icon('badge'),
  chest_gold: icon('badge'),
  chest_gold_open: icon('badge'),

  // the arena's tiers: one emblem per tier, its three steps told by one, two or three studs
  tier_bronze_3: icon('badge'),
  tier_bronze_2: icon('badge'),
  tier_bronze_1: icon('badge'),
  tier_silver_3: icon('badge'),
  tier_silver_2: icon('badge'),
  tier_silver_1: icon('badge'),
  tier_gold_3: icon('badge'),
  tier_gold_2: icon('badge'),
  tier_gold_1: icon('badge'),
  tier_platinum_3: icon('badge'),
  tier_platinum_2: icon('badge'),
  tier_platinum_1: icon('badge'),
  tier_diamond_3: icon('badge'),
  tier_diamond_2: icon('badge'),
  tier_diamond_1: icon('badge'),
  tier_king: icon('badge', 'ui/crown.webp'),

  // entries: the sides of the home page, the profile, the castle page's lower rows
  in_tasks: icon('nav'),
  in_checkin: icon('nav', 'ui/icons/calendar.webp'),
  in_idle: icon('nav', 'ui/icons/pickaxe.webp'),
  in_road: icon('nav', 'ui/icons/flags.webp'),
  in_arena: icon('nav', 'ui/icons/swords.webp'),
  in_season: icon('nav'),
  in_first: icon('nav'),
  in_month: icon('nav'),
  in_offer: icon('nav'),
  in_noads: icon('nav'),
  in_pass: icon('nav'),
  in_fund: icon('nav'),
  in_rankfund: icon('nav'),
  in_relics: icon('nav'),
  in_talent: icon('nav'),
  in_elite: icon('nav'),
  in_gear: icon('nav'),
  in_mounts: icon('nav'),
  in_skins: icon('nav'),
  in_sets: icon('nav'),
  in_codex: icon('nav', 'ui/icons/cards.webp'),
  in_achievements: icon('nav', 'ui/icons/medal.webp'),
  in_board: icon('nav'),
  in_record: icon('nav'),
  in_settings: icon('nav', 'ui/icons/gear.webp'),

  // the adventure page's banners
  bn_campaign: icon('banner'),
  bn_exped: icon('banner'),
  bn_daily: icon('banner'),
  bn_quick: icon('banner'),
  bn_online: icon('banner'),
  bn_elite: icon('banner'),
  bn_arena: icon('banner'),

  // what a level changes: the rows of the now / after table, the talents, the expedition's cards
  st_power: icon('tile'),
  st_hp: icon('tile'),
  st_dmg: icon('tile'),
  st_speed: icon('tile'),
  st_range: icon('tile'),
  st_wreck: icon('tile'),
  st_heal: icon('tile'),
  st_castle: icon('tile', 'ui/icons/castle.webp'),
  st_guard: icon('tile', 'ui/shield.webp'),
  st_tower: icon('tile'),
  st_barracks: icon('tile'),
  st_train: icon('tile'),
  st_gold: icon('tile'),
  st_income: icon('tile'),
  st_store: icon('tile'),
  cls_melee: icon('tile'),
  cls_ranged: icon('tile'),
  cls_heavy: icon('tile'),
  cls_support: icon('tile'),
  tl_attack: icon('badge'),
  tl_defense: icon('badge'),
  tl_economy: icon('badge'),
  buff_gold: icon('card'),
  buff_army: icon('card'),
  buff_heal: icon('card'),
  buff_guard: icon('card'),
  buff_wreck: icon('card'),
  buff_income: icon('card'),

  // the shop's packs, smallest first; the cards of the month and of the pass
  pack_gems_1: icon('badge'),
  pack_gems_2: icon('badge'),
  pack_gems_3: icon('badge'),
  pack_gems_4: icon('badge'),
  pack_gems_5: icon('badge'),
  pack_gems_6: icon('badge'),
  pack_crowns_1: icon('badge'),
  pack_crowns_2: icon('badge'),
  pack_crowns_3: icon('badge'),
  pack_first: icon('hero'),
  pack_month: icon('hero'),
  pack_pass: icon('hero'),
  pack_offer: icon('hero'),

  // eggs by quality, and the empty places
  egg_common: icon('badge'),
  egg_rare: icon('badge'),
  egg_epic: icon('badge'),
  slot_empty: icon('tile'),
  slot_locked: icon('tile'),
  avatar: icon('badge', 'ui/icons/castle.webp'),
} as const satisfies Record<string, IconSpec>;

/** The kinds that come in several: how many, from which number, and which ones they are. */
export interface IconSeries {
  use: IconUse;
  from: number;
  names: readonly string[];
}
const TROOPS = ['militia', 'slinger', 'shield', 'bowman', 'healer', 'ogre', 'adept', 'breaker', 'colossus', 'drake'] as const;

/** Reward icons by number: `rw_card_3` is the bowman's card. A relic is counted from 1, as the match's
 *  own setting has 0 for "none" (core/loadoutSide.ts), and so is an avatar frame, whose 0 is the plain
 *  one (core/frames.ts); everything else from 0. A series may grow at its
 *  end; a number that is taken keeps its meaning, since saves hold it. */
export const ICON_SERIES = {
  rw_card: { use: 'tile', from: 0, names: TROOPS },
  rw_breakcard: { use: 'tile', from: 0, names: TROOPS },
  rw_relic: { use: 'badge', from: 1, names: ['war banner', 'golden cup', 'guardian stone', 'battering ram', 'horn'] },
  rw_gear: { use: 'tile', from: 0, names: ['helmet', 'armour', 'gloves', 'boots', 'weapon', 'ring'] },
  rw_skin: {
    use: 'badge', from: 0,
    names: ['castle: autumn', 'castle: winter', 'castle: harvest', 'castle: dragon', 'castle: ruins', 'castle: royal',
      'flag: oak', 'flag: wolf', 'flag: sun', 'flag: crown'],
  },
  rw_piece: {
    use: 'tile', from: 0,
    names: ['mason: trowel', 'mason: plumb line', 'mason: chisel', 'kitchen: ladle', 'kitchen: cauldron', 'kitchen: bread',
      'stable: horseshoe', 'stable: bridle', 'stable: bucket', 'chapel: bell', 'chapel: candle', 'chapel: window'],
  },
  rw_frame: {
    use: 'badge', from: 1,
    names: ['silver tier', 'gold tier', 'platinum tier', 'diamond tier', 'king', 'first purchase', 'season pass', 'commander 30'],
  },
  mount: { use: 'badge', from: 0, names: ['goat', 'boar', 'ram', 'stag', 'bear', 'lizard', 'griffin', 'dragon turtle'] },
} as const satisfies Record<string, IconSeries>;

type SeriesName = keyof typeof ICON_SERIES;
export type IconName = keyof typeof ICONS | `${SeriesName}_${number}`;

/** Its own keys only: a name like 'constructor' is not on a list. */
const has = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);

/** What is known of a name, a numbered one included; null for a name that is not on the list. */
export function iconSpec(name: string): IconSpec | null {
  if (has(ICONS, name)) return ICONS[name as keyof typeof ICONS];
  const m = /^(.+)_(\d+)$/.exec(name);
  if (!m || !has(ICON_SERIES, m[1]!)) return null;
  const s: IconSeries = ICON_SERIES[m[1] as SeriesName];
  const what = s.names[Number(m[2]) - s.from];
  return what === undefined ? null : { use: s.use };
}

/** Every name on the list, the series counted out: what the art has to bring. */
export function iconNames(): IconName[] {
  const out = Object.keys(ICONS) as IconName[];
  for (const k of Object.keys(ICON_SERIES) as SeriesName[]) {
    const s: IconSeries = ICON_SERIES[k];
    s.names.forEach((_, i) => out.push(`${k}_${i + s.from}`));
  }
  return out;
}
