import { describe, expect, it } from 'vitest';
import type { TrackData } from '../platform/types';
import { FLIP_EVENTS, matchDims, MENU_TARGETS, tileSplit } from './funnel';
import { Milestones } from './milestones';
import { freshSave } from './save';
import { GAME_VERSION, levelTag, MATCH_CAP, MAX_MENU, ONLINE_TAG, Telemetry } from './telemetry';

function tele() {
  const sent: [string, TrackData][] = [];
  let now = 0;
  const t = new Telemetry((n, d) => void sent.push([n, d]), () => now);
  const only = (...names: string[]) => sent.filter(([n]) => names.includes(n));
  return { t, sent, only, at: (ms: number) => void (now = ms) };
}

describe('matchDims', () => {
  it('names the mode, the difficulty and the place in the campaign', () => {
    expect(matchDims(levelTag({ kind: 'stage', id: 0 }, true))).toEqual({ mode: 'campaign', difficulty: 'normal', chapter: 1, stage: 1 });
    expect(matchDims(levelTag({ kind: 'stage', id: 9 }))).toEqual({ mode: 'campaign', difficulty: 'normal', chapter: 2, stage: 3 });
    expect(matchDims(levelTag({ kind: 'stage', id: 9, hard: true }))).toEqual({ mode: 'campaign', difficulty: 'hard', chapter: 2, stage: 3 });
    expect(matchDims(levelTag({ kind: 'daily', day: 20400 }))).toEqual({ mode: 'daily', difficulty: 'daily', chapter: 0, stage: 0 });
    expect(matchDims(levelTag({ kind: 'quick' }), { difficulty: 'brutal' })).toEqual({ mode: 'quick', difficulty: 'brutal', chapter: 0, stage: 0 });
    expect(matchDims(ONLINE_TAG)).toEqual({ mode: 'online', difficulty: 'pvp', chapter: 0, stage: 0 });
    expect(matchDims(levelTag({ kind: 'arena' }))).toEqual({ mode: 'arena', difficulty: 'arena', chapter: 0, stage: 0 });
    expect(matchDims(levelTag({ kind: 'exped', step: 3 }))).toEqual({ mode: 'exped', difficulty: 'exped', chapter: 0, stage: 4 });
    expect(matchDims(levelTag({ kind: 'elite', id: 1 }))).toEqual({ mode: 'elite', difficulty: 'elite', chapter: 0, stage: 2 });
    expect(matchDims({ world: 'x', level: '0' })).toMatchObject({ mode: 'other' });
  });

  it("says the player's share of the ground, -1 when nobody holds any", () => {
    expect(tileSplit(30, 10)).toEqual({ tile_pct: 75, tiles_me: 30, tiles_foe: 10 });
    expect(tileSplit(0, 0)).toEqual({ tile_pct: -1, tiles_me: 0, tiles_foe: 0 });
  });

  it('knows the flips and the menu entrances', () => {
    expect([...FLIP_EVENTS].sort()).toEqual(['barracks', 'built', 'mysteryNothing', 'mysteryWin']);
    expect(Object.values(MENU_TARGETS).sort()).toEqual(['achievements', 'campaign', 'daily', 'howto', 'leaderboard', 'online', 'quick', 'settings']);
  });
});

describe('the funnel events', () => {
  it('match_start: each match as it begins, with its mode and difficulty', () => {
    const { t, only } = tele();
    t.start(levelTag({ kind: 'stage', id: 9, hard: true }), () => 0, { session: 3 });
    t.start(levelTag({ kind: 'quick' }), () => 0, { difficulty: 'easy', session: 3 });
    t.start(ONLINE_TAG, () => 0);
    expect(only('match_start')).toEqual([
      ['match_start', { world: 'hard', level: '2-3', mode: 'campaign', difficulty: 'hard', chapter: 2, stage: 3, session: 3, game_version: GAME_VERSION }],
      ['match_start', { world: 'quick', level: '0', mode: 'quick', difficulty: 'easy', chapter: 0, stage: 0, session: 3, game_version: GAME_VERSION }],
      ['match_start', { world: 'online', level: '0', mode: 'online', difficulty: 'pvp', chapter: 0, stage: 0, game_version: GAME_VERSION }],
    ]);
  });

  it('match_end: the ground held when it ended or was left, and how it was left', () => {
    const { t, only } = tele();
    let tiles: [number, number] | null = [12, 36];
    t.tiles = () => tiles;
    t.start(levelTag({ kind: 'daily', day: 1 }), () => 80);
    t.quit('dropped');
    tiles = null;
    t.start(levelTag({ kind: 'daily', day: 1 }), () => 90);
    t.end('lost', 'time');
    expect(only('match_end')[0]![1]).toMatchObject({ outcome: 'quit', reason: 'dropped', duration_sec: 80, mode: 'daily', difficulty: 'daily', tile_pct: 25, tiles_me: 12, tiles_foe: 36 });
    expect(only('match_end')[1]![1]).not.toHaveProperty('tile_pct');
  });

  it('tutorial_step_end: how each step ended and its seconds on screen', () => {
    const { t, only } = tele();
    let secs = 4;
    t.start(levelTag({ kind: 'stage', id: 0 }, true), () => secs);
    t.tutorial(0);
    secs = 15;
    t.stepEnd(true);
    t.tutorial(1);
    secs = 40;
    t.stepEnd(false);
    t.tutorial(2);
    t.stepEnd('skipped');
    expect(only('tutorial_step_end')).toEqual([
      ['tutorial_step_end', { step_index: 0, step_id: 'mine', how: 'done', step_sec: 11 }],
      ['tutorial_step_end', { step_index: 1, step_id: 'barracks', how: 'gave_way', step_sec: 25 }],
      ['tutorial_step_end', { step_index: 2, step_id: 'event', how: 'skipped', step_sec: 0 }],
    ]);
  });

  it('tutorial_completed: the steps done and the wall-clock time it took', () => {
    const { t, only, at } = tele();
    at(10_000);
    t.start(levelTag({ kind: 'stage', id: 0 }, true), () => 50);
    t.tutorial(0);
    t.stepEnd(true);
    t.tutorial(1);
    t.stepEnd(true);
    at(72_400);
    t.tutorialDone('steps');
    expect(only('tutorial_completed')[0]![1]).toMatchObject({ how: 'steps', steps_done: 2, wall_sec: 62 });
  });

  it('tutorial_skip: the tutorial left before its steps ran out, once', () => {
    const { t, only, at } = tele();
    t.start(levelTag({ kind: 'stage', id: 0 }, true), () => 21);
    t.tutorial(0);
    t.stepEnd(true);
    t.tutorial(1);
    at(30_000);
    t.quit('menu');
    t.quit('menu');
    // a tutorial that ran out first, or any other match, is no skip
    t.start(levelTag({ kind: 'stage', id: 0 }, true), () => 0);
    t.tutorialDone('steps');
    t.quit();
    t.start(levelTag({ kind: 'stage', id: 1 }), () => 0);
    t.quit();
    expect(only('tutorial_skip')).toEqual([['tutorial_skip', { step_index: 1, step_id: 'barracks', match_sec: 21, wall_sec: 30, via: 'menu' }]]);
    // it goes before the match_end that says the same quit
    expect(only('tutorial_skip', 'match_end').map(([n]) => n).slice(0, 2)).toEqual(['tutorial_skip', 'match_end']);
  });

  it('page_hidden in a match says the ground; page_back says the page came back', () => {
    const { t, only, at } = tele();
    t.tiles = () => [20, 20];
    t.start(levelTag({ kind: 'quick' }), () => 61, { difficulty: 'hard' });
    at(5_000);
    t.shown('match');
    t.hidden('match', -1);
    at(19_600);
    t.shown('match');
    t.shown('match');
    expect(only('page_hidden')[0]![1]).toMatchObject({ mode: 'quick', tile_pct: 50, match_sec: 61 });
    expect(only('page_back')).toEqual([['page_back', { screen: 'match', away_sec: 15, match_sec: 61, sec: 20 }]]);
  });

  it('menu_click: the entrance, the screen and the session, a bounded number of times', () => {
    const { t, only, at } = tele();
    at(3_000);
    t.menu('daily', 'menu', 4);
    for (let i = 0; i < 100; i++) t.menu('quick', 'menu', 4);
    expect(only('menu_click')[0]).toEqual(['menu_click', { target: 'daily', screen: 'menu', session: 4, sec: 3 }]);
    expect(only('menu_click').length).toBe(MAX_MENU);
  });

  it('sends at most MATCH_CAP events while a match is open, its start and end always', () => {
    const { t, sent } = tele();
    t.start(levelTag({ kind: 'quick' }), () => 0);
    for (let i = 0; i < 200; i++) t.stalePause('host', 1);
    t.end('won', 'razed');
    expect(sent.length).toBe(MATCH_CAP + 2);
    expect(sent.at(-1)![0]).toBe('match_end');
    // the budget is the match's: outside one, and in the next, events go again
    t.stalePause('ad', 1);
    expect(sent.at(-1)![0]).toBe('pause_stale');
  });

  it('first_flip and first_win: a new player firsts, through the milestones', () => {
    const { t, sent } = tele();
    const save = { ...freshSave(), sessions: 1 };
    t.milestones = new Milestones(save, () => {}, (n, d) => void sent.push([n, d]));
    // no match open (a replay, the demo): nothing
    t.flipped();
    t.start(levelTag({ kind: 'stage', id: 0 }, true), () => 9);
    t.flipped();
    t.flipped();
    save.wins = 1;
    t.end('won', 'razed');
    t.start(levelTag({ kind: 'stage', id: 1 }), () => 9);
    save.wins = 2;
    t.end('won', 'razed');
    expect(sent.filter(([n]) => n.startsWith('first_'))).toEqual([
      ['first_flip', { world: 'tutorial', level: '1-1', match_sec: 9, sec: 0, session: 1 }],
      ['first_win', { world: 'tutorial', level: '1-1', mode: 'campaign', duration_sec: 9, session: 1, matches: 1 }],
    ]);
  });
});
