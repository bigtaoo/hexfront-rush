// The button that asked for an ad shows that it is on its way (adWait.ts, D657).

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { adWait, AdWait } from './adWait';
import { MetaButton } from './meta/ui/MetaButton';
import { fakeDom, node } from './meta/ui/test/fakeDom';

beforeEach(() => void fakeDom());
afterEach(() => {
  adWait.end();
  vi.unstubAllGlobals();
});
const button = (): HTMLButtonElement => document.createElement('button');
const waits = (e: Element): string | null => node(e).getAttribute('aria-busy');

describe('AdWait', () => {
  it('marks the button that asked from the ask to the end', () => {
    const w = new AdWait(), b = button();
    w.mark(b);
    expect(waits(b)).toBe(null);
    w.start();
    expect([waits(b), w.on(b)]).toEqual(['true', true]);
    w.end();
    expect([waits(b), w.on(b)]).toEqual([null, false]);
    w.start(); // an ad nobody's button asked for
    expect(waits(b)).toBe(null);
  });

  it('knows the last button that asked, not one before it', () => {
    const w = new AdWait(), [a, b] = [button(), button()];
    w.mark(a);
    w.mark(b);
    w.start();
    expect([waits(a), waits(b)]).toEqual([null, 'true']);
    w.mark(a); // tapped under the ad: what waits is still b
    w.end();
    expect([waits(a), waits(b)]).toEqual([null, null]);
  });
});

describe('a meta button that plays an ad', () => {
  it('waits with it and asks for no second one; a drawing in between changes nothing', () => {
    const onTap = vi.fn(() => adWait.start());
    const b = new MetaButton({ label: 'Haul', ad: true, onTap }), e = node(b.el);
    e.click();
    b.set({ label: 'Haul again' });
    e.click();
    expect([onTap.mock.calls.length, waits(b.el)]).toEqual([1, 'true']);
    adWait.end();
    e.click();
    expect(onTap).toHaveBeenCalledTimes(2);
  });

  it('a button without an ad is not what an ad waits for', () => {
    const plain = new MetaButton({ label: 'Close', onTap: () => adWait.start() });
    node(plain.el).click();
    expect(waits(plain.el)).toBe(null);
  });
});
