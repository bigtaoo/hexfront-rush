// The glyph sheet's load (digits.ts loadDigits): a second try within one call, a sheet that fails
// both leaves the numbers blank without failing the caller, and the next call tries afresh.

import { Assets, Texture } from 'pixi.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { digitsReady, loadDigits } from './digits';

afterEach(() => vi.restoreAllMocks());

describe('loading the glyph sheet', () => {
  it('tries twice, gives up quietly, and tries afresh on the next call', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const load = vi.spyOn(Assets, 'load').mockRejectedValue(new Error('offline'));
    await expect(loadDigits()).resolves.toBeUndefined();
    expect(load).toHaveBeenCalledTimes(2);
    expect(digitsReady()).toBe(false);
    // the line is back
    load.mockResolvedValue(Texture.WHITE as never);
    await loadDigits();
    expect(load).toHaveBeenCalledTimes(3);
    expect(digitsReady()).toBe(true);
    // and once in, a further call fetches nothing
    await loadDigits();
    expect(load).toHaveBeenCalledTimes(3);
  });
});
