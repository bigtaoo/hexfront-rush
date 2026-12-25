// The glyph sheet's load (digits.ts loadDigits): a second try within one call, a sheet that fails
// both leaves the numbers blank without failing the caller, and the next call tries afresh.

import { Assets, Texture } from 'pixi.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import sheet from '../assets/digits.json';
import sizes from '../assets/digitSizes.json';
import { TABLE_RETRY_MS } from './assetTable';
import { digitsReady, loadDigits } from './digits';
import { digitSheet, NAMES } from './digitSheet';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('loading the glyph sheet', () => {
  it('tries twice, gives up quietly, and tries afresh on the next call', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.useFakeTimers();
    const table = vi.fn(() => Promise.reject(new Error('offline')) as Promise<Response>);
    vi.stubGlobal('fetch', table);
    const load = vi.spyOn(Assets, 'load').mockRejectedValue(new Error('offline'));
    await expect(loadDigits()).resolves.toBeUndefined();
    expect(load).toHaveBeenCalledTimes(2);
    expect(digitsReady()).toBe(false);
    // the picture is back, its table is not: a sheet whose glyphs cannot be found is not in
    load.mockResolvedValue(Texture.WHITE as never);
    const second = loadDigits();
    await vi.advanceTimersByTimeAsync(TABLE_RETRY_MS);
    await second;
    expect(digitsReady()).toBe(false);
    // the line is back
    table.mockImplementation(() => Promise.resolve(Response.json(sheet)));
    await loadDigits();
    expect(digitsReady()).toBe(true);
    const n = [load.mock.calls.length, table.mock.calls.length];
    // and once in, a further call fetches nothing
    await loadDigits();
    expect([load.mock.calls.length, table.mock.calls.length]).toEqual(n);
  });

  it('has every glyph at the width and place the sheet has it (tools/art/digits.py writes both files)', () => {
    const frames = sheet.frames as Record<string, { frame: { x: number; y: number; w: number; h: number } }>;
    expect(sizes.sizes.length * sizes.glyphs.length).toBe(Object.keys(frames).length);
    expect({ sizes: sizes.sizes, mids: sizes.mids, overlaps: sizes.overlaps }).toMatchObject({ sizes: sheet.meta.sizes, mids: sheet.meta.mids, overlaps: sheet.meta.overlaps });
    for (const h of sizes.sizes) {
      for (const ch of Object.keys(NAMES)) {
        const t = digitSheet.glyph(h, ch), f = frames[`d${h}_${NAMES[ch]}`]!.frame;
        expect([t.frame.x, t.frame.y, t.width, t.height], `${ch} at ${h}`).toEqual([f.x, f.y, f.w, f.h]);
      }
    }
  });
});
