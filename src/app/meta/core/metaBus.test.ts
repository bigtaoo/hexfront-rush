import { describe, expect, it, vi } from 'vitest';
import { MetaBus } from './metaBus';

describe('the meta game\'s events', () => {
  it('reach whoever asked for them, until they stop', () => {
    const bus = new MetaBus(), got: number[] = [];
    const off = bus.on('unitUp', (e) => void got.push(e.lv));
    bus.emit('unitUp', { unit: 1, lv: 2 });
    bus.emit('buildUp', { building: 'mine', lv: 9 });
    off();
    bus.emit('unitUp', { unit: 1, lv: 3 });
    expect(got).toEqual([2]);
  });

  it('one listener\'s fault does not cost the others theirs', () => {
    const bus = new MetaBus(), got: string[] = [];
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    bus.on('checkin', () => {
      throw new Error('mine');
    });
    bus.on('checkin', () => void got.push('heard'));
    expect(() => bus.emit('checkin', { n: 1 })).not.toThrow();
    expect(got).toEqual(['heard']);
    expect(err).toHaveBeenCalledOnce();
    err.mockRestore();
  });

  it('a listener that stops while it is told, or adds another, disturbs nothing', () => {
    const bus = new MetaBus(), got: string[] = [];
    const off = bus.on('checkin', () => {
      got.push('a');
      off();
      bus.on('checkin', () => void got.push('late'));
    });
    bus.on('checkin', () => void got.push('b'));
    bus.emit('checkin', { n: 1 });
    expect(got).toEqual(['a', 'b']);
  });
});
