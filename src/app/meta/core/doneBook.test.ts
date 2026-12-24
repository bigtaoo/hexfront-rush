import { describe, expect, it } from 'vitest';
import type { Purchase } from '../../../platform/payments';
import { DONE_MAX, DoneBook } from './doneBook';

const book = (...list: unknown[]) => ({ list, done: new DoneBook(list, (k) => k === 'gems_s') });
const p = (token?: string): Purchase => ({ id: 'gems_s', ...(token && { token }) });

describe('the book of purchases given', () => {
  it('knows one that is not let go of by either half of its name', () => {
    const { done } = book('o1|x1');
    expect(['o1|x1', 'o1', '|x1', 'o1|x2', '|x2', 'o2'].filter((t) => done.has(p(t)))).toEqual(['o1|x1', 'o1', '|x1']);
    expect(done.open).toBe(true);
  });

  it('strikes one out, which stands for that very purchase only from then on', () => {
    const { list, done } = book('o1');
    expect(done.strike(p('o1|x1'))).toBe(true);
    expect(list).toEqual(['=o1|x1']);
    expect(['o1|x1', '|x1'].every((t) => done.has(p(t)))).toBe(true);
    expect(['o1|x2', 'o1', 'o2|x2'].some((t) => done.has(p(t)))).toBe(false);
    // the order number alone does not say whether it is the old one or a new one
    expect([done.doubts(p('o1')), done.doubts(p('o1|x2'))]).toEqual([true, false]);
    expect([done.open, done.strike(p('o1|x1'))]).toEqual([false, false]);
  });

  it('forgets one without a name: the next looks the same', () => {
    const { list, done } = book('gems_s', 'o1');
    expect(done.has(p())).toBe(true);
    done.strike(p());
    expect(list).toEqual(['o1']);
  });

  it('strikes out what a whole list has no more, and nothing that may be on it', () => {
    const { list, done } = book('o1|x1', 'o2|x2', '|x3', 'gems_s', '=o9|x9');
    expect(done.settle([p('o2'), p('|x4')])).toBe(true);
    // x3's order is not known, and the list has an order o2 whose id is not said: it may be that one
    expect(list).toEqual(['=o1|x1', 'o2|x2', '|x3', 'gems_s', '=o9|x9']);
    expect(done.settle([p()])).toBe(false);
    expect(done.settle([])).toBe(true);
    expect(list).toEqual(['=o1|x1', '=o2|x2', '=|x3', 'gems_s', '=o9|x9']);
  });

  it('learns the rest of a name', () => {
    const { list, done } = book('o1');
    expect([done.rename(p('o1|x1')), done.rename(p('o1|x1')), done.rename(p('o7'))]).toEqual([true, false, false]);
    expect(list).toEqual(['o1|x1']);
  });

  it('takes from an older save what was not let go of since', () => {
    const { done } = book('=o1|x1');
    const past = done.past(['o1|x1', 'o2|x2', 7]);
    expect([past.has(p('o1|x1')), past.has(p('o2|x2'))]).toEqual([false, true]);
  });

  it('is full: what is struck out goes first', () => {
    const { list, done } = book('open', '=old', ...Array.from({ length: DONE_MAX - 2 }, (_, i) => `n${i}`));
    done.add(p('new'));
    expect([list.length, list[0], list.includes('=old'), list.at(-1)]).toEqual([DONE_MAX, 'open', false, 'new']);
    done.add(p('newer'));
    expect([list.length, list[0]]).toEqual([DONE_MAX, 'n0']);
  });

  it('goes over what a tampered save holds', () => {
    const { done } = book(null, 3, {}, '=');
    expect([done.has(p('o1')), done.has(p()), done.open]).toEqual([false, false, false]);
    expect(done.settle([])).toBe(false);
  });
});
