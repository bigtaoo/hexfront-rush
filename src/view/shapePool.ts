// A pool of Graphics showing shared contexts, for what is drawn afresh every frame (D189). Clearing
// one Graphics and drawing every shot, spark or bird into it again each frame made Pixi rebuild its
// whole geometry each frame -- tessellating every line and disc anew, the largest garbage the
// match made. Here each shape is drawn once into a context kept for it (Pen.shared) and shown by
// a Graphics moved, turned, scaled and faded by its transform.
//
// Each Graphics keeps its one context for good, and one a frame does not use is faded out (alpha
// 0), never hidden: giving a Graphics another context, hiding it or showing it again makes Pixi
// rebuild the draw list of the render group it is in, while a move or a fade only updates it.
// So the pool keeps, per context, as many Graphics as that context has shown at once lately: the
// ones over that are let go every TRIM_FRAMES frames (D190), since a faded Graphics is still
// batched and drawn every frame, and the peak of one big fight would otherwise be kept for good.
// Letting them go rebuilds the draw list once, every ten seconds at most.
//
// A layer's pool is a render group of its own (D192), so what it adds or lets go rebuilds only its
// own draw list: a shape on a new context (a shot of a kind not seen for ten seconds) used to
// rebuild that of the whole board. Not every pool, though (D193): Pixi breaks the batch around each
// render group inside another, so one per building -- the badge ring's -- cost the board some
// thirty draw calls a frame to spare a band's rebuild a few times per training cycle.
//
// A frame: begin(), take() one Graphics for each shape to show, end().

import { Container, Graphics, type GraphicsContext } from 'pixi.js';

/** The Graphics of one context: how many this frame took, and how many the last frame showed. */
interface Slot {
  readonly gs: Graphics[];
  n: number;
  was: number;
  /** The most it showed in one frame since the last trim. */
  peak: number;
}

/** Frames between trims (ten seconds at 60 Hz). */
export const TRIM_FRAMES = 600;

/** How a pool is set up. */
export interface ShapePoolOpts {
  /** Whether it is a render group of its own (default yes): for a layer's pool, not for one of many
   *  small ones on the board. */
  group?: boolean;
  /** end() calls between trims (default TRIM_FRAMES). A pool ended only when what it shows changes
   *  (the badge ring) trims on each: it would otherwise keep every piece it ever showed. */
  trimEvery?: number;
}

export class ShapePool {
  readonly root: Container;
  private readonly trimEvery: number;
  private readonly slots = new Map<GraphicsContext, Slot>();
  private readonly order: Slot[] = [];
  private n = 0;
  /** Frames ended since the last trim. */
  private ended = 0;

  constructor({ group = true, trimEvery = TRIM_FRAMES }: ShapePoolOpts = {}) {
    this.root = new Container({ isRenderGroup: group });
    this.trimEvery = Math.max(1, trimEvery);
  }

  /** Starts a frame: every Graphics is free again. */
  begin(): void {
    this.n = 0;
    const order = this.order;
    for (let i = 0; i < order.length; i++) order[i]!.n = 0;
  }

  /** A Graphics showing `ctx` at (x, y), turned by `rot`, scaled by (sx, sy) and faded to `alpha`. */
  take(ctx: GraphicsContext, x: number, y: number, rot = 0, sx = 1, sy = sx, alpha = 1): Graphics {
    let s = this.slots.get(ctx);
    if (!s) {
      s = { gs: [], n: 0, was: 0, peak: 0 };
      this.slots.set(ctx, s);
      this.order.push(s);
    }
    let g = s.gs[s.n];
    if (!g) {
      g = new Graphics(ctx);
      s.gs.push(g);
      this.root.addChild(g);
    }
    s.n++;
    this.n++;
    g.position.set(x, y);
    g.rotation = rot;
    g.scale.set(sx, sy);
    g.alpha = alpha;
    return g;
  }

  /** Ends a frame: the Graphics it did not take are faded out. */
  end(): void {
    const order = this.order;
    for (let k = 0; k < order.length; k++) {
      const s = order[k]!;
      for (let i = s.n; i < s.was; i++) s.gs[i]!.alpha = 0;
      s.was = s.n;
      if (s.n > s.peak) s.peak = s.n;
    }
    if (++this.ended >= this.trimEvery) this.trim();
  }

  /** Lets go of the Graphics over what each context showed at most since the last trim (all of
   *  them faded: the ones shown this frame are under that). */
  private trim(): void {
    this.ended = 0;
    const order = this.order;
    for (let k = 0; k < order.length; k++) {
      const s = order[k]!;
      // a Graphics made on a context it was given leaves that context alone when destroyed
      while (s.gs.length > s.peak) s.gs.pop()!.destroy();
      s.peak = 0;
    }
  }

  /** How many it shows now (for tests). */
  get shown(): number {
    return this.n;
  }

  /** How many Graphics it keeps, shown or not (for tests). */
  get kept(): number {
    return this.root.children.length;
  }

  /** Hides them all. */
  clear(): void {
    this.begin();
    this.end();
  }

  /** The Graphics go with the container; the contexts are shared and stay (a Graphics destroyed
   *  with options destroys only a context it made itself). */
  destroy(): void {
    this.root.destroy({ children: true });
    this.slots.clear();
    this.order.length = 0;
  }
}
