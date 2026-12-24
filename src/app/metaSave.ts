// The long-term goals' part of the save (D242): the unit codex's counts and the star-unlocked looks.
// Nothing here touches a match's balance: the codex only counts what the player fielded, built and
// took, and an unlock only changes how the board's theme is picked for a quick match and which
// banner stands beside the player's record. Kept in the one save (save.ts), so it goes wherever the
// save goes: localStorage on the web, Bridge on Playgama.
//
// Versions (metaV):
//   0  a save from before the codex (no metaV): it gets an empty codex, except for the castle and
//      its guard, which stood in every match the record counts; and its stars are taken as seen,
//      so an old player is not greeted with every unlock they had long earned (starsSeen -1, which
//      meta.ts sets to the stars on first sight).
//   1  the codex and the stars' unlocks (0.6.0).
//   2  (D305) the title and the banner's colours the codex's mastery unlocks
//      (masteryRewards.ts). The mastery itself is read from the codex's counts and needs no field;
//      a save from 1 or 0 gets the title shown by itself (-1: the highest one its tiers open) and
//      the banner's own colours, so an old player's titles are there the first time they look.
//   3  this one (D351): the meta game's own state under `meta` (meta/core/metaState.ts), all five
//      phases of it. A save from before gets an empty one (meta/core/metaMigrate.ts).

import { THEME_KEYS } from '../sim/map';
import { UNIT_KEYS } from '../sim/rules';
import { PAINTS, TITLE_COUNT } from './masteryRewards';
import { migrateMeta } from './meta/core/metaMigrate';
import { META_STATE, type MetaState } from './meta/core/metaState';
import { BANNERS } from './unlocks';

export const META_V = 3;

/** The codex's pages: the troops (every UNIT_KEYS key, so a new troop gets its entry by itself)
 *  and the castle guard; the buildings; the map events. */
export const CODEX_UNITS: readonly string[] = [...UNIT_KEYS, 'guard'];
export const CODEX_BUILDS: readonly string[] = ['base', 'mine', 'tower', 'barracks', 'mystery'];
export const CODEX_EVENTS: readonly string[] = ['chest', 'hoard', 'camp', 'warband'];

/** Per entry, how many: troops fielded (the guard: matches it stood in), buildings put up (the
 *  castle: matches), map events taken. An entry with 0 is still a silhouette. */
export interface Codex {
  units: Record<string, number>;
  builds: Record<string, number>;
  events: Record<string, number>;
}

export interface MetaSave {
  /** The version of this part of the save (META_V). */
  metaV: number;
  codex: Codex;
  /** The campaign stars (Normal and Hard together) the unlocks were last checked against; -1: not
   *  yet (an old save), taken as the stars it has. */
  starsSeen: number;
  /** The quick match's board theme: '' a random one, else a THEME_KEYS key (if it is unlocked). */
  boardTheme: string;
  /** The banner beside the record (banners.ts BANNERS index, if it is unlocked). */
  banner: number;
  /** The title under the record (masteryRewards.ts, ttl_<i>); -1: the highest one open. */
  title: number;
  /** The banner's colours (masteryRewards.ts PAINTS index; 0 the banner's own), if unlocked. */
  paint: number;
  /** The meta game: wallet, levels, arena, tasks... (meta/core/metaState.ts). */
  meta: MetaState;
}

export const freshCodex = (): Codex => ({ units: {}, builds: {}, events: {} });

export const freshMeta = (): MetaSave => ({ metaV: META_V, codex: freshCodex(), starsSeen: -1, boardTheme: '', banner: 0, title: -1, paint: 0, meta: META_STATE.fresh() });

const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(Math.floor(v), 1e9) : 0);

/** A stored count table: only the page's own keys, each a whole count; missing ones left out. */
function table(v: unknown, keys: readonly string[]): Record<string, number> {
  const out: Record<string, number> = {};
  if (!v || typeof v !== 'object') return out;
  const r = v as Record<string, unknown>;
  for (const k of keys) {
    const n = count(r[k]);
    if (n) out[k] = n;
  }
  return out;
}

/** This part of a stored save, field by field (a bad value falls back to the default), moved up to
 *  META_V. `r` is the whole stored save: an old one's record says how many matches it played. */
export function loadMeta(r: Record<string, unknown>): MetaSave {
  const v = typeof r.metaV === 'number' && Number.isSafeInteger(r.metaV) && r.metaV > 0 ? r.metaV : 0;
  const c = (r.codex && typeof r.codex === 'object' ? r.codex : {}) as Record<string, unknown>;
  const codex: Codex = { units: table(c.units, CODEX_UNITS), builds: table(c.builds, CODEX_BUILDS), events: table(c.events, CODEX_EVENTS) };
  if (v === 0) {
    const played = count(r.wins) + count(r.losses) + count(r.draws);
    if (played) codex.units.guard = codex.builds.base = played;
  }
  const theme = typeof r.boardTheme === 'string' && (THEME_KEYS as readonly string[]).includes(r.boardTheme) ? r.boardTheme : '';
  const banner = Number.isSafeInteger(r.banner) && (r.banner as number) >= 0 && (r.banner as number) < BANNERS.length ? (r.banner as number) : 0;
  const pick = (x: unknown, lo: number, n: number, none: number): number => (Number.isSafeInteger(x) && (x as number) >= lo && (x as number) < n ? (x as number) : none);
  // before 2 there was neither: the defaults (the highest title open, the banner's own colours)
  const title = v < 2 ? -1 : pick(r.title, -1, TITLE_COUNT, -1);
  const paint = v < 2 ? 0 : pick(r.paint, 0, PAINTS.length, 0);
  const seen = v === 0 ? -1 : Number.isSafeInteger(r.starsSeen) && (r.starsSeen as number) >= -1 ? (r.starsSeen as number) : -1;
  return { metaV: META_V, codex, starsSeen: seen, boardTheme: theme, banner, title, paint, meta: migrateMeta(r.meta, v) };
}

/** Whether a stored save was written by a later version of the game than this one (the release was
 *  taken back, or another tab runs the newer): what its meta holds beyond this version's is not
 *  known here, and loadMeta would lose it. */
export const isNewer = (r: Record<string, unknown>): boolean => Number.isSafeInteger(r.metaV) && (r.metaV as number) > META_V;

/** What goes to the disk in place of `save` while `newer`, a later version's save as it was stored,
 *  is the player's (D635): this session's record and settings, and all of that one's meta part, its
 *  version and whatever this version has no name for, untouched. */
export function overNewer(newer: Record<string, unknown>, save: MetaSave): Record<string, unknown> {
  const out: Record<string, unknown> = { ...newer, ...save };
  for (const k of Object.keys(freshMeta())) {
    if (k in newer) out[k] = newer[k];
    else delete out[k];
  }
  return out;
}

/** A copy of the codex, to tell what a match's counts moved (meta.ts bank). */
export const copyCodex = (c: Codex): Codex => ({ units: { ...c.units }, builds: { ...c.builds }, events: { ...c.events } });

/** Adds one match's counts to the codex. */
export function bank(codex: Codex, add: Codex): void {
  for (const page of ['units', 'builds', 'events'] as const) {
    for (const k in add[page]) codex[page][k] = (codex[page][k] ?? 0) + add[page][k]!;
  }
}
