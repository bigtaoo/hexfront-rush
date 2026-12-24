// The rewards on the results panel: the strip in the card, the cards coming up over it, what happens
// when the results are left, and that a build without the system touches nothing.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { metaRig } from '../../../test/metaRig';
import { BOARD_HOLD_MS, REVEAL, revealEnd } from '../../result';
import { commanderLevel, xpAt } from '../core/economy/commander';
import { fakeDom, node } from '../ui/test/fakeDom';
import type { FakeNode } from '../ui/test/fakeNode';
import { FLIP_AT, FLIP_HOLD_MS, ResultRewards, STRIP_AT } from './ResultRewards';
import { OWED, RewardsSystem } from './rewards';
import { TroopTally } from './TroopTally';

beforeEach(() => {
  vi.useFakeTimers();
  fakeDom();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function rig(level = 5, desk = true) {
  const r = metaRig({ level, makers: { rewards: (h) => new RewardsSystem(h) } });
  r.hub.start();
  const panel = node(document.createElement('div')), stats = node(document.createElement('table')), tip = node(document.createElement('p'));
  stats.id = 'resStats';
  Object.assign(stats, { after: (e: FakeNode) => panel.insertBefore(e, tip) });
  const left = node(document.createElement('div'));
  left.className = 'resL';
  panel.append(left, stats, tip);
  document.body.append(panel as unknown as Node);
  const open = vi.fn(), table = { open, depth: 0 };
  const g = { state: 'match', meta: { home: { stack: desk ? table : null } }, hub: r.hub, stats: { troops: new TroopTally() }, ads: { busy: false, offer: vi.fn((): 'ad' | null => 'ad') } };
  const results = new ResultRewards(g);
  const el = panel as unknown as HTMLElement;
  results.leave(); // the match begins
  await vi.dynamicImportSettled();
  await vi.advanceTimersByTimeAsync(0);
  /** The results come up, and what Game.showResult does next. */
  const end = async (won = true): Promise<void> => {
    g.state = 'result';
    results.show(el, true);
    r.hub.bus.emit('match', { kind: { kind: 'stage', id: 0 }, mode: 'stage', won, secs: 200, goals: 1, flips: 0, units: { militia: 4 }, builds: {}, events: {} });
    await vi.advanceTimersByTimeAsync(0);
  };
  const bar = (): FakeNode | null => panel.querySelector('.m-rewards-bar');
  return Object.assign(r, { g, results, open, table, panel, el, end, bar, tiles: () => bar()!.querySelectorAll('.m-tile') });
}

describe('the strip', () => {
  it('lies under the stats with all the match brought, and one way to the cards and one to the report', async () => {
    const r = await rig();
    await r.end();
    expect(r.panel.children.map((c) => c.className)).toEqual(['resL', '', 'm-root m-rewards-bar', '']);
    const goods = r.save.meta.crowns;
    expect(r.tiles()[0]!.getAttribute('aria-label')).toContain(String(goods));
    expect(r.panel.querySelectorAll('.m-rewards-cards')).toHaveLength(1);
    expect(r.panel.querySelectorAll('.m-rewards-report')).toHaveLength(1);
  });

  it('lies under the score where the card\'s halves stand side by side', async () => {
    const r = await rig(), under = () => r.bar()!.parentElement as unknown as FakeNode;
    await r.end();
    expect(under()).toBe(r.panel);
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    r.results.leave();
    await r.end();
    expect(under().className).toBe('resL');
    expect(r.panel.querySelectorAll('.m-rewards-bar')).toHaveLength(1);
  });

  it('says under it all what the next match is good for, by what the save holds once all have counted the match', async () => {
    const r = await rig();
    r.hub.bus.on('match', () => void (r.save.meta.xp += 7));
    await r.end();
    const said = r.panel.querySelector('.m-rewards-next')!, { xp } = r.save.meta;
    expect(said.textContent).toContain(String(xpAt(commanderLevel(xp) + 1) - xp));
  });

  it('takes in the campaign\'s one-off rewards given while the match is told', async () => {
    const r = await rig();
    r.hub.bus.on('match', () => void r.hub.wallet.grant([{ k: 'gems', n: 40 }], 'campaign'));
    await r.end();
    expect(r.tiles().map((t) => t.getAttribute('aria-label')).join()).toContain('×40');
  });

  it('grows by the card that was turned, and then offers the other two', async () => {
    const r = await rig();
    await r.end();
    const cards = () => r.panel.querySelector('.m-rewards-cards');
    expect(cards()!.classList.contains('ready')).toBe(true);
    r.hub.registry.get('rewards').pick(0);
    expect(cards()!.classList.contains('ready')).toBe(false);
    // while the ad for them is on its way, no second panel to ask for a second one
    r.g.ads.busy = true;
    cards()!.click();
    expect(r.open).not.toHaveBeenCalled();
    r.g.ads.busy = false;
    cards()!.click();
    expect(r.open).toHaveBeenCalledExactlyOnceWith('rewards.flip');
    r.hub.registry.get('rewards').takeRest(r.hub.registry.get('rewards').hand!, false);
    expect(cards()).toBeNull();
  });

  it('keeps the way to the other two till the results are left, though no ad was there when the card was turned', async () => {
    const r = await rig(), sys = r.hub.registry.get('rewards');
    await r.end();
    const cards = () => r.panel.querySelector('.m-rewards-cards');
    r.g.ads.offer.mockReturnValue(null);
    sys.pick(0);
    expect(cards()).toBeNull();
    // the panel is closed, and an ad is to be had now
    r.g.ads.offer.mockReturnValue('ad');
    await vi.advanceTimersByTimeAsync(1000);
    expect(cards()).not.toBeNull();
    const el = cards();
    await vi.advanceTimersByTimeAsync(60_000);
    // the same button: a focus or a tap on its way is not lost
    expect(cards()).toBe(el);
    cards()!.click();
    expect(r.open).toHaveBeenLastCalledWith('rewards.flip');
    r.g.state = 'menu';
    r.results.leave();
    const asked = r.g.ads.offer.mock.calls.length;
    await vi.advanceTimersByTimeAsync(5000);
    expect(r.g.ads.offer.mock.calls).toHaveLength(asked);
  });

  it('says in a line why a repeat of an easy stage paid less, and nothing when it did not', async () => {
    const r = await rig();
    vi.spyOn(r.hub, 'power').mockReturnValue(1000);
    await r.end();
    const why = r.panel.querySelectorAll('.m-rewards-why');
    expect(why).toHaveLength(1);
    for (const n of ['560', '1000', '40%', '2']) expect(why[0]!.textContent).toContain(n);
    r.results.leave();
    vi.spyOn(r.hub, 'power').mockReturnValue(600);
    await r.end();
    expect(r.panel.querySelectorAll('.m-rewards-why')).toHaveLength(0);
  });

  it('says that the bag is full, or nearly, when the match dropped a piece, and nothing when it did not', async () => {
    const r = await rig(), bag = { full: false, low: false, room: 40 };
    const get = r.hub.registry.get.bind(r.hub.registry);
    vi.spyOn(r.hub.registry, 'get').mockImplementation(((id: 'gear') => ((id as string) === 'gear' ? { bag } : get(id))) as never);
    const drop = r.hub.bus.on('match', () => r.hub.bus.emit('grant', { items: [{ k: 'gear', n: 1 }], from: 'gear_drop' } as never));
    vi.spyOn(r.hub, 'power').mockReturnValue(600);
    const says = async (): Promise<string[]> => {
      await r.end();
      const got = r.panel.querySelectorAll('.m-rewards-why').map((p) => p.textContent);
      r.results.leave();
      return got;
    };
    expect(await says()).toEqual([]);
    Object.assign(bag, { low: true, room: 3 });
    expect(await says()).toEqual(['Free places left in the bag: 3']);
    Object.assign(bag, { full: true, room: 0 });
    expect(await says()).toEqual(['The bag is full']);
    // a match that paid less as well says both, in one paragraph
    vi.spyOn(r.hub, 'power').mockReturnValue(1000);
    const [both, ...more] = await says();
    expect(more).toEqual([]);
    expect(both).toMatch(/40%.*The bag is full$/);
    vi.spyOn(r.hub, 'power').mockReturnValue(600);
    drop();
    expect(await says()).toEqual([]);
  });

  it('has no buttons without a shell, and the card is given all the same', async () => {
    const r = await rig(5, false);
    await r.end();
    expect(r.panel.querySelectorAll('button')).toHaveLength(0);
    const got = r.hear('grant');
    r.g.state = 'menu';
    r.results.leave();
    expect(got.map((g) => g.from)).toEqual(['flip']);
    expect(r.save.meta.seen[OWED]).toBeUndefined();
  });

  it('is gone when the results come back after their replay, and nothing is paid again', async () => {
    const r = await rig();
    await r.end();
    r.g.state = 'match';
    r.results.leave();
    const had = JSON.stringify(r.save);
    r.g.state = 'result';
    r.results.show(r.el, false);
    await vi.advanceTimersByTimeAsync(5000);
    expect(r.bar()).toBeNull();
    expect(JSON.stringify(r.save)).toBe(had);
    expect(r.open).toHaveBeenCalledTimes(0);
  });
});

describe('the cards over the results', () => {
  it('come up by themselves once the entrance is over, with the board behind held', async () => {
    expect(STRIP_AT).toBe(REVEAL.find(([s]) => s === '.m-rewards-bar')![1]);
    expect(FLIP_AT).toBeGreaterThanOrEqual(revealEnd(false));
    expect(FLIP_AT + FLIP_HOLD_MS).toBeGreaterThanOrEqual(BOARD_HOLD_MS);
    const r = await rig();
    await r.end();
    await vi.advanceTimersByTimeAsync(FLIP_AT - 5);
    expect(r.open).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(10);
    expect(r.open).toHaveBeenCalledExactlyOnceWith('rewards.flip');
    expect(r.results.holds(performance.now())).toBe(true);
    expect(r.results.holds(performance.now() + FLIP_HOLD_MS)).toBe(false);
  });

  it.each([
    ['after a loss', (r: Rig) => r.end(false)],
    ['when the results were left', async (r: Rig) => { await r.end(); r.g.state = 'menu'; r.results.leave(); }],
    ['under another panel', async (r: Rig) => { r.table.depth = 1; await r.end(); }],
    ['under an ad', async (r: Rig) => { r.g.ads.busy = true; await r.end(); }],
  ])('do not come up %s', async (_, go) => {
    const r = await rig();
    await go(r);
    await vi.advanceTimersByTimeAsync(5000);
    expect(r.open).not.toHaveBeenCalled();
  });
});
type Rig = Awaited<ReturnType<typeof rig>>;

describe('without the system in the build', () => {
  it('nothing on the panel, in the save or on the board\'s hold changes', async () => {
    const r = await rig(0), save = JSON.stringify(r.save), dom = r.panel.children.length;
    const built = vi.spyOn(document, 'createElement');
    await r.end();
    await vi.advanceTimersByTimeAsync(5000);
    r.results.leave();
    expect(r.panel.children).toHaveLength(dom);
    expect(built).not.toHaveBeenCalled();
    expect([JSON.stringify(r.save), r.writes, r.results.holds(performance.now())]).toEqual([save, 0, false]);
  });
});
