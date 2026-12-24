// The gear's rules: what an affix is and how it is stored, what the slots give, putting on, forging,
// rolling again, taking apart, what matches drop, and that nothing happens where the gear is not open.

import { describe, expect, it, vi } from 'vitest';
import { grownSave, metaRig } from '../../../test/metaRig';
import { freshSave, loadSave, SAVE_KEY } from '../../save';
import { GEAR_ECONOMY as E } from '../core/economy/gear';
import type { MatchDone } from '../core/metaBus';
import { GEAR_MAX, UNITS_N, type GearItem } from '../core/metaState';
import { gearGrade, gearId, gearSlot } from '../core/reward';
import { affixesOf, affixOf, allAffixes, codesOf, rollAgain, waiting } from './affixes';
import { GearSystem } from './gear';
import { forgeLevel, gainsOf, inAll, mainOf, nextPair, pieceWorth } from './pieces';

const ARMOR = 1, BOOTS = 3, WEAPON = 4;
const GRADES = [0, 1, 2, 3];
const LEVELS = Array.from({ length: E.lvMax + 1 }, (_, i) => i);

function rig(o: Parameters<typeof metaRig>[0] = {}) {
  const r = metaRig({ ...o, makers: { gear: (h) => new GearSystem(h) } });
  let next = r.save.meta.gear.next;
  const add = (slot: number, grade: number, more: Partial<GearItem> = {}): GearItem => {
    const it = { uid: ++next, id: gearId(slot, grade), lv: 0, seed: 1000 + next, rolls: 0, aff: [], lock: false, ...more };
    r.save.meta.gear.items.push(it);
    r.save.meta.gear.next = next;
    return it;
  };
  return Object.assign(r, { gear: r.hub.registry.get('gear'), add, side: () => r.hub.loadout.compile(r.save, 'quick') });
}
const rich = (r: ReturnType<typeof rig>, n = 1e6): void => void Object.assign(r.save.meta, { forge: n, crowns: n });
const piece = (id: number, seed: number, more: Partial<GearItem> = {}): GearItem => ({ uid: 1, id, lv: 0, seed, rolls: 0, aff: [], lock: false, ...more });
const stored = (json: string) => ({ getItem: (k: string) => (k === SAVE_KEY ? json : null), setItem: () => {} });
const win = (mode: MatchDone['mode'] = 'arena', won = true): MatchDone => ({
  kind: { kind: 'quick' }, mode, won, secs: 90, goals: 0, flips: 0, units: {}, builds: {}, events: {},
});

describe('affixes', () => {
  it('are drawn from the seed: as many as the grade has, no two of a kind, the same every time', () => {
    for (const g of GRADES) for (let seed = 1; seed < 300; seed++) {
      const it = piece(gearId(WEAPON, g), seed), row = affixesOf(it);
      expect(row.length).toBe(E.affixes[g]);
      expect(new Set(row.map((a) => Math.floor(a.code / 10))).size).toBe(row.length);
      expect(codesOf({ ...it })).toEqual(codesOf(it));
    }
  });

  it('come double as often as the table says', () => {
    for (const g of [1, 2, 3]) {
      const rows = Array.from({ length: 3000 }, (_, i) => affixesOf(piece(gearId(0, g), i + 1))).flat();
      expect(Math.abs(100 * rows.filter((a) => a.double).length / rows.length - E.double[g]!)).toBeLessThan(2.5);
    }
  });

  it('read back from the number they are stored as; other numbers say nothing', () => {
    for (const a of allAffixes()) expect(affixOf(a.code)).toEqual(a);
    const good = new Set(allAffixes().map((a) => a.code));
    for (let code = -20; code < 400; code++) if (!good.has(code)) expect(affixOf(code)).toBeNull();
  });

  it('are never one that gives nothing', () => {
    for (const a of allAffixes()) expect(a.pct).toBeGreaterThan(0);
  });

  it('fall back to the seed where what is stored makes no sense', () => {
    const it = piece(gearId(0, 3), 5), own = codesOf(it), [a, b] = own as [number, number];
    for (const aff of [[a], [a, b], [...own, a]]) {
      expect(codesOf({ ...it, aff })).toEqual(own);
      expect(waiting({ ...it, aff })).toBeNull();
    }
  });

  it('lose only the one that is no longer given: it alone is made up for, always by the same', () => {
    const it = piece(gearId(0, 3), 5, { rolls: 4 }), [a, b, c] = codesOf(piece(gearId(0, 3), 77)) as [number, number, number];
    const castle = 10 * (2 * UNITS_N + 3) + 1; // in the numbering, but the table gives nothing for it
    expect(affixOf(castle)).toBeNull();
    for (const [aff, at] of [[[castle, b, c], 0], [[a, 7, c], 1], [[a, b, 9999], 2], [[a, b, a], 2]] as const) {
      const now = codesOf({ ...it, aff: [...aff] });
      now.forEach((code, i) => i !== at && expect(code).toBe(aff[i]));
      expect(affixOf(now[at]!)).not.toBeNull();
      expect(new Set(now.map((x) => Math.floor(x / 10))).size).toBe(3);
      expect(codesOf({ ...it, aff: [...aff] })).toEqual(now);
    }
  });

  it('keep an open choice open when one of its six goes, held ones the same on both sides', () => {
    const r = rig(), it = r.add(WEAPON, 3), castle = 10 * (2 * UNITS_N + 3) + 1;
    const [a, b, c] = codesOf(piece(gearId(0, 3), 77)) as [number, number, number];
    it.aff = [castle, b, c, castle, b, a];
    const was = codesOf(it), news = waiting(it)!.map((x) => x.code);
    expect([was.slice(1), news.slice(1)]).toEqual([[b, c], [b, a]]);
    expect(r.gear.reroll.take(it.uid, true)).toBe(true);
    expect([codesOf(it), it.aff]).toEqual([news, news]);
  });

  it('survive a change of the table: one kind taken out of it takes out one affix', async () => {
    const it = piece(gearId(0, 3), 5), own = codesOf(it), gone = affixOf(own[1]!)!;
    vi.resetModules();
    vi.doMock('../core/economy/gear', async (real) => {
      const m = await real<typeof import('../core/economy/gear')>(), affix = structuredClone(m.GEAR_ECONOMY.affix) as unknown as Record<string, number | number[]>;
      if (gone.unit === undefined) affix[gone.stat] = 0;
      else (affix[gone.stat] as number[])[gone.unit] = 0;
      return { ...m, GEAR_ECONOMY: { ...m.GEAR_ECONOMY, affix } };
    });
    const after = await import('./affixes');
    vi.doUnmock('../core/economy/gear');
    vi.resetModules();
    expect(after.affixOf(own[1]!)).toBeNull();
    const now = after.codesOf({ ...it, rolls: 1, aff: own });
    expect([now[0], now[2]]).toEqual([own[0], own[2]]);
    expect(after.affixOf(now[1]!)).not.toBeNull();
  });

  it('rolled again keep what is held and always bring something else', () => {
    for (let seed = 1; seed < 200; seed++) {
      const it = piece(gearId(0, 3), seed), was = codesOf(it), held = [seed % 3];
      const now = rollAgain(it, held);
      expect(now[held[0]!]).toBe(was[held[0]!]);
      expect(now.every((c) => was.includes(c))).toBe(false);
      expect(new Set(now.map((c) => Math.floor(c / 10))).size).toBe(3);
      expect(rollAgain(it, held)).toEqual(now);
    }
  });
});

describe('what a slot gives', () => {
  it('grows by one pair of troops a level, every troop as often as the others', () => {
    for (const lv of LEVELS.slice(0, -1)) {
      const sum = (l: number) => { const m = mainOf(l); return m.all * UNITS_N + m.more.length * E.pairPct; };
      expect(sum(lv + 1) - sum(lv)).toBeCloseTo(2 * E.pairPct);
      expect(nextPair(lv).length).toBe(2);
    }
    expect(nextPair(E.lvMax)).toEqual([]);
    expect(mainOf(E.lvMax)).toEqual({ all: E.main + E.lvMax / E.pairs.length * E.pairPct, more: [] });
  });

  it('reaches the match and the power, and the buildings through the affixes', () => {
    const r = rig(), was = r.hub.power(), a = affixOf(10 * (2 * UNITS_N + 1) + 11);
    const it = r.add(ARMOR, 1, { aff: [a!.code] });
    expect(r.hub.power()).toBe(was);
    const plain = r.side();
    r.gear.bag.wear(it.uid);
    expect(r.hub.power()).toBeGreaterThan(was);
    expect(r.side()).not.toEqual(plain);
    expect(r.side()!.unitHp![0]! - (plain?.unitHp?.[0] ?? 100)).toBeCloseTo(E.main, 0);
  });

  it('is worth to the power what the economy table counts with', () => {
    for (const g of GRADES) {
      const all = Array.from({ length: 6 * 200 }, (_, i) => pieceWorth(piece(gearId(i % 6, g), i + 1)));
      // the slot's own stat is half of "hp and damage alike"
      const pct = E.main / 2 + inAll(all.reduce((a, b) => a + b, 0) / all.length);
      expect(Math.abs(pct - E.grade[g]!)).toBeLessThan(0.02);
    }
    const [low, top] = [0, E.lvMax].map((lv) => gainsOf(piece(gearId(0, 0), 1, { lv })).reduce((a, x) => a + x.pct * (x.unit === undefined ? UNITS_N : 1), 0) / UNITS_N / 2) as [number, number];
    expect((top - low) / E.lvMax).toBeCloseTo(E.perLevel);
  });
});

describe('the bag', () => {
  it('puts on, moves the forging over and hands the old level down; taken off it stays there', () => {
    const r = rig(), old = r.add(BOOTS, 0, { lv: 4 }), it = r.add(BOOTS, 2), other = r.add(ARMOR, 0);
    r.gear.bag.wear(old.uid);
    const worn = r.hear('gearWorn'), writes = r.writes;
    expect(r.gear.bag.wear(it.uid)).toBe(true);
    expect([it.lv, old.lv, other.lv]).toEqual([4, 0, 0]);
    expect(worn).toEqual([{ slot: BOOTS, id: it.id }]);
    expect(r.writes).toBe(writes + 1);
    expect(r.gear.bag.wear(it.uid)).toBe(false);
    expect(r.gear.bag.wear(999)).toBe(false);
    expect(r.gear.bag.off(BOOTS)).toBe(true);
    expect(r.gear.bag.off(BOOTS)).toBe(false);
    expect([it.lv, worn.at(-1)]).toEqual([4, { slot: BOOTS, id: -1 }]);
    r.gear.bag.wear(old.uid);
    expect([it.lv, old.lv]).toEqual([0, 4]);
  });

  it('puts on the best of everything in one write, and then has nothing better', () => {
    const r = rig();
    for (let i = 0; i < 60; i++) r.add(i % 6, i % 4);
    const writes = r.writes, was = r.hub.power();
    expect(r.hub.dots('gear')).toBeGreaterThanOrEqual(6);
    expect(r.gear.bag.wearBest()).toBe(6);
    expect(r.writes).toBe(writes + 1);
    expect(r.hub.power()).toBeGreaterThan(was);
    expect([r.gear.bag.better(), r.gear.bag.wearBest(), r.hub.dots('gear')]).toEqual([[], 0, 0]);
    r.save.meta.gear.worn.forEach((uid, slot) => expect(gearSlot(r.gear.bag.find(uid)!.id)).toBe(slot));
  });

  it('never calls a piece better that lowers the power', () => {
    const r = rig();
    for (let i = 0; i < 40; i++) {
      r.add(WEAPON, 1 + i % 3);
      const was = r.hub.power(), better = r.gear.bag.better();
      if (better.length) r.gear.bag.wearBest();
      expect(r.hub.power()).toBeGreaterThanOrEqual(was);
    }
  });

  it('makes nothing of a number worn that is not there or belongs elsewhere', () => {
    const r = rig(), it = r.add(ARMOR, 1), was = r.hub.power();
    r.save.meta.gear.worn = [it.uid, 777, 0, 0, 0, 0];
    expect(r.hub.power()).toBe(was);
    expect(r.gear.bag.worn(0)).toBeNull();
    expect(r.gear.forge.forge(0)).toBe(false);
  });

  it('says when it fills up and when it is full; what is found then turns into stones', () => {
    const r = rig();
    for (let i = 0; i < GEAR_MAX - 21; i++) r.add(ARMOR, 0);
    expect(r.gear.bag.near).toBe(false);
    r.add(ARMOR, 0);
    expect([r.gear.bag.near, r.gear.bag.low, r.gear.bag.full]).toEqual([true, false, false]);
    for (let i = 0; i < 10; i++) r.add(ARMOR, 0);
    expect([r.gear.bag.room, r.gear.bag.low]).toEqual([10, false]);
    r.add(ARMOR, 0);
    expect([r.gear.bag.room, r.gear.bag.low]).toEqual([9, true]);
    for (let i = 0; i < 9; i++) r.add(ARMOR, 0);
    expect(r.gear.bag.full).toBe(true);
    expect(r.hub.wallet.grant([{ k: 'gear', n: 1, id: gearId(ARMOR, 3) }], 'test')[0]!.k).toBe('forge');
    expect(r.gear.bag.used).toBe(GEAR_MAX);
  });

  it('counts its places as the wallet does: what is no piece takes none', () => {
    const r = rig();
    for (let i = 0; i < 3; i++) r.add(ARMOR, 0);
    r.save.meta.gear.items.push({ ...r.add(ARMOR, 0), uid: 900, id: 99 }); // the fourth, and no piece
    expect([r.gear.bag.used, r.gear.bag.room, r.hub.wallet.gearRoom()]).toEqual([4, GEAR_MAX - 4, GEAR_MAX - 4]);
  });
});

describe('forging', () => {
  it('pays and gives in one write, up to the top and no further', () => {
    const r = rig(), it = r.add(ARMOR, 0), forged = r.hear('forged');
    r.gear.bag.wear(it.uid);
    rich(r);
    for (const lv of LEVELS.slice(1)) {
      const step = r.gear.forge.next(ARMOR)!, { forge, crowns } = r.save.meta, writes = r.writes, was = r.hub.power();
      expect(r.gear.forge.forge(ARMOR)).toBe(true);
      expect([forge - r.save.meta.forge, crowns - r.save.meta.crowns, r.writes - writes, it.lv]).toEqual([step.stones, step.crowns, 1, lv]);
      expect(r.hub.power()).toBeGreaterThanOrEqual(was);
      expect(forged.at(-1)).toEqual({ id: it.id, lv });
    }
    expect([r.gear.forge.next(ARMOR), r.gear.forge.forge(ARMOR), it.lv]).toEqual([null, false, E.lvMax]);
  });

  it('takes nothing when either is missing, and its dot shows only when both are there', () => {
    const r = rig(), it = r.add(ARMOR, 0);
    r.gear.bag.wear(it.uid);
    const step = r.gear.forge.next(ARMOR)!;
    for (const [forge, crowns] of [[step.stones - 1, step.crowns], [step.stones, step.crowns - 1]] as const) {
      Object.assign(r.save.meta, { forge, crowns });
      expect([r.gear.forge.forge(ARMOR), r.hub.dots('gear')]).toEqual([false, 0]);
      expect([r.save.meta.forge, r.save.meta.crowns, it.lv]).toEqual([forge, crowns, 0]);
    }
    Object.assign(r.save.meta, { forge: step.stones, crowns: step.crowns });
    expect(r.hub.dots('gear')).toBe(1);
    r.gear.forge.forge(ARMOR);
    expect(r.hub.dots('gear')).toBe(0);
  });
});

describe('rolling again', () => {
  it('keeps the old until the player chooses, and can be turned down', () => {
    const r = rig(), it = r.add(WEAPON, 3), was = codesOf(it);
    rich(r);
    const writes = r.writes, power = r.hub.power();
    expect(r.gear.reroll.roll(it.uid)).toBe(true);
    expect(r.writes).toBe(writes + 1);
    expect(1e6 - r.save.meta.forge).toBe(E.reroll[3]);
    expect([codesOf(it), r.hub.power()]).toEqual([was, power]);
    const news = waiting(it)!.map((a) => a.code);
    expect(news).not.toEqual(was);
    expect(r.gear.reroll.roll(it.uid)).toBe(false); // one choice at a time
    expect(r.gear.reroll.take(it.uid, false)).toBe(true);
    expect([codesOf(it), waiting(it), r.gear.reroll.take(it.uid, true)]).toEqual([was, null, false]);
    r.gear.reroll.roll(it.uid);
    const again = waiting(it)!.map((a) => a.code);
    expect(again).not.toEqual(news);
    r.gear.reroll.take(it.uid, true);
    expect(codesOf(it)).toEqual(again);
  });

  it('survives a reload with the choice still open, and the same roll comes back', () => {
    const r = rig(), it = r.add(WEAPON, 2);
    rich(r);
    r.gear.reroll.roll(it.uid);
    const back = loadSave(stored(r.disk)).meta.gear.items.find((i) => i.uid === it.uid)!;
    expect(waiting(back)).toEqual(waiting(it));
    expect(waiting(back)!.map((a) => a.code)).toEqual(rollAgain(piece(it.id, it.seed), []));
  });

  it('asks gems for what is held, and will not roll with all of it held, or a piece without any', () => {
    const r = rig(), it = r.add(WEAPON, 2), plain = r.add(WEAPON, 0), was = codesOf(it);
    rich(r);
    r.save.meta.gems = E.hold;
    expect(r.gear.reroll.roll(it.uid, [0, 1])).toBe(false);
    expect(r.gear.reroll.roll(plain.uid)).toBe(false);
    expect(r.gear.reroll.roll(it.uid, [1, 1, 9, -1])).toBe(true);
    expect([r.save.meta.gems, waiting(it)![1]!.code]).toEqual([0, was[1]]);
    r.gear.reroll.take(it.uid, true);
    expect(r.gear.reroll.roll(it.uid, [0])).toBe(false);
    expect(waiting(it)).toBeNull();
  });
});

describe('taking apart', () => {
  it('gives back everything forged, once, in one write; not what is worn or locked', () => {
    const r = rig(), worn = r.add(ARMOR, 0), locked = r.add(ARMOR, 0), it = r.add(WEAPON, 1);
    r.gear.bag.wear(worn.uid);
    r.gear.bag.lock(locked.uid, true);
    r.gear.bag.wear(it.uid);
    rich(r);
    for (let i = 0; i < 3; i++) r.gear.forge.forge(WEAPON);
    r.gear.bag.off(WEAPON);
    const writes = r.writes, heard = r.hear('salvaged'), held = r.save.meta.gear.items;
    r.gear.salvage.take([worn.uid, locked.uid, it.uid]);
    expect(r.save.meta.gear.items).toBe(held);
    expect([r.save.meta.forge, r.save.meta.crowns, r.writes - writes]).toEqual([1e6 + E.salvage[1]!, 1e6, 1]);
    expect(heard).toEqual([{ n: 1 }]);
    expect(r.gear.bag.items().map((i) => i.uid)).toEqual([worn.uid, locked.uid]);
    expect(r.gear.salvage.take([it.uid])).toEqual([]);
  });

  it('by grade leaves what is better than the piece worn', () => {
    const r = rig();
    for (let i = 0; i < 12; i++) r.add(i % 6, i < 6 ? 0 : 1);
    expect(r.gear.salvage.spare(0).length + r.gear.salvage.spare(1).length).toBe(0);
    r.gear.bag.wearBest();
    expect(r.gear.salvage.spare(0).length).toBe(6);
  });

  it('never pays for a new roll with what a piece comes to', () => {
    for (const g of GRADES.slice(1)) expect(E.reroll[g]).toBeGreaterThan(0);
    E.salvage.forEach((n, g) => expect(n).toBeGreaterThan(g ? E.salvage[g - 1]! : 0));
  });
});

describe('what matches leave behind', () => {
  it('counts won matches of the two modes and drops the same again after a reload', () => {
    const r = rig();
    r.hub.start();
    r.hub.bus.emit('match', win('arena', false));
    r.hub.bus.emit('match', win('quick'));
    expect([r.save.meta.stats['gear.rolls'], r.gear.bag.used]).toEqual([undefined, 0]);
    const grant = vi.spyOn(r.hub.wallet, 'grant'); // the other systems pay for the match too
    r.hub.bus.emit('match', win());
    expect(r.save.meta.stats['gear.rolls']).toBe(1);
    expect(grant.mock.calls.filter(([, from]) => from === 'gear_drop').length).toBe(1);
    expect(loadSave(stored(r.disk)).meta.stats['gear.rolls']).toBe(1);
    const { drops } = r.gear, row = () => Array.from({ length: 50 }, (_, n) => drops.drop(7, n, 40));
    expect(row()).toEqual(row());
    expect(drops.drop(7, 0, 1).length).toBe(1); // the first one always
  });

  it('a plain helmet, number 0, arrives like any other', () => {
    const r = rig();
    expect(r.hub.wallet.grant([{ k: 'gear', n: 1, id: gearId(0, 0) }], 'gear_drop')).toEqual([{ k: 'gear', n: 1, id: 0 }]);
    expect(r.gear.bag.items().map((i) => i.id)).toEqual([0]);
  });

  it('drops at the rates and in the grades of the table', () => {
    const { drops } = rig().gear, n = 40000;
    for (const pct of [E.arenaDrop, E.expedDrop]) {
      const got = Array.from({ length: n }, (_, i) => drops.drop(3, i + 1, pct)).flat();
      expect(Math.abs(100 * got.length / n - pct)).toBeLessThan(1);
      const by = GRADES.map((g) => 100 * got.filter((x) => gearGrade(x.id!) === g).length / got.length);
      by.forEach((p, g) => expect(Math.abs(p - E.odds[g]!)).toBeLessThan(2.5));
    }
  });
});

describe('where the gear is not open', () => {
  it('nothing drops, nothing changes, no dot', () => {
    for (const o of [{ level: 4 }, { save: freshSave() }] as const) {
      const r = rig(o), it = r.add(ARMOR, 1, { lv: 1 }), was = r.hub.power();
      rich(r);
      r.hub.start();
      const save = JSON.stringify(r.save.meta.gear);
      r.hub.bus.emit('match', win());
      expect(r.save.meta.stats['gear.rolls']).toBeUndefined();
      const writes = r.writes;
      expect([r.gear.bag.wear(it.uid), r.gear.bag.wearBest(), r.gear.bag.lock(it.uid, true), r.gear.reroll.roll(it.uid)]).toEqual([false, 0, false, false]);
      expect(r.gear.salvage.take([it.uid])).toEqual([]);
      r.save.meta.gear.worn[ARMOR] = it.uid;
      expect([r.gear.forge.forge(ARMOR), r.gear.bag.off(ARMOR), r.hub.dots('gear'), r.hub.power()]).toEqual([false, false, 0, was]);
      r.save.meta.gear.worn[ARMOR] = 0;
      expect([JSON.stringify(r.save.meta.gear), r.writes]).toEqual([save, writes]);
    }
  });

  it('a save full of nonsense neither throws nor gives anything', () => {
    const bad = grownSave();
    Object.assign(bad.meta.gear, { items: [{ uid: 1, id: 99, lv: 900, seed: -4, rolls: -1, aff: [3, 'x'], lock: 7 }, { uid: 2, id: gearId(ARMOR, 1), lv: 900, seed: 1, rolls: 0, aff: [1, 2, 3], lock: false }, null, 5], worn: [1, 2, 'a', -3] });
    const r = rig({ save: loadSave(stored(JSON.stringify(bad))) });
    expect(forgeLevel(r.gear.bag.find(2) ?? piece(ARMOR, 1))).toBeLessThanOrEqual(E.lvMax);
    expect(Number.isFinite(r.hub.power())).toBe(true);
    expect(() => [r.hub.dots('gear'), r.gear.bag.better(), r.gear.salvage.spare(1), r.side()]).not.toThrow();
  });
});
