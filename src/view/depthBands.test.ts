// DepthBands (D191): the pieces on the field in bands of depth, each its own render group, so a
// change in one band rebuilds the draw list of that band and not of the whole board.

import { describe, expect, it } from 'vitest';
import { Container } from 'pixi.js';
import { DepthBands } from './depthBands';

/** The bands' render groups and the board's, all marked unchanged. */
const settle = (world: Container, root: Container) => {
  world.renderGroup!.structureDidChange = false;
  for (const b of root.children) b.renderGroup!.structureDidChange = false;
};

/** Every piece, in the order drawn: bands by zIndex, then pieces by zIndex. */
const drawn = (root: Container) =>
  [...root.children].sort((a, b) => a.zIndex - b.zIndex).flatMap((b) => [...b.children].sort((a, c) => a.zIndex - c.zIndex));

const make = () => {
  const world = new Container({ isRenderGroup: true });
  const root = world.addChild(new Container());
  const bands = new DepthBands(root);
  bands.size(10);
  return { world, root, bands };
};

describe('depth bands', () => {
  it('draws in the order of one sort of everything by depth', () => {
    const { root, bands } = make();
    const depths = [57, -3, 12, 11, 40, 0, 9.9, -1e9, 35];
    const cs = depths.map(() => new Container());
    cs.forEach((c, i) => bands.put(c, depths[i]!));
    bands.apply();
    const want = cs.map((c, i) => [c, depths[i]!] as const).sort((a, b) => a[1] - b[1]).map((e) => e[0]);
    expect(drawn(root)).toEqual(want);
    expect(bands.count).toBe(7);
  });

  it('rebuilds only the band where two pieces pass', () => {
    const { world, root, bands } = make();
    const a = new Container(), b = new Container(), far = new Container();
    bands.put(a, 1);
    bands.put(b, 2);
    bands.put(far, 55);
    bands.apply();
    settle(world, root);
    bands.put(a, 3);
    bands.put(b, 2);
    bands.put(far, 56);
    bands.apply();
    expect(a.parent!.renderGroup!.structureDidChange).toBe(true);
    expect(far.parent!.renderGroup!.structureDidChange).toBe(false);
    expect(world.renderGroup!.structureDidChange).toBe(false);
  });

  it('moves a piece whose depth leaves its band, rebuilding those two bands only', () => {
    const { world, root, bands } = make();
    const a = new Container(), b = new Container(), c = new Container();
    bands.put(a, 5);
    bands.put(b, 15);
    bands.put(c, 45);
    bands.apply();
    const from = a.parent!;
    settle(world, root);
    bands.put(a, 16);
    bands.apply();
    expect(a.parent).toBe(b.parent);
    expect(from.children.length).toBe(0);
    expect(from.renderGroup!.structureDidChange).toBe(true);
    expect(b.parent!.renderGroup!.structureDidChange).toBe(true);
    expect(c.parent!.renderGroup!.structureDidChange).toBe(false);
    expect(world.renderGroup!.structureDidChange).toBe(false);
    expect(drawn(root)).toEqual([b, a, c]);
    // the band left behind keeps no depth (and no reference) for it
    const inner = bands as unknown as { byRoot: Map<Container, { order: { depth: Map<Container, number> } }> };
    expect(inner.byRoot.get(from)!.order.depth.has(a)).toBe(false);
    expect(inner.byRoot.get(a.parent!)!.order.depth.get(a)).toBe(16);
  });

  it('drop takes a piece out and forgets its depth, so the band holds nothing of it (D193)', () => {
    const { root, bands } = make();
    const a = new Container(), b = new Container();
    bands.put(a, 1);
    bands.put(b, 2);
    const band = a.parent!;
    bands.drop(a);
    a.destroy();
    expect(a.parent).toBe(null);
    expect(band.children).toEqual([b]);
    const inner = bands as unknown as { byRoot: Map<Container, { order: { depth: Map<Container, number> } }> };
    expect(inner.byRoot.get(band)!.order.depth.has(a)).toBe(false);
    // a piece in no band is left alone
    const loose = new Container();
    bands.drop(loose);
    expect(root.children.length).toBe(1);
  });

  it('clear destroys the bands and what is in them', () => {
    const { root, bands } = make();
    const a = new Container(), kept = new Container();
    bands.put(a, 1);
    bands.put(kept, 1);
    kept.removeFromParent();
    bands.clear();
    expect(a.destroyed).toBe(true);
    expect(kept.destroyed).toBe(false);
    expect(root.children.length).toBe(0);
    expect(bands.count).toBe(0);
  });
});
