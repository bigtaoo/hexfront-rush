import { describe, expect, it } from 'vitest';
import { V42, walk } from '../test/v42';

// the short half of the kept matches; the AI's long ones are v42ai.test.ts and v42long.test.ts
describe('a standard match walks engine v42\'s path, tick by tick', () => {
  it('and the kept matches are v42\'s own: the golden hashes it shipped with', () => {
    const hex = (k: string) => (V42[k]!.replay.hash >>> 0).toString(16);
    expect(Object.values(V42).every((m) => m.replay.v === 42)).toBe(true);
    expect(['ai 1', 'ai 42', 'ai 9001'].map(hex)).toEqual(['71fe1b03', '3f810f38', 'b8e2a7b4']);
    expect(['human 1', 'human 42', 'human 9001'].map(hex)).toEqual(['27652f60', '89e9a98c', 'ab150e3a']);
  });

  it.each(['human 1', 'human 42', 'human 9001', 'stage 77', 'hold 5', 'online 2468'])('%s', (k) => {
    const m = V42[k]!;
    expect(walk(m)).toEqual({ parts: 0, ticks: m.replay.endTick, end: m.replay.hash });
  }, 60_000);
});
