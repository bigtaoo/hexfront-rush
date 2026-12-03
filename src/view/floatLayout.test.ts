import { describe, expect, it } from 'vitest';
import { placeFloat, SHIFT_MAX, textW, type FloatBox } from './floatLayout';

// The float layout (floatLayout.ts): a new label checks its estimated box against the ones already
// up, moves up a step at a time, and when it still has no room either merges into the same words or
// is weighed against what is in its way.

const box = (x: number, y: number, pri = 2, key?: string, w = 1, h = 0.5): FloatBox => ({ x, y, w, h, pri, key });

describe('float layout', () => {
  it('places a label where it was asked when nothing is in the way', () => {
    expect(placeFloat(box(0, 0), [box(5, 0)])).toEqual({ kind: 'place', dy: 0, evict: [] });
  });

  it('moves a label up one step past one in its way', () => {
    const r = placeFloat(box(0, 0, 2, 'b'), [box(0, 0, 2, 'a')]);
    expect(r.kind).toBe('place');
    if (r.kind !== 'place') return;
    expect(r.dy).toBeLessThan(-0.5);
    expect(r.evict).toEqual([]);
  });

  it('never moves more than SHIFT_MAX steps, then the lesser gives way', () => {
    const step = 0.6;
    // a column of labels filling every step the newcomer may take
    const column = Array.from({ length: SHIFT_MAX + 1 }, (_, i) => box(0, -i * step, 2, 'w' + i));
    // as important as the one in its way: the newcomer is dropped
    expect(placeFloat(box(0, 0, 2, 'new'), column, step)).toEqual({ kind: 'drop' });
    // more important: the label where it belongs is sent off, and it takes that place
    const r = placeFloat(box(0, 0, 3, 'new'), column, step);
    expect(r).toEqual({ kind: 'place', dy: 0, evict: [column[0]] });
  });

  it('merges the same words into the label already up instead of writing them twice', () => {
    const step = 0.6;
    const column = Array.from({ length: SHIFT_MAX + 1 }, (_, i) => box(0, -i * step, 2, i === 0 ? 'Guard down!' : 'w' + i));
    const r = placeFloat(box(0, 0, 2, 'Guard down!'), column, step);
    expect(r).toEqual({ kind: 'merge', into: column[0] });
  });

  it('with no step, takes its place or gives way (a damage number stays on its tile)', () => {
    expect(placeFloat(box(0, 0, 1), [box(0, 0, 2)], 0)).toEqual({ kind: 'drop' });
    const old = box(0, 0, 0.6);
    expect(placeFloat(box(0, 0, 1), [old], 0)).toEqual({ kind: 'place', dy: 0, evict: [old] });
  });

  it('leaves the labels side by side alone (they do not touch)', () => {
    expect(placeFloat(box(0, 0), [box(1.2, 0), box(-1.2, 0)])).toEqual({ kind: 'place', dy: 0, evict: [] });
  });

  it('estimates a CJK word wider per glyph than a Latin one', () => {
    expect(textW('守卫倒下', 1)).toBe(4);
    expect(textW('ab', 1)).toBeCloseTo(1.16, 9);
    expect(textW('a b', 2)).toBeCloseTo(2 * (0.58 * 2 + 0.3), 9);
  });
});
