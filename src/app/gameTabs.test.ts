// Two tabs of one player as whole games: the real Game with its save, its hub and its page listeners,
// over one store. The class by itself is otherTab.test.ts; here is what the game does with it (D567,
// D595, D598): on which screens the newer save is taken, which writes are held back, when a day begins.

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FakePayments } from '../platform/fakePayments';
import { SafeStore, type Platform } from '../platform/types';
import { DAY, grownSave, NOON } from '../test/metaRig';
import { Game, type AppState } from './game';
import { PageWiring } from './pageWiring';
import { loadSave, persist, SAVE_KEY } from './save';

vi.mock('../view/renderer', () => ({ Renderer: class { reset(): void {} setView(): void {} } }));
vi.mock('./menuBoard', () => ({ MenuBoard: class { wire(): void {} } }));
vi.mock('./screens', () => ({ Screens: class { menu(): void {} } }));
vi.mock('./meta', () => ({ Meta: class { home = { shown: () => undefined, scene: () => null }; wire(): void {} } }));
vi.mock('./audio', async (real) => ({ ...(await real<object>()), Sound: page.anything }));
vi.mock('./dom', async (real) => ({ ...(await real<object>()), $: () => page.anything, updateMuteIcon: () => undefined, applyTexts: () => undefined, refit: () => undefined }));

/** Whatever is asked of it, it has it, and it is this again. */
const page = vi.hoisted(() => {
  const anything: unknown = new Proxy(function () {}, {
    get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : key === Symbol.iterator ? () => [].values() : key === 'then' ? undefined : anything),
    set: () => true, apply: () => anything, construct: () => anything as object,
  });
  /** The listeners of the page made last, by event. */
  const on = new Map<string, () => void>();
  return { anything, on, hidden: false };
});

const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
const SEEN: AppState[] = ['menu', 'howto', 'campaign', 'brief', 'result'], BUSY: AppState[] = ['match', 'online', 'boot'];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOON });
  page.hidden = false;
  const listen = (name: string, fn: () => void): void => void page.on.set(name, fn);
  const over = (own: object): unknown => new Proxy(own, { get: (o, k) => (k in o ? o[k as keyof typeof o] : page.anything) });
  vi.stubGlobal('document', over({ get hidden() { return page.hidden; }, addEventListener: listen, fonts: { ready: new Promise(() => undefined) } }));
  vi.stubGlobal('window', over({ addEventListener: listen }));
  vi.stubGlobal('location', { search: '', protocol: 'http:', hostname: 'x.test', host: 'x.test' });
});

/** One store and the host's purchases, and tabs over them; `slow`: storage answers in its own time. */
function player(slow = false) {
  const store = new SafeStore(null), pay = new FakePayments();
  const stored = (key: string): string | null | Promise<string | null> => (slow ? settle().then(() => store.getItem(key)) : store.getItem(key));
  pay.stored = async (key) => store.getItem(key);
  persist(store, grownSave());
  const tab = () => {
    const platform = { storage: store, stored, payments: pay, rewardedReady: () => false, gameplayStop() {}, submitScore() {}, track() {}, flush() {}, onHostMute() {}, onHostPause() {} };
    const g = new Game(page.anything as never, platform as unknown as Platform, loadSave(store), { meta: 5 } as never);
    page.on.clear();
    new PageWiring(g, g.platform, () => undefined);
    g.toMenu();
    return Object.assign(g, {
      back: page.on.get('visibilitychange')!, turnedTo: page.on.get('focus')!,
      write: (wins: number) => ((g.save.wins = wins), g.persist()),
    });
  };
  return { store, pay, tab, kept: () => loadSave(store), rev: () => (JSON.parse(store.getItem(SAVE_KEY)!) as { rev: number }).rev };
}

describe('coming back to a tab another has gone on from (D567)', () => {
  it.each(SEEN)('on the %s screen the newer save takes the place of its own', (state) => {
    for (const how of ['back', 'turnedTo'] as const) {
      const p = player(), a = p.tab(), b = p.tab(), was = b.save;
      b.state = state;
      a.write(5);
      b[how]();
      expect([b.save.wins, b.save === was, b.state], how).toEqual([5, true, 'menu']);
      b.write(b.save.wins + 1);
      expect(p.kept().wins, how).toBe(6);
    }
  });

  it.each(BUSY)('on the %s screen it is left alone', (state) => {
    const p = player(), a = p.tab(), b = p.tab();
    b.state = state;
    a.write(5);
    b.back();
    expect([b.save.wins, b.state]).toEqual([0, state]);
  });
});

describe('a tab out of sight (D595)', () => {
  it('writes nothing over what another has gone on to, and as ever while nobody has', () => {
    const p = player(), a = p.tab(), b = p.tab();
    page.hidden = true;
    b.write(1);
    expect(p.kept().wins).toBe(1);
    a.back(); // hidden still: no look
    expect(a.save.wins).toBe(0);
    page.hidden = false;
    a.back();
    a.write(2);
    page.hidden = true;
    b.write(9);
    expect(p.kept().wins).toBe(2);
  });

  it('begins no new day; it begins when the player is back, on the save that is newest', () => {
    const p = player(), a = p.tab(), b = p.tab(), days: number[] = [];
    b.hub.bus.on('day', () => days.push(b.save.wins));
    page.hidden = true;
    vi.setSystemTime(NOON + DAY);
    b.hub.look();
    expect(days).toEqual([]);
    page.hidden = false;
    a.write(5);
    b.back();
    expect(days).toEqual([5]);
  });

  it('nor does an offer, whose date would go over what the other tab wrote (D631)', async () => {
    const p = player(true), a = p.tab(), b = p.tab(); // the prices are not in yet
    a.write(5);
    b.back();
    for (let i = 0; i < 5; i++) await settle();
    expect([p.kept().wins, b.save.wins]).toEqual([5, 5]);
  });

  it('nor does one begin while the platform has not said what is stored', async () => {
    const p = player(true), a = p.tab(), b = p.tab(), days: number[] = [];
    await settle(); // the prices are in, and the week's offer that each began with them is written
    b.hub.bus.on('day', () => days.push(b.save.wins));
    a.write(5);
    vi.setSystemTime(NOON + DAY);
    b.back();
    b.hub.look();
    expect([days, p.kept().wins]).toEqual([[], 5]);
    await vi.waitFor(() => expect(days).toEqual([5]));
  });
});

describe('goods another tab was given (D598)', () => {
  /** `a` was given 160 gems for a purchase the host still lists; `b` is older and has seen nothing. */
  async function bought(slow = false) {
    const p = player(slow), a = p.tab(), b = p.tab();
    await settle();
    p.pay.stuck = true;
    const had = b.save.meta.gems;
    await a.hub.till.buy('gems_1');
    p.pay.stuck = false;
    const paid = p.pay.open[0]!, gems = a.save.meta.gems;
    expect(gems).toBeGreaterThan(had);
    return { ...p, a, b, paid, gems, had };
  }

  it.each([false, true])('a window that answers with that purchase brings the other tab\'s save here (slow host: %s)', async (slow) => {
    const { b, pay, paid, gems, kept } = await bought(slow);
    vi.spyOn(pay, 'buy').mockResolvedValueOnce(paid);
    expect(await b.hub.till.buy('gems_1')).toBeNull();
    await settle();
    b.persist();
    await vi.waitFor(() => expect([b.save.meta.gems, kept().meta.gems, pay.open.length]).toEqual([gems, gems, 0]));
  });

  it.each([false, true])('found in a match: the match goes on, nothing of it goes over the goods, and the menu has them (slow host: %s)', async (slow) => {
    const { b, pay, gems, had, kept } = await bought(slow);
    b.state = 'match';
    await b.hub.till.restore();
    b.write(1);
    expect([b.state, b.save.meta.gems, kept().meta.gems]).toEqual(['match', had, gems]);
    b.toMenu();
    await vi.waitFor(() => expect([b.save.meta.gems, kept().meta.gems, pay.open.length]).toEqual([gems, gems, 0]));
    b.write(7);
    expect(kept()).toMatchObject({ wins: 7, meta: { gems } });
  });

  it.each([false, true])('writes go on when the other\'s save is no newer after all (slow host: %s)', async (slow) => {
    const { b, kept } = await bought(slow);
    b.save.rev += 100;
    await b.hub.till.restore();
    await settle();
    b.write(3);
    expect(kept().wins).toBe(3);
  });
});
