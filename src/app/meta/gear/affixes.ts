// The affixes of a piece of gear: what there is, how they are drawn, and how the save writes them.
//
// An affix is one whole number: (kind + 1) x 10 + sort, the sort being 1, or 2 for a double one. Kinds
// are never renumbered, new ones go at the end: 0-9 a troop's hp, 10-19 a troop's damage, then OTHERS.
// A piece that was never rolled again stores nothing: its affixes come out of its seed. After that `aff`
// holds the ones it has and, while the player has not chosen yet, the new ones behind them. What it holds
// was paid for: when a kind goes out of the table, only the affix of that kind is made up for.

import { Prng } from '../../../sim/prng';
import { GEAR_ECONOMY as E } from '../core/economy/gear';
import { UNITS_N, type GearItem } from '../core/metaState';
import { gearGrade } from '../core/reward';
import { seedOf } from '../core/seed';

const OTHERS = ['tower', 'raze', 'castle', 'guard'] as const;
export type AffixStat = 'hp' | 'atk' | (typeof OTHERS)[number];

export interface Affix {
  code: number;
  stat: AffixStat;
  /** The troop it goes to; none for the buildings' ones. */
  unit?: number;
  pct: number;
  double: boolean;
}

/** What `kind` is and adds before it is doubled; null for one that is not, or no longer, given. */
function kindOf(kind: number): Omit<Affix, 'code' | 'double'> | null {
  const troop = kind < 2 * UNITS_N, unit = kind % UNITS_N, other = OTHERS[kind - 2 * UNITS_N];
  const stat = troop ? (kind < UNITS_N ? 'hp' : 'atk') : other;
  if (!stat) return null;
  const pct = stat === 'hp' || stat === 'atk' ? E.affix[stat][unit]! : E.affix[stat];
  return pct ? { stat, pct, ...(troop ? { unit } : {}) } : null;
}

const KINDS: readonly number[] = Array.from({ length: 2 * UNITS_N + OTHERS.length }, (_, k) => k).filter(kindOf);
const kindIn = (code: number): number => Math.floor(code / 10) - 1;

/** The affix a stored number says; null for a number that says none. */
export function affixOf(code: number): Affix | null {
  const sort = code % 10, kind = kindIn(code), is = kind >= 0 && (sort === 1 || sort === 2) ? kindOf(kind) : null;
  return is && { ...is, code, pct: is.pct * sort, double: sort === 2 };
}

/** Every affix there is, single and double (the tests, the lab). */
export const allAffixes = (): Affix[] => KINDS.flatMap((k) => [1, 2].map((s) => affixOf((k + 1) * 10 + s)!));

/** Where the draws come from: a whole number below `max`, every time another. */
type Dice = (max: number) => number;
const from = (seed: number): Dice => {
  const rng = new Prng(seed);
  return (max) => rng.int(max);
};

/** The affixes of a piece of `grade`, never two of a kind; the ones in `held` keep their place. */
function draw(pick: Dice, grade: number, held: readonly (number | null)[]): number[] {
  const free = KINDS.filter((k) => !held.some((c) => c !== null && kindIn(c) === k));
  return held.map((c) => {
    if (c !== null) return c;
    const [kind] = free.splice(pick(free.length), 1);
    return (kind! + 1) * 10 + (pick(100) < E.double[grade]! ? 2 : 1);
  });
}

/** How many affixes a piece has, by its grade. */
export const affixCount = (it: Pick<GearItem, 'id'>): number => E.affixes[gearGrade(it.id)] ?? 0;

/** A row with another affix in place of each one that says nothing, or a kind for the second time; the
 *  others stay. Which it is comes of the piece, the place and the lost number, so it is the same every time. */
function mend(it: GearItem, row: readonly number[]): number[] {
  let out = row.map((c, at) => (affixOf(c) && row.findIndex((x) => kindIn(x) === kindIn(c)) === at ? c : null));
  row.forEach((lost, at) => {
    if (out[at] !== null) return;
    const put = draw(from(seedOf(it.seed, `gear.mend.${at}`, lost)), gearGrade(it.id), out)[at]!;
    out = out.map((c, i) => (i === at ? put : c));
  });
  return out as number[];
}

/** The numbers in `aff` as the piece's rows; null where there are not as many as a piece like it has. */
function stored(it: GearItem): number[][] | null {
  const n = affixCount(it), { aff } = it;
  if (!n || (aff.length !== n && aff.length !== 2 * n)) return null;
  return [aff.slice(0, n), aff.slice(n)].filter((r) => r.length).map((r) => mend(it, r));
}

/** The numbers of the affixes a piece has now. */
export function codesOf(it: GearItem): number[] {
  return stored(it)?.[0] ?? draw(from(seedOf(it.seed, 'gear.affix', 0)), gearGrade(it.id), new Array<null>(affixCount(it)).fill(null));
}
const read = (codes: readonly number[]): Affix[] => codes.map((c) => affixOf(c)!);
export const affixesOf = (it: GearItem): Affix[] => read(codesOf(it));

/** The new ones the player has paid for and not yet taken or turned down; null: none wait. */
export function waiting(it: GearItem): Affix[] | null {
  const row = stored(it)?.[1];
  return row ? read(row) : null;
}

/** What the roll after `it.rolls` brings, the places in `held` staying as they are. Never the very same
 *  again: that would be a price paid for nothing. */
export function rollAgain(it: GearItem, held: readonly number[]): number[] {
  const now = codesOf(it), pick = from(seedOf(it.seed, 'gear.reroll', it.rolls + 1));
  const same = (row: readonly number[]): boolean => row.every((c) => now.includes(c));
  let row = now;
  for (let i = 0; i < 50 && same(row); i++) row = draw(pick, gearGrade(it.id), now.map((c, at) => (held.includes(at) ? c : null)));
  return row;
}
