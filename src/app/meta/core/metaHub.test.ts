import { describe, expect, it, vi } from 'vitest';
import { DAY, NOON, grownSave, metaRig } from '../../../test/metaRig';
import { freshSave } from '../../save';
import type { PanelId } from '../ui/panelList';
import type { MetaHub } from './metaHub';
import { commanderLevel } from './economy/commander';
import { MetaDev } from './metaDev';
import { SYSTEM_IDS } from './systems';

describe('the hub', () => {
  it('with the meta game off touches nothing and says nothing', () => {
    const start = vi.fn(), contribute = vi.fn();
    const r = metaRig({ level: 0, save: freshSave(), makers: { rewards: () => ({ id: 'rewards', start, contribute, dots: () => 3 }) } });
    const before = JSON.stringify(r.save), said = [r.hear('open'), r.hear('day')];
    r.hub.start();
    r.hub.look();
    r.hub.reopen();
    r.at += DAY;
    r.hub.look();
    r.hub.track('spend', {});
    r.hub.loadout.compile(r.save, 'quick');
    expect(JSON.stringify(r.save)).toBe(before);
    expect([said, r.sent, r.writes, r.hub.facts(), r.hub.adFree, r.hub.dots('rewards')]).toEqual([[[], []], [], 0, {}, false, 0]);
    expect(start).not.toHaveBeenCalled();
    expect(contribute).not.toHaveBeenCalled();
    expect(r.hub.perks()).toEqual({ crowns: 0, idle: 0, idleHours: 0 });
  });

  it('starts the systems of its phase, then opens the page', () => {
    const order: string[] = [];
    const sys = (id: 'units' | 'shop') => (h: MetaHub) => ({
      id, start: () => {
        order.push(id);
        h.bus.on('open', () => void order.push(`${id} open`));
      },
    });
    const r = metaRig({ level: 2, makers: { units: sys('units'), shop: sys('shop') } });
    r.hub.start();
    expect(order).toEqual(['units', 'units open']);
    expect(r.save.meta.salt).toBe(7);
  });

  it('notes how far an old save was with what the welcome gave it: nothing it opened then is shut (D690)', () => {
    const save = freshSave();
    save.tutorialDone = true;
    save.stages = new Array<number>(12).fill(3); // from before the meta game: no experience yet
    const r = metaRig({ save });
    r.hub.start();
    expect(commanderLevel(save.meta.xp)).toBe(5);
    expect([r.hub.gate.open('tasks'), r.hub.gate.open('pass')]).toEqual([true, true]);
  });

  it('has one panel come up at the home page: the first in the order, of the systems open', () => {
    const sys = (id: 'tasks' | 'shop' | 'pass', panel: PanelId | null) => () => ({ id, greets: () => panel });
    const makers = { shop: sys('shop', 'shop.offer'), tasks: sys('tasks', 'tasks.checkin'), pass: sys('pass', null) };
    const up = (level: number, save = grownSave()) => {
      const r = metaRig({ level, save, makers });
      return r.hub.registry.greets(r.save, r.hub.clock.moment());
    };
    expect([up(0), up(1), up(2), up(3), up(3, freshSave())]).toEqual([null, null, 'tasks.checkin', 'tasks.checkin', null]);
  });

  it('tries a change on a copy: the power is that of the copy, the save is left alone', () => {
    const r = metaRig({ makers: { units: () => ({ id: 'units', contribute: (s, d) => void d.unit(0, s.meta.unitLv[0]! * 10, 0) }) } });
    const before = JSON.stringify(r.save), was = r.hub.power();
    const next = r.hub.trial((m) => void (m.unitLv[0] = 9));
    expect(next.meta.unitLv[0]).toBe(9);
    expect(r.hub.power(next)).toBeGreaterThan(was);
    const more = r.hub.trial((m) => void m.unitLv[0]!++, next);
    expect([more.meta.unitLv[0], next.meta.unitLv[0]]).toEqual([10, 9]);
    expect(JSON.stringify(r.save)).toBe(before);
  });

  it('works the live save\'s power out once for each thing written', () => {
    const contribute = vi.fn();
    const r = metaRig({ makers: { units: () => ({ id: 'units', contribute }) } });
    r.hub.power();
    contribute.mockClear();
    const asked = (n: number): void => {
      r.hub.power();
      r.hub.power();
      expect(contribute).toHaveBeenCalledTimes(n);
    };
    asked(0);
    r.hub.persist();
    asked(1);
    r.hub.wallet.grant([{ k: 'gems', n: 1 }], 'test');
    asked(2);
    r.hub.power(r.hub.trial(() => {})); // a copy is worked out each time, and is not taken for the save
    asked(3);
    r.save.meta = { ...r.save.meta }; // the host's save came in late
    asked(4);
    r.save.rev++;
    asked(5);
  });

  it('every system is there, under its own id', () => {
    const r = metaRig();
    for (const id of SYSTEM_IDS) expect(r.hub.registry.get(id).id).toBe(id);
  });

  it('a new day waits while nobody is there to see it, and is said once they are (D595)', () => {
    let waiting = true;
    const r = metaRig({ waiting: () => waiting }), said = r.hear('day');
    r.hub.start();
    r.at += DAY;
    const { writes } = r;
    r.hub.look();
    r.hub.look();
    expect([said, r.writes]).toEqual([[], writes]);
    waiting = false;
    r.hub.look();
    r.hub.look();
    expect([said.length, r.writes > writes]).toEqual([1, true]);
  });

  it('a new day is said once, with how many it has been', () => {
    const r = metaRig(), said = r.hear('day');
    r.hub.start();
    r.hub.look();
    r.at += 3 * DAY;
    r.hub.look();
    r.hub.look();
    // the page opened again on the same day, over the same save
    const later = metaRig({ save: JSON.parse(r.disk), at: r.at }), again = later.hear('day');
    later.hub.start();
    // and the clock put back, then right again
    r.at -= 30 * DAY;
    r.hub.look();
    expect(said.map((e) => e.away)).toEqual([0, 3]);
    expect(again).toEqual([]);
  });

  it('a save arriving late is the one that counts from then on', () => {
    const r = metaRig(), opened = r.hear('open');
    r.hub.start();
    r.save = grownSave();
    r.save.meta.gems = 50;
    r.save.meta.salt = 0;
    r.hub.reopen();
    expect(r.hub.wallet.count('gems')).toBe(50);
    expect(r.save.meta.salt).toBeGreaterThan(0);
    expect(opened).toHaveLength(2);
  });

  it('says where the player stands with a match', () => {
    const r = metaRig();
    r.save.meta.arena.rank = 4;
    expect(r.hub.facts()).toEqual({ commander: 20, power: 1000, tier: 4, payer: false });
  });

  it('the console\'s tools do what they say', () => {
    const r = metaRig({ at: NOON });
    r.hub.start();
    const dev = new MetaDev(r.hub);
    expect([dev.set('gems', 500), dev.set('gems', 20), dev.set('card', 7, 3)]).toEqual([500, 20, 7]);
    expect(dev.give('relic', 1, 2)).toEqual([{ k: 'relic', id: 2, n: 1 }]);
    dev.unit(null, 99);
    dev.unit(3, 4);
    dev.build('mine', 12);
    expect([r.save.meta.unitLv[2], r.save.meta.unitLv[3], r.save.meta.build[1]]).toEqual([15, 4, 12]);
    dev.commander(9);
    expect(r.hub.facts().commander).toBe(9);
    const said = r.hear('day');
    dev.days(2);
    expect(said).toHaveLength(1);
    r.save.stages = []; // or the commander's welcome pays for them at once
    expect(dev.clear()).toMatchObject({ gems: 0, xp: 0, build: [1, 1, 1, 1] });
    expect(JSON.parse(r.disk).meta.gems).toBe(0);
  });
});
