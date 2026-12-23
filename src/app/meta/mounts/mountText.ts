// The mounts in words and pictures: names, grades and what they give. What the city or a relic raises
// too goes by the name it has there, so that one number has one name everywhere.

import { percent } from '../city/buildingText';
import { MOUNTS_ECONOMY as E } from '../core/economy/mounts';
import { el } from '../ui/el';
import type { IconName } from '../ui/iconList';
import { icon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import type { Rarity } from '../ui/words';
import { STATS, type Stat, type Tenths } from './bonus';
import type { Mount } from './Stable';

export const mountName = (id: number): string => M(`mounts.name.${id}`);
export const mountIcon = (id: number): IconName => `mount_${id}` as IconName;
/** "Boar, grade 3". */
export const mountTitle = ({ id, grade }: Mount): string => M('mounts.of', { name: mountName(id), n: grade });
/** The frame's colour: a new one every two grades, from the fourth on. */
export const gradeRarity = (grade: number): Rarity => Math.max(0, Math.floor(grade / 2) - 1) as Rarity;

const EGG_ICONS: readonly IconName[] = ['egg_common', 'egg_rare', 'egg_epic'];
export const eggIcon = (egg: number): IconName => EGG_ICONS[egg] ?? 'egg_common';
export const eggName = (egg: number): string => M(`mounts.egg.${egg}`);

const NAMES: Readonly<Record<Stat, { key: string; icon: IconName }>> = {
  hp: { key: 'city.level.barracks', icon: 'st_hp' },
  atk: { key: 'relics.atk', icon: 'st_dmg' },
  income: { key: 'city.level.mine', icon: 'st_income' },
  tower: { key: 'city.level.tower', icon: 'st_tower' },
  castle: { key: 'city.level.castle', icon: 'st_castle' },
  guard: { key: 'city.step.castle', icon: 'st_guard' },
  raze: { key: 'relics.raze', icon: 'st_wreck' },
};

/** What is given, a piece each: picture and amount, with its name beside it where there is room. */
export function gifts(b: Tenths, named: boolean): HTMLElement[] {
  return STATS.filter((s) => b[s] > 0).map((s) => {
    const { key, icon: pic } = NAMES[s], piece = el('span', 'm-mounts-gift', icon(pic), el('b', '', percent(b[s] / 10)), named && el('span', '', M(key)));
    if (!named) {
      piece.setAttribute('role', 'img');
      piece.setAttribute('aria-label', `${M(key)} ${percent(b[s] / 10)}`);
      piece.title = M(key);
    }
    return piece;
  });
}

/** What a post is called: the main one, or a helper and its part. */
export const postName = (post: number): string => (post ? M('mounts.helper', { n: E.helper }) : M('mounts.main'));
