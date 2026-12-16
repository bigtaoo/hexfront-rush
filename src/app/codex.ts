// The unit codex's entries (D242): one per troop (built from UNIT_KEYS, so a troop added to the
// rules gets its page by itself) and the castle guard, then the buildings and the map events. The
// numbers are read from the rules (sim/rules.ts) and never written here, so they follow any change
// to the balance. An entry is lit once the player has fielded, built or taken it (metaSave.ts
// Codex); until then the panel shows its silhouette.

import { TICK_RATE } from '../sim/fixed';
import { TILE } from '../sim/hex';
import { BUILD, EVENT_LIST, GUARD, OFFER_LIST, RARITY, UNITS, type UnitKey } from '../sim/rules';
import { CODEX_BUILDS, CODEX_EVENTS, CODEX_UNITS, type Codex } from './metaSave';

export type CodexPage = 'units' | 'builds' | 'events';
export const CODEX_PAGES: readonly CodexPage[] = ['units', 'builds', 'events'];

/** One stat line: its label's text key and its value, either a number as it is or a number with a
 *  unit's text key (cx_sec "{n} s", cx_tiles, cx_tps, cx_gold "+{g} every {s} s"). */
export interface CodexStat {
  label: string;
  value: number | string;
  unit?: string;
  vars?: Record<string, number | string>;
}

export interface CodexEntry {
  key: string;
  page: CodexPage;
  /** The figure: a standing frame of the atlas (the player's blue where there is one). */
  frame: string;
  /** The entry's name's text key. */
  name: string;
  /** RARITY index, for a troop; -1 for the rest. */
  rarity: number;
  /** The one-line role's text key. */
  role: string;
  stats: CodexStat[];
  /** The count's text key ({n}): fielded, matches, built, taken. */
  counted: string;
}

const r1 = (n: number): number => Math.round(n * 10) / 10;
const r2 = (n: number): number => Math.round(n * 100) / 100;
const secs = (t: number): number => r1(t / TICK_RATE);
const tiles = (fp: number): number => r1(fp / TILE);
const pace = (perTick: number): number => r2((perTick * TICK_RATE) / TILE);

const stat = (label: string, value: number, unit?: string): CodexStat => ({ label, value, unit });
const cost = (kind: string): string => {
  const c = OFFER_LIST.filter((o) => o.kind === kind).map((o) => o.cost);
  const lo = Math.min(...c), hi = Math.max(...c);
  return lo === hi ? String(lo) : `${lo}–${hi}`;
};

function unitEntry(key: string): CodexEntry {
  if (key === 'guard') {
    return {
      key, page: 'units', frame: 'guard_blue', name: 'guard', rarity: -1, role: 'cxr_guard', counted: 'cx_matches',
      stats: [stat('cs_hp', GUARD.hp), stat('cs_dmg', GUARD.dmg), stat('cs_rate', secs(GUARD.rate), 'cx_sec'),
        stat('cs_range', tiles(GUARD.range), 'cx_tiles'), stat('cs_speed', pace(GUARD.speed), 'cx_tps'),
        stat('cs_respawn', secs(GUARD.respawn), 'cx_sec')],
    };
  }
  const u = UNITS[key as UnitKey];
  const stats = [stat('cs_hp', u.hp), stat('cs_dmg', u.dmg), stat('cs_rate', secs(u.rate), 'cx_sec'),
    stat('cs_range', tiles(u.range), 'cx_tiles'), stat('cs_speed', pace(u.speed), 'cx_tps'),
    stat('cs_train', secs(u.spawn), 'cx_sec')];
  // what sets a troop apart is a number too (D271): the splash of the adept and the drake, the
  // healer's mending and how many times it has in it, the ram's blows on a wall
  if (u.splash) stats.push(stat('cs_splash', tiles(u.splash), 'cx_tiles'));
  if (u.heal) stats.push({ label: 'cs_heal', value: u.heal, unit: 'cx_heal', vars: { h: u.heal, n: u.casts } });
  if (u.bldMult > 1) stats.push(stat('cs_bld', u.bldMult, 'cx_mult'));
  return { key, page: 'units', frame: `${key}_blue`, name: `u_${key}`, rarity: u.rarity, role: `cxr_${key}`, counted: 'cx_fielded', stats };
}

function buildEntry(key: string): CodexEntry {
  const e = { key, page: 'builds' as const, rarity: -1, role: `cxr_${key}`, counted: key === 'base' ? 'cx_matches' : 'cx_built' };
  const income = (b: { income?: number; incomeEvery?: number }): CodexStat =>
    ({ label: 'cs_income', value: b.income ?? 0, unit: 'cx_gold', vars: { g: b.income ?? 0, s: secs(b.incomeEvery ?? 0) } });
  switch (key) {
    case 'base': return { ...e, frame: 'base_blue', name: 'cx_base', stats: [stat('cs_hp', BUILD.base.hp), income(BUILD.base)] };
    case 'mine': return { ...e, frame: 'mine_blue', name: 'mine', stats: [{ label: 'cs_cost', value: cost('mine') }, stat('cs_hp', BUILD.mine.hp), income(BUILD.mine)] };
    case 'tower': return { ...e, frame: 'tower_blue', name: 'tower', stats: [{ label: 'cs_cost', value: cost('tower') }, stat('cs_hp', BUILD.tower.hp),
      stat('cs_dmg', BUILD.tower.dmg ?? 0), stat('cs_rate', secs(BUILD.tower.rate ?? 0), 'cx_sec'), stat('cs_range', tiles(BUILD.tower.range ?? 0), 'cx_tiles'),
      ...(BUILD.tower.splash ? [stat('cs_splash', tiles(BUILD.tower.splash), 'cx_tiles')] : [])] };
    case 'barracks': return { ...e, frame: 'barracks1_blue', name: 'barracks', stats: [{ label: 'cs_cost', value: cost('barracks') }, stat('cs_hp', BUILD.barracks.hp)] };
    default: return { ...e, frame: 'mystery', name: 'mystery', stats: [{ label: 'cs_cost', value: cost('mystery') }] };
  }
}

function eventEntry(key: string): CodexEntry {
  const ev = EVENT_LIST.find((x) => x.key === key)!;
  const stats: CodexStat[] = ev.gold ? [stat('cs_gold', ev.gold)] : [{ label: 'cs_troops', value: ev.troops, unit: 'cx_troops', vars: { n: ev.troops, r: `r_${RARITY[ev.rarity]}` } }];
  return { key, page: 'events', frame: key, name: `cx_${key}`, rarity: -1, role: `cxr_${key}`, counted: 'cx_taken', stats };
}

/** A page's entries, in the rules' order. */
export function codexEntries(page: CodexPage): CodexEntry[] {
  if (page === 'units') return CODEX_UNITS.map(unitEntry);
  if (page === 'builds') return CODEX_BUILDS.map(buildEntry);
  return CODEX_EVENTS.map(eventEntry);
}

/** How many of an entry the player has had (0: not lit). */
export const codexCount = (codex: Codex, page: CodexPage, key: string): number => codex[page][key] ?? 0;
export const codexLit = (codex: Codex, page: CodexPage, key: string): boolean => codexCount(codex, page, key) > 0;

/** Lit entries and all entries, every page together. */
export function codexTally(codex: Codex): { lit: number; total: number } {
  let lit = 0, total = 0;
  for (const p of CODEX_PAGES) for (const e of codexEntries(p)) {
    total++;
    if (codexLit(codex, p, e.key)) lit++;
  }
  return { lit, total };
}
