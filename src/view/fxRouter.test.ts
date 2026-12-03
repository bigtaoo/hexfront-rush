import { describe, expect, it, vi } from 'vitest';
import { emitFx, type FxLayer } from './fx';
import { FxRouter, fxRouter } from './fxRouter';

// Which layer an emitFx lands in (fxRouter.ts): the last made or drawn, handed back to another live
// layer when it goes. Plain stand-ins for the layers: the router only keeps and compares them.

const layer = (): FxLayer => ({ emit: vi.fn() }) as unknown as FxLayer;

describe('fx router', () => {
  it('sends emits to the layer made or drawn last', () => {
    const r = new FxRouter();
    const a = layer(), b = layer();
    expect(r.current).toBe(null);
    r.add(a);
    r.add(b);
    expect(r.current).toBe(b);
    r.focus(a);
    expect(r.current).toBe(a);
  });

  it('hands the emits to a live layer when theirs goes, and to none when the last goes', () => {
    const r = new FxRouter();
    const a = layer(), b = layer(), c = layer();
    r.add(a);
    r.add(b);
    r.add(c);
    r.focus(a);
    r.remove(b); // not the one emits go to: nothing changes
    expect(r.current).toBe(a);
    r.remove(a);
    expect(r.current).toBe(c);
    r.remove(c);
    expect(r.current).toBe(null);
    r.remove(c); // twice: harmless
    expect(r.current).toBe(null);
  });

  it('is what emitFx goes through', () => {
    const a = layer();
    fxRouter.add(a);
    emitFx('gather', 1, 2, { scale: 2 });
    expect(a.emit).toHaveBeenCalledWith('gather', 1, 2, { scale: 2 });
    fxRouter.remove(a);
  });
});
