// The relics' pool (META-PLAN.md 5.3): gems, and one pull a week for nothing. Most pulls are shards; the rest are one of the relics,
// and one the player has already comes as shards too (core/wallet.ts).

import { RELICS_ECONOMY as E } from '../core/economy/relics';
import type { Pool } from '../recruit/poolType';
import { RELIC_IDS } from './effects';
import { relicIcon, relicKey } from './relicText';

const pool: Pool = {
  id: 'relics',
  system: 'relics',
  save: 'relicPull',
  seed: 'relicPull',
  one: E.one,
  ten: 10 * E.one, // recruit.ts has the ten by name, but reads this file while it is itself being read
  freeDaily: 0,
  freeWeekly: E.freeWeekly,
  lots: [
    { weight: 100 - E.odds, rarity: 0, prizes: [{ give: { k: 'shard', n: E.shards } }] },
    { weight: E.odds, rarity: 3, word: 'ui.good.relic', prizes: RELIC_IDS.map((id) => ({ give: { k: 'relic', id, n: 1 }, word: relicKey(id), icon: relicIcon(id) })) },
  ],
  pity: E.pity,
  words: { name: 'ui.sys.relics', sure: 'relics.sure', next: 'relics.sureNext', rules: ['relics.rule', 'relics.real', 'relics.dup'] },
};
export default pool;
