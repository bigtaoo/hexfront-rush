// Map events: laid out by the seed with the cards, mirrored between the teams, kept apart, and
// claimed once by the first team to flip the card on their tile or on a tile next to it (D166).

import { describe, expect, it } from 'vitest';
import { CardLayout, mirrorTile, zoneOf } from './cardLayout';
import { cardCost } from './economy';
import { Engine } from './engine';
import { hexDist, MID_ROW, NTILES } from './hex';
import { baseTile, generateMap } from './map';
import { EV_CAMP, EV_CHEST, EV_HOARD, EVENT_LAYOUT, EVENT_LIST, OF_MYST, PHASE_PLAY, TEAM_BLUE, TEAM_RED } from './rules';

const SEEDS = Array.from({ length: 60 }, (_, k) => 17 + k * 7919);
const eventsOf = (seed: number) => {
  const map = generateMap(seed);
  return { map, ev: new CardLayout(map.tiles, seed).event };
};

describe('map event layout', () => {
  it('the same seed lays out the same events', () => {
    expect(Array.from(eventsOf(42).ev)).toEqual(Array.from(eventsOf(42).ev));
    expect(Array.from(eventsOf(42).ev)).not.toEqual(Array.from(eventsOf(43).ev));
  });

  it('every side event has its mirror for red; the middle ones stand on the middle row', () => {
    for (const seed of SEEDS) {
      const { map, ev } = eventsOf(seed);
      let mid = 0;
      for (let i = 0; i < NTILES; i++) {
        if (!ev[i]) continue;
        const t = map.tiles[i]!;
        expect(t.obst).toBeFalsy();
        if (t.r === MID_ROW) mid++;
        else expect(ev[mirrorTile(i)]).toBe(ev[i]);
      }
      expect(mid).toBe(EVENT_LAYOUT.middle.length);
    }
  });

  it('each side gets its events in their zones, and they keep apart', () => {
    for (const seed of SEEDS) {
      const { map, ev } = eventsOf(seed);
      const home = map.tiles[baseTile(TEAM_BLUE)]!;
      const at = map.tiles.filter((t) => ev[t.i]);
      expect(at.length).toBe(EVENT_LAYOUT.side.length * 2 + EVENT_LAYOUT.middle.length);
      const blue = at.filter((t) => t.r > MID_ROW).map((t) => [ev[t.i], zoneOf(hexDist(t.c, t.r, home.c, home.r))]);
      expect(blue.sort()).toEqual(EVENT_LAYOUT.side.map((x) => [...x]).sort());
      for (const a of at) for (const b of at) if (a !== b) expect(hexDist(a.c, a.r, b.c, b.r)).toBeGreaterThanOrEqual(EVENT_LAYOUT.gap);
    }
  });
});

describe('claiming a map event', () => {
  const playing = (seed: number) => {
    const e = new Engine({ seed, aiBlue: false, aiRed: false });
    while (e.phase !== PHASE_PLAY) e.step([]);
    return e;
  };
  /** Puts an event on a card of blue's ring and returns that tile. */
  const ringTile = (e: Engine, ev: number, pred: (oi: number) => boolean = () => true) => {
    const T = e.team[TEAM_BLUE]!;
    const ti = e.tiles[baseTile(TEAM_BLUE)]!.nb.find((i) => T.offers[i]! >= 0 && pred(T.offers[i]!))!;
    e.tiles[ti]!.event = ev;
    T.gold = 1000;
    return ti;
  };

  it('the engine starts with the layout’s events on the tiles', () => {
    const e = playing(31);
    for (const t of e.tiles) expect(t.event).toBe(e.layout.event[t.i]);
  });

  it('flipping the card under a chest pays its gold, once', () => {
    const e = playing(32);
    const ti = ringTile(e, EV_CHEST, (oi) => oi !== OF_MYST);
    const T = e.team[TEAM_BLUE]!;
    const before = T.gold, cost = cardCost(T.offers[ti]!);
    expect(e.economy.tryBuy(TEAM_BLUE, ti)).toBe(true);
    expect(e.tiles[ti]!.event).toBe(0);
    expect(T.gold).toBe(before - cost + EVENT_LIST[EV_CHEST]!.gold);
    const got = e.events.filter((v) => v.type === 'mapEvent');
    expect(got.length).toBe(1);
    expect(got[0]).toMatchObject({ team: TEAM_BLUE, kind: 'chest', gold: EVENT_LIST[EV_CHEST]!.gold });
    // red can no longer get it: the tile is blue's now and the event is gone
    expect(e.team[TEAM_RED]!.offers[ti]).toBe(-1);
  });

  it('a mystery claims it too, and a camp sends its troops, all of one kind', () => {
    const e = playing(33);
    const ti = ringTile(e, EV_CAMP, (oi) => oi === OF_MYST);
    const n0 = e.units.length;
    expect(e.economy.tryBuy(TEAM_BLUE, ti)).toBe(true);
    const ev = e.events.find((v) => v.type === 'mapEvent')!;
    expect(ev.n).toBe(EVENT_LIST[EV_CAMP]!.troops);
    const camp = e.units.slice(n0).filter((u) => u.type === ev.unit && u.team === TEAM_BLUE);
    expect(camp.length).toBeGreaterThanOrEqual(EVENT_LIST[EV_CAMP]!.troops);
    expect(e.tiles[ti]!.event).toBe(0);
  });

  it('the event survives a snapshot and is in the hash', () => {
    const e = playing(34);
    const s = e.snapshot();
    const h = e.hash();
    const ti = e.tiles.find((t) => t.event)!.i;
    e.tiles[ti]!.event = 0;
    expect(e.hash()).not.toBe(h);
    const r = Engine.restore(s);
    expect(r.tiles[ti]!.event).toBe(e.layout.event[ti]);
    expect(r.hash()).toBe(h);
  });

  it('both teams see the same events: red’s side events mirror blue’s', () => {
    const e = playing(35);
    for (const t of e.tiles) if (t.event && t.r !== MID_ROW) expect(e.tiles[mirrorTile(t.i)]!.event).toBe(t.event);
  });
});

describe('claiming a map event from the next tile (D166)', () => {
  /** A match in play with no events on the board but the ones a test puts there, and gold to spend. */
  const bare = (seed: number) => {
    const e = new Engine({ seed, aiBlue: false, aiRed: false });
    while (e.phase !== PHASE_PLAY) e.step([]);
    for (const t of e.tiles) t.event = 0;
    for (const team of [TEAM_BLUE, TEAM_RED]) e.team[team]!.gold = 1000;
    return e;
  };
  /** A card of `team`'s ring (by the castle) whose kind passes `pred`, and a free tile beside it
   *  that is neither the castle nor next to it, for the event. */
  const beside = (e: Engine, team: number, pred: (oi: number) => boolean = (oi) => oi !== OF_MYST) => {
    const T = e.team[team]!;
    const base = baseTile(team);
    const ring = e.tiles[base]!.nb;
    for (const ti of ring) {
      if (T.offers[ti]! < 0 || !pred(T.offers[ti]!)) continue;
      const at = e.tiles[ti]!.nb.find((n) => n !== base && !ring.includes(n) && !e.tiles[n]!.obst && !e.tiles[n]!.bld);
      if (at !== undefined) return { ti, at };
    }
    throw new Error('no ring card with a free tile beside it');
  };

  it('building next to a chest pays it at once, through the same event as flipping onto it', () => {
    const e = bare(41);
    const { ti, at } = beside(e, TEAM_BLUE);
    e.tiles[at]!.event = EV_CHEST;
    const T = e.team[TEAM_BLUE]!;
    const before = T.gold, cost = cardCost(T.offers[ti]!);
    expect(e.economy.tryBuy(TEAM_BLUE, ti)).toBe(true);
    expect(e.tiles[at]!.event).toBe(0);
    expect(T.gold).toBe(before - cost + EVENT_LIST[EV_CHEST]!.gold);
    const got = e.events.filter((v) => v.type === 'mapEvent');
    expect(got).toEqual([expect.objectContaining({ team: TEAM_BLUE, kind: 'chest', x: e.tiles[at]!.x, y: e.tiles[at]!.y })]);
    // and it is gone for good: building beside it again pays nothing (the chest tile's own card
    // is beside it, and flipping that one is the other way it used to be claimed)
    const again = e.tiles[at]!.nb.find((n) => n !== ti && T.offers[n]! >= 0) ?? at;
    const g = T.gold, cost2 = cardCost(T.offers[again]!);
    e.events.length = 0;
    expect(e.economy.tryBuy(TEAM_BLUE, again)).toBe(true);
    expect(e.events.some((v) => v.type === 'mapEvent')).toBe(false);
    expect(T.gold).toBe(g - cost2);
  });

  it('two tiles away is not next to it', () => {
    const e = bare(42);
    const { ti, at } = beside(e, TEAM_BLUE);
    const far = e.tiles[at]!.nb.find((n) => hexDist(e.tiles[n]!.c, e.tiles[n]!.r, e.tiles[ti]!.c, e.tiles[ti]!.r) === 2)!;
    e.tiles[far]!.event = EV_CHEST;
    expect(e.economy.tryBuy(TEAM_BLUE, ti)).toBe(true);
    expect(e.tiles[far]!.event).toBe(EV_CHEST);
    expect(e.events.some((v) => v.type === 'mapEvent')).toBe(false);
  });

  it('a mystery beside a camp claims it, and the camp troops set off from the camp', () => {
    const e = bare(43);
    const { ti, at } = beside(e, TEAM_BLUE, (oi) => oi === OF_MYST);
    e.tiles[at]!.event = EV_CAMP;
    const n0 = e.units.length;
    expect(e.economy.tryBuy(TEAM_BLUE, ti)).toBe(true);
    expect(e.tiles[at]!.event).toBe(0);
    const ev = e.events.find((v) => v.type === 'mapEvent')!;
    expect(ev).toMatchObject({ team: TEAM_BLUE, kind: 'camp', n: EVENT_LIST[EV_CAMP]!.troops });
    const camp = e.units.slice(n0).filter((u) => u.type === ev.unit && u.team === TEAM_BLUE && Math.abs(u.y - e.tiles[at]!.y - 200) === 0);
    expect(camp.length).toBe(EVENT_LIST[EV_CAMP]!.troops);
  });

  it('every event around the new card is claimed, in the tile’s neighbour order', () => {
    const e = bare(44);
    const { ti } = beside(e, TEAM_BLUE);
    const around = e.tiles[ti]!.nb.filter((n) => !e.tiles[n]!.bld && !e.tiles[n]!.obst);
    expect(around.length).toBeGreaterThanOrEqual(2);
    around.forEach((n, k) => (e.tiles[n]!.event = k % 2 ? EV_HOARD : EV_CHEST));
    const T = e.team[TEAM_BLUE]!;
    const before = T.gold, cost = cardCost(T.offers[ti]!);
    const pay = around.reduce((g, _n, k) => g + EVENT_LIST[k % 2 ? EV_HOARD : EV_CHEST]!.gold, 0);
    expect(e.economy.tryBuy(TEAM_BLUE, ti)).toBe(true);
    const got = e.events.filter((v) => v.type === 'mapEvent');
    expect(got.map((v) => [v.x, v.y])).toEqual(around.map((n) => [e.tiles[n]!.x, e.tiles[n]!.y]));
    expect(T.gold).toBe(before - cost + pay);
    for (const n of around) expect(e.tiles[n]!.event).toBe(0);
  });

  it('red claims the same way, and what one side took the other cannot', () => {
    const e = bare(45);
    const { ti, at } = beside(e, TEAM_RED);
    e.tiles[at]!.event = EV_CHEST;
    expect(e.economy.tryBuy(TEAM_RED, ti)).toBe(true);
    expect(e.events.filter((v) => v.type === 'mapEvent')).toEqual([expect.objectContaining({ team: TEAM_RED, kind: 'chest' })]);
    expect(e.tiles[at]!.event).toBe(0);
  });

  it('not across the border: an event on ground the enemy holds stays put', () => {
    const e = bare(47);
    const { ti, at } = beside(e, TEAM_BLUE);
    e.tiles[at]!.event = EV_CAMP;
    e.tiles[at]!.owner = TEAM_RED;
    const n0 = e.units.length;
    expect(e.economy.tryBuy(TEAM_BLUE, ti)).toBe(true);
    expect(e.tiles[at]!.event).toBe(EV_CAMP);
    expect(e.events.some((v) => v.type === 'mapEvent')).toBe(false);
    expect(e.units.slice(n0).some((u) => u.team === TEAM_BLUE)).toBe(false);
    // on its own side of the line, or on no-man's-land, the same flip takes it
    const f = bare(47);
    f.tiles[at]!.event = EV_CAMP;
    f.tiles[at]!.owner = TEAM_BLUE;
    expect(f.economy.tryBuy(TEAM_BLUE, ti)).toBe(true);
    expect(f.tiles[at]!.event).toBe(0);
  });

  it('a refused buy claims nothing', () => {
    const e = bare(46);
    const { ti, at } = beside(e, TEAM_BLUE);
    e.tiles[at]!.event = EV_CHEST;
    e.team[TEAM_BLUE]!.gold = 0;
    expect(e.economy.tryBuy(TEAM_BLUE, ti)).toBe(false);
    expect(e.tiles[at]!.event).toBe(EV_CHEST);
  });
});
