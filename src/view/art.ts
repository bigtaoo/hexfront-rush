// The drawn art (art/STYLE.md): the atlas pages, src/assets/atlas-<n>.webp + .json (atlasPages.ts),
// packed by tools/art/pack.py from the processed sprites. Units and buildings come in a blue and a red
// picture (`<name>_blue`, `<name>_red`); props have one. A texture pixel is 1 / PPU view units
// (one hex radius = 1), so a sprite's size is its frame's size: nothing here lists heights.
//
// Every picture stands on its foot: anchor (0.5, 1), the bottom of the frame on the ground point
// the caller places it at. Units are drawn facing right; a negative x scale turns them.
//
// The pages and their frames are the page's one Atlas (`atlas`): loaded once, shared by every view.
// What only shapes a sprite out of a texture it is given (artSprite, setCast, artH) stays a function.

import { ImageSource, Rectangle, Sprite, Texture, type TextureSource } from 'pixi.js';
import type { Obstacle } from '../sim/map';
import type { AtlasFrame } from './atlasPage';
import { FRAMES, PAGES } from './atlasPages';
import { castles } from './castleSkins';
import { lateFrame, lateNames, latePages } from './lateFrames';
import { TEAM_BLUE, TEAM_RED, type BuildingType, type UnitKey } from '../sim/rules';
import { CAST, CAST_PROP, ONLY3 } from './lookB';
import { SQUASH } from './viewConst';

/** Texture pixels per view unit: tools/art3d/sprite.py draws at TEX_K = 3 over a 38 px hex radius. At
 *  2 (76) a sprite was stretched 1.2x on a 3x phone and 1.6x on a 1080p desktop, and looked soft. */
export const PPU = 114;
/** Where a building, prop or map event stands its foot, below its tile's centre (view units).
 *  A step across the ground, so it is foreshortened with the rest of the board (viewConst SQUASH):
 *  0.42 of a hex radius forward is 0.42 of a hex radius forward whatever the camera's angle, and
 *  left unsquashed in a cell 13% shorter it would walk every picture's foot out toward the cell's
 *  front edge. */
export const TILE_FOOT = 0.42 * SQUASH;

/** A download that brings no byte for this long is given up (a phone's line that dropped mid-body
 *  without a reset would otherwise hold the loading screen over a match for good). */
export const STALL_MS = 15_000;
/** The wait before a page's second try (a blip on the line is usually over by then). */
export const RETRY_MS = 2_000;

// Loading. The first pages (atlasPages.ts `first`: buildings, props, the castle guards) come in
// before the menu; the late ones, the troops (the small ones' pages first), behind it - but their
// frames are in `frames` from the start, on a stand-in source, so every unit* check below answers
// the same before and after, and a sprite made early simply shows nothing until its page is in,
// then the picture (the frames are `dynamic`: a sprite follows its texture's change of source).
// Where a late frame is on its page comes in with the page (D677); until then it has its canvas and
// the still's place in it (lateFrames.ts), which is all a view is laid out by. A
// solo match starts on the small troops' pages and is held while a troop whose page is still out is
// on the field; an online match waits for every page (app/artGate.ts, D179). The menu's demo match
// does not wait: a troop of a page still out stands there unseen until its page is in.
//
// On a phone short of memory (setHalfArt) each page is its half-size picture read at resolution
// 0.5: the frames keep their full-size rectangles and so every sprite its size on screen, at a
// quarter of the texture memory.

interface PageLoad {
  got: number;
  size: number;
  done: Promise<void> | null;
  /** In, or given up (`failed`). */
  ready: boolean;
  failed: boolean;
}
const freshLoad = (): PageLoad => ({ got: 0, size: 0, done: null, ready: false, failed: false });

/** What makes a frame's texture, as Spritesheet.parse has it (scale "1", never rotated: pack.py). */
function shape(f: AtlasFrame): { frame: Rectangle; orig: Rectangle; trim?: Rectangle } {
  const r = f.frame;
  const sized = f.trimmed !== false && f.sourceSize ? f.sourceSize : r;
  const trim = f.trimmed !== false && f.spriteSourceSize ? new Rectangle(f.spriteSourceSize.x, f.spriteSourceSize.y, r.w, r.h) : undefined;
  return { frame: new Rectangle(r.x, r.y, r.w, r.h), orig: new Rectangle(0, 0, sized.w, sized.h), trim };
}
const frameTex = (name: string, f: AtlasFrame, source: TextureSource): Texture => new Texture({ source, label: name, ...shape(f) });

/** A late frame before its page is in: its canvas, nothing drawn on it yet, and in it the still's place
 *  (a barracks' badge is fitted by it: buildingView.ts). */
function blankTex(name: string): Texture {
  const { troop, tag } = lateFrame(name)!;
  const [w, h] = troop.size;
  const trim = tag ? undefined : new Rectangle(...troop.still);
  return new Texture({ source: Texture.EMPTY.source, label: name, frame: new Rectangle(0, 0, trim?.width ?? w, trim?.height ?? h), orig: new Rectangle(0, 0, w, h), trim, dynamic: true });
}

/** `t`, made before its page was in, drawn from the page now: every sprite that shows it follows. */
function fillTex(t: Texture, f: AtlasFrame, source: TextureSource): void {
  const s = shape(f);
  t.source = source;
  t.frame.copyFrom(s.frame);
  t.orig.copyFrom(s.orig);
  (t as { trim?: Rectangle }).trim = s.trim; // read-only for others: Pixi sets it once, in the constructor
  t.update();
}

const FIRST = PAGES.map((p, n) => (p.first ? n : -1)).filter((n) => n >= 0);
const LATE = PAGES.map((p, n) => (p.first ? -1 : n)).filter((n) => n >= 0);

const side = (team: number) => (team === TEAM_BLUE ? 'blue' : 'red');
/** ?only3: the big troops are the ogre, every other one the guard (lookB.ts). */
const only3Unit = (type: UnitKey): string => (type === 'ogre' || type === 'breaker' || type === 'colossus' || type === 'drake' ? 'ogre' : 'guard');
/** A troop's frame names start with this. */
const unitBase = (type: UnitKey, team: number): string => `${ONLY3 ? only3Unit(type) : type}_${side(team)}`;

/** The litter on an open tile: grass, pebbles, dry brush, a drift of snow. The theme picks the
 *  set and the deco roll picks one piece out of it, weighted by repeating the common ones -- a
 *  meadow is mostly grass with a few flowers in it, not a fair draw between the four.
 *
 *  This is a second tier of prop and it is deliberately NOT the obstacle set: these sit on tiles
 *  the troops walk straight through, so nothing in it has a standing silhouette, a ground patch or
 *  a contact shadow (tools/art3d/props.py). See DECISIONS.md D90. */
const DECOR: Record<string, readonly string[]> = {
  // Five shapes, not four: `stones` was in the atlas all along for the sand boards and a meadow
  // takes a few small stones without comment. Four shapes over the sixty-odd pieces a board
  // carries put the same tuft on a quarter of them, and the repeat is the first thing the eye
  // finds -- the same complaint the size jitter answers from the other side (decor.ts D101).
  // `drybush` stays out of it although it is the one piece with a silhouette of its own: it is
  // 107 texture px across, half a hex, and this tier's one rule is that it must never read as
  // terrain. D103.
  meadow: ['tuft', 'tuft', 'tuft', 'flowers', 'pebbles', 'stones', 'twigs', 'twigs'],
  desert: ['stones', 'stones', 'stones', 'drybush', 'drybush', 'pebbles'],
  snow: ['drift', 'drift', 'drift', 'twigs', 'pebbles'],
};

export class Atlas {
  private frames: Record<string, Texture> | null = null;
  private readonly loads: PageLoad[] = PAGES.map(freshLoad);
  /** Every frame's texture, from the start of loadArt on; `frames` is this once the first pages are in. */
  private readonly made: Record<string, Texture> = {};
  private half = false;
  private readonly progressListeners = new Set<() => void>();
  /** The late pages' loads, chained (late()). */
  private lateChain: Promise<void>[] | null = null;
  /** Bottom bands of textures (bandTex), by frame and band. */
  private readonly bands = new Map<string, Texture>();
  /** The pages each troop's frames are on (unitPages). */
  private readonly troopPages = new Map<UnitKey, number[]>();
  /** Told of each late page's texture the moment it is in (boot.ts sends it to the GPU ahead of its
   *  first draw: gpuWarm.ts). */
  onSource: ((page: number, source: TextureSource) => void) | null = null;

  /** Half-size pages from now on (before loadArt; boot.ts decides). */
  setHalfArt(on: boolean): void {
    this.half = on && PAGES.every((p) => p.half);
  }
  halfArt(): boolean {
    return this.half;
  }

  /** A page's picture, with its bytes counted as they come (a response without a length counts at
   *  the end); a stall of STALL_MS between any two bytes, the answer's head included, aborts it. */
  private async fetchPage(url: string, load: PageLoad): Promise<ImageBitmap> {
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const alive = () => {
      clearTimeout(timer);
      timer = setTimeout(() => abort.abort(new Error(`atlas ${url}: stalled`)), STALL_MS);
    };
    alive();
    try {
      const res = await fetch(url, { signal: abort.signal });
      if (!res.ok) throw new Error(`atlas ${url}: ${res.status}`);
      load.size = Number(res.headers.get('content-length')) || 0;
      let blob: Blob;
      // read as a stream even without a length (D179): Chromium's res.blob() on an answer that the
      // page's <link rel=preload> (atlasPreload.mjs) had been taking in for a while failed with
      // "Failed to fetch" once it was in, and the page waited RETRY_MS and fetched it again
      if (res.body) {
        const reader = res.body.getReader();
        const parts: BlobPart[] = [];
        for (;;) {
          alive();
          const { done, value } = await reader.read();
          if (done) break;
          parts.push(value);
          load.got += value.byteLength;
          this.progressListeners.forEach((fn) => fn());
        }
        blob = new Blob(parts, { type: 'image/webp' });
      } else blob = await res.blob();
      clearTimeout(timer);
      return await createImageBitmap(blob);
    } finally {
      clearTimeout(timer);
    }
  }

  private async loadPage(n: number): Promise<void> {
    const p = PAGES[n]!;
    const load = this.loads[n]!;
    // beside the picture, which is by far the longer of the two; it has a second try of its own
    const table = p.load();
    table.catch(() => {});
    let bitmap: ImageBitmap | null = null;
    for (let attempt = 0; !bitmap; attempt++) {
      try {
        load.got = 0;
        bitmap = await this.fetchPage(this.half ? p.half! : p.url, load);
      } catch (err) {
        if (attempt >= 1) throw err;
        await new Promise((r) => setTimeout(r, RETRY_MS));
      }
    }
    const { frames } = await table;
    const source = new ImageSource({ resource: bitmap, alphaMode: 'premultiply-alpha-on-upload', autoGenerateMipmaps: true, resolution: this.half ? 0.5 : 1, label: `atlas-${n}` });
    // the nearest mip level, not a blend of two: drawn a little under its size (a 2x desktop shows a
    // 114 px hex at about 80 device px), trilinear filtering mixed in half of the half-size level and
    // the sprites went soft; the nearest level keeps them on the full-size one until under 0.7x
    source.style.mipmapFilter = 'nearest';
    // kept on the GPU for good (D192): an ImageSource is one Pixi's GC unloads after 60 s undrawn
    // (its constructor sets autoGarbageCollect over the option), and the big-troop page, idle until
    // the first giant, was then uploaded again inside a frame -- the stall GpuWarm is there to avoid
    source.autoGarbageCollect = false;
    for (const [name, f] of Object.entries(frames)) {
      const t = this.made[name];
      if (t) fillTex(t, f, source);
      else this.made[name] = frameTex(name, f, source);
    }
    load.got = load.size = Math.max(load.size, load.got, 1);
    load.ready = true;
    this.progressListeners.forEach((fn) => fn());
    if (!p.first) this.onSource?.(n, source);
  }

  private startPage(n: number): Promise<void> {
    return (this.loads[n]!.done ??= this.loadPage(n));
  }

  /** Fraction of `pages`' bytes in (a page not yet answered counts as none of its bytes in). */
  private fraction(pages: number[]): number {
    if (pages.length === 0) return 1;
    let sum = 0;
    for (const n of pages) {
      const l = this.loads[n]!;
      sum += l.ready ? 1 : l.size > 0 ? Math.min(1, l.got / l.size) : 0;
    }
    return sum / pages.length;
  }

  /** Loads the first atlas pages (boot awaits it before the first frame); `progress` gets 0..1 of
   *  their bytes. The late pages' frames are in place from here on, empty until whenPages has them. */
  async loadArt(progress?: (f: number) => void): Promise<void> {
    if (this.frames) return;
    const tell = progress && (() => progress(this.fraction(FIRST)));
    if (tell) this.progressListeners.add(tell);
    try {
      await Promise.all(FIRST.map((n) => this.startPage(n)));
    } finally {
      if (tell) this.progressListeners.delete(tell);
    }
    // a late page already in (a whenPages that ran ahead of this) keeps the frames it made
    for (const name of lateNames()) this.made[name] ??= blankTex(name);
    this.frames = this.made;
  }

  /** Whether every page is in (a page given up is not: the next whenPages tries it again). */
  artReady(): boolean {
    return this.loads.every((l) => l.ready && !l.failed);
  }
  /** Whether page `n` is in (or given up). */
  pageReady(n: number): boolean {
    return this.loads[n]?.ready ?? false;
  }
  /** Whether page `n` is in and its frames drawn from it (not given up). */
  pageIn(n: number): boolean {
    return (this.loads[n]?.ready ?? false) && !this.loads[n]!.failed;
  }

  /** The late pages, each started once the one before it is done, in page order (the small troops'
   *  page has the line to itself and is in first, not halfway with the big ones'). A late page that
   *  fails twice is given up (its troops draw as nothing) rather than hold every match back for good,
   *  until the next ask: then it is tried afresh (the line may be back), its frames still in place. */
  private late(): Promise<void>[] {
    if (this.lateChain && LATE.some((n) => this.loads[n]!.failed)) {
      for (const n of LATE) if (this.loads[n]!.failed) this.loads[n] = freshLoad();
      this.lateChain = null;
    }
    if (!this.lateChain) {
      let prev: Promise<void> = Promise.resolve();
      this.lateChain = LATE.map(
        (n) =>
          (prev = prev.then(() =>
            this.startPage(n).catch((err: unknown) => {
              console.error('[hexfront] atlas page', n, err);
              this.loads[n]!.failed = true;
              this.loads[n]!.ready = true;
            }),
          )),
      );
    }
    return this.lateChain;
  }

  /** `pages` in (or given up), the late ones loaded now if they were not on their way; `progress`
   *  gets 0..1 of their bytes. The late pages after the last of them keep coming in behind. */
  async whenPages(pages: readonly number[], progress?: (f: number) => void): Promise<void> {
    const late = pages.filter((n) => LATE.includes(n));
    const tell = progress && (() => progress(this.fraction(late)));
    if (tell) {
      this.progressListeners.add(tell);
      tell();
    }
    try {
      const chain = this.late();
      await Promise.all(late.map((n) => chain[LATE.indexOf(n)]!));
    } finally {
      if (tell) this.progressListeners.delete(tell);
    }
  }

  /** The pages a troop's frames are on, either team's (?only3: its stand-in's). */
  unitPages(type: UnitKey): readonly number[] {
    let pages = this.troopPages.get(type);
    if (!pages) {
      const bases = [unitBase(type, TEAM_BLUE), unitBase(type, TEAM_RED)];
      const set = new Set<number>(bases.flatMap((b) => latePages(b) ?? []));
      // ?only3's stand-in is a castle guard, on a first page
      if (!set.size) for (const [name, f] of Object.entries(FRAMES)) if (bases.some((b) => name === b || name.startsWith(`${b}_`))) set.add(f.page);
      pages = [...set].sort((a, b) => a - b);
      this.troopPages.set(type, pages);
    }
    return pages;
  }

  /** Page `n` in or given up: a late page waits only for the late pages ahead of it, not for all
   *  (a first page is in once loadArt is: boot waits for it before anything asks). */
  whenPage(n: number): Promise<void> {
    const i = LATE.indexOf(n);
    return i >= 0 ? this.late()[i]! : Promise.resolve();
  }

  /** A frame by name; an empty texture if the atlas lacks it (or is not loaded, as in tests). */
  tex(name: string): Texture {
    return this.frames?.[name] ?? Texture.EMPTY;
  }
  private has(name: string): boolean {
    return !!this.frames?.[name];
  }

  /** A troop's picture. `frame` is an animation suffix (`_w3` of the walk cycle, `_a1` of the
   *  strike); with none in the atlas - no cycle rendered for this troop, or ?only3's stand-ins - it
   *  falls back to the still, so a caller never has to know which troops are animated. */
  unitTex(type: UnitKey, team: number, frame = ''): Texture {
    const base = unitBase(type, team);
    return (frame && this.frames?.[base + frame]) || this.tex(base);
  }
  /** Whether the atlas carries a walk cycle for this troop: its view then shows rendered frames and
   *  drops the foot-to-foot rock that stands in for them. */
  unitAnim(type: UnitKey, team: number): boolean {
    return this.has(`${unitBase(type, team)}_w0`);
  }
  /** Whether the atlas carries the two views a troop turns through (tools/art3d/pose.py TURN). */
  unitTurn(type: UnitKey, team: number): boolean {
    return this.has(`${unitBase(type, team)}_t0`);
  }
  /** Whether the atlas carries the two frames a troop breathes through while it stands
   *  (tools/art3d/pose.py IDLE): without them a waiting piece is the still and nothing else. */
  unitIdle(type: UnitKey, team: number): boolean {
    return this.has(`${unitBase(type, team)}_i0`);
  }
  /** Whether the atlas carries the SIX-frame strike (tools/art3d/pose.py STRIKE), rather than the
   *  four it used to be. `_a5` is the probe and not `_a0`, because the old four carried an `_a0`
   *  too - it just meant something else there (the start of the wind-up, not the guard a troop
   *  stands in between blows). Everything the sixth frame turns on in unitView hangs off this, so
   *  a build against an atlas that has not been re-rendered yet still plays the old four. */
  unitGuard(type: UnitKey, team: number): boolean {
    return this.has(`${unitBase(type, team)}_a5`);
  }
  /** Whether the atlas carries the views of a troop seen from BEHIND (tools/art3d/pose.py BACK):
   *  the still `_b0` and the walk `_u0.._u5`. A troop is drawn once, three-quarter from the front,
   *  and the board mirrors that one picture for left and right - so without these a piece marching
   *  up the board, away from the camera, is drawn walking towards us. */
  unitBack(type: UnitKey, team: number): boolean {
    return this.has(`${unitBase(type, team)}_u0`);
  }
  /** Whether the atlas carries the frames a troop topples through when it is killed
   *  (tools/art3d/pose.py FALL): without them a fallen piece is the still, spun in the picture. */
  unitFall(type: UnitKey, team: number): boolean {
    return this.has(`${unitBase(type, team)}_d0`);
  }
  /** Whether the atlas carries the castle guard's rendered cycles (walk, strike, topple): it is a
   *  troop model like the rest, so one check stands for all three. */
  guardAnim(team: number): boolean {
    return this.has(`guard_${side(team)}_w0`);
  }
  /** Whether the castle guard's atlas carries the six-frame strike (see unitGuard). */
  guardSix(team: number): boolean {
    return this.has(`guard_${side(team)}_a5`);
  }
  /** Whether that atlas carries the guard's back: it then walks up the screen with its back to us,
   *  as a troop does (unitBack above), instead of marching up it face first (D152). */
  guardBack(team: number): boolean {
    return this.has(`guard_${side(team)}_u0`);
  }
  guardTex(team: number, frame = ''): Texture {
    return (frame && this.frames?.[`guard_${side(team)}${frame}`]) || this.tex(`guard_${side(team)}`);
  }

  /** Barracks by rarity: a wooden hut, a timber hall, a stone fort, a golden hall. A castle wears what
   *  its player put on it (castleSkins.ts). */
  buildingTex(type: BuildingType, team: number, rarity = 0): Texture {
    if (ONLY3) return this.tex(`mine_${side(team)}`);
    const name = type === 'barracks' ? `barracks${Math.min(4, Math.max(1, rarity + 1))}` : type;
    const t = this.tex(`${name}_${side(team)}`);
    return type === 'base' ? castles.tex(team, t) : t;
  }
  rubbleTex(): Texture {
    return this.tex('rubble');
  }
  /** chest, hoard, camp, warband */
  eventTex(key: string): Texture {
    return this.tex(key);
  }

  /** The prop on an obstacle tile: the deco roll picks a variant (an oak or a pine in the meadow, an
   *  arch among the desert's rocks) and whether it is mirrored. */
  obstacleTex(kind: Obstacle, deco: number, theme: string): { t: Texture; flip: boolean } {
    const v = deco / 1000;
    let name: string;
    switch (kind) {
      case 'tree':
        name = v < 0.3 ? 'pine' : 'oak';
        break;
      case 'pine':
        name = 'snowpine';
        break;
      case 'rock':
        name = theme === 'desert' && v > 0.6 ? 'arch' : 'rocks';
        break;
      case 'ice':
        // the old sticker crystals were bright blue (blue on the map means the blue team, STYLE.md),
        // so ice drew as rocks; the wooden-toy crystals are a pale grey-green on a snow mound
        name = 'ice';
        break;
      default:
        name = kind || 'rocks';
    }
    return { t: this.tex(name), flip: deco % 2 === 1 };
  }

  /** The litter on an open tile (DECOR above). */
  decorTex(theme: string, pick: number): { t: Texture; flip: boolean } {
    const set = DECOR[theme] ?? DECOR['meadow']!;
    return { t: this.tex(set[pick % set.length]!), flip: (pick >> 3) % 2 === 1 };
  }

  /** The bottom `band` of a texture, cached. The atlas is packed untrimmed (tools/art/pack.py), so a
   *  sub-frame is the frame with its top cut off and nothing else to carry over. */
  private bandTex(t: Texture, band: number): Texture {
    const f = t.frame;
    const key = `${f.x},${f.y},${f.width},${f.height}|${band}`;
    let b = this.bands.get(key);
    if (!b) {
      const h = Math.max(1, Math.round(f.height * band));
      b = new Texture({ source: t.source, frame: new Rectangle(f.x, f.y + f.height - h, f.width, h) });
      this.bands.set(key, b);
    }
    return b;
  }

  /** lookB: the shadow a picture throws, the same texture dark, flattened and leaned away from the
   *  light (lookB.ts CAST). Standing on the same foot, it is scaled like the picture with `sx, sy`.
   *  `prop` throws only the bottom of the picture -- a trunk, not a crown (lookB.ts CAST_PROP). */
  castSprite(t: Texture, footY = 0, prop = false): Sprite {
    const s = new Sprite({ texture: prop ? this.bandTex(t, CAST_PROP.band) : t, anchor: { x: 0.5, y: 1 } });
    s.tint = CAST.tint;
    s.alpha = prop ? CAST_PROP.alpha : CAST.alpha;
    s.skew.x = CAST.skew;
    s.position.set(0, footY);
    s.scale.set(1 / PPU, (-1 / PPU) * (prop ? CAST_PROP.squash : CAST.squash));
    return s;
  }
}

/** The page's one atlas. */
export const atlas = new Atlas();

/** Height and width of a texture in view units. */
export const artH = (t: Texture): number => t.height / PPU;
export const artW = (t: Texture): number => t.width / PPU;

/** A sprite standing on its foot at (0, footY), PPU-scaled; `face` < 0 mirrors it. */
export function artSprite(t: Texture, footY = 0, face = 1): Sprite {
  const s = new Sprite({ texture: t, anchor: { x: 0.5, y: 1 } });
  s.position.set(0, footY);
  s.scale.set(face / PPU, 1 / PPU);
  return s;
}

/** Scales a cast shadow (atlas.castSprite) like its picture (x may be negative: the picture is
 *  mirrored). The picture is flipped to hang below the foot, so the shadow lies on the ground in
 *  front, away from the upper-left light, where the body never covers it. */
export function setCast(s: Sprite, sx: number, sy: number): void {
  s.scale.set(sx, -sy * CAST.squash);
}
