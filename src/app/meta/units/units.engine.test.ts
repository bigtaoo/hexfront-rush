// The whole way of a level (docs/meta/core.md 2): bought in the wallet, said by the system, compiled
// into the loadout, launched by the game's own launcher, and there in the engine: the troop's hp, and
// the hp its blows take. The matches the build stays out of are exactly the ones they were.

import { describe, expect, it } from 'vitest';
import { hexX, hexY, MID_ROW } from '../../../sim/hex';
import { Engine } from '../../../sim/engine';
import { TEAM_BLUE, TEAM_RED, UNIT_KEYS, UNITS, type UnitKey } from '../../../sim/rules';
import { makeConfig } from '../../../sim/setup';
import { pctOf } from '../../../sim/sidePower';
import { DAY, metaRig } from '../../../test/metaRig';
import { matchConfig, type MatchKind } from '../../campaignUi';
import type { Game } from '../../game';
import { MatchLaunch } from '../../matchLaunch';
import { UNITS_ECONOMY as E } from '../core/economy/units';
import { UnitsSystem } from './units';

const OGRE = UNIT_KEYS.indexOf('ogre');

function rig(level?: number) {
  const r = metaRig({ level, makers: { units: (h) => new UnitsSystem(h), ascend: () => ({ id: 'ascend' }) } });
  const g = { save: r.save, hub: r.hub, match: { kind: 'quick' } as MatchKind, state: 'menu', beginMatch: () => {} };
  const launch = new MatchLaunch(g as unknown as Game);
  return Object.assign(r, { config: (m: MatchKind, tutorial = false) => launch.config(m, 77, tutorial) });
}

/** The ogre taken up `n` levels, each one paid for. */
function raise(r: ReturnType<typeof rig>, n: number): void {
  for (let i = 0; i < n; i++) {
    const step = r.hub.registry.get('units').next(OGRE)!;
    r.hub.wallet.grant([{ k: 'card', id: OGRE, n: step.cards }, { k: 'crowns', n: step.crowns }], 'test');
    expect(r.hub.registry.get('units').upgrade(OGRE)).toBe(true);
  }
}

const spawn = (e: Engine, team: number, k: UnitKey, c = 6) => e.spawnUnit(team, k, hexX(c, MID_ROW), hexY(MID_ROW), 0);

/** What `n` blows of a new ogre of `team` take from a wall of hp, by the engine's own damage. */
function blows(e: Engine, team: number, n: number): number {
  const by = spawn(e, team, 'ogre'), on = spawn(e, team === TEAM_BLUE ? TEAM_RED : TEAM_BLUE, 'colossus', 7);
  on.hp = on.maxhp = 1e6;
  for (let i = 0; i < n; i++) e.combat.damage(on, e.power.unitBlow(by), team, 1);
  return 1e6 - on.hp;
}

describe('a troop\'s level in a match', () => {
  it('one level: the power goes up, the config says so, the engine plays it', () => {
    const r = rig(), was = r.hub.power();
    raise(r, 1);
    expect(r.hub.power()).toBeGreaterThan(was);
    const e = new Engine(r.config({ kind: 'quick' })), up = (pct: number) => UNIT_KEYS.map((k) => (k === 'ogre' ? 100 + pct : 100));
    expect(e.config.blue.unitHp).toEqual(up(E.hp));
    expect(e.config.blue.unitAtk).toEqual(up(E.atk));
    expect(spawn(e, TEAM_BLUE, 'ogre').maxhp).toBe(pctOf(UNITS.ogre.hp, 100 + E.hp));
    expect(blows(e, TEAM_BLUE, 100)).toBe(UNITS.ogre.dmg * (100 + E.atk));
  });

  it('the player\'s ogre only: not another troop, not the rival\'s ogre', () => {
    const r = rig();
    raise(r, 5);
    const e = new Engine(r.config({ kind: 'quick' })), std = new Engine(rig().config({ kind: 'quick' }));
    expect(spawn(e, TEAM_BLUE, 'shield').maxhp).toBe(UNITS.shield.hp);
    expect(spawn(e, TEAM_RED, 'ogre').maxhp).toBe(spawn(std, TEAM_RED, 'ogre').maxhp);
    expect(blows(e, TEAM_RED, 100)).toBe(blows(std, TEAM_RED, 100));
  });

  it('is in the troops the barracks really turn out, a whole match long', () => {
    const r = rig();
    r.save.meta.unitLv = UNIT_KEYS.map(() => 11);
    const e = new Engine({ ...r.config({ kind: 'quick' }), aiBlue: true });
    let seen = 0;
    for (let t = 0; t < 4000; t++) {
      e.step([]);
      for (const u of e.units) {
        if (u.team !== TEAM_BLUE || !(u.type in UNITS)) continue;
        seen++;
        expect(u.maxhp).toBe(pctOf(UNITS[u.type as UnitKey].hp, 100 + E.hp * 10));
      }
    }
    expect(seen).toBeGreaterThan(0);
  });
});

describe('the matches the build stays out of', () => {
  const day: MatchKind = { kind: 'daily', day: Math.floor(Date.now() / DAY) };

  it.each([['the daily challenge', day, false], ['the tutorial', { kind: 'stage', id: 0 } as MatchKind, true]] as const)('%s is the one it was', (_, m, tutorial) => {
    const r = rig(), std = makeConfig(r.config(m, tutorial));
    raise(r, 6);
    expect(makeConfig(r.config(m, tutorial))).toEqual(std);
    expect(std.blue.unitHp).toEqual(makeConfig(matchConfig(m, r.save, 77)).blue.unitHp);
  });

  it('an online match asks for no build', () => {
    const r = rig();
    raise(r, 6);
    expect(r.hub.loadout.compile(r.save, 'online')).toEqual({});
  });

  it('with the system off a quick match is the one it was', () => {
    const r = rig(0);
    r.save.meta.unitLv = UNIT_KEYS.map(() => 15);
    const m: MatchKind = { kind: 'quick' };
    expect(makeConfig(r.config(m))).toEqual(makeConfig(matchConfig(m, r.save, 77)));
  });
});
