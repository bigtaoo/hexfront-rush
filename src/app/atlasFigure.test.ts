// A troop's figure in a panel before its atlas page is in (D677): the frame table is out too, so the
// drawing stands there empty at the figure's own size, and gets its place on the page with the picture.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { atlas } from '../view/art';
import { FRAMES, PAGES } from '../view/atlasPages';
import { figureIn, figureSvg, fillFigures } from './atlasFigure';
import { portrait } from './rival';

/** The bits of one <svg class="fig"><image> that fillFigures touches. */
class Drawn {
  readonly at: Record<string, string> = {};
  readonly img: Record<string, string> = {};
  readonly dataset: Record<string, string>;
  constructor(page: number, frame: string) {
    this.dataset = { page: String(page), frame };
  }
  setAttribute = (k: string, v: string): void => void (this.at[k] = v);
  querySelector = () => ({ hasAttribute: (k: string) => k in this.img, setAttribute: (k: string, v: string) => void (this.img[k] = v) });
  root = (): ParentNode => ({ querySelectorAll: () => [this] }) as unknown as ParentNode;
}

describe('a figure whose page is still out', () => {
  afterEach(() => vi.restoreAllMocks());

  it('is empty at its own size, then cut from the page', async () => {
    expect(FRAMES['ogre_red']).toBeUndefined();
    const svg = figureSvg('ogre_red', 'sil');
    expect(svg).toContain('width="178" height="281" data-page="2" data-frame="ogre_red"');
    expect(svg).toContain('<image/>');
    expect(figureIn('ogre_red', 0, 0, 10, 10)).toBe('');
    expect(portrait(2)).not.toContain('<image');
    expect(figureSvg('no_such')).toBe('');

    const { tableOf } = await import('../test/atlasTables');
    vi.spyOn(atlas, 'whenPage').mockResolvedValue();
    const drawn = new Drawn(2, 'ogre_red');
    // given up: stays empty
    fillFigures(drawn.root());
    await Promise.resolve();
    expect(drawn.img).toEqual({});
    vi.spyOn(atlas, 'pageIn').mockReturnValue(true);
    fillFigures(drawn.root());
    await Promise.resolve();
    const f = tableOf(2).frames['ogre_red']!.frame, size = tableOf(2).meta.size;
    expect(drawn.at['viewBox']).toBe(`${f.x} ${f.y} ${f.w} ${f.h}`);
    expect(drawn.img).toEqual({ href: PAGES[2]!.url, width: String(size.w), height: String(size.h) });
    expect(figureSvg('ogre_red')).toContain(`viewBox="${f.x} ${f.y} ${f.w} ${f.h}" width="178" height="281"`);
    expect(portrait(2)).toContain('<image');
  });
});
