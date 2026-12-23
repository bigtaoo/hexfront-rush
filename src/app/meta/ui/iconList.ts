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
  /** What to draw, for whoever draws it. */
  desc: string;
  /** A picture the game already has that says the same until this one is drawn. */
  stand?: string;
}

const icon = (use: IconUse, desc: string, stand?: string): IconSpec => (stand ? { use, desc, stand } : { use, desc });

/** The pictures with a name of their own. */
export const ICONS = {
  // the five pages
  nav_shop: icon('nav', 'A market stall with a striped red and cream awning'),
  nav_units: icon('nav', 'A soldier\'s helmet over two crossed clubs'),
  nav_battle: icon('nav', 'Two crossed swords on a round shield; the bar\'s centre, a little bolder than the others', 'ui/icons/swords.webp'),
  nav_city: icon('nav', 'A small castle with one flag', 'ui/icons/castle.webp'),
  nav_adventure: icon('nav', 'A rolled-out map with a red cross and a compass'),

  // rewards and prices (core/reward.ts), the kinds that are not numbered
  rw_crowns: icon('tile', 'A gold crown with red stones: the common currency', 'ui/crown.webp'),
  rw_gems: icon('tile', 'A cut green gem: the rare currency'),
  rw_ticket: icon('tile', 'A recruit ticket: a parchment slip with a red wax seal and a helmet stamp'),
  rw_plans: icon('tile', 'Building plans: a rolled parchment with a castle sketched in brown ink'),
  rw_medal: icon('tile', 'An expedition medal: bronze, a road and a flag, on a red ribbon', 'ui/icons/medal.webp'),
  rw_shard: icon('tile', 'A relic shard: a broken piece of glowing violet stone in a gold clasp'),
  rw_forge: icon('tile', 'A forging stone: a rough orange crystal with sparks'),
  rw_egg: icon('tile', 'A mount egg: speckled, in a nest of straw'),
  rw_xp: icon('tile', 'Commander experience: a gold star over an open book', 'ui/star.webp'),

  // the recruit table and the results' three cards
  card_back: icon('card', 'The back of a troop card: carved wood, a gold crown in the middle'),
  card_back_relic: icon('card', 'The back of a relic card: dark violet wood, a gold cup in the middle'),
  card_common: icon('card', 'An empty card front, frame of plain oak; the middle is clear for the troop'),
  card_rare: icon('card', 'An empty card front, frame painted green with copper corners'),
  card_epic: icon('card', 'An empty card front, frame painted violet with silver corners'),
  card_legendary: icon('card', 'An empty card front, frame of polished gold with red stones'),
  card_any: icon('tile', 'A troop card with a question mark: "any troop"', 'ui/icons/cards.webp'),
  in_recruit: icon('nav', 'A recruiting drum with a ticket in it'),

  // the castle page: the four buildings
  bld_castle: icon('hero', 'The castle: keep, red roof, gate', 'ui/icons/castle.webp'),
  bld_mine: icon('hero', 'The gold mine: a timbered entrance, rails, a heap of gold', 'ui/icons/pickaxe.webp'),
  bld_tower: icon('hero', 'The watchtower: a tall wooden tower with a bell'),
  bld_barracks: icon('hero', 'The barracks: a long house with racks of weapons', 'ui/icons/swords.webp'),

  // the gold mine's cart, on the home page and in its panel
  cart_empty: icon('hero', 'A minecart, empty, on a piece of rail'),
  cart_half: icon('hero', 'The same minecart, half full of gold'),
  cart_full: icon('hero', 'The same minecart, heaped with gold, sparkling'),

  // chests: the tasks' milestones, the shop, the roads; each closed and open
  chest_wood: icon('badge', 'A small wooden chest, closed', 'ui/icons/chest.webp'),
  chest_wood_open: icon('badge', 'The small wooden chest, open and empty'),
  chest_silver: icon('badge', 'A chest with silver bands, closed'),
  chest_silver_open: icon('badge', 'The silver chest, open and empty'),
  chest_gold: icon('badge', 'A gold chest with red stones, closed'),
  chest_gold_open: icon('badge', 'The gold chest, open and empty'),

  // the arena's tiers: one emblem per tier, its three steps told by one, two or three studs
  tier_bronze_3: icon('badge', 'Bronze shield, one stud'),
  tier_bronze_2: icon('badge', 'Bronze shield, two studs'),
  tier_bronze_1: icon('badge', 'Bronze shield, three studs'),
  tier_silver_3: icon('badge', 'Silver shield with small wings, one stud'),
  tier_silver_2: icon('badge', 'Silver shield with small wings, two studs'),
  tier_silver_1: icon('badge', 'Silver shield with small wings, three studs'),
  tier_gold_3: icon('badge', 'Gold shield with a laurel, one stud'),
  tier_gold_2: icon('badge', 'Gold shield with a laurel, two studs'),
  tier_gold_1: icon('badge', 'Gold shield with a laurel, three studs'),
  tier_platinum_3: icon('badge', 'Pale green-white metal shield, crossed swords behind it, one stud'),
  tier_platinum_2: icon('badge', 'Pale green-white metal shield, crossed swords behind it, two studs'),
  tier_platinum_1: icon('badge', 'Pale green-white metal shield, crossed swords behind it, three studs'),
  tier_diamond_3: icon('badge', 'Violet gem shield with large wings, one stud'),
  tier_diamond_2: icon('badge', 'Violet gem shield with large wings, two studs'),
  tier_diamond_1: icon('badge', 'Violet gem shield with large wings, three studs'),
  tier_king: icon('badge', 'A red and gold shield under a great crown', 'ui/crown.webp'),

  // entries: the sides of the home page, the profile, the castle page's lower rows
  in_tasks: icon('nav', 'A clipboard with three ticks'),
  in_checkin: icon('nav', 'A calendar page with a ticked day', 'ui/icons/calendar.webp'),
  in_idle: icon('nav', 'The minecart, small', 'ui/icons/pickaxe.webp'),
  in_road: icon('nav', 'A winding road up to a flag: the commander road', 'ui/icons/flags.webp'),
  in_arena: icon('nav', 'A round arena seen from above, with two flags', 'ui/icons/swords.webp'),
  in_season: icon('nav', 'A laurel around a star: the season'),
  in_first: icon('nav', 'A gift box with a gold bow: the first purchase'),
  in_month: icon('nav', 'A gem on a calendar card: the month card'),
  in_offer: icon('nav', 'A price tag with a red star: the offers of the day'),
  in_noads: icon('nav', 'A picture frame struck through: no more forced ads'),
  in_pass: icon('nav', 'A gold ticket with a crown: the season pass'),
  in_fund: icon('nav', 'A gem growing out of a flower pot: the growth fund'),
  in_rankfund: icon('nav', 'A gem on a winner\'s podium: the rank fund'),
  in_relics: icon('nav', 'A gold cup on a red cushion'),
  in_talent: icon('nav', 'A small tree with three gold fruits'),
  in_elite: icon('nav', 'A flag with a skull carved in wood'),
  in_gear: icon('nav', 'An anvil and a hammer'),
  in_mounts: icon('nav', 'A saddle'),
  in_skins: icon('nav', 'A paintbrush over a small castle'),
  in_sets: icon('nav', 'A glass case with three exhibits: the collection'),
  in_codex: icon('nav', 'An open book with a troop in it: the codex', 'ui/icons/cards.webp'),
  in_achievements: icon('nav', 'A trophy', 'ui/icons/medal.webp'),
  in_board: icon('nav', 'A winner\'s podium: the leaderboard'),
  in_record: icon('nav', 'A scroll with two swords: the match record'),
  in_settings: icon('nav', 'A brass gear', 'ui/icons/gear.webp'),

  // the adventure page's banners
  bn_campaign: icon('banner', 'A road through hex fields to a far castle, morning'),
  bn_exped: icon('banner', 'Five tents along a burning road, evening'),
  bn_daily: icon('banner', 'A board of hex cards under a large calendar page'),
  bn_quick: icon('banner', 'Two castles facing each other over a small field'),
  bn_online: icon('banner', 'Two commanders shaking hands over a map'),
  bn_elite: icon('banner', 'A dark castle on a rock, red flags, storm'),
  bn_arena: icon('banner', 'The arena, full stands, two gates'),

  // what a level changes: the rows of the now / after table, the talents, the expedition's cards
  st_power: icon('tile', 'A raised fist: the power number'),
  st_hp: icon('tile', 'A red heart: health'),
  st_dmg: icon('tile', 'A sword: damage'),
  st_speed: icon('tile', 'A winged boot: speed'),
  st_range: icon('tile', 'A bow: range'),
  st_wreck: icon('tile', 'A ram\'s head: damage to buildings'),
  st_heal: icon('tile', 'A green cross on a flask: healing'),
  st_castle: icon('tile', 'A castle wall: castle strength', 'ui/icons/castle.webp'),
  st_guard: icon('tile', 'A guard\'s helmet: the castle guard', 'ui/shield.webp'),
  st_tower: icon('tile', 'A watchtower'),
  st_barracks: icon('tile', 'A barracks'),
  st_train: icon('tile', 'An hourglass with a small flag: training time'),
  st_gold: icon('tile', 'A coin with a plus: starting gold'),
  st_income: icon('tile', 'A stack of coins: gold income'),
  st_store: icon('tile', 'A full sack: how much the mine holds'),
  cls_melee: icon('tile', 'The class of close fighters: an axe'),
  cls_ranged: icon('tile', 'The class of shooters: an arrow'),
  cls_heavy: icon('tile', 'The class of the big ones: a club'),
  cls_support: icon('tile', 'The class of helpers: a staff with a leaf'),
  tl_attack: icon('badge', 'The talents of attack: a red banner with a sword'),
  tl_defense: icon('badge', 'The talents of defence: a green banner with a wall'),
  tl_economy: icon('badge', 'The talents of the economy: a gold banner with a coin'),
  buff_gold: icon('card', 'An expedition card: a sack of starting gold'),
  buff_army: icon('card', 'An expedition card: three raised swords'),
  buff_heal: icon('card', 'An expedition card: a mason mending a castle wall'),
  buff_guard: icon('card', 'An expedition card: a second guard at the gate'),
  buff_wreck: icon('card', 'An expedition card: a ram breaking a wall'),
  buff_income: icon('card', 'An expedition card: a coin press'),

  // the shop's packs, smallest first; the cards of the month and of the pass
  pack_gems_1: icon('badge', 'A few green gems'),
  pack_gems_2: icon('badge', 'A handful of green gems'),
  pack_gems_3: icon('badge', 'A pouch of green gems'),
  pack_gems_4: icon('badge', 'A bowl of green gems'),
  pack_gems_5: icon('badge', 'A chest of green gems'),
  pack_gems_6: icon('badge', 'A cart heaped with green gems'),
  pack_crowns_1: icon('badge', 'Three crowns'),
  pack_crowns_2: icon('badge', 'A pile of crowns'),
  pack_crowns_3: icon('badge', 'A chest full of crowns'),
  pack_first: icon('hero', 'An open gift box: a gold card, gems and a frame rising from it'),
  pack_month: icon('hero', 'A gold card with a gem and thirty small notches'),
  pack_pass: icon('hero', 'A gold ticket on a red cushion, a castle behind it'),
  pack_offer: icon('hero', 'A market crate full of cards and plans, a red star on it'),

  // eggs by quality, and the empty places
  egg_common: icon('badge', 'A mount egg, cream with brown specks'),
  egg_rare: icon('badge', 'A mount egg, green with leaves'),
  egg_epic: icon('badge', 'A mount egg, violet with stars'),
  slot_empty: icon('tile', 'An empty place: a round wooden dish with a worn edge'),
  slot_locked: icon('tile', 'The same dish under two crossed planks'),
  avatar: icon('badge', 'The player\'s portrait: the guard\'s face in a green hood', 'ui/icons/castle.webp'),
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
  return what === undefined ? null : { use: s.use, desc: `${m[1]!.replace(/^rw_/, '')}: ${what}` };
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
