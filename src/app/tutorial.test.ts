// The first match's tutorial (tutorial.ts): where the hand points on the tutorial's own map, and
// that every step's lesson is up long enough to be read. The regression this file was written for:
// the hand in step 0 points at the nearest card the player can pay for, and when that card is a
// barracks, building it used to meet step 1 on the frame step 1 opened, so the game's central
// lesson showed for one frame. MIN_READ answers it, and 'leaves the barracks lesson up long enough
// to read' pins it by setting built.barracks itself -- not through the map, which is why that test
// held when the generator's groves changed under seed 2 (D102) and the step-0 one did not.

import { describe, expect, it } from 'vitest';
import { cardCost } from '../sim/economy';
import { Engine } from '../sim/engine';
import { OFFER_LIST, PHASE_PLAY, TEAM_BLUE } from '../sim/rules';
import type { Game } from './game';
import en from './lang/en';
import { freshSave, type Save } from './save';
import { Telemetry } from './telemetry';
import { guideGoal, guideTarget, TUTORIAL_SEED, updateTutorial, type Tutorial } from './tutorial';

/** The tutorial's own match, played to the moment the player may tap. */
function tutorialEngine(): Engine {
  const e = new Engine({ seed: TUTORIAL_SEED, aiBlue: false, aiRed: false });
  while (e.phase !== PHASE_PLAY) e.step([]);
  return e;
}

/** Everything updateTutorial touches, and a count of the saves it asked for. */
function fake(e: Engine, tut: Tutorial | null, save: Save = freshSave()) {
  const g = {
    eng: e,
    save,
    tut,
    localTeam: TEAM_BLUE,
    renderer: { hint: null as string | null, guide: null as unknown, goal: null as unknown },
    saves: 0,
    persist(): void {
      g.saves++;
    },
    /** The telemetry events it sent, by name. */
    sent: [] as string[],
    tele: new Telemetry((name) => void g.sent.push(name)),
  };
  return g as typeof g & Game;
}

describe('where the hand points', () => {
  it('picks a card the player can pay for, around the castle', () => {
    const e = tutorialEngine();
    const t = guideTarget(e, TEAM_BLUE, 0);
    expect(t).not.toBeNull();
    const oi = e.team[TEAM_BLUE]!.offers[e.tiles.indexOf(t!)]!;
    expect(oi).toBeGreaterThanOrEqual(0);
    // Step 0 asks for ANY card (tutorial.ts), so what there is to pin here is the "affordable
    // first, then by distance" rule -- not which kind seed 2's map happens to put nearest the
    // castle. That was a barracks until D102 moved the groves and made it a mystery, and nothing
    // about the tutorial changed: the barracks it then asks for is pinned by the step-1 test
    // below, which is the one that has to hold.
    expect(cardCost(oi)).toBeLessThanOrEqual(e.team[TEAM_BLUE]!.gold);
  });

  it('points at a barracks in step 1', () => {
    const e = tutorialEngine();
    const bar = guideTarget(e, TEAM_BLUE, 1)!;
    expect(OFFER_LIST[e.team[TEAM_BLUE]!.offers[e.tiles.indexOf(bar)]!]!.kind).toBe('barracks');
  });

  it('in step 2 marks the event and taps the card that starts the way to it, never the event', () => {
    // the event sits out in the open: a tap on it does nothing, and the hand used to tap it (D142)
    const e = tutorialEngine();
    const tm = e.team[TEAM_BLUE]!;
    const goal = guideGoal(e, TEAM_BLUE, 2)!;
    expect(goal.event).toBeTruthy();
    expect(tm.offers[goal.i]).toBeLessThan(0);
    const tap = guideTarget(e, TEAM_BLUE, 2)!;
    expect(tap).not.toBe(goal);
    expect(tm.offers[tap.i]).toBeGreaterThanOrEqual(0);
    // of every card the player could flip, it is the one nearest the event
    const d = (t: { x: number; y: number }) => (t.x - goal.x) ** 2 + (t.y - goal.y) ** 2;
    for (const t of e.tiles) {
      const oi = tm.offers[t.i]!;
      if (oi >= 0 && !t.bld && cardCost(oi) <= tm.gold) expect(d(t)).toBeGreaterThanOrEqual(d(tap));
    }
    expect(guideGoal(e, TEAM_BLUE, 1)).toBeNull();
  });

  it('taps nothing the player cannot pay for, in any step', () => {
    const e = tutorialEngine();
    e.team[TEAM_BLUE]!.gold = 15; // below the cheapest card
    for (const step of [0, 1, 2]) expect(guideTarget(e, TEAM_BLUE, step), `step ${step}`).toBeNull();
    // the goal is a place, not a tap: it stays marked
    expect(guideGoal(e, TEAM_BLUE, 2)).not.toBeNull();
  });

  it('has nothing to point at past the last step', () => {
    expect(guideTarget(tutorialEngine(), TEAM_BLUE, 3)).toBeNull();
  });
});

describe('the steps', () => {
  it('leaves the barracks lesson up long enough to read, even when it is already built', () => {
    const e = tutorialEngine();
    const tut: Tutorial = { step: 0, t: 0 };
    const g = fake(e, tut);
    // the card the hand points at is a barracks: building it meets step 0 and step 1 at once
    e.team[TEAM_BLUE]!.built.barracks = 1;
    updateTutorial(g, 1 / 60);
    expect(tut.step).toBe(1);
    let secs = 0;
    while (tut.step === 1 && secs < 30) {
      updateTutorial(g, 1 / 60);
      secs += 1 / 60;
      expect(g.renderer.hint).toBe(en.tip_barracks);
    }
    expect(secs).toBeGreaterThan(3);
  });

  it('moves on from the barracks step on its own when nothing is built', () => {
    const e = tutorialEngine();
    const tut: Tutorial = { step: 1, t: 0 };
    const g = fake(e, tut);
    for (let i = 0; i < 17 * 60; i++) updateTutorial(g, 1 / 60);
    expect(tut.step).toBe(1);
    for (let i = 0; i < 2 * 60; i++) updateTutorial(g, 1 / 60);
    expect(tut.step).toBe(2);
  });

  it('is done for good after the last step, and says so in the save', () => {
    const e = tutorialEngine();
    const g = fake(e, { step: 3, t: 0 });
    for (let i = 0; i < 7 * 60 && g.tut; i++) updateTutorial(g, 1 / 60);
    expect(g.tut).toBeNull();
    expect(g.save.tutorialDone).toBe(true);
    expect(g.saves).toBe(1);
    expect(g.sent).toEqual(['tutorial_step', 'tutorial_completed']);
    expect(g.renderer.hint).toBeNull();
    expect(g.renderer.guide).toBeNull();
    expect(g.renderer.goal).toBeNull();
  });

  it('says nothing before the match has begun', () => {
    const e = new Engine({ seed: TUTORIAL_SEED, aiBlue: false, aiRed: false });
    const tut: Tutorial = { step: 0, t: 0 };
    const g = fake(e, tut);
    updateTutorial(g, 1);
    expect(g.renderer.hint).toBeNull();
    expect(tut.t).toBe(0);
  });
});
