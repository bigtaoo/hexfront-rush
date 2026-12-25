// What happens at one go is drawn at one go: a chest of ten things is a dozen events on the bus.

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { HomeBars } from './HomeBars';
import { homeRig } from './test/homeRig';

vi.mock('../ui/MetaFit', () => ({ MetaFit: class { start = vi.fn(); stop = vi.fn(); } }));
beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('draws the bars once for a run of events, before the page is next painted', async () => {
  const r = await homeRig(), draw = vi.spyOn(HomeBars.prototype, 'draw');
  r.home.show();
  await r.wait(1000);
  draw.mockClear();
  for (let i = 0; i < 10; i++) r.hub.wallet.grant([{ k: 'gems', n: 1 }], 'test');
  await Promise.resolve();
  expect(draw).toHaveBeenCalledTimes(1);
  r.feed();
  await Promise.resolve();
  expect(draw).toHaveBeenCalledTimes(2);
});

it('draws nothing when the home has gone by then', async () => {
  const r = await homeRig(), draw = vi.spyOn(HomeBars.prototype, 'draw');
  r.home.show();
  await r.wait(1000);
  draw.mockClear();
  r.hub.wallet.grant([{ k: 'gems', n: 1 }], 'test');
  r.home.hide(null);
  await Promise.resolve();
  expect(draw).not.toHaveBeenCalled();
});
