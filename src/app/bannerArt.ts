// A banner's picture (D243): a wooden-toy pennant in its cloth and trim colours with its emblem cut
// from the atlas's first page (atlasFigure.ts figureIn). No new art: a path, two colours, a frame.
// The codex's mastery can paint it in other colours (D302, masteryRewards.ts PAINTS).

import { figureIn } from './atlasFigure';
import { PAINTS } from './masteryRewards';
import { BANNERS } from './unlocks';

/** Banner `i` as an <svg> (40×52 units; CSS sizes it). `cls` goes on it ('sil': locked); `paint`
 *  is a PAINTS index (0: the banner's own colours). */
export function bannerSvg(i: number, cls = '', paint = 0): string {
  const own = BANNERS[i] ?? BANNERS[0]!;
  const b = { ...own, ...(PAINTS[paint] ?? {}) };
  return `<svg class="banner${cls ? ` ${cls}` : ''}" viewBox="0 0 40 52" aria-hidden="true">` +
    // the rod it hangs from, a carved peg at each end
    '<rect x="1" y="1" width="38" height="5" rx="2.5" fill="#8a5a2b" stroke="#5a3518" stroke-width="1.2"/>' +
    `<path d="M5 6h30v34l-15 10-15-10z" fill="${b.cloth}" stroke="#5a3518" stroke-width="1.6" stroke-linejoin="round"/>` +
    `<path d="M8.5 8.5h23v30l-11.5 7.6-11.5-7.6z" fill="none" stroke="${b.trim}" stroke-width="1.8" stroke-linejoin="round"/>` +
    // a lighter band down the left: the cloth's painted shine
    '<path d="M10 9.5h4v28.6l-4-2.6z" fill="#fff" opacity=".16"/>' +
    figureIn(b.emblem, 10.5, 12, 19, 22) +
    '</svg>';
}
