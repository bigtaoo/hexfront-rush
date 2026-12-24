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
import { TURN, arg, list, look, report, settle } from './look.mjs';

const PORT = arg('port', '5212');
const LANGS = list('langs', 'en,zh,ru,es,pt,de,fr,tr,ja,ko,it,pl,id');
const SIZES = list('sizes', '360x640,640x360');
const VIEWS = list('views', '');
const SHOTS = arg('shots', '');
const JOBS = Number(arg('jobs', '4'));
const DEBUG = Number(arg('debug-port', '9410'));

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
        const measure = async (as) => {
          await c.eval(settle(!!SHOTS));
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

report(found, measured, SIZES.length, LANGS.length);
