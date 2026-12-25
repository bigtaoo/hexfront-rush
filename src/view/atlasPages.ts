// The atlas pages (D153): tools/art/pack.py packs the drawn art into src/assets/atlas-<n>.webp +
// atlas-<n>.json, as many pages as it takes to keep each inside 4096 px a side. Every page is picked
// up here by its name, so a new page needs no code; frame names are unique across the pages.
// A page marked `first` is one the menu waits for (buildings, props, the castle guards); the rest
// (the troops, the five small ones' pages before the three big ones') come in behind it (art.ts). Each page has a half-size picture too, atlas-<n>-half.webp, read against the same json
// at resolution 0.5 on a phone short of memory.
//
// Page 0's table is in the code; a late page's comes in with its picture (D677), and FRAMES has its
// frames from then on. What must be known of them earlier is in lateFrames.ts.

import { AtlasPage, type AtlasFrame, type AtlasTable } from './atlasPage';
import { LATE_PAGES, lateFrame } from './lateFrames';

export type { AtlasFrame } from './atlasPage';

const TABLES = import.meta.glob<AtlasTable>('../assets/atlas-0.json', { eager: true, import: 'default' });
const TABLE_URLS = import.meta.glob<string>(['../assets/atlas-*.json', '!../assets/atlas-0.json'], { eager: true, query: '?url', import: 'default' });
const URLS = import.meta.glob<string>('../assets/atlas-*.webp', { eager: true, query: '?url', import: 'default' });

/** Page number from a path: `../assets/atlas-12.json` -> 12 (sorted by it, not by the text). */
const pageNo = (path: string): number => Number(/atlas-(\d+)\.json$/.exec(path)?.[1] ?? NaN);

const frames: Record<string, AtlasFrame & { page: number }> = {};
/** Every frame of the pages whose table is in, by name, with the page it is on. */
export const FRAMES: Readonly<Record<string, AtlasFrame & { page: number }>> = frames;

/** Every page, page 0 first. */
export const PAGES: readonly AtlasPage[] = [...Object.keys(TABLES), ...Object.keys(TABLE_URLS)]
  .sort((a, b) => pageNo(a) - pageNo(b))
  .map((path, page) => {
    const url = URLS[path.replace(/\.json$/, '.webp')];
    if (url === undefined) throw new Error(`atlas page ${path} has no picture`);
    const p = new AtlasPage(
      { url, half: URLS[path.replace(/\.json$/, '-half.webp')], first: !LATE_PAGES.includes(page), json: TABLE_URLS[path] },
      (data) => {
        for (const [name, f] of Object.entries(data.frames)) frames[name] = { ...f, page };
      },
    );
    const here = TABLES[path];
    if (here) p.take(here);
    return p;
  });

/** The page a frame is on, its table in or not (a troop's frame that is not its still: the page of the
 *  still, the only one there is so far); undefined for a name the atlas does not have. */
export const pageOf = (name: string): number | undefined => FRAMES[name]?.page ?? lateFrame(name)?.troop.pages[0];
