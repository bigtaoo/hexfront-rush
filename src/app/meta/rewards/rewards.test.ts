// What a match pays and the three cards after a win (D400-D402), over a real hub.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadSave, SAVE_KEY } from '../../save';
import { DAY, NOON, metaRig, type RigOptions } from '../../../test/metaRig';
import { REWARDS_ECONOMY as T } from '../core/economy/rewards';
import { xpAt } from '../core/economy/commander';
import type { MatchDone } from '../core/metaBus';
import type { Reward } from '../core/reward';
import { FlipHand } from './FlipHand';
import type { Haul } from './Haul';
import { OWED, RewardsSystem } from './rewards';

function rig(o: RigOptions = {}) {
  const r = metaRig({ ...o, makers: { rewards: (h) => new RewardsSystem(h) } });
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
