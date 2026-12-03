import { describe, expect, it } from 'vitest';
import { BAND_LEAD, BANNER_FADE, BANNER_LIFE, bannerLife, bannerLook } from './banners';

// Every banner lives one of three lengths, pops in on easeOutBack and fades on easeIn over the same
// quarter second, its band going first (banners.ts).

describe('banner lengths', () => {
  it('has three tiers and a quarter second fade', () => {
    expect(BANNER_LIFE.short).toBeLessThan(1); // under the countdown's 1 s step
    expect(BANNER_LIFE.short).toBeLessThan(BANNER_LIFE.medium);
    expect(BANNER_LIFE.medium).toBeLessThan(BANNER_LIFE.long);
    expect(BANNER_FADE).toBeCloseTo(0.25, 9);
  });

  it('puts a bare number of seconds in the nearest tier', () => {
    expect(bannerLife(undefined)).toBe(BANNER_LIFE.medium);
    expect(bannerLife('long')).toBe(BANNER_LIFE.long);
    expect(bannerLife(0.9)).toBe(BANNER_LIFE.short);
    expect(bannerLife(1.4)).toBe(BANNER_LIFE.medium);
    expect(bannerLife(2.2)).toBe(BANNER_LIFE.long);
    // online.ts and rival.ts
    expect(bannerLife(2.5)).toBe(BANNER_LIFE.long);
    expect(bannerLife(3.2)).toBe(BANNER_LIFE.long);
  });
});

describe('banner look', () => {
  const life = BANNER_LIFE.medium;

  it('pops in past full size and settles at it', () => {
    const peak = Math.max(...Array.from({ length: 40 }, (_, i) => bannerLook(i * 0.01, life).scale));
    expect(bannerLook(0, life).scale).toBeCloseTo(0.6, 9);
    expect(peak).toBeGreaterThan(1.02);
    expect(bannerLook(0.5, life).scale).toBeCloseTo(1, 9);
  });

  it('fades the band out before its words, both on easeIn within the last quarter second', () => {
    const t = life - BANNER_FADE / 2;
    const l = bannerLook(t, life);
    expect(l.band).toBeLessThan(l.text);
    // easeIn: half way through the fade still more than half there
    expect(l.text).toBeGreaterThan(0.5);
    expect(bannerLook(life - BANNER_FADE - BAND_LEAD - 0.01, life)).toMatchObject({ text: 1, band: 1 });
    expect(bannerLook(life, life).text).toBeCloseTo(0, 9);
    expect(bannerLook(life - BAND_LEAD, life).band).toBeCloseTo(0, 9);
  });

  it('with reduced motion has no pop but keeps the fades', () => {
    for (let t = 0; t <= life; t += 0.05) expect(bannerLook(t, life, true).scale).toBe(1);
    expect(bannerLook(0.05, life, true).text).toBeGreaterThan(0);
    expect(bannerLook(0.05, life, true).text).toBeLessThan(1);
    expect(bannerLook(life - 0.05, life, true).text).toBeLessThan(1);
  });
});
