// The relics in words and pictures: what each is called, and what it gives at a level as rows of a name
// and an amount. What the city raises too is called what the city calls it, so that one number has one
// name in both places.

import { percent } from '../city/buildingText';
import type { RelicStat } from '../core/economy/relics';
import type { IconName } from '../ui/iconList';
import { rewardIcon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import { rarityName, type Rarity } from '../ui/words';
import { BANNER, relicStats, squad } from './effects';

export const relicKey = (id: number): string => `relics.name.${id}`;
export const relicName = (id: number): string => M(relicKey(id));
/** What it is good for, a sentence. */
export const relicWhat = (id: number): string => M(`relics.what.${id}`);
export const relicIcon = (id: number): IconName => rewardIcon({ k: 'relic', id });

const NAMES: Readonly<Record<RelicStat, { key: string; icon: IconName }>> = {
  gold: { key: 'city.step.mine', icon: 'st_gold' },
  income: { key: 'city.level.mine', icon: 'st_income' },
  guard: { key: 'city.step.castle', icon: 'st_guard' },
  tower: { key: 'city.level.tower', icon: 'st_tower' },
  raze: { key: 'relics.raze', icon: 'st_wreck' },
  atk: { key: 'relics.atk', icon: 'st_dmg' },
  hp: { key: 'city.level.barracks', icon: 'st_hp' },
  camp: { key: 'city.step.barracks', icon: 'st_barracks' },
};

export interface GiftRow {
  label: string;
  icon: IconName;
  value: string;
}

/** What relic `id` gives at `lv`. `camp` is the rarity of the barracks a match starts with then: the
 *  horn's own step says little without the city's barracks it comes on top of. */
export function giftRows(id: number, lv: number, camp: (lv: number) => number): GiftRow[] {
  const rows = relicStats(id, lv).map(({ stat, n }) => ({
    label: M(NAMES[stat].key),
    icon: NAMES[stat].icon,
    value: stat === 'camp' ? rarityName(camp(lv) as Rarity) : stat === 'gold' ? `+${n}` : percent(n),
  }));
  if (id !== BANNER || !lv) return rows;
  const { n, hp } = squad(lv);
  return [
    { label: M('relics.squad'), icon: 'st_train', value: `+${n}` },
    { label: M('relics.squadHp'), icon: 'st_hp', value: percent(hp) },
    ...rows,
  ];
}
