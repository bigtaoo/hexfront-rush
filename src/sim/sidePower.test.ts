// A side's loadout at work (sidePower.ts, D370-D372): each field moves its own number, on its own
// side only, and nothing else; the rounding keeps the exact percentage over a fight; and what the
// loadout must not move (the prey classes, the guard's mending) stays put.

import { describe, expect, it } from 'vitest';
import { playMatch } from '../test/scriptedPlayer';
import { Engine } from './engine';
import { hexX, hexY, MID_ROW } from './hex';
import { ReplayInput, type Replay } from './replay';
import { parseReplay } from './replayShape';
import { ReplayRun } from './replayRun';
import { BIG_HP, BUILD, ENGINE_VERSION, GUARD, TEAM_BLUE, TEAM_RED, UNIT_KEYS, UNITS, type UnitKey } from './rules';
import { UNIT_COUNT, type SideLoadout } from './setup';
import { pctOf } from './sidePower';
import type { Building } from './types';

const at = (c: number, r: number) => ({ x: hexX(c, r), y: hexY(r) });
const world = (blue: SideLoadout = {}, red: SideLoadout = {}) => new Engine({ seed: 31, aiBlue: false, aiRed: false, blue, red });
/** The standard list with one troop's entry changed. */
const only = (k: UnitKey, pct: number): number[] => UNIT_KEYS.map((x) => (x === k ? pct : 100));

/** A building on a free tile of `team`'s. */
function build(e: Engine, team: number, type: 'mine' | 'tower'): Building {
  return e.addBuilding(team, type, e.tiles.findIndex((t) => !t.obst && !t.bld), null);
}

/** What every place that spawns or strikes gets, for one side: the whole reach of a loadout. */
function numbers(e: Engine, team: number): Record<string, number> {
  const out: Record<string, number> = { guardHp: e.power.guardHp(team), madeGuard: e.entities.guard(team).maxhp };
  for (const k of UNIT_KEYS) {
    // a new troop for each: the first blow or cast of one that carries nothing yet
    const p = at(6, MID_ROW), make = () => e.spawnUnit(team, k, p.x, p.y, 0);
    out[`hp ${k}`] = make().hp;
    out[`maxhp ${k}`] = make().maxhp;
    out[`blow ${k}`] = e.power.unitBlow(make());
    if (UNITS[k].heal) out[`heal ${k}`] = e.power.unitHeal(make());
  }
  out.guardBlow = e.power.guardBlow(e.entities.guard(team));
  out.tower = e.power.towerBlow(build(e, team, 'tower'));
  const b = build(e, team === TEAM_BLUE ? TEAM_RED : TEAM_BLUE, 'mine');
  e.combat.damage(b, 100, team, 1);
  out.building = b.maxhp - b.hp;
  return out;
}

/** The names of the numbers a loadout moves on each side when only blue has it. */
function moved(lo: SideLoadout): { blue: string[]; red: string[] } {
  const std = world(), e = world(lo);
  const diff = (team: number): string[] => {
    const a = numbers(std, team), b = numbers(e, team);
    return Object.keys(a).filter((k) => a[k] !== b[k]).sort();
  };
  return { blue: diff(TEAM_BLUE), red: diff(TEAM_RED) };
}

describe('each field moves its own number, on its own side', () => {
  it.each(UNIT_KEYS.map((k) => [k] as const))('unitHp and unitAtk: the %s and no other troop', (k) => {
    expect(moved({ unitHp: only(k, 200) })).toEqual({ blue: [`hp ${k}`, `maxhp ${k}`], red: [] });
    const atk = UNITS[k].heal ? [`blow ${k}`, `heal ${k}`] : [`blow ${k}`];
    expect(moved({ unitAtk: only(k, 200) })).toEqual({ blue: atk, red: [] });
  });

  it('tower, guard and raze', () => {
    expect(moved({ tower: 200 })).toEqual({ blue: ['tower'], red: [] });
    expect(moved({ guard: 200 })).toEqual({ blue: ['guardBlow', 'guardHp', 'madeGuard'], red: [] });
    expect(moved({ raze: 200 })).toEqual({ blue: ['building'], red: [] });
  });

  it('red has its own too', () => {
    const std = numbers(world(), TEAM_RED), n = numbers(world({}, { unitHp: only('ogre', 150), tower: 150 }), TEAM_RED);
    expect(n['hp ogre']).toBe(pctOf(UNITS.ogre.hp, 150));
    expect(n.tower).toBe(BUILD.tower.dmg! * 1.5);
    expect(n['hp militia']).toBe(std['hp militia']);
  });

  it('a relic moves no number, the banner neither, but it is part of the state', () => {
    expect(moved({ relic: 7, relicLv: 9 })).toEqual({ blue: [], red: [] });
    expect(moved({ relic: 1, relicLv: 9 })).toEqual({ blue: [], red: [] });
    expect(world({ relic: 7 }).hash()).not.toBe(world().hash());
  });
});

describe('where the numbers land in play', () => {
  it('a melee blow, a missile, a tower shot and the guard\'s bolt carry them', () => {
    const lo: SideLoadout = { unitAtk: new Array<number>(UNIT_COUNT).fill(200), tower: 300, guard: 400 };
    const e = world(lo);
    const p = at(6, MID_ROW), q = at(6, MID_ROW - 1);
    const foe = e.spawnUnit(TEAM_RED, 'colossus', p.x, p.y, 0);
    const near = { x: p.x + 100, y: p.y };
    e.spawnUnit(TEAM_BLUE, 'militia', near.x, near.y, 0);
    for (let t = 0; t < 2 * UNITS.militia.rate && foe.hp === foe.maxhp; t++) e.troops.update();
    expect(foe.maxhp - foe.hp).toBe(2 * UNITS.militia.dmg);

    e.spawnUnit(TEAM_BLUE, 'adept', q.x, q.y, 0);
    for (let t = 0; t < 2 * UNITS.adept.rate && !e.projs.length; t++) e.troops.update();
    expect([e.projs[0]!.dmg, e.projs[0]!.splash]).toEqual([2 * UNITS.adept.dmg, UNITS.adept.splash]);

    const tower = build(e, TEAM_BLUE, 'tower');
    e.spawnUnit(TEAM_RED, 'colossus', tower.x + 1000, tower.y, 0);
    const home = e.guards[TEAM_BLUE]!;
    e.spawnUnit(TEAM_RED, 'colossus', home.x + 500, home.y, 0);
    e.projs = [];
    for (let t = 0; t < 60; t++) {
      e.combat.updateBuildings();
      e.castleGuard.update();
    }
    const of = (kind: string) => new Set(e.projs.filter((s) => s.kind === kind && s.team === TEAM_BLUE).map((s) => s.dmg));
    expect(of('tower')).toEqual(new Set([3 * BUILD.tower.dmg!]));
    expect(of('bolt')).toEqual(new Set([4 * GUARD.dmg]));
  });

  it('a healer gives back its own side\'s cast, up to the hurt troop\'s own full hp', () => {
    const e = world({ unitAtk: only('healer', 200), unitHp: only('shield', 150) });
    const h = at(6, MID_ROW + 1), a = at(6, MID_ROW);
    e.spawnUnit(TEAM_BLUE, 'healer', h.x, h.y, 0);
    const f = e.spawnUnit(TEAM_BLUE, 'shield', a.x, a.y, 0);
    expect(f.maxhp).toBe(pctOf(UNITS.shield.hp, 150));
    f.hp -= 2 * UNITS.healer.heal + 3;
    e.events = [];
    for (let t = 0; t < 4 * UNITS.healer.rate; t++) e.troops.update();
    expect(e.events.filter((v) => v.type === 'heal').map((v) => v.amount)).toEqual([2 * UNITS.healer.heal, 3]);
    expect(f.hp).toBe(f.maxhp);
  });

  it('the guard mends as fast as ever, up to its own full hp, and comes back whole', () => {
    const healed = (guard: number): number => {
      const e = world({ guard }), g = e.guards[TEAM_BLUE]!;
      g.hp = 10;
      e.tick = g.lastHit + GUARD.idleAfter + 1;
      for (let t = 0; t < 90; t++) e.castleGuard.update();
      return g.hp - 10;
    };
    expect(healed(400)).toBe(healed(100));
    const e = world({ guard: 150 }), g = e.guards[TEAM_BLUE]!;
    expect(g.maxhp).toBe(pctOf(GUARD.hp, 150));
    e.combat.damage(g, 9999, TEAM_RED, 1);
    expect(g.dead).toBe(1);
    for (let t = 0; t <= GUARD.respawn; t++) e.castleGuard.update();
    expect([g.dead, g.hp]).toEqual([0, g.maxhp]);
  });
});

describe('rounding (D371)', () => {
  it('a blow keeps what it could not deal: a hundred of them are the exact percentage', () => {
    for (const pct of [101, 106, 133, 250, 399]) {
      const e = world({ unitAtk: only('slinger', pct), tower: pct, guard: pct });
      const p = at(6, MID_ROW), u = e.spawnUnit(TEAM_BLUE, 'slinger', p.x, p.y, 0);
      const b = build(e, TEAM_BLUE, 'tower'), g = e.guards[TEAM_BLUE]!;
      const sum = (blow: () => number) => Array.from({ length: 100 }, blow).reduce((x, y) => x + y, 0);
      expect(sum(() => e.power.unitBlow(u))).toBe(UNITS.slinger.dmg * pct);
      expect(sum(() => e.power.towerBlow(b))).toBe(BUILD.tower.dmg! * pct);
      expect(sum(() => e.power.guardBlow(g))).toBe(GUARD.dmg * pct);
    }
  });

  it('on a building: the troop\'s percentage, then its building factor, then raze, each with its carry', () => {
    const e = world({ unitAtk: only('breaker', 107), raze: 113 });
    const p = at(6, MID_ROW), u = e.spawnUnit(TEAM_BLUE, 'breaker', p.x, p.y, 0), b = build(e, TEAM_RED, 'mine');
    const { dmg, bldMult } = UNITS.breaker;
    const seen: number[] = [], want: number[] = [];
    let part = 0, razePart = 0;
    for (let i = 0; i < 3; i++) {
      const was = b.hp;
      e.combat.damage(b, e.power.unitBlow(u), TEAM_BLUE, bldMult);
      seen.push(was - b.hp);
      const blow = dmg * 107 + part;
      part = blow % 100;
      const n = Math.trunc(blow / 100) * bldMult * 113 + razePart;
      razePart = n % 100;
      want.push(Math.trunc(n / 100));
    }
    expect(seen).toEqual(want);
    // written out, so that a change of the order shows here and not only against itself
    expect(seen).toEqual([98, 102, 101]);
  });

  it('a building nothing with raze has struck, and a standard striker, carry no field at all', () => {
    const e = world({ raze: 113 });
    const p = at(6, MID_ROW), u = e.spawnUnit(TEAM_RED, 'militia', p.x, p.y, 0), mine = build(e, TEAM_BLUE, 'mine');
    e.combat.damage(mine, e.power.unitBlow(u), TEAM_RED, 1);
    expect('part' in u).toBe(false);
    expect('razePart' in mine).toBe(false);
  });
});

describe('what a loadout must not move', () => {
  it('`big` prey is a kind of troop, not an amount of hp', () => {
    const e = world({}, { unitHp: new Array<number>(UNIT_COUNT).fill(400) });
    for (const k of UNIT_KEYS) {
      const p = at(6, MID_ROW), u = e.spawnUnit(TEAM_RED, k, p.x, p.y, 0);
      expect(u.hp).toBeGreaterThanOrEqual(BIG_HP - 20); // even the smallest is near a "big" one's hp by now
      expect(Boolean(e.combat.nearestPrey(TEAM_BLUE, p.x, p.y, 9999, 'big')), k).toBe(UNITS[k].hp >= BIG_HP);
      e.units = [];
      e.ents.clear();
    }
  });
});

describe('the AI reads the enemy as strong as it is', () => {
  it('a troop weighs by its hp, its damage and its raze, 100 for a standard one', () => {
    const all = (n: number) => new Array<number>(UNIT_COUNT).fill(n);
    const e = world({ unitHp: all(400), unitAtk: all(400) });
    expect([e.power.weight(TEAM_BLUE, 'ogre'), e.power.weight(TEAM_RED, 'ogre')]).toEqual([400, 100]);
    expect(world({ unitHp: all(144) }).power.weight(TEAM_BLUE, 'militia')).toBe(120);
    expect(world({ raze: 144 }).power.weight(TEAM_BLUE, 'militia')).toBe(120);
    expect(world({ unitAtk: only('ogre', 400) }).power.weight(TEAM_BLUE, 'militia')).toBe(100);
  });
});

describe('a match with a loadout', () => {
  const lo: SideLoadout = { unitHp: UNIT_KEYS.map((_, i) => 107 + 9 * i), unitAtk: UNIT_KEYS.map((_, i) => 203 - 7 * i), tower: 133, guard: 171, raze: 113, relic: 3, relicLv: 12, lead: 3 };
  const plain = playMatch(77), m = playMatch(77, { blue: lo, red: { unitAtk: only('militia', 119) } });
  const rep = m.engine.makeReplay(m.log);

  it('is another match than the standard one, and both carries came into it', () => {
    expect(m.engine.hash()).not.toBe(plain.engine.hash());
    const run = new Engine(rep.config), input = new ReplayInput(rep);
    let part = false, raze = false;
    while (run.tick < rep.endTick && !(part && raze)) {
      run.step(input.take(run.tick));
      part ||= run.units.some((u) => (u.part ?? 0) > 0);
      raze ||= run.blds.some((b) => (b.razePart ?? 0) > 0);
    }
    expect([part, raze]).toEqual([true, true]);
  });

  it('plays back from its file to the same hashes', () => {
    const back = parseReplay(JSON.parse(JSON.stringify(rep)))!;
    expect(back.v).toBe(ENGINE_VERSION);
    expect(back.config).toEqual(rep.config);
    const run = new ReplayRun(back);
    expect([run.ok, run.firstBad, run.engine.hash()]).toEqual([true, -1, m.engine.hash()]);
  });

  it('goes on from a snapshot at any point as if never stopped', () => {
    expect(playMatch(77, { blue: lo, red: { unitAtk: only('militia', 119) }, restoreEvery: 211 }).engine.hash()).toBe(m.engine.hash());
  });

  it('is refused with a broken loadout, and under the name of an engine that had none', () => {
    const with_ = (blue: object, v = ENGINE_VERSION) => parseReplay(JSON.parse(JSON.stringify({ ...rep, v, config: { ...rep.config, blue: { ...rep.config.blue, ...blue } } })) as Replay);
    expect(with_({})).not.toBeNull();
    expect(with_({ unitHp: [200] })).toBeNull();
    expect(with_({ raze: 201 })).toBeNull();
    expect(with_({ tower: 100.5 })).toBeNull();
    expect(with_({}, 42)).toBeNull();
  });
});
