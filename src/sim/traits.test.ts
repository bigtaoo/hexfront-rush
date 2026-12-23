// The ten troops' traits (D480) and the banner's squad (D481): what each does, that it does nothing
// on the other side or to another troop, and that a match with all of them is as deterministic as
// any. That a side without them plays the old match is v42.test.ts.

import { describe, expect, it } from 'vitest';
import { playMatch } from '../test/scriptedPlayer';
import { Engine } from './engine';
import { dist } from './fixed';
import { hexX, hexY, MID_ROW, TILE } from './hex';
import { baseTile } from './map';
import { Medic } from './medic';
import type { Replay } from './replay';
import { ReplayRun } from './replayRun';
import { parseReplay } from './replayShape';
import { ENGINE_VERSION, PHASE_PLAY, PROJ, TEAM_BLUE, TEAM_RED, UNIT_KEYS, UNITS, unitCap, type UnitKey } from './rules';
import { hasTraits, makeConfig, type SideLoadout } from './setup';
import { pctOf } from './sidePower';
import { BANNER_EVERY, bannerCount, bannerHp, TRAITS, traitStep } from './traits';
import type { Unit } from './types';

const MID = { x: hexX(6, MID_ROW), y: hexY(MID_ROW) };
const world = (blue: SideLoadout = {}, red: SideLoadout = {}) => new Engine({ seed: 31, aiBlue: false, aiRed: false, blue, red });
/** One troop's trait and no other. */
const only = (k: UnitKey, lv: number): SideLoadout => ({ trait: UNIT_KEYS.map((x) => (x === k ? lv : 0)) });
const put = (e: Engine, team: number, k: UnitKey, dx = 0, dy = 0): Unit => e.spawnUnit(team, k, MID.x + dx, MID.y + dy, 0);
const lost = (u: Unit): number => u.maxhp - u.hp;
/** Missiles in flight until they have all landed. */
const land = (e: Engine): void => {
  for (let i = 0; i < PROJ.life + 5 && e.projs.length; i++) e.projectiles.update();
};
const LEVELS = [1, 2, 3] as const;

describe('the tables', () => {
  it('a trait is 0 without a breakthrough and its own step after each', () => {
    for (const k of UNIT_KEYS) {
      expect([0, 1, 2, 3].map((lv) => traitStep(k, lv))).toEqual([0, ...TRAITS[k]]);
      const [a, b, c] = TRAITS[k];
      expect(Math.sign(b - a), k).toBe(Math.sign(c - b)); // each step the same way
      expect(a).not.toBe(b);
    }
  });

  it('every banner level gives more than the one before, up to the tenth', () => {
    expect([0, 1, 3, 4, 7, 10, 99].map(bannerCount)).toEqual([0, 3, 3, 4, 5, 6, 6]);
    for (let lv = 2; lv <= 10; lv++) expect(bannerCount(lv) * bannerHp(lv)).toBeGreaterThan(bannerCount(lv - 1) * bannerHp(lv - 1));
    expect([bannerHp(1), bannerHp(10), bannerHp(50)]).toEqual([100, 145, 145]);
  });
});

describe('each trait', () => {
  it.each(LEVELS)('militia at %i: every so many-th of a barracks brings one more, over the cap too', (lv) => {
    const e = world(only('militia', lv)), every = TRAITS.militia[lv - 1]!;
    const free = () => e.tiles.findIndex((t) => !t.obst && !t.bld && dist(t.x - MID.x, t.y - MID.y) < 3 * TILE);
    const b = e.addBuilding(TEAM_BLUE, 'barracks', free(), { unit: 'militia', rarity: 0 });
    const red = e.addBuilding(TEAM_RED, 'barracks', free(), { unit: 'militia', rarity: 0 });
    const train = (x: typeof b): number => {
      const was = e.units.length;
      b.spawnT = red.spawnT = 99;
      x.spawnT = 1;
      e.combat.updateBuildings();
      return e.units.length - was;
    };
    const want = Array.from({ length: 2 * every }, (_, i) => ((i + 1) % every ? 1 : 2));
    expect(want.map(() => train(b))).toEqual(want);
    expect(want.map(() => train(red))).toEqual(want.map(() => 1));
    expect('trained' in red).toBe(false);
    // at the last free place of the cap both still come, and then nobody does
    e.units = e.units.filter((u) => u.team !== TEAM_BLUE);
    while (e.units.filter((u) => u.team === TEAM_BLUE).length < unitCap(e.playT) - 1) put(e, TEAM_BLUE, 'shield');
    b.trained = every - 1;
    expect([train(b), train(b)]).toEqual([2, 0]);
  });

  it.each(LEVELS)('slinger at %i: the stone goes on to the nearest other enemy, once', (lv) => {
    const e = world(only('slinger', lv));
    const u = put(e, TEAM_BLUE, 'slinger', 0, 1500), a = put(e, TEAM_RED, 'colossus'), b = put(e, TEAM_RED, 'colossus', 900), c = put(e, TEAM_RED, 'colossus', 1700);
    const mate = put(e, TEAM_BLUE, 'colossus', -300);
    const dmg = UNITS.slinger.dmg, throws = 25;
    for (let i = 0; i < throws; i++) {
      e.traits.shot(u, a, e.combat.fire(u, a, dmg, 'stone', PROJ.unit, 0, 1));
      land(e);
    }
    // to the point over 25 stones: hundredths are saved up, never rounded away
    expect([lost(a), lost(b), lost(c), lost(mate)]).toEqual([throws * dmg, (throws * dmg * TRAITS.slinger[lv - 1]!) / 100, 0, 0]);
    // alone there is nobody to bounce to
    b.alive = c.alive = 0;
    e.traits.shot(u, a, e.combat.fire(u, a, dmg, 'stone', PROJ.unit, 0, 1));
    land(e);
    expect(lost(a)).toBe((throws + 1) * dmg);
  });

  it.each(LEVELS)('shield at %i: its first blows do nothing, however hard, and are seen', (lv) => {
    const e = world(only('shield', lv)), u = put(e, TEAM_BLUE, 'shield'), n = TRAITS.shield[lv - 1]!;
    e.events = [];
    for (let i = 0; i < n; i++) e.combat.damage(u, 150, TEAM_RED, 1);
    expect([lost(u), u.block]).toEqual([0, 0]);
    expect(e.events.filter((v) => v.type === 'hit' && v.kind === 'block').length).toBe(n);
    e.combat.damage(u, 7, TEAM_RED, 1);
    expect(lost(u)).toBe(7);
    expect('block' in put(e, TEAM_RED, 'shield')).toBe(false);
  });

  it.each(LEVELS)('bowman at %i: every so many-th shot is two arrows', (lv) => {
    const e = world(only('bowman', lv)), u = put(e, TEAM_BLUE, 'bowman', 0, 1500), a = put(e, TEAM_RED, 'colossus'), n = TRAITS.bowman[lv - 1]!;
    const flown = Array.from({ length: 2 * n }, () => {
      e.projs = [];
      e.traits.shot(u, a, e.combat.fire(u, a, 17, 'arrow', PROJ.unit, 0, 1));
      return e.projs.length;
    });
    expect(flown).toEqual(flown.map((_, i) => ((i + 1) % n ? 1 : 2)));
    expect(e.projs[0]!.x).not.toBe(e.projs[1]!.x);
    expect(e.projs[1]!.dmg).toBe(UNITS.bowman.dmg);
  });

  it.each(LEVELS)('healer at %i: a cast mends so many more hurt friends in reach, the most hurt first', (lv) => {
    const cast = (team: number): number[] => {
      const e = world(only('healer', lv)), u = put(e, team, 'healer');
      const hurt = [90, 80, 70, 60, 50].map((n, i) => {
        const f = put(e, team, 'ogre', 100 * i);
        f.hp -= n;
        return f;
      });
      const far = put(e, team, 'ogre', 4 * TILE);
      far.hp -= 200;
      u.cd = 0;
      new Medic(e).tend(u, UNITS.healer);
      expect([u.casts, lost(far)]).toEqual([UNITS.healer.casts - 1, 200]);
      expect(e.events.filter((v) => v.type === 'heal').length).toBe(hurt.filter((f, i) => lost(f) !== 90 - 10 * i).length);
      return hurt.map((f, i) => 90 - 10 * i - lost(f));
    };
    const h = UNITS.healer.heal;
    expect(cast(TEAM_BLUE)).toEqual([0, 1, 2, 3, 4].map((i) => (i <= TRAITS.healer[lv - 1]! ? h : 0)));
    expect(cast(TEAM_RED)).toEqual([h, 0, 0, 0, 0]);
  });

  it.each(LEVELS)('ogre at %i: the blow sweeps the enemy troops beside its target', (lv) => {
    const e = world(only('ogre', lv)), u = put(e, TEAM_BLUE, 'ogre', 0, 500);
    const a = put(e, TEAM_RED, 'colossus'), b = put(e, TEAM_RED, 'colossus', TILE - 50), far = put(e, TEAM_RED, 'colossus', -TILE - 50), mate = put(e, TEAM_BLUE, 'militia', 100);
    e.traits.sweep(u, a, 20);
    expect([a, b, far, mate].map(lost)).toEqual([0, pctOf(20, TRAITS.ogre[lv - 1]!), 0, 0]);
    // and in play, where the target takes the whole blow besides
    const f = world(only('ogre', lv));
    put(f, TEAM_BLUE, 'ogre', 0, 500);
    const t = put(f, TEAM_RED, 'colossus'), side = put(f, TEAM_RED, 'colossus', 500);
    for (let i = 0; i < 2 * UNITS.ogre.rate && !lost(t) && !lost(side); i++) f.troops.update();
    expect([lost(t), lost(side)].sort((x, y) => x - y)).toEqual([pctOf(UNITS.ogre.dmg, TRAITS.ogre[lv - 1]!), UNITS.ogre.dmg]);
  });

  it.each(LEVELS)('adept at %i: the orb bursts wider', (lv) => {
    const e = world(only('adept', lv)), r = UNITS.adept.splash;
    expect(e.traits.splash(put(e, TEAM_BLUE, 'adept'))).toBe(Math.trunc((r * (100 + TRAITS.adept[lv - 1]!)) / 100));
    expect(e.traits.splash(put(e, TEAM_RED, 'adept'))).toBe(r);
    expect(e.traits.splash(put(e, TEAM_BLUE, 'drake'))).toBe(UNITS.drake.splash);
  });

  it.each(LEVELS)('breaker at %i: a militia climbs out of the wreck', (lv) => {
    const e = world({ ...only('breaker', lv), unitHp: UNIT_KEYS.map(() => 200) }), u = put(e, TEAM_BLUE, 'breaker');
    e.combat.damage(put(e, TEAM_RED, 'breaker', 3 * TILE), 9999, TEAM_BLUE, 1);
    e.combat.damage(u, 9999, TEAM_RED, 1);
    e.troops.update();
    expect(e.units.map((x) => [x.team, x.type, x.maxhp, x.hp])).toEqual((() => {
      const hp = pctOf(2 * UNITS.militia.hp, TRAITS.breaker[lv - 1]!);
      return [[TEAM_BLUE, 'militia', Math.max(2 * UNITS.militia.hp, hp), hp]];
    })());
    e.troops.update();
    expect(e.units.length).toBe(1);
  });

  it.each(LEVELS)('colossus at %i: it falls on the enemies about it, by its side\'s damage', (lv) => {
    const e = world({ ...only('colossus', lv), unitAtk: UNIT_KEYS.map(() => 150) }), u = put(e, TEAM_BLUE, 'colossus');
    const near = put(e, TEAM_RED, 'colossus', 900), far = put(e, TEAM_RED, 'colossus', 2 * TILE), mate = put(e, TEAM_BLUE, 'colossus', -300);
    e.combat.damage(u, 9999, TEAM_RED, 1);
    e.troops.update();
    expect([near, far, mate].map(lost)).toEqual([pctOf(TRAITS.colossus[lv - 1]!, 150), 0, 0]);
  });

  it.each(LEVELS)('drake at %i: it gets up once', (lv) => {
    const e = world(only('drake', lv)), u = put(e, TEAM_BLUE, 'drake'), hp = pctOf(u.maxhp, TRAITS.drake[lv - 1]!);
    e.combat.damage(u, 9999, TEAM_RED, 1);
    expect([u.alive, u.hp, u.maxhp, u.risen]).toEqual([1, hp, Math.max(UNITS.drake.hp, hp), 1]);
    e.combat.damage(u, 9999, TEAM_RED, 1);
    expect(u.alive).toBe(0);
    const r = put(e, TEAM_RED, 'drake');
    e.combat.damage(r, 9999, TEAM_BLUE, 1);
    expect(r.alive).toBe(0);
  });

  it.each(LEVELS)('drake at %i: it gets up in flames, once, after the tick\'s blows', (lv) => {
    const e = world({ ...only('drake', lv), unitHp: UNIT_KEYS.map(() => 200) }), u = put(e, TEAM_BLUE, 'drake');
    const near = put(e, TEAM_RED, 'colossus', TILE), far = put(e, TEAM_RED, 'colossus', 5 * TILE), mate = put(e, TEAM_BLUE, 'militia', 300);
    e.combat.damage(u, 9999, TEAM_RED, 1);
    expect(lost(near)).toBe(0);
    e.traits.flames(u);
    expect([lost(near), lost(far), lost(mate), u.risen]).toEqual([Math.trunc(pctOf(2 * UNITS.drake.hp, TRAITS.drake[lv - 1]!) / 2), 0, 0, 2]);
    // the troops' own turn sets them off, and only the first time
    const f = world(only('drake', lv)), d = put(f, TEAM_BLUE, 'drake');
    f.combat.damage(d, 9999, TEAM_RED, 1);
    const fires = (): number => f.events.filter((v) => v.type === 'ring' && v.kind === 'fire').length;
    f.troops.update();
    f.troops.update();
    expect([fires(), d.risen]).toEqual([1, 2]);
  });
});

describe('the banner', () => {
  const start = (blue: SideLoadout, seed = 31): Engine => {
    const e = new Engine({ seed, aiBlue: false, aiRed: false, blue, red: {} });
    while (e.playT < BANNER_EVERY) {
      // nothing before the first full minute
      expect(e.units.length).toBe(0);
      e.step([]);
    }
    return e;
  };

  it.each([[1, 3], [4, 4], [10, 6], [100, 6]])('level %i: %i common troops of one kind beside the castle at the first minute', (relicLv, n) => {
    const e = start({ relic: 1, relicLv }), home = e.tiles[baseTile(TEAM_BLUE)]!;
    expect(e.units.map((u) => u.team)).toEqual(new Array<number>(n).fill(TEAM_BLUE));
    expect(new Set(e.units.map((u) => u.type)).size).toBe(1);
    for (const u of e.units) {
      expect(UNITS[u.type].rarity).toBe(0);
      expect([u.hp, u.maxhp]).toEqual(new Array<number>(2).fill(pctOf(UNITS[u.type].hp, bannerHp(relicLv))));
      expect(dist(u.x - home.x, u.y - home.y)).toBeLessThan(2 * TILE + 200);
    }
    expect(e.events.filter((v) => v.type === 'spawn').length).toBe(n);
  });

  it('stands on open ground on every map', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const e = start({ relic: 1, relicLv: 10 }, seed);
      expect(e.units.length).toBe(6);
      for (const u of e.units) expect(e.tiles[u.tile]!.obst || e.tiles[u.tile]!.bld).toBeFalsy();
    }
  });

  it('comes again every minute, and no more once the castle has fallen', () => {
    const e = start({ relic: 1, relicLv: 1 }), born = (): number => e.events.filter((v) => v.type === 'spawn' && v.team === TEAM_BLUE).length;
    const minute = (): number => {
      let n = 0;
      do { e.events = []; e.step([]); n += born(); } while (e.playT % BANNER_EVERY);
      return n;
    };
    expect(minute()).toBe(3);
    const castle = e.remnants.castleOf(TEAM_BLUE)!;
    e.addBuilding(TEAM_BLUE, 'tower', e.tiles[castle.tile]!.nb.find((t) => !e.tiles[t]!.bld && !e.tiles[t]!.obst)!, null);
    e.combat.damage(castle, 1e6, TEAM_RED, 1);
    expect([e.remnants.castleOf(TEAM_BLUE), e.phase]).toEqual([null, PHASE_PLAY]);
    expect(minute()).toBe(0);
  });

  it('no level, no squad; another relic, none either', () => {
    for (const s of [{ relic: 1 }, { relic: 1, relicLv: 0 }, { relic: 2, relicLv: 5 }, { relic: 5, relicLv: 10 }, { relicLv: 10 }]) expect(start(s).units.length).toBe(0);
  });
});

describe('a match with all of it', () => {
  const blue: SideLoadout = { trait: UNIT_KEYS.map(() => 3), relic: 1, relicLv: 10 }, red: SideLoadout = { trait: UNIT_KEYS.map((_, i) => i % 4), relic: 1, relicLv: 2 };
  const m = playMatch(77, { blue, red }), rep = m.engine.makeReplay(m.log);

  it('plays back from its file, and goes on from a snapshot at any point', () => {
    const run = new ReplayRun(parseReplay(JSON.parse(JSON.stringify(rep)))!);
    expect([run.ok, run.firstBad, run.engine.hash()]).toEqual([true, -1, m.engine.hash()]);
    expect(playMatch(77, { blue, red, restoreEvery: 211 }).engine.hash()).toBe(m.engine.hash());
  }, 180_000);

  it('is refused under the name of an engine that had no traits, no banner and no lead', () => {
    const as = (v: number, b: SideLoadout) => parseReplay(JSON.parse(JSON.stringify({ ...rep, v, config: makeConfig({ seed: 77, blue: b }) })) as Replay);
    expect(ENGINE_VERSION).toBe(44);
    for (const b of [{ trait: only('ogre', 1).trait! }, { relic: 1, relicLv: 1 }, { lead: 1 }]) {
      expect(hasTraits(makeConfig({ seed: 1, blue: b }))).toBe(true);
      expect([as(44, b), as(43, b)].map((r) => r !== null)).toEqual([true, false]);
    }
    expect(as(43, { relic: 3, relicLv: 2, tower: 120 })).not.toBeNull();
  });

  it('takes garbage for no trait and plays on', () => {
    const plain = playMatch(5).engine.hash();
    for (const bad of [null, 'x', [], [3], new Array(10).fill('3'), new Array(10).fill(NaN), { length: 10 }]) {
      expect(new Engine({ seed: 5, blue: { trait: bad as number[] } }).setupOf(TEAM_BLUE).trait).toBeUndefined();
    }
    expect(playMatch(5, { blue: { trait: [9] as number[], relicLv: NaN, relic: -1 } }).engine.hash()).toBe(plain);
  }, 180_000);
});
