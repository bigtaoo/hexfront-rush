import { describe, expect, it } from 'vitest';
import type { TrackData } from '../platform/types';
import { GAME_VERSION, levelTag, MAX_HIDDEN, ONLINE_TAG, Telemetry } from './telemetry';

function tele() {
  const sent: [string, TrackData][] = [];
  let now = 0;
  const t = new Telemetry((n, d) => void sent.push([n, d]), () => now);
  return { t, sent, at: (ms: number) => void (now = ms) };
}

describe('levelTag', () => {
  it('names the world and the stage, the tutorial apart', () => {
    expect(levelTag({ kind: 'stage', id: 0 }, true)).toEqual({ world: 'tutorial', level: '1-1' });
    expect(levelTag({ kind: 'stage', id: 9 })).toEqual({ world: 'campaign', level: '2-3' });
    expect(levelTag({ kind: 'stage', id: 9, hard: true })).toEqual({ world: 'hard', level: '2-3' });
    expect(levelTag({ kind: 'daily', day: 20400 })).toEqual({ world: 'daily', level: '0' });
    expect(levelTag({ kind: 'quick' })).toEqual({ world: 'quick', level: '0' });
  });
});

describe('Telemetry', () => {
  it('ends a match once, with how it went and how long it took', () => {
    const { t, sent } = tele();
    let secs = 0;
    const tag = levelTag({ kind: 'stage', id: 2 });
    expect(t.start(tag, () => secs)).toBe(tag);
    secs = 95;
    expect(t.end('won', 'base')).toBe(tag);
    expect(t.end('lost', 'time')).toBeUndefined();
    t.quit();
    expect(sent).toEqual([['match_end', { world: 'campaign', level: '1-3', outcome: 'won', reason: 'base', duration_sec: 95, game_version: GAME_VERSION }]]);
  });

  it('counts a match left before its end as quit: to the menu, or a restart', () => {
    const { t, sent } = tele();
    t.start(ONLINE_TAG, () => 12);
    t.quit();
    t.start(levelTag({ kind: 'quick' }), () => 40);
    t.start(levelTag({ kind: 'quick' }), () => 0);
    expect(sent.map(([n, d]) => [n, d.world, d.outcome, d.duration_sec])).toEqual([
      ['match_end', 'online', 'quit', 12],
      ['match_end', 'quick', 'quit', 40],
    ]);
  });

  it('sends each tutorial step once as it first shows, and the end once', () => {
    const { t, sent } = tele();
    let secs = 0;
    t.start(levelTag({ kind: 'stage', id: 0 }, true), () => secs);
    t.tutorial(0);
    t.tutorial(0);
    secs = 7;
    t.tutorial(1);
    t.tutorialDone('match_end');
    t.tutorialDone('steps');
    expect(sent).toEqual([
      ['tutorial_step', { step_index: 0, step_id: 'build', match_sec: 0 }],
      ['tutorial_step', { step_index: 1, step_id: 'barracks', match_sec: 7 }],
      ['tutorial_completed', { how: 'match_end', last_step: 1, match_sec: 7 }],
    ]);
    // the tutorial played again (left before its end): its steps go out again
    t.start(levelTag({ kind: 'stage', id: 0 }, true), () => 0);
    t.tutorial(0);
    expect(sent.at(-1)).toEqual(['tutorial_step', { step_index: 0, step_id: 'build', match_sec: 0 }]);
  });

  it('sends the first tap alone, with its screen and second', () => {
    const { t, sent, at } = tele();
    at(4600);
    t.tap('menu');
    t.tap('match');
    expect(sent).toEqual([['first_tap', { screen: 'menu', sec: 5 }]]);
  });

  it('says where the page was when it went to the background, a bounded number of times', () => {
    const { t, sent, at } = tele();
    at(30_000);
    t.hidden('menu', -1);
    t.start(levelTag({ kind: 'stage', id: 0 }, true), () => 33);
    t.hidden('match', 2);
    expect(sent).toEqual([
      ['page_hidden', { screen: 'menu', world: 'none', level: '0', match_sec: -1, tutorial_step: -1, tapped: false, sec: 30 }],
      ['page_hidden', { screen: 'match', world: 'tutorial', level: '1-1', match_sec: 33, tutorial_step: 2, tapped: false, sec: 30 }],
    ]);
    for (let i = 0; i < 40; i++) t.hidden('menu', -1);
    expect(sent.length).toBe(MAX_HIDDEN);
  });
});
