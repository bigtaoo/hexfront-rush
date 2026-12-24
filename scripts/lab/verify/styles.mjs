// The built game's looks against the development server's: the built page loads its style sheets in
// another order, and where two rules weigh the same the order decides. Every page of the home and a
// list of panels are opened in both, with the same save, and the computed styles of what stands in
// them compared, one element of each kind. A line of the output is a kind that looks otherwise.
//
//   node scripts/lab/verify/styles.mjs --root=<dist> --full=<full.json> --out=<folder>
//     [--port=5222] [--dev=5225] [--debug=9470] [--first=parts]
//
// `--first`: the built page's sheet of that name is put before the others once it is up. With it the
// differences go away when the order is all there is to them.

import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sleep } from '../../cdp.mjs';
import { Walk, arg } from './walk.mjs';

const PROPS = ['color', 'textAlign', 'fontSize', 'fontWeight', 'lineHeight', 'padding', 'borderRadius', 'borderColor', 'borderWidth', 'backgroundColor', 'display', 'gap', 'textShadow', 'minHeight', 'position'];
const PAGES = ['shop', 'units', 'battle', 'city', 'adventure'];
const PANELS = ['units.page', 'city.building', 'recruit', 'idle', 'tasks', 'tasks.checkin', 'arena', 'arena.vs', 'exped', 'exped.shop', 'pass', 'gear', 'mounts', 'relics', 'commander', 'bag', 'skins', 'talent', 'ascend', 'elite'];
const out = arg('out'), port = Number(arg('port', 5222)), devPort = Number(arg('dev', 5225)), first = arg('first');
const save = JSON.parse(readFileSync(arg('full'), 'utf8'));
const STACK = 'Hexfront.game.meta.home.stack';
/** One of each kind that can be seen: its tag and classes, its parent's, and how it looks. */
const KINDS = `(() => { const P = ${JSON.stringify(PROPS)}, all = {};
  for (const e of document.querySelectorAll('#meta *')) {
    if (e.closest('svg') || !e.checkVisibility()) continue;
    const kind = e.tagName + '.' + [...e.classList].join('.') + ' < ' + e.parentElement.className, c = getComputedStyle(e);
    all[kind] ??= Object.fromEntries(P.map((p) => [p, c[p]]));
  }
  return all; })()`;

async function look(name, from, debug) {
  const w = await new Walk({ name: `styles-${name}`, port, debug, root: arg('root'), out, save }).open();
  if (from) w.port = from;
  const seen = {};
  try {
    await w.load('?lang=zh&meta=5');
    await sleep(2500);
    if (!from && first) await w.eval(`document.head.prepend([...document.querySelectorAll('link[rel=stylesheet]')].find((l) => l.href.includes(${JSON.stringify(first)})))`);
    w.note('sheets', { name, order: await w.eval('[...document.styleSheets].map((s) => (s.href ?? s.ownerNode.dataset.viteDevId ?? "inline").split("/").pop())') });
    await w.eval(`${STACK}.closeAll()`);
    for (const page of PAGES) {
      await w.eval(`document.querySelector('[data-page="${page}"]').click()`);
      await sleep(1000);
      seen[`page ${page}`] = await w.eval(KINDS);
      await w.shot(page);
    }
    for (const id of PANELS) {
      await w.eval(`${STACK}.open('${id}')`);
      await sleep(1100);
      seen[id] = await w.eval(KINDS);
      await w.eval(`${STACK}.closeAll()`);
      await sleep(500);
    }
  } finally {
    await w.close();
  }
  return seen;
}

const debug = Number(arg('debug', 9470));
const built = await look('built', 0, debug);
const vite = spawn(process.execPath, [fileURLToPath(new URL('../../../node_modules/vite/bin/vite.js', import.meta.url)), '--port', String(devPort), '--strictPort'], { cwd: fileURLToPath(new URL('../../../', import.meta.url)), stdio: 'ignore' });
let dev;
try {
  for (let i = 0; i < 100 && !(await fetch(`http://localhost:${devPort}/`).then((r) => r.ok, () => false)); i++) await sleep(200);
  dev = await look('dev', devPort, debug + 1);
} finally {
  vite.kill();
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
for (const [kind, { view, off }] of kinds) console.log(`${kind}  (${view})  ${Object.entries(off).map(([p, [a, b]]) => `${p}: ${a} -> ${b}`).join('; ')}`);
console.log(`${kinds.size} kinds look otherwise in the built game than on the development server`);
writeFileSync(join(out, 'styles.json'), JSON.stringify({ where, kinds: Object.fromEntries(kinds) }, null, 1));
process.exitCode = kinds.size ? 1 : 0;
