// The shape of the talent tree: which node is where, what has to be spent before it opens, and what a
// row of points comes to. Pure: it is handed the points and the budget and knows no save. The numbers
// are in core/economy/talent.ts.

import { UNIT_KEYS } from '../../../sim/rules';
import { TALENT_ECONOMY as E, type TalentNode } from '../core/economy/talent';
import type { LoadoutDraft } from '../core/loadoutDraft';
import { TALENT_NODES } from '../core/metaState';

export const LINES = ['attack', 'defence', 'economy'] as const;
export type LineId = (typeof LINES)[number];
export const TIERS = E.gates.length;
export const PER_TIER = E.nodes / TIERS;

/** One node and its place; `at` is its number in the save. */
export interface TalentSpot extends TalentNode {
  readonly at: number;
  readonly line: number;
  readonly tier: number;
}

export const SPOTS: readonly TalentSpot[] = E.tree.flatMap((line, l) =>
  line.map((node: TalentNode, i) => ({ ...node, at: l * E.nodes + i, line: l, tier: Math.floor(i / PER_TIER) })));

/** The order points are kept in when there are too many of them: tier after tier, the lines in turn. */
const KEEP = [...SPOTS].sort((a, b) => a.tier - b.tier || a.at - b.at);

export const TalentTree = {
  /** The points a line holds on the tiers before `tier` (all of them, when left out). */
  spent(points: readonly number[], line: number, tier: number = TIERS): number {
    return SPOTS.reduce<number>((sum, s) => (s.line === line && s.tier < tier ? sum + (points[s.at] ?? 0) : sum), 0);
  },

  /** The points that go into the line of `at` before that node opens; 0: it is open. */
  missing(points: readonly number[], at: number): number {
    const s = SPOTS[at];
    return s ? Math.max(0, E.gates[s.tier]! - this.spent(points, s.line, s.tier)) : Infinity;
  },

  /** What counts of the points a save holds, for a player who may have spent `budget` of them. A save
   *  from this game is returned as it is. A damaged one, or one from a tree with other gates, loses the
   *  least that puts it right: a node that would not be open is empty, and where there are more points
   *  than the budget the deepest tiers give theirs back first. Nothing is lost by it: what is not
   *  counted as spent is there to be spent again. */
  settle(raw: readonly number[], budget: number): number[] {
    const out = new Array<number>(TALENT_NODES).fill(0);
    let left = Math.max(0, Math.floor(budget));
    for (const { at } of KEEP) {
      const lv = Math.max(0, Math.min(E.points, left, Math.floor(raw[at] ?? 0) || 0));
      if (!lv || this.missing(out, at) > 0) continue;
      out[at] = lv;
      left -= lv;
    }
    return out;
  },

  /** What `lv` points of node `at` put into the setup of a match; what pays outside of it is not in here. */
  give(at: number, lv: number, draft: LoadoutDraft): void {
    const s = SPOTS[at], add = s ? lv * s.each : 0;
    if (!s || !add) return;
    if (s.does === 'atk' || s.does === 'hp') {
      const hp = s.does === 'hp' ? add : 0, atk = s.does === 'atk' ? add : 0;
      for (const key of s.of ?? UNIT_KEYS) draft.unit(UNIT_KEYS.indexOf(key), hp, atk);
    } else if (s.does === 'gold') draft.gold(add);
    else if (s.does !== 'crowns' && s.does !== 'idle' && s.does !== 'hours') draft.more(s.does, add);
  },
} as const;
