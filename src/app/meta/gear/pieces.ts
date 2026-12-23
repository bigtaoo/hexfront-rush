// What a piece of gear gives, and what it is worth beside another for the same slot. The match is set
// up from here and the pages read it here, so they cannot promise what a match does not get.

import { GEAR_ECONOMY as E } from '../core/economy/gear';
import { POWER } from '../core/economy/power';
import type { LoadoutDraft } from '../core/loadoutDraft';
import type { GearItem } from '../core/metaState';
import { gearSlot } from '../core/reward';
import { affixesOf, type Affix, type AffixStat } from './affixes';

/** Whether the number stands for a piece: a save may hold anything. */
export const isGear = (it: Pick<GearItem, 'id'>): boolean => it.id >= 0 && it.id < E.slots * E.affixes.length;
/** A level as the tables have it: whatever is stored above the top is the top. */
export const forgeLevel = (it: Pick<GearItem, 'lv'>): number => Math.min(E.lvMax, it.lv);

export type MainStat = (typeof E.does)[number];
export const mainStat = (slot: number): MainStat => E.does[slot] ?? 'hp';

/** Percent every troop gets of the slot's own stat, and the troops forging has given 1% more so far. */
export function mainOf(lv: number): { all: number; more: number[] } {
  const rounds = Math.floor(lv / E.pairs.length);
  return { all: E.main + rounds * E.pairPct, more: E.pairs.slice(0, lv % E.pairs.length).flat() };
}
/** The troops the level after `lv` is for; none at the top. */
export const nextPair = (lv: number): readonly number[] => (lv >= E.lvMax ? [] : E.pairs[lv % E.pairs.length]!);

/** One thing a piece adds: percent on a stat, of one troop where it names one. */
export interface Gain {
  stat: AffixStat;
  unit?: number;
  pct: number;
}

/** All a piece gives: the slot's own stat, what forging added to it, and the affixes. */
export function gainsOf(it: GearItem): Gain[] {
  if (!isGear(it)) return [];
  const stat = mainStat(gearSlot(it.id)), { all, more } = mainOf(forgeLevel(it));
  return [{ stat, pct: all }, ...more.map((unit) => ({ stat, unit, pct: E.pairPct })), ...affixesOf(it)];
}

/** How each stat goes into a match's setup. */
export const APPLY: Readonly<Record<AffixStat, (d: LoadoutDraft, g: Gain) => void>> = {
  hp: (d, g) => void (g.unit === undefined ? d.all(g.pct, 0) : d.unit(g.unit, g.pct, 0)),
  atk: (d, g) => void (g.unit === undefined ? d.all(0, g.pct) : d.unit(g.unit, 0, g.pct)),
  tower: (d, g) => void d.more('tower', g.pct),
  raze: (d, g) => void d.more('raze', g.pct),
  castle: (d, g) => void d.more('castle', g.pct),
  guard: (d, g) => void d.more('guard', g.pct),
};

const SAYS = POWER.say.reduce((a, b) => a + b, 0);
/** About how much power an affix is, in thousandths: the formula's own weights, on a standard side. */
export function affixWorth(a: Affix): number {
  if (a.unit === undefined) return 1000 * POWER[a.stat as 'tower' | 'raze' | 'castle' | 'guard'] * Math.log(1 + a.pct / 100);
  return (10 * a.pct * POWER.units * POWER.say[a.unit]! * (a.stat === 'hp' ? POWER.hpShare : 1 - POWER.hpShare)) / SAYS;
}
export const rowWorth = (row: readonly Affix[]): number => row.reduce((sum, a) => sum + affixWorth(a), 0);
/** A piece beside others for its slot. Its forged level is left out, since that moves to whichever is
 *  worn (GearBag.ts), and what every piece gives alike. */
export const pieceWorth = (it: GearItem): number => rowWorth(affixesOf(it));

/** In percent on every troop, hp and damage alike: what the long simulation counts gear in. */
export const inAll = (worth: number): number => worth / (10 * POWER.units);
