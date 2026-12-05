// The board's idle life (D148): what moves on a board where nothing is happening. The player found
// most still moments dead -- the fight's effects (fx.ts) play only when something happens, and the
// decorations that breathe (fx.ts ambient: a camp's fire, a chest's glint, leaves off a tree) sit on
// a handful of tiles. Three things here cover the whole board instead, all of them slow and faint,
// none of them in the way of anything the player reads (D142: every effect thin, short and small):
// - cloud shadows: a few soft dark blots drifting with the wind across everything on the ground;
// - birds: now and then a small flock crosses the board high up, its shadows far below it;
// - motes: what hangs in the air of the map's land -- pollen over a meadow, dust over sand, flakes
//   over snow -- a few at a time, each fading in and out where the camera is looking.
// Moved by the frame's dt, which is 0 while paused, so a paused board holds still (fxPause.test.ts);
// thinned on the low tier and gone on the battery saver (fx.ts fxAmbient). View only: Math.random
// is free to use, none of it reaches the sim.
// Drawn so that the air costs nothing on a frame with no birds: each mote is a small Graphics on its
// land's one shared dot, moved and faded by its transform; only a flock in flight is drawn afresh
// (its wings beat), and the birds' Graphics is cleared once when the last of them is gone. One
// Graphics redrawn with every mote and bird in it was the largest picture made again every frame.

import { Container, FillGradient, Graphics, GraphicsContext } from 'pixi.js';
import type { ThemeKey } from '../sim/map';
import type { Frame } from './frame';
import { fxAmbient, FX_DT_MAX } from './fx';
import { liveGraphics } from './pen';
import type { Pt } from './viewConst';

/** The wind, view units a second: the clouds and the dust go with it. */
export const WIND: Pt = { x: 0.3, y: 0.06 };
/** Cloud shadows on the board at once. */
export const CLOUD_N = 3;
/** Seconds between two flocks, at full ambience. */
const BIRD_EVERY: [number, number] = [14, 28];
/** Motes in the air at full ambience. */
export const MOTE_N = 16;
/** How far below a bird its shadow falls, view units (it flies that high). */
const BIRD_HIGH = 2.2;
/** How far past the board a flock comes in and goes out at most, when the view is wider than the
 *  board (a landscape screen): it crosses the whole visible sky, not just the board, so it never
 *  pops in or out in plain sight -- but a far zoom-out does not send it on a long empty flight. */
const BIRD_REACH = 12;
/** Room a bird needs to be wholly out of sight: its wing span and its shadow, which falls downwind. */
const BIRD_CLEAR = 1;

interface Cloud {
  g: Graphics;
  x: number;
  y: number;
  /** Its radius, view units. */
  r: number;
}
interface Bird {
  dx: number;
  dy: number;
  ph: number;
}
interface Flock {
  x: number;
  y: number;
  vx: number;
  vy: number;
  birds: Bird[];
}
interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  life: number;
  ph: number;
}

/** What the air holds over each land: its colour, size (view units), and how it moves. */
const MOTE: Record<ThemeKey, { col: string; r: number; vx: number; vy: number; wob: number }> = {
  meadow: { col: '#fff4b8', r: 0.055, vx: 0.04, vy: -0.07, wob: 0.18 },
  desert: { col: '#f1dcaa', r: 0.05, vx: WIND.x * 1.6, vy: 0.01, wob: 0.06 },
  snow: { col: '#ffffff', r: 0.065, vx: WIND.x * 0.5, vy: 0.28, wob: 0.22 },
};

const rnd = (a: number, b: number): number => a + Math.random() * (b - a);

/** One land's mote, drawn once at the origin and shared by every mote over that land. */
function moteShape(m: { col: string; r: number }): GraphicsContext {
  return new GraphicsContext().circle(0, 0, m.r).fill(m.col);
}

/** One cloud's shadow: a few soft blots on a unit radius. */
function cloudShape(): GraphicsContext {
  const soft = new FillGradient({
    type: 'radial',
    center: { x: 0.5, y: 0.5 },
    innerRadius: 0,
    outerCenter: { x: 0.5, y: 0.5 },
    outerRadius: 0.5,
    colorStops: [
      { offset: 0, color: 'rgba(10,16,26,0.24)' },
      { offset: 0.6, color: 'rgba(10,16,26,0.13)' },
      { offset: 1, color: 'rgba(10,16,26,0)' },
    ],
    textureSpace: 'local',
  });
  const c = new GraphicsContext();
  // three overlapping blots read as one cloud, not as a disc
  for (const [x, y, rx, ry] of [[0, 0, 1, 0.62], [-0.55, 0.12, 0.62, 0.42], [0.6, 0.08, 0.66, 0.44]] as const) {
    c.ellipse(x, y, rx, ry).fill(soft);
  }
  return c;
}

export class AmbientLayer {
  /** Under the price tags and the effects, over the troops: the clouds' shadows. */
  readonly low = new Container();
  /** Over everything on the board: the birds (and their shadows) and the motes. */
  readonly high = new Container();
  private clouds: Cloud[] = [];
  private flocks: Flock[] = [];
  private motes: Mote[] = [];
  private nextFlock = rnd(4, 10);
  /** The flocks in flight, drawn afresh each frame they are up. */
  private air = liveGraphics();
  /** Whether `air` holds a flock from the last frame (so it is cleared once when they are gone). */
  private airUsed = false;
  /** The motes' Graphics, one per mote drawn, kept and reused (the ones over the count hidden). */
  private readonly moteBox = new Container();
  private readonly moteGs: Graphics[] = [];
  /** The board's extent in view units, from the tile positions it was last laid out for. */
  private box = { x0: 0, x1: 0, y0: 0, y1: 0 };
  private tv: Pt[] | null = null;
  /** The cloud's shadow, drawn once and shared by every cloud. */
  private static cloud: GraphicsContext | null = null;
  /** Each land's mote, drawn once and shared. */
  private static readonly moteCtx = new Map<ThemeKey, GraphicsContext>();

  constructor() {
    this.high.addChild(this.air.g, this.moteBox);
    for (let i = 0; i < CLOUD_N; i++) {
      const g = new Graphics((AmbientLayer.cloud ??= cloudShape()));
      this.low.addChild(g);
      this.clouds.push({ g, x: 0, y: 0, r: 1 });
    }
  }

  /** The board changed (a new match, or the other side's view): the clouds spread over it afresh. */
  private lay(tv: Pt[]): void {
    this.tv = tv;
    const b = (this.box = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity });
    for (const v of tv) {
      b.x0 = Math.min(b.x0, v.x);
      b.x1 = Math.max(b.x1, v.x);
      b.y0 = Math.min(b.y0, v.y);
      b.y1 = Math.max(b.y1, v.y);
    }
    if (!tv.length) b.x0 = b.x1 = b.y0 = b.y1 = 0;
    this.clouds.forEach((c, i) => this.spawnCloud(c, b.x0 + ((i + Math.random()) / CLOUD_N) * (b.x1 - b.x0)));
    this.flocks = [];
    this.motes = [];
  }
  private spawnCloud(c: Cloud, x: number): void {
    const b = this.box;
    c.r = rnd(2.6, 4.2);
    c.x = x;
    c.y = rnd(b.y0, b.y1);
  }

  update(f: Frame): void {
    const amb = fxAmbient();
    this.low.visible = this.high.visible = amb > 0;
    if (f.cam.tv !== this.tv) this.lay(f.cam.tv);
    if (amb <= 0) return;
    const dt = Math.min(f.dt, FX_DT_MAX), b = this.box;
    // ---- the clouds: across with the wind, back in at the windward edge once wholly off the board
    for (const c of this.clouds) {
      c.x += WIND.x * dt;
      c.y += WIND.y * dt;
      if (c.x - c.r * 1.3 > b.x1 + 1) this.spawnCloud(c, b.x0 - 1 - c.r * 1.3);
      if (c.y - c.r > b.y1 + 1) c.y = b.y0 - c.r;
      c.g.position.set(c.x, c.y);
      c.g.scale.set(c.r);
    }
    const fly = this.flocks.length > 0 || (this.nextFlock - dt * amb <= 0 && dt > 0);
    const p = this.air.p;
    if (fly || this.airUsed) p.clear();
    this.airUsed = fly;
    // ---- the birds: in and out beyond whichever is wider, the board or the view
    const lo = Math.max(Math.min(b.x0, f.vis.x0), b.x0 - BIRD_REACH);
    const hi = Math.min(Math.max(b.x1, f.vis.x1), b.x1 + BIRD_REACH);
    this.nextFlock -= dt * amb;
    if (this.nextFlock <= 0 && dt > 0) {
      this.nextFlock = rnd(BIRD_EVERY[0], BIRD_EVERY[1]);
      this.flocks.push(this.flock(lo, hi));
    }
    for (let i = this.flocks.length - 1; i >= 0; i--) {
      const fl = this.flocks[i]!;
      fl.x += fl.vx * dt;
      fl.y += fl.vy * dt;
      // gone once the hindmost bird is past the far edge, not the leader: the ones behind trail it
      // by up to a tile and a half and would vanish in mid-air
      let back = 0;
      for (const bd of fl.birds) back = fl.vx > 0 ? Math.min(back, bd.dx) : Math.max(back, bd.dx);
      back += fl.x;
      if ((fl.vx > 0 && back > hi + BIRD_CLEAR) || (fl.vx < 0 && back < lo - BIRD_CLEAR)) {
        this.flocks.splice(i, 1);
        continue;
      }
      for (const bd of fl.birds) {
        bd.ph += dt * 11;
        const x = fl.x + bd.dx, y = fl.y + bd.dy;
        // its shadow on the ground, far below and a little downwind
        p.ellipse(x + 0.4, y + BIRD_HIGH, 0.13, 0.05, 'rgba(10,8,6,0.16)');
        // two wings beating: the tips rise and fall about the body
        const w = Math.sin(bd.ph), s = 0.19;
        p.line([x - s, y - 0.09 * w - 0.02, x - s * 0.4, y - 0.03 * w, x, y + 0.03, x + s * 0.4, y - 0.03 * w, x + s, y - 0.09 * w - 0.02], 'rgba(34,26,22,0.85)', 0.045, 'round');
      }
    }
    // ---- the motes, where the camera looks
    const theme = MOTE[f.eng.themeKey] ? f.eng.themeKey : 'meadow';
    const m = MOTE[theme];
    let ctx = AmbientLayer.moteCtx.get(theme);
    if (!ctx) AmbientLayer.moteCtx.set(theme, (ctx = moteShape(m)));
    let k = 0;
    const want = Math.round(MOTE_N * amb);
    const v = f.vis;
    for (let i = this.motes.length - 1; i >= 0; i--) {
      const o = this.motes[i]!;
      o.t += dt;
      // one the camera has left behind (the opening's pan, a zoom) goes, and comes back where it looks;
      // not while paused, where nothing comes back until play resumes and a pan would empty the air
      const off = dt > 0 && (o.x < v.x0 || o.x > v.x1 || o.y < v.y0 || o.y > v.y1);
      if (o.t >= o.life || off || this.motes.length > want) {
        this.motes.splice(i, 1);
        continue;
      }
      if (o.t < 0) continue;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      const a = Math.sin((Math.PI * o.t) / o.life) * (0.55 + 0.45 * Math.sin(o.ph + o.t * 2.3));
      let g = this.moteGs[k];
      if (!g) {
        g = new Graphics(ctx);
        this.moteGs.push(g);
        this.moteBox.addChild(g);
      }
      k++;
      g.context = ctx;
      g.visible = true;
      g.alpha = Math.max(0, a) * 0.9;
      g.position.set(o.x + Math.sin(o.ph + o.t * 1.3) * m.wob, o.y);
    }
    for (let i = k; i < this.moteGs.length; i++) this.moteGs[i]!.visible = false;
    // the ones gone come back where the camera looks now (after the culling, so none is born only
    // to be thrown out for a view it was not born in); each waits a moment before it fades in
    if (dt > 0) while (this.motes.length < want) this.motes.push({ x: rnd(v.x0, v.x1), y: rnd(v.y0, v.y1), vx: m.vx * rnd(0.6, 1.4), vy: m.vy * rnd(0.6, 1.4), t: -rnd(0, 4), life: rnd(5, 9), ph: rnd(0, 7) });
  }

  /** A flock of two to four, coming in from beyond `lo` or `hi` at a slant, high over the board. */
  private flock(lo: number, hi: number): Flock {
    const b = this.box, dir = Math.random() < 0.5 ? 1 : -1;
    const n = 2 + Math.floor(Math.random() * 3);
    const birds: Bird[] = [];
    for (let k = 0; k < n; k++) birds.push({ dx: -dir * k * rnd(0.35, 0.55), dy: (k % 2 ? 1 : -1) * k * rnd(0.18, 0.3), ph: rnd(0, 7) });
    return { x: dir > 0 ? lo - 2.5 : hi + 2.5, y: rnd(b.y0, b.y1 - BIRD_HIGH), vx: dir * rnd(1.1, 1.6), vy: rnd(-0.15, 0.15), birds };
  }

  /** How much is moving now (for tests): clouds, birds in flight, motes in the air. */
  get count(): { clouds: number; birds: number; motes: number } {
    return { clouds: this.clouds.length, birds: this.flocks.reduce((n, f) => n + f.birds.length, 0), motes: this.motes.length };
  }
  /** Where the birds are (for tests). */
  birdsAt(): Pt[] {
    return this.flocks.flatMap((fl) => fl.birds.map((bd) => ({ x: fl.x + bd.dx, y: fl.y + bd.dy })));
  }
  /** Where the clouds are (for tests). */
  cloudsAt(): Pt[] {
    return this.clouds.map((c) => ({ x: c.x, y: c.y }));
  }

  destroy(): void {
    this.low.destroy({ children: true });
    this.high.destroy({ children: true });
  }
}
