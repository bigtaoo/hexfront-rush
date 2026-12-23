// The whole loop, played for real from an empty browser (META-FIX-PLAN.md 2.10, point 3): the
// tutorial, the card turned after it, a troop raised, the campaign to the arena, an arena match, a
// day's expedition with the castle worn as the fights left it, and the first gear. Nothing is made
// up: every match runs to its own end, nothing is given, every step is a tap on the page's buttons.
//
//   node scripts/lab/verify/loop.mjs --root=<dist> --out=<folder> [--port=5223] [--debug=9460]
//     [--skill=1] [--most=140] [--save=<save.json to go on from>]
//
// Writes loop.json (every step with its numbers), loop-NN-*.png and save-<step>.json.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sleep } from '../../cdp.mjs';
import { Walk, arg } from './walk.mjs';

const out = arg('out'), skill = Number(arg('skill', 1)), most = Number(arg('most', 140)), from = arg('save');
const w = await new Walk({
  name: 'loop', port: Number(arg('port', 5223)), debug: Number(arg('debug', 9460)), root: arg('root'), out,
  save: from && JSON.parse(readFileSync(from, 'utf8')),
}).open();
const STACK = 'Hexfront.game.meta.home.stack', HUB = 'Hexfront.game.hub';
let played = 0;

/** Where the player stands. */
const now = () => w.eval(`(() => { const g = Hexfront.game, m = g.save.meta, h = g.hub;
  return { power: h.power(), foe: h.gate.open('arena') ? h.registry.get('arena').rival().power : null, xp: m.xp, crowns: m.crowns, plans: m.plans, gems: m.gems,
    cards: [...m.cards], unitLv: [...m.unitLv], stages: [...g.save.stages], arena: { rank: m.arena.rank, pts: m.arena.pts }, exped: structuredClone(m.exped), gear: m.gear.items.length, open: h.gate.opened() }; })()`);
const top = () => w.eval(`${STACK}.top?.id ?? null`);
const keep = async (step) => writeFileSync(join(out, `save-${step}.json`), JSON.stringify(await w.save()));

/** Turns the card of the panel that is up (the rewards' or the expedition's) and closes it. */
async function turn(label) {
  await sleep(500);
  if (label) await w.shot(`${label}-cards`);
  await w.tap('#meta .m-flip');
  await sleep(1500);
  const words = await w.eval(`${STACK}.top.frame.el.innerText.replace(/\\s+/g, ' ')`);
  if (label) await w.shot(`${label}-turned`);
  const id = await top();
  await w.tap('#meta .m-foot .btn:not(.m-rewards-gone):not(.m-exped-gone):not(.hidden)', '确定').catch(() => w.tap('#meta .m-foot .btn', '好'));
  await w.until(`${STACK}.top?.id !== ${JSON.stringify(id)}`);
  return words;
}

/** Plays the match that is on, takes the results' card and goes back to the menu. */
async function play(what, label) {
  await w.until('Hexfront.game.state === "match"');
  played++;
  const set = await w.eval(`(() => { const g = Hexfront.game, c = g.eng.config, b = g.eng.remnants.castleOf(1), side = (s) => ({ hp: s.unitHp, atk: s.unitAtk, castle: s.castle, income: s.income, skill: s.skill, style: s.style });
    return { match: g.match, me: side(c.blue), foe: side(c.red), rival: g.launch.rival?.power ?? null, castleHp: b && [b.hp, b.maxhp] }; })()`);
  if (label) await w.shot(`${label}-start`);
  const r = await w.match({ skill });
  await w.until('!document.querySelector("#result[data-revealing]")', 30000);
  await sleep(600);
  if (label) await w.shot(`${label}-result`);
  let card = null;
  if (await w.has('.m-rewards-cards.ready')) {
    await w.tap('.m-rewards-cards.ready');
    await w.until(`${STACK}.top?.id === "rewards.flip"`);
    card = await turn(label);
  }
  w.note(what, { ...r, ...set, card });
  await w.tap('#menuBtn');
  await w.until('Hexfront.game.state === "menu"');
  await sleep(600);
  return r;
}

/** Back on the home with nothing over it; what had come up by itself is noted once each. */
const met = new Set();
async function home(page = 'battle') {
  for (let i = 0; i < 8; i++) {
    const id = await top();
    if (!id) break;
    if (!met.has(id)) {
      met.add(id);
      w.note('came up by itself', { id });
      await w.shot(`panel-${id}`);
    }
    if (id === 'exped.buffs') await turn();
    else await w.eval(`${STACK}.close()`);
    await sleep(500);
  }
  await w.tap(`#meta .m-page[data-page="${page}"]`);
}

/** Raises every troop that can be raised, by its own panel; the first time with pictures. */
let raised = 0;
async function raise() {
  const ready = () => w.eval(`${HUB}.save.meta.unitLv.findIndex((_, u) => ${HUB}.registry.get('units').ready(u))`);
  if (!(await w.eval(`${HUB}.gate.open('units')`)) || (await ready()) < 0) return;
  await home('units');
  for (let u = await ready(), i = 0; u >= 0 && i < 12; u = await ready(), i++) {
    const before = await now(), pics = raised++ === 0;
    await w.eval(`HexPlayer.see('#meta .m-page.on .m-cell, #meta .m-cell')[${u}].click()`);
    await w.until(`${STACK}.top?.id === "units.page"`);
    await sleep(400);
    const says = await w.eval(`${STACK}.top.frame.el.querySelector('.m-units-nums').innerText.replace(/\\s+/g, ' ')`);
    if (pics) await w.shot('raise-before');
    await w.eval(`[...${STACK}.top.frame.el.querySelectorAll('.m-foot .btn')].find((b) => !b.disabled).click()`);
    await sleep(900);
    if (pics) await w.shot('raise-after');
    const after = await now();
    w.note('raised', { u, lv: [before.unitLv[u], after.unitLv[u]], power: [before.power, after.power], arenaFoe: [before.foe, after.foe], crowns: [before.crowns, after.crowns], says });
    if (after.unitLv[u] !== before.unitLv[u] + 1) throw new Error(`troop ${u} was not raised`);
    await home('units');
  }
  await home();
}

/** The next stage of the campaign by the home's own button. */
async function campaign(label) {
  await home();
  await w.tap('#meta .m-foot .btn', '继续');
  await w.until('Hexfront.game.state === "brief"');
  await sleep(400);
  const brief = await w.eval(`(document.querySelector('#brief') ?? document.querySelector('#briefGo').closest('.panel, .screen, section, div')).innerText.replace(/\\s+/g, ' ').slice(0, 260)`);
  if (label) await w.shot(`${label}-brief`);
  await w.tap('#briefGo');
  const r = await play('stage', label);
  w.note('stage brief', { brief });
  return r;
}

async function arena(label) {
  await home();
  await w.tap('#meta .m-home-play');
  await w.until(`${STACK}.top?.id === "arena"`);
  if (label) await w.shot(`${label}-page`);
  await w.tap('#meta .m-foot .btn', '战斗').catch(() => w.eval(`${STACK}.top.frame.el.querySelector('.m-foot .btn').click()`));
  await w.until(`${STACK}.top?.id === "arena.vs"`, 20000);
  await sleep(500);
  const vs = await w.eval(`${STACK}.top.frame.el.querySelector('.m-arena-vs').innerText.replace(/\\s+/g, ' ')`);
  if (label) await w.shot(`${label}-versus`);
  await w.eval(`${STACK}.top.frame.el.querySelector('.m-foot .btn').click()`);
  const r = await play('arena', label);
  const s = await now();
  w.note('arena after', { vs, ...s.arena, power: s.power, next: s.foe });
  return r;
}

/** The day's run, fight after fight, to its end. */
async function expedition() {
  const runs = [];
  for (let i = 0; i < 5; i++) {
    if ((await top()) !== 'exped') {
      await home('adventure');
      await w.eval(`${STACK}.open('exped')`);
      await w.until(`${STACK}.top?.id === "exped"`);
    }
    await sleep(500);
    const run = await w.eval(`structuredClone(${HUB}.registry.get('exped').run())`);
    if (run.over || run.step >= 5) break;
    await w.shot(`exped-${i + 1}-panel`);
    await w.eval(`${STACK}.top.frame.el.querySelector('.m-foot [data-main]').click()`);
    const r = await play(`expedition fight ${i + 1}`, `exped-${i + 1}`);
    const after = await w.eval(`structuredClone(${HUB}.save.meta.exped)`);
    // a fight won lays its cards out by itself on the panel under the results
    await sleep(900);
    let buff = null;
    if ((await top()) === 'exped.buffs') buff = await turn(`exped-${i + 1}-buff`);
    const kept = await w.eval(`structuredClone(${HUB}.save.meta.exped)`);
    runs.push({ before: run.castle, ended: r.castle, won: r.won, after: after.castle, withBuff: kept.castle, buffs: kept.buffs });
    w.note('expedition after', { ...runs.at(-1), buff, top: await top() });
    if (!r.won) break;
  }
  await w.shot('exped-end');
  w.note('expedition run', { runs });
}

try {
  await w.load('?lang=zh');
  await w.shot('first-open');
  if (!from) {
    w.note('first visit', { state: await w.eval('Hexfront.game.state'), power: await w.eval(`${HUB}.power()`) });
    if ((await w.eval('Hexfront.game.state')) !== 'match') await w.tap('#playBtn');
    await play('tutorial', 'tutorial');
    await w.shot('home-after-tutorial');
    w.note('after the tutorial', await now());
  }
  await raise();
  const done = { arena: false, exped: false };
  let losses = 0;
  while (played < most) {
    const s = await now(), open = new Set(s.open);
    if (open.has('exped') && !done.exped) {
      await keep('exped');
      await w.shot('home-exped-open');
      await expedition();
      done.exped = true;
      w.note('after the expedition', await now());
    } else if (open.has('arena') && !done.arena) {
      await keep('arena');
      await w.shot('home-arena-open');
      await arena('arena');
      done.arena = true;
    } else if (open.has('gear')) {
      if (s.gear) break;
      await keep('gear');
      const r = await arena(done.gear ? '' : 'gear');
      done.gear = true;
      const after = await now();
      w.note('gear', { won: r.won, gear: after.gear, items: await w.eval(`structuredClone(${HUB}.save.meta.gear.items)`) });
      if (after.gear) {
        await home('units');
        await w.shot('gear-units');
        await w.eval(`${STACK}.open('gear')`);
        await sleep(900);
        await w.shot('gear-panel');
      }
    } else if (open.has('arena') && (losses > 1 || played % 2)) {
      losses = 0;
      await arena('');
    } else {
      const won = (await campaign(played < 3 ? `stage-${played}` : '')).won;
      losses = won ? 0 : losses + 1;
    }
    await raise();
  }
  w.note('end', { played, ...(await now()) });
  await keep('end');
} catch (e) {
  w.note('stopped', { error: String(e), state: await w.eval('Hexfront?.game?.state').catch(() => null), top: await top().catch(() => null) });
  await w.shot('stopped').catch(() => {});
  process.exitCode = 1;
} finally {
  await w.close();
}
