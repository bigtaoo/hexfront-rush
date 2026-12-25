// The way on from where the loop ends (level 13, the first gear) through what opens after it: the
// breakthroughs, the elite stages, the mounts, and an expedition won to its fifth fight. It goes on
// from the save the loop played itself (save-end.json), so that the two together are one player's
// way from an empty browser; a grown save made for the tests is not what it is for.
//
//   node scripts/lab/verify/late.mjs --save=<loop's save-end.json> [--root=<dist>] [--out=<folder>]
//     [--port=] [--debug=] [--skill=1] [--most=160] [--day=8]
//
// `--day`: matches a day besides the expedition's; after them the page's clock is put a day on, for the
// expedition is one run a day. Ends with 1 when something of the list was not reached. Writes late.json, late-NN-*.png and save-<step>.json.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { sleep } from '../../cdp.mjs';
import { LateTrip } from './lateTrip.mjs';
import { REPO, Run, arg } from './run.mjs';
import { HUB } from './trip.mjs';
import { Walk } from './walk.mjs';

const run = new Run('late');
const most = Number(arg('most', 160)), day = Number(arg('day', 8));
const w = await new Walk({
  name: 'late', port: Number(arg('port', 0)), debug: Number(arg('debug', 0)), root: run.root, out: run.out,
  save: JSON.parse(readFileSync(arg('save', join(REPO, 'verify-out/loop/save-end.json')), 'utf8')),
}).open();
const t = new LateTrip(w, Number(arg('skill', 1)));
const done = { hard: false, elite: false, ascend: false, mounts: false, exped: false };
let best = 0, today = 0, ran = false, tried = 0;

/** One of the matches between the days' runs: what is still to be had first, then the arena and the campaign. */
async function step(s, far) {
  const open = new Set(s.open);
  if (open.has('mounts') && !done.mounts) {
    await t.keep('mounts');
    await t.mounts();
    done.mounts = true;
    await t.arena('mounted');
    return;
  }
  if (far.ready >= 0) {
    await t.ascend(far.ready, done.ascend ? '' : 'ascend');
    if (!done.ascend) await t.arena('ascended');
    done.ascend = true;
    return;
  }
  // a stage lost is come back to after two other matches
  if (open.has('elite') && !done.elite && tried++ % 3 === 0) {
    const won = done.hard || far.hard[0] & 1;
    if (!won) {
      const r = await t.stage('modeHard', 0, 'hard');
      done.hard = r.won;
      if (!r.won) return;
    }
    done.hard = true;
    const r = await t.stage('modeElite', 0, 'elite');
    w.note('elite after', { won: r.won, ...(await t.far()) });
    if (r.won) {
      done.elite = true;
      await t.keep('elite');
    }
    return;
  }
  if (t.played % 2 || (s.stages.length >= 42 && s.stages.every(Boolean))) await t.arena('');
  else await t.campaign('');
}

try {
  await w.load('?lang=zh');
  w.note('from', { ...(await t.now()), ...(await t.far()) });
  while (t.played < most && Object.values(done).includes(false)) {
    if (!done.exped && !ran) {
      ran = true;
      const runs = await t.expedition(best || done.exped ? '' : `day${t.days}`), won = runs.filter((r) => r.won).length;
      if (won > best) w.note('further than before', { won, day: t.days });
      best = Math.max(best, won);
      if (won === 5) {
        done.exped = true;
        await t.home('adventure');
        await w.tap('#meta .m-stage button', '远征');
        await sleep(900);
        await w.shot('exped-cleared');
        w.note('expedition cleared', { exped: await w.eval(`structuredClone(${HUB}.save.meta.exped)`), eggs: await w.eval(`${HUB}.save.meta.eggs`), medal: await w.eval(`${HUB}.wallet.count('medal')`) });
        await t.keep('cleared');
      }
    } else if (today >= day || (done.hard && done.elite && done.ascend && done.mounts)) {
      await t.nextDay();
      today = 0;
      ran = false;
    } else {
      const was = t.played;
      await step(await t.now(), await t.far());
      today += t.played - was;
    }
    await t.raise();
  }
  w.note('end', { played: t.played, days: t.days, done, ...(await t.now()), ...(await t.far()) });
  await t.keep('end');
  for (const [what, had] of Object.entries(done)) if (!had) run.fault('late', `${what} not reached in ${t.played} matches`);
} catch (e) {
  w.note('stopped', { error: String(e), state: await w.eval('Hexfront?.game?.state').catch(() => null), top: await t.top().catch(() => null) });
  await w.shot('stopped').catch(() => {});
  run.fault(`match ${t.played}`, `stopped: ${e}`);
} finally {
  for (const e of w.errors) run.fault('page error', e.slice(0, 300));
  await w.close();
}
run.end();
