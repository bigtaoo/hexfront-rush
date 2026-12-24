// The particle presets are data (fxPresets.ts) read by a player that forgives everything: a
// picture name the sheet does not have becomes Texture.EMPTY, a colour it cannot parse becomes
// black or NaN, an ambient kind pointing at no preset fires nothing -- none of it throws, all of it
// is an effect that silently is not there. So the data is checked here instead (D137, D138).

import { describe, expect, it } from 'vitest';
import fxJson from '../assets/fx.json';
import { EVENT_LIST } from '../sim/rules';
import { ambientKind } from './fx';
import { AMBIENT, DUST, FX, MINOR, type FxName, type Preset } from './fxPresets';

const SHEET = new Set(Object.keys(fxJson.frames));
const NAMES = Object.keys(FX) as FxName[];
const each = (fn: (name: FxName, p: Preset, i: number) => void): void => {
  for (const name of NAMES) (FX[name] as readonly Preset[]).forEach((p, i) => fn(name, p, i));
};
const range = (r: number | readonly [number, number]): readonly [number, number] => (typeof r === 'number' ? [r, r] : r);
const TEAM_COLS = new Set(['team', 'teamLight', 'teamSpark']);
const eventId = (key: string): number => EVENT_LIST.findIndex((ev) => ev?.key === key);

describe('the particle presets', () => {
  it('draw only pictures the sheet has', () => {
    each((name, p, i) => {
      expect(p.tex.length, `${name}[${i}]`).toBeGreaterThan(0);
      for (const t of p.tex) expect(SHEET.has(t), `${name}[${i}] ${t}`).toBe(true);
    });
  });

  it('use colours fx.ts can read: a #rrggbb, or a team or dust keyword', () => {
    each((name, p, i) => {
      expect(p.colors.length, `${name}[${i}]`).toBeGreaterThan(0);
      for (const c of p.colors) {
        const ok = /^#[0-9a-f]{6}$/i.test(c) || TEAM_COLS.has(c) || c === 'dust';
        expect(ok, `${name}[${i}] ${c}`).toBe(true);
      }
    });
    for (const [theme, c] of Object.entries(DUST)) expect(/^#[0-9a-f]{6}$/i.test(c), theme).toBe(true);
  });

  it('have ranges that run low to high, and every piece some life and size', () => {
    each((name, p, i) => {
      const where = `${name}[${i}]`;
      for (const r of [range(p.n), p.life, p.speed, p.size]) expect(r[0], where).toBeLessThanOrEqual(r[1]);
      expect(p.life[0], where).toBeGreaterThan(0);
      expect(p.size[0], where).toBeGreaterThan(0);
      expect(range(p.n)[0], where).toBeGreaterThan(0);
      if (p.chance !== undefined) expect(p.chance > 0 && p.chance <= 1, where).toBe(true);
    });
  });

  it('fade in and out within their life, to an alpha that shows, and never turn inside out', () => {
    // fx.ts: alpha = peak * min(1, u / fadeIn, (1 - u) / fade) -- a zero share divides 0 by 0 on the
    // first or last frame, and with two shares adding past 1 the most it reaches is 1 / (sum) of
    // its peak. A trail that starts fading the moment it is born (0.01 + 1) is meant; one that
    // never gets near the alpha it was given is not.
    each((name, p, i) => {
      const where = `${name}[${i}]`;
      const fi = p.fadeIn ?? 0.08, fo = p.fade ?? 0.5;
      expect(fi > 0 && fi <= 1, `${where} fadeIn`).toBe(true);
      expect(fo > 0 && fo <= 1, `${where} fade`).toBe(true);
      expect(Math.min(1, 1 / (fi + fo)), `${where} reaches its alpha`).toBeGreaterThanOrEqual(0.9);
      const alpha = p.alpha ?? 1;
      expect(alpha > 0 && alpha <= 1, `${where} alpha`).toBe(true);
      // size at the end over size at birth: below 0 the piece would flip and grow back
      expect(p.grow ?? 1, `${where} grow`).toBeGreaterThanOrEqual(0);
    });
  });

  it("the fight's effects carry no team colour (D138)", () => {
    // a hit or a blow happens thousands of times a match, on both sides at once: in team colours the
    // middle of the board would be a blue and red snowstorm saying nothing
    expect(MINOR.size).toBeGreaterThan(0);
    for (const name of MINOR) {
      expect(FX[name], name).toBeDefined();
      for (const p of FX[name] as readonly Preset[]) for (const c of p.colors) expect(TEAM_COLS.has(c), `${name} ${c}`).toBe(false);
    }
  });

  it('a splash\'s ring stands off every ground: not the colour of the dust it lies on', () => {
    // the adept's was pale gold and the colossus's sand: both were lost on the desert (D606)
    const lum = (hex: string): number => {
      const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
    };
    for (const name of ['splash', 'splashSweep', 'splashFall', 'splashRise'] as const) {
      const rings = (FX[name] as readonly Preset[]).filter((p) => p.tex.includes('ring'));
      for (const [theme, dust] of Object.entries(DUST)) {
        if (theme === 'meadow') continue; // its ground is dark green; the dust there is a path's
        const best = Math.max(...rings.flatMap((p) => p.colors.map((c) => (lum(dust) + 0.05) / (lum(c) + 0.05))));
        expect(best, `${name} on ${theme}`).toBeGreaterThan(1.9);
      }
    }
  });

  it('the drake\'s flames stand over the troops they burn, along the rim', () => {
    const tongues = (FX.splashRise as readonly Preset[]).filter((p) => p.layer === 'air' && p.tip);
    expect(tongues.some((p) => p.edge && p.align)).toBe(true);
  });

  it('every decoration that breathes plays a preset that exists, sparingly', () => {
    for (const [kind, a] of Object.entries(AMBIENT)) {
      expect(FX[a.fx], kind).toBeDefined();
      expect(a.every[0], kind).toBeGreaterThan(0);
      expect(a.every[0], kind).toBeLessThanOrEqual(a.every[1]);
      expect(a.max, kind).toBeGreaterThan(0);
    }
  });
});

describe('what breathes on a tile (ambientKind)', () => {
  it('names only kinds AMBIENT has', () => {
    const obsts = ['', 'rock', 'tree', 'pine', 'ice', 'cactus'];
    for (const theme of ['meadow', 'desert', 'snow'])
      for (const o of obsts)
        for (let ev = 0; ev < EVENT_LIST.length; ev++) {
          const k = ambientKind(o, ev, theme);
          if (k) expect(AMBIENT[k], `${o} ${ev} ${theme}`).toBeDefined();
        }
  });

  it('a waiting map event before the obstacle; a pine is snow on a snow map', () => {
    expect(ambientKind('tree', eventId('camp'), 'meadow')).toBe('camp');
    expect(ambientKind('', eventId('warband'), 'meadow')).toBe('warband');
    expect(ambientKind('', eventId('chest'), 'meadow')).toBe('chest');
    expect(ambientKind('', eventId('hoard'), 'meadow')).toBe('chest');
    expect(ambientKind('tree', 0, 'meadow')).toBe('leaf');
    expect(ambientKind('pine', 0, 'meadow')).toBe('leaf');
    expect(ambientKind('pine', 0, 'snow')).toBe('snow');
    expect(ambientKind('ice', 0, 'snow')).toBe('ice');
    expect(ambientKind('cactus', 0, 'desert')).toBe('sand');
    expect(ambientKind('rock', 0, 'meadow')).toBe('');
    expect(ambientKind('', 0, 'meadow')).toBe('');
  });
});
