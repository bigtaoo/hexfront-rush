// The atlas pages (D153): every page tools/art/pack.py wrote is found, each fits a GL ES 3.0 phone's
// 4096 px texture cap on both sides, and no frame name is on two pages (the loader merges them into
// one dictionary, where a second copy would silently win).
import { describe, expect, it } from 'vitest';
import { tableOf } from '../test/atlasTables';
import { FRAMES, PAGES, pageOf } from './atlasPages';
import { LATE_PAGES, lateBox, lateFrame, lateNames, latePages } from './lateFrames';

describe('the atlas pages', () => {
  it('are numbered from 0 with none missing, each with its picture', () => {
    expect(PAGES.length).toBeGreaterThan(0);
    PAGES.forEach((p, n) => {
      expect(tableOf(n).meta.image).toBe(`atlas-${n}.webp`);
      expect(p.url).toBeTruthy();
    });
  });

  it('each stay inside 4096 px on both sides, and every frame inside its page', () => {
    PAGES.forEach((_, n) => {
      const { w, h } = tableOf(n).meta.size;
      expect(w).toBeLessThanOrEqual(4096);
      expect(h).toBeLessThanOrEqual(4096);
      for (const f of Object.values(tableOf(n).frames)) {
        expect(f.frame.x + f.frame.w).toBeLessThanOrEqual(w);
        expect(f.frame.y + f.frame.h).toBeLessThanOrEqual(h);
      }
    });
  });

  it('hold each frame name once, and the index points at the page that has it', () => {
    const counted = PAGES.reduce((s, _, n) => s + Object.keys(tableOf(n).frames).length, 0);
    expect(Object.keys(FRAMES).length).toBe(counted);
    for (const [name, f] of Object.entries(FRAMES)) expect(tableOf(f.page).frames[name]).toBeDefined();
  });

  it('start with the pages the menu waits for, the troops behind them (small before big), each with a half-size picture', () => {
    expect(PAGES[0]!.first).toBe(true);
    const firstCount = PAGES.filter((p) => p.first).length;
    PAGES.forEach((p, n) => {
      expect(p.first).toBe(n < firstCount);
      expect(p.half).toBeTruthy();
      expect(tableOf(n).meta.size.h % 4).toBe(0);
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

describe('what is known of the late pages before their tables are in (lateFrames.json, D677)', () => {
  it('is what the tables say: re-run tools/art/pack.py when it is not', () => {
    const late = PAGES.flatMap((p, n) => (p.first ? [] : [n]));
    expect(LATE_PAGES).toEqual(late);
    const real = late.flatMap((n) => Object.keys(tableOf(n).frames));
    expect([...lateNames()].sort()).toEqual(real.sort());
    for (const n of late) {
      for (const [name, f] of Object.entries(tableOf(n).frames)) {
        const { troop, tag } = lateFrame(name)!;
        expect(troop.size, name).toEqual([f.sourceSize.w, f.sourceSize.h]);
        expect(latePages(name), name).toContain(n);
        if (tag) continue;
        const s = f.spriteSourceSize!;
        expect(troop.still, name).toEqual([s.x, s.y, s.w, s.h]);
        expect(lateBox(name), name).toEqual({ w: f.frame.w, h: f.frame.h });
        expect(pageOf(name), name).toBe(n);
      }
    }
  });

  it('has nothing for a frame of a first page or an unknown one', () => {
    for (const name of ['guard_blue', 'mine', 'ogre', 'ogre_green', 'ogre_blue_zz', 'constructor_blue']) expect(lateFrame(name), name).toBeUndefined();
    expect(pageOf('guard_blue')).toBe(0);
    expect(pageOf('nothing_like_it')).toBeUndefined();
  });
});
