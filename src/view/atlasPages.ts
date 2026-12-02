// The atlas pages (D153): tools/art/pack.py packs the drawn art into src/assets/atlas-<n>.webp +
// atlas-<n>.json, as many pages as it takes to keep each inside 4096 px a side. Every page is picked
// up here by its name, so a new page needs no code; frame names are unique across the pages.

import type { SpritesheetData } from 'pixi.js';

/** One frame's record in a page's json (the fields the game and its tests read). */
export interface AtlasFrame {
  frame: { x: number; y: number; w: number; h: number };
  trimmed?: boolean;
  spriteSourceSize?: { x: number; y: number; w: number; h: number };
  sourceSize: { w: number; h: number };
}

/** A page: the url of its picture and its spritesheet data. */
export interface AtlasPage {
  url: string;
  data: SpritesheetData & { frames: Record<string, AtlasFrame>; meta: { size: { w: number; h: number } } };
}

const JSONS = import.meta.glob<AtlasPage['data']>('../assets/atlas-*.json', { eager: true, import: 'default' });
const URLS = import.meta.glob<string>('../assets/atlas-*.webp', { eager: true, query: '?url', import: 'default' });

/** Page number from a path: `../assets/atlas-12.json` -> 12 (sorted by it, not by the text). */
const pageNo = (path: string): number => Number(/atlas-(\d+)\.json$/.exec(path)?.[1] ?? NaN);

/** Every page, page 0 first. */
export const PAGES: readonly AtlasPage[] = Object.keys(JSONS)
  .sort((a, b) => pageNo(a) - pageNo(b))
  .map((path) => {
    const url = URLS[path.replace(/\.json$/, '.webp')];
    if (url === undefined) throw new Error(`atlas page ${path} has no picture`);
    return { url, data: JSONS[path]! };
  });

/** Every frame of every page by name, with the page it is on. */
export const FRAMES: Readonly<Record<string, AtlasFrame & { page: number }>> = Object.fromEntries(
  PAGES.flatMap((p, page) => Object.entries(p.data.frames).map(([name, f]) => [name, { ...f, page }])),
);
