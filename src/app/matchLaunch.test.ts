// What a match is played with: exactly what it always was with the meta game off and in the
// matches the build does not count in, and the build and the rival where they do.

import { describe, expect, it, vi } from 'vitest';
import { generateMap } from '../sim/map';
import { makeConfig } from '../sim/setup';
import { DAY, grownSave, metaRig } from '../test/metaRig';
import { arenaGround, arenaTheme } from '../view/arenaGround';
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
  const opened: string[] = [], home = { up: true, open: async (id: string) => (opened.push(id), home.up) };
  const g = { save, hub, meta: { home }, match: { kind: 'quick' } as MatchKind, state: 'menu', beginMatch: (m?: MatchKind) => void (g.match = m ?? g.match) };
  return { g, save, hub, home, opened, launch: new MatchLaunch(g as unknown as Game) };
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
  it('is played against the rival it brings, without luck', () => {
    const r = rig(5), m: MatchKind = { kind: 'arena' };
    r.launch.meta(m, RIVAL);
    expect(r.g.match).toBe(m);
    expect(r.launch.rival).toBe(RIVAL);
    const c = r.launch.config(r.g.match, 5, false);
    expect(c.red).toEqual({ style: 2, castle: 130, unitHp: [120] });
    expect(c.blue).toMatchObject({ luck: -1, castle: 150, gold: 80 });
  });

  it('the expedition meets its rival again by Play again', () => {
    const r = rig(5), m: MatchKind = { kind: 'exped', step: 3 };
    r.launch.meta(m, RIVAL);
    const { red } = r.launch.config(r.g.match, 5, false);
    r.launch.start();
    expect(r.launch.config(r.g.match, 6, false).red).toEqual(red);
  });

  it('the arena\'s Play again looks for another rival, and starts at once where no panel comes up', async () => {
    const r = rig(5), m: MatchKind = { kind: 'arena' }, begun = vi.spyOn(r.g, 'beginMatch');
    r.launch.meta(m, RIVAL);
    r.launch.config(m, 5, false);
    begun.mockClear();
    r.launch.start();
    await Promise.resolve();
    expect(r.opened).toEqual(['arena.match']);
    expect(begun).not.toHaveBeenCalled();
    r.home.up = false;
    r.launch.start();
    await vi.waitFor(() => expect(begun).toHaveBeenCalledWith(m));
    // begun again without the panels: not the one just met
    r.launch.config(m, 6, false);
    expect(r.launch.rival!.name).not.toBe(RIVAL.name);
  });

  it('an arena match is in the books from its start: the next match, of any kind, finds it lost', () => {
    const r = rig(5), { arena } = r.save.meta;
    r.launch.meta({ kind: 'arena' }, RIVAL);
    r.launch.config(r.g.match, 5, false);
    expect([arena.losses, r.save.meta.seen['arena.on']]).toEqual([0, 1]);
    r.launch.config({ kind: 'quick' }, 5, false);
    r.launch.config({ kind: 'quick' }, 6, false);
    expect([arena.losses, r.save.meta.seen['arena.on']]).toEqual([1, undefined]);
  });

  it('the arena\'s map is of the theme its big tier plays on, and says so in its seed', () => {
    for (let n = 0; n < 6; n++) {
      const r = rig(5);
      r.save.meta.arena.rank = n * 3;
      r.launch.meta({ kind: 'arena' }, RIVAL);
      const { seed } = r.launch.config(r.g.match, 5 + n, false);
      expect([arenaGround(seed!), generateMap(seed!).themeKey]).toEqual([n, arenaTheme(n)]);
    }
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
