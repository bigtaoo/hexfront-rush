// What a player does with the built game, step by step, each by the page's own buttons: play the match
// that is on, take its card, go home, raise a troop, the next stage, an arena match, the day's
// expedition. The walks that play from an empty browser are made of these (loop.mjs, late.mjs).

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sleep } from '../../cdp.mjs';

export const STACK = 'Hexfront.game.meta.home.stack', HUB = 'Hexfront.game.hub';

export class Trip {
  /** `w`: an opened Walk; `skill`: how often the player thinks (player.mjs `choose`). */
  constructor(w, skill = 1) {
    this.w = w;
    this.skill = skill;
    /** Matches played, troops raised. */
    this.played = 0;
    this.raised = 0;
    /** The panels that came up by themselves, and what the guide has said: each noted once. */
    this.met = new Set();
    this.told = new Set();
  }

  /** Where the player stands. */
  now() {
    return this.w.eval(`(() => { const g = Hexfront.game, m = g.save.meta, h = g.hub;
    return { power: h.power(), foe: h.gate.open('arena') ? h.registry.get('arena').rival().power : null, xp: m.xp, crowns: m.crowns, plans: m.plans, gems: m.gems,
      cards: [...m.cards], unitLv: [...m.unitLv], stages: [...g.save.stages], arena: { rank: m.arena.rank, pts: m.arena.pts }, exped: structuredClone(m.exped), gear: m.gear.items.length, open: h.gate.opened() }; })()`);
  }

  top() {
    return this.w.eval(`${STACK}.top?.id ?? null`);
  }

  async keep(step) {
    writeFileSync(join(this.w.out, `save-${step}.json`), JSON.stringify(await this.w.save()));
  }

  /** Turns the card of the panel that is up (the rewards' or the expedition's) and closes it. */
  async turn(label) {
    await sleep(500);
    if (label) await this.w.shot(`${label}-cards`);
    await this.w.tap('#meta .m-flip');
    await sleep(1500);
    const words = await this.w.eval(`${STACK}.top.frame.el.innerText.replace(/\\s+/g, ' ')`);
    if (label) await this.w.shot(`${label}-turned`);
    const id = await this.top();
    await this.w.tap('#meta .m-foot .btn:not(.m-rewards-gone):not(.m-exped-gone):not(.hidden)', '确定').catch(() => this.w.tap('#meta .m-foot .btn', '好'));
    await this.w.until(`${STACK}.top?.id !== ${JSON.stringify(id)}`);
    return words;
  }

  /** Plays the match that is on, takes the results' card and goes back to the menu. */
  async play(what, label) {
    await this.w.until('Hexfront.game.state === "match"');
    this.played++;
    const set = await this.w.eval(`(() => { const g = Hexfront.game, c = g.eng.config, b = g.eng.remnants.castleOf(1), side = (s) => ({ hp: s.unitHp, atk: s.unitAtk, castle: s.castle, income: s.income, skill: s.skill, style: s.style, trait: s.trait });
      return { match: g.match, me: side(c.blue), foe: side(c.red), rival: g.launch.rival?.power ?? null, castleHp: b && [b.hp, b.maxhp] }; })()`);
    if (label) await this.w.shot(`${label}-start`);
    const r = await this.w.match({ skill: this.skill });
    await this.w.until('!document.querySelector("#result[data-revealing]")', 30000);
    await sleep(600);
    if (label) await this.w.shot(`${label}-result`);
    let card = null;
    if (await this.w.has('.m-rewards-cards.ready')) {
      // the cards lay themselves out over the results; put away or not come yet, the strip's button does it
      if ((await this.top()) !== 'rewards.flip') await this.w.tap('.m-rewards-cards.ready');
      await this.w.until(`${STACK}.top?.id === "rewards.flip"`);
      card = await this.turn(label);
    }
    this.w.note(what, { ...r, ...set, card });
    await this.w.tap('#menuBtn');
    await this.w.until('Hexfront.game.state === "menu"');
    await sleep(600);
    return { ...r, ...set };
  }

  /** Back on the home with nothing over it; what had come up by itself is noted once each. */
  async home(page = 'battle') {
    for (let i = 0; i < 8; i++) {
      const id = await this.top();
      if (!id) break;
      if (!this.met.has(id)) {
        this.met.add(id);
        this.w.note('came up by itself', { id });
        await this.w.shot(`panel-${id}`);
      }
      if (id === 'exped.buffs') await this.turn();
      else await this.w.eval(`${STACK}.close()`);
      await sleep(500);
    }
    await this.w.tap(`#meta .m-page[data-page="${page}"]`);
    await this.guide();
  }

  /** The one-time guide, where one is still to come: what it says and what its ring is round, once each. */
  async guide() {
    if ((await this.w.eval(`Object.keys(${HUB}.save.meta.seen).filter((k) => k.startsWith('home.')).length`)) >= 7 && this.told.size) return;
    await sleep(900);
    const g = await this.w.eval(`(() => { const s = document.querySelector('.m-home-say'), r = document.querySelector('.m-home-ring')?.getBoundingClientRect(); if (!s) return null;
      const at = document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2).map((e) => e.closest('button')).find(Boolean);
      return { says: s.textContent, on: ${STACK}.top?.id ?? 'page', at: at?.textContent.trim() || at?.className || null }; })()`);
    if (!g || this.told.has(g.says)) return;
    this.told.add(g.says);
    this.w.note('guide', { ...g, crowns: (await this.now()).crowns, dots: await this.w.eval(`[...document.querySelectorAll('#meta .m-page')].map((p) => p.textContent.trim())`) });
    await this.w.shot(`guide-${this.told.size}`);
  }

  /** Raises every troop that can be raised, by its own panel; the first time with pictures. */
  async raise() {
    const ready = () => this.w.eval(`${HUB}.save.meta.unitLv.findIndex((_, u) => ${HUB}.registry.get('units').ready(u))`);
    if (!(await this.w.eval(`${HUB}.gate.open('units')`)) || (await ready()) < 0) return;
    await this.home('units');
    for (let u = await ready(), i = 0; u >= 0 && i < 12; u = await ready(), i++) {
      const before = await this.now(), pics = this.raised++ === 0;
      await this.w.press(`HexPlayer.see('#meta .m-stage .m-cell')[${u}]`, `troop ${u}`);
      await this.w.until(`${STACK}.top?.id === "units.page"`);
      await sleep(400);
      const says = await this.w.eval(`${STACK}.top.frame.el.querySelector('.m-units-nums').innerText.replace(/\\s+/g, ' ')`);
      if (pics) await this.w.shot('raise-before');
      await this.guide();
      await this.w.press(`[...${STACK}.top.frame.el.querySelectorAll('.m-foot .btn')].find((b) => !b.disabled)`, 'raise');
      await sleep(900);
      if (pics) await this.w.shot('raise-after');
      const after = await this.now();
      this.w.note('raised', { u, lv: [before.unitLv[u], after.unitLv[u]], power: [before.power, after.power], arenaFoe: [before.foe, after.foe], crowns: [before.crowns, after.crowns], says });
      if (after.unitLv[u] !== before.unitLv[u] + 1) throw new Error(`troop ${u} was not raised`);
      await this.home('units');
    }
    await this.home();
  }

  /** The next stage of the campaign by the home's own button. */
  async campaign(label) {
    await this.home();
    await this.w.tap('#meta .m-foot .btn', '继续');
    await this.w.until('Hexfront.game.state === "brief"');
    await sleep(400);
    const brief = await this.w.eval(`(document.querySelector('#brief') ?? document.querySelector('#briefGo').closest('.panel, .screen, section, div')).innerText.replace(/\\s+/g, ' ').slice(0, 260)`);
    if (label) await this.w.shot(`${label}-brief`);
    await this.w.tap('#briefGo');
    const r = await this.play('stage', label);
    this.w.note('stage brief', { brief });
    return r;
  }

  async arena(label) {
    await this.home();
    await this.w.tap('#meta .m-home-play');
    await this.w.until(`${STACK}.top?.id === "arena"`);
    if (label) await this.w.shot(`${label}-page`);
    await this.w.tap('#meta .m-foot .btn', '战斗').catch(() => this.w.eval(`${STACK}.top.frame.el.querySelector('.m-foot .btn').click()`));
    await this.w.until(`${STACK}.top?.id === "arena.vs"`, 20000);
    await sleep(500);
    const vs = await this.w.eval(`${STACK}.top.frame.el.querySelector('.m-arena-vs').innerText.replace(/\\s+/g, ' ')`);
    if (label) await this.w.shot(`${label}-versus`);
    await this.w.press(`${STACK}.top.frame.el.querySelector('.m-foot .btn')`, 'arena go');
    const r = await this.play('arena', label);
    const s = await this.now();
    this.w.note('arena after', { vs, ...s.arena, power: s.power, next: s.foe });
    return r;
  }

  /** The day's run, fight after fight, to its end; gives the fights. `pics`: what its pictures are
   *  called, '' for none. */
  async expedition(pics = 'exped') {
    const runs = [];
    for (let i = 0; i < 5; i++) {
      if ((await this.top()) !== 'exped') {
        await this.home('adventure');
        await this.w.tap('#meta .m-stage button', '远征');
        await this.w.until(`${STACK}.top?.id?.startsWith('exped')`);
      }
      // the card a fight won brought lies over the panel, and comes up a moment after it
      await sleep(900);
      if ((await this.top()) === 'exped.buffs') {
        const buff = await this.turn(pics && `${pics}-${i}-buff`);
        const kept = await this.w.eval(`structuredClone(${HUB}.save.meta.exped)`);
        if (runs.length) Object.assign(runs.at(-1), { withBuff: kept.castle, buffs: kept.buffs });
        this.w.note('buff', { buff, castle: kept.castle, buffs: kept.buffs });
        await this.w.until(`${STACK}.top?.id === "exped"`);
      }
      await sleep(500);
      const run = await this.w.eval(`structuredClone(${HUB}.registry.get('exped').run())`);
      if (run.over || run.step >= 5) break;
      const panel = await this.w.eval(`(() => { const s = ${HUB}.registry.get('exped'), m = ${STACK}.top.frame.el.querySelector('.m-row.me')?.getBoundingClientRect(), foot = ${STACK}.top.frame.el.querySelector('.m-foot').getBoundingClientRect();
        return { own: ${HUB}.power(), foe: s.foePower(${run.step}), next: m && [Math.round(m.top), Math.round(m.bottom)], foot: Math.round(foot.top) }; })()`);
      if (pics) await this.w.shot(`${pics}-${i + 1}-panel`);
      await this.w.press(`${STACK}.top.frame.el.querySelector('.m-foot [data-main]')`, 'exped go');
      const r = await this.play(`expedition fight ${i + 1}`, pics && `${pics}-${i + 1}`);
      const after = await this.w.eval(`structuredClone(${HUB}.save.meta.exped)`);
      runs.push({ ...panel, before: run.castle, began: r.me.castle, ended: r.castle, won: r.won, after: after.castle, over: after.over });
      this.w.note('expedition after', runs.at(-1));
      if (!r.won) break;
    }
    if (pics) await this.w.shot(`${pics}-end`);
    this.w.note('expedition run', { runs });
    return runs;
  }
}
