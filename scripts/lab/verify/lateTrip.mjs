// The steps of what opens after level 12: a breakthrough, the hard and the elite stages by the map's
// tabs, the mounts from the egg to the saddle, and another day. The same rule as in trip.mjs: the
// page's own buttons, nothing given.

import { sleep } from '../../cdp.mjs';
import { HUB, STACK, Trip } from './trip.mjs';

export class LateTrip extends Trip {
  /** Days the page's clock has been put on. */
  days = 0;

  /** The same browser a day later: the page is loaded anew with its clock a day on. The save is not
   *  touched; the clock is the one thing here that is not as a player has it. */
  async nextDay() {
    await this.home();
    await this.w.chrome.beforeLoad('{ const now = Date.now.bind(Date); Date.now = () => now() + 86400000; }');
    await this.w.load('?lang=zh');
    this.days++;
    this.w.note('another day', { days: this.days, day: await this.w.eval(`${HUB}.clock.dayKey`) });
  }

  /** How far the late systems are. */
  far() {
    return this.w.eval(`(() => { const g = Hexfront.game, m = g.save.meta, h = g.hub, a = h.registry.get('ascend');
      return { lv: h.gate.open('mounts') ? 18 : 0, hard: [...g.save.hard], elite: [...m.elite.goals], ascend: [...m.ascend], breakcards: [...m.breakcards], eggs: m.eggs, mounts: structuredClone(m.mounts),
        ready: m.unitLv.findIndex((_, u) => a.ready(u)), castle: h.power() }; })()`);
  }

  /** A stage by the map: `mode` is its tab ('modeHard', 'modeElite'), `id` counts from 0. */
  async stage(mode, id, label = '') {
    await this.home('adventure');
    if (mode === 'modeElite') await this.w.tap('#meta .m-stage button', '精英');
    else await this.w.tap('#meta .m-stage button', '战役');
    await this.w.until('Hexfront.game.state === "campaign" || !document.querySelector("#campaign").classList.contains("hidden")');
    await this.w.tap(`#${mode}`);
    for (let i = 0; i < 6; i++) {
      const ch = await this.w.eval('Hexfront.game.chapter');
      if (ch === Math.floor(id / 7)) break;
      await this.w.tap(ch > Math.floor(id / 7) ? '#chPrev' : '#chNext');
    }
    if (label) await this.w.shot(`${label}-map`);
    await this.w.press(`HexPlayer.see('#stageGrid .stage')[${id % 7}]`, `${mode} ${id}`);
    await this.w.until('Hexfront.game.state === "brief"');
    await sleep(400);
    if (label) await this.w.shot(`${label}-brief`);
    const brief = await this.w.eval(`document.querySelector('#brief').innerText.replace(/\\s+/g, ' ').slice(0, 400)`);
    await this.w.tap('#briefGo');
    const r = await this.play(`${mode} ${id}`, label);
    this.w.note('stage brief', { brief });
    return r;
  }

  /** The breakthrough that troop `u` is ready for, on its own page. */
  async ascend(u, label = '') {
    const state = () => this.w.eval(`({ power: ${HUB}.power(), tier: ${HUB}.registry.get('ascend').done(${u}), cards: ${HUB}.save.meta.breakcards[${u}], crowns: ${HUB}.save.meta.crowns, trait: ${HUB}.loadout.compile(${HUB}.save, 'quick').trait ?? null })`);
    await this.home('units');
    await this.w.press(`HexPlayer.see('#meta .m-stage .m-cell')[${u}]`, `troop ${u}`);
    await this.w.until(`${STACK}.top?.id === "units.page"`);
    const before = await state();
    if (label) await this.w.shot(`${label}-before`);
    await this.w.press(`[...${STACK}.top.frame.el.querySelectorAll('.m-foot .btn')].find((b) => b.textContent.includes('突破'))`, 'break through');
    await this.w.until(`${STACK}.top?.id === "ascend"`);
    await sleep(900);
    if (label) await this.w.shot(`${label}-made`);
    const after = await state();
    this.w.note('breakthrough', { u, before, after, says: await this.w.eval(`${STACK}.top.frame.el.innerText.replace(/\\s+/g, ' ')`) });
    if (after.tier !== before.tier + 1 || after.power <= before.power) throw new Error('the breakthrough brought nothing');
    await this.home();
  }

  /** The stable from nothing: the first eggs laid and waited out, two of a grade made one, the best
   *  taken into the saddle. */
  async mounts() {
    const { w } = this, count = () => w.eval(`${HUB}.registry.get('mounts').stable().taken.length`);
    const nests = () => w.eval(`${HUB}.registry.get('mounts').nests().map((n) => ({ egg: n.egg, ready: n.ready, left: n.left, opensAt: n.opensAt }))`);
    await this.home('city');
    await w.shot('mounts-entry');
    await w.tap('#meta .m-stage button', '坐骑');
    await w.until(`${STACK}.top?.id === "mounts"`);
    await w.shot('mounts-empty');
    await w.tap('#meta .m-foot .btn', '蛋巢');
    await w.until(`${STACK}.top?.id === "mounts.eggs"`);
    w.note('eggs', { eggs: await w.eval(`${HUB}.save.meta.eggs`), nests: await nests() });
    for (let i = 0; i < 40 && (await count()) < 3; i++) {
      if (await w.has('#meta .m-mounts-nest .btn', '放蛋') && (await w.eval(`${HUB}.save.meta.eggs`))) {
        await w.tap('#meta .m-mounts-nest .btn', '放蛋');
        if (i < 3) await w.shot('mounts-laid');
      } else if (await w.has('#meta .m-mounts-nest .btn', '孵出')) {
        await w.tap('#meta .m-mounts-nest .btn', '孵出');
        await w.shot('mounts-hatched');
      } else await sleep(5000);
    }
    const hatched = await w.eval(`structuredClone(${HUB}.save.meta.mounts)`);
    w.note('hatched', { mounts: hatched, nests: await nests() });
    if ((await count()) < 3) throw new Error('the first eggs did not hatch');
    await w.eval(`${STACK}.close()`);
    await w.until(`${STACK}.top?.id === "mounts"`);
    const taken = await w.eval(`[...${HUB}.registry.get('mounts').stable().taken]`), cell = (i) => `HexPlayer.see('#meta .m-mounts-grid .m-mounts-cell')[${i}]`;
    await w.press(cell(taken[0]), 'a mount');
    await w.shot('mounts-held');
    await w.press(cell(taken[1]), 'its mate');
    await sleep(600);
    await w.shot('mounts-merged');
    const before = await w.eval(`${HUB}.power()`), left = await count();
    await w.tap('#meta .m-foot .btn', '最佳出战');
    await sleep(600);
    await w.shot('mounts-best');
    const after = await w.eval(`${HUB}.power()`);
    w.note('mounts', { left, power: [before, after], stable: await w.eval(`structuredClone(${HUB}.save.meta.mounts)`), card: await w.eval(`document.querySelector('#meta .m-mounts-card').innerText.replace(/\\s+/g, ' ')`) });
    if (left !== 2) throw new Error('two of a grade did not become one');
    if (after <= before && !(await w.eval(`${HUB}.registry.get('mounts').stable().team().some((p) => p >= 0)`))) throw new Error('nobody rides');
    await this.home();
  }
}
