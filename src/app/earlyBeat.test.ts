// early_beat: the first minute by the clock, frames or none (D348).
import { describe, expect, it } from 'vitest';
import { BEATS, BEAT_MS, EarlyBeat } from './earlyBeat';

describe('the first minute’s beats', () => {
  it('go out every five seconds with the frames drawn since, the latest only after a held timer, and stop', () => {
    const sent: string[] = [];
    const s = { now: 0, cleared: false };
    const b = new EarlyBeat((_, d) => void sent.push(`${String(d['n'])}:${String(d['frames'])}`), () => ({}), { hidden: false }, () => s.now, () => 7, () => void (s.cleared = true));
    b.frame();
    b.frame();
    s.now = BEAT_MS - 1;
    b.check();
    expect(sent).toEqual([]);
    s.now = BEAT_MS;
    b.check();
    b.check();
    s.now = BEAT_MS * 4 + 10; // a timer the browser held back
    b.check();
    expect(sent).toEqual(['1:2', '4:0']);
    s.now = BEAT_MS * 100;
    b.check();
    b.check();
    expect(sent.at(-1)).toBe(`${BEATS}:0`);
    expect(sent.length).toBe(3);
    expect(s.cleared).toBe(true);
  });
});
