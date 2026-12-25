import { describe, expect, it } from 'vitest';
import { THEME_KEYS } from '../sim/map';
import { FRAMES } from '../view/atlasPages';
import '../test/atlasTables'; // every page's table, the late ones' too
import {
  BANNERS, THEME_FIG, UNLOCKS, bannerOpen, newUnlocks, nextUnlock, pickedTheme, shownBanner, themeAt, themeOpen, unlockProgress,
} from './unlocks';

describe('star unlocks (D243)', () => {
  it('climbs: every theme and banner once, in star order, the first of each free', () => {
    const ats = UNLOCKS.map((u) => u.at);
    expect(ats).toEqual([...ats].sort((a, b) => a - b));
    expect(UNLOCKS.filter((u) => u.kind === 'theme').map((u) => u.key).sort()).toEqual([...THEME_KEYS].sort());
    expect(UNLOCKS.filter((u) => u.kind === 'banner').map((u) => u.key)).toEqual(BANNERS.map((_, i) => i));
    expect(themeAt('meadow')).toBe(0);
    expect(bannerOpen(0, 0)).toBe(true);
    // the last step asks for no more than the Normal campaign's 126 stars
    expect(Math.max(...ats)).toBeLessThanOrEqual(126);
  });

  it('opens a step exactly at its stars', () => {
    expect(themeOpen('desert', 4)).toBe(false);
    expect(themeOpen('desert', 5)).toBe(true);
    expect(themeOpen('snow', 17)).toBe(false);
    expect(themeOpen('snow', 18)).toBe(true);
    expect(bannerOpen(1, 9)).toBe(false);
    expect(bannerOpen(1, 10)).toBe(true);
    expect(bannerOpen(7, 125)).toBe(false);
    expect(bannerOpen(7, 126)).toBe(true);
    expect(bannerOpen(8, 252)).toBe(false);
    expect(bannerOpen(-1, 252)).toBe(false);
  });

  it('says how far the next one is', () => {
    expect(nextUnlock(0)).toMatchObject({ kind: 'theme', key: 'desert', at: 5 });
    expect(unlockProgress(3)).toEqual({ from: 0, to: 5, left: 2, frac: 3 / 5 });
    expect(unlockProgress(5)).toMatchObject({ from: 5, to: 10, left: 5, frac: 0 });
    expect(unlockProgress(126)).toEqual({ from: 126, to: 126, left: 0, frac: 1 });
    expect(nextUnlock(200)).toBeNull();
  });

  it('notices only what the stars crossed since last seen', () => {
    expect(newUnlocks(0, 0)).toEqual([]);
    expect(newUnlocks(4, 5).map((u) => u.key)).toEqual(['desert']);
    expect(newUnlocks(5, 5)).toEqual([]);
    expect(newUnlocks(9, 18).map((u) => `${u.kind}:${u.key}`)).toEqual(['banner:1', 'theme:snow']);
    // stars can only climb, but a lower count (another save) unlocks nothing
    expect(newUnlocks(30, 20)).toEqual([]);
  });

  it('keeps a locked choice from being used', () => {
    expect(pickedTheme('', 252)).toBe('');
    expect(pickedTheme('snow', 17)).toBe('');
    expect(pickedTheme('snow', 18)).toBe('snow');
    expect(shownBanner(3, 39)).toBe(0);
    expect(shownBanner(3, 40)).toBe(3);
  });

  it('draws only frames the atlas has on its first page', () => {
    for (const f of [...BANNERS.map((b) => b.emblem), ...Object.values(THEME_FIG)]) expect(FRAMES[f]?.page, f).toBe(0);
    for (const k of THEME_KEYS) expect(THEME_FIG[k]).toBeTruthy();
  });
});
