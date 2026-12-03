import { afterEach, describe, expect, it } from 'vitest';
import { portrait } from './rival';
import { atlas } from '../view/art';
import { PAGES } from '../view/atlasPages';

const href = (svg: string): string => /<image href="([^"]+)"/.exec(svg)?.[1] ?? '';

describe('rival portrait', () => {
  afterEach(() => atlas.setHalfArt(false));

  it('cuts every style out of a full page by default', () => {
    for (let s = 0; s < 5; s++) expect(PAGES.map((p) => p.url)).toContain(href(portrait(s)));
  });

  it('uses the half page with half-size art, at the full page size', () => {
    atlas.setHalfArt(true);
    for (let s = 0; s < 5; s++) {
      const svg = portrait(s);
      const page = PAGES.find((p) => p.half === href(svg));
      expect(page).toBeTruthy();
      expect(svg).toContain(`width="${page!.data.meta.size.w}" height="${page!.data.meta.size.h}"`);
    }
  });

  it('can draw the disc alone, with no page to fetch (the card waits for a page still on its way)', () => {
    for (let s = 0; s < 5; s++) {
      expect(portrait(s, false)).not.toContain('<image');
      expect(portrait(s, false)).toContain('<circle');
    }
  });

  it("gives the figure a box of its frame's shape, so no neighbouring frame shows beside it", () => {
    for (let s = 0; s < 5; s++) {
      const m = /<svg x="[^"]+" y="[^"]+" width="([^"]+)" height="([^"]+)" viewBox="\S+ \S+ (\d+) (\d+)"/.exec(portrait(s));
      expect(m).toBeTruthy();
      const [w, h, fw, fh] = m!.slice(1).map(Number) as [number, number, number, number];
      expect(w / h).toBeCloseTo(fw / fh, 1);
      expect(w).toBeLessThanOrEqual(26);
      expect(h).toBeLessThanOrEqual(29);
    }
  });
});
