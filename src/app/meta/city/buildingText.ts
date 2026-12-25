// The buildings in words and pictures: what each is called, what it raises with every level and what it
// brings at its milestones, with the amounts written as they are to read. Both pages say it with these,
// as a name and an amount side by side: a sentence round them would need a grammar per language.

import { T } from '../../../shared/i18n';
import type { Building } from '../core/metaState';
import type { IconName } from '../ui/iconList';
import { M } from '../ui/MetaLang';
import { added } from '../ui/percent';
import { rarityName, type Rarity } from '../ui/words';
import { gainOf, NONE } from './gains';

interface Words {
  /** The building's name, the match's own. */
  name: () => string;
  /** What every level raises. */
  level: () => string;
  levelIcon: IconName;
  /** What the milestones bring. */
  step: () => string;
  stepIcon: IconName;
  /** How much of it, for a value of the table that is not NONE. */
  amount: (value: number) => string;
}

/** The atlas frame of `b` at level `lv`. The barracks is the one the player really starts with: its
 *  rarity is drawn, so a milestone changes the picture too. */
export const frameOf = (b: Building, lv: number): string => (b === 'castle' ? 'base_blue' : b === 'barracks' ? `barracks${Math.max(0, gainOf(b, lv).step) + 1}_blue` : `${b}_blue`);

export const WORDS: Readonly<Record<Building, Words>> = {
  castle: { name: () => T('cx_base'), level: () => M('city.level.castle'), levelIcon: 'st_castle', step: () => M('city.step.castle'), stepIcon: 'st_guard', amount: added },
  mine: { name: () => T('mine'), level: () => M('city.level.mine'), levelIcon: 'st_income', step: () => M('city.step.mine'), stepIcon: 'st_gold', amount: (n) => `+${n}` },
  tower: { name: () => T('tower'), level: () => M('city.level.tower'), levelIcon: 'st_dmg', step: () => M('city.step.tower'), stepIcon: 'st_tower', amount: (n) => `×${n}` },
  barracks: { name: () => T('barracks'), level: () => M('city.level.barracks'), levelIcon: 'st_hp', step: () => M('city.step.barracks'), stepIcon: 'st_barracks', amount: (r) => rarityName(r as Rarity) },
};

/** What a milestone's value reads as; a dash while there is none. */
export const stepText = (b: Building, value: number): string => (value === NONE[b] ? '–' : WORDS[b].amount(value));
