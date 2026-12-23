// The fair modes seen from the far end, with the real systems of all five phases and a save that has
// everything they can give: the tutorial, the daily challenge and an online match get, field by
// field, the config an untouched save gets. (matchLaunch.engine.test.ts asks the same of made-up
// systems; here a system that finds its own way round the loadout would show.)

import { describe, expect, it } from 'vitest';
import { makeConfig, onlineConfig } from '../sim/setup';
import { DAY, metaRig, NOON } from '../test/metaRig';
import { fullSave } from '../test/fullSave';
import type { MatchKind } from './campaignUi';
import type { Game } from './game';
import { MatchLaunch } from './matchLaunch';
import { META_LEVEL_MAX } from './meta/core/metaGate';
import { usesLoadout, type MetaMode } from './meta/core/metaMode';
import { Power } from './meta/core/power';
import { freshSave, type Save } from './save';

const SEEDS = [1, 77, 20811];

function launch(save: Save) {
  const { hub } = metaRig({ save });
  const g = { save, hub, match: { kind: 'quick' } as MatchKind, state: 'menu', beginMatch: () => undefined };
  return { hub, config: (m: MatchKind, seed: number, tutorial = false) => makeConfig(new MatchLaunch(g as unknown as Game).config(m, seed, tutorial)) };
}

describe('a save with everything, and the matches that are the same for everybody', () => {
  it('is one that every system of the build adds to, up to the last phase\'s', () => {
    const { hub } = launch(fullSave());
    const from = hub.registry.get('commander').powerParts().map((p) => p.id);
    expect(from).toEqual(expect.arrayContaining(['units', 'city', 'relics', 'talent', 'ascend', 'gear', 'mounts', 'skins']));
    expect(hub.power()).toBeGreaterThan(2 * Power.STANDARD);
  });

  it('a quick match does take the build, so the next ones would show it', () => {
    const full = launch(fullSave()).config({ kind: 'quick' }, 77), none = launch(freshSave()).config({ kind: 'quick' }, 77);
    const differ = Object.keys(full.blue).filter((k) => JSON.stringify(full.blue[k as keyof typeof full.blue]) !== JSON.stringify(none.blue[k as keyof typeof none.blue]));
    expect(differ).toEqual(expect.arrayContaining(['unitHp', 'unitAtk', 'castle', 'income', 'relic', 'relicLv', 'trait', 'lead', 'raze', 'guard', 'tower']));
  });

  it('the daily challenge', () => {
    const day: MatchKind = { kind: 'daily', day: Math.floor(NOON / DAY) };
    for (const seed of SEEDS) expect(launch(fullSave()).config(day, seed)).toEqual(launch(freshSave()).config(day, seed));
  });

  it('the tutorial', () => {
    // the campaign's own record stays: how the stage was played before sets its luck (luckModel.ts),
    // as it did before there was a build
    const bare = fullSave();
    bare.meta = freshSave().meta;
    for (const seed of SEEDS) {
      const full = launch(fullSave()).config({ kind: 'stage', id: 0 }, seed, true);
      expect(full).toEqual(launch(bare).config({ kind: 'stage', id: 0 }, seed, true));
    }
  });

  it('an online match: nothing of a save goes into it, and no phase\'s loadout is asked for', () => {
    const save = fullSave();
    for (let level = 0; level <= META_LEVEL_MAX; level++) expect(metaRig({ save, level }).hub.loadout.compile(save, 'online')).toEqual({});
    for (const seed of SEEDS) expect(onlineConfig(seed)).toEqual(makeConfig({ seed }));
    for (const m of ['tutorial', 'daily', 'online'] satisfies MetaMode[]) expect(usesLoadout(m)).toBe(false);
  });
});
