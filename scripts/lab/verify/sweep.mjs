// The home at every META_LEVEL, and the shop where nothing is sold (META-FIX-PLAN.md 2.10, points 4
// and 5): a save that has everything (nothing of it bought) and an untouched one, each at ?meta=1..5
// of the built web version. Written down: the pages, the entries, the panels a button leads to, and
// every word of a system of a later phase or of something for money. Reads are the script's; whether
// a word is a leak is the reader's to say (sweep.json has all of them with where they stood).
//
//   node scripts/lab/verify/sweep.mjs --root=<dist> --full=<full.json> --out=<folder>
//     [--port=5222] [--debug=9430] [--levels=1,2,3,4,5]

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sleep } from '../../cdp.mjs';
import { CRAWL } from './crawl.mjs';
import { Walk, arg } from './walk.mjs';

const SINCE = {
  units: 1, city: 1, recruit: 1, idle: 1, rewards: 1, commander: 1, home: 1, arena: 2, exped: 2, tasks: 2,
  shop: 3, pass: 3, relics: 4, talent: 4, ascend: 4, elite: 4, gear: 5, mounts: 5, skins: 5,
};
const WORDS = { 2: /竞技场|远征|任务|段位|签到/, 3: /战令|宝石兑换|基金/, 4: /神器|天赋|突破|精英/, 5: /装备|坐骑|皮肤|孵化|兽蛋/ };
const MONEY = /首充|礼包|月卡|去广告|限时特惠|本周特惠|补给包|卡包|基金|至尊|进阶战令|付费|购买|双倍宝石|买|[$€£¥￥₽]|USD|YAN/;

const out = arg('out'), full = JSON.parse(readFileSync(arg('full'), 'utf8'));
// everything reached, nothing paid for
delete full.meta.pay;
if (full.meta.pass) full.meta.pass.tier = 0;
const report = [];
// a port of its own each: a Chrome that is closing holds on to its last one a while
let debug = Number(arg('debug', 9430));
for (const [who, save] of [['full', full], ['new', { tutorialDone: true, stages: [1] }]]) {
  for (const level of arg('levels', '1,2,3,4,5').split(',').map(Number)) {
    const w = await new Walk({ name: `${who}-${level}`, port: Number(arg('port', 5222)), debug: debug++, root: arg('root'), out, save }).open();
    try {
      await w.chrome.beforeLoad(CRAWL);
      await w.load(`?lang=zh&meta=${level}`);
      if ((await w.eval('Hexfront.game.state')) !== 'menu') throw new Error('not on the home');
      await w.eval('Hexfront.game.meta.home.stack.closeAll()');
      await sleep(700);
      for (const page of ['battle', 'shop', 'units', 'city', 'adventure']) {
        await w.eval(`document.querySelector('[data-page="${page}"]').click()`);
        await w.shot(page);
      }
      const r = await w.eval('HexCrawl.run()');
      const places = [...Object.entries(r.pages).map(([k, v]) => [`page ${k}`, v.words]), ...Object.entries(r.panels).map(([k, v]) => [k, v.words])];
      const find = (re) => places.flatMap(([at, words]) => [...new Set(words.filter((x) => re.test(x)))].map((x) => `${at}: ${x}`));
      const early = Object.keys(r.panels).filter((id) => SINCE[id.split('.')[0]] > level);
      const later = Object.entries(WORDS).filter(([l]) => Number(l) > level).flatMap(([, re]) => find(re));
      w.note(`${who} at ${level}`, {
        locked: Object.entries(r.pages).filter(([, p]) => p.locked).map(([k]) => k), entries: r.pages.battle.entries,
        cards: r.pages.adventure.cards, panels: Object.keys(r.panels), early, later, money: find(MONEY), left: r.left,
        moneyAnywhere: [...new Set(r.all.match(new RegExp(`.{0,14}(?:${MONEY.source}).{0,14}`, 'g')) ?? [])],
      });
      report.push({ who, level, ...r, all: undefined });
    } catch (e) {
      w.note('stopped', { error: String(e) });
      await w.shot('stopped').catch(() => {});
      process.exitCode = 1;
    } finally {
      await w.close();
    }
  }
}
writeFileSync(join(out, 'sweep.json'), JSON.stringify(report, null, 1));
