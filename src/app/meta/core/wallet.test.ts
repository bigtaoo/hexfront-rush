import { describe, expect, it } from 'vitest';
import { metaRig } from '../../../test/metaRig';
import { freshSave } from '../../save';
import { xpAt } from './economy/commander';
import { COUNT_MAX } from './fields';
import type { SystemMakers } from './metaRegistry';
import { GEAR_MAX, META_STATE } from './metaState';
import { GEAR_N, gearId, type Cost, type Reward } from './reward';

function rig(goods: Partial<ReturnType<typeof META_STATE.fresh>> = {}) {
  const r = metaRig();
  Object.assign(r.save.meta, goods);
  return Object.assign(r, { wallet: r.hub.wallet });
}

describe('the wallet: paying', () => {
  it('takes the price, runs the change, saves once, and says it', () => {
    const r = rig({ crowns: 100 });
    r.save.meta.cards[3] = 6;
    const said = r.hear('spend');
    let had = -1;
    expect(r.wallet.spend([{ k: 'crowns', n: 30 }, { k: 'card', id: 3, n: 4 }], 'unit_up', () => {
      had = r.wallet.count('crowns');
      r.save.meta.unitLv[3] = 2;
    })).toBe(true);
    expect(had).toBe(70);
    expect([r.save.meta.crowns, r.save.meta.cards[3], r.writes]).toEqual([70, 2, 1]);
    expect(JSON.parse(r.disk).meta.unitLv[3]).toBe(2);
    expect(r.sent).toEqual([['spend', { to: 'unit_up', crowns: 30, card: 4 }]]);
    expect(said).toEqual([{ to: 'unit_up', costs: [{ k: 'crowns', n: 30 }, { k: 'card', id: 3, n: 4 }] }]);
  });

  it('too little: nothing is taken, changed, saved or said', () => {
    const r = rig({ crowns: 29 });
    const before = JSON.stringify(r.save);
    expect(r.wallet.spend({ k: 'crowns', n: 30 }, 'x', () => (r.save.meta.unitLv[0] = 9))).toBe(false);
    expect(JSON.stringify(r.save)).toBe(before);
    expect([r.writes, r.sent.length]).toEqual([0, 0]);
  });

  it('several costs: all of them or none, whichever one is short', () => {
    const costs: Cost[] = [{ k: 'crowns', n: 10 }, { k: 'gems', n: 10 }, { k: 'card', id: 1, n: 10 }];
    for (let short = 0; short < 3; short++) {
      const r = rig({ crowns: short === 0 ? 9 : 10, gems: short === 1 ? 9 : 10 });
      r.save.meta.cards[1] = short === 2 ? 9 : 10;
      const before = JSON.stringify(r.save);
      expect(r.wallet.has(costs)).toBe(false);
      expect(r.wallet.spend(costs, 'x')).toBe(false);
      expect(JSON.stringify(r.save)).toBe(before);
    }
  });

  it('looks into another save when given one, and leaves both alone', () => {
    const r = rig({ crowns: 5 }), other = structuredClone(r.save);
    other.meta.crowns = 30;
    other.meta.cards[3] = 4;
    const cost: Cost[] = [{ k: 'crowns', n: 30 }, { k: 'card', id: 3, n: 4 }], before = JSON.stringify([r.save, other]);
    expect([r.wallet.has(cost), r.wallet.has(cost, other)]).toEqual([false, true]);
    expect([r.wallet.count('crowns'), r.wallet.count('crowns', undefined, other), r.wallet.count('card', 3, other)]).toEqual([5, 30, 4]);
    expect(JSON.stringify([r.save, other])).toBe(before);
  });

  it('the same good twice is one price, not two looks at the same purse', () => {
    const r = rig({ gems: 15 });
    expect(r.wallet.spend([{ k: 'gems', n: 10 }, { k: 'gems', n: 10 }], 'x')).toBe(false);
    expect(r.save.meta.gems).toBe(15);
    expect(r.wallet.spend([{ k: 'gems', n: 10 }, { k: 'gems', n: 5 }], 'x')).toBe(true);
    expect(r.save.meta.gems).toBe(0);
  });

  it('a price that makes no sense cannot be paid', () => {
    const r = rig({ crowns: 100, gems: 100 });
    const bad = [{ k: 'crowns', n: -5 }, { k: 'crowns', n: 1.5 }, { k: 'crowns', n: NaN }, { k: 'xp', n: 1 }, { k: 'toString', n: 1 }, { k: 'card', n: 1 }, { k: 'card', id: 99, n: 1 }];
    for (const c of bad) expect(r.wallet.spend([{ k: 'gems', n: 1 }, c as Cost], 'x')).toBe(false);
    expect([r.save.meta.crowns, r.save.meta.gems]).toEqual([100, 100]);
  });

  it('something free changes and saves, and is no spending', () => {
    const r = rig();
    expect(r.wallet.spend([], 'x', () => (r.save.meta.unitLv[0] = 2))).toBe(true);
    expect(r.wallet.spend({ k: 'crowns', n: 0 }, 'x')).toBe(true);
    expect([r.save.meta.unitLv[0], r.writes, r.sent.length]).toEqual([2, 2, 0]);
  });
});

describe('the wallet: giving', () => {
  it('puts every kind where it belongs', () => {
    const r = rig();
    const all: Reward[] = [
      { k: 'crowns', n: 1 }, { k: 'gems', n: 2 }, { k: 'ticket', n: 3 }, { k: 'plans', n: 4 }, { k: 'medal', n: 5 }, { k: 'shard', n: 6 }, { k: 'forge', n: 7 }, { k: 'egg', n: 8 },
      { k: 'card', id: 2, n: 9 }, { k: 'breakcard', id: 3, n: 10 }, { k: 'relic', id: 4, n: 1 }, { k: 'skin', id: 5, n: 1 }, { k: 'piece', id: 6, n: 2 }, { k: 'frame', id: 7, n: 1 }, { k: 'gear', id: 8, n: 2 },
    ];
    expect(r.wallet.grant(all, 'test')).toEqual(all);
    const m = r.save.meta;
    expect([m.crowns, m.gems, m.tickets, m.plans, m.medals, m.shards, m.forge, m.eggs, m.cards[2], m.breakcards[3]]).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect([m.relics.lv, m.skins.stars, m.pieces, m.frames]).toEqual([{ 4: 1 }, { 5: 1 }, { 6: 2 }, [7]]);
    expect(m.gear.items.map((i) => [i.uid, i.id])).toEqual([[1, 8], [2, 8]]);
    expect(m.gear.items[0]!.seed).not.toBe(m.gear.items[1]!.seed);
    // and what it wrote is what the save reads back
    expect(META_STATE.clean(JSON.parse(JSON.stringify(m)))).toEqual(m);
    expect(r.writes).toBe(1);
  });

  it('gives what an open system says a reward comes as: one write, and only that is shown and said', () => {
    // troop 3's cards are ten crowns each once the player has one
    const makers: SystemMakers = { units: () => ({ id: 'units', arrives: (s, r) => (r.k === 'card' && r.id === 3 && s.meta.cards[3] ? { k: 'crowns', n: r.n * 10 } : r) }) };
    const r = metaRig({ makers }), { wallet } = r.hub, said = r.hear('grant');
    const got = wallet.grant([{ k: 'card', id: 3, n: 1 }, { k: 'card', id: 3, n: 4 }, { k: 'card', id: 2, n: 5 }, { k: 'card', id: 3, n: 1.5 }], 'match');
    // each is asked about with the ones before it already in; a card and a half is still nonsense
    const items = [{ k: 'card', id: 3, n: 1 }, { k: 'crowns', n: 40 }, { k: 'card', id: 2, n: 5 }];
    expect(got).toEqual(items);
    expect(said).toEqual([{ items, from: 'match' }]);
    expect(r.sent).toEqual([['reward_grant', { from: 'match', card: 6, crowns: 40 }]]);
    expect([r.save.meta.cards[3], r.save.meta.cards[2], r.save.meta.crowns, r.writes]).toEqual([1, 5, 40, 1]);
    // a system that is not open is not asked
    const shut = metaRig({ makers, save: freshSave() });
    shut.save.meta.cards[3] = 1;
    expect(shut.hub.gate.open('units')).toBe(false);
    expect(shut.hub.wallet.grant({ k: 'card', id: 3, n: 4 }, 'match')).toEqual([{ k: 'card', id: 3, n: 4 }]);
  });

  it('a second copy arrives as what it is worth', () => {
    const r = rig();
    expect(r.wallet.grant({ k: 'relic', id: 4, n: 2 }, 't')).toEqual([{ k: 'relic', id: 4, n: 1 }]);
    expect(r.save.meta.shards).toBe(10);
    expect(r.wallet.grant({ k: 'relic', id: 4, n: 1 }, 't')).toEqual([{ k: 'shard', n: 10 }]);
    r.wallet.grant({ k: 'skin', id: 5, n: 1 }, 't');
    r.wallet.grant({ k: 'skin', id: 5, n: 1 }, 't');
    expect([r.save.meta.skins.stars, r.save.meta.skins.spare]).toEqual([{ 5: 1 }, { 5: 1 }]);
    r.wallet.grant({ k: 'frame', id: 7, n: 1 }, 't');
    expect(r.wallet.grant({ k: 'frame', id: 7, n: 1 }, 't')).toEqual([]);
    expect(r.save.meta.frames).toEqual([7]);
  });

  it('gear, skins and pieces are numbered from 0, and there are only so many of each', () => {
    const r = rig();
    const firsts: Reward[] = [{ k: 'gear', id: 0, n: 1 }, { k: 'skin', id: 0, n: 2 }, { k: 'piece', id: 0, n: 1 }, { k: 'gear', id: 23, n: 1 }, { k: 'skin', id: 9, n: 1 }, { k: 'piece', id: 11, n: 1 }];
    expect(r.wallet.grant(firsts, 't')).toEqual(firsts);
    const m = r.save.meta;
    expect([m.gear.items.map((i) => i.id), m.skins.stars, m.skins.spare, m.pieces]).toEqual([[0, 23], { 0: 1, 9: 1 }, { 0: 1 }, { 0: 1, 11: 1 }]);
    expect(META_STATE.clean(JSON.parse(JSON.stringify(m)))).toEqual(m);
    // 0 is no relic and the plain frame, which everybody has
    const none: Reward[] = [{ k: 'gear', id: 24, n: 1 }, { k: 'skin', id: 10, n: 1 }, { k: 'piece', id: 12, n: 1 }, { k: 'gear', id: -1, n: 1 }, { k: 'piece', n: 1 }, { k: 'relic', id: 0, n: 1 }, { k: 'frame', id: 0, n: 1 }];
    expect(r.wallet.grant(none, 't')).toEqual([]);
  });

  it('gear past a full bag comes as the stones it would be taken apart for, by its grade', () => {
    const r = rig(), { salvage } = r.hub.registry.get('gear');
    r.wallet.grant({ k: 'gear', id: 1, n: GEAR_MAX }, 't');
    for (const grade of [0, 1, 2, 3]) {
      const id = gearId(4, grade), had = r.save.meta.forge;
      const worth = salvage.value([{ uid: 1, id, lv: 0, seed: 1, rolls: 0, aff: [], lock: false }]);
      expect(r.wallet.grant({ k: 'gear', id, n: 1 }, 't')).toEqual(worth);
      expect(r.save.meta.forge - had).toBe(worth[0]!.n);
      expect(r.wallet.grant({ k: 'gear', id, n: 2 }, 't')).toEqual([{ k: 'forge', n: 2 * worth[0]!.n }]);
    }
    expect(r.save.meta.gear.items).toHaveLength(GEAR_MAX);
  });

  it('a relic there is no such number of is dropped', () => {
    const r = rig();
    expect(r.wallet.grant([0, 6, 99, 1.5].map((id): Reward => ({ k: 'relic', id, n: 2 })), 't')).toEqual([]);
    expect([r.save.meta.relics.lv, r.save.meta.shards]).toEqual([{}, 0]);
    const all = [1, 2, 3, 4, 5].map((id): Reward => ({ k: 'relic', id, n: 1 }));
    expect(r.wallet.grant(all, 't')).toEqual(all);
  });

  it('says how many places the bag has left, and counts only what is a piece', () => {
    const r = rig();
    expect(r.wallet.gearRoom()).toBe(GEAR_MAX);
    r.wallet.grant({ k: 'gear', id: 1, n: 3 }, 't');
    expect(r.wallet.gearRoom()).toBe(GEAR_MAX - 3);
    // a number that stands for no piece shows nowhere, so it takes up nothing
    r.save.meta.gear.items[1]!.id = GEAR_N;
    expect(r.wallet.gearRoom()).toBe(GEAR_MAX - 2);
    const { items } = r.save.meta.gear;
    r.wallet.grant({ k: 'gear', id: 1, n: GEAR_MAX - 2 }, 't');
    expect(r.wallet.gearRoom()).toBe(0);
    // what makes way is taken out of the list itself: a system may hold it (D566)
    expect(r.save.meta.gear.items).toBe(items);
    // and none of the pieces is lost when the save is read back
    expect(META_STATE.clean(JSON.parse(r.disk).meta).gear.items.filter((i) => i.id === 1)).toHaveLength(GEAR_MAX);
  });

  it('drops what makes no sense and gives the rest', () => {
    const r = rig();
    const bad = [{ k: 'crowns', n: -5 }, { k: 'gems', n: 0.5 }, { k: 'card', n: 3 }, { k: 'card', id: 99, n: 3 }, { k: 'relic', n: 1 }, { k: 'nope', n: 1 }, { k: 'crowns', n: 4 }] as Reward[];
    expect(r.wallet.grant(bad, 't')).toEqual([{ k: 'crowns', n: 4 }]);
    expect(r.sent).toEqual([['reward_grant', { from: 't', crowns: 4 }]]);
  });

  it('never goes past the most', () => {
    const r = rig({ crowns: COUNT_MAX - 1 });
    r.wallet.grant({ k: 'crowns', n: 50 }, 't');
    expect(r.save.meta.crowns).toBe(COUNT_MAX);
  });

  it('a claim is marked in the same save as its goods, even an empty one', () => {
    const r = rig();
    r.wallet.grant({ k: 'crowns', n: 5 }, 't', () => (r.save.meta.checkin.n = 1));
    expect(JSON.parse(r.disk).meta).toMatchObject({ crowns: 5, checkin: { n: 1 } });
    r.wallet.grant([], 't', () => (r.save.meta.checkin.n = 2));
    expect(JSON.parse(r.disk).meta.checkin.n).toBe(2);
    expect(r.sent).toHaveLength(1);
  });

  it('says the commander\'s level when experience raises it', () => {
    const r = rig({ xp: 0 });
    const said = r.hear('level');
    r.wallet.grant({ k: 'xp', n: 5 }, 't');
    expect(said).toEqual([]);
    r.wallet.grant({ k: 'xp', n: xpAt(4) }, 't');
    expect(said).toEqual([{ lv: 4, was: 1 }]);
  });
});
