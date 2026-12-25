// The gear in words and pictures: what a piece is called, what it gives as rows of a name and an amount.
// What the city or the relics raise too is called what they call it.

import { UNIT_KEYS } from '../../../sim/rules';
import { T } from '../../../shared/i18n';
import { percent } from '../city/buildingText';
import type { GearItem } from '../core/metaState';
import { gearGrade, gearSlot } from '../core/reward';
import type { IconName } from '../ui/iconList';
import { rewardIcon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import { rarityName, type Rarity } from '../ui/words';
import type { AffixStat } from './affixes';
import { mainStat, type Gain } from './pieces';

export const slotName = (slot: number): string => M(`gear.slot.${slot}`);
export const slotIcon = (slot: number): IconName => rewardIcon({ k: 'gear', id: slot });
/** A piece in full, for a screen reader and the questions before it is gone: "Boots, epic". */
export const pieceName = (it: Pick<GearItem, 'id'>): string => `${slotName(gearSlot(it.id))}, ${rarityName(gearGrade(it.id))}`;
export const unitName = (u: number): string => T(`u_${UNIT_KEYS[u]}`);

const STATS: Readonly<Record<AffixStat, { all: string; icon: IconName }>> = {
  hp: { all: 'city.level.barracks', icon: 'st_hp' },
  atk: { all: 'relics.atk', icon: 'st_dmg' },
  tower: { all: 'city.level.tower', icon: 'st_tower' },
  raze: { all: 'relics.raze', icon: 'st_wreck' },
  castle: { all: 'city.level.castle', icon: 'st_castle' },
  guard: { all: 'city.step.castle', icon: 'st_guard' },
};

/** What a slot's own stat is called. */
export const mainName = (slot: number): string => M(STATS[mainStat(slot)].all);

export interface GainRow {
  label: string;
  icon: IconName;
  value: string;
}

export function gainRow(g: Gain): GainRow {
  const { all, icon } = STATS[g.stat];
  const label = g.unit === undefined ? M(all) : M(g.stat === 'hp' ? 'gear.unitHp' : 'gear.unitAtk', { name: unitName(g.unit) });
  return { label, icon, value: percent(g.pct) };
}

export const gradeOf = (it: Pick<GearItem, 'id'>): Rarity => gearGrade(it.id);
