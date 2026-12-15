// A figure cut out of the board's own atlas for the page's panels (D245): the codex's entries, the
// banners' emblems, the lobby's title. One inline <svg> whose viewBox is the frame's rectangle on
// its page, as the rival's portrait does (rival.ts), so the panels show the very toys the board
// shows -- no second set of pictures to drift out of style, nothing more to download. A frame on
// a late page (the troops') is drawn empty and filled once that page is in (fillFigures); a page
// given up leaves it empty.

import { atlas } from '../view/art';
import { FRAMES, PAGES } from '../view/atlasPages';

/** The picture a figure on page `n` is cut from: the half-size one where the game draws those. */
const pageUrl = (n: number): string => {
  const p = PAGES[n]!;
  return atlas.halfArt() && p.half ? p.half : p.url;
};

/** The frame's <svg>, sized to the frame (CSS sets its height; the width follows). `cls` goes on
 *  it ('sil' draws it as a silhouette: index.html). '' for a frame the atlas does not have. */
export function figureSvg(name: string, cls = ''): string {
  const rec = FRAMES[name];
  if (!rec) return '';
  const { x, y, w, h } = rec.frame;
  const size = PAGES[rec.page]!.data.meta.size;
  const href = atlas.pageIn(rec.page) ? ` href="${pageUrl(rec.page)}"` : '';
  return `<svg class="fig${cls ? ` ${cls}` : ''}" viewBox="${x} ${y} ${w} ${h}" width="${w}" height="${h}" data-page="${rec.page}" aria-hidden="true">` +
    `<image${href} width="${size.w}" height="${size.h}"/></svg>`;
}

/** The figure as a nested <svg> placed at (x, y, w, h) inside another drawing (a banner's emblem):
 *  fitted into the box, its own shape kept. */
export function figureIn(name: string, x: number, y: number, w: number, h: number): string {
  const rec = FRAMES[name];
  if (!rec || !atlas.pageIn(rec.page)) return '';
  const f = rec.frame, size = PAGES[rec.page]!.data.meta.size;
  const k = Math.min(w / f.w, h / f.h);
  const bx = x + (w - f.w * k) / 2, by = y + (h - f.h * k) / 2;
  return `<svg x="${bx.toFixed(2)}" y="${by.toFixed(2)}" width="${(f.w * k).toFixed(2)}" height="${(f.h * k).toFixed(2)}" viewBox="${f.x} ${f.y} ${f.w} ${f.h}">` +
    `<image href="${pageUrl(rec.page)}" width="${size.w}" height="${size.h}"/></svg>`;
}

/** Fills the empty figures under `root` as their pages come in (each its own page's wait). */
export function fillFigures(root: ParentNode): void {
  for (const svg of root.querySelectorAll<SVGSVGElement>('svg.fig[data-page]')) {
    const img = svg.querySelector('image');
    if (!img || img.hasAttribute('href')) continue;
    const n = Number(svg.dataset.page);
    void atlas.whenPage(n).then(() => {
      if (atlas.pageIn(n) && !img.hasAttribute('href')) img.setAttribute('href', pageUrl(n));
    });
  }
}
