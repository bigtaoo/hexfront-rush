// The built game's looks against the development server's: the built page loads its style sheets in
// another order, and where two rules weigh the same the order decides. Every page of the home and a
// list of panels are opened in both, with the same save, and the computed styles of what stands in
// them compared, one element of each kind. A line of the output is a kind that looks otherwise.
//
// It ends with 1 when there is one, and when a page or a panel did not come up in either (D710).
//
//   npm run build && node scripts/lab/verify/styles.mjs [--dev=5225] [--first=parts] [--shots=1]
//     (--root, --full, --out: run.mjs)
//
// `--dev`: the port of a development server that is up already; else it starts one of its own and stops
// it. `--first`: the built page's sheet of that name is put before the others once it is up. With it
// the differences go away when the order is all there is to them.

import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sleep } from '../../cdp.mjs';
import { REPO, Run, arg, freePort } from './run.mjs';
import { Walk } from './walk.mjs';

const PROPS = ['color', 'textAlign', 'fontSize', 'fontWeight', 'lineHeight', 'padding', 'borderRadius', 'borderColor', 'borderWidth', 'backgroundColor', 'display', 'gap', 'textShadow', 'minHeight', 'position'];
const PAGES = ['shop', 'units', 'battle', 'city', 'adventure'];
const PANELS = ['units.page', 'city.building', 'recruit', 'recruit.odds', 'idle', 'commander', 'commander.frames', 'home.career', 'tasks', 'tasks.checkin', 'tasks.achievements', 'arena', 'arena.road', 'arena.vs', 'exped', 'exped.shop', 'pass', 'pass.season', 'gear', 'mounts', 'relics', 'skins', 'skins.sets', 'talent', 'ascend'];
const run = new Run('styles'), first = arg('first'), save = run.full();
const STACK = 'Hexfront.game.meta.home.stack';
/** One of each kind that can be seen: its tag and classes, its parent's, and how it looks. */
const KINDS = `(() => { const P = ${JSON.stringify(PROPS)}, all = {};
  for (const e of document.querySelectorAll('#meta *')) {
    if (e.closest('svg') || !e.checkVisibility()) continue;
    const kind = e.tagName + '.' + [...e.classList].join('.') + ' < ' + e.parentElement.className, c = getComputedStyle(e);
    all[kind] ??= Object.fromEntries(P.map((p) => [p, c[p]]));
  }
  return all; })()`;

/** All of it in one of the two: what stands in each page and panel, by its name. */
async function look(name, devPort) {
  const w = new Walk({ name: `styles-${name}`, root: run.root, out: run.out, save });
  const seen = {};
  try {
    await w.open();
    if (devPort) w.port = devPort;
    await w.load('?lang=zh&meta=5');
    await sleep(2500);
    if (!devPort && first) await w.eval(`document.head.prepend([...document.querySelectorAll('link[rel=stylesheet]')].find((l) => l.href.includes(${JSON.stringify(first)})))`);
    w.note('sheets', { name, order: await w.eval('[...document.styleSheets].map((s) => (s.href ?? s.ownerNode.dataset.viteDevId ?? "inline").split("/").pop())') });
    await w.eval(`${STACK}.closeAll()`);
    for (const page of PAGES) {
      await w.eval(`document.querySelector('[data-page="${page}"]').click()`);
      await sleep(700);
      if ((await w.eval('document.querySelector("[data-page][aria-current]")?.dataset.page')) !== page) run.fault(name, `page ${page} did not come up`);
      seen[`page ${page}`] = await w.eval(KINDS);
      if (arg('shots')) await w.shot(page);
    }
    for (const id of PANELS) {
      await w.eval(`${STACK}.open('${id}')`);
      // the development server hands a panel's files out one by one
      await w.until(`${STACK}.top?.id === '${id}' && !!${STACK}.top.panel`).catch(() => run.fault(name, `panel ${id} did not come up`));
      await sleep(600);
      seen[id] = await w.eval(KINDS);
      await w.eval(`${STACK}.closeAll()`);
      await sleep(250);
    }
  } catch (e) {
    run.fault(name, `stopped: ${e.message}`);
    await w.shot('stopped').catch(() => {});
  } finally {
    for (const e of w.errors) run.fault(name, `page error: ${e}`);
    await w.close();
  }
  return seen;
}

/** Runs `job` with a development server's port. */
async function withDev(job) {
  if (arg('dev')) return job(Number(arg('dev')));
  const port = await freePort();
  const vite = spawn(process.execPath, [join(REPO, 'node_modules/vite/bin/vite.js'), '--port', String(port), '--strictPort'], { cwd: REPO, stdio: 'ignore' });
  const kill = () => vite.kill();
  process.once('exit', kill);
  try {
    for (let i = 0; !(await fetch(`http://localhost:${port}/`).then((r) => r.ok, () => false)); i++) {
      if (i > 150 || vite.exitCode !== null) throw new Error(`the development server does not answer on port ${port}`);
      await sleep(200);
    }
    // without it every later wait only times out
    const died = new Promise((_, fail) => vite.once('exit', (code) => fail(new Error(`the development server stopped by itself (${code})`))));
    died.catch(() => {});
    return await Promise.race([job(port), died]);
  } finally {
    kill();
  }
}

// the server first: started beside the other look, it met that one's site on the port just found free
let built = {}, dev = {};
try {
  [built, dev] = await withDev((port) => Promise.all([look('built', 0), look('dev', port)]));
} catch (e) {
  run.fault('dev', e.message);
}

const kinds = new Map(), where = {};
for (const [view, all] of Object.entries(dev)) {
  for (const [kind, want] of Object.entries(all)) {
    const got = built[view]?.[kind];
    const off = got ? PROPS.filter((p) => got[p] !== want[p]) : [];
    if (!off.length) continue;
    where[view] = (where[view] ?? 0) + 1;
    if (!kinds.has(kind)) kinds.set(kind, { view, off: Object.fromEntries(off.map((p) => [p, [want[p], got[p]]])) });
  }
}
for (const [kind, { view, off }] of kinds) run.fault(view, `${kind}  ${Object.entries(off).map(([p, [a, b]]) => `${p}: ${a} on the development server, ${b} in the build`).join('; ')}`);
writeFileSync(join(run.out, 'styles.json'), JSON.stringify({ where, kinds: Object.fromEntries(kinds) }, null, 1));
console.log(`${Object.values(dev).reduce((n, all) => n + Object.keys(all).length, 0)} kinds in ${Object.keys(dev).length} places compared`);
run.end();
