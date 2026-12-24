// The meta game's save (metaV 3), all five phases of it, fixed once: META-PLAN.md section 11 and
// docs/meta/core.md's field table. A system session reads and writes its own fields and adds none;
// one it lacks is asked for, and adding it here needs no new metaV (a missing field cleans to its
// default). What the rules are:
//  - goods and materials are written by the Wallet only;
//  - nothing says "can be claimed": that is worked out from what is stored, so it cannot go stale;
//  - what starts over every day, week or season stores the day it counts and is started over by
//    whoever reads it on another one (lazily), never by a timer.

import { STAGE_COUNT } from '../../campaign';
import { UNIT_KEYS } from '../../../sim/rules';
import { bits, count, dayStamp, flag, ids, int, list, msStamp, row, seasonStamp, shape, table, texts, untilDay, untilMs, weekStamp, type Field, type Valued } from './fields';
import { lateNotes } from './lateField';

export const UNITS_N = UNIT_KEYS.length;
export const UNIT_LV_MAX = 15;
/** The city's buildings, in the order `build` keeps their levels. */
export const BUILDINGS = ['castle', 'mine', 'tower', 'barracks'] as const;
export type Building = (typeof BUILDINGS)[number];
export const BUILD_LV_MAX = 30;
export const RELICS_WORN = 2;
export const TALENT_NODES = 30;
export const GEAR_SLOTS = 6;
/** Pieces of gear a save holds. */
export const GEAR_MAX = 200;
export const MOUNTS_WORN = 3;
export const MOUNT_GRID = 20;
/** A month card is sold again only once 30 days or fewer are left of it, so never more than this. */
export const CARD_DAYS_MAX = 60;
/** The longest a limited offer stands: one that runs longer is cut to this by a clock put back. */
export const OFFER_MS_MAX = 3 * 86400000;

const perStage = (f: Field<number>): Field<number[]> => list(STAGE_COUNT, f);

/** One recruiting pool's memory: every pull made (it seeds the next), pulls since the last top
 *  card (the pity), and the day the free one was last taken. */
const pool = shape({ n: count(), pity: count(), freeDay: dayStamp() });

/** A piece of gear: what it is (the gear system's own numbering), its forged level, the seed its
 *  affixes are rolled from and how often they were rolled again. */
const gearItem = shape({ uid: count(), id: count(), lv: count(), seed: count(), rolls: count(), aff: list(8, count()), lock: flag() });

export const META_STATE = shape({
  /** The latest moment and day this save has seen (metaClock.ts); nobody else touches them. */
  clock: shape({ at: msStamp(), day: dayStamp() }),
  /** This save's own number, drawn once (metaHub.ts; 0: not yet): it goes into every seed, so two
   *  players who have pulled equally often do not pull the same cards. */
  salt: count(),

  // ---- the wallet's: goods, materials, single pieces ----
  crowns: count(),
  gems: count(),
  /** The commander's experience, ever; the level is read from it (economy/commander.ts). */
  xp: count(),
  tickets: count(),
  plans: count(),
  medals: count(),
  shards: count(),
  forge: count(),
  eggs: count(),
  /** Per troop (UNIT_KEYS order): cards in hand, breakthrough cards in hand. */
  cards: row(UNITS_N, count()),
  breakcards: row(UNITS_N, count()),
  /** Avatar frames owned, and the one worn (0: the plain one, owned by everybody). */
  frames: ids(400),
  frame: count(),

  // ---- phase 1 ----
  unitLv: row(UNITS_N, int(1, UNIT_LV_MAX)),
  /** BUILDINGS order. */
  build: row(BUILDINGS.length, int(1, BUILD_LV_MAX)),
  pull: pool,
  /** The mine cart: when it was last emptied (0: not started) and how often (its cards' seed). */
  idle: shape({ at: msStamp(), n: count() }),
  /** The commander's road: levels whose reward was taken, 0 none (they are taken in order). */
  road: count(),
  /** Per campaign stage, the goals (campaign.ts GOAL_* bits) whose one-time reward was paid. */
  paid: shape({ normal: perStage(bits(3)), hard: perStage(bits(3)), elite: perStage(bits(3)) }),
  /** The old player's welcome-back rewards were worked out and given (or there was nothing due). */
  welcomed: flag(),
  /** Matches that paid a reward, ever (the seed of the next one's drops and flips). */
  loots: count(),
  /** The modes that paid their first win of the day (adventure page badges). */
  firstWin: shape({ day: dayStamp(), modes: table(flag()) }),
  /** Online matches that paid in full on `day`. */
  online: shape({ day: dayStamp(), n: count() }),
  /** First-time guides, "new" marks and unlock notices already seen, by the owner's own names. */
  seen: table(count()),

  // ---- phase 2 ----
  arena: shape({
    season: seasonStamp(),
    /** The small tier (tierTable.ts index) and the points in it. */
    rank: int(0, 15), pts: count(),
    /** The highest tier this season and ever. */
    peak: int(0, 15), best: int(0, 15),
    /** The promotion match is due. */
    promo: flag(),
    streak: count(), bestStreak: count(), wins: count(), losses: count(),
    /** The tier road: small tiers whose reward was taken (they are taken in order). */
    road: count(),
    /** Last season's highest tier while its reward is not taken yet; -1: nothing owed. */
    owed: int(-1, 15),
    /** The last opponents' name ids, so no name comes back at once. */
    names: list(12, count()),
    /** The rival made last: what for (the arena's own key), then the name as it was shown. */
    foe: texts(2),
    /** The highest tier of a past season whose reward was given unasked and not shown yet; -1: none. */
    told: int(-1, 15),
  }),
  exped: shape({
    day: dayStamp(),
    /** Matches won today, 0-5; the run is over once `over`. */
    step: int(0, 5), over: flag(),
    /** The castle's hp carried into the next match, percent. */
    castle: int(0, 1000, 100),
    buffs: list(8, count()),
    /** Runs ever started (the seed of the rivals and the buffs). */
    n: count(),
    /** The medal shop: what was bought on shopDay, per ware. */
    shopDay: dayStamp(), bought: table(count()),
  }),
  tasks: shape({
    /** `prog`: one entry per task of the day; `ids`: those tasks, and the one swapped away last. */
    day: dayStamp(), ids: list(8, count()), prog: list(8, count()),
    /** Bit per task: its activity was taken; bit per chest: opened. */
    done: bits(), act: count(), chests: bits(),
  }),
  week: shape({ week: weekStamp(), act: count(), chests: bits() }),
  /** Days checked in, ever (the seven-day card is n % 7), and the last of them. */
  checkin: shape({ n: count(), day: dayStamp() }),
  /** The added achievements earned (save.ach keeps the first twelve), and every achievement whose
   *  reward was taken, by id. */
  ach: shape({ got: ids(400), paid: ids(400) }),
  /** Lifetime counts the achievements read, by name. */
  stats: table(count()),
  /** The rewarded placements' uses on `day` (adQuota.ts). */
  ads: shape({ day: dayStamp(), used: table(count()) }),

  // ---- phase 3 ----
  pay: shape({
    /** Bought: the first pack; no ads; the funds (growth 1, tier 2). */
    first: flag(), noAds: flag(), funds: bits(),
    /** The gem packs whose doubled first purchase was used, by product id. */
    doubled: table(flag()),
    /** The month card's last day (today counts, so that many days less one lie ahead), and the day
     *  its gems were last taken. */
    card: untilDay(CARD_DAYS_MAX - 1), cardDay: dayStamp(),
    /** The funds' steps already taken, by index. */
    growth: ids(64), tier: ids(64),
    /** US cents ever paid (the telemetry's payer fact), purchases ever, and the last purchases'
     *  ids: one of these is never given out twice. */
    cents: count(), n: count(), done: texts(60),
    /** What came by itself and the player has not been told of. */
    late: lateNotes(),
  }),
  /** The limited offers: the last day each popped up and until when it stands; what was bought. */
  offers: shape({ day: dayStamp(), pops: count(), shown: table(dayStamp()), until: table(untilMs(OFFER_MS_MAX)), bought: table(count()) }),
  pass: shape({
    season: seasonStamp(), xp: count(),
    /** 0 free, 1 advanced, 2 supreme. */
    tier: int(0, 2),
    /** Levels whose reward was taken, on the free and on the paid tracks. */
    free: ids(100), paid: ids(100), top: ids(100),
  }),

  // ---- phase 4 ----
  relicPull: pool,
  /** Relic id -> level (absent: not owned); the ones taken into a match, 0 none. */
  relics: shape({ lv: table(count()), worn: row(RELICS_WORN, count()) }),
  /** Points per node, three lines of ten. */
  talent: row(TALENT_NODES, int(0, 5)),
  /** The points as they stood when `day` began (what a reset must not get round). */
  talentDay: shape({ day: dayStamp(), at: row(TALENT_NODES, int(0, 5)) }),
  /** Per troop, breakthroughs opened: bit 0 at level 5, bit 1 at 10, bit 2 at 15. */
  ascend: row(UNITS_N, bits(3)),
  elite: shape({ goals: perStage(bits(3)), best: perStage(count()),
    /** The day the daily replay was last paid. */
    day: dayStamp() }),

  // ---- phase 5 ----
  gear: shape({ next: count(), items: list(GEAR_MAX, gearItem), worn: row(GEAR_SLOTS, count()) }),
  mounts: shape({
    /** The merging grid: a mount's id and grade packed by the mounts system, 0 empty. */
    grid: row(MOUNT_GRID, count()),
    /** The nests: when an egg was laid in (0 empty), and which egg it was: `mounts.n`
     *  after it was counted, from 1 (0: a save from before this was kept). */
    nests: list(8, shape({ egg: count(), at: msStamp(), n: count() })),
    n: count(),
    /** The main mount and the two helpers. */
    worn: row(MOUNTS_WORN, count()),
  }),
  /** Attribute skins: id -> stars (absent: not owned), spare copies, and the castle and flag worn. */
  skins: shape({ stars: table(count()), spare: table(count()), castle: count(), flag: count() }),
  /** Collection pieces, id -> how many. Which sets are whole follows from them. */
  pieces: table(count()),
});

export type MetaState = Valued<typeof META_STATE>;
export type PoolState = Valued<typeof pool>;
export type GearItem = Valued<typeof gearItem>;
