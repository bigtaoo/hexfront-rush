// Names the pass's panels write that are put together from more than one word: a season by its month,
// a tier by its metal and step, the pass held.

import { i18n } from '../../i18n';
import { tierOf } from '../core/tierTable';
import type { IconName } from '../ui/iconList';
import { M } from '../ui/MetaLang';

const STEP = ['', 'I', 'II', 'III'] as const;

/** "December 2026": seasons are the calendar's months, counted from 1970 (core/metaClock.ts). */
export const seasonName = (season: number): string =>
  new Intl.DateTimeFormat(i18n.lang, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(Date.UTC(1970, season, 1));

/** "Silver III"; king has no steps. */
export function tierName(rank: number): string {
  const t = tierOf(rank);
  return `${M(`pass.tier.${t.big}`)} ${STEP[t.step]}`.trim();
}

export function tierIcon(rank: number): IconName {
  const t = tierOf(rank);
  return (t.step ? `tier_${t.big}_${t.step}` : `tier_${t.big}`) as IconName;
}

/** What the pass held is called, by `pass.tier` of the save. */
export const passName = (tier: number): string => M((['pass.free', 'pass.gold', 'pass.king'] as const)[tier] ?? 'pass.free');
