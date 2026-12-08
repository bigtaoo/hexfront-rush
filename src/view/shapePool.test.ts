// ShapePool and DepthOrder (D189): what is drawn afresh every frame is shown by Graphics that each
// keep one shared context and are moved and faded, never hidden or handed another context, and the
// board's draw order changes zIndex only where a piece's rank changed -- the setters that make
// Pixi rebuild the whole board's draw list.

import { Container, GraphicsContext } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { mixNum } from './color';
import { DepthOrder } from './depthOrder';
import { ftag } from './gait';
import { Pen } from './pen';
import { ShapePool, TRIM_FRAMES } from './shapePool';

const dot = new GraphicsContext().circle(0, 0, 1).fill(0xffffff);
const box = new GraphicsContext().rect(0, 0, 1, 1).fill(0xffffff);

describe('the shape pool', () => {
  it('places, turns, scales and fades what it takes', () => {
    const p = new ShapePool();
    p.begin();
    const g = p.take(dot, 3, 4, 0.5, 2, 3, 0.25);
    p.end();
    expect([g.x, g.y, g.rotation, g.scale.x, g.scale.y, g.alpha]).toEqual([3, 4, 0.5, 2, 3, 0.25]);
    expect(g.context).toBe(dot);
    expect(p.shown).toBe(1);
  });

  it('fades the ones a frame did not take, and never hides them or swaps their context', () => {
    const p = new ShapePool();
    p.begin();
    const a = p.take(dot, 0, 0), b = p.take(dot, 1, 0), c = p.take(box, 2, 0);
    p.end();
    p.begin();
    const a2 = p.take(dot, 5, 5);
    p.end();
    expect(a2).toBe(a);
    expect(b.alpha).toBe(0);
    expect(c.alpha).toBe(0);
    for (const g of [a, b, c]) expect(g.visible).toBe(true);
    expect(b.context).toBe(dot);
    expect(c.context).toBe(box);
    expect(p.shown).toBe(1);
  });

  it('keeps per context as many as it ever showed at once, no more', () => {
    const p = new ShapePool();
    for (let f = 0; f < 30; f++) {
      p.begin();
      for (let i = 0; i < (f % 5) + 1; i++) p.take(dot, i, 0);
      p.take(box, 0, 0);
      p.end();
    }
    expect(p.kept).toBe(5 + 1);
  });

  it('lets go of what a peak left behind once it has gone unused for a trim (D190)', () => {
    const p = new ShapePool();
    const ctx = Pen.shared('shapePool.trim', (pen) => pen.circle(0, 0, 1, '#ffffff'));
    p.begin();
    const peak = Array.from({ length: 50 }, (_, i) => p.take(ctx, i, 0));
    p.end();
    // two trims: the first still remembers the peak, the second sees only the quiet frames
    for (let f = 1; f < 2 * TRIM_FRAMES; f++) {
      p.begin();
      p.take(ctx, 0, 0);
      p.take(ctx, 1, 0);
      p.end();
    }
    expect(p.kept).toBe(2);
    expect(peak[0]!.destroyed).toBe(false);
    expect(peak[2]!.destroyed).toBe(true);
    expect(ctx.destroyed).toBe(false);
    // and it grows again when needed
    p.begin();
    for (let i = 0; i < 5; i++) p.take(ctx, i, 0);
    p.end();
    expect(p.kept).toBe(5);
  });

  it('a pool ended only when it changes can trim on each end, and need not be a render group (D193)', () => {
    const p = new ShapePool({ group: false, trimEvery: 1 });
    expect(p.root.isRenderGroup).toBe(false);
    expect(new ShapePool().root.isRenderGroup).toBe(true);
    const a = Pen.shared('shapePool.ringA', (pen) => pen.circle(0, 0, 1, '#ffffff'));
    const b = Pen.shared('shapePool.ringB', (pen) => pen.circle(0, 0, 2, '#ffffff'));
    p.begin();
    const ga = [p.take(a, 0, 0), p.take(a, 0, 0, 1)];
    p.end();
    expect(p.kept).toBe(2);
    // the ring moves on to the next length: the last one's pieces go at once, none stay faded
    p.begin();
    p.take(b, 0, 0);
    p.take(b, 0, 0, 1);
    p.end();
    expect(p.kept).toBe(2);
    expect(ga[0]!.destroyed).toBe(true);
    expect(a.destroyed).toBe(false);
    // an empty ring keeps nothing
    p.begin();
    p.end();
    expect(p.kept).toBe(0);
  });

  it('clear() fades them all and keeps them for later', () => {
    const p = new ShapePool();
    p.begin();
    const g = p.take(dot, 0, 0);
    p.end();
    p.clear();
    expect(g.alpha).toBe(0);
    expect(p.shown).toBe(0);
    expect(p.kept).toBe(1);
  });

  it('destroy() leaves the shared contexts alive', () => {
    const p = new ShapePool();
    const ctx = Pen.shared('shapePool.test', (pen) => pen.circle(0, 0, 1, '#ffffff'));
    p.begin();
    p.take(ctx, 0, 0);
    p.end();
    p.destroy();
    expect(ctx.destroyed).toBe(false);
    expect(Pen.shared('shapePool.test', () => {})).toBe(ctx);
  });
});

describe('the depth order', () => {
  const kids = (n: number) => {
    const root = new Container();
    const cs = Array.from({ length: n }, () => root.addChild(new Container()));
    return { root, cs, order: new DepthOrder(root) };
  };

  it('ranks the children by depth, ties keeping their order', () => {
    const { cs, order } = kids(4);
    [30, 10, 10, 20].forEach((d, i) => order.set(cs[i]!, d));
    order.apply();
    expect(cs.map((c) => c.zIndex)).toEqual([3, 0, 1, 2]);
  });

  it('touches no zIndex while the ranks hold, though every depth moved', () => {
    const { cs, order } = kids(3);
    [1, 2, 3].forEach((d, i) => order.set(cs[i]!, d));
    order.apply();
    let writes = 0;
    for (const c of cs) {
      let z = c.zIndex;
      Object.defineProperty(c, 'zIndex', { get: () => z, set: (v: number) => { writes++; z = v; }, configurable: true });
    }
    [1.5, 2.5, 3.5].forEach((d, i) => order.set(cs[i]!, d));
    order.apply();
    expect(writes).toBe(0);
    order.set(cs[0]!, 9);
    order.apply();
    expect(writes).toBe(3);
  });

  it('forgets the depths of children taken away', () => {
    const { root, order } = kids(0);
    for (let i = 0; i < 100; i++) {
      const c = root.addChild(new Container());
      order.set(c, i);
      order.apply();
      root.removeChild(c);
    }
    order.apply();
    expect((order as unknown as { depth: Map<Container, number> }).depth.size).toBeLessThan(20);
  });
});

describe('small pieces of D189', () => {
  it('mixNum matches mix', () => {
    expect(mixNum('#000000', '#ffffff', 0.5)).toBe(0x808080);
    expect(mixNum('#102030', '#102030', 0.7)).toBe(0x102030);
    expect(mixNum('#ff0000', '#0000ff', 0)).toBe(0xff0000);
  });

  it('ftag gives the same string object every time', () => {
    expect(ftag('w', 3)).toBe('_w3');
    expect(ftag('a', 5)).toBe(ftag('a', 5));
    expect(ftag('d', 40)).toBe('_d40');
  });

  it('Pen.clear leaves an empty context undirtied', () => {
    const ctx = new GraphicsContext();
    const pen = new Pen(ctx);
    let dirt = 0;
    ctx.on('update', () => dirt++);
    pen.clear();
    expect(dirt).toBe(0);
    pen.circle(0, 0, 1, '#ffffff');
    pen.clear();
    expect(dirt).toBeGreaterThan(0);
  });
});
