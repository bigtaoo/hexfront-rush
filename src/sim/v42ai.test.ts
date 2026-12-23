import { describe, expect, it } from 'vitest';
import { V42, walk } from '../test/v42';

// see v42.test.ts; these run long, so they have a file (and a worker) of their own
describe('a standard AI match walks engine v42\'s path, tick by tick', () => {
  it.each(['ai 42', 'ai 9001'])('%s', (k) => {
    const m = V42[k]!;
    expect(walk(m)).toEqual({ parts: 0, ticks: m.replay.endTick, end: m.replay.hash });
  }, 180_000);
});
