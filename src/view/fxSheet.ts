// The particle sheet (src/assets/fx.webp): loaded when the first layer is made, so boot does not
// wait on it, and tried again at the next layer or match after a failure. One shared instance.

import { Assets, Spritesheet, type SpritesheetData, type Texture } from 'pixi.js';
import fxJson from '../assets/fx.json';
import fxUrl from '../assets/fx.webp?url';

export class FxSheet {
  /** The sheet's frames by name, once loaded. */
  frames: Record<string, Texture> | null = null;
  private loading: Promise<void> | null = null;

  load(): Promise<void> {
    if (this.frames) return Promise.resolve();
    this.loading ??= (async () => {
      // mipmapped: at the overview zoom a 64 px puff is drawn a dozen pixels across
      const tex = await Assets.load<Texture>({ src: fxUrl, data: { autoGenerateMipmaps: true } });
      tex.source.autoGarbageCollect = false; // never unloaded and uploaded again mid-match (art.ts, D192)
      this.frames = await new Spritesheet(tex, fxJson as unknown as SpritesheetData).parse();
    })().finally(() => {
      this.loading = null; // a failure may be tried again; a success has set frames
    });
    return this.loading;
  }

  /** Starts the sheet loading if it is not there yet (in the browser only: the tests run in node). */
  ensure(): void {
    if (this.frames || typeof window === 'undefined') return;
    this.load().catch((err: unknown) => console.warn('fx sheet failed to load; effects are off until the next match', err));
  }
}

/** The one particle sheet every layer draws from. */
export const fxSheet = new FxSheet();
