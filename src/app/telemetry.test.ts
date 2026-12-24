import { describe, expect, it } from 'vitest';
import type { TrackData } from '../platform/types';
import { stageAt } from './campaign';
import { freshSave } from './save';
import { BEFORE_COUNT, countSession, GAME_VERSION, levelTag, matchFacts, matchStars, MAX_HIDDEN, ONLINE_TAG, Telemetry } from './telemetry';

function tele() {
  const sent: [string, TrackData][] = [];
  let now = 0;
  const t = new Telemetry((n, d) => void sent.push([n, d]), () => now);
  // the events named (match_start, tutorial_step_end and the like go out around them: funnel.test.ts)
  const only = (...names: string[]) => sent.filter(([n]) => names.includes(n));
  return { t, sent, only, at: (ms: number) => void (now = ms) };
}

describe('levelTag', () => {
  it('names the world and the stage, the tutorial apart', () => {
    expect(levelTag({ kind: 'stage', id: 0 }, true)).toEqual({ world: 'tutorial', level: '1-1' });
    expect(levelTag({ kind: 'stage', id: 9 })).toEqual({ world: 'campaign', level: '2-3' });
    expect(levelTag({ kind: 'stage', id: 9, hard: true })).toEqual({ world: 'hard', level: '2-3' });
    expect(levelTag({ kind: 'daily', day: 20400 })).toEqual({ world: 'daily', level: '0' });
    // the platform's level messages keep D155's '0' for a quick match; its difficulty is a fact
    expect(levelTag({ kind: 'quick' })).toEqual({ world: 'quick', level: '0' });
    expect(levelTag({ kind: 'arena' })).toEqual({ world: 'arena', level: '0' });
    expect(levelTag({ kind: 'exped', step: 4 })).toEqual({ world: 'exped', level: '5' });
    expect(levelTag({ kind: 'elite', id: 0 })).toEqual({ world: 'elite', level: '1' });
  });
});

describe('Telemetry', () => {
  it('sends the meta game\'s events with the version, in a match and out of one', () => {
    const { t, sent } = tele();
    t.who = () => ({});
    t.metaEvent('spend', { to: 'unit_up', crowns: 30 });
    expect(sent).toEqual([['spend', { to: 'unit_up', crowns: 30, game_version: GAME_VERSION }]]);
  });

  it('ends a match once, with how it went and how long it took', () => {
    const { t, only } = tele();
    let secs = 0;
    const tag = levelTag({ kind: 'stage', id: 2 });
    expect(t.start(tag, () => secs)).toBe(tag);
    secs = 95;
    expect(t.end('won', 'razed')).toBe(tag);
    expect(t.end('lost', 'time')).toBeUndefined();
    t.quit();
    expect(only('match_end')).toEqual([['match_end', { world: 'campaign', level: '1-3', outcome: 'won', reason: 'razed', duration_sec: 95, game_version: GAME_VERSION, stars: 0, mode: 'campaign', difficulty: 'normal', chapter: 1, stage: 3 }]]);
  });

  it("says the opening hold's seconds for a match that has one, and nothing for one that does not", () => {
    const { t, only } = tele();
    const tag = levelTag({ kind: 'stage', id: 0 }, true);
    t.start(tag, () => 70, {}, () => 0, () => 20);
    t.quit();
    t.start(tag, () => 70);
    t.quit();
    const sent = only('match_end');
    expect(sent.map(([, d]) => [d.duration_sec, d.hold_sec])).toEqual([[70, 20], [70, undefined]]);
    expect('hold_sec' in sent[1]![1]).toBe(false);
  });

  it('says what a solo match was: its stars, the head start, the rival as played, the player', () => {
    const { t, only } = tele();
    const sent = only;
    const m = { kind: 'stage', id: 4 } as const;
    const save = { ...freshSave(), lossStage: 4, lossRun: 3, sessions: 6, firstDay: 20400 };
    const config = { seed: 1, red: { skill: 2, income: 70 }, blue: { luck: 2 } };
    const facts = matchFacts(m, save, config, true, 20403.5 * 86400000);
    expect(facts).toEqual({ head_start: true, rival_skill: 2, rival_income: 70, relief: 2, luck: 2, session: 6, days: 3 });
    let secs = 0;
    const stats = { taken: () => 99, eventsTotal: 1 };
    t.start(levelTag(m), () => secs, facts, matchStars(m, stats, 0, () => secs));
    secs = 60;
    t.note({ luck_help: 2 });
    t.end('won', 'razed');
    // won, every event taken, under par: all three; and what luck did on the way
    expect(sent('match_end')[0]![1]).toMatchObject({ outcome: 'won', stars: 3, head_start: true, relief: 2, luck: 2, luck_help: 2, session: 6, days: 3 });
    // lost, or left before the end: none (a goal only counts with the win)
    t.start(levelTag(m), () => secs, facts, matchStars(m, stats, 0, () => secs));
    t.end('lost', 'razed');
    t.start(levelTag(m), () => secs, facts, matchStars(m, stats, 0, () => secs));
    t.quit();
    expect(sent('match_end').map(([, d]) => d.stars)).toEqual([3, 0, 0]);
    // a quick match has no stars to earn
    t.start(levelTag({ kind: 'quick' }), () => secs, facts, matchStars({ kind: 'quick' }, stats, 0, () => secs));
    t.end('won', 'razed');
    expect(sent('match_end').at(-1)![1].stars).toBe(0);
    expect(stageAt(4).par).toBeGreaterThan(60);
  });

  it('counts the sessions and keeps the first day', () => {
    const save = freshSave();
    countSession(save, 20400 * 86400000);
    countSession(save, 20402 * 86400000);
    expect([save.sessions, save.firstDay]).toEqual([2, 20400]);
    // a player from before the count (a save with play and no session) is not a new one: days -1
    const old = { ...freshSave(), wins: 3, tutorialDone: true };
    countSession(old, 20400 * 86400000);
    countSession(old, 20402 * 86400000);
    expect([old.sessions, old.firstDay]).toEqual([2, BEFORE_COUNT]);
    expect(matchFacts({ kind: 'stage', id: 2 }, old, { seed: 1 }, false, 20402 * 86400000)).toMatchObject({ session: 2, days: -1 });
    // and a new player who played on their first day is still new the next time
    countSession(save, 20403 * 86400000);
    expect(save.firstDay).toBe(20400);
    // nothing about the player before the first session
    expect(matchFacts({ kind: 'quick' }, freshSave(), { seed: 1 }, false)).toMatchObject({ session: 0, days: 0, relief: 0, difficulty: 'normal' });
    expect(matchFacts({ kind: 'quick' }, { ...freshSave(), skirmish: 3 }, { seed: 1 }, false)).toMatchObject({ difficulty: 'brutal' });
    // a stage has no difficulty field (its stage says it)
    expect(matchFacts({ kind: 'stage', id: 1 }, freshSave(), { seed: 1 }, false)).not.toHaveProperty('difficulty');
  });

  it('says when a brief was opened and left without playing, and for how long', () => {
    const { t, only, at } = tele();
    const tag = levelTag({ kind: 'stage', id: 3 });
    t.briefOpen(tag);
    at(7400);
    t.briefBack();
    t.briefBack();
    // a brief that led to a match was not left
    t.briefOpen(tag);
    t.start(tag, () => 0);
    t.briefBack();
    expect(only('brief_open', 'brief_back').map(([n, d]) => [n, d.level, d.sec_on_brief])).toEqual([
      ['brief_open', '1-4', undefined],
      ['brief_back', '1-4', 7],
      ['brief_open', '1-4', undefined],
    ]);
  });

  it('counts a match left before its end as quit: to the menu, or a restart', () => {
    const { t, only } = tele();
    t.start(ONLINE_TAG, () => 12);
    t.quit();
    t.start(levelTag({ kind: 'quick' }), () => 40);
    t.start(levelTag({ kind: 'quick' }), () => 0);
    t.quit('fault');
    expect(only('match_end').map(([n, d]) => [n, d.world, d.outcome, d.reason, d.duration_sec])).toEqual([
      ['match_end', 'online', 'quit', 'menu', 12],
      ['match_end', 'quick', 'quit', 'restart', 40],
      ['match_end', 'quick', 'quit', 'fault', 0],
    ]);
  });

  it('sends each tutorial step once as it first shows, and the end once', () => {
    const { t, only } = tele();
    const sent = () => only('tutorial_step', 'tutorial_completed');
    let secs = 0;
    t.start(levelTag({ kind: 'stage', id: 0 }, true), () => secs);
    t.tutorial(0);
    t.tutorial(0);
    secs = 7;
    t.stepEnd(true);
    t.tutorial(1);
    t.tutorialDone('match_end');
    t.tutorialDone('steps');
    expect(sent()).toEqual([
      ['tutorial_step', { step_index: 0, step_id: 'mine', match_sec: 0 }],
      ['tutorial_step', { step_index: 1, step_id: 'barracks', match_sec: 7, prev_done: true }],
      ['tutorial_completed', { how: 'match_end', last_step: 1, match_sec: 7, steps_done: 1, wall_sec: 0 }],
    ]);
    // the tutorial played again (left before its end): its steps go out again
    t.start(levelTag({ kind: 'stage', id: 0 }, true), () => 0);
    t.tutorial(0);
    expect(sent().at(-1)).toEqual(['tutorial_step', { step_index: 0, step_id: 'mine', match_sec: 0 }]);
  });

  it('tells a skipped tutorial step from one done or given way', () => {
    const { t, only } = tele();
    t.start(levelTag({ kind: 'stage', id: 0 }, true), () => 0);
    t.tutorial(2);
    t.stepEnd('skipped');
    t.tutorial(3);
    t.stepEnd('skipped');
    t.tutorialDone('steps');
    const sent = only('tutorial_step', 'tutorial_completed');
    expect(sent.at(-2)).toEqual(['tutorial_step', { step_index: 3, step_id: 'win', match_sec: 0, prev_skipped: true }]);
    expect(sent.at(-1)).toEqual(['tutorial_completed', { how: 'steps', last_step: 3, match_sec: 0, last_skipped: true, steps_done: 0, wall_sec: 0 }]);
  });

  it('sends the first tap alone, with its screen and second', () => {
    const { t, sent, at } = tele();
    at(4600);
    t.tap('menu');
    t.tap('match');
    expect(sent).toEqual([['first_tap', { screen: 'menu', sec: 5 }]]);
  });

  it('says where the page was when it went to the background, a bounded number of times', () => {
    const { t, only, at } = tele();
    at(30_000);
    t.hidden('menu', -1);
    t.shown('menu');
    t.start(levelTag({ kind: 'stage', id: 0 }, true), () => 33);
    t.hidden('match', 2);
    expect(only('page_hidden')).toEqual([
      ['page_hidden', { screen: 'menu', world: 'none', level: '0', match_sec: -1, tutorial_step: -1, tapped: false, sec: 30, page: '', panel: '' }],
      ['page_hidden', { screen: 'match', world: 'tutorial', level: '1-1', mode: 'campaign', match_sec: 33, tutorial_step: 2, tapped: false, sec: 30, page: '', panel: '' }],
    ]);
    // a second hide without the page coming back in between is the same absence
    t.hidden('match', 2);
    expect(only('page_hidden').length).toBe(2);
    for (let i = 0; i < 40; i++) {
      t.shown('menu');
      t.hidden('menu', -1);
    }
    expect(only('page_hidden').length).toBe(MAX_HIDDEN);
  });
});
