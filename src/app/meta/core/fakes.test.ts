// Three systems of three phases as their sessions will write them (units, tasks, pass), over the
// real hub: what an upgrade costs and brings, what a match and a purchase set going. They are here
// to try the core's interface, not the systems' design.

import { describe, expect, it } from 'vitest';
import { FakePayments } from '../../../platform/fakePayments';
import { DAY, grownSave, metaRig, type RigOptions } from '../../../test/metaRig';
import type { Save } from '../../save';
import type { LoadoutDraft } from './loadoutDraft';
import type { MetaHub } from './metaHub';
import type { MatchDone } from './metaBus';
import type { Cost, Reward } from './reward';
import type { MetaState } from './metaState';

const CAP = 15, WINS = 1;

const fakeUnits = (hub: MetaHub) => {
  const cost = (u: number): Cost[] => [{ k: 'card', id: u, n: 4 }, { k: 'crowns', n: 50 * hub.save.meta.unitLv[u]! }];
  const can = (u: number): boolean => hub.save.meta.unitLv[u]! < CAP && hub.wallet.has(cost(u));
  return {
    id: 'units' as const,
    upgrade(u: number): boolean {
      if (!can(u)) return false;
      const paid = hub.wallet.spend(cost(u), 'unit_up', () => hub.save.meta.unitLv[u]!++);
      if (paid) hub.bus.emit('unitUp', { unit: u, lv: hub.save.meta.unitLv[u]! });
      return paid;
    },
    contribute: (s: Save, d: LoadoutDraft): void => s.meta.unitLv.forEach((lv, u) => void d.unit(u, 6 * (lv - 1))),
    dots: () => hub.save.meta.unitLv.filter((_, u) => can(u)).length,
  };
};

const fakeTasks = (hub: MetaHub) => {
  /** The day's record, started over when it is another day's. */
  const day = (): MetaState['tasks'] => {
    const { tasks } = hub.save.meta, today = hub.clock.dayKey;
    if (tasks.day !== today) hub.save.meta.tasks = { ...tasks, day: today, ids: [WINS], prog: [0], done: 0, act: 0, chests: 0 };
    return hub.save.meta.tasks;
  };
  const claimable = (): boolean => day().prog[0]! >= 2 && !(day().done & 1);
  return {
    id: 'tasks' as const,
    start: () => void hub.bus.on('match', (m) => {
      if (!m.won) return;
      day().prog[0]!++;
      hub.persist();
    }),
    claim(): Reward[] {
      if (!claimable()) return [];
      const got = hub.wallet.grant([{ k: 'crowns', n: 100 }], 'task', () => {
        day().done |= 1;
        day().act += 20;
      });
      hub.bus.emit('activity', { n: 20 });
      return got;
    },
    dots: () => (claimable() ? 1 : 0),
  };
};

const fakePass = (hub: MetaHub) => ({
  id: 'pass' as const,
  start(): void {
    hub.till.sell({ id: 'pass_gold', cents: 499, give: () => [{ k: 'gems', n: 50 }], mark: () => void (hub.save.meta.pass.tier = 1) });
    hub.bus.on('activity', ({ n }) => {
      hub.save.meta.pass.xp += n;
      hub.persist();
    });
  },
});

function rig(o: RigOptions = {}) {
  const made: { units?: ReturnType<typeof fakeUnits>; tasks?: ReturnType<typeof fakeTasks> } = {};
  const payments = new FakePayments();
  // the crowns counted here are the stand-ins' own: no match pay among them
  const rewards = () => ({ id: 'rewards' }) as never;
  const r = metaRig({ payments, makers: { rewards, units: (h) => (made.units = fakeUnits(h)), tasks: (h) => (made.tasks = fakeTasks(h)), pass: fakePass }, ...o });
  r.hub.start();
  return Object.assign(r, { units: made.units!, tasks: made.tasks!, payments });
}
const match = (won: boolean): MatchDone => ({ kind: { kind: 'quick' }, mode: 'quick', won, secs: 90, goals: 0, flips: 3, units: {}, builds: {}, events: {} }) as unknown as MatchDone;

describe('a system on the core', () => {
  it('units: an upgrade costs, is saved, and is in the next match', () => {
    const r = rig(), said = r.hear('unitUp');
    expect(r.units.upgrade(0)).toBe(false);
    expect(r.hub.loadout.compile(r.save, 'quick')).toEqual({});
    r.hub.wallet.grant([{ k: 'card', id: 0, n: 5 }, { k: 'crowns', n: 60 }], 'test');
    const before = r.hub.power();
    expect(r.hub.dots('units')).toBe(1);
    expect(r.units.upgrade(0)).toBe(true);
    expect([r.save.meta.cards[0], r.save.meta.crowns, r.save.meta.unitLv[0]]).toEqual([1, 10, 2]);
    expect(r.hub.loadout.compile(r.save, 'quick')).toMatchObject({ unitHp: [106, 100, 100, 100, 100, 100, 100, 100, 100, 100] });
    expect(r.hub.loadout.compile(r.save, 'daily')).toEqual({});
    expect(r.hub.power()).toBeGreaterThan(before);
    expect([r.hub.dots('units'), said]).toEqual([0, [{ unit: 0, lv: 2 }]]);
    // and still there the next time the page is opened
    const later = rig({ save: JSON.parse(r.disk) });
    expect(later.hub.power()).toBe(r.hub.power());
  });

  it('tasks: matches move them, a claim is one claim, and a day later they are new', () => {
    const r = rig();
    for (const won of [true, false, true]) r.hub.bus.emit('match', match(won));
    expect([r.hub.dots('tasks'), r.save.meta.crowns]).toEqual([1, 0]);
    expect(r.tasks.claim()).toEqual([{ k: 'crowns', n: 100 }]);
    expect(r.tasks.claim()).toEqual([]);
    expect([r.save.meta.crowns, r.save.meta.pass.xp, r.hub.dots('tasks')]).toEqual([100, 20, 0]);
    // the clock put back does not make a new day of it
    r.at -= 10 * DAY;
    r.hub.bus.emit('match', match(true));
    expect(r.tasks.claim()).toEqual([]);
    r.at += DAY;
    r.hub.bus.emit('match', match(true));
    expect(r.save.meta.tasks).toMatchObject({ prog: [1], done: 0, act: 0 });
  });

  it('pass: bought, it is unlocked with what comes with it, in one save', async () => {
    const r = rig();
    expect(await r.hub.till.buy('pass_gold')).toEqual([{ k: 'gems', n: 50 }]);
    expect(JSON.parse(r.disk).meta).toMatchObject({ gems: 50, pass: { tier: 1 }, pay: { n: 1 } });
    expect(r.hub.facts().payer).toBe(true);
    expect(r.payments.open).toEqual([]);
  });

  it('with the meta game off none of it happens', async () => {
    const r = rig({ level: 0, save: grownSave() }), before = JSON.stringify(r.save);
    r.hub.bus.emit('match', match(true));
    expect(await r.hub.till.buy('pass_gold')).toBeNull();
    expect([JSON.stringify(r.save), r.sent, r.hub.dots('tasks')]).toEqual([before, [], 0]);
  });
});
