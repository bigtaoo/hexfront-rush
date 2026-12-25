// First-time hints (hints.ts): which one is due when, and that one is only ever marked as said
// after it has been up for its whole time — a hint cut short by the end of the match comes back.
// The first stage keeps to the tutorial's lessons, and the relief's line is said, not kept.

import { describe, expect, it } from 'vitest';
import { Engine } from '../sim/engine';
import { TICK_RATE } from '../sim/fixed';
import { OFFER_LIST, PHASE_PLAY, TEAM_BLUE } from '../sim/rules';
import { fmtTime, type MatchKind } from './campaignUi';
import type { Game } from './game';
import { HINT_MINE, HINT_MYSTERY, HINT_TIME, Hints } from './hints';
import en from '../shared/lang/en';
import { freshSave, type Save } from './save';

/** The time limit's hint as an English player reads it. */
const timeHint = (e: Engine): string => en.hint_time.replace('{t}', fmtTime(Math.round(e.limitAt / TICK_RATE)));

function playing(): Engine {
  const e = new Engine({ seed: 7, aiBlue: false, aiRed: false });
  while (e.phase !== PHASE_PLAY) e.step([]);
  return e;
}

/** Everything Hints.update touches. */
function fake(e: Engine, save: Save = freshSave(), match: MatchKind = { kind: 'quick' }) {
  const g = {
    eng: e,
    save,
    match,
    tut: null as unknown,
    mode: 'solo',
    state: 'match',
    localTeam: TEAM_BLUE,
    renderer: { hint: null as string | null },
    saves: 0,
    persist(): void {
      g.saves++;
    },
  };
  return g as typeof g & Game;
}

/** `secs` of frames. */
const run = (h: Hints, g: Game, secs: number): void => {
  for (let i = 0; i < Math.round(secs * 60); i++) h.update(g, 1 / 60);
};

describe('which hint is due', () => {
  it('starts with the gold mine: one is on offer around the castle and none is built', () => {
    const e = playing();
    const me = e.team[TEAM_BLUE]!;
    expect(me.built.mine).toBe(0);
    expect(me.offers.some((oi) => oi >= 0 && OFFER_LIST[oi]!.kind === 'mine')).toBe(true);
    const g = fake(e);
    const h = new Hints();
    h.update(g, 1 / 60);
    expect(g.renderer.hint).toBe(en.hint_mine);
  });

  it('skips the mine once one stands, and the time limit waits for the match to get going', () => {
    const e = playing();
    e.team[TEAM_BLUE]!.built.mine = 1;
    const g = fake(e, { ...freshSave(), hints: HINT_MYSTERY });
    const h = new Hints();
    h.update(g, 1 / 60);
    expect(g.renderer.hint).toBeNull();
    e.playT = 15 * TICK_RATE;
    h.update(g, 1 / 60);
    expect(g.renderer.hint).toBe(timeHint(e));
  });

  it('keeps the time limit to itself once half the match is gone', () => {
    const e = playing();
    e.team[TEAM_BLUE]!.built.mine = 1;
    const g = fake(e, { ...freshSave(), hints: HINT_MYSTERY });
    const h = new Hints();
    e.playT = Math.ceil(e.limitAt / 2);
    h.update(g, 1 / 60);
    expect(g.renderer.hint).toBeNull();
  });

  it('says nothing outside a solo match that is running', () => {
    const e = playing();
    const h = new Hints();
    for (const g of [fake(e), fake(e), fake(e)]) {
      (g as { mode: string }).mode = 'online';
      h.update(g, 1 / 60);
      expect(g.renderer.hint).toBeNull();
    }
    const tut = fake(e);
    (tut as { tut: unknown }).tut = { step: 0, t: 0 };
    h.update(tut, 1 / 60);
    expect(tut.renderer.hint).toBeNull();
  });
});

describe('a hint is said once', () => {
  it('is kept in the save only once it has been up for its whole time', () => {
    const e = playing();
    const g = fake(e);
    const h = new Hints();
    run(h, g, 3);
    expect(g.renderer.hint).toBe(en.hint_mine);
    expect(g.save.hints & HINT_MINE).toBe(0);
    run(h, g, 4);
    expect(g.save.hints & HINT_MINE).toBe(HINT_MINE);
    expect(g.renderer.hint).toBeNull();
  });

  it('comes back when the match ended before it could be read', () => {
    const e = playing();
    const save = freshSave();
    const first = fake(e, save);
    const h = new Hints();
    run(h, first, 3);
    expect(first.renderer.hint).toBe(en.hint_mine);
    // the match ends mid-hint
    (first as { state: string }).state = 'result';
    h.update(first, 1 / 60);
    expect(first.renderer.hint).toBeNull();
    expect(save.hints).toBe(0);
    // the next match says it again
    const next = fake(playing(), save);
    const h2 = new Hints();
    h2.update(next, 1 / 60);
    expect(next.renderer.hint).toBe(en.hint_mine);
  });

  it('leaves a pause between two hints, and never repeats one', () => {
    const e = playing();
    const g = fake(e, { ...freshSave(), hints: HINT_MYSTERY });
    const h = new Hints();
    e.playT = 15 * TICK_RATE;
    run(h, g, 7);
    expect(g.save.hints & HINT_MINE).toBe(HINT_MINE);
    expect(g.renderer.hint).toBeNull();
    run(h, g, 2);
    expect(g.renderer.hint).toBeNull();
    run(h, g, 2);
    expect(g.renderer.hint).toBe(timeHint(e));
    run(h, g, 7);
    expect(g.save.hints & HINT_TIME).toBe(HINT_TIME);
    // both are in the save now: a fresh match says neither again
    const again = fake(playing(), g.save);
    again.eng.playT = 15 * TICK_RATE;
    run(new Hints(), again, 4);
    expect(again.renderer.hint).toBeNull();
  });
});

describe('the first minutes', () => {
  it("keeps the first stage to the tutorial's lessons: no time limit, no mystery card", () => {
    const e = playing();
    e.team[TEAM_BLUE]!.built.mine = 1;
    const g = fake(e, freshSave(), { kind: 'stage', id: 0 });
    const h = new Hints();
    e.playT = 15 * TICK_RATE;
    run(h, g, 30);
    expect(g.renderer.hint).toBeNull();
    expect(g.save.hints).toBe(0);
    // the next stage says them
    const next = fake(e, g.save, { kind: 'stage', id: 1 });
    run(new Hints(), next, 1);
    expect(next.renderer.hint).toBe(timeHint(e));
  });

  it("waits a moment after the tutorial's last line", () => {
    const e = playing();
    const g = fake(e);
    const h = new Hints();
    (g as { tut: unknown }).tut = { step: 3, t: 0 };
    h.update(g, 1 / 60);
    (g as { tut: unknown }).tut = null;
    run(h, g, 2);
    expect(g.renderer.hint).toBeNull();
    run(h, g, 1.5);
    expect(g.renderer.hint).toBe(en.hint_mine);
  });

  it('says first that the rival was eased, every such match, without keeping it', () => {
    const e = playing();
    const save = { ...freshSave(), lossStage: 3, lossRun: 2 };
    const g = fake(e, save, { kind: 'stage', id: 3 });
    const h = new Hints();
    h.update(g, 1 / 60);
    expect(g.renderer.hint).toBe(en.hint_relief);
    run(h, g, 7);
    expect(save.hints).toBe(0);
    // once a match: next comes the mine
    run(h, g, 4);
    expect(g.renderer.hint).toBe(en.hint_mine);
    // the next match says it again
    const again = fake(playing(), save, { kind: 'stage', id: 3 });
    run(new Hints(), again, 1);
    expect(again.renderer.hint).toBe(en.hint_relief);
    // not on another stage, nor before the second loss
    const other = fake(playing(), save, { kind: 'stage', id: 4 });
    run(new Hints(), other, 0.1);
    expect(other.renderer.hint).toBe(en.hint_mine);
    const one = fake(playing(), { ...freshSave(), lossStage: 3, lossRun: 1 }, { kind: 'stage', id: 3 });
    run(new Hints(), one, 0.1);
    expect(one.renderer.hint).toBe(en.hint_mine);
  });
});
