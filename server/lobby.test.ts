// The lobby's counters: codes that give up instead of looping for ever, the per-address tallies
// that stop one sender from holding every socket and room, and the per-socket message rate.

import { describe, expect, it } from 'vitest';
import { CODE_CHARS, CODE_TRIES, CUT_TIMES, newCode, Rate, Tally } from './lobby.ts';

describe('newCode', () => {
  it('draws four letters from the code alphabet, skipping a taken code', () => {
    let k = 0;
    const seq = [0, 0, 0, 0, 1, 2, 3, 4];
    const code = newCode((c) => c === 'AAAA', () => seq[k++]!);
    expect(code).toBe(CODE_CHARS.slice(1, 5));
  });

  it('gives up after a bounded number of tries rather than spinning', () => {
    let draws = 0;
    const code = newCode(
      () => true,
      () => (draws++, 0),
    );
    expect(code).toBeNull();
    expect(draws).toBe(CODE_TRIES * 4);
  });
});

describe('Tally', () => {
  it('holds each key to its cap, and lets go when given back', () => {
    const t = new Tally(2);
    expect(t.take('a')).toBe(true);
    expect(t.take('a')).toBe(true);
    expect(t.take('a')).toBe(false);
    expect(t.take('b')).toBe(true); // another address has its own share
    expect(t.of('a')).toBe(2);
    t.give('a');
    expect(t.take('a')).toBe(true);
    t.give('a');
    t.give('a');
    t.give('b');
    expect(t.size).toBe(0); // forgets an address once it holds nothing
    t.give('c'); // giving back what was never taken does not go below zero
    expect(t.of('c')).toBe(0);
  });
});

describe('Rate', () => {
  it('lets a second have its share, then drops, and starts again the next second', () => {
    const r = new Rate(3);
    expect([r.hit(1000), r.hit(1100), r.hit(1200), r.hit(1300)]).toEqual(['ok', 'ok', 'ok', 'drop']);
    expect(r.hit(2000)).toBe('ok');
  });

  it('holds the rate over any second, not just from one turn of the clock to the next', () => {
    // before, a fixed window let a full share through at its end and another at the next's start
    const r = new Rate(60);
    const late = Array.from({ length: 60 }, () => r.hit(999));
    const early = Array.from({ length: 60 }, () => r.hit(1000));
    expect(late.every((v) => v === 'ok')).toBe(true);
    expect(early.filter((v) => v === 'ok')).toHaveLength(0);
    // and a steady share a second goes through forever
    const steady = new Rate(60);
    const all = Array.from({ length: 600 }, (_, i) => steady.hit(5000 + Math.round((i * 1000) / 60)));
    expect(all.every((v) => v === 'ok')).toBe(true);
  });

  it('cuts off only past CUT_TIMES the share in one second', () => {
    const r = new Rate(3);
    const got = Array.from({ length: 3 * CUT_TIMES + 1 }, () => r.hit(1000));
    expect(got.filter((v) => v === 'ok')).toHaveLength(3);
    expect(got.filter((v) => v === 'drop')).toHaveLength(3 * CUT_TIMES - 3);
    expect(got[got.length - 1]).toBe('cut');
  });

  it('cuts off a steady rate over the share in time, not only a burst', () => {
    // dropped messages still fill the bucket: at twice the share it is full after CUT_TIMES s
    const r = new Rate(60);
    const per = 1000 / 120;
    let cutAt = -1;
    for (let i = 0; i < 120 * 10 && cutAt < 0; i++) if (r.hit(1000 + i * per) === 'cut') cutAt = i * per;
    expect(cutAt).toBeGreaterThan(CUT_TIMES * 1000 - 50);
    expect(cutAt).toBeLessThan(CUT_TIMES * 1000 + 50);
    // and just under the share is never cut
    const under = new Rate(60);
    const all = Array.from({ length: 6000 }, (_, i) => under.hit(1000 + (i * 1000) / 59));
    expect(all.includes('cut')).toBe(false);
    expect(all.includes('drop')).toBe(false);
  });
});
