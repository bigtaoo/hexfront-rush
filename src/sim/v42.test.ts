import { describe, expect, it } from 'vitest';
import { V42, walk } from '../test/v42';
import { ReplayRun } from './replayRun';
import { parseReplay } from './replayShape';
import { UNIT_COUNT } from './setup';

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
  }, 180_000);
});

describe('engine v42 replays on this engine', () => {
  it.each(['human 1', 'stage 77', 'hold 5'])('%s, read from its file, plays back to its own hashes', (k) => {
    const rep = parseReplay(JSON.parse(JSON.stringify(V42[k]!.replay)))!;
    expect(rep.v).toBe(42);
    expect(rep.checks.length).toBeGreaterThan(3);
    const run = new ReplayRun(rep);
    expect([run.ok, run.firstBad]).toEqual([true, -1]);
  }, 180_000);

  it('a loadout written out at its standard values is the same match as none', () => {
    const m = V42['human 42']!, std = new Array<number>(UNIT_COUNT).fill(100);
    const side = { unitHp: std, unitAtk: std, tower: 100, guard: 100, raze: 100, trait: std.map(() => 0), relic: 0, relicLv: 0 };
    const c = m.replay.config;
    const spelt = { ...c, blue: { ...c.blue, ...side }, red: { ...c.red, ...side } };
    expect(walk(m, spelt)).toEqual({ parts: 0, ticks: m.replay.endTick, end: m.replay.hash });
    // and one point of one field off it is another match, so the path does tell them apart
    expect(walk(m, { ...c, red: { ...c.red, unitHp: std.map((x) => x + 6) } }).parts).toBeGreaterThan(0);
  }, 180_000);
});
