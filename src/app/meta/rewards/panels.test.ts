// The three cards' panel and the battle report, on a small DOM over a real hub.

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { metaRig } from '../../../test/metaRig';
import type { MetaDeps } from '../core/metaDeps';
import type { Reward } from '../core/reward';
import { metaLang } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { PanelBook } from '../ui/PanelBook';
import { fakeDom, node } from '../ui/test/fakeDom';
import type { FakeNode } from '../ui/test/fakeNode';
import { ASK_AGAIN_MS } from './FlipPanel';
import panels from './panels';
import { RewardsSystem } from './rewards';

beforeAll(() => metaLang.load());
beforeEach(() => {
  vi.useFakeTimers();
  fakeDom();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

type Offer = 'ad' | 'free' | null;
function rig() {
  const r = metaRig({ makers: { rewards: (h) => new RewardsSystem(h) } });
  r.hub.start();
  const sys = r.hub.registry.get('rewards');
  const asked: ((earned: boolean) => void)[] = [];
  const ads = { how: 'ad' as Offer, offer: () => ads.how, watch: (_: string, done: (ok: boolean) => void) => void asked.push(done) };
  const deps = { hub: r.hub, ads } as unknown as MetaDeps;
  const open = (id: 'rewards.flip' | 'rewards.board') => {
    const body = node(document.createElement('div')), foot = node(document.createElement('div'));
    const ctx = { id, body, foot, head: foot, alive: true, close: vi.fn(), gain: vi.fn((_: Reward[]) => Promise.resolve()), sound: vi.fn(), open: vi.fn(), toast: vi.fn(), info: vi.fn() };
    const panel = panels(deps)[id]!() as MetaPanel;
    panel.build(ctx as unknown as PanelCtx, undefined);
    return { ctx, body, foot, panel, cards: () => body.querySelector('.m-deal')!.children };
  };
  const win = (won = true): void =>
    r.hub.bus.emit('match', { kind: { kind: 'stage', id: 0 }, mode: 'stage', won, secs: 200, goals: 1, flips: 0, units: { militia: 4 }, builds: {}, events: {} });
  return Object.assign(r, { sys, ads, asked, open, win });
}
const settled = (): Promise<unknown> => vi.advanceTimersByTimeAsync(3000);
const shown = (foot: FakeNode): string[] => foot.children.filter((b) => !b.classList.contains('hidden') && !b.classList.contains('m-rewards-gone')).map((b) => b.textContent);

describe('the three cards', () => {
  it('are found by the shell, with the report', () => {
    const book = PanelBook.found({} as MetaDeps);
    expect([book.has('rewards.flip'), book.has('rewards.board')]).toEqual([true, true]);
  });

  it('give the one that is turned, saved with the tap, and then show the others', async () => {
    const r = rig();
    r.win();
    const hand = r.sys.hand!, p = r.open('rewards.flip'), got = r.hear('grant');
    expect(shown(p.foot)).toEqual([]);
    // nor does Enter find one: it takes a panel's main button without looking whether it shows
    expect(p.foot.children.map((b) => (b as unknown as { disabled: boolean }).disabled)).toEqual([true, true]);
    p.cards()[1]!.click();
    expect(got.map((g) => [g.from, g.items])).toEqual([['flip', [hand.cards[1]]]]);
    expect(JSON.parse(r.disk).meta.seen['rewards.owed']).toBeUndefined();
    await settled();
    p.cards()[0]!.click();
    p.cards()[2]!.click();
    expect(got).toHaveLength(1);
    expect(p.cards().map((c) => c.classList.contains('dim'))).toEqual([true, false, true]);
    expect(shown(p.foot)).toHaveLength(2);
    // a key closes, it does not start an ad
    expect(p.foot.children.map((b) => b.hasAttribute('data-main'))).toEqual([false, true]);
  });

  it('give the other two for an ad watched to its end, and nothing for one that was not', async () => {
    const r = rig();
    r.win();
    const p = r.open('rewards.flip'), got = r.hear('grant');
    p.cards()[0]!.click();
    await settled();
    const rest = p.foot.children[0]!;
    rest.click();
    rest.click(); // a second tap does not line up a second ad
    expect(r.asked).toHaveLength(1);
    r.asked[0]!(false);
    expect(got).toHaveLength(1);
    expect(shown(p.foot)).toHaveLength(2);
    await settled();
    rest.click();
    r.asked[1]!(true);
    r.asked[1]!(true);
    expect(got).toHaveLength(2);
    expect(p.ctx.gain).toHaveBeenCalledTimes(1);
    expect(p.cards().some((c) => c.classList.contains('dim'))).toBe(false);
    expect(shown(p.foot)).toHaveLength(1);
  });

  it('close as ever under an ad that never answers, and ask for it anew when opened again', async () => {
    const r = rig();
    r.win();
    const p = r.open('rewards.flip');
    p.cards()[0]!.click();
    await settled();
    p.foot.children[0]!.click();
    p.foot.children[1]!.click();
    expect(p.ctx.close).toHaveBeenCalledTimes(1);
    const again = r.open('rewards.flip');
    await settled();
    again.foot.children[0]!.click();
    expect(r.asked).toHaveLength(2);
  });

  it('let the ad be asked for again when it does not answer, and pay once whichever does', async () => {
    const r = rig();
    r.win();
    const p = r.open('rewards.flip'), got = r.hear('grant'), rest = p.foot.children[0]!;
    p.cards()[0]!.click();
    await settled();
    rest.click();
    await vi.advanceTimersByTimeAsync(ASK_AGAIN_MS - 1);
    rest.click();
    expect(r.asked).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    rest.click();
    expect(r.asked).toHaveLength(2);
    r.asked[0]!(true);
    r.asked[1]!(true);
    expect(got.map((g) => g.items.length)).toEqual([1, 2]);
    expect(p.ctx.gain).toHaveBeenCalledTimes(1);
    expect(shown(p.foot)).toHaveLength(1);
  });

  it('leave no clock running when the panel goes under an ad', async () => {
    const r = rig();
    r.win();
    const p = r.open('rewards.flip');
    p.cards()[0]!.click();
    await settled();
    p.foot.children[0]!.click();
    p.panel.drop?.();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('have no such button where there is no ad to watch', async () => {
    const r = rig();
    r.ads.how = null;
    r.win();
    const p = r.open('rewards.flip');
    p.cards()[2]!.click();
    await settled();
    expect(shown(p.foot)).toHaveLength(1);
  });

  it('lie as they were when the panel is built again', async () => {
    const r = rig();
    r.win();
    r.open('rewards.flip').cards()[2]!.click();
    await settled();
    const got = r.hear('grant'), again = r.open('rewards.flip');
    await settled();
    again.cards()[0]!.click();
    await settled();
    expect(got).toHaveLength(0);
    expect(again.cards().map((c) => c.classList.contains('dim'))).toEqual([true, true, false]);
  });

  it('stay face down where no ad can ever play and the free turn is used up: nobody is shown what they cannot have (D660)', async () => {
    const r = rig();
    r.win();
    r.hub.quota.adless = () => true;
    r.ads.how = null;
    const ups = (p: ReturnType<typeof r.open>): boolean[] => p.cards().map((c) => c.classList.contains('up'));
    const p = r.open('rewards.flip');
    p.cards()[1]!.click();
    await settled();
    expect([ups(p), shown(p.foot).length]).toEqual([[false, true, false], 1]);
    // built again: the one that was turned, and no other
    const again = r.open('rewards.flip');
    await settled();
    expect(ups(again)).toEqual([false, true, false]);
    // an adblocker, or the day's ads used up: as before
    r.hub.quota.adless = () => false;
    const other = r.open('rewards.flip');
    await settled();
    expect(ups(other)).toEqual([true, true, true]);
  });

  it('go with the results they lay over', () => {
    const r = rig();
    r.win();
    const p = r.open('rewards.flip');
    r.sys.settle();
    expect(p.ctx.close).toHaveBeenCalled();
    p.panel.drop?.();
  });

  it('are not there after a loss', () => {
    const r = rig();
    r.win(false);
    expect(r.sys.hand).toBeNull();
    expect(r.open('rewards.flip').body.querySelector('.m-deal')).toBeNull();
  });
});

describe('the battle report', () => {
  const line = { out: 0, downs: 0, wreck: 0, razed: 0, heal: 0 };
  const names = (body: FakeNode): string[] => body.querySelector('.m-rewards-rows')!.children.map((x) => x.children.map((c) => (c.querySelector('b') ?? c).textContent).join('|'));

  it('orders the troops by the column tapped and marks the best', () => {
    const r = rig();
    r.sys.board = [{ ...line, unit: 0, out: 9, downs: 2 }, { ...line, unit: 5, out: 2, downs: 7, wreck: 340 }];
    const { body } = r.open('rewards.board');
    expect(names(body)).toEqual(['Ogre Brute|2|7|340', 'Militia|9|2|–']);
    expect(body.querySelectorAll('.best')).toHaveLength(1);
    body.querySelectorAll('.m-rewards-col')[0]!.click();
    expect(names(body)[0]).toBe('Militia|9|2|–');
  });

  it('says so when nobody went out', () => {
    expect(rig().open('rewards.board').body.querySelector('.m-hint')!.textContent).not.toBe('');
  });
});
