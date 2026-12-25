// The whole loop, played for real from an empty browser (META-FIX-PLAN.md 2.10, point 3): the
// tutorial, the card turned after it, a troop raised, the campaign to the arena, an arena match, a
// day's expedition with the castle worn as the fights left it, and the first gear. Nothing is made
// up: every match runs to its own end, nothing is given, every step is a tap on the page's buttons.
//
//   node scripts/lab/verify/loop.mjs [--root=<dist>] [--out=<folder>] [--port=] [--debug=]
//     [--skill=1] [--most=140] [--save=<save.json to go on from>] [--stop=exped]
//
// Ends with 1 when it was stopped by an error, when the page had one, or when `--most` matches did not
// bring the first gear (D710). Writes loop.json (every step with its numbers), loop-NN-*.png and save-<step>.json.

import { readFileSync } from 'node:fs';
import { sleep } from '../../cdp.mjs';
import { Run, arg } from './run.mjs';
import { HUB, STACK, Trip } from './trip.mjs';
import { Walk } from './walk.mjs';

const run = new Run('loop');
const skill = Number(arg('skill', 1)), most = Number(arg('most', 140)), from = arg('save');
const w = await new Walk({
  name: 'loop', port: Number(arg('port', 0)), debug: Number(arg('debug', 0)), root: run.root, out: run.out,
  save: from && JSON.parse(readFileSync(from, 'utf8')),
}).open();
const t = new Trip(w, skill);

try {
  await w.load('?lang=zh');
  await w.shot('first-open');
  if (!from) {
    w.note('first visit', { state: await w.eval('Hexfront.game.state'), power: await w.eval(`${HUB}.power()`) });
    if ((await w.eval('Hexfront.game.state')) !== 'match') await w.tap('#playBtn');
    await t.play('tutorial', 'tutorial');
    await w.shot('home-after-tutorial');
    w.note('after the tutorial', await t.now());
  }
  await t.raise();
  const done = { arena: false, exped: false };
  let losses = 0;
  while (t.played < most) {
    const s = await t.now(), open = new Set(s.open);
    if (open.has('exped') && !done.exped) {
      await t.keep('exped');
      await w.shot('home-exped-open');
      await t.expedition();
      done.exped = true;
      w.note('after the expedition', await t.now());
      if (arg('stop') === 'exped') break;
    } else if (open.has('arena') && !done.arena) {
      await t.keep('arena');
      await w.shot('home-arena-open');
      await t.arena('arena');
      done.arena = true;
    } else if (open.has('gear')) {
      if (s.gear) break;
      await t.keep('gear');
      const r = await t.arena(done.gear ? '' : 'gear');
      done.gear = true;
      const after = await t.now();
      w.note('gear', { won: r.won, gear: after.gear, items: await w.eval(`structuredClone(${HUB}.save.meta.gear.items)`) });
      if (after.gear) {
        await t.home('units');
        await w.shot('gear-units');
        await w.eval(`${STACK}.open('gear')`);
        await sleep(900);
        await w.shot('gear-panel');
      }
    } else if (open.has('arena') && (losses > 1 || t.played % 2)) {
      losses = 0;
      await t.arena('');
    } else {
      const won = (await t.campaign(t.played < 3 ? `stage-${t.played}` : '')).won;
      losses = won ? 0 : losses + 1;
    }
    await t.raise();
  }
  const end = await t.now();
  w.note('end', { played: t.played, ...end });
  if (arg('stop') !== 'exped' && !end.gear) run.fault('the loop', `no gear after ${t.played} matches`);
  if (arg('stop') === 'exped' && !done.exped) run.fault('the loop', `no expedition after ${t.played} matches`);
  await t.keep('end');
} catch (e) {
  w.note('stopped', { error: String(e), state: await w.eval('Hexfront?.game?.state').catch(() => null), top: await t.top().catch(() => null) });
  await w.shot('stopped').catch(() => {});
  run.fault(`match ${t.played}`, `stopped: ${e}`);
} finally {
  for (const e of w.errors) run.fault('page error', e.slice(0, 300));
  await w.close();
}
run.end();
