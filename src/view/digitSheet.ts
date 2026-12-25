// The picture numbers' glyph sheet (digits.ts draws with it): what tools/art/digits.py wrote about
// the glyphs, and the one DigitSheet that holds a texture per glyph, loads the picture behind them
// and knows the screen's pixel density. Its state lives on that instance (ENGINE.md "Classes": no
// module-level state), shared as `digitSheet`. Where each glyph is on the picture comes in with the
// picture (D677); how wide each is, all a number is laid out by, is in the code (digitSizes.json).

import { Assets, Rectangle, Texture } from 'pixi.js';
import sizesJson from '../assets/digitSizes.json';
import tableUrl from '../assets/digits.json?url';
import digitsUrl from '../assets/digits.webp?url';
import { AssetTable } from './assetTable';

/** What tools/art/digits.py wrote about the glyphs it drew, beside the sheet. */
interface DigitsMeta {
  /** Glyph heights in the sheet, texture pixels (digits.py SIZES), ascending. */
  sizes: number[];
  /** Per size: the middle of a digit's face, as a share of the glyph's height (where a number is
   *  anchored). It is not the same at every size: under about 25 px the outline and the drop
   *  shadow keep their 2 and 1 pixels and the face gives way instead. */
  mids: number[];
  /** Per size: how much of a glyph's height its neighbours cover, so their outlines merge into one rim. */
  overlaps: number[];
  /** The glyphs' names, and per size how wide each is, in that order. */
  glyphs: string[];
  widths: number[][];
}
export const META: DigitsMeta = sizesJson;
export const SIZES = META.sizes;

export const NAMES: Record<string, string> = { '+': 'plus', '-': 'minus', ':': 'colon', '/': 'slash', '%': 'pct', x: 'x' };
for (let d = 0; d <= 9; d++) NAMES[String(d)] = String(d);

type SheetFrame = { frame: { x: number; y: number; w: number; h: number } };
const TABLE = new AssetTable<{ frames: Record<string, SheetFrame> }>(tableUrl);

/** A sheet not in after this long is given up for now (art.ts STALL_MS: a dropped line). */
const SHEET_WAIT_MS = 20_000;
const fetchSheet = (): Promise<Texture> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    Assets.load<Texture>({ src: digitsUrl, data: { autoGenerateMipmaps: false } }),
    new Promise<never>((_, no) => (timer = setTimeout(() => no(new Error('digits: no answer')), SHEET_WAIT_MS))),
  ]).finally(() => clearTimeout(timer));
};

/** The index of the smallest sheet height at least `px` device pixels tall (the largest past it). */
export function tier(px: number): number {
  for (let i = 0; i < SIZES.length; i++) if (SIZES[i]! >= px) return i;
  return SIZES.length - 1;
}

export class DigitSheet {
  /** Every glyph, there from the start on a stand-in source and switched to the sheet when it is in
   *  (load): the sheet comes in behind the menu (boot.ts), and a number made before it is laid out
   *  at its glyphs' real sizes and shows once the picture arrives (`dynamic`: a sprite follows its
   *  texture's change of source, as the atlas's late pages do, art.ts). */
  private readonly frames: Record<string, Texture> = {};
  private loading: Promise<void> | null = null;
  private done = false;
  private failed = false;
  /** Device pixels per screen pixel (the renderer's resolution), set each frame by the renderer. */
  density = 1;

  constructor() {
    SIZES.forEach((h, i) =>
      META.glyphs.forEach((glyph, k) => {
        const name = `d${h}_${glyph}`, w = META.widths[i]![k]!;
        this.frames[name] = new Texture({ source: Texture.EMPTY.source, label: name, frame: new Rectangle(0, 0, w, h), orig: new Rectangle(0, 0, w, h), dynamic: true });
      }),
    );
  }

  /** The glyph for character `ch` at sheet height `size`. */
  glyph(size: number, ch: string): Texture {
    return this.frames[`d${size}_${NAMES[ch]}`] ?? Texture.EMPTY;
  }

  /** The glyph sheet, once (a second call gets the same wait). It gets a second try (like an atlas
   *  page, art.ts); a sheet that fails both leaves the numbers blank rather than hold a match back,
   *  until the next call, which tries afresh (the line may be back). */
  load(): Promise<void> {
    if (this.failed) {
      this.failed = false;
      this.done = false;
      this.loading = null;
    }
    // Assets forgets a failed load, so the second try is a fresh request
    this.loading ??= Promise.all([fetchSheet().catch(fetchSheet), TABLE.load()])
      .then(([tex, table]) => {
        tex.source.autoGarbageCollect = false; // never unloaded and uploaded again mid-match (art.ts, D192)
        for (const [name, t] of Object.entries(this.frames)) {
          const at = table.frames[name]?.frame;
          if (!at) continue; // a table of another build: no glyph rather than a wrong one
          t.frame.x = at.x;
          t.frame.y = at.y;
          t.source = tex.source;
          t.update();
        }
      })
      .catch((err: unknown) => {
        this.failed = true;
        console.error('[hexfront] digits', err);
      })
      .finally(() => {
        this.done = true;
      });
    return this.loading;
  }

  /** Whether the sheet is in (one given up is not: the next load tries it again). */
  get ready(): boolean {
    return this.done && !this.failed;
  }

  /** A screen coordinate moved to the nearest whole device pixel. */
  snap(v: number): number {
    return Math.round(v * this.density) / this.density;
  }
}

/** The one sheet the game draws its numbers from. */
export const digitSheet = new DigitSheet();
