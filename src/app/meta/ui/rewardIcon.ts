// The picture's name of a reward or a price. In a file of its own because the rules ask for it (a pool
// names its prizes' pictures, relics/relicText.ts), and the rules are in the first download: the list of
// all the names and the table of the files (iconList.ts, MetaIcon.ts) are not.

import { gearSlot, type Reward } from '../core/reward';
import type { IconName } from './iconList';

/** The kinds drawn by one picture, whatever the number: every other kind has a series of them. */
const PLAIN: readonly Reward['k'][] = ['crowns', 'gems', 'ticket', 'plans', 'medal', 'shard', 'forge', 'egg', 'xp'];

/** The icon of a reward or a price (docs/meta/contract-0.md): `rw_<kind>`, with its number where the
 *  kind has several. A kind that needs a number and came without one gets the "any troop" card. */
export function rewardIcon(r: Pick<Reward, 'k' | 'id'>): IconName {
  // a piece of gear is drawn by where it is worn; its grade is the tile's edge
  if (r.id !== undefined) return `rw_${r.k}_${r.k === 'gear' ? gearSlot(r.id) : r.id}` as IconName;
  return (PLAIN.includes(r.k) ? `rw_${r.k}` : 'card_any') as IconName;
}
