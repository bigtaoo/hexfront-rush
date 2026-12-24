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

describe('a page with no ads at all', () => {
  it('is any but one with ?ads=fake on a local host', () => {
    expect([new WebPlatform('', 'localhost'), new WebPlatform('?ads=fake', 'example.com'), new WebPlatform('?ads=fake', 'localhost')].map((w) => w.adless())).toEqual([true, true, false]);
  });
});

describe('the player', () => {
  it('has no name on the plain web', () => {
    expect(new WebPlatform('?lb=fake', 'localhost').playerName()).toBeNull();
  });
});

describe('the pretend shop', () => {
  it('is there only with ?pay=fake on a local host', async () => {
    expect(new WebPlatform('?pay=fake', 'example.com').payments).toBeUndefined();
    expect(new WebPlatform('', 'localhost').payments).toBeUndefined();
    const { payments } = new WebPlatform('?pay=fake', 'localhost');
    expect(payments?.supported).toBe(true);
    expect((await payments!.catalog(['a', 'b'])).map((i) => i.id)).toEqual(['a', 'b']);
    // one and the same shop, however often it is asked
    const p = (await payments!.buy('a'))!;
    expect(await payments!.pending()).toEqual({ list: [p], whole: true });
    expect(await payments!.consume(p)).toBe(true);
    expect((await payments!.pending()).list).toEqual([]);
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
