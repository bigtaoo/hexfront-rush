// The troops' pool (META-PLAN.md 5.3): every troop of the game, by its rarity, some cards at a time.

import { UNIT_KEYS, UNITS } from '../../../sim/rules';
import { RECRUIT_ECONOMY as E } from '../core/economy/recruit';
import type { Rarity } from '../ui/words';
import type { Pool } from '../core/poolType';

const pool: Pool = {
  id: 'units',
  system: 'recruit',
  save: 'pull',
  seed: 'pull',
  one: E.one,
  ten: E.ten,
  ticket: 'ticket',
  freeDaily: E.freeDaily,
  ad: 'free_pull',
  lots: E.odds.map((weight, r) => ({
    weight,
    rarity: r as Rarity,
    prizes: UNIT_KEYS.flatMap((k, id) => (UNITS[k].rarity === r ? [{ give: { k: 'card' as const, id, n: E.cards[r]! } }] : [])),
  })),
  pity: E.pity,
  words: { name: 'recruit.units', sure: 'recruit.sure', next: 'recruit.sureNext', rules: ['recruit.rule', 'recruit.real', 'recruit.full'] },
};
export default pool;
