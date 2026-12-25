// Percents as the meta screens write them. There are two ways, and in Russian and Spanish they do not
// read alike: what a thing adds goes by our own words, "+12%", and any other percent by the browser's
// rules for the language, which put a space there ("12 %").

import { i18n } from '../../../shared/i18n';
import { M } from './MetaLang';
import { decimal } from './words';

/** So many percent more, as something the player owns adds it: "+12%", "+12,4 %". A fraction keeps its
 *  point, as the counts do (words.ts, short). */
export const added = (n: number): string => M('ui.pct', { n: decimal(n) });

/** `n` percent, 12 or 18.33, as the player's language writes it: 12%, 12 %, %12. `digits`: at most so many
 *  after the point; `plus`: with its plus. */
export const percent = (n: number, { digits = 1, plus = false }: { digits?: number; plus?: boolean } = {}): string =>
  new Intl.NumberFormat(i18n.lang, { style: 'percent', maximumFractionDigits: digits, signDisplay: plus ? 'always' : 'auto' }).format(n / 100);
