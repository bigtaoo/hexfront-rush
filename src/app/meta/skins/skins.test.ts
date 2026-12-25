// The skins and the pieces: what each gives and costs, wearing, stars, the drops, the sets, what the
// arena owes who took its road before, and that nothing of it is there where the system is not open.

import { describe, expect, it, vi } from 'vitest';
import { castles } from '../../../view/castleSkins';
import { grownSave, metaRig } from '../../../test/metaRig';
import { ARENA_ECONOMY } from '../core/economy/arena';
import { SKINS_ECONOMY as E } from '../core/economy/skins';
import type { MatchDone } from '../core/metaBus';
import { PassBook } from '../pass/PassBook';
import { idsOf, isWhole, kindOf, passSkin, PIECE_IDS, piecesOf, ROAD, rowOf, SET_IDS, SKIN_IDS, sparePieces, starsOf, sumOf } from './skinBook';
import { SkinsSystem, WINS } from './skins';

const AUTUMN = 0, WINTER = 1, HARVEST = 2, DRAGON = 3, ROYAL = 5, OAK = 6, WOLF = 7;

function rig(o: Parameters<typeof metaRig>[0] = {}) {
  const r = metaRig({ ...o, makers: { skins: (h) => new SkinsSystem(h) } });
  r.hub.start();
  const match = (won = true): void =>
    r.hub.bus.emit('match', { kind: { kind: 'quick' }, mode: 'quick', won, secs: 200, goals: 0, flips: 0, units: {}, builds: {}, events: {} } satisfies MatchDone);
  return Object.assign(r, { skins: r.hub.registry.get('skins'), match, side: () => r.hub.loadout.compile(r.save, 'quick') });
}

describe('the tables', () => {
  it('have a row for every skin, whole percents of 1 to 3 that never go down', () => {
    expect(E.list).toHaveLength(SKIN_IDS.length);
    for (const { pct } of E.list) {
      expect(pct).toHaveLength(E.starMax);
      pct.forEach((n, i) => expect(Number.isInteger(n) && n >= (pct[i - 1] ?? 1) && n <= 3).toBe(true));
    }
    expect(E.sets.every(({ pct }) => Number.isInteger(pct) && pct >= 1 && pct <= 3)).toBe(true);
    expect(SET_IDS.flatMap(piecesOf)).toEqual(PIECE_IDS);
  });

  it('say where each skin comes from as the arena and the pass give it', () => {
    for (const { id, rank } of ROAD) expect(ARENA_ECONOMY.road(rank)).toContainEqual({ k: 'skin', n: 1, id });
    const given = Array.from({ length: 15 }, (_, i) => ARENA_ECONOMY.road(i + 1)).flat().filter((x) => x.k === 'skin');
    expect(given).toHaveLength(ROAD.length);
    const pass = Array.from({ length: E.passTurns }, (_, i) => passSkin(i));
    expect(pass.map((id) => rowOf(id).from.by)).toEqual(['pass', 'pass', 'pass']);
    expect(new Set(pass).size).toBe(E.passTurns);
    expect(pass.every((id) => kindOf(id) === 'castle')).toBe(true);
    expect(passSkin(-1)).toBe(pass[E.passTurns - 1]);
    for (const from of ['gems', 'pass', 'arena']) expect(E.list.some((r) => r.from.by === from)).toBe(true);
  });
});

describe('what they give', () => {
  it('counts by being owned, worn or not, and grows with the stars', () => {
    const t = rig(), { skins } = t.save.meta;
    expect(t.side()).toEqual({});
    skins.stars[HARVEST] = 1;
    expect(t.side()).toEqual({ income: 101 });
    skins.stars[HARVEST] = 5;
    skins.stars[AUTUMN] = 5;
    skins.stars[OAK] = 1;
    expect(t.side()).toEqual({ income: 103, castle: 104 });
    const bare = t.side();
    expect(t.skins.wear(AUTUMN)).toBe(true);
    expect(t.side()).toEqual(bare);
  });

  it('a set of three only as a whole', () => {
    const t = rig(), [a, b, c] = piecesOf(1) as [number, number, number];
    t.save.meta.pieces[a] = 9;
    t.save.meta.pieces[b] = 1;
    expect(t.side()).toEqual({});
    t.save.meta.pieces[c] = 1;
    expect(sumOf(t.save)).toEqual({ hp: 1 });
    expect(t.side().unitHp!.every((n) => n === 101)).toBe(true);
  });

  it('everything there is comes to a small part of an army', () => {
    const t = rig();
    for (const id of SKIN_IDS) t.save.meta.skins.stars[id] = 99;
    for (const id of PIECE_IDS) t.save.meta.pieces[id] = 1;
    const sum = sumOf(t.save);
    expect((sum.hp ?? 0) + (sum.atk ?? 0)).toBeLessThanOrEqual(7);
    for (const n of Object.values(sum)) expect(n).toBeLessThanOrEqual(9);
  });
});

describe('wearing', () => {
  it('one castle and one flag, stored as the number and one more, 0 for the plain ones', () => {
    const t = rig(), { skins } = t.save.meta;
    expect([t.skins.worn('castle'), t.skins.worn('flag'), t.skins.castle()]).toEqual([-1, -1, null]);
    expect(t.skins.wear(AUTUMN)).toBe(false);
    skins.stars[AUTUMN] = skins.stars[WOLF] = 1;
    expect(t.skins.wear(AUTUMN)).toBe(true);
    expect(t.skins.wear(AUTUMN)).toBe(false);
    expect(t.skins.wear(WOLF)).toBe(true);
    expect([skins.castle, skins.flag]).toEqual([AUTUMN + 1, WOLF + 1]);
    expect(t.skins.castle()).toBe('autumn');
    expect(JSON.parse(t.disk).meta.skins.castle).toBe(1);
    expect(t.skins.bare('castle')).toBe(true);
    expect(t.skins.bare('castle')).toBe(false);
    expect([skins.castle, skins.flag, t.skins.castle()]).toEqual([0, WOLF + 1, null]);
  });

  it('dresses the player\'s own side of the board, online on either one, and nobody\'s in a replay', () => {
    const t = rig(), dress = vi.spyOn(castles, 'dress').mockImplementation(() => undefined);
    t.save.meta.skins.stars[AUTUMN] = 1;
    t.skins.wear(AUTUMN);
    for (const [mode, team] of [['solo', 0], ['online', 0], ['online', 1], ['watch', 0], ['demo', 1]] as const) t.skins.board(mode, team);
    expect(dress.mock.calls).toEqual([['autumn', 0], ['autumn', 0], ['autumn', 1], [null, 0], [null, 1]]);
    dress.mockRestore();
  });

  it('a save that wears what it does not own, or a flag for a castle, stands in the plain one', () => {
    const t = rig(), { skins } = t.save.meta;
    skins.castle = ROYAL + 1;
    expect(t.skins.castle()).toBeNull();
    skins.stars[WOLF] = 1;
    skins.castle = WOLF + 1;
    expect(t.skins.castle()).toBeNull();
    skins.castle = 77;
    expect(t.skins.castle()).toBeNull();
  });
});

describe('stars', () => {
  it('a gem skin is bought once, for its price', () => {
    const t = rig(), price = (rowOf(AUTUMN).from as { gems: number }).gems;
    expect(t.skins.buy(AUTUMN)).toBe(false);
    t.save.meta.gems = price + 5;
    expect(t.skins.buy(AUTUMN)).toBe(true);
    expect([starsOf(t.save, AUTUMN), t.save.meta.gems]).toEqual([1, 5]);
    t.save.meta.gems = 99999;
    expect(t.skins.buy(AUTUMN)).toBe(false);
    expect(t.skins.buy(WINTER)).toBe(false);
    expect(t.skins.buy(DRAGON)).toBe(false);
    expect(t.skins.buy(-1)).toBe(false);
    expect(t.save.meta.gems).toBe(99999);
  });

  it('the price and the skin go into the save in one write, and both are told of', () => {
    const t = rig(), price = (rowOf(OAK).from as { gems: number }).gems, got = t.hear('grant'), paid = t.hear('spend');
    t.save.meta.gems = price;
    const { writes } = t, said = t.sent.length;
    expect(t.skins.buy(OAK)).toBe(true);
    expect(t.writes).toBe(writes + 1);
    const { meta } = JSON.parse(t.disk);
    expect([meta.gems, meta.skins.stars[OAK]]).toEqual([0, 1]);
    expect(t.sent.slice(said)).toEqual([['spend', { to: 'skin_trade', gems: price }], ['reward_grant', { from: 'skin_trade', skin: 1 }]]);
    expect([paid.length, got]).toEqual([1, [{ items: [{ k: 'skin', id: OAK, n: 1 }], from: 'skin_trade' }]]);
  });

  it('a spare copy made a star of is told of as spent, in one write', () => {
    const t = rig(), { skins } = t.save.meta;
    Object.assign(skins, { stars: { [WINTER]: 1 }, spare: { [WINTER]: 2 } });
    const { writes } = t, said = t.sent.length;
    expect(t.skins.starUp(WINTER)).toBe(true);
    expect(t.writes).toBe(writes + 1);
    expect(t.sent.slice(said)).toEqual([['spend', { to: 'skin_up', skin: 1 }], ['skin_up', { id: WINTER, stars: 2, by: 'spare' }]]);
  });

  it('a spare copy is taken before gems, and either gives one star and says so', () => {
    const t = rig(), ups = t.hear('skinUp'), { skins } = t.save.meta;
    expect(t.skins.starUp(WINTER)).toBe(false);
    t.hub.wallet.grant({ k: 'skin', id: WINTER, n: 2 }, 'pass');
    expect([skins.stars[WINTER], skins.spare[WINTER]]).toEqual([1, 1]);
    expect(t.hub.dots('skins')).toBe(1);
    t.save.meta.gems = rowOf(WINTER).again;
    expect(t.skins.starUp(WINTER)).toBe(true);
    expect([skins.stars[WINTER], skins.spare[WINTER], t.save.meta.gems]).toEqual([2, 0, rowOf(WINTER).again]);
    expect(t.hub.dots('skins')).toBe(0);
    expect(t.skins.starUp(WINTER)).toBe(true);
    expect([skins.stars[WINTER], t.save.meta.gems]).toEqual([3, 0]);
    expect(t.skins.starUp(WINTER)).toBe(false);
    expect(ups).toEqual([{ id: WINTER, stars: 2 }, { id: WINTER, stars: 3 }]);
  });

  it('nothing goes past the last star: a copy too many comes as gems', () => {
    const t = rig(), { skins } = t.save.meta;
    const got = Array.from({ length: E.starMax + 1 }, () => t.hub.wallet.grant({ k: 'skin', id: DRAGON, n: 1 }, 'season')[0]!);
    expect(got.map((r) => r.k)).toEqual([...Array<string>(E.starMax).fill('skin'), 'gems']);
    expect(t.save.meta.gems).toBe(E.dupGems);
    while (t.skins.starUp(DRAGON));
    expect([skins.stars[DRAGON], skins.spare[DRAGON]]).toEqual([E.starMax, 0]);
    expect(t.skins.next(DRAGON)).toBeNull();
  });
});

describe('the pieces', () => {
  it('one drops with every so many matches won, the same for the same save', () => {
    const run = (): Array<number | undefined> => {
      const t = rig(), got = t.hear('grant');
      for (let i = 0; i < E.winsPerPiece * 4; i++) {
        t.match(false);
        t.match();
      }
      expect(t.save.meta.stats[WINS]).toBe(E.winsPerPiece * 4);
      expect(JSON.parse(t.disk).meta.stats[WINS]).toBe(E.winsPerPiece * 4);
      return got.filter((g) => g.from === 'piece_drop').map((g) => g.items[0]!.id);
    };
    const ids = run();
    expect(ids).toHaveLength(4);
    expect(run()).toEqual(ids);
  });

  it('all twelve come up', () => {
    const t = rig();
    for (let i = 0; i < E.winsPerPiece * 150; i++) t.match();
    expect(PIECE_IDS.every((id) => (t.save.meta.pieces[id] ?? 0) > 0)).toBe(true);
  });

  it('a set is said to be whole once, with the piece that made it so', () => {
    const t = rig(), done = t.hear('setDone'), give = (id: number, n = 1) => t.hub.wallet.grant({ k: 'piece', id, n }, 'piece_drop');
    give(0);
    give(1, 2);
    give(3);
    expect(done).toEqual([]);
    give(2, 2);
    expect(done).toEqual([{ id: 0 }]);
    give(2);
    give(0, 3);
    expect(done).toHaveLength(1);
    t.hub.wallet.grant([4, 5, 4].map((id) => ({ k: 'piece' as const, id, n: 1 })), 'piece_drop');
    expect(done).toEqual([{ id: 0 }, { id: 1 }]);
  });

  it('spares are traded for one that is missing, and never the last one of a kind', () => {
    const t = rig(), { pieces } = t.save.meta;
    Object.assign(pieces, { 0: 2, 1: 2, 2: 1 });
    expect(t.skins.canTrade(5)).toBe(false);
    pieces[3] = 2;
    expect(t.skins.canTrade(0)).toBe(false);
    expect(t.hub.dots('skins')).toBe(1);
    expect(t.skins.trade(5)).toBe(true);
    expect(pieces).toEqual({ 0: 1, 1: 1, 2: 1, 3: 1, 5: 1 });
    expect(isWhole(t.save, 0)).toBe(true);
    expect(t.skins.trade(6)).toBe(false);
    expect(t.hub.dots('skins')).toBe(0);
  });

  it('the spares that go are told of as spent, traded or sold, in the write that took them', () => {
    const t = rig(), { pieces } = t.save.meta, spends = () => t.sent.filter(([name]) => name === 'spend').map(([, d]) => d);
    pieces[0] = 1 + E.sparesPerPiece;
    let { writes } = t;
    expect(t.skins.trade(5)).toBe(true);
    expect(t.writes).toBe(writes + 1);
    expect(spends()).toEqual([{ to: 'skin_trade', piece: E.sparesPerPiece }]);
    for (const id of PIECE_IDS) pieces[id] = 1;
    pieces[4] = 4;
    ({ writes } = t);
    expect(t.skins.sellSpares()).toBe(true);
    expect(t.writes).toBe(writes + 1);
    expect(spends().slice(1)).toEqual([{ to: 'skin_trade', piece: 3 }]);
  });

  it('and sold for crowns once all twelve are there', () => {
    const t = rig(), { pieces } = t.save.meta;
    pieces[0] = 5;
    expect(t.skins.sellSpares()).toBe(false);
    for (const id of PIECE_IDS) pieces[id] = 1;
    expect(t.skins.sellSpares()).toBe(false);
    pieces[4] = 3;
    pieces[7] = 2;
    expect(t.skins.sellSpares()).toBe(true);
    expect([sparePieces(t.save), t.save.meta.crowns]).toEqual([0, 3 * E.spareCrowns]);
    expect(PIECE_IDS.every((id) => pieces[id] === 1)).toBe(true);
  });
});

describe('the arena\'s road', () => {
  it('taken before there were skins, it gives them as the game opens, once', () => {
    const save = grownSave();
    Object.assign(save.meta.arena, { rank: 13, best: 13, road: 12 });
    const t = rig({ save });
    expect(SKIN_IDS.filter((id) => starsOf(save, id))).toEqual(ROAD.filter((r) => r.rank <= 12).map((r) => r.id));
    t.hub.bus.emit('open', {} as never);
    expect(Object.values(save.meta.skins.spare).some((n) => n! > 0)).toBe(false);
  });
});

describe('where the system is not open', () => {
  it('a version below 5 and a player below level 11 get and see none of it', () => {
    const low = grownSave();
    low.meta.xp = 0;
    for (const o of [{ level: 4 }, { save: low }]) {
      const t = rig(o), { meta } = t.save;
      meta.skins.stars[HARVEST] = 5;
      meta.skins.castle = HARVEST + 1;
      meta.gems = 99999;
      meta.arena.best = meta.arena.road = 15;
      for (let i = 0; i < E.winsPerPiece; i++) t.match();
      t.hub.bus.emit('open', {} as never);
      expect(meta.pieces).toEqual({});
      expect(meta.stats[WINS]).toBeUndefined();
      expect(meta.skins.stars).toEqual({ [HARVEST]: 5 });
      expect(t.side()).toEqual({});
      expect(t.skins.castle()).toBeNull();
      expect([t.skins.buy(AUTUMN), t.skins.starUp(HARVEST), t.skins.bare('castle')]).toEqual([false, false, false]);
      expect(t.hub.dots('skins')).toBe(0);
    }
  });
});

it('the paid pass pays the season\'s skin as the system names it', () => {
  const t = rig();
  t.save.meta.pass.season = 683;
  const r = new PassBook(t.save, true).reward('paid', 30).find((x) => x.k === 'skin')!;
  expect(r.id).toBe(passSkin(683));
  expect(idsOf('castle')).toContain(r.id);
  expect(t.hub.wallet.grant(r, 'pass')).toEqual([{ k: 'skin', id: r.id, n: 1 }]);
});
