// The home at every META_LEVEL, and the shop where nothing is sold (META-FIX-PLAN.md 2.10, points 4
// and 5): a save that has everything (nothing of it bought) and an untouched one, each at ?meta=1..5
// of the built web version, and one halfway at the last of them. Wrong is, and the script then ends with 1 (D710): a page error, a panel,
// an entry or a word of a system of a later phase, a word of something for money, a page or a panel
// that did not come up, and one of `REACHED` that no button led to (or the crawler sees nothing, and
// a sweep that sees nothing finds nothing). src/app/meta/home/levelSweep.test.ts asks the same of the
// classes on a small DOM; this one asks the files that go out, in a browser.
//
//   npm run build && node scripts/lab/verify/sweep.mjs [--levels=1,2,3,4,5] [--saves=full,new,mid]
//     [--jobs=2] [--shots=1]     (--root, --full, --out: run.mjs)
//
// Writes sweep.json (every word with where it stood) and, with --shots=1, the five pages of each.

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sleep } from '../../cdp.mjs';
import { CRAWL } from './crawl.mjs';
import { Run, arg, several } from './run.mjs';
import { Walk } from './walk.mjs';

const SINCE = {
  units: 1, city: 1, recruit: 1, idle: 1, rewards: 1, commander: 1, home: 1, arena: 2, exped: 2, tasks: 2,
  shop: 3, pass: 3, relics: 4, talent: 4, ascend: 4, elite: 4, gear: 5, mounts: 5, skins: 5,
};
const WORDS = { 2: /竞技场|远征|任务|段位|签到/, 3: /战令|宝石兑换|基金/, 4: /神器|天赋|突破|精英/, 5: /装备|坐骑|皮肤|孵化|兽蛋/ };
const MONEY = /首充|礼包|月卡|去广告|限时特惠|本周特惠|补给包|卡包|基金|至尊|进阶战令|付费|购买|双倍宝石|买|[$€£¥￥₽]|USD|YAN/;
/** Said without money: an achievement's name, and what the expedition sells for its medals. */
const FREE = /招兵买马|^exped\.shop: 购买$/;
/** The card about a good says what it is for in the whole game, whatever the level (GoodsInfo.ts). */
const CARD = /^.+ > info: /;
/** What the full save has to lead to, by the level it comes with. */
const REACHED = {
  1: ['commander', 'commander.frames', 'home.career', 'recruit', 'recruit.odds', 'units.page', 'city.building', 'idle'],
  2: ['arena', 'arena.road', 'arena.match', 'exped', 'exped.shop', 'tasks', 'tasks.checkin', 'tasks.achievements'],
  3: ['pass', 'pass.season'],
  4: ['relics', 'relics.page', 'talent'],
  5: ['gear', 'gear.forge', 'gear.reroll', 'mounts', 'mounts.eggs', 'skins', 'skins.sets'],
};
const LAST = 5;

const run = new Run('sweep'), full = run.full(), report = [];
// everything reached, nothing paid for
delete full.meta.pay;
if (full.meta.pass) full.meta.pass.tier = 0;
const SAVES = {
  full,
  new: { tutorialDone: true, stages: [1] },
  // on the way: level 10, the third chapter; some systems open, the next one behind its lock
  mid: { tutorialDone: true, wins: 40, stages: new Array(18).fill(7), meta: { xp: 560, crowns: 3000, gems: 200 } },
};

async function sweep(who, level) {
  const name = `${who} save at ?meta=${level}`;
  const w = new Walk({ name: `${who}-${level}`, root: run.root, out: run.out, save: SAVES[who] });
  try {
    await w.open();
    await w.chrome.beforeLoad(CRAWL);
    await w.load(`?lang=zh&meta=${level}`);
    if ((await w.eval('Hexfront.game.state')) !== 'menu') throw new Error('not on the home');
    await w.eval('Hexfront.game.meta.home.stack.closeAll()');
    if (arg('shots')) {
      for (const page of ['battle', 'shop', 'units', 'city', 'adventure']) {
        await w.eval(`document.querySelector('[data-page="${page}"]').click()`);
        await w.shot(page);
      }
    }
    const r = await w.eval('HexCrawl.run()');
    const places = [...Object.entries(r.pages).map(([k, v]) => [`page ${k}`, v.words]), ...Object.entries(r.panels).map(([k, v]) => [k, v.words]), ...Object.entries(r.popups)];
    const find = (re) => places.flatMap(([at, words]) => [...new Set(words.filter((x) => re.test(x)))].map((x) => `${at}: ${x}`));
    const panels = Object.keys(r.panels), late = (id) => SINCE[id.split('.')[0]] > level;
    const later = Object.entries(WORDS).filter(([l]) => Number(l) > level).flatMap(([, re]) => find(re)).filter((x) => !CARD.test(x));
    const money = find(MONEY).filter((x) => !FREE.test(x));
    for (const id of panels.filter(late)) run.fault(name, `panel ${id} is of a later level (a button in ${r.panels[id].from} opens it)`);
    for (const id of r.pages.battle.entries.filter(late)) run.fault(name, `entry ${id} on the battle page is of a later level`);
    for (const x of later) run.fault(name, `a later level's word on ${x}`);
    for (const x of money) run.fault(name, `a word of money where nothing is sold, on ${x}`);
    for (const id of r.stuck) run.fault(name, `panel ${id} did not come up`);
    for (const [page, p] of Object.entries(r.pages)) if (!p.locked && p.at !== page) run.fault(name, `page ${page} did not come up`);
    if (who === 'full') {
      for (const [from, ids] of Object.entries(REACHED)) {
        if (Number(from) <= level) for (const id of ids.filter((x) => !panels.includes(x))) run.fault(name, `no button leads to panel ${id}`);
      }
      for (const [from, re] of Object.entries(WORDS)) if (Number(from) <= level && !find(re).length) run.fault(name, `none of the words ${re} anywhere`);
    }
    w.note(name, { presses: r.presses, locked: Object.keys(r.pages).filter((k) => r.pages[k].locked), entries: r.pages.battle.entries, panels, left: r.left.map((x) => `${x.from} -> ${x.state}: ${x.by}`) });
    report.push({ who, level, ...r });
  } catch (e) {
    run.fault(name, `stopped: ${e.message}`);
    await w.shot('stopped').catch(() => {});
  } finally {
    for (const e of w.errors) run.fault(name, `page error: ${e}`);
    await w.close();
  }
}

const list = (name, std) => arg(name, std).split(',');
const levels = list('levels', '1,2,3,4,5').map(Number), jobs = [];
for (const who of list('saves', 'full,new,mid')) {
  for (const level of levels) if (who !== 'mid' || level === LAST) jobs.push(() => sweep(who, level));
}
await several(jobs, Number(arg('jobs', 2)));
writeFileSync(join(run.out, 'sweep.json'), JSON.stringify(report, null, 1));
run.end();
