// What a match is played with: exactly what it always was with the meta game off and in the
// matches the build does not count in, and the build and the rival where they do.

import { describe, expect, it } from 'vitest';
import { makeConfig } from '../sim/setup';
import { DAY, grownSave, metaRig } from '../test/metaRig';
import { matchConfig, type MatchKind } from './campaignUi';
import type { Game } from './game';
import { MatchLaunch } from './matchLaunch';
import type { MetaRival } from './meta/core/metaRival';
import type { SystemMakers } from './meta/core/metaRegistry';
import { freshSave } from './save';

const makers: SystemMakers = { units: () => ({ id: 'units', contribute: (_, d) => void d.all(12).more('castle', 50).gold(20) }) };
const today = Math.floor(Date.now() / DAY);
const OLD: readonly MatchKind[] = [{ kind: 'quick' }, { kind: 'daily', day: today }, ...[0, 4, 13, 27, 41].flatMap((id): MatchKind[] => [{ kind: 'stage', id }, { kind: 'stage', id, hard: true }])];
const RIVAL: MetaRival = { name: 'Ada', frame: 2, commander: 9, power: 1200, tier: 3, style: 2, castle: 130, unitHp: [120] };

function rig(level: number, save = grownSave()) {
  const { hub } = metaRig({ level, save, makers });
  const g = { save, hub, match: { kind: 'quick' } as MatchKind, state: 'menu', beginMatch: (m?: MatchKind) => void (g.match = m ?? g.match) };
  return { g, save, hub, launch: new MatchLaunch(g as unknown as Game) };
}

describe('a match\'s config', () => {
  it('with the meta game off is matchConfig\'s own, field by field, for any save', () => {
    const rich = grownSave(), lost = freshSave();
    Object.assign(rich.meta, { unitLv: rich.meta.unitLv.map(() => 15), build: [30, 30, 30, 30] });
    Object.assign(lost, { lossStage: 4, lossRun: 3, slump: 5, skirmish: 3 });
    for (const save of [freshSave(), rich, lost]) for (const m of OLD) for (const tutorial of [false, true]) {
      const got = rig(0, save).launch.config(m, 77, tutorial), was = matchConfig(m, save, 77);
      expect(JSON.stringify(got)).toBe(JSON.stringify(was));
      expect(makeConfig(got)).toEqual(makeConfig(was));
    }
  });

  it('with it on: the build in the campaign and the quick match, nothing in the tutorial and the daily challenge', () => {
    const r = rig(5);
    for (const m of OLD) {
      const got = r.launch.config(m, 77, false), was = matchConfig(m, r.save, 77);
      expect(got.red).toEqual(was.red);
      if (m.kind === 'daily') expect(got).toEqual(was);
      else expect((got.blue as MetaRival).unitHp![0]).toBe(112);
      expect(got.blue!.luck).toBe(was.blue!.luck);
      expect(r.launch.config(m, 77, true)).toEqual(was);
    }
  });

  it('the build goes on top of what a stage sets, not over it', () => {
    const r = rig(5);
    for (let id = 0; id < 42; id++) {
      const was = matchConfig({ kind: 'stage', id }, r.save, 1).blue!, got = r.launch.config({ kind: 'stage', id }, 1, false).blue!;
      expect(got.castle).toBe(Math.round(((was.castle ?? 100) * 150) / 100));
      expect(got.gold).toBe((was.gold ?? 60) + 20);
    }
  });
});

describe('a match of the meta game\'s own', () => {
  it('is played against the rival it brings, without luck, and again by Play again', () => {
    const r = rig(5), m: MatchKind = { kind: 'arena' };
    r.launch.meta(m, RIVAL);
    expect(r.g.match).toBe(m);
    expect(r.launch.rival).toBe(RIVAL);
    const c = r.launch.config(r.g.match, 5, false);
    expect(c.red).toEqual({ style: 2, castle: 130, unitHp: [120] });
    expect(c.blue).toMatchObject({ luck: -1, castle: 150, gold: 80 });
    r.launch.start();
    expect(r.launch.config(r.g.match, 6, false).red).toEqual(c.red);
  });

  it('another match does not inherit the rival', () => {
    const r = rig(5);
    r.launch.meta({ kind: 'arena' }, RIVAL);
    r.launch.start({ kind: 'quick' });
    expect(r.launch.rival).toBeNull();
    expect(r.launch.config({ kind: 'quick' }, 5, false).red).toEqual(matchConfig({ kind: 'quick' }, r.save, 5).red);
  });

  it('with a side of its own the loadout stays out: the expedition\'s worn castle', () => {
    const r = rig(5), m: MatchKind = { kind: 'exped', step: 3 };
    r.launch.meta(m, RIVAL, { castle: 40 });
    expect(r.launch.config(m, 5, false).blue).toEqual({ castle: 40, luck: -1 });
  });

  it('an elite stage keeps the player\'s luck', () => {
    const r = rig(5), m: MatchKind = { kind: 'elite', id: 1 };
    r.launch.meta(m, RIVAL);
    expect(r.launch.config(m, 5, false).blue!.luck).toBe(matchConfig(m, r.save, 5).blue!.luck);
  });
});
