// The whole way of a building's level (docs/meta/core.md 2): said by the city, compiled into the
// loadout, launched by the game's own launcher, and there on the engine's board: the castle's hp, the
// guard's, the barracks and the towers beside it, the gold in hand, the tower's blow, the income, every
// troop's hp. The matches the build stays out of are exactly the ones they were.

import { describe, expect, it } from 'vitest';
import { Engine } from '../../../sim/engine';
import { hexX, hexY, MID_ROW } from '../../../sim/hex';
import { BUILD, GUARD, TEAM_BLUE, TEAM_RED, UNIT_KEYS, UNITS } from '../../../sim/rules';
import { makeConfig } from '../../../sim/setup';
import { pctOf } from '../../../sim/sidePower';
import { DAY, metaRig } from '../../../test/metaRig';
import { matchConfig, type MatchKind } from '../../campaignUi';
import type { Game } from '../../game';
import { MatchLaunch } from '../../matchLaunch';
import type { SystemMakers } from '../core/metaRegistry';
import { BUILD_LV_MAX, BUILDINGS, type Building } from '../core/metaState';
import type { MetaSystem } from '../core/metaSystem';
import { CitySystem } from './city';
import { gainOf, milestones } from './gains';

const QUICK: MatchKind = { kind: 'quick' };
const LEVELS = Array.from({ length: BUILD_LV_MAX }, (_, i) => i + 1);
const pct = (add: number): number => Math.round(100 + add);

function rig(level?: number, makers: SystemMakers = {}) {
  const r = metaRig({ level, makers: { ...makers, city: (h) => new CitySystem(h) } });
  const g = { save: r.save, hub: r.hub, match: QUICK, state: 'menu', beginMatch: () => {} };
  const launch = new MatchLaunch(g as unknown as Game);
  const set = (b: Building, lv: number) => void (r.save.meta.build[BUILDINGS.indexOf(b)] = lv);
  const config = (m: MatchKind, tutorial = false) => launch.config(m, 77, tutorial);
  return Object.assign(r, { config, set, play: () => new Engine(config(QUICK)) });
}
/** An engine of a quick match with `b` alone at `lv`. */
function board(b: Building, lv: number): Engine {
  const r = rig();
  r.set(b, lv);
  return r.play();
}
const own = (e: Engine, type: string, team = TEAM_BLUE) => e.blds.filter((x) => x.team === team && x.type === type);
const plain = rig().play();

describe('every level of every building is in the match', () => {
  it('castle: its hp, and the guard\'s', () => {
    for (const lv of LEVELS) {
      const e = board('castle', lv), { level, step } = gainOf('castle', lv);
      expect([lv, own(e, 'base')[0]!.maxhp, own(e, 'base')[0]!.hp]).toEqual([lv, ...Array<number>(2).fill(Math.trunc((BUILD.base.hp * pct(level)) / 100))]);
      expect(e.guards[TEAM_BLUE]!.maxhp).toBe(pctOf(GUARD.hp, pct(step)));
    }
  });

  it('gold mine: the income, and the gold in hand', () => {
    for (const lv of LEVELS) {
      const e = board('mine', lv), { level, step } = gainOf('mine', lv);
      expect([lv, e.config.blue.income, e.team[TEAM_BLUE]!.gold]).toEqual([lv, pct(level), plain.team[TEAM_BLUE]!.gold + step]);
    }
  });

  it('watchtower: the towers\' blow, and the towers that stand', () => {
    for (const lv of LEVELS) {
      const e = board('tower', lv), { level, step } = gainOf('tower', lv);
      expect([lv, own(e, 'tower').length]).toEqual([lv, step]);
      const built = e.addBuilding(TEAM_BLUE, 'tower', e.tiles.findIndex((t) => !t.obst && !t.bld), null);
      let dealt = 0;
      for (let i = 0; i < 100; i++) dealt += e.power.towerBlow(built);
      expect([lv, dealt]).toEqual([lv, BUILD.tower.dmg! * pct(level)]);
    }
  });

  it('barracks: every troop\'s hp, and the barracks that stands', () => {
    for (const lv of LEVELS) {
      const e = board('barracks', lv), { level, step } = gainOf('barracks', lv);
      for (const k of UNIT_KEYS) expect([lv, k, e.spawnUnit(TEAM_BLUE, k, hexX(6, MID_ROW), hexY(MID_ROW), 0).maxhp]).toEqual([lv, k, pctOf(UNITS[k].hp, pct(level))]);
      expect([lv, own(e, 'barracks').map((x) => x.rarity)]).toEqual([lv, step < 0 ? [] : [step]]);
    }
  });

  it('is the player\'s alone: the rival has what it always had', () => {
    const r = rig();
    for (const b of BUILDINGS) r.set(b, BUILD_LV_MAX);
    const e = r.play();
    expect(e.config.red).toEqual(plain.config.red);
    expect(e.blds.filter((b) => b.team === TEAM_RED).map((b) => [b.type, b.maxhp])).toEqual(plain.blds.filter((b) => b.team === TEAM_RED).map((b) => [b.type, b.maxhp]));
  });
});

describe('what the page says of a level', () => {
  /** The engine's own percent of what `b` raises, once the match is set up. */
  const inMatch = (e: Engine, b: Building): number => {
    const { castle, income, tower, unitHp } = e.config.blue;
    return { castle, mine: income, tower: tower ?? 100, barracks: unitHp?.[0] ?? 100 }[b];
  };
  // another system whose shares are fractions too, so that the two are rounded together
  const other: SystemMakers = { talent: () => ({ id: 'talent', contribute: (_, d) => void d.all(0.3).more('income', 0.3).more('castle', 0.3).more('tower', 0.3) }) as MetaSystem };

  it.each([['alone', {}], ['on top of what else the player has', other]] as const)('is what the match has, %s', (_, makers) => {
    for (const b of BUILDINGS) {
      const r = rig(undefined, makers), city = r.hub.registry.get('city'), without = inMatch(r.play(), b);
      for (const lv of LEVELS) {
        r.set(b, lv);
        expect([b, lv, city.played(b)]).toEqual([b, lv, inMatch(r.play(), b) - without]);
      }
    }
  });

  it('the next level that counts is the first the match can tell from this one', () => {
    for (const b of BUILDINGS) {
      const r = rig(), city = r.hub.registry.get('city');
      const has = LEVELS.map((lv) => (r.set(b, lv), inMatch(r.play(), b) - 100));
      for (const lv of LEVELS) {
        r.set(b, lv);
        const i = has.findIndex((n, k) => k >= lv && n !== has[lv - 1]);
        expect([b, lv, city.nextPlayed(b)]).toEqual([b, lv, i < 0 ? null : { at: i + 1, percent: has[i] }]);
      }
    }
  });
});

describe('a level bought', () => {
  it.each(BUILDINGS)('%s: the level that reaches a milestone brings it to the next match', (b) => {
    const { at } = milestones(b).at(-1)!, r = rig(), city = r.hub.registry.get('city');
    r.set(b, at - 1);
    const before = r.config(QUICK), step = city.next(b)!;
    r.hub.wallet.grant([{ k: 'plans', n: step.plans }, { k: 'crowns', n: step.crowns }], 'test');
    expect(city.upgrade(b)).toBe(true);
    const after = r.config(QUICK);
    expect(after).not.toEqual(before);
    expect(new Engine(after).hash()).not.toBe(new Engine(before).hash());
  });

  it('what it brought stands a match through: played to its end, twice the same', () => {
    const r = rig();
    for (const b of BUILDINGS) r.set(b, BUILD_LV_MAX);
    const run = (): [number, number] => {
      const e = new Engine({ ...r.config(QUICK), aiBlue: true });
      while (!e.result && e.tick < 20000) e.step([]);
      expect(e.result).toBeTruthy();
      return [e.tick, e.hash()];
    };
    expect(run()).toEqual(run());
  }, 180000);
});

describe('the matches the build stays out of', () => {
  const top = (r: ReturnType<typeof rig>) => BUILDINGS.forEach((b) => r.set(b, BUILD_LV_MAX));
  const day: MatchKind = { kind: 'daily', day: Math.floor(Date.now() / DAY) };

  it.each([['the daily challenge', day, false], ['the tutorial', { kind: 'stage', id: 0 } as MatchKind, true]] as const)('%s is the one it was', (_, m, tutorial) => {
    const r = rig(), std = r.config(m, tutorial), hash = new Engine(std).hash();
    top(r);
    expect(makeConfig(r.config(m, tutorial))).toEqual(makeConfig(std));
    expect(new Engine(r.config(m, tutorial)).hash()).toBe(hash);
  });

  it('an online match asks for no build', () => {
    const r = rig();
    top(r);
    expect(r.hub.loadout.compile(r.save, 'online')).toEqual({});
    expect(r.hub.loadout.compile(r.save, 'quick')).not.toEqual({});
  });

  it('with the system off a quick match is the one it was', () => {
    const r = rig(0);
    top(r);
    expect(makeConfig(r.config(QUICK))).toEqual(makeConfig(matchConfig(QUICK, r.save, 77)));
  });
});
