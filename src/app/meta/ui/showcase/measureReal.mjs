// Goes through the game's own panels, not the showcase's made-up ones, in every language and at both
// small sizes: a new player's save, one half way and one at the end of every road (realStates.mjs), each panel in the states that hold
// the longest words, and the pieces that are no panels (partList.ts). Says what measure.mjs says (look.mjs). Needs the dev server:
//
//   npm run dev -- --port 5212 --strictPort
//   node --import ./scripts/tsResolve.mjs src/app/meta/ui/showcase/measureReal.mjs [--port 5212] [--langs de,zh] [--sizes 360x640,640x360]
//        [--saves early,mid,full] [--views gear,shop.offer] [--shots <folder>] [--jobs 4] [--debug-port 9450]
//
// Leaves with 1 when it found something.

import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Cdp } from '../../../../../scripts/cdp.mjs';
import { PAGE_PANEL, PANEL_IDS } from '../panelList.ts';
import { PARTS, PART_IDS } from '../partList.ts';
import { TURN, arg, list, look, report, settle } from './look.mjs';
import { SAVES, STATES } from './realStates.mjs';

const PORT = arg('port', '5212');
const LANGS = list('langs', 'en,zh,ru,es,pt,de,fr,tr,ja,ko,it,pl,id');
const SIZES = list('sizes', '360x640,640x360');
const WHO = list('saves', Object.keys(SAVES).join());
const VIEWS = list('views', '');
const SHOTS = arg('shots', '');
const JOBS = Number(arg('jobs', '4'));
const DEBUG = Number(arg('debug-port', '9450'));

// a panel or a piece nobody opens here was never measured, and nothing would say so
const opened = new Set(STATES.flatMap(({ at, part }) => [part, at, PAGE_PANEL[at?.split('page.')[1]]]));
const never = [...PANEL_IDS, ...PART_IDS].filter((id) => !opened.has(id));
if (never.length) throw new Error(`realStates.mjs opens no ${never.join(', ')}`);

const jobs = SIZES.flatMap((size) => LANGS.flatMap((lang) => WHO.map((who) => ({ size, lang, who }))));
const found = [];
let measured = 0;

async function worker(n) {
  const c = await new Cdp(DEBUG + n, join(tmpdir(), `real-measure-${DEBUG + n}`)).open();
  try {
    await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { size, lang, who } = job;
      const [w, h] = size.split('x').map(Number);
      await c.viewport(w, h, SHOTS ? 2 : 1, true);
      const load = async () => {
        await c.goto(`http://localhost:${PORT}/robots.txt`);
        await c.eval(`localStorage.clear(); localStorage.setItem('hexfront_save', ${JSON.stringify(JSON.stringify(SAVES[who]()))})`);
        await c.goto(`http://localhost:${PORT}/?meta=5&pay=fake&ads=fake&lang=${lang}`);
        await c.until(`!document.querySelector('#loading')?.checkVisibility() && !!window.Hexfront?.game.meta.home.screen?.shell.shown && document.fonts.ready.then(() => true)`, 120000);
        // the pointing hand lies over what it points at, and is meant to
        await c.eval(`(async () => { window.g = Hexfront.game; window.hub = g.hub; window.m = hub.save.meta; window.shell = g.meta.home.screen.shell; window.stack = shell.stack;
          document.head.append(Object.assign(document.createElement('style'), { textContent: 'body:not(.guides) :is(.m-home-say, .m-home-ring) { display: none !important; }' }));
          await new Promise((r) => setTimeout(r, 900)); stack.closeAll();
          // the local host's own button, which no player has
          for (const b of document.querySelectorAll('body > button')) if (b.textContent === 'REC') b.remove(); })()`);
      };
      await load();
      for (const { as, at: id, part, also, arg: given, first, then, only } of STATES) {
        if ((only && only !== who) || (VIEWS.length && !VIEWS.some((v) => as === v || (part ?? id ?? 'own') === v))) continue;
        const at = id ?? 'own', page = at.startsWith('page.');
        const root = part && PARTS[part];
        const measure = async (name) => {
          await c.eval(settle(!!SHOTS));
          for (const line of [...(await c.eval(`(${look})(${JSON.stringify(root)})`)), ...(also ? await c.eval(also) : [])]) found.push({ size, lang, view: `${who} ${name}`, line });
          measured++;
          if (!SHOTS) return;
          mkdirSync(SHOTS, { recursive: true });
          writeFileSync(join(SHOTS, `${size}-${lang}-${who}-${name}.png`), await c.shot());
        };
        try {
          await c.eval(`(async () => { stack.closeAll(); ${first ?? ''}; ${!id ? '' : page ? `document.querySelector('[data-page="${at.slice(5)}"]').click()` : `stack.open(${JSON.stringify(at)}, ${given ?? 'undefined'})`}; })()`);
          await c.until(root ? `!!document.querySelector(${JSON.stringify(root)})?.checkVisibility()` : page ? '!stack.depth' : '!!stack.depth && !!stack.top.frame.body.childElementCount', 8000);
          if (then) {
            await c.eval(settle(false));
            await c.eval(`(async () => { const wait = (ms) => new Promise((r) => setTimeout(r, ms)); const top = stack.top?.frame.el ?? document.querySelector('#meta'); ${then} })()`);
          }
          await measure(as);
          if (at !== 'recruit' && !page && !part && (await c.eval(TURN))) await measure(`${as}.up`);
          // the other tabs
          for (let i = 0; !then && !part && (await c.eval(`(() => { const all = [...(stack.top?.frame.el ?? document.querySelector('#meta')).querySelectorAll('[role=tab]')].filter((e) => e.checkVisibility()); const b = all.filter((e) => e.getAttribute('aria-selected') !== 'true')[0]; if (!b || ${i} >= all.length - 1) return false; all[(all.findIndex((e) => e.getAttribute('aria-selected') === 'true') + 1) % all.length].click(); return true; })()`)); i++) await measure(`${as}.tab${i + 2}`);
          // a long list: what is under the fold is on the screen too, once
          for (let more = 1; more < 4 && part !== 'home.guide' && (await c.eval(`(() => { const s = [...document.querySelectorAll('${root && !root.startsWith('.m') && root !== '#meta' ? `${root} .scroll` : '#meta .m-layer:not(.leaving) .scroll, #meta .m-stage .scroll'}')].filter((e) => e.checkVisibility()).at(-1); if (!s || s.scrollTop + s.clientHeight >= s.scrollHeight - 4) return false; s.scrollTop += s.clientHeight * 0.85; return true; })()`)); more++) {
            if (SHOTS) await measure(`${as}.${more + 1}`);
          }
          // the game's own screens are up, or the home has something on it that no closing takes away
          if (part) await load();
        } catch (e) {
          found.push({ size, lang, view: `${who} ${as}`, line: `did not open: ${String(e).slice(0, 160)}` });
          await load();
        }
      }
    }
  } finally {
    await c.close();
  }
}

await Promise.all(Array.from({ length: Math.min(JOBS, jobs.length) }, (_, n) => worker(n)));
report(found, measured, SIZES.length, LANGS.length);
