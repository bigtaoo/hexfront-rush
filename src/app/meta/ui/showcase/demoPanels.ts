// Panels as the sessions will write them: a troop's page, the recruits, the tasks, the ranks, the pass,
// the collection, the profile, and the usual pop-ups.

import type { Reward } from '../../core/reward';
import { CompareBlock } from '../CompareBlock';
import { Countdown } from '../Countdown';
import { CurrencyPill } from '../CurrencyPill';
import { el } from '../el';
import { FlipBoard } from '../FlipBoard';
import { rewardFace } from '../FlipCard';
import { HeroHead } from '../HeroHead';
import { IconGrid } from '../IconGrid';
import type { RowItem } from '../ListRow';
import { MetaButton } from '../MetaButton';
import { M } from '../MetaLang';
import { MilestoneBar } from '../MilestoneBar';
import type { MetaPanel, PanelMaker } from '../panel';
import type { PanelId } from '../panelList';
import { RewardRow } from '../RewardRow';
import { RewardTrack, type TrackLevel } from '../RewardTrack';
import { RowList } from '../RowList';
import { StatTable } from '../StatTable';
import { TabBar } from '../TabBar';
import { rarityName, rewardName } from '../words';
import { HOUR, now, troops } from './demoPages';

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const LOOT: readonly Reward[] = [
  { k: 'crowns', n: 12500 }, { k: 'gems', n: 80 }, { k: 'card', id: 3, n: 12 }, { k: 'card', id: 11, n: 2 }, { k: 'ticket', n: 1 }, { k: 'plans', n: 45 },
];

const unit = (): MetaPanel => ({
  title: () => rewardName({ k: 'card', id: 4 }),
  build(ctx, arg) {
    const id = Number(arg ?? 4);
    ctx.head.append(new CurrencyPill('rw_crowns', 48200, M('ui.good.crowns')).el);
    const hero = new HeroHead({ icon: `rw_card_${id}`, name: rewardName({ k: 'card', id }), lv: 19, rarity: 3, stars: { n: 3, max: 6 }, power: 4210 }).el;
    const power = M('ui.power');
    const cmp = new CompareBlock([
      { label: power, now: '4210', after: '4480', icon: 'st_power' },
      { label: M('ui.good.gear'), now: '120', after: '132', icon: 'st_dmg' },
      { label: M('ui.good.relic'), now: '5', icon: 'st_range' },
    ]).el;
    ctx.body.append(el('div', 'm-split', hero, el('div', 'm-sec', cmp, el('p', 'm-prose', M('ui.soonHint')))));
    ctx.foot.append(new MetaButton({ label: M('ui.upgrade'), price: { icon: 'rw_crowns', n: 9600 }, onTap: () => ctx.gain([{ k: 'card', id, n: 1 }]) }).el);
  },
});

const recruit = (): MetaPanel => ({
  build(ctx) {
    ctx.head.append(new CurrencyPill('rw_ticket', 14, M('ui.good.ticket')).el, new CurrencyPill('rw_gems', 1280, M('ui.good.gems'), () => ctx.open('shop')).el);
    const board = new FlipBoard({
      cards: 10, picks: 10, sound: ctx.sound,
      face: (i) => rewardFace({ k: 'card', id: i, n: 1 + (i % 4) }),
    });
    ctx.body.append(board.el);
    ctx.foot.append(
      new MetaButton({ label: M('ui.flipAll'), kind: 'gold', onTap: () => board.pickAll() }).el,
      new MetaButton({ label: M('ui.more'), price: { icon: 'rw_ticket', n: 10 }, onTap: () => board.deal() }).el,
    );
  },
});

const task = (i: number, more: Partial<RowItem> = {}): RowItem => ({
  key: String(i), icon: 'in_tasks', title: M(`ui.sys.${['arena', 'exped', 'recruit', 'idle', 'units', 'talent'][i % 6]}`), bar: { value: Math.min(i * 2, 5), max: 5 }, rewards: LOOT.slice(i % 3, (i % 3) + 2), ...more,
});

const tasks = (): MetaPanel => ({
  build(ctx) {
    const claim = { label: M('ui.claim'), onTap: () => wait(400).then(() => ctx.gain(LOOT)) };
    const go = { label: M('ui.go'), kind: 'wood' as const, onTap: () => ctx.close() };
    const bar = new MilestoneBar(62, [
      { at: 20, state: 'taken' }, { at: 40, state: 'ready' }, { at: 60, state: 'ready', chest: 'chest_silver' }, { at: 80, state: 'wait', chest: 'chest_silver' }, { at: 100, state: 'wait', chest: 'chest_gold' },
    ], () => void ctx.gain(LOOT.slice(0, 3)));
    const rows = new RowList([task(3, { button: claim }), task(4, { button: { ...claim, ad: true, tag: '×2', kind: 'gold' } }), task(1, { button: go }), task(2, { button: go }), task(5, { state: 'taken' })]);
    ctx.body.append(bar.el, rows.el);
    ctx.foot.append(new TabBar([{ id: 'a', label: M('ui.sys.tasks') }, { id: 'b', label: M('ui.sys.rewards'), dot: true }], 'a', () => rows.set([task(0, { button: go })])).el);
  },
});

const ranks = (): MetaPanel => ({
  build(ctx) {
    const names = ['Mira', 'Baldur of the Seven Hills', 'Ío', 'Wendelin', 'Kasia', 'Oduya', 'Tomoe'];
    ctx.body.append(new RowList(names.map((title, i): RowItem => ({ key: title, title, rank: i < 6 ? i + 1 : 1204, right: `${9800 - i * 311}`, state: i === 6 ? 'me' : 'plain', sub: M('ui.lv', { n: 40 - i }) }))).el);
    ctx.foot.append(new MetaButton({ label: M('ui.claimAll'), off: true, onTap: () => undefined }).el);
  },
});

const pass = (): MetaPanel => {
  const track = new RewardTrack([M('ui.free'), M('ui.sys.pass')], () => undefined);
  const level = 7;
  return {
  build(ctx) {
    const side = (lv: number, i: number): TrackLevel['sides'][number] => ({
      rewards: i ? LOOT.slice(lv % 4, (lv % 4) + 2) : [{ k: 'crowns', n: lv * 100 }],
      state: lv < 5 ? 'taken' : lv <= level ? 'ready' : 'locked',
    });
    track.set(level, Array.from({ length: 24 }, (_, i) => ({ lv: i + 1, sides: [side(i + 1, 0), side(i + 1, 1)] })));
    ctx.body.append(track.el);
    ctx.foot.append(new MetaButton({ label: M('ui.claimAll'), dot: true, onTap: () => ctx.gain(LOOT) }).el);
  },
  shown: () => track.reveal(),
  };
};

const fund = (): MetaPanel => ({
  build(ctx) {
    const track = new RewardTrack([''], () => undefined);
    track.set(3, [1, 2, 3, 4, 5].map((lv) => ({ lv, sides: [{ rewards: LOOT.slice(0, lv), state: lv < 3 ? 'taken' : lv === 3 ? 'ready' : 'plain' }] })));
    ctx.body.append(track.el);
  },
});

const relics = (): MetaPanel => ({
  build(ctx) {
    const grid = new IconGrid(troops(12), (k) => ctx.info({ icon: `rw_relic_${Number(k) + 1}`, name: M('ui.good.relic'), rarity: 2, owned: 3, text: M('ui.soonHint'), source: M('ui.sys.exped'), onSource: () => ctx.open('exped') }));
    const tabs = [0, 1, 2, 3].map((r) => ({ id: String(r), label: rarityName(r as 0 | 1 | 2 | 3) }));
    ctx.body.append(grid.el);
    ctx.foot.append(new TabBar(tabs, '0', (id) => grid.set(troops(6 + Number(id) * 3))).el);
  },
});

const commander = (): MetaPanel => ({
  build(ctx) {
    const hero = new HeroHead({ icon: 'avatar', name: 'Baldur of the Seven Hills', lv: 23, power: 128400, sub: M('ui.sys.commander') }).el;
    const stats = (['arena', 'exped', 'recruit', 'units'] as const).map((s, i) => ({ label: M(`ui.sys.${s}`), value: String(12 + i * 40) }));
    ctx.body.append(el('div', 'm-split', hero, new StatTable(stats).el));
  },
});

const flip = (): MetaPanel => ({
  title: () => M('ui.flipOne'),
  build(ctx) {
    const board = new FlipBoard({ cards: 3, picks: 1, sound: ctx.sound, face: (i) => rewardFace(LOOT[i + 1]!), onDone: () => void board.showRest((i) => rewardFace(LOOT[i + 3]!)) });
    ctx.body.append(board.el);
    ctx.foot.append(
      new MetaButton({ label: M('ui.close'), kind: 'wood', onTap: () => ctx.close() }).el,
      new MetaButton({ label: M('ui.more'), ad: true, onTap: () => board.allow(1) }).el,
    );
  },
});

const BUFFS = ['buff_gold', 'buff_army', 'buff_heal'] as const;
/** Cards whose picture is a whole card, face up at once. */
const buffs = (): MetaPanel => {
  let board: FlipBoard;
  return {
    build(ctx) {
      board = new FlipBoard({ cards: 3, picks: 3, sound: ctx.sound, face: (i) => ({ icon: BUFFS[i]!, name: M('ui.sys.idle'), sub: M('ui.unlockAt', { n: 12 }), rarity: ([1, 2, 3] as const)[i] }) });
      ctx.body.append(board.el);
    },
    shown: () => void board.pickAll(),
  };
};

const idle = (): MetaPanel => ({
  build(ctx) {
    ctx.body.append(
      new HeroHead({ icon: 'cart_full', name: M('ui.sys.idle'), sub: M('ui.timeUp') }).el, new RewardRow(LOOT.slice(0, 4)).el,
      el('div', 'm-line', new Countdown({ until: now() + 7 * HOUR, now }).el),
    );
    ctx.foot.append(
      new MetaButton({ label: M('ui.claim'), kind: 'wood', onTap: () => ctx.gain(LOOT.slice(0, 2)) }).el,
      new MetaButton({ label: M('ui.claim'), ad: true, tag: '×2', onTap: () => ctx.gain(LOOT.slice(0, 2)) }).el,
    );
  },
});

const month = (): MetaPanel => ({
  build(ctx) {
    ctx.body.append(new HeroHead({ icon: 'pack_month', name: M('ui.sys.shop'), sub: M('ui.soonHint') }).el, new RewardRow(LOOT).el);
    const ask = async (): Promise<void> => {
      const yes = await ctx.confirm({ title: M('ui.sys.shop'), text: M('ui.lacking', { name: M('ui.good.gems') }), ok: M('ui.buy'), price: { icon: 'rw_gems', n: 300, lacking: true } });
      ctx.toast(yes ? M('ui.got') : M('ui.cancel'), 'rw_gems');
    };
    ctx.foot.append(new MetaButton({ label: M('ui.buy'), kind: 'gold', price: { icon: 'rw_gems', n: 300 }, onTap: ask }).el);
  },
});

export const PANELS_DEMO: Partial<Record<PanelId, PanelMaker>> = {
  'units.page': unit, recruit, tasks, 'arena.board': ranks, pass, 'pass.fund': fund, relics, commander, 'rewards.flip': flip, 'exped.buffs': buffs, idle, 'shop.month': month,
  // one that cannot be made, for the message
  'skins.sets': () => Promise.reject(new Error('the showcase breaks this one on purpose')),
};
