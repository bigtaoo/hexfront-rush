// What a match pays and the three cards after a win (D400-D402), over a real hub.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadSave, SAVE_KEY } from '../../save';
import { DAY, NOON, metaRig, type RigOptions } from '../../../test/metaRig';
import { midnight } from '../../../test/midnight';
import { UNIT_KEYS } from '../../../sim/rules';
import { REWARDS_ECONOMY as T } from '../core/economy/rewards';
import { xpAt } from '../core/economy/commander';
import { GiftDraw } from '../core/giftDraw';
import type { MatchDone } from '../core/metaBus';
import type { Reward } from '../core/reward';
import { seedOf } from '../core/seed';
import * as StagePower from '../commander/stagePower';
import { FlipHand } from './FlipHand';
import type { Haul } from './Haul';
import { OWED, RewardsSystem } from './rewards';

function rig(o: RigOptions = {}) {
  const r = metaRig({ ...o, makers: { rewards: (h) => new RewardsSystem(h) } });
  // as strong as stage 1-1 asks for: a repeat pays in full, and the cut has its own tests
  vi.spyOn(r.hub, 'power').mockReturnValue(StagePower.stagePower(0, false));
  r.hub.start();
  const sys = r.hub.registry.get('rewards'), hauls: Haul[] = [];
  sys.onHaul = (h) => void hauls.push(h);
  const play = (e: Partial<MatchDone> = {}): void =>
    r.hub.bus.emit('match', { kind: { kind: 'stage', id: 0 }, mode: 'stage', won: true, secs: 200, goals: 1, flips: 0, units: { militia: 4 }, builds: {}, events: {}, ...e });
  return Object.assign(r, { sys, hauls, play });
}
const sum = (list: readonly { items: readonly Reward[]; from: string }[], from: string, k: string): number =>
  list.filter((x) => x.from === from).flatMap((x) => x.items).filter((x) => x.k === k).reduce((a, x) => a + x.n, 0);
const later = (): Promise<void> => Promise.resolve();

afterEach(() => vi.restoreAllMocks());

describe('what a match pays', () => {
  it.each([[true, T.win], [false, T.lose]])('won %s: the table\'s row', (won, row) => {
    const r = rig(), got = r.hear('grant');
    r.play({ won });
    expect([sum(got, 'match', 'crowns'), sum(got, 'match', 'xp'), sum(got, 'match', 'card')]).toEqual([row.crowns, row.xp, row.cards]);
    expect(r.save.meta.loots).toBe(1);
  });

  it('pays the quick match by its difficulty, experience and cards the same', () => {
    T.quickPct.forEach((pct, d) => {
      const r = rig(), got = r.hear('grant');
      r.save.skirmish = d as typeof r.save.skirmish;
      r.play({ mode: 'quick', kind: { kind: 'quick' } });
      expect(sum(got, 'match', 'crowns')).toBe(Math.round((T.win.crowns * pct) / 100));
      expect(sum(got, 'match', 'xp')).toBe(T.win.xp);
    });
  });

  it('pays the arena by its big tier', () => {
    const r = rig(), got = r.hear('grant');
    r.save.meta.arena.rank = 7;
    r.play({ mode: 'arena', kind: { kind: 'arena' } });
    expect(sum(got, 'match', 'crowns')).toBe(Math.round((T.win.crowns * T.arenaPct[2]!) / 100));
  });

  it('adds what the systems add to a match\'s crowns', () => {
    const r = rig(), got = r.hear('grant');
    vi.spyOn(r.hub, 'perks').mockReturnValue({ ...r.hub.perks(), crowns: 10 });
    r.play();
    expect(sum(got, 'match', 'crowns')).toBe(Math.round(T.win.crowns * 1.1));
  });

  it('gives cards of the troops that were in the match only, the common ones oftener', () => {
    const r = rig(), got = r.hear('grant');
    for (let i = 0; i < 300; i++) r.play({ units: { militia: 1, drake: 9 } });
    const of = (id: number): number => got.flatMap((x) => (x.from === 'match' ? x.items : [])).filter((x) => x.k === 'card' && x.id === id).reduce((a, x) => a + x.n, 0);
    expect(of(0) + of(9)).toBe(300 * T.win.cards);
    // 10 to 2 by the table: the drake's share is a sixth
    expect(of(9) / (of(0) + of(9))).toBeCloseTo(T.cardWeight[3]! / (T.cardWeight[0]! + T.cardWeight[3]!), 1);
  });

  it('gives common troops\' cards when none was fielded', () => {
    const r = rig(), got = r.hear('grant');
    for (let i = 0; i < 40; i++) r.play({ won: false, units: {} });
    const ids = new Set(got.flatMap((x) => x.items).filter((x) => x.k === 'card').map((x) => x.id));
    expect([...ids].sort()).toEqual([0, 1]);
  });

  it('pays the same for the same match number and salt', () => {
    const a = rig(), b = rig(), ga = a.hear('grant'), gb = b.hear('grant');
    const units = { militia: 1, bowman: 2, ogre: 1 };
    a.play({ units }), b.play({ units });
    expect(ga).toEqual(gb);
  });

  it('leaves the tutorial to the commander', () => {
    const r = rig(), got = r.hear('grant');
    r.play({ mode: 'tutorial' });
    expect([got, r.save.meta.loots, r.sys.hand]).toEqual([[], 0, null]);
  });

  it('pays an online match little, won or lost, and one given up at once nothing', () => {
    const r = rig(), got = r.hear('grant');
    r.play({ mode: 'online', secs: T.onlineMinSecs - 1 });
    expect(got).toEqual([]);
    r.play({ mode: 'online' });
    expect(sum(got, 'match', 'crowns')).toBe(T.lose.crowns);
    expect([r.sys.hand, sum(got, 'first_win', 'crowns')]).toEqual([null, 0]);
  });

  it('writes the pay, the count and the owed card down together', () => {
    const r = rig(), at: string[] = [];
    r.hub.bus.on('grant', () => void at.push(r.disk));
    r.play();
    const s = JSON.parse(at[0]!) as typeof r.save;
    expect([s.meta.loots, s.meta.seen[OWED], s.meta.crowns]).toEqual([1, 1, T.win.crowns]);
  });
});

describe('a repeat of a stage below one\'s power', () => {
  const REC = StagePower.stagePower(0, false);
  /** Stage 1-1 again, won before, by a player of `mine`. */
  function again(mine: number, e: Partial<MatchDone> = {}, paid = 1) {
    const r = rig(), got = r.hear('grant');
    r.save.meta.paid.normal = [paid];
    vi.spyOn(r.hub, 'power').mockReturnValue(mine);
    r.play(e);
    return { r, got, crowns: sum(got, 'match', 'crowns'), cards: sum(got, 'match', 'card'), xp: sum(got, 'match', 'xp') };
  }

  it.each([
    // recommended power as a share of one's own, percent of the crowns, cards
    [1.5, 100, 4], [1, 100, 4], [0.9, 100, 4], [0.899, 85, 4], [0.8, 85, 4], [0.799, 70, 4], [0.7, 70, 4],
    [0.699, 55, 2], [0.6, 55, 2], [0.599, 40, 2], [0.5, 40, 2], [0.1, 40, 2], [0.01, 40, 2],
  ])('at %f of one\'s power pays %i percent and %i cards', (share, pct, cards) => {
    vi.spyOn(StagePower, 'stagePower').mockReturnValue(Math.round(share * 1000));
    const g = again(1000);
    expect([g.crowns, g.cards, g.xp]).toEqual([Math.round((T.win.crowns * pct) / 100), cards, T.win.xp]);
  });

  it('is measured by the two numbers the stage\'s card shows', async () => {
    const g = again(1000);
    await later();
    expect(REC).toBe(560);
    expect(g.r.hauls[0]!.less).toEqual({ why: 'stage', pct: 40, cards: 2, need: REC, mine: 1000 });
  });

  it('pays in full until the stage is won, however weak it is, and says nothing', async () => {
    for (const won of [true, false]) {
      const g = again(3000, { won }, 0), row = won ? T.win : T.lose;
      await later();
      expect([g.crowns, g.cards, g.r.hauls[0]!.less]).toEqual([row.crowns, row.cards, null]);
    }
  });

  it('counts the first clear as one with the commander there, who notes it in the same breath', () => {
    const r = metaRig(), got = r.hear('grant');
    r.save.meta.paid.normal = [];
    r.hub.start();
    vi.spyOn(r.hub, 'power').mockReturnValue(3000);
    const e: MatchDone = { kind: { kind: 'stage', id: 0 }, mode: 'stage', won: true, secs: 200, goals: 1, flips: 0, units: { militia: 4 }, builds: {}, events: {} };
    r.hub.bus.emit('match', e);
    expect(sum(got, 'match', 'card')).toBe(T.win.cards);
    expect(sum(got, 'campaign', 'crowns')).toBeGreaterThan(0);
    r.hub.bus.emit('match', e);
    expect(sum(got, 'match', 'card')).toBe(T.win.cards + T.stage.cards);
  });

  it('keeps the hard campaign\'s own account: won on Normal is not won there', () => {
    const g = again(3000, { kind: { kind: 'stage', id: 0, hard: true } });
    expect([g.crowns, g.cards]).toEqual([T.win.crowns, T.win.cards]);
  });

  it('cuts a lost repeat\'s crowns too, and leaves it its two cards', () => {
    const g = again(3000, { won: false });
    expect([g.crowns, g.cards, g.xp]).toEqual([Math.round(T.lose.crowns * 0.4), T.lose.cards, T.lose.xp]);
  });

  it('touches the stage\'s pay alone: the first win of the day and the reward cards stay whole', () => {
    const g = again(3000);
    expect(sum(g.got, 'first_win', 'crowns')).toBe(T.firstWin[0]!.n);
    expect(g.r.sys.hand!.cards).toHaveLength(3);
  });

  it.each([
    ['elite', { kind: 'elite', id: 0 }], ['exped', { kind: 'exped' }], ['daily', { kind: 'daily', day: 1 }], ['quick', { kind: 'quick' }], ['arena', { kind: 'arena' }],
  ] as const)('leaves %s as it was', (mode, kind) => {
    const g = again(9000, { mode, kind: kind as MatchDone['kind'] });
    const pct = mode === 'quick' ? T.quickPct[g.r.save.skirmish]! : 100;
    expect([g.crowns, g.cards]).toEqual([Math.round((T.win.crowns * pct) / 100), T.win.cards]);
  });
});

describe('online matches in a day', () => {
  const online = { mode: 'online' as const, won: false };

  it('are paid in full five times, then in experience alone, and say so', async () => {
    const r = rig();
    for (let i = 0; i < T.onlineDaily; i++) {
      const got = r.hear('grant');
      r.play(online);
      expect([sum(got, 'match', 'crowns'), sum(got, 'match', 'card')]).toEqual([T.lose.crowns, T.lose.cards]);
      await later();
    }
    expect(T.onlineDaily).toBe(5);
    expect(r.save.meta.online).toEqual({ day: r.hub.clock.dayKey, n: 5 });
    const got = r.hear('grant');
    r.play(online);
    expect(got).toEqual([{ items: [{ k: 'xp', n: T.lose.xp }], from: 'match' }]);
    expect(r.save.meta.online.n).toBe(5);
    await later();
    expect(r.hauls.map((h) => h.less?.why ?? null)).toEqual([null, null, null, null, null, 'online']);
  });

  it('count afresh the next day, and one given up at once counts for nothing', () => {
    const r = rig();
    for (let i = 0; i < 6; i++) r.play(online);
    r.at = NOON + DAY;
    const got = r.hear('grant');
    r.play({ ...online, secs: T.onlineMinSecs - 1 });
    expect(r.save.meta.online).toEqual({ day: expect.any(Number), n: 5 });
    r.play(online);
    expect(sum(got, 'match', 'crowns')).toBe(T.lose.crowns);
    expect(r.save.meta.online).toEqual({ day: r.hub.clock.dayKey, n: 1 });
  });

  it('are counted in the write that pays them', () => {
    const r = rig(), at: string[] = [];
    r.hub.bus.on('grant', () => void at.push(r.disk));
    r.play(online);
    expect((JSON.parse(at[0]!) as typeof r.save).meta).toMatchObject({ crowns: T.lose.crowns, online: { n: 1 } });
  });

  it('do not use up any other mode\'s pay', () => {
    const r = rig();
    for (let i = 0; i < 6; i++) r.play(online);
    const got = r.hear('grant');
    r.play();
    expect(sum(got, 'match', 'crowns')).toBe(T.win.crowns);
    expect(r.save.meta.online.n).toBe(5);
  });
});

it('gives militia cards for the tutorial, whatever the salt: the guide speaks of the militia', () => {
  for (let salt = 1; salt < 40; salt++) {
    const got = new GiftDraw(seedOf(salt, 'tutorial', 0)).out(T.tutorial);
    expect(got).toEqual([{ k: 'card', id: 0, n: 4 }, { k: 'crowns', n: 40 }]);
  }
  expect(UNIT_KEYS[0]).toBe('militia');
});

describe('a match that ends at midnight', () => {
  it('has its first win on the day it was found open on', () => {
    const r = rig(), { day } = r.hub.clock.moment();
    r.save.meta.firstWin = { day: day - 1, modes: { stage: true } };
    midnight(r);
    r.play();
    expect(r.save.meta.firstWin).toEqual({ day, modes: { stage: true } });
    expect(r.sys.firstWinOpen('stage')).toBe(true);
  });

  it('counts an online match among those of the day before', () => {
    const r = rig(), { day } = r.hub.clock.moment();
    r.save.meta.online = { day, n: 1 };
    midnight(r);
    r.play({ mode: 'online', kind: { kind: 'online' } as never });
    expect(r.save.meta.online).toEqual({ day, n: 2 });
  });
});

describe('the first win of the day', () => {
  it('is paid once a mode a day, and again the next day', () => {
    const r = rig(), got = r.hear('grant'), bonus = T.firstWin[0]!.n;
    const paid = (): number => sum(got, 'first_win', 'crowns') / bonus;
    r.play({ won: false });
    expect(paid()).toBe(0);
    r.play(), r.play();
    expect(paid()).toBe(1);
    r.play({ mode: 'quick', kind: { kind: 'quick' } });
    expect([paid(), r.sys.firstWinOpen('stage'), r.sys.firstWinOpen('daily')]).toEqual([2, false, true]);
    r.at = NOON + DAY;
    expect(r.sys.firstWinOpen('stage')).toBe(true);
    r.play();
    expect(paid()).toBe(3);
    expect(Object.keys(r.save.meta.firstWin.modes)).toEqual(['stage']);
  });
});

describe('the cards after a win', () => {
  it('are there after a win only', () => {
    const r = rig();
    r.play({ won: false });
    expect([r.sys.hand, r.sys.pick(0)]).toEqual([null, null]);
    r.play();
    expect(r.sys.hand!.cards).toHaveLength(3);
  });

  it('give the one picked, once, and write it at once', () => {
    const r = rig(), flips = r.hear('cardFlip');
    r.play();
    const { hand } = r.sys, got = r.hear('grant');
    expect(r.sys.pick(3)).toBeNull();
    expect(r.sys.pick(2)).toEqual([hand!.cards[2]]);
    expect([r.sys.pick(1), r.sys.pick(2)]).toEqual([null, null]);
    expect(got).toEqual([{ items: [hand!.cards[2]], from: 'flip' }]);
    expect((JSON.parse(r.disk) as typeof r.save).meta.seen[OWED]).toBeUndefined();
    expect(flips).toEqual([{ n: 1, paid: 'free' }]);
  });

  it('give the other two once, and only after a pick', () => {
    const r = rig(), flips = r.hear('cardFlip');
    r.play();
    const hand = r.sys.hand!;
    expect(r.sys.takeRest(hand, false)).toBeNull();
    r.sys.pick(1);
    // the results are gone by the time the ad answers
    r.sys.settle();
    expect(r.sys.takeRest(hand, false)).toEqual([hand.cards[0], hand.cards[2]]);
    expect(r.sys.takeRest(hand, false)).toBeNull();
    expect(flips.at(-1)).toEqual({ n: 2, paid: 'ad' });
  });

  it('turn one by themselves when the results are left unpicked', () => {
    const r = rig();
    r.play();
    const hand = r.sys.hand!, got = r.hear('grant');
    r.sys.settle(), r.sys.settle();
    expect(got).toEqual([{ items: [hand.cards[0]], from: 'flip' }]);
    expect([r.sys.hand, r.save.meta.seen[OWED]]).toEqual([null, undefined]);
  });

  it('turn one the next time the game opens, when the page was closed on them', () => {
    const r = rig();
    r.play();
    const card = r.sys.hand!.cards[0];
    const back = loadSave({ getItem: (k: string) => (k === SAVE_KEY ? r.disk : null), setItem: vi.fn() });
    const next = metaRig({ save: back, makers: { rewards: (h) => new RewardsSystem(h) } }), got = next.hear('grant');
    next.hub.start();
    expect(got).toEqual([{ items: [card], from: 'flip' }]);
    next.hub.reopen();
    expect(got).toHaveLength(1);
  });

  it('are no better in one place than in another', () => {
    const crowns = [0, 0, 0], N = 4000;
    for (let n = 1; n <= N; n++) new FlipHand(7, n).cards.forEach((c, i) => void (crowns[i]! += c.k === 'crowns' ? 1 : 0));
    const total = T.flip.reduce((a, x) => a + x.w, 0), share = T.flip.filter((x) => x.gift.k === 'crowns').reduce((a, x) => a + x.w, 0) / total;
    for (const c of crowns) expect(c / N).toBeCloseTo(share, 1);
  });
});

describe('the haul on the results', () => {
  it('gathers the match, the first win and the campaign\'s reward, whoever pays first', async () => {
    const r = rig();
    r.hub.wallet.grant([{ k: 'gems', n: 30 }, { k: 'crowns', n: 100 }], 'campaign');
    r.play();
    r.hub.wallet.grant({ k: 'plans', n: 5 }, 'campaign');
    r.hub.wallet.grant({ k: 'plans', n: 5 }, 'idle');
    await later();
    expect(r.hauls).toHaveLength(1);
    const h = r.hauls[0]!, of = (k: string): number => h.items.filter((x) => x.k === k).reduce((a, x) => a + x.n, 0);
    expect([of('crowns'), of('gems'), of('plans'), h.xp]).toEqual([100 + T.win.crowns + T.firstWin[0]!.n, 30, 5, T.win.xp]);
    expect(h.hand).toBe(r.sys.hand);
  });

  it('shows what an elite stage paid, its goals and the day\'s repeat', async () => {
    const r = rig();
    r.play();
    r.hub.wallet.grant({ k: 'plans', n: 7 }, 'elite');
    r.hub.wallet.grant({ k: 'plans', n: 2 }, 'elite_daily');
    await later();
    expect(r.hauls[0]!.items.filter((x) => x.k === 'plans').reduce((a, x) => a + x.n, 0)).toBe(9);
  });

  it('knows the levels gone up', async () => {
    const r = rig();
    r.save.meta.xp = xpAt(5) - 1;
    r.play();
    await later();
    expect(r.hauls[0]!.road).toMatchObject({ was: xpAt(5) - 1, lvWas: 4, lv: 5 });
  });

  it('is not made of rewards without a match, nor carried into the next', async () => {
    const r = rig();
    r.hub.wallet.grant({ k: 'gems', n: 30 }, 'campaign');
    await later();
    r.play({ mode: 'tutorial' });
    await later();
    expect(r.hauls).toEqual([]);
    r.play({ won: false });
    await later();
    expect(r.hauls[0]!.items.some((x) => x.k === 'gems')).toBe(false);
  });
});

it('does nothing while the meta game is off', () => {
  const r = rig({ level: 0 }), before = JSON.stringify(r.save);
  r.play();
  r.sys.settle();
  expect([JSON.stringify(r.save), r.writes, r.hauls]).toEqual([before, 0, []]);
});
