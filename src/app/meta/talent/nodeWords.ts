// What a talent node is called and what it brings, in the player's language. A node has no name of its
// own: it is called what it raises and whose, which is all there is to know about it.

import { UNIT_KEYS } from '../../../sim/rules';
import { T } from '../../../shared/i18n';
import type { TalentDoes } from '../core/economy/talent';
import type { IconName } from '../ui/iconList';
import { M } from '../ui/MetaLang';
import { listed, rewardName } from '../ui/words';
import { LINES, type TalentSpot } from './talentTree';

const ICONS: Record<TalentDoes, IconName> = {
  atk: 'st_dmg', hp: 'st_hp', raze: 'st_wreck', castle: 'st_castle', guard: 'st_guard', tower: 'st_tower',
  income: 'st_income', gold: 'st_gold', crowns: 'rw_crowns', idle: 'in_idle', hours: 'st_store',
};
const LINE_ICONS: readonly IconName[] = ['tl_attack', 'tl_defense', 'tl_economy'];

export const lineName = (line: number): string => M(`talent.${LINES[line]!}`);
export const lineIcon = (line: number): IconName => LINE_ICONS[line]!;

/** What the node raises: "Damage". */
export const nodeName = ({ does }: TalentSpot): string => (does === 'atk' ? T('cs_dmg') : does === 'hp' ? T('cs_hp') : M(`talent.${does}`));

/** Whose: "Militia, Shieldbearer"; empty where it is nobody's in particular. */
export function nodeWhose({ does, of }: TalentSpot): string {
  if (of) return listed(of.map((key) => rewardName({ k: 'card', id: UNIT_KEYS.indexOf(key) })));
  return does === 'atk' || does === 'hp' ? M('talent.all') : '';
}

/** What `lv` points of it bring: "+15%", "+20", "+3 h". */
export function nodeValue({ does, each }: TalentSpot, lv: number): string {
  const n = lv * each;
  return does === 'gold' ? `+${n}` : M(does === 'hours' ? 'talent.h' : 'talent.pct', { n });
}

/** The sign of what it raises. */
export const nodeIcon = ({ does }: TalentSpot): IconName => ICONS[does];

/** The pictures on its tile: the troops it is for, two at most, else the sign. */
export const nodeFaces = (spot: TalentSpot): IconName[] =>
  (spot.of ? spot.of.slice(0, 2).map((key) => `rw_card_${UNIT_KEYS.indexOf(key)}` as IconName) : [nodeIcon(spot)]);
