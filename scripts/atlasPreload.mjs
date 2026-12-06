// The first atlas page and the font, asked for by the page itself (D179). The game fetches its first
// atlas page (art.ts) only once the main chunk has come in and run, and the font only once the
// loading screen is laid out: on a phone line the page sat idle for a round trip and the main
// chunk's parse before the picture the menu waits for even started. The web build's page now asks
// for both in <head>, next to the main chunk.
//
// Which picture: a page loads either its full picture or its half-size one (view/quality.ts
// halfAtlas, decided at boot from what the browser says of itself and the saved graphics setting);
// asking for the other one would cost a phone short of memory both. So the choice is made in <head>
// by a few lines of plain script, halfAtlas's rule written out again (atlasPreload.test.ts holds the
// two to the same answers). The font: only for a language that draws in it (i18n.ts SYSTEM_FONT).
//
// Not in the Playgama build: nothing there may be fetched before Bridge is up (vite.playgama.config.js),
// and main.playgama.ts, which sets the rest going once it is, asks only for chunks.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** The save's key and its graphics index for the battery saver (app/save.ts, view/quality.ts). */
export const SAVE_KEY = 'hexfront_save';
export const SAVER = 2;
/** view/quality.ts HALF_ATLAS_GB, MAX_RESOLUTION, IOS_SMALL_LONG (the web build's host is 'web'). */
export const HALF_GB = 4;
export const MAX_RES = 3;
export const SMALL_LONG = 812;
/** i18n.ts SYSTEM_FONT: the languages the font cannot write. */
export const NO_FONT = ['zh', 'ja', 'ko', 'ru', 'tr', 'pl'];
export const FONT = 'fonts/LilitaOne-Regular.ttf';

/** halfAtlas's rule as a plain script expression over n (navigator), s (the save), w (window). */
export const HALF_RULE =
  `(function(m,a){return s.quality===${SAVER}||(m>0&&m<=${HALF_GB})||(a&&!m&&(Math.min(w.devicePixelRatio||1,${MAX_RES})<${MAX_RES}||Math.max(w.screen.width,w.screen.height)<${SMALL_LONG}))})` +
  `(n.deviceMemory||0,/iPhone|iPad|iPod/.test(n.userAgent)||(/Macintosh/.test(n.userAgent)&&(n.maxTouchPoints||0)>1))`;

/** Whether the language in use draws in the font, picked as boot.ts picks it (settings.ts langFor):
 *  ?lang=, else the saved one, else the browser's first, by its first two letters. */
export const FONT_RULE =
  `!/^(${NO_FONT.join('|')})$/.test((new URLSearchParams(w.location&&w.location.search||'').get('lang')||s.lang||(n.languages||[])[0]||n.language||'en').slice(0,2).toLowerCase())`;

/** The script for <head>: a preload link for `full` or `half` (each the first pages' urls), and one
 *  for the font. Anything it cannot read (no storage, a broken save) counts as nothing saved. */
export function headScript(full, half) {
  return (
    `(function(){var d=document,n=navigator,w=window,s={};` +
    `try{s=JSON.parse(localStorage.getItem('${SAVE_KEY}')||'{}')||{}}catch(e){}` +
    `function l(h,a,t){var e=d.createElement('link');e.rel='preload';e.as=a;e.href=h;e.crossOrigin='';if(t)e.type=t;d.head.appendChild(e)}` +
    `try{var h=${HALF_RULE};${JSON.stringify(full)}.forEach(function(u,i){l(h?${JSON.stringify(half)}[i]:u,'fetch')});` +
    `if(${FONT_RULE})l('${FONT}','font','font/ttf')}catch(e){}})();`
  );
}

/** The atlas pages the menu waits for (meta.first not false), by number, from the packed json. */
export function firstPages(dir) {
  return readdirSync(dir)
    .map((f) => /^atlas-(\d+)\.json$/.exec(f))
    .filter((m) => m && JSON.parse(readFileSync(join(dir, m[0]), 'utf8')).meta?.first !== false)
    .map((m) => Number(m[1]))
    .sort((a, b) => a - b);
}

/** The emitted file of the asset that came from `name` (e.g. atlas-0.webp). */
export function assetFile(bundle, name) {
  for (const a of Object.values(bundle)) {
    if (a.type !== 'asset') continue;
    const names = [...(a.names ?? []), ...(a.name ? [a.name] : []), ...(a.originalFileNames ?? []).map((f) => f.split('/').pop())];
    if (names.includes(name)) return a.fileName;
  }
  return null;
}

/** The plugin (vite.config.js): the script above, before the page's own, with the built urls. */
export function preloadAtlas(assetsDir = 'src/assets') {
  let base = '/';
  return {
    name: 'preload-atlas',
    apply: 'build',
    configResolved(config) {
      base = config.base;
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (!ctx.bundle) return html;
        const full = [], half = [];
        for (const n of firstPages(assetsDir)) {
          const f = assetFile(ctx.bundle, `atlas-${n}.webp`);
          const h = assetFile(ctx.bundle, `atlas-${n}-half.webp`);
          if (!f || !h) throw new Error(`preload-atlas: atlas-${n} was not emitted`);
          full.push(base + f);
          half.push(base + h);
        }
        return html.replace('</title>', `</title>\n<script>${headScript(full, half)}</script>`);
      },
    },
  };
}
