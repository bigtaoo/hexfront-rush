// What measureReal.mjs opens and how: the saves, and each panel in the states with the most to say.
// `first`, `arg` and `then` run in the page, where measureReal.mjs has put `g` (the game), `hub`, `m`
// (save.meta) and `stack`; no `at`: `first` opens it itself; `then` also has `top` (the panel's frame) and `wait`.
// `part` instead of `at`: a piece of partList.ts, which `first` brings up; it is measured in its own
// element, and `also` (in the page) gives lines of its own.

import { STAGE_COUNT } from '../../../campaign.ts';
import { freshSave } from '../../../save.ts';
import { fullSave } from '../../../../test/fullSave.ts';
import { xpAt } from '../../core/economy/commander.ts';
import { GEAR_SLOTS, UNITS_N } from '../../core/metaState.ts';

const DAY = 86400000;

/** Half way, and of everything something: levels of every sort, red dots, things that are lacking. */
function mid() {
  const s = freshSave(), m = s.meta;
  s.tutorialDone = true;
  s.stages = Array.from({ length: STAGE_COUNT }, (_, i) => (i < 40 ? 7 : i < 48 ? 3 : 0));
  s.hard = Array.from({ length: STAGE_COUNT }, (_, i) => (i < 12 ? 7 : 0));
  Object.assign(s, { wins: 143, losses: 61, dailyWins: 9 });
  Object.assign(m, { salt: 7, welcomed: true, xp: xpAt(34) + 120, crowns: 12480, gems: 1260, tickets: 4, plans: 36, medals: 340, shards: 27, forge: 64, eggs: 3, road: 28, loots: 90 });
  m.unitLv = Array.from({ length: UNITS_N }, (_, u) => 1 + ((u * 4) % 15));
  m.cards = Array.from({ length: UNITS_N }, (_, u) => 7 + u * 23);
  m.breakcards = Array.from({ length: UNITS_N }, (_, u) => u % 3);
  m.build = [14, 11, 9, 12];
  m.ascend = Array.from({ length: UNITS_N }, (_, u) => [0, 1, 3][u % 3]);
  m.relics.lv = { 1: 4, 3: 2, 5: 10 };
  m.relics.worn = [1, 0];
  m.talent = m.talent.map((_, i) => (i % 10 < 4 ? 3 : 0));
  m.talentDay = { day: 0, at: [...m.talent] };
  // every place has something worn, of another grade each; the bag has a better one and a worse
  m.gear.items = Array.from({ length: GEAR_SLOTS * 3 }, (_, i) => ({ uid: i + 1, id: (i % GEAR_SLOTS) + GEAR_SLOTS * ((i + Math.floor(i / GEAR_SLOTS)) % 4), lv: i < GEAR_SLOTS ? 3 : i % 3, seed: 13 * (i + 1), rolls: 0, aff: [], lock: i === 2 }));
  m.gear.worn = [1, 2, 3, 4, 5, 0];
  m.gear.next = m.gear.items.length + 1;
  m.mounts.grid = m.mounts.grid.map((_, i) => (i < 13 ? 1 + ((i * 3) % 8) + 8 * (i % 5) : 0));
  m.mounts.worn = [5, 3, 0];
  m.mounts.n = 21;
  m.mounts.nests = [{ egg: 1, at: Date.now() - DAY, n: 20 }, { egg: 1, at: Date.now(), n: 21 }];
  m.skins.stars = { 0: 2, 2: 1, 6: 3, 8: 5 };
  m.skins.spare = { 0: 1, 2: 4 };
  Object.assign(m.skins, { castle: 1, flag: 7 });
  m.pieces = { 0: 2, 1: 1, 3: 1, 4: 9, 6: 1, 7: 1, 8: 1 };
  Object.assign(m.arena, { rank: 8, pts: 40, peak: 9, best: 10, wins: 44, losses: 31, bestStreak: 6, road: 6 });
  m.stats = { online: 4 };
  return s;
}

/** Done with everything, with goods to spare, and one of each thing bought. */
function full() {
  const s = fullSave(), m = s.meta;
  Object.assign(m, { crowns: 9876543, gems: 123456, tickets: 240, plans: 9999, medals: 9999, shards: 999, forge: 9999, eggs: 99, road: 60 });
  m.cards = m.cards.map(() => 999);
  Object.assign(m.arena, { rank: 15, pts: 1240, peak: 15, best: 15, wins: 900, losses: 210, bestStreak: 31 });
  Object.assign(m.pay, { first: true, noAds: true, funds: 3, card: Math.floor(Date.now() / DAY) + 29, cents: 9999 });
  Object.assign(m.pass, { tier: 2 });
  return s;
}

/** The first evening: the tutorial done, one stage won, everything else still to come. */
function early() {
  const s = freshSave();
  s.tutorialDone = true;
  s.stages = Array.from({ length: STAGE_COUNT }, (_, i) => (i < 1 ? 3 : 0));
  s.wins = 1;
  Object.assign(s.meta, { salt: 7, welcomed: true, crowns: 120, gems: 60 });
  return s;
}

export const SAVES = { early, mid, full };

const each = (at, args, more = {}) => args.map((a) => ({ at, as: `${at}.${String(a).replace(/\W/g, '')}`, arg: JSON.stringify(a), ...more }));

/** The results of a match begun a moment before; `how`: what brings them up, with `res` and `won`. The
 *  cards to turn come over them by themselves and are a panel (rewards.flip). */
const results = (match, won, how = 'g.showResult(res)') => `{ g.beginMatch(${match}); await new Promise((r) => setTimeout(r, 400));
  const won = ${won}, res = { winner: won ? 1 : 2, reason: 'razed', blue: won ? 61 : 8, red: won ? 7 : 58 }; ${how}; for (let i = 0; i < 26 && !stack.depth; i++) await new Promise((r) => setTimeout(r, 100)); stack.closeAll(); await new Promise((r) => setTimeout(r, 400)); }`;
/** The longest strip a match can bring: goods of every sort, two lines why, cards for an ad, a level. */
const MOST = `g.result.show(res); const { Haul } = await import('/src/app/meta/rewards/Haul.ts'); const { FlipHand } = await import('/src/app/meta/rewards/FlipHand.ts'); const h = new Haul();
  h.add([{ k: 'crowns', n: 12480 }, { k: 'xp', n: 1240 }, { k: 'card', id: 6, n: 4 }, { k: 'card', id: 9, n: 12 }, { k: 'card', id: 0, n: 8 }, { k: 'card', id: 3, n: 2 }, { k: 'plans', n: 14 }, { k: 'gems', n: 60 }, { k: 'gear', id: 22, n: 1 }]);
  h.less = { why: 'stage', pct: 40, cards: 2, need: 1840, mine: 2310 }; h.bag = 3; h.hand = Object.assign(new FlipHand(7, 5), { picked: 1 }); h.close(m.xp + 1240); hub.registry.get('rewards').onHaul(h)`;
const climb = (as, won, c, more = {}) => ({ part: 'arena.climb', as: `climb.${as}`, first: results(`{ kind: 'arena' }`, won, `g.showResult(res); await new Promise((r) => setTimeout(r, 300)); hub.registry.get('arena').onClimb(${JSON.stringify({ won, promo: false, points: 0, more: 0, streak: 0, due: false, fresh: false, ...c })})`), ...more });
const elite = (id, then) => `g.screens.elite.on = true; ${then(id)}; await new Promise((r) => setTimeout(r, 500));`;
/** Every guide of guideSteps.ts where it is shown, over the page or panel `open` brings up. */
const guide = (key, open) => ({
  part: 'home.guide', as: `guide.${key}`,
  first: `{ const { GUIDE_STEPS } = await import('/src/app/meta/home/guideSteps.ts'); const { GuideMark } = await import('/src/app/meta/home/GuideMark.ts');
    for (const s of GUIDE_STEPS) m.seen[s.key] = 1; dispatchEvent(new Event('pointerdown')); ${open}; await new Promise((r) => setTimeout(r, 600)); const step = GUIDE_STEPS.find((s) => s.key === 'home.${key}'), host = document.querySelector('#meta'); document.body.classList.add('guides');
    window.mark = new GuideMark(host, () => step.find(host, { hub, unit: 0 }), () => step.say(), () => {}); window.pointed = () => step.find(host, { hub, unit: 0 }); mark.place(); await document.fonts.ready; mark.place(); }`,
  also: `(() => { const s = document.querySelector('.m-home-say').getBoundingClientRect(), hit = (e) => { if (!e?.checkVisibility()) return false; const r = e.getBoundingClientRect(); return Math.min(r.right, s.right) - Math.max(r.left, s.left) > 2 && Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top) > 2; };
    return [!pointed() && 'nothing to point at', hit(pointed()) && 'the words lie over what they point at', hit(document.querySelector('#meta [data-main]')) && 'the words lie over the main button'].filter(Boolean); })()`,
});
const page = (id) => `document.querySelector('[data-page="${id}"]').click()`;
// as the till does it: the note goes into the save (D601), the event only says to look
const late = (as, id, items) => ({ part: 'shop.late', as: `late.${as}`, first: `${page('battle')}; await new Promise((r) => setTimeout(r, 400)); { const note = { id: '${id}', items: ${JSON.stringify(items)} }; m.pay.late.push(note); hub.bus.emit('late', note); }` });

export const STATES = [
  ...['shop', 'units', 'battle', 'city', 'adventure'].map((p) => ({ at: `page.${p}`, as: `page.${p}` })),
  ...each('units.page', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]),
  ...each('city.building', ['castle', 'mine', 'tower', 'barracks']),
  ...['units', 'relics'].flatMap((p) => [
    { at: 'recruit', as: `recruit.${p}`, arg: `'${p}'` },
    { at: 'recruit', as: `recruit.${p}.one`, arg: `'${p}'`, only: 'full', then: `top.querySelectorAll('.m-foot .btn')[0].click(); await wait(300); top.querySelector('.m-flip:not(.up)')?.click(); await wait(1500);` },
    { at: 'recruit', as: `recruit.${p}.ten`, arg: `'${p}'`, only: 'full', first: `m.gems = 99999`, then: `top.querySelectorAll('.m-foot .btn')[1].click(); await wait(400); top.querySelectorAll('.m-foot .btn')[1].click(); await wait(2500);` },
    { at: 'recruit.odds', as: `recruit.odds.${p}`, arg: `'${p}'` },
  ]),
  { at: 'idle', as: 'idle', first: `m.idle.at = hub.clock.now() - 7 * 3600000` },
  { at: 'rewards.flip', as: 'rewards.flip', first: `{ const { FlipHand } = await import('/src/app/meta/rewards/FlipHand.ts'); hub.registry.get('rewards').hand = new FlipHand(7, 5); }` },
  { at: 'rewards.board', as: 'rewards.board', first: `hub.registry.get('rewards').board = Array.from({ length: 10 }, (_, u) => ({ unit: u, out: 24 - u, downs: 18 - u, wreck: 12840 - u * 700, razed: 10 - u, heal: u === 6 ? 8640 : 0 }))` },
  ...['commander', 'commander.frames', 'commander.welcome', 'home.career'].map((p) => ({ at: p, as: p })),
  { at: 'arena', as: 'arena' },
  { at: 'arena', as: 'arena.promo', only: 'mid', first: `m.arena.promo = true`, then: `m.arena.promo = false;` },
  ...['arena.match', 'arena.vs', 'arena.road', 'arena.board'].map((p) => ({ at: p, as: p })),
  { at: 'arena.season', as: 'arena.season', first: `m.arena.owed = m.arena.peak` },
  { at: 'arena.season', as: 'arena.season.told', arg: '{ told: true }', first: `m.arena.told = m.arena.peak` },
  { at: 'exped', as: 'exped' },
  { at: 'exped', as: 'exped.late', first: `Object.assign(m.exped, { day: hub.clock.dayKey, step: 4, castle: 63, over: false, n: 6, buffs: [0, 1, 2, 3] })` },
  { at: 'exped.buffs', as: 'exped.buffs', first: `Object.assign(m.exped, { day: hub.clock.dayKey, step: 4, castle: 63, over: false, n: 6, buffs: [0, 1, 2] })` },
  { at: 'exped', as: 'exped.over', first: `Object.assign(m.exped, { step: 5, over: true, buffs: [0, 1, 2, 3] })` },
  ...['exped.shop', 'tasks', 'tasks.checkin', 'tasks.achievements', 'shop.first', 'shop.month', 'shop.noads', 'pass', 'pass.fund', 'pass.rankfund', 'pass.season'].map((p) => ({ at: p, as: p })),
  ...each('shop.offer', ['offer_tier', 'offer_supply', 'offer_cards', 'offer_week'], { first: `m.offers.until = Object.fromEntries(['tier', 'supply', 'cards', 'week'].map((o) => ['offer_' + o, hub.clock.now() + 2.4 * 86400000]))` }),
  { at: 'relics', as: 'relics' },
  ...each('relics.page', [1, 2, 3, 4, 5]),
  { at: 'talent', as: 'talent' },
  { at: 'talent', as: 'talent.one', then: `top.querySelectorAll('.m-talent-node')[7].click(); await wait(300);` },
  { at: 'talent', as: 'talent.reset', only: 'mid', then: `top.querySelector('.m-talent-do button').click(); await wait(500);` },
  ...each('ascend', [0, 1, 4, 9]).map((s, i) => ({ ...s, arg: `{ u: ${[0, 1, 4, 9][i]}, power: 1210 }` })),
  { at: 'gear', as: 'gear' },
  ...each('gear.forge', [1, 3, 4, 8, 11, 16]),
  ...each('gear.reroll', [3, 4]),
  { at: 'gear.reroll', as: 'gear.reroll.rolled', arg: '4', only: 'mid', first: `m.forge = 9999`, then: `top.querySelector('.m-foot button').click(); await wait(600);` },
  { at: 'mounts', as: 'mounts' },
  { at: 'mounts', as: 'mounts.held', then: `top.querySelectorAll('[data-place], .m-mounts-grid button')[2]?.click(); await wait(400);` },
  { at: 'mounts.eggs', as: 'mounts.eggs' },
  { at: 'skins', as: 'skins' },
  ...each('skins.page', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]),
  { at: 'skins.sets', as: 'skins.sets' },
  { at: null, as: 'pop.gain', first: `void stack.gain([{ k: 'crowns', n: 12000 }, { k: 'gems', n: 300 }, { k: 'card', id: 8, n: 21 }, { k: 'breakcard', id: 5, n: 2 }, { k: 'plans', n: 14 }, { k: 'relic', id: 3, n: 1 }, { k: 'skin', id: 3, n: 1 }, { k: 'piece', id: 5, n: 1 }, { k: 'gear', id: 22, n: 1 }, { k: 'frame', id: 6, n: 1 }])` },
  { at: null, as: 'pop.confirm', first: `{ const { M } = await import('/src/app/meta/ui/MetaLang.ts'); void stack.confirm({ title: M('gear.salvage'), text: M('gear.salvageMany', { n: 24 }), ok: M('gear.salvage') }); }` },
  { at: null, as: 'pop.trade', first: `{ const { M } = await import('/src/app/meta/ui/MetaLang.ts'); void stack.confirm({ title: M('skins.sets'), text: M('skins.trade', { n: 3 }), ok: M('skins.tradeOk') }); }` },
  { part: 'rewards.strip', as: 'strip.won', first: results(`{ kind: 'stage', id: 0 }`, true) },
  { part: 'rewards.strip', as: 'strip.lost', first: results(`{ kind: 'stage', id: 1 }`, false) },
  { part: 'rewards.strip', as: 'strip.most', first: results(`{ kind: 'stage', id: 1 }`, true, MOST) },
  { part: 'rewards.strip', as: 'strip.most.lost', only: 'mid', first: results(`{ kind: 'stage', id: 1 }`, false, MOST) },
  { part: 'rewards.strip', as: 'strip.online', only: 'mid', first: results(`{ kind: 'stage', id: 1 }`, true, MOST.replace(/h\.less = \{.*?\}/, `h.less = { why: 'online' }`)) },
  climb('real', true, { from: { rank: 8, pts: 40 }, to: { rank: 8, pts: 65 }, points: 25 }, { only: 'mid' }),
  climb('up', true, { from: { rank: 8, pts: 90 }, to: { rank: 9, pts: 0 }, promo: true, streak: 12, fresh: true }, { only: 'mid' }),
  climb('due', true, { from: { rank: 14, pts: 80 }, to: { rank: 14, pts: 100 }, points: 20, more: 10, streak: 12, due: true }, { only: 'mid' }),
  climb('promoLost', false, { from: { rank: 11, pts: 100 }, to: { rank: 11, pts: 60 }, points: -40, promo: true }, { only: 'mid' }),
  climb('king', true, { from: { rank: 15, pts: 1240 }, to: { rank: 15, pts: 1275 }, points: 35, more: 10, streak: 31 }, { only: 'full' }),
  ...['mid', 'full'].flatMap((only) => [
    { part: 'elite.map', as: 'elite.map', only, first: elite(0, () => `g.screens.campaign(0)`) },
    { part: 'elite.map', as: 'elite.map.last', only, first: elite(0, () => `g.screens.campaign(5)`) },
    { part: 'elite.brief', as: 'elite.brief', only, first: elite(5, (id) => `g.screens.brief({ kind: 'elite', id: ${id} })`) },
    { part: 'elite.brief', as: 'elite.brief.last', only, first: elite(41, (id) => `g.screens.brief({ kind: 'elite', id: ${id} })`) },
    { part: 'elite.lost', as: 'elite.lost', only, first: results(`{ kind: 'elite', id: 41 }`, false) },
  ]),
  ...['units', 'city', 'recruit', 'adventure'].map((k) => guide(k, page('battle'))),
  // the cart comes with a later level than the first evening's
  ...['mid', 'full'].map((only) => ({ ...guide('idle', page('battle')), only })),
  guide('raise', page('units')),
  guide('raiseNow', `stack.open('units.page', 0)`),
  late('goods', 'gems_5', [{ k: 'gems', n: 6480 }]),
  late('pack', 'offer_tier', [{ k: 'gems', n: 800 }, { k: 'crowns', n: 12000 }, { k: 'card', id: 9, n: 40 }, { k: 'breakcard', id: 9, n: 2 }, { k: 'egg', n: 1 }]),
  late('pass', 'pass_1', []),
  late('noads', 'no_ads', []),
  ...['shop', 'units', 'battle', 'city', 'adventure'].map((p) => ({ part: 'ui.dots', as: `dots.${p}`, first: `hub.dots = () => 140; ${page(p === 'battle' ? 'shop' : 'battle')}; await new Promise((r) => setTimeout(r, 300)); ${page(p)}; await new Promise((r) => setTimeout(r, 500))` })),
  { part: 'ui.dots', as: 'dots.tabs', only: 'mid', first: `hub.dots = () => 140; stack.open('tasks')` },
];
