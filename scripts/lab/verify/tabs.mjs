// The save of a player from before the meta game, opened by the built game and played on in two tabs
// of one browser (META-FIX-PLAN.md 2.10 point 1, D567): what the old save becomes and that it reads
// back the same, then who wins when the tab left behind is come back to. The tab left behind stands on
// the home, on a match's results, on the campaign's map, or hidden over midnight with the tasks open.
//
//   node scripts/lab/verify/tabs.mjs --root=<dist> --out=<folder> [--save=src/test/fixtures/save-0.7.4.json]
//     [--port=5222] [--debug=9480] [--skip=1|2]
//
// `--skip`: 1 goes straight to the map, 2 straight to midnight.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { sleep } from '../../cdp.mjs';
import { PLAYER } from './player.mjs';
import { Walk, arg } from './walk.mjs';

const save = JSON.parse(readFileSync(arg('save', fileURLToPath(new URL('../../../src/test/fixtures/save-0.7.4.json', import.meta.url))), 'utf8'));
const a = await new Walk({ name: 'tabs', port: Number(arg('port', 5222)), debug: Number(arg('debug', 9480)), root: arg('root'), out: arg('out'), save }).open();
const STACK = 'Hexfront.game.meta.home.stack';
const chrome = a.chrome;

/** Another tab of the same browser: the same walk, its commands going to a page of its own. */
async function tab() {
  const { targetId } = await chrome.call('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await chrome.call('Target.attachToTarget', { targetId, flatten: true });
  const c = Object.assign(Object.create(chrome), { session: sessionId, targetId });
  await c.send('Page.enable');
  await c.send('Runtime.enable');
  await c.viewport(420, 840);
  await c.beforeLoad(PLAYER);
  return Object.assign(Object.create(a), { chrome: c });
}
const front = (w) => chrome.call('Target.activateTarget', { targetId: w.chrome.targetId }).then(() => sleep(700));
const stored = (w) => w.save();
/** What tells one save from the other, in the tab's memory. */
const has = (w) => w.eval('(() => { const s = Hexfront.game.save; return { rev: s.rev, wins: s.wins, crowns: s.meta.crowns, lv: s.meta.unitLv.join(""), state: Hexfront.game.state, hidden: document.hidden }; })()');
const played = (s) => s.wins + s.losses + s.draws;
const brief = (s) => ({ rev: s.rev, played: played(s), wins: s.wins, crowns: s.meta.crowns, lv: s.meta.unitLv.join('') });

/** One troop raised by its panel: a write of the kind a player makes. */
async function raise(w) {
  await w.eval(`${STACK}.closeAll()`);
  await sleep(500);
  await w.tap('#meta .m-page[data-page="units"]');
  const u = await w.eval('Hexfront.game.save.meta.unitLv.findIndex((_, i) => Hexfront.game.hub.registry.get("units").ready(i))');
  if (u < 0) return false;
  await w.press(`HexPlayer.see('#meta .m-stage .m-cell')[${u}]`, `troop ${u}`);
  await w.until(`${STACK}.top?.id === "units.page"`);
  await w.press(`[...${STACK}.top.frame.el.querySelectorAll('.m-foot .btn')].find((b) => !b.disabled)`, 'raise');
  await w.eval(`${STACK}.closeAll()`);
  await sleep(500);
  return true;
}
/** A stage of the campaign played to its results. */
async function stage(w) {
  await w.eval(`${STACK}.closeAll()`);
  await sleep(500);
  await w.tap('#meta .m-page[data-page="battle"]');
  await w.tap('#meta .m-foot .btn', '继续');
  await w.tap('#briefGo');
  const r = await w.match();
  await w.until('!document.querySelector("#result[data-revealing]")', 30000);
  await sleep(900);
  return r;
}
async function home(w) {
  await w.eval(`${STACK}.closeAll()`);
  // come back to with another tab further on, the results have given way to the home (D595)
  if ((await w.eval('Hexfront.game.state')) !== 'menu') await w.tap('#menuBtn');
  await w.until('Hexfront.game.state === "menu"');
  await sleep(600);
}
/** B goes on, A is come back to and writes (a troop raised, or a match where none can be): `lost`
 *  when a match of B's is gone from the save after it. */
async function turn(name, b, back) {
  await front(b);
  const left = await has(a);
  await stage(b);
  await home(b);
  const went = await stored(b);
  await front(a);
  const came = await has(a);
  await back?.();
  const home2 = await has(a);
  let more = 0;
  if (!(await raise(a))) {
    more = 1;
    await stage(a);
    await home(a);
  }
  const end = await stored(a);
  a.note(name, { left, went: brief(went), came, home: home2, wrote: more ? 'a match' : 'a troop', end: brief(end), lost: played(end) < played(went) + more });
  await front(b);
}

try {
  chrome.targetId = (await chrome.call('Target.getTargets')).targetInfos.find((t) => t.type === 'page').targetId;
  await a.load('?lang=zh');
  const first = await stored(a);
  const changed = Object.keys(save).filter((k) => !['meta', 'metaV'].includes(k) && JSON.stringify(save[k]) !== JSON.stringify(first[k]));
  a.note('the old save opened', { metaV: [save.metaV, first.metaV], rev: [save.rev ?? null, first.rev], changed: changed.map((k) => [k, save[k], first[k]]), top: await a.eval(`${STACK}.top?.id ?? null`) });
  await a.shot('welcome');
  await raise(a);
  const before = await stored(a);
  await a.load('?lang=zh');
  const after = await stored(a), parts = Object.keys(before.meta).filter((k) => JSON.stringify(before.meta[k]) !== JSON.stringify(after.meta[k]));
  a.note('written and read again', { before: brief(before), after: brief(after), changed: parts.map((k) => [k, before.meta[k], after.meta[k]]), top: await a.eval(`${STACK}.top?.id ?? null`) });

  let b = await tab();
  await front(b);
  await b.load('?lang=zh');
  a.note('hidden behind the second tab', await has(a));
  if (!arg('skip')) {
    await turn('left on the home', b);
    await front(a);
    await stage(a);
    await turn('left on the results', b, () => home(a));
  }
  if (arg('skip') !== '2') {
    await front(a);
    await a.eval(`${STACK}.closeAll()`);
    await a.tap('#meta .m-page[data-page="adventure"]');
    await a.tap('#meta .m-home-card');
    await a.until('Hexfront.game.state === "campaign"');
    await sleep(900);
    a.note('on the map', await has(a));
    await turn('left on the map', b, async () => {
      await a.shot('back-on-the-map');
      if ((await a.eval('Hexfront.game.state')) !== 'menu') await a.tap('#campBack').catch(() => a.eval('Hexfront.game.toMenu()'));
      await sleep(600);
    });
  }
  // midnight: A hidden, on the bare home and with the tasks open; B played on and then closed
  await front(a);
  for (let i = 0; i < 8 && !(await a.eval('Hexfront.game.hub.gate.open("tasks")')); i++) {
    await stage(a);
    await home(a);
  }
  for (const panel of [null, 'tasks']) {
    await front(a);
    await a.load('?lang=zh');
    await a.eval(`${STACK}.closeAll()`);
    if (panel) await a.eval(`${STACK}.open('${panel}')`);
    await sleep(900);
    await front(b);
    await stage(b);
    await home(b);
    // another tab in front before B is closed, so that A stays hidden all along
    const next = await tab();
    await front(next);
    const went = await stored(b), was = await has(a);
    await chrome.call('Target.closeTarget', { targetId: b.chrome.targetId });
    // the hidden tab's clock alone is put three seconds before the next UTC day
    await a.eval('(() => { const real = Date.now.bind(Date), day = 86400000, by = (Math.floor(real() / day) + 1) * day - 3000 - real(); window.__now = Date.now; Date.now = () => real() + by; })()');
    // a page hidden for long has its timers run once a minute only
    const over = Date.now() + 80000;
    while (Date.now() < over && (await has(a)).rev === was.rev) await sleep(1000);
    await sleep(1500);
    const end = await a.save(), top = await a.eval(`${STACK}.top?.id ?? null`);
    a.note(`hidden over midnight, ${panel ?? 'no panel'} open`, { top, was, went: brief(went), now: await has(a), end: brief(end), lost: played(end) < played(went) });
    // its own time again before it is come back to: it would write the next day into the save, and the
    // case after this one would have no new day to begin
    await a.eval('Date.now = window.__now, 0');
    b = next;
    await b.load('?lang=zh');
  }
} catch (e) {
  a.note('stopped', { error: String(e), state: await has(a).catch(() => null) });
  await a.shot('stopped').catch(() => {});
  process.exitCode = 1;
} finally {
  await a.close();
}
