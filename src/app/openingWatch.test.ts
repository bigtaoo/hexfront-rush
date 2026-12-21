// first_frame, seen_3s / seen_10s and first_pointer (D348).
import { describe, expect, it } from 'vitest';
import type { TrackData } from '../platform/types';
import { OpeningWatch } from './openingWatch';

function watch() {
  const sent: [string, TrackData][] = [];
  const handlers: ((e: Event) => void)[] = [];
  const doc = {
    addEventListener: (_: string, fn: (e: Event) => void) => void handlers.push(fn),
    removeEventListener: (_: string, fn: (e: Event) => void) => void handlers.splice(handlers.indexOf(fn), 1),
  };
  const w = new OpeningWatch((n, d) => void sent.push([n, d]), () => ({ screen: 'match' }), doc as unknown as Document);
  return { w, sent, names: () => sent.map((s) => s[0]), handlers };
}

describe('the opening', () => {
  it('tells the first frame drawn without a cover, once', () => {
    const { w, sent } = watch();
    w.frame(900, false);
    w.frame(1000.4, true);
    w.frame(1016, true);
    expect(sent).toEqual([['first_frame', { ms: 1000, screen: 'match' }]]);
  });

  it('counts only picture drawn: gaps and covered frames add nothing', () => {
    const { w, names, sent } = watch();
    let t = 0;
    for (; t <= 2000; t += 20) w.frame(t, true);
    t += 30_000; // the frame stood out of sight
    for (let i = 0; i < 40; i++) w.frame((t += 20), true);
    expect(names()).toEqual(['first_frame']);
    w.frame((t += 20), false);
    for (let i = 0; i < 20; i++) w.frame((t += 20), true);
    expect(names()).toEqual(['first_frame', 'seen_3s']);
    expect(sent[1]![1]).toMatchObject({ fps: 50, screen: 'match' });
    for (let i = 0; i < 400; i++) w.frame((t += 20), true);
    expect(names()).toEqual(['first_frame', 'seen_3s', 'seen_10s']);
  });

  it('tells the mouse’s first move, not a finger’s, and stops listening', () => {
    const { w, sent, handlers } = watch();
    w.frame(500, true);
    handlers[0]!({ pointerType: 'touch' } as unknown as Event);
    expect(sent.length).toBe(1);
    handlers[0]!({ pointerType: 'mouse' } as unknown as Event);
    expect(sent[1]![0]).toBe('first_pointer');
    expect(sent[1]![1]).toMatchObject({ drawn: true });
    expect(handlers.length).toBe(0);
    w.pointer(9);
    expect(sent.length).toBe(2);
  });
});
