// The skins and the pieces in words and pictures: what each is called, what it gives and where it comes
// from. What the city or the relics raise too is called what they call it: one number, one name.

import { tierName } from '../arena/tierFace';
import { percent } from '../city/buildingText';
import { SKINS_ECONOMY as E, type SkinStat } from '../core/economy/skins';
import type { IconName } from '../ui/iconList';
import { rewardIcon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import { passIn, rowOf, type SkinKind } from './skinBook';

export const skinName = (id: number): string => M(`skins.name.${id}`);
export const skinIcon = (id: number): IconName => rewardIcon({ k: 'skin', id });
/** What stands there with nothing worn. */
export const plainName = (kind: SkinKind): string => M(kind === 'castle' ? 'skins.plain' : 'skins.noFlag');
export const plainIcon = (kind: SkinKind): IconName => (kind === 'castle' ? 'bld_castle' : 'slot_empty');
export const pieceName = (id: number): string => M(`skins.piece.${id}`);
export const pieceIcon = (id: number): IconName => rewardIcon({ k: 'piece', id });
export const setName = (set: number): string => M(`skins.set.${set}`);

export const STATS: Readonly<Record<SkinStat, { key: string; icon: IconName }>> = {
  hp: { key: 'city.level.barracks', icon: 'st_hp' },
  atk: { key: 'relics.atk', icon: 'st_dmg' },
  castle: { key: 'city.level.castle', icon: 'st_castle' },
  income: { key: 'city.level.mine', icon: 'st_income' },
  tower: { key: 'city.level.tower', icon: 'st_tower' },
  guard: { key: 'city.step.castle', icon: 'st_guard' },
  raze: { key: 'relics.raze', icon: 'st_wreck' },
};

/** "Castle health +2%". */
export const gift = (stat: SkinStat, n: number): string => `${M(STATS[stat].key)} ${percent(n)}`;

const PASS = ['skins.from.passNow', 'skins.from.passNext', 'skins.from.passLater'] as const;
const UNSOLD = ['skins.from.freeNow', 'skins.from.freeNext', 'skins.from.freeLater'] as const;

/** Where the first copy of `id` comes from, in full. `unsold`: there is no way to pay here (till.ts `none`). */
export function whence(id: number, season: number, unsold = false): string {
  const { from } = rowOf(id);
  if (from.by === 'gems') return M('skins.from.gems', { n: from.gems });
  if (from.by === 'arena') return M('skins.from.arena', { tier: tierName(from.rank) });
  const words = unsold ? UNSOLD : PASS;
  return M(words[passIn(id, season)] ?? words[2]);
}

/** The same in a word or two, under a skin on the shelf. */
export function whenceShort(id: number): string {
  const { from } = rowOf(id);
  if (from.by === 'gems') return `${M('ui.good.gems')}: ${from.gems}`;
  return from.by === 'arena' ? tierName(from.rank) : M('ui.sys.pass');
}

export const pieceWhence = (): string => M('skins.from.piece', { n: E.winsPerPiece });
