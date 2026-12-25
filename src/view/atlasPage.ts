// One atlas page (atlasPages.ts): the addresses of its picture and its half-size one, and its table of
// frames. A page the menu waits for has its table in the code; a late one's comes in with its picture.

import type { SpritesheetData } from 'pixi.js';
import { AssetTable } from './assetTable';

/** One frame's record in a page's json (the fields the game and its tests read). */
export interface AtlasFrame {
  frame: { x: number; y: number; w: number; h: number };
  trimmed?: boolean;
  spriteSourceSize?: { x: number; y: number; w: number; h: number };
  sourceSize: { w: number; h: number };
}

/** A page's json (Pixi's spritesheet format, tools/art/pack.py). */
export type AtlasTable = SpritesheetData & { frames: Record<string, AtlasFrame>; meta: { size: { w: number; h: number }; first?: boolean } };

export interface AtlasPageFiles {
  /** Its picture, and its half-size one. */
  url: string;
  half?: string;
  /** Loaded before the menu. */
  first: boolean;
  /** Where its table is fetched from, for a page whose table is not in the code. */
  json?: string;
}

export class AtlasPage {
  readonly url: string;
  readonly half?: string;
  readonly first: boolean;
  /** Its table, once it is in. */
  data: AtlasTable | null = null;
  private readonly table: AssetTable<AtlasTable> | null;

  /** `onTable` is told of the table when it comes in. */
  constructor(
    files: AtlasPageFiles,
    private readonly onTable: (data: AtlasTable) => void,
  ) {
    this.url = files.url;
    this.half = files.half;
    this.first = files.first;
    this.table = files.json ? new AssetTable<AtlasTable>(files.json) : null;
  }

  /** The table is here: from the code, or just fetched. */
  take(data: AtlasTable): AtlasTable {
    if (this.data) return this.data;
    this.data = data;
    this.onTable(data);
    return data;
  }

  /** The table, fetched if it is not in; a second fetch of a failed one is a fresh request. */
  async load(): Promise<AtlasTable> {
    if (this.data) return this.data;
    if (!this.table) throw new Error(`atlas ${this.url}: no table`);
    return this.take(await this.table.load());
  }
}
