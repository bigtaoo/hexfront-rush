// A match's setup: the seed, which sides the built-in AI plays, and per side the AI's skill and
// the handicaps a campaign stage gives (starting gold, castle strength, income, a barracks and
// towers to start with) and the loadout a player's growth gives (troop hp and damage, tower, guard,
// damage to buildings), plus when the siege comes and how long the match may last. It is part of
// the state (hashed) and of every replay, so a match plays the same on every machine. No value imports: the relay's replay check
// (replayShape.ts) runs this file as is under Node.

export interface SideSetup {
  /** The built-in AI's skill, 0 (a beginner) to AI_SKILL_MAX; read only when the AI plays this side. */
  skill: number;
  /** The built-in AI's style (ai.ts AI_STYLES): 0 balanced, 1 builder, 2 warlord, 3 turtle, 4 gambler. */
  style: number;
  /** Gold at the start. */
  gold: number;
  /** The castle's hp, percent of the standard castle. */
  castle: number;
  /** The castle's and the mines' payouts, percent. */
  income: number;
  /** A barracks of this rarity stands next to the castle from the start; -1: none. */
  barracks: number;
  /** Watchtowers standing next to the castle from the start. */
  towers: number;
  /** The side's luck (rules.ts LUCK, D169): -1 the odds as printed, 0 the safety nets only, 1..3
   *  the nets and a tilt of this side's own cards. Set by the app for a solo player who has been
   *  losing; never for the AI, online or the daily challenge. */
  luck: number;
}

/** What a side brings from outside the match (D370): what its player has grown, as percentages of
 *  the standard numbers. Each field is there only when it is not standard, like the opening `hold`:
 *  a match nobody has grown for has the very config, and so the very hashes, it had before these
 *  fields existed. Read through SidePower (sidePower.ts), never straight from here. */
export interface SideLoadout {
  /** Each troop's hp, percent; UNIT_COUNT of them, in the order of rules.ts UNIT_KEYS. */
  unitHp?: number[];
  /** Each troop's damage, and what a healer mends (D372), percent; the same order. */
  unitAtk?: number[];
  /** The watchtowers' damage, percent. */
  tower?: number;
  /** The castle guard's hp and damage, percent. */
  guard?: number;
  /** What everything of this side does to buildings, percent, on top of the troop's own. */
  raze?: number;
  /** How many breakthroughs each troop has had, 0 to 3; the same order. Each makes the troop's trait
   *  (traits.ts, D480) stronger, and 0 is a troop without it. */
  trait?: number[];
  /** The relic brought along (0: none) and its level. The engine plays only number 1, the banner
   *  (traits.ts BANNER, D481); the others work through the fields above and SideSetup's. */
  relic?: number;
  relicLv?: number;
  /** Tiles this side may lead by without its rival's comeback outlets counting them (D485), on top
   *  of BEHIND_SLACK (economy.behindBy). Without it gold or a barracks at the start costs matches:
   *  the early ground they win is paid back to the rival in income and luck. */
  lead?: number;
}

export interface SideConfig extends SideSetup, SideLoadout {}

export interface EngineConfig {
  seed: number;
  aiBlue: boolean;
  aiRed: boolean;
  blue: SideConfig;
  red: SideConfig;
  /** Seconds of play before the siege starts. */
  siege: number;
  /** Seconds of play the match may last: then the tiles decide (more tiles wins, even is a draw). */
  limit: number;
  /** The opening hold (the tutorial's, DECISIONS.md "开局让步"): for at most this many seconds after the fight
   *  starts, until blue has a barracks or any unit on the board, red stands still -- its AI makes
   *  no move, its buildings neither pay nor train -- and the match clock (playT: the time limit,
   *  the siege) does not run. The sides are fixed, not configured: red is held and blue lets it
   *  go, because blue is the player in every match that has a hold (the tutorial, solo); a
   *  stand-in on blue (aiBlue, the balance tools) plays the player's part.
   *  Absent when 0, so a config without it (every match but the tutorial, every older replay) is
   *  the same object and hashes the same as before the field existed. */
  hold?: number;
}

/** What a caller may leave out: everything but the seed has a standard value. */
export interface ConfigInput {
  seed: number;
  aiBlue?: boolean;
  aiRed?: boolean;
  blue?: Partial<SideConfig>;
  red?: Partial<SideConfig>;
  siege?: number;
  limit?: number;
  hold?: number;
}

export const AI_SKILL_MAX = 3;
/** The standard (and best) AI: the menu's demo, and Normal in a quick match. */
export const AI_SKILL_STD = 3;
// D285: 6:00 -> 5:00, where the comeback outlets end (rules.ts COMEBACK_END): 17% of the AI's
// matches ran out the 8:00 clock and were settled by tiles instead of by a castle.
export const STD_SIEGE = 5 * 60;
/** The time limit, unless a stage sets its own: four minutes past the siege, and never more than
 *  eight (D148). Measured over 1008 campaign matches with no limit: half were over by 2:39, nine in
 *  ten by 6:09, and of those that ran past 8:00 the side holding more tiles then went on to win
 *  nearly every time, so the clock settles what the castle would have, only sooner. */
export const STD_LIMIT = 8 * 60;
export const LIMIT_AFTER_SIEGE = 4 * 60;
/** The least time between the siege and the limit, standard or set: a clock that ran out before
 *  the castles start to fall would settle by tiles a map built around its siege, without it.
 *  D285: three minutes (three siege steps), so the standard siege at 5:00 still runs to 8:00. */
export const LIMIT_MIN_AFTER_SIEGE = 3 * 60;
export const stdLimit = (siege: number): number => Math.max(Math.min(STD_LIMIT, siege + LIMIT_AFTER_SIEGE), siege + LIMIT_MIN_AFTER_SIEGE);

/** Each field's standard value and its allowed range. */
const SIDE_RANGE: Record<keyof SideSetup, readonly [number, number, number]> = {
  skill: [AI_SKILL_STD, 0, AI_SKILL_MAX],
  style: [0, 0, 4],
  gold: [60, 0, 5000],
  castle: [100, 10, 1000],
  income: [100, 10, 1000],
  barracks: [-1, -1, 3],
  towers: [0, 0, 3],
  luck: [-1, -1, 3],
};
/** The latest time limit any config may set, seconds, and what replayShape.ts sizes a replay
 *  for. The engine ends play at its own `limitAt` (this config's limit), not at this cap; rules.ts
 *  MAX_PLAY_TICKS is the same cap in ticks, for the tests that run a match out to the longest. */
export const LIMIT_MAX = 60 * 60;
// the siege stops early enough that a limit LIMIT_MIN_AFTER_SIEGE past it still fits
const SIEGE_RANGE = [60, LIMIT_MAX - LIMIT_MIN_AFTER_SIEGE] as const;
const LIMIT_RANGE = [60, LIMIT_MAX] as const;
/** The opening hold's range, seconds (0: none). */
const HOLD_RANGE = [0, 120] as const;
const SIDE_KEYS: readonly (keyof SideSetup)[] = ['skill', 'style', 'gold', 'castle', 'income', 'barracks', 'towers', 'luck'];
/** Keys a stored setup may leave out (they came later than the replays that lack them): missing is
 *  the standard value. */
const SIDE_LATER: readonly (keyof SideSetup)[] = ['luck'];

/** How many kinds of troop there are: rules.ts UNIT_KEYS.length, which this file may not import
 *  (no value imports, see above); setup.test.ts holds the two together. */
export const UNIT_COUNT = 10;
/** The first engine version whose configs may carry a loadout. */
export const LOADOUT_SINCE = 43;
/** The first engine version that plays traits, the banner and `lead`. */
export const TRAITS_SINCE = 44;
type LoadoutList = 'unitHp' | 'unitAtk' | 'trait';
type LoadoutNum = Exclude<keyof SideLoadout, LoadoutList>;
/** Each loadout field's standard value and its allowed range; a list's are each entry's. */
const LIST_RANGE: Record<LoadoutList, readonly [number, number, number]> = {
  unitHp: [100, 100, 400],
  unitAtk: [100, 100, 400],
  trait: [0, 0, 3],
};
const NUM_RANGE: Record<LoadoutNum, readonly [number, number, number]> = {
  tower: [100, 100, 400],
  guard: [100, 100, 400],
  raze: [100, 100, 200],
  relic: [0, 0, 999],
  relicLv: [0, 0, 100],
  lead: [0, 0, 20],
};
const LIST_KEYS: readonly LoadoutList[] = ['unitHp', 'unitAtk', 'trait'];
const NUM_KEYS: readonly LoadoutNum[] = ['tower', 'guard', 'raze', 'relic', 'relicLv', 'lead'];

const clampInt = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.trunc(v)));
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** The loadout in `s`, clamped, with every field at its standard value left out. A list of another
 *  length, or with anything in it that is not a number, is the standard list as a whole: there is
 *  no telling which troop the rest of it meant. */
export function sideLoadout(s: Partial<Record<keyof SideLoadout, unknown>> = {}): SideLoadout {
  const out: SideLoadout = {};
  for (const k of LIST_KEYS) {
    const [std, lo, hi] = LIST_RANGE[k], v = s[k];
    if (!Array.isArray(v) || v.length !== UNIT_COUNT) continue;
    const list: unknown[] = Array.from(v); // Array.from: a hole in the list reads as undefined, not skipped
    if (!list.every(isNum)) continue;
    const to = list.map((x) => clampInt(x, lo, hi));
    if (to.some((x) => x !== std)) out[k] = to;
  }
  for (const k of NUM_KEYS) {
    const [std, lo, hi] = NUM_RANGE[k], v = s[k];
    if (!isNum(v)) continue;
    const to = clampInt(v, lo, hi);
    if (to !== std) out[k] = to;
  }
  return out;
}

export function sideSetup(s: Partial<SideConfig> = {}): SideConfig {
  const out = {} as SideConfig;
  for (const k of SIDE_KEYS) {
    const [std, lo, hi] = SIDE_RANGE[k];
    const v = s[k];
    out[k] = isNum(v) ? clampInt(v, lo, hi) : std;
  }
  return Object.assign(out, sideLoadout(s));
}

/** A full, clamped config: missing fields take their standard value. */
export function makeConfig(c: ConfigInput): EngineConfig {
  const num = (v: unknown, r: readonly [number, number], std: number) =>
    isNum(v) ? clampInt(v, r[0], r[1]) : std;
  const siege = num(c.siege, SIEGE_RANGE, STD_SIEGE);
  const limit = Math.max(num(c.limit, LIMIT_RANGE, stdLimit(siege)), siege + LIMIT_MIN_AFTER_SIEGE);
  const hold = num(c.hold, HOLD_RANGE, 0);
  return { seed: c.seed >>> 0, aiBlue: !!c.aiBlue, aiRed: !!c.aiRed, blue: sideSetup(c.blue), red: sideSetup(c.red), siege, limit, ...(hold ? { hold } : {}) };
}

/** The config of an online match: its seed and nothing else. Both clients and the relay's record of
 *  the match (server/collector.ts) make it here, so what either player has grown, or a changed
 *  client claims, never gets into a match against another person. */
export const onlineConfig = (seed: number): EngineConfig => makeConfig({ seed });

const isInt = (v: unknown, lo: number, hi: number): v is number => Number.isSafeInteger(v) && (v as number) >= lo && (v as number) <= hi;

/** Whether every loadout field `o` has is a whole number in its range. Missing is fine: it is how
 *  the standard value is written, and older replays have none. */
function loadoutOk(o: Record<string, unknown>): boolean {
  for (const k of LIST_KEYS) {
    const v = o[k], [, lo, hi] = LIST_RANGE[k];
    if (v === undefined) continue;
    if (!Array.isArray(v) || v.length !== UNIT_COUNT || !Array.from(v as unknown[]).every((x) => isInt(x, lo, hi))) return false;
  }
  for (const k of NUM_KEYS) if (o[k] !== undefined && !isInt(o[k], NUM_RANGE[k][1], NUM_RANGE[k][2])) return false;
  return true;
}

/** Whether either side of `c` brings a loadout that is not all standard. */
export const hasLoadout = (c: EngineConfig): boolean =>
  [c.blue, c.red].some((s) => [...LIST_KEYS, ...NUM_KEYS].some((k) => s[k] !== undefined));

/** Whether either side of `c` brings what only an engine since TRAITS_SINCE plays: a trait, the
 *  banner (relic 1; the engine reads no other relic) or a `lead`. */
export const hasTraits = (c: EngineConfig): boolean => [c.blue, c.red].some((s) => s.trait !== undefined || s.relic === 1 || s.lead !== undefined);

/** A stored config, checked strictly (a replay from outside): a field out of range is a refusal;
 *  a setup left out entirely is the standard one. */
export function parseConfig(c: unknown): EngineConfig | null {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
  const x = c as Record<string, unknown>;
  if (!isInt(x.seed, 0, 0xffffffff) || typeof x.aiBlue !== 'boolean' || typeof x.aiRed !== 'boolean') return null;
  const side = (v: unknown): SideConfig | null => {
    if (v === undefined) return sideSetup();
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
    const o = v as Record<string, unknown>;
    for (const k of SIDE_KEYS) {
      if (o[k] === undefined && SIDE_LATER.includes(k)) continue;
      if (!isInt(o[k], SIDE_RANGE[k][1], SIDE_RANGE[k][2])) return null;
    }
    return loadoutOk(o) ? sideSetup(o as Partial<SideConfig>) : null;
  };
  const blue = side(x.blue), red = side(x.red);
  if (!blue || !red) return null;
  if (x.siege !== undefined && !isInt(x.siege, SIEGE_RANGE[0], SIEGE_RANGE[1])) return null;
  if (x.limit !== undefined && !isInt(x.limit, LIMIT_RANGE[0], LIMIT_RANGE[1])) return null;
  const siege = (x.siege as number | undefined) ?? STD_SIEGE, limit = (x.limit as number | undefined) ?? stdLimit(siege);
  if (limit < siege + LIMIT_MIN_AFTER_SIEGE) return null;
  if (x.hold !== undefined && !isInt(x.hold, HOLD_RANGE[0], HOLD_RANGE[1])) return null;
  const hold = (x.hold as number | undefined) ?? 0;
  return { seed: x.seed, aiBlue: x.aiBlue, aiRed: x.aiRed, blue, red, siege, limit, ...(hold ? { hold } : {}) };
}
