// Goes through the showcase (?kit=1) in every language and at both small sizes, and says which words
// are cut, broken or lie on something else, what leaves the screen, and which buttons are too small
// for a thumb. Pictures on request. Needs the dev server:
//
//   npm run dev -- --port 5212 --strictPort
//   node src/app/meta/ui/showcase/measure.mjs [--port 5212] [--langs de,zh] [--sizes 360x640,640x360]
//        [--views tasks,pass] [--shots <folder>] [--jobs 4] [--debug-port 9410]
//
// Leaves with 1 when it found something.

import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Cdp } from '../../../../../scripts/cdp.mjs';

const arg = (name, or) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? or : process.argv[i + 1];
};
const list = (name, or) => arg(name, or).split(',').filter(Boolean);

const PORT = arg('port', '5212');
const LANGS = list('langs', 'en,zh,ru,es,pt,de,fr,tr,ja,ko,it,pl,id');
const SIZES = list('sizes', '360x640,640x360');
const VIEWS = list('views', '');
const SHOTS = arg('shots', '');
const JOBS = Number(arg('jobs', '4'));
const DEBUG = Number(arg('debug-port', '9410'));

/** Runs in the page: what is wrong with the view on top, one line each. */
function look() {
  const out = new Set();
  const W = innerWidth, H = innerHeight;
  const root = document.getElementById('meta');
  const layers = [...root.querySelectorAll('.m-layer:not(.hidden):not(.leaving)')];
  const top = layers.at(-1);
  const over = top?.classList.contains('dialog') || !top ? [] : [top];
  const at = top ? (over.length ? over : [top]) : [root];
  const name = (e) => {
    const cls = [...e.classList].slice(0, 2).join('.');
    const up = e.closest('.m-row, .m-cell, .m-banner, .m-rail, .m-bar, .m-top, .m-foot, .m-head, .m-hero');
    return `${up && up !== e ? `${up.classList[0]} ` : ''}${cls || e.tagName.toLowerCase()} "${(e.textContent ?? '').trim().slice(0, 28)}"`;
  };
  const seen = (e) => {
    const s = getComputedStyle(e);
    return s.visibility !== 'hidden' && s.opacity !== '0' && e.getClientRects().length > 0;
  };
  const texts = [];
  for (const part of at) {
    for (const e of part.querySelectorAll('*')) {
      if (!seen(e) || e.closest('.k-icons')) continue; // the artist's checklist: names of files
      const r = e.getBoundingClientRect();
      const scroller = e.closest('.scroll');
      // a bar's fill and a figure's sheet go past the box that clips them
      const within = e.parentElement?.closest('.m-track, .m-ico, svg');
      if (within && within !== e && !e.matches('button')) continue;
      if (r.width && (r.left < -1 || r.right > W + 1) && !e.closest('.m-tabs')) out.add(`off the side: ${name(e)}`);
      if (r.height && !scroller && (r.top < -1 || r.bottom > H + 1)) out.add(`off the screen: ${name(e)}`);
      if ((e.matches('button, [role=button], [role=tab]')) && !e.disabled && (r.width < 40 || r.height < 40)) {
        // the area that takes a tap can be larger than what is drawn (::after)
        const a = getComputedStyle(e, '::after');
        const grow = a.content !== 'none' && a.position === 'absolute' ? -2 * parseFloat(a.top || '0') : 0;
        if (r.height + grow < 40 || r.width + grow < 40) out.add(`small to touch ${Math.round(r.width)}x${Math.round(r.height)}: ${name(e)}`);
      }
      if (e.classList.contains('m-cut')) out.add(`ends in dots: ${name(e)}`);
      const own = [...e.childNodes].filter((n) => n.nodeType === 3 && n.data.trim());
      for (const n of own) {
        const g = document.createRange();
        g.selectNodeContents(n);
        const t = g.getBoundingClientRect();
        if (!t.width) continue;
        texts.push({ e, r: t });
        // inside every ancestor that clips
        for (let p = e; p && p !== document.body; p = p.parentElement) {
          const s = getComputedStyle(p), b = p.getBoundingClientRect();
          const button = p.matches('button');
          const give = e.matches('.m-cellName') ? 4.5 : 1.5; // a cell's name may stand in the gap beside it (parts.css)
          if ((s.overflowX !== 'visible' || button) && (t.left < b.left - give || t.right > b.right + give)) { out.add(`cut at the side: ${name(e)} by ${name(p).split(' "')[0]}`); break; }
          if (!p.classList.contains('scroll') && (s.overflowY === 'hidden' || button) && (t.top < b.top - 3 || t.bottom > b.bottom + 3)) { out.add(`cut in height: ${name(e)} by ${name(p).split(' "')[0]}`); break; }
          if (p.classList.contains('scroll')) break;
        }
        // a word in two pieces (CJK breaks anywhere)
        if (!/[぀-ヿ㐀-鿿가-힯]/.test(n.data)) {
          for (const m of n.data.matchAll(/[^\s-]+/g)) {
            g.setStart(n, m.index);
            g.setEnd(n, m.index + m[0].length);
            const lines = new Set([...g.getClientRects()].map((q) => Math.round(q.top)));
            if (lines.size > 1) out.add(`broken word "${m[0]}": ${name(e)}`);
          }
        }
      }
    }
  }
  // words on words: badges sit on pictures, never on writing
  for (let i = 0; i < texts.length; i++) {
    for (let j = i + 1; j < texts.length; j++) {
      const a = texts[i], b = texts[j];
      if (a.e === b.e || a.e.contains(b.e) || b.e.contains(a.e)) continue;
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (w > 2 && h > 4 && a.e.closest('.scroll') === b.e.closest('.scroll')) out.add(`on each other: ${name(a.e)} and ${name(b.e)}`);
    }
  }
  return [...out];
}

/** For a picture of the screen, the pictures on it have to be in. */
const PICTURES = `await Promise.race([new Promise((r) => setTimeout(r, 3000)), (async () => {
  while (document.querySelector('#meta svg.fig image:not([href])')) await new Promise((r) => setTimeout(r, 50));
  await Promise.allSettled([...new Set([...document.querySelectorAll('#meta svg.fig image')].map((i) => i.getAttribute('href')))].map((src) => Object.assign(new Image(), { src }).decode()));
  await Promise.allSettled([...document.querySelectorAll('#meta img')].map((i) => i.decode()));
  await new Promise((r) => setTimeout(r, 120));
})()]);`;

/** Turns the cards that lie face down, as far as the player may; true when there were any. */
const TURN = `(async () => {
  const down = [...document.querySelectorAll('#meta .m-layer:not(.leaving) .m-deal.open .m-flip:not(.up)')];
  for (const e of down) e.click();
  if (down.length) await new Promise((r) => setTimeout(r, 600));
  return down.length > 0;
})()`;

const jobs = SIZES.flatMap((size) => LANGS.map((lang) => ({ size, lang })));
const found = [];
let measured = 0;

async function worker(n) {
  const c = await new Cdp(DEBUG + n, join(tmpdir(), `kit-measure-${DEBUG + n}`)).open();
  try {
    await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { size, lang } = job;
      const [w, h] = size.split('x').map(Number);
      await c.viewport(w, h, SHOTS ? 2 : 1, true);
      await c.goto(`http://localhost:${PORT}/?kit=1&lang=${lang}`);
      await c.until('window.__kit && document.fonts.ready.then(() => true)');
      const views = (await c.eval('window.__kit.views')).filter((v) => !VIEWS.length || VIEWS.includes(v));
      for (const view of views) {
        await c.eval(`window.__kit.show(${JSON.stringify(view)})`);
        // both frames of a fit, the animations, and the layers that were leaving
        const settle = () => c.eval(`(async () => { const f = () => new Promise(requestAnimationFrame); await new Promise((r) => setTimeout(r, 170)); await f(); await f();
          await Promise.race([Promise.allSettled(document.getAnimations().filter((a) => a.effect.getTiming().iterations !== Infinity).map((a) => a.finished)), new Promise((r) => setTimeout(r, 800))]); await f(); ${SHOTS ? PICTURES : ''} })()`);
        const measure = async (as) => {
          await settle();
          for (const line of await c.eval(`(${look})()`)) found.push({ size, lang, view: as, line });
          measured++;
          if (!SHOTS) return;
          mkdirSync(SHOTS, { recursive: true });
          writeFileSync(join(SHOTS, `${size}-${lang}-${as}.png`), await c.shot());
        };
        await measure(view);
        // a card's words are on its other side
        if (await c.eval(TURN)) await measure(`${view}.up`);
      }
    }
  } finally {
    await c.close();
  }
}

await Promise.all(Array.from({ length: Math.min(JOBS, jobs.length) }, (_, n) => worker(n)));

// the same finding in several languages is one line
const by = new Map();
for (const { size, lang, view, line } of found) {
  const key = `${size} ${view}: ${line}`;
  by.set(key, [...(by.get(key) ?? []), lang]);
}
for (const [key, langs] of [...by].sort()) console.log(`${key}  [${langs.join(' ')}]`);
console.log(`${measured} views measured (${SIZES.length} sizes, ${LANGS.length} languages): ${found.length} findings`);
process.exitCode = found.length ? 1 : 0;
