import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeDom, node } from '../ui/test/fakeDom';
import { GoodsTile } from './GoodsTile';

beforeEach(() => void fakeDom());
afterEach(() => vi.unstubAllGlobals());

describe('a tile of the shop', () => {
  it('says that its tap failed, and takes the next one', async () => {
    const tap = vi.fn(async (): Promise<void> => {
      throw new Error('no');
    });
    const failed = vi.fn(), tile = new GoodsTile(tap, failed), el = node(tile.el);
    tile.set({ icon: 'rw_gems', n: 80, name: 'x', price: '1 €' });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    el.click();
    el.click();
    await new Promise((done) => setTimeout(done, 0));
    expect([tap.mock.calls.length, failed.mock.calls.length, el.classList.contains('busy')]).toEqual([1, 1, false]);
    el.click();
    await new Promise((done) => setTimeout(done, 0));
    expect(tap).toHaveBeenCalledTimes(2);
    vi.restoreAllMocks();
  });
});
