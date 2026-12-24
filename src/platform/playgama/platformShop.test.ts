import { describe, expect, it, vi } from 'vitest';
// the build's own config, plain JavaScript without types of its own
// @ts-expect-error no declaration file
import { BRIDGE_CONFIG } from '../../../vite.playgama.config.js';
import { WebPlatform } from '../web';
import { BOARD_WAIT_MS, LEADERBOARDS, PlaygamaBridge } from './bridge';
import { WINDOW_MS } from './bridgePayments';
import { BridgeStore } from './bridgeStore';
import { PlaygamaPlatform } from './PlaygamaPlatform';
import { fakeBridge } from './testBridge';
import { HandClock } from './testClock';
import { TestShop } from './testShop';

// What the platform itself adds to the shop (the pause, the sound, the save's word) and to the
// leaderboards (a month's list).

async function shopPage(opts: Parameters<typeof fakeBridge>[0] = {}, shop = new TestShop()) {
  const f = fakeBridge({ payments: shop.page(), ...opts });
  const clock = new HandClock();
  const on = new Map<string, () => void>();
  const target = { visibilityState: 'visible', addEventListener: (ev: string, fn: () => void) => void on.set(ev, fn) };
  const made = PlaygamaPlatform.create(['save'], new PlaygamaBridge(f.global, clock.wait), target as unknown as Document, target as unknown as Window);
  await clock.pass();
  const pg = await made;
  const muted: boolean[] = [], paused: boolean[] = [];
  pg.onHostMute((m) => muted.push(m));
  pg.onHostPause((p) => paused.push(p));
  return { f, clock, shop, pg, pay: pg.payments!, muted, paused, fire: (ev: string) => on.get(ev)?.() };
}

describe('the shop on Playgama', () => {
  it('is supported exactly where Bridge says so, and not there without Bridge', async () => {
    expect((await shopPage()).pay.supported).toBe(true);
    const none = new TestShop();
    none.supported = false;
    expect((await shopPage({}, none)).pay.supported).toBe(false);
    expect((await shopPage({ payments: undefined })).pay.supported).toBe(false);
    const doc = { addEventListener: () => {} };
    const down = await PlaygamaPlatform.create(['save'], new PlaygamaBridge({}, () => Promise.resolve()), doc as unknown as Document, doc as unknown as Window);
    expect(down.payments).toBeUndefined();
  });

  it('silences and pauses the game while the purchase window is up, paid in or closed', async () => {
    for (const paid of [true, false]) {
      const t = await shopPage();
      t.shop.window = 'open';
      const buy = t.pay.buy('gems_1');
      await t.clock.pass();
      expect([t.muted, t.paused]).toEqual([[false, true], [true]]);
      t.shop.answer(paid);
      await t.clock.pass();
      expect((await buy) !== null).toBe(paid);
      expect([t.muted, t.paused]).toEqual([[false, true, false], [true, false]]);
    }
  });

  it('a host pause inside the window ends with whichever is over last', async () => {
    const t = await shopPage();
    t.shop.window = 'open';
    const buy = t.pay.buy('gems_1');
    await t.clock.pass();
    t.f.emit('pause_state_changed', true);
    t.f.emit('pause_state_changed', false);
    expect([t.muted.at(-1), t.paused.at(-1)]).toEqual([true, true]);
    t.f.emit('pause_state_changed', true);
    t.shop.answer(true);
    await t.clock.pass();
    await buy;
    expect([t.muted.at(-1), t.paused.at(-1)]).toEqual([true, true]);
    t.f.emit('pause_state_changed', false);
    expect([t.muted.at(-1), t.paused.at(-1)]).toEqual([false, false]);
  });

  it('a window that never answers gives the game back, by the wait or by the player', async () => {
    const t = await shopPage();
    t.shop.window = 'open';
    const buy = t.pay.buy('gems_1');
    await t.clock.pass();
    t.pg.dropHostPause();
    expect(t.muted.at(-1)).toBe(false);
    await t.clock.pass(WINDOW_MS);
    expect(await buy).toBeNull();
    expect([t.muted.at(-1), t.paused.at(-1)]).toEqual([false, false]);
  });

  it('consumes only once the save got through to Bridge', async () => {
    let answer: ((ok: boolean) => void) | null = null;
    const t = await shopPage({ store: () => new Promise((yes, no) => (answer = (ok) => (ok ? yes() : no(new Error('full'))))) });
    const p = (await t.pay.buy('gems_1'))!;
    t.pg.storage.setItem('save', '{"gems":100}');
    const first = t.pay.consume(p);
    await t.clock.pass();
    expect(t.f.saved).toEqual([[['save'], ['{"gems":100}']]]);
    answer!(false);
    expect(await first).toBe(false);
    expect(t.shop.calls).toEqual(['purchase gems_1']);
    // the refused write goes out again with the next try
    const second = t.pay.consume(p);
    await t.clock.pass();
    expect(t.f.saved).toHaveLength(2);
    answer!(true);
    await t.clock.pass();
    expect(await second).toBe(true);
    expect(t.shop.paid).toEqual([]);
  });

  it('reads the list again when the line is back, once the game has asked for it', async () => {
    const t = await shopPage();
    let told = 0;
    t.pay.onLate!(() => void told++);
    t.fire('online');
    await t.clock.pass();
    expect(t.shop.calls).toEqual([]);
    await t.pay.pending();
    t.shop.pay('gems_2');
    t.fire('online');
    t.fire('online');
    await t.clock.pass();
    expect(told).toBe(1);
    expect((await t.pay.pending()).list).toEqual([{ id: 'gems_2', token: 'o1|x1' }]);
  });
});

describe('the save as the host holds it', () => {
  it('is read afresh, past this page\'s own copy; null when it is not there or cannot be read', async () => {
    const stored: Record<string, unknown> = { save: 'mine' };
    const t = await shopPage({ stored });
    t.pg.storage.setItem('save', 'mine, later');
    stored.save = 'the other tab\'s';
    expect(await t.pay.stored!('save')).toBe('the other tab\'s');
    expect(t.pg.storage.getItem('save')).toBe('mine, later');
    expect(await t.pay.stored!('nothing')).toBeNull();
    t.f.global.bridge!.storage!.get = () => Promise.reject(new Error('down'));
    expect(await t.pay.stored!('save')).toBeNull();
  });
});

describe('BridgeStore.confirm', () => {
  it('answers for every write on its way, and not at all while the save is in doubt', async () => {
    const answers: ((ok: boolean) => void)[] = [], sent: Record<string, string>[] = [];
    const host = {
      load: async (keys: string[]) => new Map(keys.map((k) => [k, ''])),
      save: (e: Map<string, string>) => {
        sent.push(Object.fromEntries(e));
        return new Promise<boolean>((r) => answers.push(r));
      },
    };
    const s = await BridgeStore.create(host, ['a'], (fn) => fn(), () => false, () => {});
    s.setItem('a', '1');
    s.setItem('b', '2');
    const said = vi.fn(), all = s.confirm().then(said);
    answers[0]!(false);
    await Promise.resolve();
    expect(said).not.toHaveBeenCalled();
    answers[1]!(true);
    await all;
    expect(said).toHaveBeenCalledWith(false);
    const again = s.confirm();
    expect(sent).toEqual([{ a: '1' }, { b: '2' }, { a: '1' }]);
    answers[2]!(true);
    expect(await again).toBe(true);
    // nothing to write: what is there is saved
    expect(await s.confirm()).toBe(true);

    const held = await BridgeStore.create({ load: async () => null, save: async () => true }, ['a'], (fn) => fn(), () => false, () => {});
    expect([held.held, await held.confirm()]).toEqual([true, false]);
  });
});

describe('the arena\'s leaderboard', () => {
  const rows = [{ id: 'u2', name: 'Bo', score: 1200, rank: 2 }, { id: 'u1', name: 'Al', score: 1500, rank: 1 }];

  it('takes the rating and reads the month, with names', async () => {
    const { f, pg } = await shopPage({ board: 'in_game', month: rows });
    pg.submitScore('arena', 1500);
    expect(await pg.monthScores('arena')).toEqual([{ rank: 1, name: 'Al', score: 1500 }, { rank: 2, name: 'Bo', score: 1200 }]);
    expect(f.scores).toEqual([['arena_rating', 1500]]);
    expect(f.lists).toEqual([['arena_rating', 'monthly']]);
    await pg.topScores('arena');
    expect(f.lists[1]).toEqual(['arena_rating', undefined]);
  });

  it('tells a month nobody is on yet from a host that keeps none', async () => {
    expect(await (await shopPage({ board: 'in_game', month: [] })).pg.monthScores('arena')).toEqual([]);
    for (const opts of [{ board: 'in_game' }, { board: 'in_game', month: 'x' }, { board: 'native', month: rows }, { month: rows }]) {
      expect(await (await shopPage(opts)).pg.monthScores('arena')).toBeNull();
    }
    const t = await shopPage({ board: 'in_game' });
    t.f.global.bridge!.leaderboards!.getEntries = () => new Promise(() => {});
    const never = t.pg.monthScores('arena');
    await t.clock.pass(BOARD_WAIT_MS);
    expect(await never).toBeNull();
  });

  it('on the web: none, or the pretend one', async () => {
    expect(await new WebPlatform('', 'localhost').monthScores('arena')).toBeNull();
    const web = new WebPlatform('?lb=fake', 'localhost');
    web.submitScore('arena', 1500);
    const list = (await web.monthScores('arena'))!;
    expect(list.find((r) => r.name === 'You')).toEqual({ rank: 5, name: 'You', score: 1500 });
  });

  it('every board is in Bridge\'s config', () => {
    const { leaderboards } = BRIDGE_CONFIG as { leaderboards: { id: string }[] };
    expect(leaderboards.map((b) => b.id).sort()).toEqual(Object.values(LEADERBOARDS).sort());
  });
});
