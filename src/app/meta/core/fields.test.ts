import { describe, expect, it } from 'vitest';
import { COUNT_MAX, bits, count, dayStamp, flag, ids, int, list, msStamp, row, seasonStamp, shape, table, texts, untilDay, untilMs, weekStamp } from './fields';
import { META_STATE } from './metaState';

const JUNK = [undefined, null, NaN, Infinity, -1, 1.5, '3', true, [], {}, 1e300];
const TO = { ms: 1000, day: 10, week: 2, season: 1 };

describe('the save\'s building blocks', () => {
  it('take a good value as it is and anything else as the default', () => {
    expect(int(1, 15).clean(7)).toBe(7);
    for (const v of [0, ...JUNK.filter((x) => x !== 1e300)]) expect(int(1, 15).clean(v)).toBe(1);
    expect(flag().clean(true)).toBe(true);
    for (const v of [1, 'true', {}]) expect(flag().clean(v)).toBe(false);
  });

  it('a number above the most is the most, one below the least the default', () => {
    expect([15, 16, 99, 1e300].map((v) => int(1, 15).clean(v))).toEqual([15, 15, 15, 15]);
    // below, and what is no whole number, says nothing about what was meant
    expect([-5, -1, 16.5, Infinity, NaN, '16'].map((v) => int(0, 1000, 100).clean(v))).toEqual([100, 100, 100, 100, 100, 100]);
    expect([-2, -1, 16].map((v) => int(-1, 15).clean(v))).toEqual([-1, -1, 15]);
  });

  it('yes/no answers out of range are all no: the most would be yes to everything', () => {
    expect([0, 5, 2 ** 30 - 1].map((v) => bits().clean(v))).toEqual([0, 5, 2 ** 30 - 1]);
    for (const v of [2 ** 30, 2 ** 31, ...JUNK]) expect(bits().clean(v)).toBe(0);
    // only as many as there are
    expect([0, 5, 7, 8, 15, -1].map((v) => bits(3).clean(v))).toEqual([0, 5, 7, 0, 0, 0]);
  });

  it('a time out of range is none yet, never the furthest one there is', () => {
    for (const f of [dayStamp(), weekStamp(), seasonStamp(), untilDay(60)]) for (const v of [1e7 + 1, ...JUNK]) expect(f.clean(v)).toBe(-1);
    for (const f of [msStamp(), untilMs(500)]) for (const v of [2 ** 53, ...JUNK]) expect(f.clean(v)).toBe(0);
    expect([dayStamp().clean(1e7), msStamp().clean(5)]).toEqual([1e7, 5]);
  });

  it('in the save itself: levels come down to the top, times and answers do not', () => {
    const s = META_STATE.fresh();
    const got = META_STATE.clean({
      ...s, unitLv: s.unitLv.map(() => 16), build: [31, 1, 1, 1], arena: { ...s.arena, rank: 16, best: 99, owed: -7 }, exped: { ...s.exped, castle: -1, step: 6 },
      talent: s.talent.map(() => 6), pass: { ...s.pass, tier: 3 }, pay: { ...s.pay, funds: 2 ** 30, card: 1e8, cardDay: 1e8 }, tasks: { ...s.tasks, day: 1e8, done: 2 ** 31, chests: 2 ** 31 },
    });
    expect([got.unitLv[3], got.build, got.arena.rank, got.arena.best, got.arena.owed]).toEqual([15, [30, 1, 1, 1], 15, 15, -1]);
    expect([got.exped.castle, got.exped.step, got.talent[4], got.pass.tier]).toEqual([100, 5, 5, 2]);
    // no month card for ever, no fund nobody paid for, no chest called opened
    expect([got.pay.funds, got.pay.card, got.pay.cardDay, got.tasks]).toEqual([0, -1, -1, s.tasks]);
  });

  it('count: never below nothing, never past the most, whole', () => {
    expect([12, 12.9, 1e300, -3, '5', NaN].map((v) => count().clean(v))).toEqual([12, 12, COUNT_MAX, 0, 0, 0]);
  });

  it('rows keep their length, lists and sets their bound', () => {
    expect(row(3, int(1, 9)).clean([4, 'x', 5, 6])).toEqual([4, 1, 5]);
    expect(row(3, int(1, 9)).clean([4])).toEqual([4, 1, 1]);
    expect(row(2, count()).clean('no')).toEqual([0, 0]);
    expect(list(2, count()).clean([1, 2, 3])).toEqual([1, 2]);
    expect(ids(3).clean([5, 2, 5, -1, 'x', 9, 7])).toEqual([2, 5, 7]);
    expect(texts(2).clean(['a', '', 3, 'b', 'c'])).toEqual(['b', 'c']);
  });

  it('a table keeps no default, no strange key and nothing of Object\'s own', () => {
    const t = table(count());
    expect(t.clean(JSON.parse('{"7":3,"win":2,"zero":0,"bad key":4,"__proto__":{"x":1},"constructor":9}'))).toEqual({ 7: 3, win: 2, constructor: 9 });
    for (const v of [null, [1, 2], 'x', 4]) expect(t.clean(v)).toEqual({});
  });

  it('a shape has its own fields and no others', () => {
    const s = shape({ a: count(), b: shape({ c: flag() }) });
    expect(s.clean({ a: 2, b: { c: true, d: 1 }, e: 3 })).toEqual({ a: 2, b: { c: true } });
    for (const v of JUNK) expect(s.clean(v)).toEqual({ a: 0, b: { c: false } });
  });

  it('every time comes down with the clock, however deep it lies, and nothing else changes', () => {
    const s = shape({ n: count(), at: msStamp(), last: list(3, dayStamp()), by: table(msStamp()), card: untilDay(30), one: row(1, shape({ day: dayStamp() })) });
    const v = { n: 99999, at: 5000, last: [9, 11], by: { x: 2000, y: 500 }, card: 90, one: [{ day: 12 }] };
    expect(s.rewind!(v, TO)).toEqual({ n: 99999, at: 1000, last: [9, 10], by: { x: 1000, y: 500 }, card: 40, one: [{ day: 10 }] });
  });

  it('an end that lies ahead survives a clock corrected a little, and comes down after a big jump', () => {
    const f = table(untilMs(500));
    expect(f.rewind!({ a: TO.ms + 400, b: TO.ms + 9000, c: TO.ms - 1 }, TO)).toEqual({ a: TO.ms + 400, b: TO.ms + 500, c: TO.ms - 1 });
    expect(untilMs(500).rewind!(0, TO)).toBe(0);
  });

  it('none yet stays none when the clock goes back', () => {
    expect(dayStamp().rewind!(-1, TO)).toBe(-1);
    expect(msStamp().rewind!(0, TO)).toBe(0);
  });
});
