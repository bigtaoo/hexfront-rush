// Names the pass's panels write that are no plain word of its table: a season by its month, the pass
// held. The arena's tiers go by the arena's names (arena/tierFace.ts).

import { i18n } from '../../../shared/i18n';
import { M } from '../ui/MetaLang';

/** "December 2026": seasons are the calendar's months, counted from 1970 (core/metaClock.ts). */
export const seasonName = (season: number): string =>
  new Intl.DateTimeFormat(i18n.lang, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(Date.UTC(1970, season, 1));

/** What the pass held is called, by `pass.tier` of the save. */
export const passName = (tier: number): string => M((['pass.free', 'pass.gold', 'pass.king'] as const)[tier] ?? 'pass.free');
