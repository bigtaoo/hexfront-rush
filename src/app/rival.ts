// Who the rival is: five characters, one per AI style (sim/setup.ts style 0-4), each with a name,
// a line and a portrait (its wooden figure from the units' atlas on a red disc: no emoji, Playgama 4.3.2). The brief
// shows the rival's card (a crown on a boss); a boss stage opens with a banner and its own music.
// Names and lines come from the lang tables (rv_n<style>, rv_q<style>); the style's one-line
// description is tw_style<style>.

import { STAGES_PER_CHAPTER, type Stage } from './campaign';
import type { MatchKind } from './campaignUi';
import { T } from '../shared/i18n';
import type { BannerOpts } from '../view/overlays';
import { FRAMES, PAGES, pageOf } from '../view/atlasPages';
import { atlas } from '../view/art';

/** The portraits: each style's own wooden toy from the units' atlas (the Tripo figures the board
 *  uses), stood on a red disc. An icon here was the one flat drawing on a screen of toys. */
const FACE: readonly string[] = [
  'guard_red', // balanced
  'militia_red', // builder
  'ogre_red', // warlord
  'shield_red', // turtle
  'adept_red', // gambler
];

const CROWN = '<svg class="crown" viewBox="0 0 24 14" aria-hidden="true"><path d="M2 12L3.5 3l5 4.5L12 1l3.5 6.5 5-4.5L22 12z" fill="#ffd76a" stroke="#8f5a12" stroke-width="1.4" stroke-linejoin="round"/></svg>';

const faceOf = (style: number): string => FACE[style] ?? FACE[0]!;

/** The rival's portrait: its style's figure (cut out of its atlas page by an inner viewBox) on a red disc.
 *  With half-size art (art.ts setHalfArt) it is the half page, the one already fetched, stretched
 *  to the page's full size so the frame's rectangle still cuts it out. `figure` false, or a
 *  page whose table is still on its way: the disc alone. */
export const portrait = (style: number, figure = true): string => {
  const rec = figure ? FRAMES[faceOf(style)] : undefined;
  const page = rec && PAGES[rec.page];
  const size = page?.data?.meta.size;
  const f = rec?.frame;
  // The inner box takes the frame's own shape (fitted into 26×29 on the disc): a box of another
  // shape would show the neighbouring frames of the page beside the figure.
  const k = f ? Math.min(26 / f.w, 29 / f.h) : 0;
  const box = f ? `x="${(3 + (26 - f.w * k) / 2).toFixed(2)}" y="${(1 + (29 - f.h * k) / 2).toFixed(2)}" width="${(f.w * k).toFixed(2)}" height="${(f.h * k).toFixed(2)}"` : '';
  const fig = f && page && size
    ? `<svg ${box} viewBox="${f.x} ${f.y} ${f.w} ${f.h}"><image href="${atlas.halfArt() && page.half ? page.half : page.url}" width="${size.w}" height="${size.h}"/></svg>`
    : '';
  return `<svg class="face" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="#c8402a" stroke="#6b1d0c" stroke-width="2"/><circle cx="16" cy="16" r="12" fill="#e8674a"/>${fig}</svg>`;
};

export const rivalStyle = (st: Stage): number => st.rival.style ?? 0;
export const rivalName = (style: number): string => T(`rv_n${style}`);

/** A boss stage: the last of a chapter (on Normal, Hard or elite). */
export const isBoss = (m: MatchKind): boolean => (m.kind === 'stage' || m.kind === 'elite') && m.id % STAGES_PER_CHAPTER === STAGES_PER_CHAPTER - 1;

/** The brief's rival card: the portrait (crowned on a boss), the name, the style and the line.
 *  The name and the texts are set as text, not markup. The figure waits for its atlas page (the
 *  troops' pages come in behind the menu, art.ts): an <image> of a page still on its way would be
 *  a second download of it, beside the game's own, and of a page given up (art.ts) one more try. */
export function fillRivalCard(el: HTMLElement, style: number, boss: boolean): void {
  el.classList.toggle('boss', boss);
  const page = pageOf(faceOf(style));
  el.dataset.face = String(style);
  el.innerHTML = `<div class="pic">${portrait(style, page === undefined || atlas.pageIn(page))}${boss ? CROWN : ''}</div><div class="who"><b></b><span></span><i></i></div>`;
  if (page !== undefined && !atlas.pageReady(page)) {
    // its own page, not every late one: the small troops' page is in well before the big ones'
    void atlas.whenPage(page).then(() => {
      const face = el.querySelector('.pic > .face');
      // the card may show another rival by then, and a page given up keeps the disc alone
      if (face && el.dataset.face === String(style) && atlas.pageIn(page)) face.outerHTML = portrait(style);
    });
  }
  el.querySelector('b')!.textContent = rivalName(style);
  el.querySelector('span')!.textContent = T(`tw_style${style}`);
  el.querySelector('i')!.textContent = T('quote', { q: T(`rv_q${style}`) });
}

/** A boss stage's opening banner, over the countdown: "Boss · <name>", and its look; the
 *  arguments of Renderer.banner. */
export function bossBanner(st: Stage): [string, BannerOpts] {
  return [`${T('boss')} · ${rivalName(rivalStyle(st))}`, { size: 44, life: 3.2, color: '#ffd76a', y: 0.3, band: 'rgba(107,29,12,0.7)' }];
}
