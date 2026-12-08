// Draw order by depth, cut into bands of depth that are each their own render group (D191). With
// every piece on the field in one depth-sorted container, one troop walking past another changed
// two zIndex values, and any zIndex change, any piece shown or hidden, any piece added or taken
// away made Pixi throw away and rebuild the draw list of the whole board -- all 1300-odd of its
// objects, about 2.5 ms, on three frames of every four of a big match. Here the pieces sit in
// bands of depth stacked in order, and each band ranks its own pieces (DepthOrder): a passing,
// a hit flash or a new troop rebuilds the draw list of its band only, a few dozen objects. A piece
// whose depth leaves its band moves to the next one, which rebuilds those two.
//
// Bands are kept once made (an empty one costs nothing to draw); making one rebuilds the board's
// list once. The order drawn is the same as one sort of everything by depth: a band holds only
// depths below those of the bands after it.
//
// A frame: put() each piece shown with its depth, then apply().

import { Container } from 'pixi.js';
import { DepthOrder } from './depthOrder';

interface Band {
  readonly root: Container;
  readonly order: DepthOrder;
}

export class DepthBands {
  private readonly bands = new Map<number, Band>();
  private readonly byRoot = new Map<Container, Band>();
  private h = 1;

  /** `root` holds the bands, and nothing else. */
  constructor(private readonly root: Container) {
    root.sortableChildren = true;
  }

  /** The depth one band holds, view units. Set before the first put() of a new board. */
  size(h: number): void {
    this.h = h > 0 ? h : 1;
  }

  /** This piece's depth (its foot's y): into its band, if not there yet, and ranked in it. */
  put(c: Container, depth: number): void {
    const key = Math.floor(depth / this.h);
    let b = this.bands.get(key);
    if (!b) {
      const root = new Container({ isRenderGroup: true, sortableChildren: true });
      root.zIndex = key;
      b = { root, order: new DepthOrder(root) };
      this.bands.set(key, b);
      this.byRoot.set(root, b);
      this.root.addChild(root);
    }
    if (c.parent !== b.root) {
      // the band it leaves forgets it, so it holds no depth (nor reference) for a piece gone
      if (c.parent) this.byRoot.get(c.parent)?.order.forget(c);
      b.root.addChild(c);
    }
    b.order.set(c, depth);
  }

  /** Takes a piece out of its band and forgets its depth: call it before destroying a piece, or the
   *  band holds the dead one until its next prune (D193). */
  drop(c: Container): void {
    const b = c.parent && this.byRoot.get(c.parent);
    if (!b) return;
    b.order.forget(c);
    b.root.removeChild(c);
  }

  /** Ranks each band's pieces by depth. */
  apply(): void {
    this.bands.forEach((b) => b.order.apply());
  }

  /** How many bands there are (for tests). */
  get count(): number {
    return this.bands.size;
  }

  /** Destroys every band and every piece in them: take out first what is to be kept. */
  clear(): void {
    this.bands.forEach((b) => b.root.destroy({ children: true }));
    this.bands.clear();
    this.byRoot.clear();
  }
}
