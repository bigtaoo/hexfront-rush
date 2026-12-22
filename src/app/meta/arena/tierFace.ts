// How a small tier and a big tier's ground look and are called, wherever the arena says so.

import { KING, tierOf } from '../core/tierTable';
import type { IconName } from '../ui/iconList';
import { M } from '../ui/MetaLang';
import { bigOf } from './Ladder';

/** The studs of a badge as numerals: the same in every language, as the badge itself. */
const STEP = ['', 'I', 'II', 'III'];

export function tierIcon(rank: number): IconName {
  const { big, step } = tierOf(rank);
  return big === 'king' ? 'tier_king' : (`tier_${big}_${step}` as IconName);
}

/** "Silver II"; the king's tier has no steps. */
export function tierName(rank: number): string {
  const { big, step } = tierOf(rank), name = M(`arena.${big}`);
  return rank >= KING ? name : `${name} ${STEP[step]}`;
}

/** The big tier alone: "Silver". */
export const bigName = (rank: number): string => M(`arena.${tierOf(rank).big}`);

/** What the ground is called that the big tier of `rank` plays on. */
export const groundName = (rank: number): string => M(`arena.ground${bigOf(rank)}`);

/** "+15", "−6": a real minus, as wide as the plus. */
export const signed = (n: number): string => (n < 0 ? `−${-n}` : `+${n}`);
