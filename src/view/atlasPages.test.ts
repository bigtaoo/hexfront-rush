// The atlas pages (D153): every page tools/art/pack.py wrote is found, each fits a GL ES 3.0 phone's
// 4096 px texture cap on both sides, and no frame name is on two pages (the loader merges them into
// one dictionary, where a second copy would silently win).
import { describe, expect, it } from 'vitest';
import { FRAMES, PAGES } from './atlasPages';

describe('the atlas pages', () => {
  it('are numbered from 0 with none missing, each with its picture', () => {
    expect(PAGES.length).toBeGreaterThan(0);
    PAGES.forEach((p, n) => {
      expect(p.data.meta.image).toBe(`atlas-${n}.webp`);
      expect(p.url).toBeTruthy();
    });
  });

  it('each stay inside 4096 px on both sides, and every frame inside its page', () => {
    for (const p of PAGES) {
      const { w, h } = p.data.meta.size;
      expect(w).toBeLessThanOrEqual(4096);
      expect(h).toBeLessThanOrEqual(4096);
      for (const f of Object.values(p.data.frames)) {
        expect(f.frame.x + f.frame.w).toBeLessThanOrEqual(w);
        expect(f.frame.y + f.frame.h).toBeLessThanOrEqual(h);
      }
    }
  });

  it('hold each frame name once, and the index points at the page that has it', () => {
    const counted = PAGES.reduce((s, p) => s + Object.keys(p.data.frames).length, 0);
    expect(Object.keys(FRAMES).length).toBe(counted);
    for (const [name, f] of Object.entries(FRAMES)) expect(PAGES[f.page]!.data.frames[name]).toBeDefined();
  });

  it('start with the pages the menu waits for, the troops behind them (small before big), each with a half-size picture', () => {
    expect(PAGES[0]!.first).toBe(true);
    const firstCount = PAGES.filter((p) => p.first).length;
    PAGES.forEach((p, n) => {
      expect(p.first).toBe(n < firstCount);
      expect(p.half).toBeTruthy();
      expect(p.data.meta.size.h % 4).toBe(0);
    });
    const SMALL = /^(adept|bowman|healer|militia|shield|slinger)_/;
    const BIG = /^(breaker|colossus|drake|ogre)_/;
    const lastSmall = Math.max(...Object.entries(FRAMES).filter(([n]) => SMALL.test(n)).map(([, f]) => f.page));
    for (const [name, f] of Object.entries(FRAMES)) {
      // the menu draws the board (buildings, props, the castle guards), never a troop
      expect(PAGES[f.page]!.first, name).toBe(!SMALL.test(name) && !BIG.test(name));
      if (BIG.test(name)) expect(f.page, name).toBeGreaterThan(lastSmall);
      // on whole pixels of the half-size page too
      expect(f.frame.x % 2, name).toBe(0);
      expect(f.frame.y % 2, name).toBe(0);
    }
  });
});
