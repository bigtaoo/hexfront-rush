// The first match's tutorial (tutorial.ts): where the hand points on the tutorial's own map, that
// the steps go in the first chapter's order (mine, then barracks), that each moves on when the
// player does what it asks and not on a clock, and that every step's lesson is up long enough to be
// read. The regression this file was first written for: a barracks built before its step opened met
// that step on its first frame, so the game's central lesson showed for one frame. MIN_READ answers
// it, and 'leaves the barracks lesson up long enough to read' pins it by setting built.barracks
// itself -- not through the map, which is why that test held when the generator's groves changed
// under seed 2 (D102).

import { describe, expect, it } from 'vitest';
import { cardCost } from '../sim/economy';
import { Engine } from '../sim/engine';
import { hexDist } from '../sim/hex';
import { baseTile } from '../sim/map';
import { OFFER_LIST, PHASE_PLAY, TEAM_BLUE } from '../sim/rules';
import type { Game } from './game';
import en from '../shared/lang/en';
import { freshSave, type Save } from './save';
import { Telemetry } from './telemetry';
import { HINT_MINE } from './hints';
import { FIGHT_WAIT, MIN_READ, STEP_GIVE_UP, Tutorial, TUTORIAL_SEED } from './tutorial';

/** The tutorial's own match, played to the moment the player may tap. */
function tutorialEngine(): Engine {
  const e = new Engine({ seed: TUTORIAL_SEED, aiBlue: false, aiRed: false });
  while (e.phase !== PHASE_PLAY) e.step([]);
  return e;
}

/** Everything a Tutorial touches, and a count of the saves it asked for; holding a tutorial at
 *  `step`, or none (null), that has already waited out the fight banner unless `wait` says. */
function fake(e: Engine, step: number | null, save: Save = freshSave(), wait = 0) {
  const g = {
    eng: e,
    save,
    tut: null as Tutorial | null,
    localTeam: TEAM_BLUE,
    renderer: { hint: null as string | null, guide: null as unknown, goal: null as unknown },
    saves: 0,
    persist(): void {
      g.saves++;
    },
    /** The telemetry events it sent, by name, and their data. */
    sent: [] as string[],
    data: [] as Record<string, unknown>[],
    tele: new Telemetry((name, d) => {
      g.sent.push(name);
      g.data.push(d);
    }),
  };
  const game = g as typeof g & Game;
  if (step !== null) game.tut = new Tutorial(game, step, wait);
  return game;
}

/** A tutorial at `step` on `e`, for where its hand points. */
const guide = (e: Engine, step: number): Tutorial => new Tutorial(fake(e, null), step);

/** One frame of the tutorial `g` holds, if it still holds one. */
const tick = (g: Game, dt: number): void => g.tut?.update(dt);

describe('where the hand points', () => {
  it('points at the gold mine first, one the player can pay for', () => {
    // the order chtip_greenfield gives: mines first, then barracks
    const e = tutorialEngine();
    const t = guide(e, 0).target();
    expect(t).not.toBeNull();
    const oi = e.team[TEAM_BLUE]!.offers[e.tiles.indexOf(t!)]!;
    expect(OFFER_LIST[oi]!.kind).toBe('mine');
    expect(cardCost(oi)).toBeLessThanOrEqual(e.team[TEAM_BLUE]!.gold);
  });

  it('points at a barracks in step 1', () => {
    const e = tutorialEngine();
    const bar = guide(e, 1).target()!;
    expect(OFFER_LIST[e.team[TEAM_BLUE]!.offers[e.tiles.indexOf(bar)]!]!.kind).toBe('barracks');
  });

  it('in step 2 marks the event and taps the card that starts the way to it, never the event', () => {
    // the event sits out in the open: a tap on it does nothing, and the hand used to tap it (D142)
    const e = tutorialEngine();
    const tm = e.team[TEAM_BLUE]!;
    const goal = guide(e, 2).goal()!;
    expect(goal.event).toBeTruthy();
    expect(tm.offers[goal.i]).toBeLessThan(0);
    const tap = guide(e, 2).target()!;
    expect(tap).not.toBe(goal);
    expect(tm.offers[tap.i]).toBeGreaterThanOrEqual(0);
    // of every card the player could flip, it is the one nearest the event
    const d = (t: { x: number; y: number }) => (t.x - goal.x) ** 2 + (t.y - goal.y) ** 2;
    for (const t of e.tiles) {
      const oi = tm.offers[t.i]!;
      if (oi >= 0 && !t.bld && cardCost(oi) <= tm.gold) expect(d(t)).toBeGreaterThanOrEqual(d(tap));
    }
    expect(guide(e, 1).goal()).toBeNull();
  });

  it('taps nothing the player cannot pay for, in any step', () => {
    const e = tutorialEngine();
    e.team[TEAM_BLUE]!.gold = 15; // below the cheapest card
    for (const step of [0, 1, 2]) expect(guide(e, step).target(), `step ${step}`).toBeNull();
    // the goal is a place, not a tap: it stays marked
    expect(guide(e, 2).goal()).not.toBeNull();
  });

  it('has nothing to point at past the last step', () => {
    expect(guide(tutorialEngine(), 3).target()).toBeNull();
  });
});

/** `secs` of frames. */
const run = (g: Game, secs: number): void => {
  for (let i = 0; i < Math.round(secs * 60) && g.tut; i++) tick(g, 1 / 60);
};

describe('the steps', () => {
  it('asks for the mine, then the barracks, each moving on when it is built', () => {
    const e = tutorialEngine();
    const g = fake(e, 0);
    const tut = g.tut!;
    const b = e.team[TEAM_BLUE]!.built;
    run(g, 1);
    expect(g.renderer.hint).toBe(en.tip_mine);
    // waiting is not doing: the mine step stays as long as no card is flipped
    run(g, 60);
    expect(tut.step).toBe(0);
    b.mine = 1;
    run(g, MIN_READ + 0.1);
    expect(tut.step).toBe(1);
    // the mine has been taught: its first-time hint is not said again after the tutorial
    expect(g.save.hints & HINT_MINE).toBe(HINT_MINE);
    expect(g.renderer.hint).toBe(en.tip_barracks);
    run(g, 10);
    expect(tut.step).toBe(1);
    b.barracks = 1;
    run(g, MIN_READ + 0.1);
    expect(tut.step).toBe(2);
    run(g, 1 / 60);
    // both done as asked: the next steps' events say so
    const of = (name: string) => g.data.filter((_, i) => g.sent[i] === name);
    expect(of('tutorial_step').map((d) => d.prev_done)).toEqual([undefined, true, true]);
    // and each step's end says so on its own (D202)
    expect(of('tutorial_step_end').map((d) => d.how)).toEqual(['done', 'done']);
  });

  it('leaves the barracks lesson up long enough to read, even when it is already built', () => {
    const e = tutorialEngine();
    const g = fake(e, 0);
    const tut = g.tut!;
    // the player built the barracks before the mine: building the mine meets step 0 and step 1 at once
    e.team[TEAM_BLUE]!.built.barracks = 1;
    run(g, 1);
    e.team[TEAM_BLUE]!.built.mine = 1;
    while (tut.step === 0) tick(g, 1 / 60);
    let secs = 0;
    while (tut.step === 1 && secs < 30) {
      tick(g, 1 / 60);
      secs += 1 / 60;
      expect(g.renderer.hint).toBe(en.tip_barracks);
    }
    expect(secs).toBeGreaterThan(MIN_READ);
  });

  it('gives way to a player who builds other things, not to a clock alone', () => {
    const e = tutorialEngine();
    const g = fake(e, 1);
    const tut = g.tut!;
    run(g, STEP_GIVE_UP[1] + 5);
    expect(tut.step).toBe(1);
    // flipping a mystery is playing, just not as told: the line steps aside after its time
    e.team[TEAM_BLUE]!.built.mystery = 1;
    tick(g, 1 / 60);
    expect(tut.step).toBe(2);
  });

  it('keeps the barracks lesson for a player who built the mine as told and then waits', () => {
    const e = tutorialEngine();
    const g = fake(e, 0);
    const tut = g.tut!;
    const b = e.team[TEAM_BLUE]!.built;
    b.mine = 1;
    run(g, MIN_READ + 0.1);
    expect(tut.step).toBe(1);
    // the mine was step 0's card, not one flipped in this step: waiting here is not playing
    run(g, STEP_GIVE_UP[1] + 5);
    expect(tut.step).toBe(1);
    expect(g.renderer.hint).toBe(en.tip_barracks);
    // a card of their own in this step, though, and the line steps aside
    b.tower = 1;
    tick(g, 1 / 60);
    expect(tut.step).toBe(2);
  });

  it('moves on from the event step with the next card flipped', () => {
    const e = tutorialEngine();
    const g = fake(e, 2);
    const tut = g.tut!;
    run(g, 1);
    expect(g.renderer.hint).toBe(en.tip_event);
    expect(g.renderer.goal).not.toBeNull();
    run(g, 5);
    expect(tut.step).toBe(2);
    e.team[TEAM_BLUE]!.built.mine = 1;
    tick(g, 1 / 60);
    expect(tut.step).toBe(3);
  });

  it('does not hold the last steps for ever', () => {
    const e = tutorialEngine();
    const g = fake(e, 2);
    run(g, STEP_GIVE_UP[2] + 0.1);
    expect(g.tut!.step).toBe(3);
    run(g, STEP_GIVE_UP[3] + 0.1);
    expect(g.tut).toBeNull();
    // the telemetry tells a step that gave way from one that was done
    expect(g.data[1]).toMatchObject({ step_index: 2, how: 'gave_way' });
    expect(g.data[2]).toMatchObject({ step_index: 3, prev_done: false });
    expect(g.data[4]).toMatchObject({ how: 'steps', last_done: false });
  });

  it('is done for good after the last step, and says so in the save', () => {
    const e = tutorialEngine();
    const g = fake(e, 3);
    run(g, 1);
    expect(g.tut).not.toBeNull();
    e.team[TEAM_BLUE]!.built.mine = 1;
    run(g, MIN_READ);
    expect(g.tut).toBeNull();
    expect(g.save.tutorialDone).toBe(true);
    expect(g.saves).toBe(1);
    expect(g.sent).toEqual(['tutorial_step', 'tutorial_step_end', 'tutorial_completed']);
    expect(g.data[2]).toMatchObject({ how: 'steps', last_done: true, steps_done: 1 });
    expect(g.renderer.hint).toBeNull();
    expect(g.renderer.guide).toBeNull();
    expect(g.renderer.goal).toBeNull();
  });

  it('says nothing before the match has begun', () => {
    const e = new Engine({ seed: TUTORIAL_SEED, aiBlue: false, aiRed: false });
    const g = fake(e, 0);
    const tut = g.tut!;
    tick(g, 1);
    expect(g.renderer.hint).toBeNull();
    expect(tut.t).toBe(0);
  });

  it('waits for the fight banner before its first line and hand, and only at its start', () => {
    const e = tutorialEngine();
    const g = fake(e, 0, freshSave(), FIGHT_WAIT);
    const tut = g.tut!;
    // a fresh tutorial waits by itself; one picked up later does not
    expect(new Tutorial(g, 0).wait).toBe(FIGHT_WAIT);
    expect(new Tutorial(g, 1).wait).toBe(0);
    run(g, FIGHT_WAIT - 0.1);
    expect(g.renderer.hint).toBeNull();
    expect(g.renderer.guide).toBeNull();
    // the step has not opened: no tutorial_step yet, and its clock has not started
    expect(g.sent).not.toContain('tutorial_step');
    expect(tut.t).toBe(0);
    run(g, 0.2);
    expect(g.renderer.hint).toBe(en.tip_mine);
    expect(g.renderer.guide).not.toBeNull();
    expect(g.sent).toContain('tutorial_step');
  });

  it("waits on the banners' clock: at the sim's pace, not the frame's", () => {
    const e = tutorialEngine();
    const g = fake(e, 0, freshSave(), FIGHT_WAIT);
    const tut = g.tut!;
    // at double pace (the dev speed switch) the banner is gone in half the time, and so is the wait
    for (let i = 0; i < Math.round((FIGHT_WAIT / 2 + 0.05) * 60); i++) tut.update(1 / 60, 2);
    expect(tut.wait).toBeLessThanOrEqual(0);
    tut.update(1 / 60, 2);
    expect(g.renderer.hint).toBe(en.tip_mine);
  });
});

describe('the tutorial map and step 2 (D166)', () => {
  it('no map event stands where the first two steps’ cards could take it from beside', () => {
    // a card flipped next to an event takes it (D166). Steps 0 and 1 point at cards on the
    // castle's ring, so an event within two tiles of the castle could be gone before step 2 is
    // there to teach it -- and with every event gone the step counts itself skipped.
    const e = new Engine({ seed: TUTORIAL_SEED, aiBlue: false, aiRed: false });
    const home = e.tiles[baseTile(TEAM_BLUE)]!;
    const near = e.tiles.filter((t) => t.event && hexDist(t.c, t.r, home.c, home.r) <= 2);
    expect(near).toEqual([]);
  });
});
