// One castle skin's picture (docs/meta/art-2.md 4): a small file of its own, the blue castle and the
// red one side by side, each drawn pixel for pixel over the plain one of the atlas. It is fetched when
// somebody wears it; until it is in, and if it never comes, its textures show the plain castle.

import { ImageSource, Rectangle, Texture } from 'pixi.js';
import { TEAM_BLUE } from '../sim/rules';

/** A picture not in after this long is given up, and the wait before its second try (art.ts STALL_MS,
 *  RETRY_MS: a dropped line, a blip on it). */
const STALL_MS = 15_000, RETRY_MS = 2_000;
/** Where the two castles stand in the file. */
const W = 210, H = 303, RED_X = 214;

/** A picture off the net, given up when there is no end to it. */
export async function fetchBitmap(url: string): Promise<ImageBitmap> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(new Error(`castle ${url}: stalled`)), STALL_MS);
  try {
    const res = await fetch(url, { signal: abort.signal });
    if (!res.ok) throw new Error(`castle ${url}: ${res.status}`);
    return await createImageBitmap(await res.blob());
  } finally {
    clearTimeout(timer);
  }
}

export class CastleSheet {
  private source: ImageSource | null = null;
  private loading: Promise<void> | null = null;
  /** By team, one for good: a view keeps the texture it was built with, and the picture comes into it. */
  private readonly texs = new Map<number, Texture>();

  constructor(
    private readonly url: string,
    private readonly fetch: (url: string) => Promise<ImageBitmap> = fetchBitmap,
  ) {}

  get ready(): boolean {
    return this.source !== null;
  }

  /** Fetches the picture, twice if need be; one that failed both is tried afresh on the next call.
   *  Never throws: a castle that does not come is the plain one. */
  load(): Promise<void> {
    if (this.source) return Promise.resolve();
    return (this.loading ??= this.pull().finally(() => (this.loading = null)));
  }

  private async pull(): Promise<void> {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt) await new Promise((r) => setTimeout(r, RETRY_MS));
      try {
        return this.take(await this.fetch(this.url));
      } catch (err) {
        if (attempt) console.warn('[hexfront] castle skin given up', err);
      }
    }
  }

  /** The picture is in: every texture handed out already shows it from the next frame on. */
  private take(resource: ImageBitmap): void {
    // as the atlas pages are (art.ts loadPage): the same shrinking, or the edges would flicker; the
    // bitmap stays with the source, so a lost context is filled again from it
    const source = new ImageSource({ resource, alphaMode: 'premultiply-alpha-on-upload', autoGenerateMipmaps: true, resolution: 1, label: 'castle-skin' });
    source.style.mipmapFilter = 'nearest';
    // it leaves the GPU when the match is over (rest), not while the castle is out of sight
    source.autoGarbageCollect = false;
    this.source = source;
    for (const [team, t] of this.texs) {
      t.frame.copyFrom(CastleSheet.frame(team));
      t.orig.copyFrom(new Rectangle(0, 0, W, H));
      Object.assign(t, { trim: undefined });
      t.source = source;
      t.update();
    }
  }

  private static frame(team: number): Rectangle {
    return new Rectangle(team === TEAM_BLUE ? 0 : RED_X, 0, W, H);
  }

  /** `team`'s castle; `plain` is the atlas' own, shown until the picture is in. It keeps that one's
   *  label, which the flags are found by (bldIdle.ts flagsOf). */
  tex(team: number, plain: Texture): Texture {
    let t = this.texs.get(team);
    if (!t) {
      const { source, label } = plain;
      t = this.source
        ? new Texture({ source: this.source, label, frame: CastleSheet.frame(team), orig: new Rectangle(0, 0, W, H), dynamic: true })
        : new Texture({ source, label, frame: plain.frame.clone(), orig: plain.orig.clone(), trim: plain.trim?.clone(), dynamic: true });
      this.texs.set(team, t);
    }
    return t;
  }

  /** Off the GPU; drawn once more, it goes up again by itself. */
  rest(): void {
    this.source?.unload();
  }
}
