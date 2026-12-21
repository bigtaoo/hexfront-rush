// The canvas's share inside the visible page (D348).
import { describe, expect, it } from 'vitest';
import { CanvasView, type ViewObserver } from './canvasView';

describe('the canvas in view', () => {
  it('is unknown until the observer answers, then its share, 0 when out of sight', () => {
    const s: { cb: ConstructorParameters<ViewObserver>[0] | null } = { cb: null };
    class IO {
      constructor(cb: ConstructorParameters<ViewObserver>[0]) {
        s.cb = cb;
      }
      observe(): void {}
    }
    const v = new CanvasView({} as Element, IO);
    expect(v.pct()).toBe(-1);
    s.cb!([{ intersectionRatio: 0.004, isIntersecting: true }]);
    expect(v.pct()).toBe(1);
    s.cb!([{ intersectionRatio: 0.62, isIntersecting: true }]);
    expect(v.pct()).toBe(62);
    s.cb!([{ intersectionRatio: 0, isIntersecting: false }]);
    expect(v.pct()).toBe(0);
  });

  it('stays unknown without an observer', () => {
    expect(new CanvasView({} as Element, undefined).pct()).toBe(-1);
  });
});
