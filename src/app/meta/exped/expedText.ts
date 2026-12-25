// The expedition's names and amounts in words. Keys put together here are held to the thirteen
// languages by panels.test.ts, for the check of written-out keys cannot see them.

import { EXPED_ECONOMY as E } from '../core/economy/exped';
import { T } from '../../../shared/i18n';
import type { IconName } from '../ui/iconList';
import { M } from '../ui/MetaLang';
import type { Buff } from './buffs';

export const buffIcon = (b: Buff): IconName => `buff_${b}`;
export const buffName = (b: Buff): string => M(`exped.buff.${b}`);
/** What a buff does, with its strength. */
export const buffWhat = (b: Buff): string => M(`exped.what.${b}`, { n: E.buffs[b] });
/** The strength of a buff taken `times` times, as a sum: "+30", "+20%". */
export const buffValue = (b: Buff, times: number): string => (b === 'gold' ? `+${E.buffs.gold * times}` : M('exped.plus', { n: E.buffs[b] * times }));
/** The five rivals are the campaign's five characters (rival.ts), one per way to play (ai.ts AI_STYLES
 *  index): the name, a line on how it plays, and the thing it builds most of. */
export const foeName = (style: number): string => T(`rv_n${style}`);
export const foeWay = (style: number): string => T(`tw_style${style}`);
const FOE_ICON: readonly IconName[] = ['bld_castle', 'bld_mine', 'bld_barracks', 'bld_tower', 'card_back'];
export const foeIcon = (style: number): IconName => FOE_ICON[style] ?? FOE_ICON[0]!;
