// The opening hold (EngineConfig.hold, the tutorial's, DECISIONS.md "开局让步"): while it holds the
// rival stands still -- no AI move, no pay, no training -- and the match clock does not run; it ends
// when blue has a barracks or when it has held its seconds, whichever is first. Both sides' guards
// and blue's own economy go on. A config without it must play exactly as before (golden.test.ts
// pins that through the hashes); these tests pin what it does when it is there.

import { describe, expect, it } from 'vitest';
import { Engine } from './engine';
import { TICK_RATE } from './fixed';
import { PHASE_PLAY, TEAM_BLUE, TEAM_RED } from './rules';

const HOLD = 45;

/** The tutorial's match (1-1's setup), the AI playing red, at the moment the fight starts. */
function opening(hold = HOLD): Engine {
  const e = new Engine({ seed: 2, aiBlue: false, aiRed: true, blue: { gold: 110 }, red: { castle: 60, income: 90 }, hold });
  while (e.phase !== PHASE_PLAY) e.step([]);
  return e;
}

const flips = (e: Engine, team: number): number => {
  const b = e.team[team]!.built;
  return b.mine + b.tower + b.barracks + b.mystery;
};

const run = (e: Engine, secs: number): void => {
  for (let i = 0; i < secs * TICK_RATE; i++) e.step([]);
};

describe('the opening hold', () => {
  it('holds the rival and the clock while blue has no barracks', () => {
    const e = opening();
    const redGold = e.team[TEAM_RED]!.gold;
    const blueGold = e.team[TEAM_BLUE]!.gold;
    run(e, 20);
    expect(e.holding()).toBe(true);
    // the clock has not moved; the seconds of play have
    expect(e.elapsed()).toBe(0);
    expect(e.playedTicks()).toBe(20 * TICK_RATE);
    // red has flipped nothing, earned nothing and trained nothing
    expect(flips(e, TEAM_RED)).toBe(0);
    expect(e.team[TEAM_RED]!.gold).toBe(redGold);
    expect(e.units.some((u) => u.team === TEAM_RED)).toBe(false);
    // blue's castle pays as ever
    expect(e.team[TEAM_BLUE]!.gold).toBeGreaterThan(blueGold);
  });

  it('lets go at its time limit for a player who does nothing', () => {
    const e = opening();
    run(e, HOLD + 10);
    expect(e.holding()).toBe(false);
    expect(e.elapsed()).toBe(10 * TICK_RATE);
    expect(e.playedTicks()).toBe((HOLD + 10) * TICK_RATE);
    expect(flips(e, TEAM_RED)).toBeGreaterThan(0);
  });

  it('lets go as soon as blue has a barracks', () => {
    const e = opening();
    run(e, 5);
    e.team[TEAM_BLUE]!.built.barracks = 1;
    run(e, 10);
    expect(e.holding()).toBe(false);
    expect(e.elapsed()).toBe(10 * TICK_RATE);
    expect(flips(e, TEAM_RED)).toBeGreaterThan(0);
  });

  it('lets go for good as soon as blue has a unit from anywhere (a mystery squad, an event)', () => {
    const e = opening();
    run(e, 5);
    // what a mystery squad or an event's troops do (economy.ts): a unit with no barracks behind it
    const g = e.guards[TEAM_BLUE]!;
    const u = e.spawnUnit(TEAM_BLUE, 'militia', g.x, g.y - 600, 0);
    run(e, 1);
    expect(e.holding()).toBe(false);
    // the squad dying off does not freeze red again, and a snapshot keeps it that way
    u.alive = 0;
    run(e, 1);
    expect(e.holding()).toBe(false);
    const b = Engine.restore(JSON.parse(JSON.stringify(e.snapshot())));
    expect(b.holding()).toBe(false);
    run(e, 10);
    run(b, 10);
    expect(b.hash()).toBe(e.hash());
    expect(e.elapsed()).toBe(12 * TICK_RATE); // free from the first tick after the unit came
    expect(flips(e, TEAM_RED)).toBeGreaterThan(0);
  });

  it('is not there without the config field', () => {
    const e = opening(0);
    run(e, 10);
    expect(e.holding()).toBe(false);
    expect(e.elapsed()).toBe(10 * TICK_RATE);
    expect(e.playedTicks()).toBe(e.elapsed());
    expect('held' in e.stateOf()).toBe(false);
  });

  it('survives a snapshot: a restored match holds for what is left and plays on the same', () => {
    const a = opening();
    run(a, 30);
    const b = Engine.restore(JSON.parse(JSON.stringify(a.snapshot())));
    expect(b.hash()).toBe(a.hash());
    run(a, 30);
    run(b, 30);
    expect(b.elapsed()).toBe(15 * TICK_RATE);
    expect(b.hash()).toBe(a.hash());
  });
});
