// The arena's grounds: six, told apart, on their own themes' maps, and found again from the seed alone.

import { describe, expect, it } from 'vitest';
import { generateMap } from '../sim/map';
import { parseConfig, makeConfig } from '../sim/setup';
import { ARENA_SKINS, arenaGround, arenaSeed, arenaTheme, groundSkin } from './arenaGround';
import { rgbOf, val } from './color';
import { groundBg, teamLook } from './groundLook';
import { SKINS, skinFor } from './skins';

const apart = (a: string, b: string) => Math.hypot(...rgbOf(a).map((v, i) => v - rgbOf(b)[i]!));

describe('the arena\'s grounds', () => {
  it('are six skins of their own keys, two a theme', () => {
    expect(ARENA_SKINS.length).toBe(6);
    expect(new Set(ARENA_SKINS.map((s) => s.key)).size).toBe(6);
    for (const th of ['meadow', 'desert', 'snow']) expect(ARENA_SKINS.filter((s) => s.theme === th).length).toBe(2);
    for (const s of ARENA_SKINS.slice(3)) expect(SKINS.map((x) => x.key)).not.toContain(s.key);
  });

  it('look different from each other, and both teams\' land stands off every one', () => {
    for (const a of ARENA_SKINS) {
      for (const b of ARENA_SKINS) if (a !== b) expect(apart(a.top[1][0], b.top[1][0]), `${a.key} ${b.key}`).toBeGreaterThan(18);
      const [blue, red] = [1, 2].map((t) => teamLook(a, t).top[0]);
      expect(apart(blue!, red!), a.key).toBeGreaterThan(60);
      expect(apart(blue!, a.top[1][0]), a.key).toBeGreaterThan(50);
      expect(apart(red!, a.top[1][0]), a.key).toBeGreaterThan(50);
      // wilder toward the middle, the line below the tile
      expect(val(a.top[0][0])).toBeGreaterThan(val(a.top[2][0]));
      expect(val(a.grid)).toBeLessThan(val(a.top[0][0]));
    }
  });

  it('are written in the seed and read back from it, in a replay\'s config too', () => {
    for (let n = 0; n < 6; n++) for (const s of [0, 1, 77, 999999999]) {
      const seed = arenaSeed(n, s);
      expect(arenaGround(seed)).toBe(n);
      expect(parseConfig(JSON.parse(JSON.stringify(makeConfig({ seed }))))!.seed).toBe(seed);
      expect(groundSkin(arenaTheme(n), seed)).toBe(ARENA_SKINS[n]);
      expect(groundBg(arenaTheme(n), seed)).toBe(ARENA_SKINS[n]!.bg);
    }
  });

  it('are in no other match\'s seed: every map keeps the skin it had', () => {
    for (const s of [0, 1, 77, 1e9 - 1, 0x7fffffff]) {
      expect(arenaGround(s)).toBe(-1);
      const { themeKey } = generateMap(s);
      expect(groundSkin(themeKey, s)).toBe(skinFor(themeKey, s));
    }
  });
});
