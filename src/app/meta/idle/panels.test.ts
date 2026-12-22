// The mine cart's panel, on a small DOM (ui/test/fakeDom.ts) over a real hub.

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { grownSave, metaRig, type RigOptions } from '../../../test/metaRig';
import { loadSave, SAVE_KEY } from '../../save';
import { IDLE_ECONOMY as E } from '../core/economy/idle';
import type { MetaDeps } from '../core/metaDeps';
import type { Reward } from '../core/reward';
import { metaLang } from '../ui/MetaLang';
import type { PanelCtx } from '../ui/panel';
import { PanelBook } from '../ui/PanelBook';
import { fakeDom, node } from '../ui/test/fakeDom';
import type { FakeNode } from '../ui/test/fakeNode';
import { cartIcon } from './cartIcon';
import { HOUR_MS as H } from './haul';
import { IdleSystem } from './idle';
import type { IdlePanel } from './IdlePanel';
import panels from './panels';

beforeAll(() => metaLang.load());
beforeEach(() => {
  vi.useFakeTimers();
  fakeDom();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

type How = 'ad' | 'free' | null;

function rig(o: RigOptions = {}) {
  const r = metaRig({ ...o, makers: { idle: (h) => new IdleSystem(h) } });
  r.hub.start();
  /** The ad being watched: what the platform will call, if it ever does. */
  const ad: { how: How; end: ((ok: boolean) => void) | null } = { how: 'ad', end: null };
  const ads: MetaDeps['ads'] = {
    offer: (p) => (r.hub.quota.left(p) > 0 ? ad.how : null),
    watch: (p, done) => {
      ad.end = (ok) => {
        if (ok) r.hub.quota.use(p);
        done(ok);
      };
    },
  };
  const deps = { hub: r.hub, ads } as unknown as MetaDeps;
  const open = () => {
    const body = node(document.createElement('div')), foot = node(document.createElement('div')), head = node(document.createElement('div'));
    const gain = vi.fn((_: readonly Reward[]) => Promise.resolve());
    const ctx = { id: 'idle', body, foot, head, alive: true, close: vi.fn(), open: vi.fn(), toast: vi.fn(), info: vi.fn(), sound: vi.fn(), gain };
    const panel = panels(deps).idle!() as IdlePanel;
    panel.build(ctx as unknown as PanelCtx);
    return { body, foot, gain, ctx, panel, claim: foot.querySelectorAll('button')[0]!, rush: foot.querySelectorAll('button')[1]! };
  };
  /** Time goes by with the panel open: the clock, then the panel's own second. */
  const pass = (hours: number): void => {
    r.at += hours * H;
    vi.advanceTimersByTime(1000);
  };
  return Object.assign(r, { ad, deps, open, pass });
}
const gone = (n: FakeNode): boolean => n.classList.contains('m-idle-none');
const off = (n: FakeNode): boolean => (n as unknown as HTMLButtonElement).disabled || n.classList.contains('off');
const state = (body: FakeNode): string => body.querySelector('.m-idle-state')!.textContent;
const rows = (body: FakeNode): FakeNode[] => body.querySelector('.m-stats')!.children.filter((x) => !gone(x));
const tiles = (body: FakeNode): number => body.querySelectorAll('.m-tile').length;

describe('the mine cart\'s panel', () => {
  it('is found by the shell', () => {
    expect(PanelBook.found(rig().deps).has('idle')).toBe(true);
  });

  it('a cart just emptied: nothing to claim, and it says so', () => {
    const p = rig().open();
    expect([tiles(p.body), off(p.claim), gone(p.rush)]).toEqual([0, true, false]);
    expect(p.body.textContent).toContain('0:00 / 8:00:00');
    expect(state(p.body)).toContain('8:00:00');
    expect(gone(p.body.querySelectorAll('.m-idle-note')[0]!)).toBe(false);
  });

  it('goes on by itself: the time, the load, then full', () => {
    const r = rig(), p = r.open();
    r.pass(3);
    expect(p.body.textContent).toContain('3:00:00 / 8:00:00');
    expect([tiles(p.body) > 1, off(p.claim), p.claim.querySelector('.m-dot')!.classList.contains('off')]).toEqual([true, false, true]);
    r.pass(20);
    expect(state(p.body)).toBe('The cart is full');
    expect(p.body.textContent).toContain('8:00:00 / 8:00:00');
    expect(p.claim.querySelector('.m-dot')!.classList.contains('off')).toBe(false);
    // nothing more is on its way
    expect(rows(p.body)).toHaveLength(3);
  });

  it('a second in which nothing came builds nothing anew', () => {
    const r = rig(), p = r.open();
    r.pass(3);
    const tile = p.body.querySelector('.m-tile'), label = p.claim.firstElementChild, before = state(p.body);
    r.pass(1 / 3600);
    expect([p.body.querySelector('.m-tile') === tile, p.claim.firstElementChild === label]).toEqual([true, true]);
    expect(state(p.body)).not.toBe(before);
  });

  it('says what the rate is made of, and only what there is', () => {
    const r = rig();
    r.save.meta.build[1] = 10;
    const text = rows(r.open().body).map((x) => x.textContent);
    expect(text).toHaveLength(5); // the whole, the cart, the mine, the next card, the next plan
    expect(text[0]).toContain(String(E.base + 10 * E.perMine));
    expect(text[1]).toContain(String(E.base));
    expect(text[2]).toContain('10');
    expect(text[2]).toContain(`+${10 * E.perMine}`);
  });

  it('a claim shows what the cart held, empties it and the buttons follow', () => {
    const r = rig(), p = r.open(), before = r.hub.wallet.count('crowns');
    r.pass(8);
    const held = r.hub.registry.get('idle').inside();
    p.claim.click();
    expect(p.gain).toHaveBeenCalledExactlyOnceWith(held);
    expect(r.hub.wallet.count('crowns') - before).toBe(held.find((x) => x.k === 'crowns')!.n);
    expect([tiles(p.body), off(p.claim)]).toEqual([0, true]);
  });

  it('a quick haul comes when the ad is over, the cart as it was; without the end nothing does', () => {
    const r = rig(), p = r.open();
    r.pass(3);
    const held = tiles(p.body);
    p.rush.click();
    expect(p.gain).not.toHaveBeenCalled(); // still playing
    r.ad.end!(false);
    expect([p.gain.mock.calls.length, r.hub.quota.left('idle_rush')]).toEqual([0, 3]);
    p.rush.click();
    r.ad.end!(true);
    expect([p.gain.mock.calls.length, r.hub.quota.left('idle_rush'), tiles(p.body)]).toEqual([1, 2, held]);
    expect(p.body.textContent).toContain('Left today: 2');
  });

  it('an ad that ends after the panel is gone pays, and shows nothing', () => {
    const r = rig(), p = r.open(), before = r.hub.wallet.count('crowns');
    p.rush.click();
    p.ctx.alive = false;
    p.panel.drop();
    r.ad.end!(true);
    expect([p.gain.mock.calls.length, r.hub.wallet.count('crowns') > before]).toEqual([0, true]);
  });

  it('no button when today\'s are used, nor where no ad can play', () => {
    const r = rig(), p = r.open();
    for (let i = 0; i < 3; i++) {
      p.rush.click();
      r.ad.end!(true);
    }
    expect([gone(p.rush), p.body.textContent.includes('No quick hauls left')]).toEqual([true, true]);
    const none = rig();
    none.ad.how = null;
    const q = none.open();
    expect([gone(q.rush), q.body.textContent.includes('uick haul')]).toEqual([true, false]);
  });

  it('stops counting when it goes', () => {
    const r = rig(), p = r.open();
    p.panel.drop();
    const was = state(p.body);
    r.pass(2);
    expect([state(p.body), vi.getTimerCount()]).toEqual([was, 0]);
  });

  it('opens on a grown save, a broken one and with the system off', () => {
    const raw = { ...JSON.parse(JSON.stringify(grownSave())), meta: { v: 1, idle: { at: 'x', n: -4 }, build: 'no' } };
    const broken = loadSave({ getItem: (k: string) => (k === SAVE_KEY ? JSON.stringify(raw) : null), setItem: () => undefined });
    for (const o of [{ save: grownSave() }, { save: broken }, { level: 0 }] as RigOptions[]) {
      const r = rig(o), p = r.open();
      r.pass(9);
      expect(p.body.textContent).not.toMatch(/NaN|undefined|null/);
      if (o.level === 0) {
        expect([off(p.claim), gone(p.rush) || r.ad.end === null]).toEqual([true, true]);
        p.claim.click();
        expect(p.gain).not.toHaveBeenCalled();
      }
    }
  });
});

describe('the cart\'s picture', () => {
  it('is one the page can show, whatever has been drawn', () => {
    for (const load of [{ ratio: 0, full: false }, { ratio: 0.5, full: false }, { ratio: 1, full: true }]) {
      expect(['in_idle', 'cart_empty', 'cart_half', 'cart_full']).toContain(cartIcon(load));
    }
  });
});
