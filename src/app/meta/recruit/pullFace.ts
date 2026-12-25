// What a pull looks like on a card and what its things are called: in the pool's own words where it has
// them, by the reward's kind where not.

import type { CardFace } from '../ui/FlipCard';
import type { IconName } from '../ui/iconList';
import { rewardIcon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import { rarityName, rewardName, short } from '../ui/words';
import type { Lot, Prize } from '../core/poolType';
import type { Pulled } from './recruit';

export const prizeName = (p: Prize): string => (p.word ? M(p.word) : rewardName(p.give));
export const prizeIcon = (p: Prize): IconName => p.icon ?? rewardIcon(p.give);
export const lotName = (l: Lot): string => (l.word ? M(l.word) : rarityName(l.rarity));

/** The card shows what was pulled. Under its name stands how rare it is, or what it was turned into:
 *  the cards of a troop at the top level come as crowns. */
export function pullFace({ lot, prize, got }: Pulled): CardFace {
  const same = got.k === prize.give.k;
  return {
    icon: prizeIcon(prize),
    name: prizeName(prize),
    n: prize.give.n,
    rarity: lot.rarity,
    sub: same ? lotName(lot) : `+${short(got.n)} ${rewardName(got)}`,
  };
}
