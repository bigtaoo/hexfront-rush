// The player's luck tier (luckModel.ts, D169): read off the save, kind to a losing streak, off
// where everyone must get the same odds.

import { describe, expect, it } from 'vitest';
import { LUCK_MAX } from '../sim/rules';
import type { MatchKind } from './campaignUi';
import { matchConfig } from './campaignUi';
import { HARD_CAP, LuckModel, NEWBIE, QUIT_MIN, RETURN_DAYS, SLUMP_MAX } from './luckModel';
import { freshSave, type Save } from './save';

const DAY = 20400;
const stage: MatchKind = { kind: 'stage', id: 5 };
const vet = (o: Partial<Save> = {}): Save => ({ ...freshSave(), tutorialDone: true, wins: 10, losses: 10, lastDay: DAY, ...o });
const tier = (s: Save, m: MatchKind = stage) => LuckModel.tier(s, m, DAY);

describe('the luck tier', () => {
  it('one loss is noise; each one after it is a tier, up to LUCK_MAX', () => {
    expect(tier(vet())).toBe(0);
    expect(tier(vet({ slump: 1 }))).toBe(0);
    expect(tier(vet({ slump: 2 }))).toBe(1);
    expect(tier(vet({ slump: 3 }))).toBe(2);
    expect(tier(vet({ slump: SLUMP_MAX }))).toBe(3);
    expect(tier(vet({ slump: SLUMP_MAX, fastLoss: true }))).toBe(LUCK_MAX);
  });

  it('a rout counts a tier more', () => {
    expect(tier(vet({ slump: 1, fastLoss: true }))).toBe(1);
    expect(tier(vet({ slump: 2, fastLoss: true }))).toBe(2);
  });

  it('a new player and one back after a break get tier 1 at least', () => {
    expect(tier({ ...freshSave(), tutorialDone: true })).toBe(1);
    expect(tier(vet({ wins: 1, losses: 0, draws: NEWBIE - 2 }))).toBe(1);
    expect(tier(vet({ lastDay: DAY - RETURN_DAYS }))).toBe(1);
    expect(tier(vet({ lastDay: DAY - RETURN_DAYS + 1 }))).toBe(0);
    expect(tier(vet({ lastDay: DAY - 10, slump: 4 }))).toBe(3);
  });

  it('capped on Hard, off for the daily and the tutorial', () => {
    expect(tier(vet({ slump: 4, fastLoss: true }), { kind: 'stage', id: 5, hard: true })).toBe(HARD_CAP);
    expect(tier(vet({ slump: 4 }), { kind: 'daily', day: DAY })).toBe(-1);
    expect(tier({ ...freshSave() }, { kind: 'stage', id: 0 })).toBe(-1);
    expect(tier({ ...freshSave(), tutorialDone: true }, { kind: 'stage', id: 0 })).toBe(1);
  });

  it('reaches the match config as the player’s side; the rival never gets any', () => {
    const c = matchConfig(stage, vet({ slump: 3 }), 1, DAY);
    expect(c.blue?.luck).toBe(2);
    expect(c.red?.luck ?? -1).toBe(-1);
    expect(matchConfig({ kind: 'quick' }, vet({ slump: 3 }), 1, DAY).blue?.luck).toBe(2);
    expect(matchConfig({ kind: 'daily', day: DAY }, vet({ slump: 3 }), 1, DAY).blue?.luck).toBe(-1);
  });
});

describe('noting a result', () => {
  it('a loss adds one, a win takes two, two wins in a row wipe it', () => {
    const s = vet();
    for (let k = 0; k < 6; k++) LuckModel.note(s, 'lost', false, DAY);
    expect(s.slump).toBe(SLUMP_MAX);
    LuckModel.note(s, 'won', false, DAY);
    expect([s.slump, s.winRun]).toEqual([SLUMP_MAX - 2, 1]);
    LuckModel.note(s, 'won', false, DAY);
    expect([s.slump, s.winRun]).toEqual([0, 2]);
    LuckModel.note(s, 'lost', false, DAY);
    expect([s.slump, s.winRun]).toEqual([1, 0]);
  });

  it('a draw breaks a win run and leaves the slump; a rout is remembered for one match', () => {
    const s = vet({ slump: 2, winRun: 1 });
    LuckModel.note(s, 'draw', false, DAY);
    expect([s.slump, s.winRun, s.fastLoss]).toEqual([2, 0, false]);
    LuckModel.note(s, 'lost', true, DAY + 1);
    expect([s.slump, s.fastLoss, s.lastDay]).toEqual([3, true, DAY + 1]);
    LuckModel.note(s, 'won', false, DAY + 1);
    expect(s.fastLoss).toBe(false);
  });
});

describe('leaving a match', () => {
  it('counts as a loss once it ran QUIT_MIN seconds with luck, never without', () => {
    const s = vet({ slump: 1 });
    expect(LuckModel.quit(s, 0, QUIT_MIN - 1, DAY)).toBe(false);
    expect(LuckModel.quit(s, -1, 300, DAY)).toBe(false);
    expect(s.slump).toBe(1);
    expect(LuckModel.quit(s, 1, QUIT_MIN, DAY)).toBe(true);
    expect([s.slump, s.winRun, s.fastLoss, s.lastDay]).toEqual([2, 0, false, DAY]);
  });
});
