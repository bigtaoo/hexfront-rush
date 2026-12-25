// The troops' levels: what a level costs and gives, and when it cannot be had; the red dot; and that
// the system neither adds nor asks anything where it is not open.

import { describe, expect, it } from 'vitest';
import { UNIT_KEYS, UNITS } from '../../../sim/rules';
import { grownSave, metaRig } from '../../../test/metaRig';
import { freshSave, loadSave, SAVE_KEY } from '../../save';
import { UNITS_ECONOMY as E } from '../core/economy/units';
import { COUNT_MAX } from '../core/fields';
import { UNIT_LV_MAX } from '../core/metaState';
import { Power } from '../core/power';
import { UnitsSystem } from './units';

const OGRE = UNIT_KEYS.indexOf('ogre');

function rig(o: Parameters<typeof metaRig>[0] = {}) {
  const r = metaRig({ ...o, makers: { units: (h) => new UnitsSystem(h) } });
  return Object.assign(r, { units: r.hub.registry.get('units') });
}

/** A rig whose player holds exactly what the ogre's next level asks for. */
function paidUp(lv = 1) {
  const r = rig();
  r.save.meta.unitLv[OGRE] = lv;
  const step = r.units.next(OGRE)!;
  r.save.meta.cards[OGRE] = step.cards;
  r.save.meta.crowns = step.crowns;
  return Object.assign(r, { step });
}

describe('the price table', () => {
  it('has a price for every step to the top, each higher than the one before', () => {
    for (const row of [...E.cards, E.crowns]) {
      expect(row.length).toBe(UNIT_LV_MAX - 1);
      row.forEach((n, i) => expect(Number.isInteger(n) && n > (i ? row[i - 1]! : 0)).toBe(true));
    }
  });

  it('asks for fewer cards the rarer the troop', () => {
    for (let r = 1; r < E.cards.length; r++) E.cards[r]!.forEach((n, i) => expect(n).toBeLessThanOrEqual(E.cards[r - 1]![i]!));
  });

  it('reads the row of the troop\'s own rarity', () => {
    const { units } = rig();
    UNIT_KEYS.forEach((k, u) => expect(units.next(u)).toEqual({ cards: E.cards[UNITS[k].rarity]![0], crowns: E.crowns[0] }));
  });
});

describe('a level up', () => {
  it('takes the cards and the crowns and gives the level, in one write', () => {
    const r = paidUp(4), said = r.hear('unitUp');
    r.save.meta.cards[OGRE]! += 3;
    r.save.meta.crowns += 5;
    expect(r.units.upgrade(OGRE)).toBe(true);
    expect([r.save.meta.unitLv[OGRE], r.save.meta.cards[OGRE], r.save.meta.crowns, r.writes]).toEqual([5, 3, 5, 1]);
    const { meta } = JSON.parse(r.disk) as typeof r.save;
    expect([meta.unitLv[OGRE], meta.cards[OGRE], meta.crowns]).toEqual([5, 3, 5]);
    expect(said).toEqual([{ unit: OGRE, lv: 5 }]);
    expect(r.sent).toEqual([['spend', { to: 'unit_up', crowns: r.step.crowns, card: r.step.cards }], ['unit_up', { unit: OGRE, lv: 5 }]]);
  });

  it.each([['cards', () => [1, 0]], ['crowns', () => [0, 1]]] as const)('one short in %s: nothing is taken, written or said', (_, short) => {
    const r = paidUp(), [c, k] = short();
    r.save.meta.cards[OGRE]! -= c!;
    r.save.meta.crowns -= k!;
    const was = JSON.stringify(r.save);
    expect(r.units.ready(OGRE)).toBe(false);
    expect(r.units.upgrade(OGRE)).toBe(false);
    expect([JSON.stringify(r.save), r.writes, r.sent]).toEqual([was, 0, []]);
  });

  it('another troop\'s cards do not pay for it', () => {
    const r = paidUp();
    r.save.meta.cards = r.save.meta.cards.map((n, u) => (u === OGRE ? 0 : n + 999));
    expect(r.units.upgrade(OGRE)).toBe(false);
  });

  it('there is none after the last', () => {
    const r = rig();
    r.save.meta.unitLv[OGRE] = UNIT_LV_MAX;
    r.save.meta.cards[OGRE] = r.save.meta.crowns = 1e6;
    expect([r.units.next(OGRE), r.units.ready(OGRE), r.units.upgrade(OGRE)]).toEqual([null, false, false]);
    expect([r.save.meta.crowns, r.save.meta.unitLv[OGRE]]).toEqual([1e6, UNIT_LV_MAX]);
  });

  it('goes from the first to the last for exactly the sum of the table', () => {
    const r = rig(), sum = (a: readonly number[]) => a.reduce((x, y) => x + y, 0);
    r.save.meta.cards[OGRE] = sum(E.cards[UNITS.ogre.rarity]!);
    r.save.meta.crowns = sum(E.crowns);
    for (let lv = 2; lv <= UNIT_LV_MAX; lv++) expect(r.units.upgrade(OGRE)).toBe(true);
    expect([r.save.meta.unitLv[OGRE], r.save.meta.cards[OGRE], r.save.meta.crowns]).toEqual([UNIT_LV_MAX, 0, 0]);
  });

  it.each([-1, 10, 1.5, NaN])('no troop %s', (u) => {
    const r = rig();
    r.save.meta.crowns = 1e6;
    expect([r.units.next(u), r.units.ready(u), r.units.upgrade(u), r.writes]).toEqual([null, false, false, 0]);
  });
});

describe('cards nothing is left to buy with', () => {
  const card = (id: number, n: number) => ({ k: 'card' as const, id, n });

  it('has a price for each rarity, higher the rarer', () => {
    expect(E.spare).toHaveLength(E.cards.length);
    E.spare.forEach((n, i) => expect(Number.isInteger(n) && n > (i ? E.spare[i - 1]! : 0)).toBe(true));
  });

  it('a troop at the top gets crowns for them, by its rarity', () => {
    const { save, units } = rig();
    save.meta.unitLv = UNIT_KEYS.map(() => UNIT_LV_MAX);
    UNIT_KEYS.forEach((k, u) => expect(units.arrives(save, card(u, 3))).toEqual({ k: 'crowns', n: 3 * E.spare[UNITS[k].rarity]! }));
    expect(units.arrives(save, card(9, COUNT_MAX))).toEqual({ k: 'crowns', n: COUNT_MAX });
  });

  it('one level below it, another troop, another good: as it was', () => {
    const { save, units } = rig(), said = JSON.stringify(save.meta);
    save.meta.unitLv[OGRE] = UNIT_LV_MAX - 1;
    save.meta.unitLv[0] = UNIT_LV_MAX;
    for (const r of [card(OGRE, 3), card(1, 3), card(99, 3), card(-1, 3), { k: 'card' as const, n: 3 }, { k: 'breakcard' as const, id: 0, n: 3 }, { k: 'gems' as const, n: 3 }]) {
      expect(units.arrives(save, r)).toBe(r);
    }
    save.meta.unitLv[OGRE] = save.meta.unitLv[0] = 1;
    expect(JSON.stringify(save.meta)).toBe(said);
  });

  it('is asked about the save it is handed, not the live one', () => {
    const { save, units } = rig(), other = grownSave();
    other.meta.unitLv[OGRE] = UNIT_LV_MAX;
    expect([units.arrives(other, card(OGRE, 1)).k, units.arrives(save, card(OGRE, 1)).k]).toEqual(['crowns', 'card']);
  });

  it('come through the wallet as crowns, each at its rarity, and the others as cards: one write', () => {
    // every second troop is at the top and the others one level below it, then the other way round
    for (const odd of [0, 1]) {
      const r = rig(), said = r.hear('grant');
      r.save.meta.unitLv = UNIT_KEYS.map((_, u) => (u % 2 === odd ? UNIT_LV_MAX : UNIT_LV_MAX - 1));
      const items = UNIT_KEYS.map((k, u) => (u % 2 === odd ? { k: 'crowns' as const, n: (u + 1) * E.spare[UNITS[k].rarity]! } : card(u, u + 1)));
      const got = r.hub.wallet.grant(UNIT_KEYS.map((_, u) => card(u, u + 1)), 'match');
      expect(got).toEqual(items);
      expect(said).toEqual([{ items, from: 'match' }]);
      const crowns = items.reduce((sum, i) => sum + (i.k === 'crowns' ? i.n : 0), 0);
      expect([r.save.meta.crowns, r.save.meta.cards, r.writes]).toEqual([crowns, UNIT_KEYS.map((_, u) => (u % 2 === odd ? 0 : u + 1)), 1]);
      expect(JSON.parse(r.disk)).toEqual(r.save);
    }
  });

  it('stay cards where the system is not open', () => {
    const r = rig({ level: 0 });
    r.save.meta.unitLv[OGRE] = UNIT_LV_MAX;
    expect(r.hub.wallet.grant(card(OGRE, 3), 'match')).toEqual([card(OGRE, 3)]);
    expect([r.save.meta.cards[OGRE], r.save.meta.crowns]).toEqual([3, 0]);
  });

  it('those left over at the last level up are changed with it, whole in the first write', () => {
    const r = paidUp(UNIT_LV_MAX - 1), firsts: string[] = [], worth = 7 * E.spare[UNITS.ogre.rarity]!;
    r.save.meta.cards[OGRE]! += 7;
    r.hub.bus.on('grant', () => void firsts.push(r.disk));
    expect(r.units.upgrade(OGRE)).toBe(true);
    expect(firsts).toHaveLength(1);
    for (const disk of [firsts[0]!, r.disk]) {
      const { meta } = JSON.parse(disk) as typeof r.save;
      expect([meta.unitLv[OGRE], meta.cards[OGRE], meta.crowns]).toEqual([UNIT_LV_MAX, 0, worth]);
    }
    expect(r.sent.map(([name, d]) => [name, d.to ?? d.from ?? ''])).toEqual([['reward_grant', 'unit_spare'], ['spend', 'unit_spare'], ['spend', 'unit_up'], ['unit_up', '']]);
  });

  it('a level below the top keeps its left over cards', () => {
    const r = paidUp(UNIT_LV_MAX - 2);
    r.save.meta.cards[OGRE]! += 7;
    r.units.upgrade(OGRE);
    expect([r.save.meta.cards[OGRE], r.save.meta.crowns]).toEqual([7, 0]);
  });
});

describe('what a level is worth', () => {
  it('its percent on the troop\'s hp and damage, nothing on the others', () => {
    const r = rig();
    r.save.meta.unitLv[OGRE] = 8;
    const list = (pct: number) => UNIT_KEYS.map((k) => (k === 'ogre' ? 100 + pct * 7 : 100));
    expect(r.hub.loadout.compile(r.save, 'quick')).toEqual({ unitHp: list(E.hp), unitAtk: list(E.atk) });
  });

  it('power, with every level', () => {
    const r = rig();
    let was = r.hub.power();
    expect(was).toBe(Power.STANDARD);
    for (let lv = 2; lv <= UNIT_LV_MAX; lv++) {
      r.save.meta.unitLv[OGRE] = lv;
      r.hub.persist();
      expect(r.hub.power()).toBeGreaterThan(was);
      was = r.hub.power();
    }
  });

  it('can be seen beforehand without touching the save', () => {
    const r = paidUp(), was = JSON.stringify(r.save), next = r.hub.trial((m) => void m.unitLv[OGRE]!++), told = r.hub.power(next);
    expect(told).toBeGreaterThan(r.hub.power());
    expect([JSON.stringify(r.save), r.writes]).toEqual([was, 0]);
    r.units.upgrade(OGRE);
    expect(r.hub.power()).toBe(told);
  });
});

describe('the red dot', () => {
  it('counts the troops that can go up, and is gone when they have', () => {
    const r = rig();
    expect(r.hub.dots('units')).toBe(0);
    r.save.meta.crowns = E.crowns[0] * 2;
    r.save.meta.cards = UNIT_KEYS.map((_, u) => (u < 2 ? r.units.next(u)!.cards : 0));
    expect(r.hub.dots('units')).toBe(2);
    r.units.upgrade(0);
    expect(r.hub.dots('units')).toBe(1);
    r.units.upgrade(1);
    expect(r.hub.dots('units')).toBe(0);
  });

  it('is that of the save asked about, not of the live one', () => {
    const r = rig(), other = grownSave();
    other.meta.crowns = 1e5;
    other.meta.cards[OGRE] = 99;
    expect([r.units.dots(other), r.units.dots(r.save)]).toEqual([1, 0]);
  });

  it('is not lit at the top', () => {
    const r = rig();
    r.save.meta.unitLv = UNIT_KEYS.map(() => UNIT_LV_MAX);
    r.save.meta.cards = UNIT_KEYS.map(() => 1e6);
    r.save.meta.crowns = 1e8;
    expect(r.hub.dots('units')).toBe(0);
  });
});

describe('where it is not open', () => {
  const rich = () => {
    const s = grownSave();
    s.meta.unitLv = UNIT_KEYS.map(() => 10);
    s.meta.cards = UNIT_KEYS.map(() => 9999);
    s.meta.crowns = 1e6;
    return s;
  };

  it('off (META_LEVEL 0): no numbers, no dot, no level to buy, whatever the save holds', () => {
    const r = rig({ level: 0, save: rich() }), was = JSON.stringify(r.save);
    r.hub.start();
    expect([r.hub.loadout.compile(r.save, 'quick'), r.hub.power(), r.hub.dots('units')]).toEqual([{}, Power.STANDARD, 0]);
    expect(r.units.upgrade(OGRE)).toBe(false);
    expect([JSON.stringify(r.save), r.writes, r.sent]).toEqual([was, 0, []]);
  });

  it('before the tutorial is done: the same', () => {
    const save = rich();
    save.tutorialDone = false;
    const r = rig({ save });
    expect([r.hub.loadout.compile(save, 'quick'), r.hub.dots('units'), r.units.upgrade(OGRE)]).toEqual([{}, 0, false]);
  });

  it('a new player\'s first save asks for nothing and changes no match', () => {
    const save = { ...freshSave(), tutorialDone: true }, r = rig({ save });
    expect([r.hub.loadout.compile(save, 'quick'), r.hub.dots('units')]).toEqual([{}, 0]);
  });
});

describe('a broken save', () => {
  const load = (meta: unknown) => loadSave({ getItem: (k: string) => (k === SAVE_KEY ? JSON.stringify({ tutorialDone: true, meta }) : null), setItem: () => {}, removeItem: () => {} } as never);

  it.each([
    ['no meta part (an old player)', undefined],
    ['not an object', 'x'],
    ['lists of the wrong length', { unitLv: [3], cards: [5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5] }],
    ['no lists', { unitLv: 7, cards: null, crowns: 'many' }],
    ['values out of range', { unitLv: [0, -1, 99, 1.5, null, 'a', {}, 1e300, 15, 2], cards: [-5, 1e300, 'x', null, 3, 4, 5, 6, 7, 8], crowns: -3 }],
  ])('%s: every question has a sane answer', (_, meta) => {
    const r = rig({ save: load(meta) });
    r.hub.wallet.grant({ k: 'crowns', n: 5000 }, 'test');
    UNIT_KEYS.forEach((__, u) => {
      const lv = r.save.meta.unitLv[u]!, step = r.units.next(u);
      expect(Number.isInteger(lv) && lv >= 1 && lv <= UNIT_LV_MAX).toBe(true);
      expect(step === null).toBe(lv === UNIT_LV_MAX);
      const could = r.units.ready(u);
      expect(r.units.upgrade(u)).toBe(could);
      expect(r.save.meta.unitLv[u]).toBe(lv + (could ? 1 : 0));
    });
    expect(Number.isInteger(r.hub.power())).toBe(true);
    expect(r.hub.dots('units')).toBeGreaterThanOrEqual(0);
  });
});
