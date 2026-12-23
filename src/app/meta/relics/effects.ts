// What a relic does at a level, read off its table (core/economy/relics.ts). The match is set up from
// here and the pages read it here, so they cannot promise what a match does not get.

import { bannerCount, bannerHp } from '../../../sim/traits';
import { RELICS_ECONOMY as E, type RelicStat } from '../core/economy/relics';
import type { LoadoutDraft } from '../core/loadoutDraft';

/** The relics there are, by number: the pool, the collection and the save's table go by these. */
export const RELIC_IDS: readonly number[] = Array.from({ length: E.n }, (_, i) => i + 1);
/** The one the engine plays itself. */
export { BANNER } from '../../../sim/traits';

export const isRelic = (id: number): boolean => RELIC_IDS.includes(id);

/** A level as the tables have it: whatever is stored above the top plays as the top. */
export const relicLevel = (lv: number): number => Math.max(0, Math.min(E.lvMax, Math.floor(lv)));

/** Each stat of relic `id` with its amount at `lv`, in the table's order; none at level 0. */
export function relicStats(id: number, lv: number): Array<{ stat: RelicStat; n: number }> {
  const at = relicLevel(lv) - 1;
  if (at < 0) return [];
  return Object.entries(E.gives[id] ?? {}).map(([stat, row]) => ({ stat: stat as RelicStat, n: row[at]! }));
}

/** How each stat goes into a match's setup. The barracks is not here: it is counted together with the
 *  one the city gives (relics.ts, contribute). */
export const APPLY: Readonly<Record<Exclude<RelicStat, 'camp'>, (d: LoadoutDraft, n: number) => void>> = {
  gold: (d, n) => void d.gold(n),
  income: (d, n) => void d.more('income', n),
  guard: (d, n) => void d.more('guard', n),
  tower: (d, n) => void d.more('tower', n),
  raze: (d, n) => void d.more('raze', n),
  atk: (d, n) => void d.all(0, n),
  hp: (d, n) => void d.all(n, 0),
};

/** The banner's squad, as the engine plays it: so many ordinary troops from the castle with every full
 *  minute, with so much more hp in percent. */
export const squad = (lv: number): { n: number; hp: number } => ({ n: bannerCount(lv), hp: bannerHp(lv) - 100 });
