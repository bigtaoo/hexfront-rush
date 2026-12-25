// The card behind every reward's picture: what the thing is for, where it comes from and how many the
// player holds. Where a system says one of the two already, it is that system's sentence.

import type { MetaHub } from '../core/metaHub';
import { GOODS, type Good, type Reward, type RewardKind } from '../core/reward';
import { RELIC_DUP_SHARDS } from '../core/economy/relics';
import { rewardIcon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import type { InfoOpts } from '../ui/panel';
import { rewardName, rewardRarity, sentences } from '../ui/words';
import { pieceWhence } from '../skins/skinText';

/** Said by the systems. */
const USE: Partial<Record<RewardKind, string>> = { relic: 'ui.what.relics', gear: 'ui.what.gear', skin: 'ui.what.skins' };
const FROM: Partial<Record<RewardKind, string>> = { card: 'units.source', breakcard: 'ascend.source', plans: 'city.source', gear: 'gear.source', egg: 'mounts.source' };

const counted = (k: RewardKind): k is Good => (GOODS as readonly string[]).includes(k);

export class GoodsInfo {
  constructor(private readonly hub: MetaHub) {}

  of(r: Reward): InfoOpts {
    return { icon: rewardIcon(r), name: rewardName(r), rarity: rewardRarity(r) ?? undefined, text: sentences(M(USE[r.k] ?? `home.use.${r.k}`), this.from(r.k)), owned: this.owned(r) };
  }

  private from(k: RewardKind): string {
    if (k === 'shard') return M('relics.source', { n: RELIC_DUP_SHARDS });
    return k === 'piece' ? pieceWhence() : M(FROM[k] ?? `home.from.${k}`);
  }

  /** Experience is not held but filled up: its bar is at the top. */
  private owned({ k, id = -1 }: Reward): number | undefined {
    const { wallet, save: { meta } } = this.hub;
    if (counted(k)) return wallet.count(k, id);
    if (k === 'relic') return meta.relics.lv[id] ? 1 : 0;
    if (k === 'skin') return (meta.skins.stars[id] === undefined ? 0 : 1) + (meta.skins.spare[id] ?? 0);
    if (k === 'piece') return meta.pieces[id] ?? 0;
    if (k === 'frame') return Number(meta.frames.includes(id));
    return k === 'gear' ? meta.gear.items.filter((x) => x.id === id).length : undefined;
  }
}
