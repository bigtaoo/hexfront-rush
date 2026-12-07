// A pool of Graphics showing shared contexts, for what is drawn afresh every frame (D189). Clearing
// one Graphics and drawing every shot, spark or bird into it again each frame made Pixi rebuild its
// whole geometry each frame -- tessellating every line and disc anew, the largest garbage the
// match made. Here each shape is drawn once into a context kept for it (Pen.shared) and shown by
// a Graphics moved, turned, scaled and faded by its transform.
//
// Each Graphics keeps its one context for good, and one a frame does not use is faded out (alpha
// 0), never hidden: giving a Graphics another context, hiding it or showing it again makes Pixi
// rebuild the draw list of the whole board, while a move or a fade only updates that Graphics.
// So the pool keeps, per context, as many Graphics as that context has ever shown at once.
//
// A frame: begin(), take() one Graphics for each shape to show, end().

import { Container, Graphics, type GraphicsContext } from 'pixi.js';

/** The Graphics of one context: how many this frame took, and how many the last frame showed. */
interface Slot {
  readonly gs: Graphics[];
  n: number;
  was: number;
}

export class ShapePool {
  readonly root = new Container();
  private readonly slots = new Map<GraphicsContext, Slot>();
  private readonly order: Slot[] = [];
  private n = 0;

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
      s = { gs: [], n: 0, was: 0 };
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
