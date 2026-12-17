import { describe, expect, it } from 'vitest';
import type { TrackData } from '../platform/types';
import { GAME_VERSION, levelTag, MATCH_CAP, MAX_PROGRESS, Telemetry } from './telemetry';

function tele() {
  const sent: [string, TrackData][] = [];
  const t = new Telemetry((n, d) => void sent.push([n, d]), () => 0);
  return { t, sent, names: () => sent.map(([n]) => n) };
}

describe('the progress events (D306)', () => {
  it('go out while the match is open, before its match_end, with the version', () => {
    const { t, sent, names } = tele();
    t.start(levelTag({ kind: 'quick' }), () => 0);
    t.progress('mastery_up', { ups: 2, to2: 1, to3: 0, tiers: 9, top: 'militia', top_tier: 2 });
    t.progress('reward_unlock', { kind: 'title', key: '0', via: 'mastery', at: 8 });
    t.end('won', 'razed');
    expect(names()).toEqual(['match_start', 'mastery_up', 'reward_unlock', 'match_end']);
    expect(sent[1]![1]).toEqual({ ups: 2, to2: 1, to3: 0, tiers: 9, top: 'militia', top_tier: 2, game_version: GAME_VERSION });
  });

  it('at most MAX_PROGRESS a match, and none outside one (a replay)', () => {
    const { t, names } = tele();
    t.progress('mastery_up', { ups: 1 });
    expect(names()).toEqual([]);
    t.start(levelTag({ kind: 'quick' }), () => 0);
    for (let i = 0; i < 10; i++) t.progress('reward_unlock', { kind: 'paint', key: String(i), via: 'mastery', at: i });
    t.end('won', 'razed');
    expect(names().filter((n) => n === 'reward_unlock').length).toBe(MAX_PROGRESS);
    // the next match has its own allowance
    t.start(levelTag({ kind: 'quick' }), () => 0);
    t.progress('mastery_up', { ups: 1 });
    expect(names().at(-1)).toBe('mastery_up');
  });

  it('count against the match budget: a match that spent it sends none', () => {
    const { t, names } = tele();
    t.start(levelTag({ kind: 'quick' }), () => 0);
    for (let i = 0; i < MATCH_CAP; i++) t.stalePause('host', 1);
    t.progress('mastery_up', { ups: 1 });
    t.end('won', 'razed');
    expect(names().includes('mastery_up')).toBe(false);
    expect(names().length).toBe(MATCH_CAP + 2);
  });
});
