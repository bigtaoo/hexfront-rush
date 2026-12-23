// The player's build on top of what the match itself sets for them: a stage may start the player
// with less gold or a stronger castle (campaign.ts), and the build must not wipe that out.

import { STD_GOLD, type MetaSide } from './loadoutDraft';

const both = (a: number, b: number): number => Math.max(10, Math.min(1000, Math.round((a * b) / 100)));

/** `mine` over the match's own `base`: castle and income multiply, gold and watchtowers add up, the
 *  better barracks stands, everything only one of them has is taken from it. With an empty `mine`
 *  it is `base` itself. */
export function joinSide(base: MetaSide | undefined, mine: MetaSide): MetaSide | undefined {
  if (!base || !Object.keys(mine).length) return base ?? (Object.keys(mine).length ? mine : undefined);
  const out: MetaSide = { ...base, ...mine };
  for (const k of ['castle', 'income'] as const) {
    if (base[k] !== undefined && mine[k] !== undefined) out[k] = both(base[k], mine[k]);
  }
  if (base.gold !== undefined && mine.gold !== undefined) out.gold = Math.max(0, Math.min(5000, base.gold + mine.gold - STD_GOLD));
  if (base.towers !== undefined && mine.towers !== undefined) out.towers = Math.min(3, base.towers + mine.towers);
  if (base.barracks !== undefined && mine.barracks !== undefined) out.barracks = Math.max(base.barracks, mine.barracks);
  return out;
}
