import { describe, expect, it, vi } from 'vitest';
import { SafeStore } from './types';
import { WebPlatform } from './web';

describe('WebPlatform', () => {
  it('plays a pretend ad only with ?ads=fake on a local host, at every break asked for', async () => {
    vi.useFakeTimers();
    const web = new WebPlatform('?ads=fake', 'localhost');
    const start = vi.fn();
    for (let i = 0; i < 2; i++) {
      const done = web.midgame(start);
      expect(start).toHaveBeenCalledTimes(i + 1);
      await vi.advanceTimersByTimeAsync(1000);
      expect(await done).toBe(true);
    }
    const remote = new WebPlatform('?ads=fake', 'example.com');
    const start2 = vi.fn();
    expect(await remote.midgame(start2)).toBe(false);
    expect(start2).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});

describe('SafeStore', () => {
  it('falls back to memory when the store throws', () => {
    const s = new SafeStore({
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
    });
    s.setItem('k', 'v');
    expect(s.getItem('k')).toBe('v');
    expect(new SafeStore(null).getItem('nope')).toBeNull();
  });
});
