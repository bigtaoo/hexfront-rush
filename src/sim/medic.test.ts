// The healer (D261): before it fights it mends the most hurt friend in reach, walks to a hurt friend
// it can see, never heals past full, and with no one hurt it fights like any troop.

import { describe, expect, it } from 'vitest';
import { Engine } from './engine';
import { hexX, hexY, MID_ROW } from './hex';
import { TEAM_BLUE, TEAM_RED, UNITS } from './rules';

const at = (c: number, r: number) => ({ x: hexX(c, r), y: hexY(r) });
const world = () => new Engine({ seed: 7, aiBlue: false, aiRed: false });
const heals = (e: Engine) => e.events.filter((v) => v.type === 'heal');

describe('the healer', () => {
  it('mends the most hurt friend in reach first, by its heal a cast', () => {
    const e = world();
    const h = at(6, MID_ROW + 1), a = at(5, MID_ROW), b = at(7, MID_ROW);
    e.spawnUnit(TEAM_BLUE, 'healer', h.x, h.y, 0);
    const light = e.spawnUnit(TEAM_BLUE, 'shield', a.x, a.y, 0);
    const deep = e.spawnUnit(TEAM_BLUE, 'shield', b.x, b.y, 0);
    light.hp -= 10;
    deep.hp -= 60;
    e.events = [];
    for (let t = 0; t < 2 * UNITS.healer.rate && heals(e).length === 0; t++) e.troops.update();
    expect(deep.hp).toBe(deep.maxhp - 60 + UNITS.healer.heal);
    expect(light.hp).toBe(light.maxhp - 10);
    expect(heals(e)).toHaveLength(1);
    expect(heals(e)[0]!.id).toBe(deep.id);
  });

  it('never heals past full, and stops casting once no one is hurt', () => {
    const e = world();
    const h = at(6, MID_ROW + 1), a = at(6, MID_ROW);
    e.spawnUnit(TEAM_BLUE, 'healer', h.x, h.y, 0);
    const f = e.spawnUnit(TEAM_BLUE, 'shield', a.x, a.y, 0);
    f.hp -= UNITS.healer.heal + 3;
    e.events = [];
    for (let t = 0; t < 4 * UNITS.healer.rate; t++) e.troops.update();
    expect(f.hp).toBe(f.maxhp);
    expect(heals(e).map((v) => v.amount)).toEqual([UNITS.healer.heal, 3]);
  });

  it('spends a cast per mend and, with none left, leaves the hurt alone and fights', () => {
    const e = world();
    const h = at(6, MID_ROW + 1), a = at(6, MID_ROW);
    const u = e.spawnUnit(TEAM_BLUE, 'healer', h.x, h.y, 0);
    const f = e.spawnUnit(TEAM_BLUE, 'shield', a.x, a.y, 0);
    expect(u.casts).toBe(UNITS.healer.casts);
    f.hp = 1;
    e.events = [];
    for (let t = 0; t < 4 * UNITS.healer.rate; t++) e.troops.update();
    expect(u.casts).toBe(UNITS.healer.casts - heals(e).length);
    u.casts = 0;
    e.events = [];
    for (let t = 0; t < 4 * UNITS.healer.rate; t++) e.troops.update();
    expect(heals(e)).toEqual([]);
    expect(u.mate).toBe(0);
  });

  it('walks to a hurt friend it can see but cannot reach', () => {
    const e = world();
    const h = at(6, MID_ROW + 3), a = at(6, MID_ROW);
    const u = e.spawnUnit(TEAM_BLUE, 'healer', h.x, h.y, 0);
    const f = e.spawnUnit(TEAM_BLUE, 'shield', a.x, a.y, 0);
    f.hp -= 50;
    const gap = () => Math.hypot(f.x - u.x, f.y - u.y);
    expect(gap()).toBeGreaterThan(UNITS.healer.range + UNITS.shield.size / 2);
    expect(gap()).toBeLessThan(UNITS.healer.seek);
    for (let t = 0; t < 300 && f.hp < f.maxhp; t++) e.troops.update();
    expect(u.mate).toBe(f.id);
    expect(f.hp).toBeGreaterThan(f.maxhp - 50);
  });

  it('with no one hurt it fights the nearest enemy like any troop', () => {
    const e = world();
    const h = at(6, MID_ROW + 1), r = at(6, MID_ROW);
    const u = e.spawnUnit(TEAM_BLUE, 'healer', h.x, h.y, 0);
    const foe = e.spawnUnit(TEAM_RED, 'militia', r.x, r.y, 0);
    for (let t = 0; t < 30; t++) e.troops.update();
    expect(u.tgt).toBe(foe.id);
    expect(foe.hp).toBeLessThan(foe.maxhp);
    expect(u.mate).toBe(0);
  });
});
