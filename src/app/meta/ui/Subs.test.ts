import { describe, expect, it, vi } from 'vitest';
import { MetaBus } from '../core/metaBus';
import { Subs } from './Subs';

describe('what a panel follows', () => {
  it('is heard until the panel is dropped, and ended once', () => {
    const bus = new MetaBus(), subs = new Subs(), f = vi.fn(), stop = vi.fn();
    expect(subs.live).toBe(false);
    subs.on(bus, ['hatched', 'forged'], f).add(stop);
    expect(subs.live).toBe(true);
    bus.emit('hatched', { id: 4 });
    bus.emit('forged', { id: 5, lv: 2 });
    expect(f.mock.calls).toEqual([[{ id: 4 }], [{ id: 5, lv: 2 }]]);
    subs.drop();
    subs.drop();
    bus.emit('hatched', { id: 6 });
    expect([f.mock.calls.length, stop.mock.calls.length, subs.live]).toEqual([2, 1, false]);
  });
});
