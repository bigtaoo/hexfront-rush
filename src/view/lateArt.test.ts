// The late atlas pages' tables come in with their pictures (D677): before, a troop's frames are blanks
// of the right size; after, the same textures are drawn from the page; a table that does not come is
// a page given up, tried again at the next ask.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Texture } from 'pixi.js';
import type { AtlasTable } from './atlasPage';
import type { Atlas } from './art';
import { TEAM_BLUE } from '../sim/rules';

const TABLES = import.meta.glob<AtlasTable>('../assets/atlas-*.json', { eager: true, import: 'default' });
const table = (n: number): AtlasTable => TABLES[`../assets/atlas-${n}.json`]!;

/** The line: the tables' and pictures' answers, and what was asked for. */
class Line {
  asked: string[] = [];
  tablesDown = false;
  answer = (url: string): Promise<Response> => {
    this.asked.push(url);
    const n = Number(/atlas-(\d+)/.exec(url)![1]);
    if (!url.includes('.json')) return Promise.resolve(new Response('picture'));
    return Promise.resolve(this.tablesDown ? new Response('', { status: 503 }) : Response.json(table(n)));
  };
}

describe('a late page', () => {
  let line: Line, atlas: Atlas, pages: typeof import('./atlasPages');
  beforeEach(async () => {
    vi.useFakeTimers();
    vi.resetModules();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    line = new Line();
    vi.stubGlobal('fetch', line.answer);
    vi.stubGlobal('createImageBitmap', () => Promise.resolve({ width: 4096, height: 4096 }));
    pages = await import('./atlasPages');
    atlas = (await import('./art')).atlas;
    await atlas.loadArt();
  }, 30_000); // the first import brings Pixi in: as long as a test may take (vite.config.js)
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });
  const still = (): Texture => atlas.unitTex('ogre', TEAM_BLUE);
  const box = (t: Texture) => [t.trim!.x, t.trim!.y, t.trim!.width, t.trim!.height];

  it('has its troops there at their real size before its table is, and asked for neither', () => {
    expect(pages.FRAMES['ogre_blue']).toBeUndefined();
    expect(line.asked.every((u) => u.includes('atlas-0'))).toBe(true);
    const real = table(2).frames['ogre_blue']!;
    expect([still().width, still().height]).toEqual([real.sourceSize.w, real.sourceSize.h]);
    expect(box(still())).toEqual(Object.values(real.spriteSourceSize!));
    expect(atlas.unitAnim('ogre', TEAM_BLUE) && atlas.unitTurn('ogre', TEAM_BLUE) && atlas.unitBack('ogre', TEAM_BLUE)).toBe(true);
    expect(atlas.unitPages('ogre')).toEqual([2]);
    expect(atlas.unitPages('militia')).toEqual([1]);
  });

  it('draws those same textures from the page once both are in', async () => {
    const before = still(), walk = atlas.unitTex('ogre', TEAM_BLUE, '_w3'), empty = before.source;
    const updated = vi.fn();
    before.on('update', updated);
    await atlas.whenPages([2]);
    expect(atlas.pageIn(2)).toBe(true);
    expect(still()).toBe(before);
    expect(before.source).not.toBe(empty);
    expect(updated).toHaveBeenCalled();
    for (const [t, name] of [[before, 'ogre_blue'], [walk, 'ogre_blue_w3']] as const) {
      const real = table(2).frames[name]!;
      expect([t.frame.x, t.frame.y, t.frame.width, t.frame.height]).toEqual(Object.values(real.frame));
      expect(box(t)).toEqual(Object.values(real.spriteSourceSize!));
    }
    expect(pages.FRAMES['ogre_blue']!.page).toBe(2);
  });

  it('is given up when its table does not come, and in at the next ask that gets it', async () => {
    line.tablesDown = true;
    const first = atlas.whenPages([1]);
    await vi.advanceTimersByTimeAsync(60_000);
    await first;
    expect([atlas.pageReady(1), atlas.pageIn(1)]).toEqual([true, false]);
    expect(line.asked.filter((u) => u.includes('atlas-1') && u.includes('.json'))).toHaveLength(2);
    line.tablesDown = false;
    await atlas.whenPages([1]);
    expect(atlas.pageIn(1)).toBe(true);
  });
});
