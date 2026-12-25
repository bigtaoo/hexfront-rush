// A figure cut out of the board's own atlas for the page's panels (D245): the codex's entries, the
// banners' emblems, the lobby's title. One inline <svg> whose viewBox is the frame's rectangle on
// its page, as the rival's portrait does (rival.ts), so the panels show the very toys the board
// shows -- no second set of pictures to drift out of style, nothing more to download. A frame on
// a late page (the troops') is drawn empty, at the size it will have, and filled once that page is in
// (fillFigures): where it is on the page is known only then (D677). A page given up leaves it empty.

import { atlas } from '../view/art';
import { FRAMES, PAGES, pageOf } from '../view/atlasPages';
import { lateBox } from '../view/lateFrames';

/** The picture a figure on page `n` is cut from: the half-size one where the game draws those. */
const pageUrl = (n: number): string => {
  const p = PAGES[n]!;
  return atlas.halfArt() && p.half ? p.half : p.url;
};

/** The frame's <svg>, sized to the frame (CSS sets its height; the width follows). `cls` goes on
 *  it ('sil' draws it as a silhouette: index.html). '' for a frame the atlas does not have. */
export function figureSvg(name: string, cls = ''): string {
  const page = pageOf(name);
  const box = FRAMES[name]?.frame ?? lateBox(name);
  if (page === undefined || !box) return '';
  const { w, h } = box;
  const cut = atlas.pageIn(page) ? cutOf(name) : null;
  const image = cut ? `<image href="${cut.href}" width="${cut.w}" height="${cut.h}"/>` : '<image/>';
  return `<svg class="fig${cls ? ` ${cls}` : ''}" viewBox="${cut?.viewBox ?? `0 0 ${w} ${h}`}" width="${w}" height="${h}" data-page="${page}" data-frame="${name}" aria-hidden="true">${image}</svg>`;
}

/** Where a frame is cut from: the picture, the page's full size it is stretched to, the rectangle on
 *  it. null while its page's table is out. */
function cutOf(name: string): { href: string; w: number; h: number; viewBox: string } | null {
  const rec = FRAMES[name];
  const size = rec && PAGES[rec.page]?.data?.meta.size;
  if (!rec || !size) return null;
  const { x, y, w, h } = rec.frame;
  return { href: pageUrl(rec.page), w: size.w, h: size.h, viewBox: `${x} ${y} ${w} ${h}` };
}

/** The figure as a nested <svg> placed at (x, y, w, h) inside another drawing (a banner's emblem):
 *  fitted into the box, its own shape kept. */
export function figureIn(name: string, x: number, y: number, w: number, h: number): string {
  const rec = FRAMES[name], cut = cutOf(name);
  if (!rec || !cut || !atlas.pageIn(rec.page)) return '';
  const f = rec.frame;
  const k = Math.min(w / f.w, h / f.h);
  const bx = x + (w - f.w * k) / 2, by = y + (h - f.h * k) / 2;
  return `<svg x="${bx.toFixed(2)}" y="${by.toFixed(2)}" width="${(f.w * k).toFixed(2)}" height="${(f.h * k).toFixed(2)}" viewBox="${cut.viewBox}">` +
    `<image href="${cut.href}" width="${cut.w}" height="${cut.h}"/></svg>`;
}

/** Fills the empty figures under `root` as their pages come in (each its own page's wait). */
export function fillFigures(root: ParentNode): void {
  for (const svg of root.querySelectorAll<SVGSVGElement>('svg.fig[data-page]')) {
    const img = svg.querySelector('image');
    if (!img || img.hasAttribute('href')) continue;
    const n = Number(svg.dataset.page);
    void atlas.whenPage(n).then(() => {
      const cut = atlas.pageIn(n) ? cutOf(svg.dataset.frame ?? '') : null;
      if (!cut || img.hasAttribute('href')) return;
      svg.setAttribute('viewBox', cut.viewBox);
      img.setAttribute('width', String(cut.w));
      img.setAttribute('height', String(cut.h));
      img.setAttribute('href', cut.href);
    });
  }
}
