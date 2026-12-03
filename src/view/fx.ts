// The particle layer: light, dust, smoke, sparks and leaves, drawn from small pictures
// (src/assets/fx.webp, tools/art/fx.py) and moved by data (fxPresets.ts). DECISIONS.md D137.
//
// WHY A SECOND PARTICLE SYSTEM NEXT TO effects.ts. effects.ts draws its bursts as flat Graphics
// circles, re-tessellated every frame: fine for a dozen coloured dots, but a dust puff, a glint or
// a smoke thread is a picture, not a circle, and a few hundred of them through Graphics would be a
// few hundred shapes rebuilt per frame. These are Pixi Particles in three ParticleContainers -- one
// draw call each, whatever the count -- because every frame comes from one sheet.
//
// THREE LAYERS, BECAUSE OF HOW THEY MIX.
//   ground  normal blend, under the sprites: what lies on the board (a ring, a tile lighting up,
//           a landing's dust ring). A unit stands on it, not in it.
//   air     normal blend, over the sprites: what has a body (dust, smoke, chips, leaves). Normal
//           blend keeps it the colour it is tinted -- dust in the sand's own tan reads as dust.
//   glow    additive, over the sprites: what gives off light (sparks, embers, glints, a halo).
//           Added light only brightens, so it can never darken the art it passes over, and a
//           warm gold added to the lamp-lit table stays warm (art/STYLE.md: no cold beams).
//
// It is all view: Math.random is used freely and nothing here ever reaches the sim.
//
// Anyone may emit: `emitFx(name, x, y, opts)` goes to the layer that drew last (one per
// renderer), so offers.ts and birth.ts trigger their effects without a reference being threaded
// through the renderer; a layer becomes that one when it is made or updates, and destroying it
// hands the role back to another live layer. An emit before the sheet is loaded, or with no
// layer, is dropped. The sheet (14 KB) is loaded when a layer is made, so boot does not wait on
// it; a failed load is tried again at the next layer or reset (a new match), not never.
//
// CHECKING ONE BY EYE. In a dev build `window.hfFx('treasure', tile)` fires any preset at a
// tile's centre (`hfFx()` lists them), and `hfFx.count` is the live particle count.

import { Assets, Particle, ParticleContainer, Spritesheet, Texture, type SpritesheetData } from 'pixi.js';
import fxJson from '../assets/fx.json';
import fxUrl from '../assets/fx.webp?url';
import { EVENT_LIST, TEAM_BLUE } from '../sim/rules';
import { inView, type Frame } from './frame';
import { AMBIENT, DUST, FX, MINOR, type FxName, type Preset } from './fxPresets';
import { COL, SQUASH, teamLight, teamSpark } from './viewConst';

let frames: Record<string, Texture> | null = null;
let loading: Promise<void> | null = null;

export function loadFx(): Promise<void> {
  if (frames) return Promise.resolve();
  loading ??= (async () => {
    // mipmapped: at the overview zoom a 64 px puff is drawn a dozen pixels across
    const tex = await Assets.load<Texture>({ src: fxUrl, data: { autoGenerateMipmaps: true } });
    frames = await new Spritesheet(tex, fxJson as unknown as SpritesheetData).parse();
  })().finally(() => {
    loading = null; // a failure may be tried again; a success has set frames
  });
  return loading;
}

/** Starts the sheet loading if it is not there yet (in the browser only: the tests run in node). */
function ensureFx(): void {
  if (frames || typeof window === 'undefined') return;
  loadFx().catch((err: unknown) => console.warn('fx sheet failed to load; effects are off until the next match', err));
}

/** How much the layer may carry, by quality level (quality.ts LEVELS names). The cap counts live
 *  particles; `mul` scales every emit's count; `ambient` scales how often the decorations breathe
 *  (0: never -- the battery saver keeps only what tells the player something happened). `minor` is
 *  where the fight's effects (fxPresets MINOR) stop: a hit happens thousands of times a match, and
 *  the rest of the cap is kept for what happens a few times a minute (D138). `shake` scales the
 *  screen shake (shake.ts): halved below high, where a phone is already working hard to draw. */
const LEVEL: Record<string, { cap: number; mul: number; ambient: number; minor: number; shake: number }> = {
  high: { cap: 450, mul: 1, ambient: 1, minor: 280, shake: 1 },
  low: { cap: 220, mul: 0.6, ambient: 0.5, minor: 120, shake: 0.5 },
  saver: { cap: 90, mul: 0.35, ambient: 0, minor: 40, shake: 0.5 },
};
/** The level's count multiplier (effects.ts scales its trail rates by it). */
export const fxMul = (): number => level.mul;
/** The level's share of decoration (0 on the battery saver: buildingView's flags stand still). */
export const fxAmbient = (): number => level.ambient;
/** The level's share of screen shake. */
export const fxShake = (): number => level.shake;
let level = LEVEL.high!;
export function setFxLevel(name: string): void {
  level = LEVEL[name] ?? LEVEL.high!;
}

export interface FxOpts {
  /** Whose: 'team', 'teamLight' and 'teamSpark' colours in a preset become this side's. */
  team?: number;
  /** Size and spread multiplier (a colossus lands harder than a slinger). */
  scale?: number;
  /** Seconds before it starts. */
  delay?: number;
  /** Count multiplier on top of the quality level's. */
  count?: number;
  /** Overrides the preset's colours (a ground tint that depends on the map). */
  colors?: readonly string[];
  /** Overrides the preset's heading (radians): a muzzle flash points along its shot. */
  dir?: number;
}

/** Every live layer, and the one emits go to (the last made or updated). */
const alive: FxLayer[] = [];
let current: FxLayer | null = null;
/** Start an effect at a view position. See the file head. */
export function emitFx(name: FxName, x: number, y: number, o?: FxOpts): void {
  current?.emit(name, x, y, o);
}

const hexCache = new Map<string, number>();
function hex(c: string): number {
  let v = hexCache.get(c);
  if (v === undefined) {
    v = parseInt(c.slice(1), 16);
    hexCache.set(c, v);
  }
  return v;
}

const rnd = (r: readonly [number, number]): number => r[0] + Math.random() * (r[1] - r[0]);

/** One live particle's motion, beside the Pixi Particle that draws it. */
interface Live {
  p: Particle;
  pre: Preset;
  layer: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Age (s); negative while it waits out its delay. */
  t: number;
  life: number;
  size: number;
  spin: number;
  /** Flutter / twinkle phase. */
  ph: number;
  /** The texture's height in pixels (size is in view units). */
  th: number;
  /** The ambient kind that emitted it ('' for an event's effect). */
  amb: string;
}

export class FxLayer {
  /** Under the sprites (in the effects' `under`). */
  readonly ground: ParticleContainer;
  /** Over the sprites (in the effects' `root`): air, then glow. */
  readonly air: ParticleContainer;
  readonly glow: ParticleContainer;
  private layers: ParticleContainer[];
  private live: Live[] = [];
  private pool: Particle[] = [];
  private dirty = [false, false, false];
  /** Per tile, seconds to its decoration's next breath. */
  private amb: Float32Array = new Float32Array(0);
  /** Live ambient particles per ambient kind, against the kind's cap on the board. */
  private ambLive = new Map<string, number>();
  private emitting = '';
  /** The last frame drawn (the dev hook reads the camera off it). */
  last: Frame | null = null;
  /** The map's theme, for 'dust'. */
  private theme = 'meadow';

  constructor() {
    const mk = (): ParticleContainer =>
      new ParticleContainer({ dynamicProperties: { position: true, rotation: true, vertex: true, color: true, uvs: true } });
    this.ground = mk();
    this.air = mk();
    this.glow = mk();
    this.glow.blendMode = 'add';
    this.layers = [this.ground, this.air, this.glow];
    alive.push(this);
    current = this;
    ensureFx();
    // no window under the tests (node): no console to hook into
    if (import.meta.env.DEV && typeof window !== 'undefined') devHook();
  }

  /** Live particles (the ?fx=lab readout). */
  get count(): number {
    return this.live.length;
  }

  emit(name: FxName, x: number, y: number, o: FxOpts = {}): void {
    if (!frames) return;
    const list: readonly Preset[] = FX[name];
    if (!list) return;
    // off screen it is not seen, and a fight off to one side must not fill the layer
    if (this.last && !inView(this.last.vis, x, y)) return;
    const cap = MINOR.has(name) ? level.minor : level.cap;
    const k = o.scale ?? 1;
    for (const pre of list) {
      if (pre.chance !== undefined && Math.random() > pre.chance) continue;
      const n0 = typeof pre.n === 'number' ? pre.n : rnd(pre.n);
      // a preset's single piece (a hex glow, a ring) is never thinned out: it IS the effect
      const n = n0 <= 1 ? 1 : Math.max(1, Math.round(n0 * level.mul * (o.count ?? 1)));
      for (let i = 0; i < n; i++) {
        if (this.live.length >= cap) return;
        this.spawn(pre, x, y, k, o);
      }
    }
  }

  private spawn(pre: Preset, x0: number, y0: number, k: number, o: FxOpts): void {
    const tex = frames![pre.tex[(Math.random() * pre.tex.length) | 0]!] ?? Texture.EMPTY;
    const layer = pre.layer === 'ground' ? 0 : pre.layer === 'air' ? 1 : 2;
    const cols = o.colors ?? pre.colors;
    let col = cols[(Math.random() * cols.length) | 0]!;
    const team = o.team ?? TEAM_BLUE;
    if (col === 'team') col = team === TEAM_BLUE ? COL.blue : COL.red;
    else if (col === 'teamLight') col = teamLight(team);
    else if (col === 'teamSpark') col = teamSpark(team);
    else if (col === 'dust') col = DUST[this.theme] ?? DUST.meadow!;
    const p = this.pool.pop() ?? new Particle({ texture: tex, anchorX: 0.5, anchorY: 0.5 });
    p.texture = tex;
    p.tint = hex(col);
    p.alpha = 0;
    p.rotation = pre.angle ? rnd(pre.angle) : 0;
    p.scaleX = p.scaleY = 0;
    let x = x0 + (pre.offset?.[0] ?? 0) * k, y = y0 + (pre.offset?.[1] ?? 0) * k;
    if (pre.spots) {
      const s = pre.spots[Math.floor(Math.random() * pre.spots.length)]!;
      x += s[0] * k;
      y += s[1] * k;
    }
    // where on the spawn ellipse (it lies on the ground, so it is squashed with the board)
    const a0 = Math.random() * Math.PI * 2;
    if (pre.radius) {
      const [r0, r1] = pre.radius;
      const rr = (pre.edge ? r1 : r0 + Math.sqrt(Math.random()) * (r1 - r0)) * k;
      x += Math.cos(a0) * rr;
      y += Math.sin(a0) * rr * SQUASH;
    }
    // velocity: outward from the centre for a ring spawn, else along dir +- spread/2
    const sp = rnd(pre.speed) * Math.sqrt(k);
    const ang = pre.outward ? a0 : (o.dir ?? pre.dir ?? 0) + (Math.random() - 0.5) * (pre.spread ?? Math.PI * 2);
    const vx = Math.cos(ang) * sp;
    let vy = Math.sin(ang) * sp;
    if (pre.outward || pre.flat) vy *= SQUASH;
    if (pre.up) vy -= rnd(pre.up) * Math.sqrt(k);
    const delay = (o.delay ?? 0) + (pre.delay ? rnd(pre.delay) : 0);
    this.live.push({
      p, pre, layer, x, y, vx, vy, t: -delay, life: rnd(pre.life), size: rnd(pre.size) * k,
      spin: pre.spin ? rnd(pre.spin) * (Math.random() < 0.5 ? -1 : 1) : 0,
      ph: Math.random() * Math.PI * 2, th: tex.frame.height || 1, amb: this.emitting,
    });
    this.layers[layer]!.addParticle(p);
    this.dirty[layer] = true;
  }

  /** Advance and lay out every particle, and let the decorations breathe. */
  update(f: Frame): void {
    current = this;
    this.last = f;
    const dt = Math.min(f.dt, 0.1);
    this.theme = f.eng.themeKey;
    if (level.ambient > 0) this.ambient(f, dt);
    let n = 0;
    const arr = this.live;
    for (let i = 0; i < arr.length; i++) {
      const e = arr[i]!;
      e.t += dt;
      if (e.t >= e.life) {
        this.layers[e.layer]!.removeParticle(e.p);
        this.dirty[e.layer] = true;
        this.pool.push(e.p);
        if (e.amb) this.ambLive.set(e.amb, (this.ambLive.get(e.amb) ?? 1) - 1);
        continue;
      }
      arr[n++] = e;
      if (e.t < 0) continue;
      const pre = e.pre;
      if (pre.drag) {
        const d = Math.exp(-pre.drag * dt);
        e.vx *= d;
        e.vy *= d;
      }
      if (pre.gravity) e.vy += pre.gravity * dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      const u = e.t / e.life;
      const p = e.p;
      p.x = pre.flutter ? e.x + Math.sin(e.ph + e.t * 3.2) * pre.flutter : e.x;
      p.y = e.y;
      const s = (e.size * (1 + ((pre.grow ?? 1) - 1) * u)) / e.th;
      p.scaleX = s;
      p.scaleY = pre.flat ? s * SQUASH : s;
      if (pre.align) p.rotation = Math.atan2(e.vy, e.vx);
      else if (e.spin) p.rotation += e.spin * dt;
      // a quick fade in, a fade out over the last `fade` of its life
      const fi = pre.fadeIn ?? 0.08, fo = pre.fade ?? 0.5;
      let a = (pre.alpha ?? 1) * Math.min(1, u / fi, (1 - u) / fo);
      if (pre.twinkle) a *= 0.55 + 0.45 * Math.sin(e.ph + e.t * pre.twinkle);
      p.alpha = inView(f.vis, e.x, e.y) ? Math.max(0, a) : 0;
    }
    arr.length = n;
    for (let i = 0; i < 3; i++) {
      if (this.dirty[i]) this.layers[i]!.update();
      this.dirty[i] = false;
    }
  }

  /** The decorations that breathe: a camp's fire, a chest's glint, ice, leaves, sand. */
  private ambient(f: Frame, dt: number): void {
    const tiles = f.eng.tiles;
    if (this.amb.length !== tiles.length) this.amb = Float32Array.from(tiles, () => Math.random() * 3);
    const theme = f.eng.themeKey;
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i]!;
      const kind = ambientKind(t.obst, t.bld ? 0 : t.event, theme);
      if (!kind) continue;
      const src = AMBIENT[kind]!;
      const left = (this.amb[i] = this.amb[i]! - dt * level.ambient);
      if (left > 0) continue;
      this.amb[i] = rnd(src.every);
      const v = f.cam.tv[i];
      if (!v || !inView(f.vis, v.x, v.y)) continue;
      const liveN = this.ambLive.get(kind) ?? 0;
      if (liveN >= src.max) continue;
      const before = this.live.length;
      this.emitting = kind;
      this.emit(src.fx, v.x, v.y);
      this.emitting = '';
      this.ambLive.set(kind, liveN + this.live.length - before);
    }
  }

  reset(): void {
    ensureFx();
    for (const e of this.live) {
      this.layers[e.layer]!.removeParticle(e.p);
      this.pool.push(e.p);
    }
    this.live = [];
    this.ambLive.clear();
    this.amb = new Float32Array(0);
    for (const l of this.layers) l.update();
  }

  destroy(): void {
    this.reset();
    const i = alive.indexOf(this);
    if (i >= 0) alive.splice(i, 1);
    if (current === this) current = alive[alive.length - 1] ?? null;
    for (const l of this.layers) l.destroy();
  }
}

/** What breathes on a tile, if anything: a waiting map event first, then the obstacle. */
export function ambientKind(obst: string, event: number, theme: string): string {
  if (event) {
    const key = EVENT_LIST[event]?.key;
    if (key === 'camp' || key === 'warband') return key;
    if (key === 'chest' || key === 'hoard') return 'chest';
  }
  if (obst === 'ice') return 'ice';
  if (obst === 'tree') return 'leaf';
  if (obst === 'pine') return theme === 'snow' ? 'snow' : 'leaf';
  if (obst === 'cactus') return 'sand';
  return '';
}

/** window.hfFx (dev builds only, see the file head). It follows `current`, so a renderer rebuilt
 *  after a hot reload is the one it fires into. */
function devHook(): void {
  const w = window as unknown as Record<string, unknown>;
  const fn = (name?: FxName, tile?: number, o?: FxOpts): string[] | void => {
    if (!name) return Object.keys(FX);
    const f = current?.last;
    const v = f ? f.cam.tv[tile ?? 0] : null;
    if (v) emitFx(name, v.x, v.y, o);
  };
  Object.defineProperty(fn, 'count', { get: () => current?.count ?? 0 });
  w.hfFx = fn;
}
