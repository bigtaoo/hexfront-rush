// Rules for Hexfront Rush: constants and the unit, building and offer tables. Every value the sim
// reads is an integer: world units x FP, time in ticks, speeds per tick. Design numbers stay
// readable (seconds, tiles) and are converted once at load time.

import { perTick, TICK_RATE, ticks, toFp } from './fixed';
import { TILE } from './hex';
import { LIMIT_MAX } from './setup';

/** Bump when a rules change alters the outcome of a replay, or when a config may say something the
 *  engine before could not play (43: the loadout, D370; 44: the traits and the banner, D480). */
export const ENGINE_VERSION = 44;
/** The oldest engine whose replays this one plays tick for tick (43 changed nothing for a match
 *  without a loadout, 44 nothing for one without a trait or the banner). A bump that does change play sets it to the new version. */
export const OLDEST_PLAYED = 42;
/** Whether this engine plays a replay from engine version `v` as it was played. Its hashes were
 *  taken by that version: compare them with Engine.hash(v). */
export const playable = (v: number): boolean => v >= OLDEST_PLAYED && v <= ENGINE_VERSION;

/** A match ends when a castle falls, a player leaves, or its time limit (setup.ts `limit`, set per
 *  map) runs out and the tiles decide. This is the longest a limit may be set to. */
export const MAX_PLAY_TICKS = ticks(LIMIT_MAX);
/** Siege: a long match must end, so from `after` on, each `every` both sides' troops hit
 *  buildings `dmgStep` percent harder and the troop cap rises by `capStep`. The same for both: the
 *  side with more and better barracks fills the new room first and breaks through. A normal match
 *  is over long before. D285: from 5:00 (setup.ts STD_SIEGE), and dmgStep 80 -> 150. */
export const SIEGE = { after: ticks(5 * 60), every: ticks(60), dmgStep: 150, capStep: 10 };
/** How many siege steps have come after `playT` ticks of play (0 before the siege). */
export const siegeLevel = (playT: number, after: number = SIEGE.after): number =>
  playT < after ? 0 : 1 + Math.trunc((playT - after) / SIEGE.every);
/** The siege bonus on damage to buildings, in percent (100 = none). */
export const siegePct = (playT: number, after: number = SIEGE.after): number => 100 + SIEGE.dmgStep * siegeLevel(playT, after);
/** How deep a new building, or a razed wreck, pushes the enemy's claim off the bare ground around
 *  it (D134, Engine.pushBack): one hex normally, a hex more per siege step, up to PUSH_REACH_MAX.
 *  A stalled front is why this grows. Since no card may stand on the enemy's ground, the line can
 *  only move where the colour has moved first, and two armies at the same troop cap can hold a
 *  line for ten minutes -- measured on 6-7, where neither side's troops came within two hexes of
 *  the other's castle until minute thirteen. The siege is the valve the match already has for
 *  that ("a long match must end"), so it opens this too: the longer it drags, the less of the
 *  contested middle either side can hold claim to, and the cards come back up to the fighting. */
export const PUSH_REACH_MAX = 3;
export const pushReach = (playT: number, after: number = SIEGE.after): number =>
  Math.min(1 + siegeLevel(playT, after), PUSH_REACH_MAX);
export const INTRO_TICKS = ticks(3.6);

export const TEAM_NONE = 0, TEAM_BLUE = 1, TEAM_RED = 2;
export type Team = 1 | 2;
export const TEAMS: readonly Team[] = [TEAM_BLUE, TEAM_RED];
export const enemyOf = (t: number): Team => (t === TEAM_BLUE ? TEAM_RED : TEAM_BLUE);
export const PHASE_INTRO = 0, PHASE_PLAY = 1, PHASE_END = 2;

// ---------- buildings ----------
export type BuildingType = 'base' | 'mine' | 'tower' | 'barracks';
export interface BuildingDef {
  hp: number;
  income?: number;
  incomeEvery?: number;
  dmg?: number;
  rate?: number;
  range?: number;
  /** A tower's shot hits everything of the enemy's within this of where it lands (fixed point); 0: one target. */
  splash?: number;
}
// --- the trailing side's two outlets (P1.5) ------------------------------------------------
// Ground, not gold, is what both players read off the board, so both outlets hang on tiles. The
// slack keeps an ordinary lead from paying anybody: only a real gap opens them.
export const BEHIND_SLACK = 3;
/** 矿脉涌动: percent added to what the mines and the castle pay, per tile behind, and its ceiling
 *  (D225: the castle too, so a side pushed back to its castle still has an income to come back on;
 *  D281: the ceiling 100 → 60, a doubled income for the side behind outran any early lead).  */
export const SURGE_PER_TILE = 8, SURGE_MAX = 60;
/** The outlet fades out linearly and are gone when the siege starts: the comeback window is the
 *  part of a match that is still being played for, and after it the match is being closed. A
 *  subsidy that never ends is what turns an even fight into a 17-minute one. */
export const COMEBACK_END = ticks(5 * 60);
export const comebackPct = (playT: number, after: number = COMEBACK_END): number =>
  playT >= after ? 0 : 100 - Math.trunc((100 * playT) / after);

export const BUILD: Record<BuildingType, BuildingDef> = {
  // a gold mine with a castle on top; its guard defends it
  base: { hp: 3000, income: 10, incomeEvery: ticks(3) },
  mine: { hp: 240, income: 10, incomeEvery: ticks(5) },
  tower: { hp: 500, dmg: 22, rate: ticks(0.8), range: Math.round(2.8 * TILE), splash: Math.round(0.8 * TILE) },
  barracks: { hp: 300 },
};
export const BLD_RADIUS = 800;
/** A barracks' new troop stands where it was trained for this long before it moves or strikes
 *  (D180): the view keeps it in the air for BIRTH_TOTAL (view/birth.ts), and it should land on the
 *  centre of the tile it was trained onto, not half a tile on, where its march had taken it. */
export const LAND_HOLD = ticks(0.55);
/** Elbow room between two troops of the same side, on top of the two bodies (troops.ts
 *  `separate`). Bodies alone put a squad in a heap: eight militia round a barracks were one
 *  blob with legs, and the board is read at a glance from above, where a blob says nothing about
 *  how many are in it. A flat bubble, not a factor, so it opens up the small troops — the ones
 *  that come in tens — far more than the giants, which already stand in their own ground.
 *  Enemies are not given it: it would push a melee troop out of its own reach. */
export const ALLY_BUBBLE = 250;

// ---------- offers: a fixed order, the index is what the sim stores per tile ----------
export type OfferKind = 'mine' | 'tower' | 'barracks' | 'mystery';
export interface Offer {
  key: string;
  kind: OfferKind;
  /** What the card costs. A fixed number: the price is a property of the land, not of what the
   *  team already owns, so a card shows the same price all match to both sides. */
  cost: number;
  /** Weight among the filler cards (cardLayout.ts): every tile that is not a quota spot, and a
   *  tile that comes free again (rubble). 0: only on quota spots (the mines, the dearest land). */
  w: number;
  /** A barracks card: what it trains, as weights over the four rarities (common, rare, epic,
   *  legendary). This is what the three grades of land are for — the dearer the ground, the
   *  better the odds — and it is the only thing that decides a barracks' rarity. */
  rar?: readonly [number, number, number, number];
}
// D284: mysteries 16 -> 9 of the filler weight (a side flipped 13 a match, a lottery that drowned
// the board), the rest to towers (28 -> 33) and the 100 barracks (22 -> 24), so the match keeps its length.
export const OFFER_LIST: readonly Offer[] = [
  { key: 'mine', kind: 'mine', cost: 50, w: 0 },
  { key: 'tower', kind: 'tower', cost: 100, w: 33 },
  { key: 'bar1', kind: 'barracks', cost: 50, w: 34, rar: [80, 20, 0, 0] },
  { key: 'bar2', kind: 'barracks', cost: 100, w: 24, rar: [15, 55, 30, 0] },
  { key: 'bar3', kind: 'barracks', cost: 200, w: 0, rar: [0, 20, 40, 40] },
  { key: 'myst', kind: 'mystery', cost: 35, w: 9 },
];
export const OF_MINE = 0, OF_TOWER = 1, OF_BAR1 = 2, OF_BAR2 = 3, OF_BAR3 = 4, OF_MYST = 5;
export const OFFER_W_TOTAL = OFFER_LIST.reduce((sum, o) => sum + o.w, 0);

/** The cards are laid out when the match starts, from its seed (cardLayout.ts): the same seed is
 *  the same map, card for card, and both teams get the same layout mirrored. The gold mines and
 *  the better grades of land go on quota spots, counted per zone by hex distance from the team's
 *  own castle; every other tile gets a filler card by weight (OFFER_LIST.w).
 *    zones   upper bound of each zone: home, near, middle, far (the far zone is the enemy's half)
 *    mine, g2, g3   how many per zone (their sum is the cap for the match). g2 and g3 are the
 *            second- and third-grade land: a 100 and a 200 card, planted deep so that the ground
 *            worth having is ground worth walking to. What they train is still a roll (OFFER.rar).
 *            One third-grade spot stands in the near zone (D224): with both deep ones in the
 *            middle, the side that held the middle got the high end and the other hardly saw it
 *    gap     quota spots of one kind keep at least this hex distance from each other */
export const CARD_LAYOUT = {
  zones: [2, 4, 7, 99],
  mine: [2, 3, 3, 3],
  g2: [0, 1, 2, 2],
  g3: [0, 1, 1, 1],
  gap: 2,
  /** The six tiles around the castle (the first cards a team sees) always hold these, in a seeded
   *  order; the mine counts toward the home zone's mines. */
  opening: [OF_MINE, OF_BAR1, OF_MYST],
};

// ---------- luck (D169) ----------
/** A solo player's luck, set before the match from how their last matches went (app/luckModel.ts)
 *  and handed in as SideSetup.luck: -1 off (the odds as printed: the AI, online, the daily
 *  challenge, the tutorial), 0 the safety nets only, 1..LUCK_MAX the nets plus a tilt of the
 *  side's own cards. It only ever helps: no card of the side's comes out worse than the mirrored
 *  layout and the printed odds would have dealt it, the gold mines and the income stay what they
 *  are (a richer side is a longer match), and nothing on screen tells of it (no hints at a
 *  face-down card, ever). The other side is untouched: the rival's strength is the relief's
 *  (campaignUi.ts), told in the brief. */
export const LUCK_MAX = 3;
export const LUCK = {
  /** A mystery's odds: per tier, what is added to each MYSTERY weight (nothing goes to the
   *  legendaries: a tilt that hands those out is a tilt the player notices). */
  mysteryTilt: [-4, 1, 1, 0, 1, 1, 0] as readonly number[],
  /** The empty weight never goes below this for the tier or the ground; only the pity, the first
   *  mystery and the rescue take it lower, so a mystery stays a gamble. */
  emptyFloor: 25,
  /** Empty weight taken off per tile behind (economy.behindBy) and its ceiling, fading out with
   *  the other outlets (comebackPct). Never put back on for a side that leads. */
  behindPer: 4,
  behindMax: 20,
  /** Empty mysteries in a row after which the empty weight is halved, and after which it is 0. */
  dryHalf: 2,
  dryNone: 3,
  /** From this tier on the side's first mystery of the match is never empty. */
  firstFrom: 2,
  /** The rescue, once a match: the castle below this percent of its hp and an enemy troop within
   *  this many tiles of it; the next mystery is an epic or legendary squad. */
  rescueHp: 50,
  rescueDist: 2,
  /** Barracks odds, per card (OFFER_LIST index; none for the rest): per tier, the points moved
   *  from rarity k to k+1. bar1 [80,20] is [65,35] at tier 3, bar2 [15,55,30] is [6,52,42]. */
  rarShift: [null, null, [5, 0, 0], [3, 4, 0], null, null] as readonly (readonly number[] | null)[],
  /** Filler cards: per tier, the points of bar1's weight that go to a tower near home (zones 0
   *  and 1: a side that keeps losing is a side that gets pushed) and to bar2 in the middle zone. */
  fillerShift: 2,
  /** Per tier, how many tiles nearer the castle the side's farthest gold mines may move, to a free
   *  spot of their own zone, and how many of them do. By far the strongest of the tilts (every mine
   *  of a half a tile nearer is worth about the full relief), so one mine, and only at the top tier. */
  mineStep: [0, 0, 0, 1] as readonly number[],
  mineCount: [0, 0, 0, 1] as readonly number[],
  /** From this tier on a barracks of epic or better stands within epicDist of the castle, and the
   *  opening barracks trains rare troops at least. */
  epicFrom: 2,
  epicDist: 4,
  /** Per tier, how many tiles nearer the castle each of the side's own map events may move. */
  eventStep: [0, 0, 1, 1] as readonly number[],
};

// ---------- map events ----------
/** Map events stand on tiles from the start, laid out with the cards (cardLayout.ts), and both
 *  teams see them. The first team to flip the card on an event's tile, or on one of the six tiles
 *  around it (a building or a mystery, D166), claims it: gold, or troops that set off at once (on
 *  top of the cap, like a mystery's). Not an event on the other team's ground: no card may stand
 *  there (D134), and one beside it does not reach across the border. A tile stores the event's
 *  index; 0 is none. */
export interface MapEvent {
  key: 'none' | 'chest' | 'hoard' | 'camp' | 'warband';
  gold: number;
  /** Troops of one kind of this rarity. */
  troops: number;
  rarity: number;
}
export const EVENT_LIST: readonly MapEvent[] = [
  { key: 'none', gold: 0, troops: 0, rarity: 0 },
  { key: 'chest', gold: 60, troops: 0, rarity: 0 },
  { key: 'hoard', gold: 150, troops: 0, rarity: 0 },
  { key: 'camp', gold: 0, troops: 3, rarity: 1 },
  { key: 'warband', gold: 0, troops: 2, rarity: 2 },
];
export const EV_CHEST = 1, EV_HOARD = 2, EV_CAMP = 3, EV_WARBAND = 4;
/** Where the events go.
 *    side    each team's own, mirrored for red: [event, zone of CARD_LAYOUT.zones]
 *    middle  on the middle row, as far from one castle as from the other: a race
 *    gap     events keep at least this hex distance from each other */
export const EVENT_LAYOUT = {
  side: [[EV_CHEST, 1], [EV_CHEST, 2], [EV_CAMP, 2]] as readonly (readonly [number, number])[],
  middle: [EV_HOARD, EV_WARBAND] as readonly number[],
  gap: 3,
};

export const RARITY = ['common', 'rare', 'epic', 'legendary'] as const;

// ---------- units ----------
// Design table: hp, damage, attack every (s), range (tiles), speed (tiles/s), train every (s),
// body size (world units), splash radius (tiles). A barracks trains on its timer for the whole
// match; only the team cap (unitCap) holds it back.
//
// The militia is the standard soldier: every other troop is read against it. Speed sets each
// kind's feel on the field: light troops keep the standard pace, armoured ones lag, giants plod
// and only the drake (it flies) is quicker. A march from castle to castle takes the standard
// soldier about 18 s (it took 11 s before engine 10).
export const UNIT_KEYS = ['militia', 'slinger', 'shield', 'bowman', 'healer', 'ogre', 'adept', 'breaker', 'colossus', 'drake'] as const;
export type UnitKey = (typeof UNIT_KEYS)[number];
export type Missile = '' | 'stone' | 'arrow' | 'orb' | 'fire' | 'bolt' | 'tower';
/** What a troop hunts before it settles for whatever is nearest. The counter web is built out of
 *  this and not out of hp/damage: every stat axis is monotone (one unit is simply stronger than
 *  another), so stats alone can only ever produce a total order, never a cycle. A preference is
 *  conditional — it is a strength against one composition and, because the hunter walks past
 *  closer enemies to reach its prey, a weakness against another. That is what makes a cycle.
 *    ranged  skirmishers dive the missile line
 *    big     tank-hunters walk past chaff to reach the heavy
 *    bld     siege ignores the field and goes for what is standing
 *    ''      hit whatever is nearest (the honest, weakness-free default) */
export type Prefer = '' | 'ranged' | 'big' | 'bld';
/** A troop counts as `big` prey at or above this much hp (ogre, colossus, drake; the shield is not). */
export const BIG_HP = 250;

export interface UnitDesign {
  rarity: number;
  hp: number;
  dmg: number;
  rate: number;
  range: number;
  speed: number;
  spawn: number;
  size: number;
  ranged?: Missile;
  splash?: number;
  bldMult?: number;
  prefer?: Prefer;
  /** Tiles within which the preferred prey is hunted; it is wider than the ordinary aggro radius,
   *  which is the whole point — the hunter leaves the lane to go and get it. */
  seek?: number;
  /** Hp a healer gives back with each cast (D261): it spends its turn on the most hurt friend in
   *  reach before it spends it on an enemy. */
  heal?: number;
  /** Casts a healer carries for its whole life (D261): mending is a burst for the fight it is in,
   *  not an endless supply that keeps a winning wave whole all the way to the castle. */
  casts?: number;
  /** Tiles within which it turns aside for an enemy troop, when that is not the usual (D262: the
   *  ram only fights what stands in its way). */
  aggro?: number;
  /** Its weight among its rarity's troops when a barracks, a mystery or a map event picks one
   *  (D263); DRAW_STD when unset. */
  draw?: number;
}
/** The draw weight of a troop that sets none. */
export const DRAW_STD = 4;
const UNIT_DESIGN: Readonly<Record<UnitKey, UnitDesign>> = {
  // D221: found by scripts/lab/unitSearch.ts (equal-production pairs and the five comps, 12 seeds,
  // checked on 6 more), not by hand. Roles: militia swarms the slow melee (ogre, shield), the
  // slinger's volley takes down a colossus, the bowman and the adept hunt the big ones.
  militia: { rarity: 0, hp: 81, dmg: 12, rate: 1, range: 0.9, speed: 0.75, spawn: 6, size: 0.3 },
  slinger: { rarity: 0, hp: 59, dmg: 8, rate: 1, range: 1.9, speed: 0.75, spawn: 5, size: 0.28, ranged: 'stone' },
  shield: { rarity: 1, hp: 193, dmg: 11, rate: 1.1, range: 0.9, speed: 0.6, spawn: 9, size: 0.34 },
  bowman: { rarity: 1, hp: 59, dmg: 17, rate: 1.1, range: 2.4, speed: 0.7, spawn: 8, size: 0.3, ranged: 'arrow', prefer: 'big', seek: 3.5 },
  // D286: hp 284 -> 305, so the heavy comp (shield + ogre + ogre) wins 36% of its matchups, not 26%
  ogre: { rarity: 2, hp: 305, dmg: 20, rate: 1.4, range: 1.0, speed: 0.55, spawn: 14, size: 0.44 },
  healer: { rarity: 1, hp: 87, dmg: 11, rate: 1.1, range: 2.0, speed: 0.7, spawn: 8, size: 0.3, heal: 15, casts: 10, draw: 3 },
  adept: { rarity: 2, hp: 123, dmg: 19, rate: 1.4, range: 3.0, speed: 0.65, spawn: 13, size: 0.32, ranged: 'orb', splash: 0.5, prefer: 'big' },
  breaker: { rarity: 2, hp: 235, dmg: 28, rate: 1.5, range: 1.0, speed: 0.5, spawn: 14, size: 0.48, bldMult: 3, prefer: 'bld', seek: 5, aggro: 0.8, draw: 3 },
  colossus: { rarity: 3, hp: 674, dmg: 29, rate: 1.6, range: 1.1, speed: 0.45, spawn: 25, size: 0.56, bldMult: 2 },
  drake: { rarity: 3, hp: 253, dmg: 15, rate: 0.8, range: 2.2, speed: 1.0, spawn: 24, size: 0.46, ranged: 'fire', splash: 0.6 },
};

export interface UnitDef {
  key: UnitKey;
  rarity: number;
  hp: number;
  dmg: number;
  rate: number;
  range: number;
  speed: number;
  spawn: number;
  size: number;
  ranged: Missile;
  splash: number;
  bldMult: number;
  aggroMobile: number;
  aggroBuilding: number;
  prefer: Prefer;
  seek: number;
  heal: number;
  casts: number;
  draw: number;
}

/** Troops alive per team; barracks wait (timer full) while the team is at the cap. */
export const UNIT_CAP = 80;
/** The troop cap after `playT` ticks of play (it rises in a siege). */
export const unitCap = (playT: number, after: number = SIEGE.after): number => UNIT_CAP + SIEGE.capStep * siegeLevel(playT, after);
export const UNITS = {} as Record<UnitKey, UnitDef>;
export const UNITS_BY_RARITY: UnitKey[][] = [[], [], [], []];
/** The design rows as written (seconds and tiles, not whole numbers), for the lab's unit search.
 *  A function, so the whole-number check on the tables (rules.test.ts) does not read them. */
export const unitDesigns = (): Readonly<Record<UnitKey, UnitDesign>> => UNIT_DESIGN;
/** A design row in engine units (fixed point, ticks). The lab's unit search rebuilds UNITS with it. */
export function unitDef(k: UnitKey, d: UnitDesign): UnitDef {
  return {
    key: k,
    rarity: d.rarity,
    hp: d.hp,
    dmg: d.dmg,
    rate: ticks(d.rate),
    range: Math.round(d.range * TILE),
    speed: Math.round((d.speed * TILE) / TICK_RATE),
    spawn: ticks(d.spawn),
    size: toFp(d.size),
    ranged: d.ranged || '',
    splash: Math.round((d.splash || 0) * TILE),
    bldMult: d.bldMult || 1,
    // marching troops only turn aside for what is close: they head for the enemy castle
    aggroMobile: Math.round((d.aggro || Math.max(2.4, d.range + 0.5)) * TILE),
    aggroBuilding: Math.round(Math.max(1.6, d.range + 0.4) * TILE),
    prefer: d.prefer || '',
    seek: Math.round((d.seek || 4) * TILE),
    heal: d.heal || 0,
    casts: d.casts || 0,
    draw: d.draw ?? DRAW_STD,
  };
}
for (const k of UNIT_KEYS) {
  const d = UNIT_DESIGN[k];
  UNITS[k] = unitDef(k, d);
  UNITS_BY_RARITY[d.rarity].push(k);
}

// The castle's own guard (the player has no hero: flipping cards is their only move). It
// wanders the ground around the castle at random (guard.ts), mostly in front and to the sides,
// seldom behind, claims the tiles it walks, and never leaves the home zone (leash).
export const GUARD = {
  hp: 320,
  dmg: 14,
  rate: ticks(0.7),
  range: Math.round(2.4 * TILE),
  /** An unhurried walk between spots; it hurries only toward an intruder. */
  speed: Math.round((0.6 * TILE) / TICK_RATE),
  chaseSpeed: Math.round((1.2 * TILE) / TICK_RATE),
  respawn: ticks(12),
  radius: 420,
  leash: Math.round(2.8 * TILE),
  /** Hex distance from the castle it wanders within. */
  wanderRadius: 2,
  /** How much it likes a spot ahead of the castle, level with it, or behind it. */
  wantFront: 6,
  wantSide: 3,
  wantBack: 1,
  /** It stands pauseMin plus up to pauseSpan ticks at each spot. */
  pauseMin: ticks(4),
  pauseSpan: ticks(4),
  /** Its path keeps this far from the castle's centre. */
  castleClear: Math.round(0.6 * TILE),
  regen: 12,
  idleAfter: ticks(3),
};
/** Hex distance around each castle kept free of obstacles. */
export const HOME_RADIUS = 3;
export const PROJ = { bolt: perTick(16), tower: perTick(14), unit: perTick(10), life: ticks(2), launchDy: 300, aimDy: 200 };
/** What a mystery card can give, by weight (out of 100): nothing, a squad of troops that sets
 *  off at once (on top of the cap), or a barracks standing on the tile that trains for good. */
export interface MysteryRoll {
  w: number;
  /** Troops: how many, of what rarity. */
  squad?: { n: number; rarity: number };
  /** A barracks of this rarity. */
  barracks?: number;
}
export const MYSTERY: readonly MysteryRoll[] = [
  { w: 60 },
  { w: 10, squad: { n: 3, rarity: 0 } },
  { w: 12, squad: { n: 2, rarity: 2 } },
  { w: 4, squad: { n: 2, rarity: 3 } },
  { w: 9, barracks: 1 },
  { w: 4, barracks: 2 },
  { w: 1, barracks: 3 },
];
export const MYSTERY_W_TOTAL = MYSTERY.reduce((sum, m) => sum + m.w, 0);
/** Ticks a hit flash shows (the view reads hitT). */
export const HIT_FLASH = 4;
export const LUNGE_TICKS = 5;

export type QuestKind = 'mine' | 'barracks' | 'tower' | 'tiles';
export interface Quest {
  id: string;
  kind: QuestKind;
  need: number;
  reward: number;
}
export const QUESTS: readonly Quest[] = [
  { id: 'mines', kind: 'mine', need: 2, reward: 60 },
  { id: 'barracks', kind: 'barracks', need: 3, reward: 75 },
  { id: 'towers', kind: 'tower', need: 2, reward: 60 },
  { id: 'tiles', kind: 'tiles', need: 55, reward: 60 },
];
/** Once a match's three listed quests are done, the quests keep coming: these three, round after
 *  round, each counted from what the team had when it was handed out (TeamState.questBase), so
 *  "build 3 barracks" means three more, whether the team is ahead or behind. Half a match used to
 *  run with no quest at all and an empty panel; the board keeps asking now. Tiles is not in the
 *  loop: a team losing ground could never finish it, and would sit on it for the rest of the
 *  match. */
export const QUEST_LOOP: readonly number[] = [0, 1, 2];
