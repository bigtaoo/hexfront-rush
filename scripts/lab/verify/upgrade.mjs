// The old player's upgrade (META-FIX-PLAN.md 2.10, point 1): a save played in the page of the build
// that is live, then opened by the new build on the same port in the same browser.
//
//   node scripts/lab/verify/upgrade.mjs --old=<dist of 0.7.4> --new=<dist of this branch> --out=<folder>
//     [--port=5222] [--debug=9422] [--stars=10] [--tiers=20] [--most=40]

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Walk, arg } from './walk.mjs';

const out = arg('out'), stars = Number(arg('stars', 10)), tiers = Number(arg('tiers', 20)), most = Number(arg('most', 40));
const w = await new Walk({ name: 'upgrade', port: Number(arg('port', 5222)), debug: Number(arg('debug', 9422)), root: arg('old'), out }).open();
/** A stage holds its goals as bits, a star each. */
const sum = (s) => [...(s.stages ?? []), ...(s.hard ?? [])].reduce((n, b) => n + (b & 1) + ((b >> 1) & 1) + ((b >> 2) & 1), 0);
/** Taps one of the choices the old codex offers, the last that is open. */
const pick = (kind) => w.eval(`(() => { const all = [...document.querySelectorAll('#codexGrid button[data-pick^="${kind}:"]')].filter((b) => !b.disabled); const b = all.at(-1); b?.click(); return b?.dataset.pick; })()`);

try {
  await w.load('?lang=zh');
  w.note('old build', { title: await w.eval('document.title'), save: await w.save() });
  await w.shot('old-menu');
  // a first visit opens in the tutorial by itself (D183)
  if ((await w.eval('Hexfront.game.state')) !== 'match') await w.tap('#playBtn');
  w.note('old tutorial', await w.match());
  await w.shot('old-tutorial-result');
  for (let i = 0; i < most; i++) {
    await w.tap('#menuBtn');
    const s = await w.save();
    await w.eval('document.querySelector("#codexBtn").click()');
    const t = Number((await w.eval('document.querySelector("#codexSub").textContent')).match(/\d+/)?.[0]);
    w.note('old so far', { i, stars: sum(s), tiers: t, stages: s.stages });
    if (sum(s) >= stars && t >= tiers) break;
    await w.load('?lang=zh');
    await w.tap('#playBtn');
    // every third on Hard, the newest open stage either way
    if (i % 3 === 2) await w.tap('#modeHard');
    // a chapter just reached has nothing open on Hard yet: the one before it has
    if (!(await w.has('#stageLast'))) await w.tap('#chPrev');
    await w.tap('#stageLast');
    await w.tap('#briefGo');
    w.note('old match', { ...(await w.match()), stage: await w.eval('JSON.stringify(Hexfront.game.match)') });
  }
  await w.eval('document.querySelector("#codexTabs button[data-tab=rewards]").click()');
  w.note('old looks picked', { theme: await pick('theme'), banner: await pick('banner'), title: await pick('title'), paint: await pick('paint') });
  await w.shot('old-codex');
  await w.load('?lang=zh');
  await w.shot('old-menu-after');
  const before = await w.save();
  writeFileSync(join(out, 'save-old.json'), JSON.stringify(before, null, 1));

  w.site.root = arg('new');
  await w.load('?lang=zh');
  await w.shot('new-first-open');
  const after = await w.save();
  writeFileSync(join(out, 'save-new.json'), JSON.stringify(after, null, 1));
  const lost = Object.keys(before).filter((k) => !['meta', 'metaV'].includes(k) && JSON.stringify(before[k]) !== JSON.stringify(after[k]));
  w.note('new build', { metaV: [before.metaV, after.metaV], changed: lost.map((k) => [k, before[k], after[k]]) });
  w.note('new welcome', { top: await w.eval('Hexfront.game.meta.home.stack.top?.id ?? null'), text: await w.eval('HexPlayer.see("#meta .m-panel, #meta [role=dialog]").map((e) => e.innerText).join("\\n---\\n")'), meta: after.meta });
  await w.eval('Hexfront.game.meta.home.stack.closeAll()');
  await w.load('?lang=zh');
  await w.shot('new-second-open');
  const again = await w.save();
  w.note('new second open', { top: await w.eval('Hexfront.game.meta.home.stack.top?.id ?? null'), changed: Object.keys(again.meta).filter((k) => JSON.stringify(again.meta[k]) !== JSON.stringify(after.meta[k])).map((k) => [k, after.meta[k], again.meta[k]]) });
} catch (e) {
  w.note('stopped', { error: String(e), state: await w.eval('Hexfront?.game?.state').catch(() => null) });
  await w.shot('stopped').catch(() => {});
  process.exitCode = 1;
} finally {
  await w.close();
}
