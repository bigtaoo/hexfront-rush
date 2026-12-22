// Goes through the elite stages in a real page: three kinds of save, matches the blue side plays
// itself, what each result pays and where its buttons lead; or every screen of theirs in all
// thirteen languages at both small sizes. Needs the dev server (npm run dev -- --port 5255):
//
//   node scripts/lab/elite/eliteWalk.mjs play [--shots <folder>]
//   node scripts/lab/elite/eliteWalk.mjs measure [--langs de,zh] [--sizes 360x640] [--shots <folder>]
//   both: [--port 5255] [--jobs 3] [--debug-port 9510]
//
// Leaves with 1 when something is not as it should be.

import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Cdp, sleep } from '../../cdp.mjs';

const arg = (name, or) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? or : process.argv[i + 1];
};
const list = (name, or) => arg(name, or).split(',').filter(Boolean);
const URL_ = `http://localhost:${arg('port', '5255')}/`;
const LANGS = list('langs', 'en,zh,ru,es,pt,de,fr,tr,ja,ko,it,pl,id');
const SIZES = list('sizes', '360x640,640x360');
const SHOTS = arg('shots', '');
const JOBS = Number(arg('jobs', '3'));
const DEBUG = Number(arg('debug-port', '9510'));

/** A save after `normal` stages with three stars and `hard` won on Hard, the elite ones `elite`. */
const save = (normal, hard, elite = [], unit = 1, build = 1) => ({
  tutorialDone: true,
  metaV: 99, // of now: nothing to bring over from an older save
  played: 60,
  stages: Array.from({ length: 42 }, (_, i) => (i < normal ? 3 : 0)),
  hard: Array.from({ length: 42 }, (_, i) => (i < hard ? 1 : 0)),
  meta: {
    xp: 20000,
    welcomed: true,
    unitLv: Array(10).fill(unit),
    build: Array(4).fill(build),
    elite: { goals: elite, best: elite.map((g) => (g ? 200 : 0)) },
    paid: { normal: Array(normal).fill(3), hard: Array(hard).fill(1), elite },
  },
});

class Page {
  constructor(c) { this.c = c; }

  /** The game with this save (null: a first visit), at its main menu. */
  async open(state, { lang = 'zh', meta = 4, more = '' } = {}) {
    await this.c.goto(`${URL_}robots.txt`);
    await this.c.eval(`localStorage.clear(); ${state ? `localStorage.setItem('hexfront_save', ${JSON.stringify(JSON.stringify(state))})` : ''}`);
    await this.c.goto(`${URL_}?meta=${meta}&lang=${lang}${more}`);
    await this.c.until(`!document.querySelector('#loading')?.checkVisibility() && document.querySelector('${meta ? 'nav button' : '#playBtn'}')?.checkVisibility() && document.fonts.ready.then(() => true)`, 120000);
    await sleep(1500);
  }
  up(id) { return this.c.eval(`!!document.getElementById('${id}')?.checkVisibility()`); }
  async click(id) {
    await this.c.eval(`document.getElementById('${id}').click()`);
    await this.settle();
  }
  settle() {
    return this.c.eval(`(async () => { const w = (ms) => new Promise((r) => setTimeout(r, ms)); await w(200);
      await Promise.race([Promise.allSettled(document.getAnimations().filter((a) => a.effect.getTiming().iterations !== Infinity).map((a) => a.finished)), w(2500)]); await w(80); })()`);
  }
  /** The elite map by the adventure page's card. */
  async map() {
    await this.c.eval(`(async () => { [...document.querySelectorAll('nav button')].at(-1).click(); await new Promise((r) => setTimeout(r, 900)); })()`);
    const card = await this.c.eval(`(() => { const b = [...document.querySelectorAll('#meta .m-banner')][1]; const t = b?.textContent; if (b?.querySelector('.m-ico, img')) b.click(); return t ?? ''; })()`);
    await this.settle();
    return card;
  }
  async stage(i) {
    await this.c.eval(`document.querySelectorAll('#campaign .stage')[${i}].click()`);
    await this.settle();
  }
  /** Until the match on now is over; then what it changed. */
  async result() {
    await this.c.until(`!!document.getElementById('result')?.checkVisibility()`, 90000, 300);
    await sleep(2500);
    return this.c.eval(`(() => { const m = JSON.parse(localStorage.getItem('hexfront_save')).meta;
      const seen = (id) => !!document.getElementById(id)?.checkVisibility();
      return { title: document.getElementById('resultTitle').textContent, foe: document.getElementById('chipFoe').textContent, tip: seen('resTip') ? document.getElementById('resTip').textContent : '',
        buttons: ['nextBtn', 'againBtn', 'menuBtn'].filter(seen), goals: m.elite.goals, paid: m.paid.elite, day: m.seen?.['elite.day'], breakcards: m.breakcards, shards: m.shards, crowns: m.crowns, gems: m.gems, plans: m.plans }; })()`);
  }
  /** Play again: until the new match is on, the old results are not to be read for its own. */
  async again() {
    await this.click('againBtn');
    await this.c.until(`!document.getElementById('result').checkVisibility()`, 30000);
  }
  text(sel) { return this.c.eval(`document.querySelector(${JSON.stringify(sel)})?.innerText.replace(/\\s+/g, ' ').trim() ?? ''`); }
  async shot(name) {
    if (!SHOTS) return;
    mkdirSync(SHOTS, { recursive: true });
    writeFileSync(join(SHOTS, `${name}.png`), await this.c.shot());
  }
}

/** Runs in the page: words cut, broken or on each other, things off the screen, small buttons. */
function look(id) {
  const out = new Set();
  const root = document.getElementById(id);
  const name = (e) => `${e.id || [...e.classList].slice(0, 2).join('.') || e.tagName.toLowerCase()} "${(e.textContent ?? '').trim().slice(0, 28)}"`;
  const texts = [];
  for (const e of root.querySelectorAll('*')) {
    const s = getComputedStyle(e);
    if (s.visibility === 'hidden' || s.opacity === '0' || !e.getClientRects().length || e.closest('svg') !== null) continue;
    const r = e.getBoundingClientRect();
    if (r.width && (r.left < -1 || r.right > innerWidth + 1)) out.add(`off the side: ${name(e)}`);
    if (e.matches('button') && !e.disabled && (r.width < 40 || r.height < 40)) out.add(`small to touch ${Math.round(r.width)}x${Math.round(r.height)}: ${name(e)}`);
    for (const n of e.childNodes) {
      if (n.nodeType !== 3 || !n.data.trim()) continue;
      const g = document.createRange();
      g.selectNodeContents(n);
      const t = g.getBoundingClientRect();
      if (!t.width) continue;
      texts.push({ e, r: t });
      for (let p = e; p && p !== root.parentElement; p = p.parentElement) {
        const b = p.getBoundingClientRect(), o = getComputedStyle(p);
        if ((o.overflowX !== 'visible' || p.matches('button')) && (t.left < b.left - 1.5 || t.right > b.right + 1.5)) { out.add(`cut at the side: ${name(e)} by ${name(p).split(' "')[0]}`); break; }
        if (/auto|scroll/.test(o.overflowY)) break;
        if ((o.overflowY === 'hidden' || p.matches('button')) && (t.top < b.top - 3 || t.bottom > b.bottom + 3)) { out.add(`cut in height: ${name(e)} by ${name(p).split(' "')[0]}`); break; }
      }
      if (/[぀-ヿ㐀-鿿가-힯]/.test(n.data)) continue;
      for (const m of n.data.matchAll(/[^\s-]+/g)) {
        g.setStart(n, m.index);
        g.setEnd(n, m.index + m[0].length);
        if (new Set([...g.getClientRects()].map((q) => Math.round(q.top))).size > 1) out.add(`broken word "${m[0]}": ${name(e)}`);
      }
    }
  }
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
    const a = texts[i], b = texts[j];
    if (a.e === b.e || a.e.contains(b.e) || b.e.contains(a.e)) continue;
    const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    // a line's own box is taller than its letters
    if (w > 2 && h > 5 && !e2(a.e, b.e)) out.add(`on each other: ${name(a.e)} and ${name(b.e)}`);
  }
  return [...out];
  /** One stays while the other scrolls under it. */
  function e2(a, b) {
    const s = (e) => { for (let p = e; p && p !== root; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY)) return p; return null; };
    return s(a) !== s(b);
  }
}

/** The jobs taken by JOBS pages side by side. */
async function pool(jobs, run) {
  const left = [...jobs];
  await Promise.all(Array.from({ length: Math.min(JOBS, left.length) }, async (_, n) => {
    const c = await new Cdp(DEBUG + n, join(tmpdir(), `elite-walk-${DEBUG + n}`), [1000, 700]).open();
    try {
      for (let j = left.shift(); j; j = left.shift()) await run(new Page(c), j);
    } finally {
      await c.close();
    }
  }));
}

const WALKS = {
  /** Phase 4 off: no third tab, whatever the save. */
  async off(p, say) {
    await p.open(save(42, 42), { meta: 0 });
    await p.click('playBtn');
    say('tabs', await p.text('#modeTabs'));
    say('elite tab hidden', !(await p.up('modeElite')));
  },
  /** A new player: neither card nor tab. */
  async fresh(p, say) {
    await p.open(save(3, 0));
    say('second card', await p.map());
    say('elite tab hidden', !(await p.up('modeElite')));
  },
  /** Chapter 2 just done, four stages won on Hard; then a match lost with a power of 1000. */
  async opened(p, say) {
    await p.open(save(14, 4), { more: '&autoplay&speed=16' });
    say('card', await p.map());
    say('map', await p.text('#stages'));
    say('open stages', await p.c.eval(`[...document.querySelectorAll('#campaign .stage')].filter((b) => !b.disabled).length`));
    await p.shot('opened-map');
    await p.stage(3);
    say('brief', await p.text('#brief'));
    await p.shot('opened-brief');
    await p.click('briefGo');
    say('result', await p.result());
    await p.shot('opened-result');
    await p.again();
    say('second result, the same rival', await p.result());
    await p.shot('opened-again');
    await p.click('menuBtn');
    say('back at the menu', await p.up('meta'));
  },
  /** Strong and far: a first clear, the next stage, a stage done before (today's reward, then none). */
  async far(p, say) {
    await p.open(save(42, 42, [7, 1], 14, 12), { more: '&autoplay&speed=16' });
    say('card', await p.map());
    await p.stage(2);
    await p.click('briefGo');
    say('first clear', await p.result());
    await p.shot('far-first');
    await p.click('nextBtn');
    say('next', await p.text('#briefTitle'));
    await p.click('briefBack');
    await p.shot('far-back');
    // after a match the way back from a brief is the home, as for every stage
    say('back at the adventure page', !(await p.up('campaign')));
    await p.map();
    await p.stage(0);
    say('brief of one done', await p.text('#brief'));
    await p.shot('far-done');
    await p.click('briefGo');
    say("today's", await p.result());
    await p.shot('far-daily');
    await p.again();
    say('once more', await p.result());
  },
};

if (process.argv[2] === 'play') {
  const only = list('only', '');
  await pool(Object.entries(WALKS).filter(([k]) => !only.length || only.includes(k)), async (p, [name, walk]) => {
    const lines = [];
    try {
      await walk(p, (k, v) => lines.push(`  ${k}: ${typeof v === 'string' ? v.slice(0, 420) : JSON.stringify(v)}`));
    } catch (e) {
      lines.push(`  FAILED: ${e.message}`);
      await p.shot(`${name}-failed`).catch(() => {});
      process.exitCode = 1;
    }
    console.log(`${name}\n${lines.join('\n')}`);
  });
} else {
  const found = new Map();
  let measured = 0;
  await pool(SIZES.flatMap((size) => LANGS.map((lang) => ({ size, lang }))), async (p, { size, lang }) => {
    const [w, h] = size.split('x').map(Number);
    await p.c.viewport(w, h, SHOTS ? 2 : 1, true);
    const check = async (id, as) => {
      for (const line of await p.c.eval(`(${look})('${id}')`)) found.set(`${size} ${as}: ${line}`, [...(found.get(`${size} ${as}: ${line}`) ?? []), lang]);
      measured++;
      await p.shot(`${size}-${lang}-${as}`);
    };
    await p.open(save(42, 21, [7, 1, 1], 5, 2), { lang, more: '&speed=16' });
    await p.map();
    await check('campaign', 'map');
    for (const [i, as] of [[0, 'done'], [3, 'open'], [6, 'short']]) {
      await p.stage(i);
      await check('brief', as);
      await p.click('briefBack');
    }
    await p.stage(6);
    await p.click('briefGo');
    // nobody plays: lost soon enough at this speed
    await p.c.until(`!!document.getElementById('result')?.checkVisibility()`, 90000);
    await p.settle();
    await sleep(1500);
    await check('result', 'lost');
  });
  for (const [key, langs] of [...found].sort()) console.log(`${key}  [${langs.join(' ')}]`);
  console.log(`${measured} views measured: ${found.size} findings`);
  process.exitCode = found.size ? 1 : 0;
}
