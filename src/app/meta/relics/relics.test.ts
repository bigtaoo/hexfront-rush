// The relics: what a level costs and gives, taking one along, what each does to a match's setup, the
// red dot, and that the system neither adds nor asks anything where it is not open.

import { describe, expect, it } from 'vitest';
import { DAY, grownSave, metaRig } from '../../../test/metaRig';
import { freshSave, loadSave, SAVE_KEY } from '../../save';
import { CitySystem } from '../city/city';
import { commanderLevel, xpAt } from '../core/economy/commander';
import { RELIC_DUP_SHARDS, RELICS_ECONOMY as E } from '../core/economy/relics';
import { BUILDINGS } from '../core/metaState';
import { Power } from '../core/power';
import { RecruitSystem, TEN } from '../recruit/recruit';
import { isRelic, RELIC_IDS, relicStats, squad } from './effects';
import pool from './pool';
import { FIRST_KEY, RelicsSystem } from './relics';

const BANNER = 1, CUP = 2, STONE = 3, RAM = 4, HORN = 5;
const LEVELS = Array.from({ length: E.lvMax }, (_, i) => i + 1);

function rig(o: Parameters<typeof metaRig>[0] = {}) {
  const r = metaRig({ ...o, makers: { city: (h) => new CitySystem(h), relics: (h) => new RelicsSystem(h) } });
  return Object.assign(r, { relics: r.hub.registry.get('relics'), side: () => r.hub.loadout.compile(r.save, 'quick') });
}

/** A rig whose player has `id` at `lv` along, and exactly what its next level asks for. */
function paidUp(id = CUP, lv = 1) {
  const r = rig();
  r.save.meta.relics.lv[id] = lv;
  r.save.meta.relics.worn[0] = id;
  const step = r.relics.next(id)!;
  r.save.meta.shards = step.shards;
  r.save.meta.crowns = step.crowns;
  return Object.assign(r, { step });
}

describe('the tables', () => {
  it('have a price for every step to the top, each higher than the one before', () => {
    for (const row of [E.up, E.crowns] as ReadonlyArray<readonly number[]>) {
      expect(row.length).toBe(E.lvMax - 1);
      row.forEach((n, i) => expect(Number.isInteger(n) && n > (i ? row[i - 1]! : 0)).toBe(true));
    }
  });

  it('give every relic something at every level, whole numbers that never go down', () => {
    for (const id of RELIC_IDS) {
      const rows = Object.values(E.gives[id]!) as Array<readonly number[]>;
      expect(rows.length).toBeGreaterThan(0);
      for (const row of rows) {
        expect(row.length).toBe(E.lvMax);
        row.forEach((n, i) => expect(Number.isInteger(n) && n >= (row[i - 1] ?? 1)).toBe(true));
      }
    }
  });

  it('no level is bought for nothing', () => {
    const at = (id: number, lv: number): string => JSON.stringify([relicStats(id, lv), id === BANNER && squad(lv)]);
    for (const id of RELIC_IDS) for (const lv of LEVELS.slice(1)) expect([id, lv, at(id, lv) !== at(id, lv - 1)]).toEqual([id, lv, true]);
  });
});

describe('a level up', () => {
  it('takes the shards and the crowns and gives the level, in one write', () => {
    const r = paidUp(CUP, 4), said = r.hear('relicUp');
    r.save.meta.shards += 3;
    r.save.meta.crowns += 5;
    expect(r.relics.upgrade(CUP)).toBe(true);
    expect([r.relics.level(CUP), r.save.meta.shards, r.save.meta.crowns, r.writes]).toEqual([5, 3, 5, 1]);
    const { meta } = JSON.parse(r.disk) as typeof r.save;
    expect([meta.relics.lv[CUP], meta.shards, meta.crowns]).toEqual([5, 3, 5]);
    expect(said).toEqual([{ id: CUP, lv: 5 }]);
    expect(r.sent).toEqual([['spend', { to: 'relic_up', crowns: r.step.crowns, shard: r.step.shards }], ['relic_up', { id: CUP, lv: 5 }]]);
  });

  it.each([['shards'], ['crowns']] as const)('one short in %s: nothing is taken, written or said', (what) => {
    const r = paidUp();
    r.save.meta[what]--;
    const was = JSON.stringify(r.save);
    expect([r.relics.ready(CUP), r.relics.upgrade(CUP)]).toEqual([false, false]);
    expect([JSON.stringify(r.save), r.writes, r.sent]).toEqual([was, 0, []]);
  });

  it('there is none after the last, for one not owned, and for one there is not', () => {
    const r = rig();
    Object.assign(r.save.meta, { shards: 1e6, crowns: 1e6 });
    r.save.meta.relics.lv[RAM] = E.lvMax;
    for (const id of [RAM, STONE, 0, -1, 6, 1.5, NaN]) expect([id, r.relics.next(id), r.relics.ready(id), r.relics.upgrade(id)]).toEqual([id, null, false, false]);
    expect([r.writes, r.save.meta.shards]).toEqual([0, 1e6]);
  });

  it('goes from the first to the last for exactly the sum of the table', () => {
    const r = rig(), sum = (row: readonly number[]) => row.reduce((a, b) => a + b, 0);
    Object.assign(r.save.meta, { shards: sum(E.up), crowns: sum(E.crowns) });
    r.save.meta.relics.lv[HORN] = 1;
    for (const lv of LEVELS.slice(1)) {
      expect(r.relics.upgrade(HORN)).toBe(true);
      expect(r.relics.level(HORN)).toBe(lv);
    }
    expect([r.save.meta.shards, r.save.meta.crowns, r.relics.upgrade(HORN)]).toEqual([0, 0, false]);
  });
});

describe('taking one along', () => {
  it('is written, said and in the next match; another takes its place', () => {
    const r = rig(), said = r.hear('relicWorn');
    r.save.meta.relics.lv = { [CUP]: 2, [RAM]: 1 };
    expect([r.relics.worn(), r.relics.wear(CUP), r.relics.worn(), r.writes]).toEqual([0, true, CUP, 1]);
    expect((JSON.parse(r.disk) as typeof r.save).meta.relics.worn[0]).toBe(CUP);
    expect(r.side()).toMatchObject({ relic: CUP, relicLv: 2 });
    expect(r.relics.wear(RAM)).toBe(true);
    expect(r.side()).toMatchObject({ relic: RAM, relicLv: 1 });
    expect(said).toEqual([{ slot: 0, id: CUP }, { slot: 0, id: RAM }]);
    expect(r.sent).toEqual([['relic_worn', { id: CUP, lv: 2 }], ['relic_worn', { id: RAM, lv: 1 }]]);
  });

  it('not the one that is along already, nor one not owned: no write', () => {
    const r = paidUp();
    for (const id of [CUP, STONE, 0, 9]) expect(r.relics.wear(id)).toBe(false);
    expect([r.writes, r.sent]).toEqual([0, []]);
  });
});

describe('what each brings to a match', () => {
  const along = (id: number, lv: number, barracks = 1) => {
    const r = rig();
    r.save.meta.relics = { lv: { [id]: lv }, worn: [id, 0] };
    r.save.meta.build[BUILDINGS.indexOf('barracks')] = barracks;
    return r;
  };
  const top = E.lvMax - 1;

  it('its number and level, always', () => {
    for (const id of RELIC_IDS) for (const lv of LEVELS) expect(along(id, lv).side()).toMatchObject({ relic: id, relicLv: lv });
  });

  it('just what the table says, first level and last', () => {
    for (const at of [0, top]) {
      const side = (id: number) => along(id, at + 1).side(), g = E.gives;
      expect(side(CUP)).toMatchObject({ gold: 60 + g[CUP]!.gold![at]!, income: 100 + g[CUP]!.income![at]! });
      expect(side(STONE)).toMatchObject({ guard: 100 + g[STONE]!.guard![at]!, tower: 100 + g[STONE]!.tower![at]! });
      expect(side(RAM)).toMatchObject({ raze: 100 + g[RAM]!.raze![at]! });
      expect(side(RAM).unitAtk![0]).toBe(100 + g[RAM]!.atk![at]!);
      expect(side(BANNER).unitAtk![0]).toBe(100 + g[BANNER]!.atk![at]!);
      expect(side(HORN).unitHp![0]).toBe(100 + g[HORN]!.hp![at]!);
    }
  });

  it('the horn counts on from the city\'s barracks, whichever of the two is asked first', () => {
    // no barracks from the city, a common one from level 20 on, a rare one at 30: one better each
    for (const [lv, rarity] of [[1, 0], [10, 0], [20, 1], [30, 2]] as const) {
      const r = along(HORN, 1, lv);
      expect([lv, r.side().barracks]).toEqual([lv, rarity]);
      const calls: string[] = [], draft = new Proxy({}, { get: (_, k) => (...a: unknown[]) => (calls.push(`${String(k)} ${a.join()}`), draft) });
      r.relics.contribute(r.save, draft as never);
      expect(calls).toContain(`barracks ${rarity}`); // said whole: the draft only keeps the better one
    }
  });

  it('more power with every one of them, and more at every level', () => {
    for (const id of RELIC_IDS) {
      const powers = [rig().hub.power(), ...LEVELS.map((lv) => along(id, lv).hub.power())];
      powers.forEach((p, i) => expect([id, i, p >= (powers[i - 1] ?? 0)]).toEqual([id, i, true]));
      expect(powers.at(-1)!).toBeGreaterThan(powers[0]!);
    }
  });

  it('only the first place counts: the second is not open', () => {
    const r = along(CUP, 3), was = r.side();
    r.save.meta.relics.lv[RAM] = 9;
    r.save.meta.relics.worn[1] = RAM;
    expect(r.side()).toEqual(was);
  });
});

describe('the red dot', () => {
  it('one owned and none along; then the one along that can go up; not one left in the chest', () => {
    const r = rig();
    expect(r.hub.dots('relics')).toBe(0);
    r.save.meta.relics.lv = { [CUP]: 1, [RAM]: 1 };
    expect([r.hub.dots('relics'), r.relics.calls(CUP), r.relics.calls(RAM)]).toEqual([1, true, true]);
    r.relics.wear(CUP);
    expect([r.hub.dots('relics'), r.relics.calls(CUP), r.relics.calls(RAM)]).toEqual([0, false, false]);
    Object.assign(r.save.meta, { shards: E.up[0], crowns: E.crowns[0] });
    expect([r.hub.dots('relics'), r.relics.calls(CUP), r.relics.calls(RAM)]).toEqual([1, true, false]);
    r.relics.upgrade(CUP);
    expect(r.hub.dots('relics')).toBe(0);
  });

  it('is that of the save asked about, not of the live one', () => {
    const r = paidUp(), then = r.hub.trial((m) => void (m.shards = 0));
    expect([r.relics.dots(r.save), r.relics.dots(then), r.writes]).toEqual([1, 0, 0]);
  });
});

describe('the one the chest opens with (D693)', () => {
  /** The game opened on a player like this. */
  const opened = (before: (r: ReturnType<typeof rig>) => void = () => {}, o: Parameters<typeof metaRig>[0] = {}) => {
    const r = rig(o), given = r.hear('grant');
    before(r);
    r.hub.start();
    return Object.assign(r, { given });
  };

  it('is the banner, once, and asks to be taken along', () => {
    const r = opened();
    expect([r.save.meta.relics.lv, r.save.meta.shards, r.relics.worn(), r.hub.dots('relics')]).toEqual([{ [BANNER]: 1 }, 0, 0, 1]);
    expect((JSON.parse(r.disk) as typeof r.save).meta.seen[FIRST_KEY]).toBe(1); // the mark and the relic, one write
    r.hub.reopen();
    r.at -= 40 * DAY; // no clock put back brings another
    r.hub.reopen();
    expect([r.save.meta.relics.lv, r.save.meta.shards]).toEqual([{ [BANNER]: 1 }, 0]);
    expect(r.given.filter((g) => g.from.startsWith('relic')).length).toBe(1);
  });

  it('comes with the level that opens the relics, and not before', () => {
    const r = opened(({ save }) => void (save.meta.xp = xpAt(9) - 1));
    expect([r.save.meta.relics.lv, r.save.meta.seen[FIRST_KEY]]).toEqual([{}, undefined]);
    r.hub.wallet.grant({ k: 'xp', n: 1 }, 'test');
    expect(r.save.meta.relics.lv).toEqual({ [BANNER]: 1 });
  });

  it('is shards for a player who had found the banner by then', () => {
    const r = opened(({ save }) => void (save.meta.relics.lv[BANNER] = 4));
    expect([r.save.meta.relics.lv, r.save.meta.shards]).toEqual([{ [BANNER]: 4 }, RELIC_DUP_SHARDS]);
  });

  it('is not there in the phase before', () => {
    const r = opened(undefined, { level: 3 });
    expect([r.save.meta.relics.lv, r.save.meta.seen[FIRST_KEY], r.given]).toEqual([{}, undefined, []]);
  });
});

describe('the pool', () => {
  it('has one pull a week for nothing (D694)', () => {
    const r = metaRig({ makers: { relics: (h) => new RelicsSystem(h), recruit: (h) => new RecruitSystem(h, [pool]) } });
    const recruit = r.hub.registry.get('recruit');
    expect([recruit.free(pool), recruit.pull(pool)?.length, recruit.free(pool)]).toEqual([true, 1, false]);
    r.at += 7 * DAY;
    expect(recruit.free(pool)).toBe(true);
  });

  it('has every relic once, equally likely, and shards for the rest', () => {
    const [shards, relics] = pool.lots;
    expect(pool.lots.map((l) => l.weight)).toEqual([100 - E.odds, E.odds]);
    expect(shards!.prizes.map((p) => p.give)).toEqual([{ k: 'shard', n: E.shards }]);
    expect(relics!.prizes.map((p) => p.give)).toEqual(RELIC_IDS.map((id) => ({ k: 'relic', id, n: 1 })));
    expect([pool.one, pool.ten, pool.pity, pool.ticket, pool.ad]).toEqual([E.one, E.one * TEN, E.pity, undefined, undefined]);
  });

  it('one pulled for the first time is at level 1, again it is shards', () => {
    const r = rig(), give = pool.lots[1]!.prizes[2]!.give;
    r.hub.wallet.grant(give, 'test');
    expect([r.relics.level(STONE), r.save.meta.shards]).toEqual([1, 0]);
    r.hub.wallet.grant(give, 'test');
    expect([r.relics.level(STONE), r.save.meta.shards]).toEqual([1, RELIC_DUP_SHARDS]);
  });
});

describe('where it is not open', () => {
  const rich = () => {
    const save = grownSave();
    save.meta.relics = { lv: { 1: 4, 2: 1 }, worn: [1, 0] };
    return Object.assign(save, { meta: { ...save.meta, shards: 9999, crowns: 99999 } });
  };

  it.each([['off (META_LEVEL 0)', 0], ['the phase before', 3]])('%s: no numbers, no dot, nothing to buy or take along, whatever the save holds', (_, level) => {
    const r = rig({ level, save: rich() }), was = JSON.stringify(r.save);
    expect([r.side().relic, r.hub.dots('relics'), r.relics.upgrade(1), r.relics.wear(2)]).toEqual([undefined, 0, false, false]);
    if (!level) expect([r.side(), r.hub.power()]).toEqual([{}, Power.STANDARD]);
    expect([JSON.stringify(r.save), r.writes, r.sent]).toEqual([was, 0, []]);
  });

  it('one commander level short of it: the same', () => {
    const save = rich();
    for (save.meta.xp = 0; commanderLevel(save.meta.xp + 1) < 9; ) save.meta.xp++;
    const r = rig({ save });
    expect([r.side(), r.hub.dots('relics'), r.relics.upgrade(1), r.relics.wear(2)]).toEqual([{}, 0, false, false]);
  });

  it('a new player\'s first save asks for nothing and changes no match', () => {
    const r = rig({ save: { ...freshSave(), tutorialDone: true } });
    expect([r.side(), r.hub.dots('relics')]).toEqual([{}, 0]);
  });
});

describe('a broken save', () => {
  const load = (meta: unknown) => loadSave({ getItem: (k: string) => (k === SAVE_KEY ? JSON.stringify({ tutorialDone: true, meta: { ...(meta as object), xp: 1e6 } }) : null), setItem: () => {}, removeItem: () => {} } as never);

  it.each([
    ['no relics', {}],
    ['not an object', { relics: 'x' }],
    ['no table, no list', { relics: { lv: 7, worn: null }, shards: 'many' }],
    ['a relic along that is not owned', { relics: { lv: {}, worn: [3, 0] } }],
    ['a relic that there is not', { relics: { lv: { 9: 4, x: 2 }, worn: [9, 0] } }],
    ['levels out of range', { relics: { lv: { 1: 1e300, 2: -4, 3: 99, 4: 1.5, 5: 'a' }, worn: [3, 77] } }],
  ])('%s: every question has a sane answer', (_, meta) => {
    const r = rig({ save: load(meta) });
    r.hub.wallet.grant([{ k: 'crowns', n: 5000 }, { k: 'shard', n: 500 }], 'test');
    for (const id of [...RELIC_IDS, 9]) {
      const lv = r.relics.level(id), could = r.relics.ready(id);
      expect(Number.isInteger(lv) && lv >= 0 && lv <= (isRelic(id) ? E.lvMax : 0)).toBe(true);
      expect(r.relics.next(id) === null).toBe(lv === 0 || lv === E.lvMax);
      expect(r.relics.upgrade(id)).toBe(could);
      expect(r.relics.level(id)).toBe(lv + (could ? 1 : 0));
    }
    const { relic = 0, relicLv = 0 } = r.side();
    expect([relic, relicLv]).toEqual([r.relics.worn(), r.relics.level(relic)]);
    expect(Number.isInteger(r.hub.power())).toBe(true);
    expect(r.hub.dots('relics')).toBeGreaterThanOrEqual(0);
  });
});
