// Every atlas page's table in at once, for a test that reads FRAMES or a page's own numbers: in the
// game a late page's table comes with its picture (view/atlasPage.ts). Importing this is enough;
// `tableOf` is a page's table without the null.

import { PAGES } from '../view/atlasPages';
import type { AtlasTable } from '../view/atlasPage';

const TABLES = import.meta.glob<AtlasTable>('../assets/atlas-*.json', { eager: true, import: 'default' });

export const tableOf = (n: number): AtlasTable => PAGES[n]!.take(TABLES[`../assets/atlas-${n}.json`]!);

PAGES.forEach((_, n) => tableOf(n));
