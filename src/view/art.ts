// The drawn art (art/STYLE.md): the atlas pages, src/assets/atlas-<n>.webp + .json (atlasPages.ts),
// packed by tools/art/pack.py from the processed sprites. Units and buildings come in a blue and a red
// picture (`<name>_blue`, `<name>_red`); props have one. A texture pixel is 1 / PPU view units
// (one hex radius = 1), so a sprite's size is its frame's size: nothing here lists heights.
//
// Every picture stands on its foot: anchor (0.5, 1), the bottom of the frame on the ground point
// the caller places it at. Units are drawn facing right; a negative x scale turns them.

import { ImageSource, Rectangle, Sprite, Texture, type TextureSource } from 'pixi.js';
import type { Obstacle } from '../sim/map';
import { PAGES } from './atlasPages';
import { TEAM_BLUE, type BuildingType, type UnitKey } from '../sim/rules';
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

let frames: Record<string, Texture> | null = null;

// Loading. The first pages (atlasPages.ts `first`: buildings, props, the castle guards) come in
// before the menu; the late ones, the troops (the small ones' pages first), behind it - but their frames are in `frames` from the start, on a stand-in source, so
// every unit* check below answers the same before and after, and a sprite made early simply shows
// nothing until its page is in, then the picture (the frames are `dynamic`: a sprite follows its
// texture's change of source). A match never starts before every page is in (boot.ts artGate).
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
const loads: PageLoad[] = PAGES.map(() => ({ got: 0, size: 0, done: null, ready: false, failed: false }));
const pageFrames: Record<string, Texture>[] = PAGES.map(() => ({}));
let half = false;
const progressListeners = new Set<() => void>();

/** Half-size pages from now on (before loadArt; boot.ts decides). */
export function setHalfArt(on: boolean): void {
  half = on && PAGES.every((p) => p.half);
}
export const halfArt = (): boolean => half;

/** One frame as Spritesheet.parse makes it (scale "1", never rotated: pack.py). */
function frameTex(name: string, f: (typeof PAGES)[number]['data']['frames'][string], source: TextureSource, dynamic: boolean): Texture {
  const r = f.frame;
  const sized = f.trimmed !== false && f.sourceSize ? f.sourceSize : r;
  const trim = f.trimmed !== false && f.spriteSourceSize ? new Rectangle(f.spriteSourceSize.x, f.spriteSourceSize.y, r.w, r.h) : undefined;
  return new Texture({ source, label: name, frame: new Rectangle(r.x, r.y, r.w, r.h), orig: new Rectangle(0, 0, sized.w, sized.h), trim, dynamic });
}

/** A download that brings no byte for this long is given up (a phone's line that dropped mid-body
 *  without a reset would otherwise hold the loading screen over a match for good). */
export const STALL_MS = 15_000;
/** The wait before a page's second try (a blip on the line is usually over by then). */
export const RETRY_MS = 2_000;

/** A page's picture, with its bytes counted as they come (a response without a length counts at
 *  the end); a stall of STALL_MS between any two bytes, the answer's head included, aborts it. */
async function fetchPage(url: string, load: PageLoad): Promise<ImageBitmap> {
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
    if (res.body && load.size > 0) {
      const reader = res.body.getReader();
      const parts: BlobPart[] = [];
      for (;;) {
        alive();
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value);
        load.got += value.byteLength;
        progressListeners.forEach((fn) => fn());
      }
      blob = new Blob(parts, { type: 'image/webp' });
    } else blob = await res.blob();
    clearTimeout(timer);
    return await createImageBitmap(blob);
  } finally {
    clearTimeout(timer);
  }
}

async function loadPage(n: number): Promise<void> {
  const p = PAGES[n]!;
  const load = loads[n]!;
  let bitmap: ImageBitmap | null = null;
  for (let attempt = 0; !bitmap; attempt++) {
    try {
      load.got = 0;
      bitmap = await fetchPage(half ? p.half! : p.url, load);
    } catch (err) {
      if (attempt >= 1) throw err;
      await new Promise((r) => setTimeout(r, RETRY_MS));
    }
  }
  const source = new ImageSource({ resource: bitmap, alphaMode: 'premultiply-alpha-on-upload', autoGenerateMipmaps: true, resolution: half ? 0.5 : 1, label: `atlas-${n}` });
  // the nearest mip level, not a blend of two: drawn a little under its size (a 2x desktop shows a
  // 114 px hex at about 80 device px), trilinear filtering mixed in half of the half-size level and
  // the sprites went soft; the nearest level keeps them on the full-size one until under 0.7x
  source.style.mipmapFilter = 'nearest';
  const own = pageFrames[n]!;
  for (const [name, f] of Object.entries(p.data.frames)) {
    const t = own[name];
    if (t) {
      t.source = source;
      t.update();
    } else own[name] = frameTex(name, f, source, false);
  }
  load.got = load.size = Math.max(load.size, load.got, 1);
  load.ready = true;
  progressListeners.forEach((fn) => fn());
}

const startPage = (n: number): Promise<void> => (loads[n]!.done ??= loadPage(n));

/** Fraction of `pages`' bytes in (a page not yet answered counts as none of its bytes in). */
function fraction(pages: number[]): number {
  if (pages.length === 0) return 1;
  let sum = 0;
  for (const n of pages) {
    const l = loads[n]!;
    sum += l.ready ? 1 : l.size > 0 ? Math.min(1, l.got / l.size) : 0;
  }
  return sum / pages.length;
}

const FIRST = PAGES.map((p, n) => (p.first ? n : -1)).filter((n) => n >= 0);
const LATE = PAGES.map((p, n) => (p.first ? -1 : n)).filter((n) => n >= 0);

/** Loads the first atlas pages (boot awaits it before the first frame); `progress` gets 0..1 of
 *  their bytes. The late pages' frames are in place from here on, empty until whenArt has them. */
export async function loadArt(progress?: (f: number) => void): Promise<void> {
  if (frames) return;
  const tell = progress && (() => progress(fraction(FIRST)));
  if (tell) progressListeners.add(tell);
  try {
    await Promise.all(FIRST.map(startPage));
  } finally {
    if (tell) progressListeners.delete(tell);
  }
  // a late page already in (a whenArt that ran ahead of this) keeps the frames it made
  for (const n of LATE) {
    for (const [name, f] of Object.entries(PAGES[n]!.data.frames)) pageFrames[n]![name] ??= frameTex(name, f, Texture.EMPTY.source, true);
  }
  frames = Object.assign({}, ...pageFrames) as Record<string, Texture>;
}

/** Whether every page is in (a page given up is not: the next whenArt tries it again). */
export const artReady = (): boolean => loads.every((l) => l.ready && !l.failed);
/** Whether page `n` is in (or given up). */
export const pageReady = (n: number): boolean => loads[n]?.ready ?? false;
/** Whether page `n` is in and its frames drawn from it (not given up). */
export const pageIn = (n: number): boolean => (loads[n]?.ready ?? false) && !loads[n]!.failed;

/** The late pages, each started once the one before it is done, in page order (the small troops'
 *  page has the line to itself and is in first, not halfway with the big ones'). A late page that
 *  fails twice is given up (its troops draw as nothing) rather than hold every match back for good,
 *  until the next ask: then it is tried afresh (the line may be back), its frames still in place. */
let lateChain: Promise<void>[] | null = null;
function late(): Promise<void>[] {
  if (lateChain && LATE.some((n) => loads[n]!.failed)) {
    for (const n of LATE) if (loads[n]!.failed) loads[n] = { got: 0, size: 0, done: null, ready: false, failed: false };
    lateChain = null;
  }
  if (!lateChain) {
    let prev: Promise<void> = Promise.resolve();
    lateChain = LATE.map(
      (n) =>
        (prev = prev.then(() =>
          startPage(n).catch((err: unknown) => {
            console.error('[hexfront] atlas page', n, err);
            loads[n]!.failed = true;
            loads[n]!.ready = true;
          }),
        )),
    );
  }
  return lateChain;
}

/** Every page, the late ones loaded now if they were not on their way (one after another, see
 *  late()); `progress` gets 0..1 of the late pages' bytes. */
export async function whenArt(progress?: (f: number) => void): Promise<void> {
  const tell = progress && (() => progress(fraction(LATE)));
  if (tell) {
    progressListeners.add(tell);
    tell();
  }
  try {
    await Promise.all(late());
  } finally {
    if (tell) progressListeners.delete(tell);
  }
}

/** Page `n` in or given up: a late page waits only for the late pages ahead of it, not for all
 *  (a first page is in once loadArt is: boot waits for it before anything asks). */
export function whenPage(n: number): Promise<void> {
  const i = LATE.indexOf(n);
  return i >= 0 ? late()[i]! : Promise.resolve();
}

/** A frame by name; an empty texture if the atlas lacks it (or is not loaded, as in tests). */
export function tex(name: string): Texture {
  return frames?.[name] ?? Texture.EMPTY;
}

const side = (team: number) => (team === TEAM_BLUE ? 'blue' : 'red');

/** ?only3: the big troops are the ogre, every other one the guard (lookB.ts). */
const only3Unit = (type: UnitKey): string => (type === 'ogre' || type === 'colossus' || type === 'drake' ? 'ogre' : 'guard');
/** A troop's picture. `frame` is an animation suffix (`_w3` of the walk cycle, `_a1` of the
 *  strike); with none in the atlas - no cycle rendered for this troop, or ?only3's stand-ins - it
 *  falls back to the still, so a caller never has to know which troops are animated. */
export const unitTex = (type: UnitKey, team: number, frame = ''): Texture => {
  const base = `${ONLY3 ? only3Unit(type) : type}_${side(team)}`;
  return (frame && frames?.[base + frame]) || tex(base);
};
/** Whether the atlas carries a walk cycle for this troop: its view then shows rendered frames and
 *  drops the foot-to-foot rock that stands in for them. */
export const unitAnim = (type: UnitKey, team: number): boolean =>
  !!frames?.[`${ONLY3 ? only3Unit(type) : type}_${side(team)}_w0`];
/** Whether the atlas carries the two views a troop turns through (tools/art3d/pose.py TURN). */
export const unitTurn = (type: UnitKey, team: number): boolean =>
  !!frames?.[`${ONLY3 ? only3Unit(type) : type}_${side(team)}_t0`];
/** Whether the atlas carries the two frames a troop breathes through while it stands
 *  (tools/art3d/pose.py IDLE): without them a waiting piece is the still and nothing else. */
export const unitIdle = (type: UnitKey, team: number): boolean =>
  !!frames?.[`${ONLY3 ? only3Unit(type) : type}_${side(team)}_i0`];
/** Whether the atlas carries the SIX-frame strike (tools/art3d/pose.py STRIKE), rather than the
 *  four it used to be. `_a5` is the probe and not `_a0`, because the old four carried an `_a0`
 *  too - it just meant something else there (the start of the wind-up, not the guard a troop
 *  stands in between blows). Everything the sixth frame turns on in unitView hangs off this, so
 *  a build against an atlas that has not been re-rendered yet still plays the old four. */
export const unitGuard = (type: UnitKey, team: number): boolean =>
  !!frames?.[`${ONLY3 ? only3Unit(type) : type}_${side(team)}_a5`];
/** Whether the atlas carries the views of a troop seen from BEHIND (tools/art3d/pose.py BACK):
 *  the still `_b0` and the walk `_u0.._u5`. A troop is drawn once, three-quarter from the front,
 *  and the board mirrors that one picture for left and right - so without these a piece marching
 *  up the board, away from the camera, is drawn walking towards us. */
export const unitBack = (type: UnitKey, team: number): boolean =>
  !!frames?.[`${ONLY3 ? only3Unit(type) : type}_${side(team)}_u0`];
/** Whether the atlas carries the frames a troop topples through when it is killed
 *  (tools/art3d/pose.py FALL): without them a fallen piece is the still, spun in the picture. */
export const unitFall = (type: UnitKey, team: number): boolean =>
  !!frames?.[`${ONLY3 ? only3Unit(type) : type}_${side(team)}_d0`];
/** Whether the atlas carries the castle guard's rendered cycles (walk, strike, topple): it is a
 *  troop model like the rest, so one check stands for all three. */
export const guardAnim = (team: number): boolean => !!frames?.[`guard_${side(team)}_w0`];
/** Whether the castle guard's atlas carries the six-frame strike (see unitGuard). */
export const guardSix = (team: number): boolean => !!frames?.[`guard_${side(team)}_a5`];
/** Whether that atlas carries the guard's back: it then walks up the screen with its back to us,
 *  as a troop does (unitBack below), instead of marching up it face first (D152). */
export const guardBack = (team: number): boolean => !!frames?.[`guard_${side(team)}_u0`];
export const guardTex = (team: number, frame = ''): Texture =>
  (frame && frames?.[`guard_${side(team)}${frame}`]) || tex(`guard_${side(team)}`);

/** Barracks by rarity: a wooden hut, a timber hall, a stone fort, a golden hall. */
export function buildingTex(type: BuildingType, team: number, rarity = 0): Texture {
  if (ONLY3) return tex(`mine_${side(team)}`);
  const name = type === 'barracks' ? `barracks${Math.min(4, Math.max(1, rarity + 1))}` : type;
  return tex(`${name}_${side(team)}`);
}
export const rubbleTex = (): Texture => tex('rubble');
/** chest, hoard, camp, warband */
export const eventTex = (key: string): Texture => tex(key);

/** The prop on an obstacle tile: the deco roll picks a variant (an oak or a pine in the meadow, an
 *  arch among the desert's rocks) and whether it is mirrored. */
export function obstacleTex(kind: Obstacle, deco: number, theme: string): { t: Texture; flip: boolean } {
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
  return { t: tex(name), flip: deco % 2 === 1 };
}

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
export function decorTex(theme: string, pick: number): { t: Texture; flip: boolean } {
  const set = DECOR[theme] ?? DECOR['meadow']!;
  return { t: tex(set[pick % set.length]!), flip: (pick >> 3) % 2 === 1 };
}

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

/** The bottom `band` of a texture, cached. The atlas is packed untrimmed (tools/art/pack.py), so a
 *  sub-frame is the frame with its top cut off and nothing else to carry over. */
const bands = new Map<string, Texture>();
function bandTex(t: Texture, band: number): Texture {
  const f = t.frame;
  const key = `${f.x},${f.y},${f.width},${f.height}|${band}`;
  let b = bands.get(key);
  if (!b) {
    const h = Math.max(1, Math.round(f.height * band));
    b = new Texture({ source: t.source, frame: new Rectangle(f.x, f.y + f.height - h, f.width, h) });
    bands.set(key, b);
  }
  return b;
}

/** lookB: the shadow a picture throws, the same texture dark, flattened and leaned away from the
 *  light (lookB.ts CAST). Standing on the same foot, it is scaled like the picture with `sx, sy`.
 *  `prop` throws only the bottom of the picture -- a trunk, not a crown (lookB.ts CAST_PROP). */
export function castSprite(t: Texture, footY = 0, prop = false): Sprite {
  const s = new Sprite({ texture: prop ? bandTex(t, CAST_PROP.band) : t, anchor: { x: 0.5, y: 1 } });
  s.tint = CAST.tint;
  s.alpha = prop ? CAST_PROP.alpha : CAST.alpha;
  s.skew.x = CAST.skew;
  s.position.set(0, footY);
  s.scale.set(1 / PPU, (-1 / PPU) * (prop ? CAST_PROP.squash : CAST.squash));
  return s;
}
/** Scales a cast shadow like its picture (x may be negative: the picture is mirrored). The picture
 *  is flipped to hang below the foot, so the shadow lies on the ground in front, away from the
 *  upper-left light, where the body never covers it. */
export function setCast(s: Sprite, sx: number, sy: number): void {
  s.scale.set(sx, -sy * CAST.squash);
}
