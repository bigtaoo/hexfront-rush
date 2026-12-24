// The mounts' rules over a real hub: the grid, the team, the nests, and what they never do.

import { describe, expect, it, vi } from 'vitest';
import { Prng } from '../../../sim/prng';
import { DAY, grownSave, metaRig, NOON, type RigOptions } from '../../../test/metaRig';
import { freshSave, type Save } from '../../save';
import { xpAt } from '../core/economy/commander';
import { MOUNTS_ECONOMY as E } from '../core/economy/mounts';
import { PASS_ECONOMY } from '../core/economy/pass';
import { META_STATE } from '../core/metaState';
import { seedOf } from '../core/seed';
import type { MetaDeps } from '../core/metaDeps';
import { bonusOf, noBonus, STATS, teamBonus } from './bonus';
import { MountsSystem } from './mounts';
import { FIRST_KEY, HOUR_MS, Nests } from './Nests';
import { SPECIES, Stable, type Mount } from './Stable';

const code = (id: number, grade: number) => Stable.pack({ id, grade });
function rig(grid: readonly (readonly [number, number] | 0)[] = [], o: RigOptions = {}) {
  const r = metaRig({ makers: { mounts: (h) => new MountsSystem(h) }, ...o });
  grid.forEach((x, i) => (r.save.meta.mounts.grid[i] = x ? code(...x) : 0));
  r.save.meta.seen[FIRST_KEY] = E.first + 1;
  return Object.assign(r, { mounts: r.hub.registry.get('mounts') });
}
const grid = (r: { save: Save }) => r.save.meta.mounts.grid;

describe('a place of the grid', () => {
  it('holds any species at any grade, and nothing else is read as one', () => {
    const seen = new Set<number>();
    for (let id = 0; id < SPECIES; id++) {
      for (let grade = 1; grade <= E.gradeMax; grade++) {
        const c = code(id, grade);
        seen.add(c);
        expect(Stable.unpack(c)).toEqual({ id, grade });
      }
    }
    expect([seen.size, Math.min(...seen), Math.max(...seen)]).toEqual([72, 1, 72]);
    for (const bad of [0, -1, 73, 1e9, 1.5, NaN, Infinity, undefined]) expect(Stable.unpack(bad)).toBeNull();
  });

  it('nothing breaks on a broken save, and nothing is given for it', () => {
    const raw = JSON.parse(JSON.stringify(grownSave())) as { meta: Record<string, unknown> };
    raw.meta.mounts = { grid: [99, -4, 'x', 3.7, null, 1e12, code(2, 4)], nests: [{ egg: 77, at: 9e15 }, 'no', { egg: -3 }], n: -1, worn: [900, 7, 7, 1] };
    raw.meta.eggs = 'many';
    const save = freshSave();
    save.stages = grownSave().stages;
    save.tutorialDone = true;
    save.meta = META_STATE.clean(raw.meta);
    const r = rig([], { save });
    expect(r.mounts.stable().team().filter((p) => p >= 0).every((p) => r.mounts.stable().at(p))).toBe(true);
    expect(r.save.meta.eggs).toBe(0);
    expect(() => {
      r.hub.start?.();
      r.hub.power();
      for (let i = -2; i < 30; i++) for (let j = -2; j < 30; j++) r.mounts.stable().drop(i, j);
      for (let i = -1; i < 9; i++) [r.mounts.lay(i), r.mounts.hatch(i), r.mounts.price(i), r.mounts.pay(i)];
      r.mounts.rideBest();
    }).not.toThrow();
  });
});

describe('two mounts brought together', () => {
  it('of a grade become one of the next, of the second one\'s species, where it stood', () => {
    const r = rig([[1, 3], [5, 3]]), heard = r.hear('mountMerged');
    expect(r.mounts.bring(0, 1)).toBe('merged');
    expect([grid(r)[0], grid(r)[1]]).toEqual([0, code(5, 4)]);
    expect(heard).toEqual([{ id: 5, grade: 4 }]);
    expect(JSON.parse(r.disk).meta.mounts.grid[1]).toBe(code(5, 4));
  });

  it('move onto an empty place, change places at two grades, and stay as they are at the top', () => {
    const r = rig([[1, 3], [5, 2], [0, 9], [7, 9]]), heard = r.hear('mountMerged');
    expect(r.mounts.bring(0, 6)).toBe('moved');
    expect([grid(r)[0], grid(r)[6]]).toEqual([0, code(1, 3)]);
    expect(r.mounts.bring(6, 1)).toBe('swapped');
    expect([grid(r)[6], grid(r)[1]]).toEqual([code(5, 2), code(1, 3)]);
    const { writes } = r;
    expect(r.mounts.bring(2, 3)).toBe('top');
    expect([r.mounts.bring(2, 2), r.mounts.bring(0, 1), r.mounts.bring(1, 20), r.mounts.bring(1, -1)]).toEqual(['none', 'none', 'none', 'none']);
    expect([grid(r)[2], grid(r)[3], r.writes, heard]).toEqual([code(0, 9), code(7, 9), writes, []]);
  });
});

describe('the team', () => {
  const at = (r: ReturnType<typeof rig>) => r.mounts.stable().team();

  it('is the best three while nobody was chosen, and has no hole while a mount stands idle', () => {
    expect(at(rig())).toEqual([-1, -1, -1]);
    expect(at(rig([[0, 1], [1, 4], [2, 2], [3, 4]]))).toEqual([1, 3, 2]);
    const r = rig([[0, 1], [1, 4]]);
    r.save.meta.mounts.worn = [1, 1, 15]; // named twice, and an empty place
    expect(at(r)).toEqual([0, 1, -1]);
  });

  it('changes by hand: a new one in, or two of them the other way round', () => {
    const r = rig([[0, 1], [1, 4], [2, 2], [3, 1]]);
    expect(at(r)).toEqual([1, 2, 0]);
    expect(r.mounts.ride(3, 0)).toBe(true);
    expect(at(r)).toEqual([3, 2, 0]);
    expect(r.mounts.ride(0, 0)).toBe(true);
    expect(at(r)).toEqual([0, 2, 3]);
    expect([r.mounts.ride(0, 0), r.mounts.ride(9, 1), r.mounts.ride(1, 3)]).toEqual([false, false, false]);
    expect([r.mounts.rideBest(), at(r)[0], r.mounts.rideBest()]).toEqual([true, 1, false]);
  });

  it('goes where its mounts are moved', () => {
    const r = rig([[0, 5], [1, 4], [2, 2], [3, 1]]);
    r.mounts.bring(0, 12);
    r.mounts.bring(1, 3);
    expect(at(r)).toEqual([12, 3, 2]);
  });

  it('keeps the better post for what is made of the main mount, and the next best takes the other', () => {
    const r = rig([[0, 3], [1, 3], [2, 2], [3, 1], [4, 2]]);
    expect(at(r)).toEqual([0, 1, 2]);
    expect(r.mounts.bring(0, 1)).toBe('merged'); // the main one onto a helper
    expect(at(r)).toEqual([1, 4, 2]);
    const s = rig([[0, 3], [1, 2], [2, 1], [3, 3]]);
    s.mounts.ride(1, 1), s.mounts.ride(2, 2);
    expect(at(s)).toEqual([0, 1, 2]);
    expect(s.mounts.bring(0, 3)).toBe('merged'); // the main one into an idle one
    expect(at(s)).toEqual([3, 1, 2]);
    expect(grid(s)[3]).toBe(code(3, 4));
  });

  it('rides on with one, and leaves a post empty with nobody left', () => {
    const r = rig([[0, 1], [6, 1]]);
    r.mounts.bring(1, 0);
    expect([at(r), r.save.meta.mounts.worn]).toEqual([[0, -1, -1], [1, 0, 0]]);
  });
});

describe('what they give', () => {
  it('is the table\'s own at the top as the main one, and a part of it as a helper', () => {
    E.kinds.forEach((k, id) => {
      const main = bonusOf({ id, grade: 9 }), help = bonusOf({ id, grade: 9 }, 1);
      for (const s of STATS) {
        expect(main[s]).toBe(Math.round((k[s] ?? 0) * 10));
        expect(Math.abs(help[s] - main[s] * 0.3)).toBeLessThanOrEqual(0.5);
      }
    });
  });

  it('grows with every grade, in every number, and all of it reaches the match', () => {
    for (let id = 0; id < SPECIES; id++) {
      for (let g = 2; g <= 9; g++) {
        const less = bonusOf({ id, grade: g - 1 }), more = bonusOf({ id, grade: g });
        for (const s of STATS) expect(more[s]).toBeGreaterThanOrEqual(less[s] + Number(more[s] > 0));
      }
    }
    const r = rig([[7, 9], [0, 9], [5, 9]]), b = teamBonus([{ id: 7, grade: 9 }, { id: 0, grade: 9 }, { id: 5, grade: 9 }]);
    const side = r.hub.loadout.compile(r.save, 'arena');
    const pct = (n: number) => 100 + Math.round(n / 10);
    expect([side.unitHp![0], side.unitAtk![0], side.income, side.tower, side.castle, side.guard])
      .toEqual([pct(b.hp), pct(b.atk), pct(b.income), pct(b.tower), pct(b.castle), pct(b.guard)]);
    expect(teamBonus([null, null])).toEqual(noBonus());
  });

  it('is worth about the same power whichever species rides', () => {
    const power = (id: number) => {
      const r = rig([[id, 9], [id, 9], [id, 9]]);
      return r.hub.power();
    };
    const bare = rig().hub.power(), all = [...Array(SPECIES).keys()].map(power);
    expect(Math.min(...all) - bare).toBeGreaterThan(125);
    expect(Math.max(...all) - Math.min(...all)).toBeLessThan(0.02 * bare);
  });

  it('gets no less by making the main mount and a helper into one', () => {
    for (let g = 1; g < 9; g++) {
      for (let id = 0; id < SPECIES; id++) {
        const m: Mount = { id, grade: g }, was = teamBonus([m, m]), now = teamBonus([{ id, grade: g + 1 }]);
        // half a tenth lost in each of three roundings, at the most
        for (const s of STATS) expect(now[s] - was[s]).toBeGreaterThanOrEqual(-1);
      }
      expect(100 * E.curve[g]!).toBeGreaterThanOrEqual((100 + E.helper) * E.curve[g - 1]!);
    }
  });
});

describe('the nests', () => {
  const eggs = (r: ReturnType<typeof rig>, n: number) => r.hub.wallet.grant({ k: 'egg', n }, 'test');

  it('take an egg out of the purse, one each, and let a mount out when its time is over', () => {
    const r = rig(), heard = r.hear('hatched');
    expect(r.mounts.lay(0)).toBe(false);
    eggs(r, 3);
    expect([r.mounts.lay(0), r.mounts.lay(0), r.mounts.lay(1), r.mounts.lay(2), r.save.meta.eggs]).toEqual([true, false, true, false, 1]);
    const n = r.mounts.nests()[0]!;
    expect(n.left).toBe(E.eggs[n.egg]!.hours * HOUR_MS);
    expect(r.mounts.hatch(0)).toBeNull();
    r.at += n.left - 1;
    expect(r.mounts.hatch(0)).toBeNull();
    r.at += 1;
    const got = r.mounts.hatch(0)!;
    expect(got.mount.grade).toBe(E.eggs[n.egg]!.grade);
    expect([got.place, r.mounts.stable().at(0), heard]).toEqual([0, got.mount, [{ id: got.mount.id }]]);
    expect([r.mounts.hatch(0), r.mounts.nests()[0]!.egg]).toEqual([null, -1]);
  });

  it('give the same for the same save, all three eggs in their parts, and every species', () => {
    const draw = () => {
      const r = rig([], { save: Object.assign(grownSave(), {}) }), out: string[] = [];
      eggs(r, 2000);
      for (let i = 0; i < 1500; i++) {
        r.mounts.lay(0);
        const { egg } = r.mounts.nests()[0]!;
        r.at += DAY;
        out.push(`${egg}:${r.mounts.hatch(0)!.mount.id}`);
        grid(r)[0] = 0;
      }
      return out;
    };
    const all = draw(), of = (i: number, v: number) => all.filter((x) => x.split(':')[i] === String(v)).length;
    expect(draw()).toEqual(all);
    E.eggs.forEach((e, i) => expect(Math.abs((100 * of(0, i)) / all.length - e.odds)).toBeLessThan(3));
    for (let id = 0; id < SPECIES; id++) expect(of(1, id)).toBeGreaterThan(all.length / SPECIES / 1.5);
  });

  it('hatch what was in them when they were laid in, whatever is laid in or hatches meanwhile', () => {
    const next = (between: (r: ReturnType<typeof rig>) => void) => {
      const r = rig();
      eggs(r, 9);
      r.mounts.lay(0);
      r.at += DAY;
      between(r);
      return r.mounts.hatch(0)!.mount;
    };
    const own = next(() => undefined), other = (n: number) => next((r) => {
      for (let i = 0; i < n; i++) r.mounts.lay(1), (r.at += DAY), r.mounts.hatch(1);
      r.mounts.lay(1);
    });
    // The very first egg of a save, and with any number of others in between.
    for (const n of [0, 1, 2, 3, 4]) expect(other(n)).toEqual(own);
  });

  it('two next to each other are two draws, in either order', () => {
    const both = (salt: number, first: number) => {
      const r = rig();
      r.save.meta.salt = salt;
      eggs(r, 2);
      r.mounts.lay(0), r.mounts.lay(1);
      r.at += DAY;
      const one = r.mounts.hatch(first)!.mount.id, two = r.mounts.hatch(1 - first)!.mount.id;
      return first ? [two, one] : [one, two];
    };
    const all = Array.from({ length: 40 }, (_, salt) => both(salt + 1, 0));
    expect(all).toEqual(all.map((_, salt) => both(salt + 1, 1)));
    expect(all.filter(([a, b]) => a === b).length).toBeLessThan(15);
  });

  it('an egg from before the numbers were kept hatches as it would have', () => {
    const r = rig();
    Object.assign(r.save.meta.mounts, { n: 6, nests: [{ egg: 3, at: r.at, n: 0 }] });
    r.at += DAY;
    const was = new Prng(seedOf(r.save.meta.salt, 'mount_hatch', 6)).int(SPECIES);
    expect(r.mounts.hatch(0)!.mount.id).toBe(was);
  });

  it('a clock put back or far ahead gives nothing', () => {
    const r = rig();
    eggs(r, 1);
    r.mounts.lay(0);
    const need = r.mounts.nests()[0]!.left;
    r.at -= DAY / 2;
    expect(r.mounts.nests()[0]!.left).toBe(need);
    expect(r.mounts.hatch(0)).toBeNull();
    r.save.meta.mounts.nests[0]!.at = r.at + 900 * DAY; // a stamp of a day to come
    expect(r.mounts.nests()[0]!.left).toBe(need);
  });

  it('keep what hatched while the grid is full', () => {
    const r = rig(Array.from({ length: 20 }, (_, i) => [i % 8, 9] as const));
    eggs(r, 1);
    r.mounts.lay(0);
    r.at += DAY;
    expect([r.mounts.hatch(0), r.mounts.nests()[0]!.ready, r.mounts.dots(r.save, r.hub.clock.moment())]).toEqual([null, true, 0]);
    grid(r)[4] = 0;
    expect(r.mounts.dots(r.save, r.hub.clock.moment())).toBe(1);
    expect(r.mounts.hatch(0)!.place).toBe(4);
  });

  it('can be hurried with gems, by the time still left, once', () => {
    const r = rig();
    eggs(r, 1);
    r.mounts.lay(0);
    const { left } = r.mounts.nests()[0]!, price = r.mounts.price(0);
    expect(price).toBe((left / HOUR_MS) * E.gemsPerHour);
    expect(r.mounts.pay(0)).toBe(false); // no gems
    r.hub.wallet.grant({ k: 'gems', n: 500 }, 'test');
    r.at += left / 2;
    expect(r.mounts.price(0)).toBe(price / 2);
    expect([r.mounts.pay(0), r.save.meta.gems, r.mounts.pay(0), r.save.meta.gems]).toEqual([true, 500 - price / 2, false, 500 - price / 2]);
    expect(r.mounts.hatch(0)).not.toBeNull();
  });

  it('offer an ad only where the game has a placement for it', () => {
    const r = rig(), ads = { offer: vi.fn(() => 'ad' as const), watch: vi.fn((_: unknown, done: (ok: boolean) => void) => done(true)) };
    eggs(r, 1);
    expect(r.mounts.offer(0, ads as unknown as MetaDeps['ads'])).toBeNull();
    r.mounts.lay(0);
    const { left } = r.mounts.nests()[0]!, how = r.mounts.offer(0, ads as unknown as MetaDeps['ads']), over = vi.fn();
    r.mounts.rush(0, ads as unknown as MetaDeps['ads'], over);
    expect(over).toHaveBeenCalledOnce();
    expect(r.mounts.nests()[0]!.left).toBe(how ? left - E.adHours * HOUR_MS : left);
  });

  it('open with the commander', () => {
    const save = grownSave();
    const open = () => new Nests(save.meta).list(NOON).filter((n) => !n.opensAt).length;
    expect(open()).toBe(2);
    save.meta.xp = xpAt(25);
    expect(open()).toBe(3);
  });
});

describe('where eggs come from', () => {
  const start = (o: RigOptions = {}) => {
    const r = metaRig({ makers: { mounts: (h) => new MountsSystem(h) }, ...o });
    // as the registry does it, without the other systems' own beginnings
    if (r.hub.gate.built('mounts')) r.hub.registry.get('mounts').start();
    return Object.assign(r, { mounts: r.hub.registry.get('mounts') });
  };

  it('the first three once, out in a minute, and a merge can be made of them', () => {
    const r = start();
    r.hub.bus.emit('open', { day: r.hub.clock.dayKey });
    r.hub.bus.emit('open', { day: r.hub.clock.dayKey });
    expect([r.save.meta.eggs, r.mounts.dots(r.save, r.hub.clock.moment())]).toEqual([3, 2]);
    r.mounts.lay(0), r.mounts.lay(1);
    expect(r.mounts.dots(r.save, r.hub.clock.moment())).toBe(0);
    r.at += E.firstMinutes * 60000;
    expect(r.mounts.dots(r.save, r.hub.clock.moment())).toBe(2); // both; the third egg has no nest yet
    r.mounts.hatch(0), r.mounts.hatch(1), r.mounts.lay(0);
    expect(r.mounts.nests()[0]!.left).toBe(E.firstMinutes * 60000);
    expect(r.mounts.dots(r.save, r.hub.clock.moment())).toBe(1);
    expect(r.mounts.bring(...r.mounts.stable().pair()!)).toBe('merged');
    expect(r.mounts.dots(r.save, r.hub.clock.moment())).toBe(0);
    r.hub.bus.emit('open', { day: r.hub.clock.dayKey });
    expect(r.save.meta.eggs).toBe(0);
  });

  it('the expedition\'s third match, won', () => {
    const r = start();
    r.save.meta.seen[FIRST_KEY] = 9;
    for (const step of [1, 2, 3, 4, 5]) r.hub.bus.emit('expedStep', { step, won: true });
    r.hub.bus.emit('expedStep', { step: 3, won: false });
    expect(r.save.meta.eggs).toBe(E.expedEggs);
  });

  it('nowhere before the mounts are open, and below phase 5 nothing happens at all', () => {
    const young = grownSave();
    young.meta.xp = xpAt(17);
    for (const r of [start({ level: 4 }), start({ save: young }), start({ level: 0 })]) {
      const { dayKey } = r.hub.clock, was = JSON.stringify(r.save);
      r.hub.bus.emit('open', { day: dayKey });
      r.hub.bus.emit('expedStep', { step: 3, won: true });
      r.save.meta.eggs = 5;
      grid(r)[0] = grid(r)[1] = code(3, 4);
      expect([r.mounts.lay(0), r.mounts.bring(0, 1), r.mounts.ride(0, 1), r.mounts.rideBest(), r.mounts.hatch(0), r.mounts.pay(0)])
        .toEqual([false, 'none', false, false, null, false]);
      expect(r.hub.dots('mounts')).toBe(0);
      expect(r.hub.loadout.compile(r.save, 'arena').unitHp).toBeUndefined();
      r.save.meta.eggs = 0;
      grid(r)[0] = grid(r)[1] = 0;
      expect([JSON.stringify(r.save), r.writes, r.sent]).toEqual([was, 0, []]);
    }
  });

  it('the season pass, on every fifth level of both tracks, and only for who has the mounts', () => {
    const { free, paid, levels } = PASS_ECONOMY, all = Array.from({ length: levels }, (_, i) => i + 1);
    for (const track of [free, paid]) {
      expect(all.flatMap((lv) => track(lv)).some((x) => x.k === 'egg')).toBe(false);
      const eggs = all.filter((lv) => track(lv, true).some((x) => x.k === 'egg'));
      expect(eggs).toEqual([4, 9, 14, 19, 24, 29]);
      expect(all.filter((lv) => !eggs.includes(lv)).map((lv) => track(lv, true))).toEqual(all.filter((lv) => !eggs.includes(lv)).map((lv) => track(lv)));
    }
  });
});

describe('the red dot on a pair', () => {
  it('is there for one that makes the team no weaker, and for no other', () => {
    expect(rig([[0, 2], [1, 2]]).mounts.stable().pair()).not.toBeNull();
    expect(rig([[0, 9], [1, 9]]).mounts.stable().pair()).toBeNull();
    expect(rig([[0, 5], [1, 2], [2, 2]]).mounts.stable().pair()).toBeNull(); // both helpers, nobody to follow
    expect(rig([[0, 5], [1, 2], [2, 2], [3, 2]]).mounts.stable().pair()).toEqual([3, 1]);
  });
});

describe('a save', () => {
  it('keeps them through writing and reading', () => {
    const r = rig([[2, 3], 0, [7, 9]]);
    r.hub.wallet.grant({ k: 'egg', n: 2 }, 'test');
    r.mounts.lay(1);
    expect(META_STATE.clean(JSON.parse(r.disk).meta).mounts).toEqual(r.save.meta.mounts);
  });
});
