// The other end of the road matchLaunch.test.ts begins: what the build comes to is in the
// EngineConfig, number by number, and nowhere it does not belong. Needs the engine that reads the
// loadout's fields (v43, META-DEV-PLAN.md 4.3); on an older one, which drops them, it is skipped.

import { describe, expect, it } from 'vitest';
import { ENGINE_VERSION } from '../sim/rules';
import { makeConfig, parseConfig } from '../sim/setup';
import { DAY, grownSave, metaRig } from '../test/metaRig';
import { matchConfig, type MatchKind } from './campaignUi';
import type { Game } from './game';
import { MatchLaunch } from './matchLaunch';
import type { LoadoutDraft } from './meta/core/loadoutDraft';
import type { MetaRival } from './meta/core/metaRival';
import { Power } from './meta/core/power';
import { RivalLoadout } from './meta/core/rivalLoadout';

const SEED = 77;

function rig(add: (d: LoadoutDraft) => void) {
  const save = grownSave();
  const { hub } = metaRig({ save, makers: { units: () => ({ id: 'units', contribute: (_, d) => add(d) }) } });
  const g = { save, hub, match: { kind: 'quick' } as MatchKind, state: 'menu', beginMatch: (m?: MatchKind) => void (g.match = m ?? g.match) };
  return { g, save, hub, launch: new MatchLaunch(g as unknown as Game) };
}

describe.skipIf(ENGINE_VERSION < 43)('the loadout in the engine\'s config', () => {
  it('every number of the build arrives as it was compiled, at the channel\'s bounds too', () => {
    const some = (d: LoadoutDraft): void => void d.unit(3, 24, 18).more('tower', 30).more('guard', 50).more('raze', 15).relic(2, 4);
    const most = (d: LoadoutDraft): void => void d.all(9999).more('tower', 9999).more('guard', 9999).more('raze', 9999);
    for (const add of [some, most]) {
      const r = rig(add), side = r.hub.loadout.compile(r.save, 'quick');
      const c = makeConfig(r.launch.config({ kind: 'quick' }, SEED, false));
      expect(c.blue).toMatchObject(side);
      // a replay of it is read back, whole
      expect(parseConfig(JSON.parse(JSON.stringify(c)))).toEqual(c);
    }
  });

  it('a rival made for a power is the one the engine gets', () => {
    const r = rig(() => undefined);
    for (const [style, power] of [[0, 1000], [1, 1280], [3, 1700], [4, 2600]] as const) {
      const side = RivalLoadout.forPower(power, style, 5);
      const rival: MetaRival = { ...side, name: 'Ada', frame: 0, commander: 1, power: Power.of(side), tier: 0 };
      r.launch.meta({ kind: 'arena' }, rival);
      const c = makeConfig(r.launch.config(r.g.match, SEED, false));
      expect(c.red).toMatchObject(side);
      expect(Object.keys(c.red)).not.toContain('name');
      expect(Power.of(c.red)).toBe(rival.power);
    }
  });

  it('a build of nothing, the tutorial and the daily challenge give the config there always was', () => {
    const day: MatchKind = { kind: 'daily', day: Math.floor(Date.now() / DAY) };
    const strong = rig((d) => void d.all(80).more('raze', 40)), none = rig(() => undefined);
    const was = (m: MatchKind) => makeConfig(matchConfig(m, strong.save, SEED));
    expect(makeConfig(strong.launch.config(day, SEED, false))).toEqual(was(day));
    expect(makeConfig(strong.launch.config({ kind: 'stage', id: 0 }, SEED, true))).toEqual(was({ kind: 'stage', id: 0 }));
    expect(makeConfig(none.launch.config({ kind: 'quick' }, SEED, false))).toEqual(was({ kind: 'quick' }));
  });
});
