import { describe, expect, it } from 'vitest';
import { hexA, hexNum, hexOf, mix, rgbOf, sat, val, vAdd, vSat, vUp } from './color';

// The view's colour arithmetic (color.ts). The ground's palette is pinned in skins.test.ts; these
// pin the arithmetic itself, edges first, since every territory, grid line and badge ring on the
// board goes through it.

describe('rgbOf / hexOf', () => {
  it('reads the three channels', () => {
    expect(rgbOf('#000000')).toEqual([0, 0, 0]);
    expect(rgbOf('#ffffff')).toEqual([255, 255, 255]);
    expect(rgbOf('#daa75c')).toEqual([0xda, 0xa7, 0x5c]);
    expect(rgbOf('#FF0080')).toEqual([255, 0, 128]);
  });

  it('writes lower case, two digits a channel', () => {
    expect(hexOf(0, 0, 0)).toBe('#000000');
    expect(hexOf(255, 255, 255)).toBe('#ffffff');
    expect(hexOf(1, 15, 16)).toBe('#010f10');
  });

  it('rounds, then clamps to 0..255', () => {
    expect(hexOf(0.49, 0.5, 254.5)).toBe('#0001ff');
    expect(hexOf(-3, 300, 255.4)).toBe('#00ffff');
    expect(hexOf(-0.4, 255.49, 128)).toBe('#00ff80');
  });

  it('writes a NaN channel as 0, never "#NaN"', () => {
    expect(hexOf(Number.NaN, 128, Number.NaN)).toBe('#008000');
    expect(hexOf(Infinity, -Infinity, 0)).toBe('#ff0000');
  });

  it('round-trips every channel value', () => {
    for (let v = 0; v < 256; v++) {
      const h = hexOf(v, 255 - v, v ^ 0x5a);
      expect(rgbOf(h)).toEqual([v, 255 - v, v ^ 0x5a]);
      expect(hexOf(...rgbOf(h))).toBe(h);
    }
  });
});

describe('hexNum / hexA', () => {
  it('gives Pixi its 0xrrggbb number, the same on a second ask', () => {
    expect(hexNum('#000000')).toBe(0);
    expect(hexNum('#ffffff')).toBe(0xffffff);
    expect(hexNum('#3399ff')).toBe(0x3399ff);
    expect(hexNum('#3399ff')).toBe(0x3399ff);
  });

  it('writes rgba() with the alpha as given', () => {
    expect(hexA('#ff3333', 0.5)).toBe('rgba(255,51,51,0.5)');
    expect(hexA('#000000', 0)).toBe('rgba(0,0,0,0)');
    expect(hexA('#ffffff', 1)).toBe('rgba(255,255,255,1)');
  });
});

describe('mix', () => {
  it('is each end at 0 and 1, and clamps past them', () => {
    expect(mix('#102030', '#f0e0d0', 0)).toBe('#102030');
    expect(mix('#102030', '#f0e0d0', 1)).toBe('#f0e0d0');
    expect(mix('#102030', '#f0e0d0', -2)).toBe('#102030');
    expect(mix('#102030', '#f0e0d0', 7)).toBe('#f0e0d0');
  });

  it('normalises an end to lower case', () => {
    expect(mix('#ABCDEF', '#000000', 0)).toBe('#abcdef');
  });

  it('rounds each channel half up', () => {
    // 0 -> 255 at a half is 127.5, which rounds to 128
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(mix('#000000', '#030303', 0.5)).toBe('#020202');
    expect(mix('#ffffff', '#000000', 0.5)).toBe('#808080');
  });

  it('lands the reference territory within a few steps (groundLook.ts teamLook)', () => {
    // sand #daa75c mixed 55% toward the red line is the reference's #ee6745 to within 6 a channel
    const got = rgbOf(mix('#daa75c', '#ff3333', 0.55)), want = rgbOf('#ee6745');
    for (let i = 0; i < 3; i++) expect(Math.abs(got[i]! - want[i]!)).toBeLessThanOrEqual(6);
  });
});

describe('val / sat', () => {
  it('reads value as the brightest channel', () => {
    expect(val('#000000')).toBe(0);
    expect(val('#ffffff')).toBe(1);
    expect(val('#00ff00')).toBe(1);
    expect(val('#336699')).toBeCloseTo(0x99 / 255, 12);
  });

  it('reads saturation, 0 for black, grey and white', () => {
    expect(sat('#000000')).toBe(0);
    expect(sat('#808080')).toBe(0);
    expect(sat('#ffffff')).toBe(0);
    expect(sat('#ff0000')).toBe(1);
    expect(sat('#ff8080')).toBeCloseTo(127 / 255, 12);
  });
});

describe('vUp / vAdd / vSat', () => {
  it('vUp scales every channel and clamps at white', () => {
    expect(vUp('#808080', 1)).toBe('#808080');
    expect(vUp('#808080', 0.5)).toBe('#404040');
    expect(vUp('#c08040', 2)).toBe('#ffff80');
    expect(vUp('#123456', 0)).toBe('#000000');
  });

  it('vAdd moves value by d and keeps the hue', () => {
    const c = vAdd('#336699', 0.1);
    expect(val(c)).toBeCloseTo(0x99 / 255 + 0.1, 2);
    expect(sat(c)).toBeCloseTo(sat('#336699'), 2);
    expect(vAdd('#336699', 0)).toBe('#336699');
  });

  it('vAdd on black stays black (no divide by zero)', () => {
    expect(vAdd('#000000', 0.2)).toBe('#000000');
  });

  it('gives black, not an invalid string, for a NaN factor or mix amount', () => {
    expect(mix('#9aa5b1', '#fde047', Number.NaN)).toBe('#000000');
    expect(vUp('#336699', Number.NaN)).toBe('#000000');
    expect(vAdd('#336699', Number.NaN)).toBe('#000000');
    expect(vSat('#336699', Number.NaN)).toBe('#000000');
  });

  it('vSat keeps the top channel and pushes the rest away from it, clamped at 0', () => {
    expect(vSat('#ff8080', 1)).toBe('#ff8080');
    expect(vSat('#ff8080', 0)).toBe('#ffffff');
    expect(vSat('#ff8080', 2)).toBe('#ff0101');
    expect(vSat('#ff8080', 3)).toBe('#ff0000');
    expect(vSat('#808080', 5)).toBe('#808080');
  });
});
