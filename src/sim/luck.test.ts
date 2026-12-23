// Luck (D169): a side's tier tilts its own half of the layout (layoutTilt.ts) and its odds at a
// flip (fortune.ts). The rules under test: no luck is the game as it always was, draw for draw;
// luck only ever helps the side that has it, never touches the other side's cards, keeps the mine
// count; the safety nets do what they promise; and a match with luck is as deterministic as any.

import { describe, expect, it } from 'vitest';
import { CardLayout, zoneOf } from './cardLayout';
import { Engine } from './engine';
import { WHY_BEHIND, WHY_FIRST, WHY_PITY, WHY_RESCUE, WHY_TILT } from './fortune';
import { hexDist, NTILES } from './hex';
import { LayoutTilt } from './layoutTilt';
import { baseTile, generateMap } from './map';
import { BEHIND_SLACK, CARD_LAYOUT, COMEBACK_END, LUCK, LUCK_MAX, MYSTERY, OF_BAR1, OF_BAR2, OF_MINE, OFFER_LIST, PHASE_END, TEAM_BLUE, TEAM_RED } from './rules';
import { parseConfig, sideSetup } from './setup';

const SEEDS = Array.from({ length: 40 }, (_, k) => 23 + k * 7919);
const layout = (seed: number, blue: number, red = -1) => new CardLayout(generateMap(seed).tiles, seed, [-1, blue, red]);
const arr = (a: Int8Array | null | undefined) => Array.from(a!);
const tiles = (seed: number) => generateMap(seed).tiles;

/** Distance from the side's own castle for tiles of its own half (-1 for the rest). */
function halfOf(seed: number, team: number): number[] {
  const ts = tiles(seed), home = ts[baseTile(team)]!, away = ts[baseTile(team === TEAM_BLUE ? TEAM_RED : TEAM_BLUE)]!;
  return ts.map((t) => {
    if (t.obst || t.i === home.i || t.i === away.i) return -1;
    const d = hexDist(t.c, t.r, home.c, home.r);
    return d < hexDist(t.c, t.r, away.c, away.r) ? d : -1;
  });
}
const mines = (L: CardLayout, team: number, half: number[]) => half.flatMap((d, i) => (d >= 0 && L.card[team]![i] === OF_MINE ? [d] : []));

describe('the layout with luck', () => {
  it('luck 0 and below lay out exactly the cards of no luck at all', () => {
    for (const seed of SEEDS.slice(0, 15)) {
      const plain = new CardLayout(tiles(seed), seed);
      for (const L of [layout(seed, -1, -1), layout(seed, 0, 0)]) {
        for (const t of [TEAM_BLUE, TEAM_RED]) {
          expect(arr(L.card[t])).toEqual(arr(plain.card[t]));
          expect(arr(L.rarity[t])).toEqual(arr(plain.rarity[t]));
        }
        expect(Array.from(L.event)).toEqual(Array.from(plain.event));
      }
    }
  });

  it('tilts only the lucky side’s own view of its own half', () => {
    for (const seed of SEEDS.slice(0, 15)) {
      const plain = layout(seed, -1), L = layout(seed, LUCK_MAX);
      const half = halfOf(seed, TEAM_BLUE);
      expect(arr(L.card[TEAM_RED])).toEqual(arr(plain.card[TEAM_RED]));
      expect(arr(L.rarity[TEAM_RED])).toEqual(arr(plain.rarity[TEAM_RED]));
      for (let i = 0; i < NTILES; i++) {
        if (half[i]! >= 0) continue;
        expect(L.card[TEAM_BLUE]![i]).toBe(plain.card[TEAM_BLUE]![i]);
        expect(L.rarity[TEAM_BLUE]![i]).toBe(plain.rarity[TEAM_BLUE]![i]);
        expect(L.event[i]).toBe(plain.event[i]);
      }
    }
  });

  it('a tilt of one side changes nothing the other side’s tilt deals', () => {
    for (const seed of SEEDS.slice(0, 10)) {
      const red = layout(seed, -1, 2), both = layout(seed, 3, 2);
      expect(arr(both.card[TEAM_RED])).toEqual(arr(red.card[TEAM_RED]));
      expect(arr(both.rarity[TEAM_RED])).toEqual(arr(red.rarity[TEAM_RED]));
    }
  });

  it('keeps the mine count and the gap, and only ever brings mines nearer', () => {
    for (const seed of SEEDS) {
      const half = halfOf(seed, TEAM_BLUE), plain = layout(seed, -1);
      const before = mines(plain, TEAM_BLUE, half).reduce((a, b) => a + b, 0);
      for (let luck = 1; luck <= LUCK_MAX; luck++) {
        const L = layout(seed, luck);
        const now = mines(L, TEAM_BLUE, half);
        expect(now.length).toBe(mines(plain, TEAM_BLUE, half).length);
        expect(now.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(before);
        const ts = tiles(seed);
        const at = half.flatMap((d, i) => (d >= 0 && L.card[TEAM_BLUE]![i] === OF_MINE ? [i] : []));
        for (const a of at) for (const b of at) {
          if (a < b) expect(hexDist(ts[a]!.c, ts[a]!.r, ts[b]!.c, ts[b]!.r)).toBeGreaterThanOrEqual(CARD_LAYOUT.gap);
        }
      }
    }
  });

  it('more luck is a better deal on average: rarer barracks, nearer mines and events', () => {
    const score = (luck: number) => {
      let rar = 0, mine = 0, ev = 0;
      for (const seed of SEEDS) {
        const L = layout(seed, luck), half = halfOf(seed, TEAM_BLUE);
        for (let i = 0; i < NTILES; i++) {
          if (half[i]! < 0) continue;
          if (OFFER_LIST[L.card[TEAM_BLUE]![i]!]!.rar) rar += L.rarity[TEAM_BLUE]![i]!;
          if (L.event[i]! > 0) ev += half[i]!;
        }
        mine += mines(L, TEAM_BLUE, half).reduce((a, b) => a + b, 0);
      }
      return { rar, mine, ev };
    };
    const s = [0, 1, 2, 3].map(score);
    for (let k = 1; k < s.length; k++) {
      expect(s[k]!.rar).toBeGreaterThanOrEqual(s[k - 1]!.rar);
      expect(s[k]!.mine).toBeLessThanOrEqual(s[k - 1]!.mine);
      expect(s[k]!.ev).toBeLessThanOrEqual(s[k - 1]!.ev);
    }
    expect(s[3]!.rar).toBeGreaterThan(s[0]!.rar);
    expect(s[3]!.mine).toBeLessThan(s[0]!.mine);
  });

  it('from LUCK.epicFrom: an epic barracks near home and a rare opening', () => {
    for (const seed of SEEDS) {
      const L = layout(seed, LUCK.epicFrom), half = halfOf(seed, TEAM_BLUE);
      const near = half.flatMap((d, i) => (d >= 0 && d <= LUCK.epicDist ? [i] : []));
      expect(near.some((i) => L.rarity[TEAM_BLUE]![i]! >= 2)).toBe(true);
      for (const i of tiles(seed)[baseTile(TEAM_BLUE)]!.nb) if (L.card[TEAM_BLUE]![i] === OF_BAR1) expect(L.rarity[TEAM_BLUE]![i]).toBeGreaterThanOrEqual(1);
    }
  });

  it('the tilted odds tables move weight up and keep the sum', () => {
    for (const oi of [OF_BAR1, OF_BAR2]) {
      const rar = OFFER_LIST[oi]!.rar!;
      expect(LayoutTilt.tiltedRar(oi, 0)).toEqual(rar);
      for (let luck = 1; luck <= LUCK_MAX; luck++) {
        const t = LayoutTilt.tiltedRar(oi, luck)!;
        expect(t.reduce((a, b) => a + b, 0)).toBe(100);
        expect(t[0]).toBeLessThan(rar[0]!);
      }
    }
    expect(LayoutTilt.tiltedRar(OF_BAR2, 3)).toEqual([6, 52, 42, 0]);
  });
});

// --- the flip ----------------------------------------------------------------------------------
const engine = (luck: number, seed = 31) => new Engine({ seed, aiBlue: false, aiRed: false, blue: { luck } });
const empty = (w: number[]) => w[0]!;

describe('the mystery with luck', () => {
  it('no luck rolls the printed odds; any luck takes exactly one draw a roll', () => {
    const a = engine(-1), b = engine(0), c = engine(3);
    for (let k = 0; k < 50; k++) {
      a.fortune.mysteryRoll(TEAM_BLUE);
      b.fortune.mysteryRoll(TEAM_BLUE);
      c.fortune.mysteryRoll(TEAM_BLUE);
      expect(b.rng.loot.peek()).toBe(a.rng.loot.peek());
      expect(c.rng.loot.peek()).toBe(a.rng.loot.peek());
    }
  });

  it('tilts the weights by tier, and never below the empty floor', () => {
    const e = engine(3);
    e.team[TEAM_BLUE]!.built.mystery = 5;
    const { w, why } = e.fortune.mysteryWeights(TEAM_BLUE);
    expect(why).toBe(WHY_TILT);
    expect(empty(w)).toBe(MYSTERY[0]!.w + LUCK.mysteryTilt[0]! * 3);
    // far behind early on: the behind modifier stacks, never below the floor
    e.team[TEAM_BLUE]!.tiles = 0;
    e.team[TEAM_RED]!.tiles = 200;
    e.playT = 0;
    const early = e.fortune.mysteryWeights(TEAM_BLUE);
    expect(early.why).toBe(WHY_BEHIND);
    expect(empty(early.w)).toBe(Math.max(LUCK.emptyFloor, MYSTERY[0]!.w + LUCK.mysteryTilt[0]! * 3 - LUCK.behindMax));
    expect(empty(early.w)).toBeGreaterThanOrEqual(LUCK.emptyFloor);
    // the tiles the rival may lead by do not count (SideLoadout.lead)
    const l = new Engine({ seed: 3, aiBlue: false, aiRed: false, red: { lead: 5 } });
    l.team[TEAM_RED]!.tiles = l.team[TEAM_BLUE]!.tiles + BEHIND_SLACK + 5;
    expect(l.fortune.mysteryWeights(TEAM_BLUE).why).not.toBe(WHY_BEHIND);
    l.team[TEAM_RED]!.tiles++;
    expect(l.fortune.mysteryWeights(TEAM_BLUE).why).toBe(WHY_BEHIND);
    // and it fades out with the other outlets (comebackPct)
    e.playT = COMEBACK_END;
    expect(e.fortune.mysteryWeights(TEAM_BLUE).why).toBe(WHY_TILT);
  });

  it('pity: half the empty weight after dryHalf empties in a row, none after dryNone', () => {
    const e = engine(0);
    const T = e.team[TEAM_BLUE]!;
    T.built.mystery = 5;
    T.dry = LUCK.dryHalf;
    const half = e.fortune.mysteryWeights(TEAM_BLUE);
    expect(half.why).toBe(WHY_PITY);
    expect(empty(half.w)).toBe(MYSTERY[0]!.w >> 1);
    T.dry = LUCK.dryNone;
    expect(empty(e.fortune.mysteryWeights(TEAM_BLUE).w)).toBe(0);
    // and the run is counted: an empty adds one, anything else ends it
    T.dry = 0;
    for (let k = 0; k < 40; k++) {
      const before = T.dry;
      const { roll } = e.fortune.mysteryRoll(TEAM_BLUE);
      expect(T.dry).toBe(roll === 0 ? before + 1 : 0);
      expect(T.dry).toBeLessThanOrEqual(LUCK.dryNone);
    }
  });

  it('the first mystery pays from LUCK.firstFrom, and only the first', () => {
    const e = engine(LUCK.firstFrom);
    e.team[TEAM_BLUE]!.built.mystery = 1;
    const first = e.fortune.mysteryWeights(TEAM_BLUE);
    expect([first.why, empty(first.w)]).toEqual([WHY_FIRST, 0]);
    e.team[TEAM_BLUE]!.built.mystery = 2;
    expect(empty(e.fortune.mysteryWeights(TEAM_BLUE).w)).toBeGreaterThan(0);
    const none = engine(0);
    none.team[TEAM_BLUE]!.built.mystery = 1;
    expect(empty(none.fortune.mysteryWeights(TEAM_BLUE).w)).toBeGreaterThan(0);
  });

  it('the rescue: an epic squad or better once a match, with the castle low and the enemy at the door', () => {
    const e = engine(0);
    const T = e.team[TEAM_BLUE]!;
    T.built.mystery = 5;
    const base = e.blds.find((b) => b.type === 'base' && b.team === TEAM_BLUE)!;
    const door = e.tiles[e.tiles[baseTile(TEAM_BLUE)]!.nb[0]!]!;
    e.spawnUnit(TEAM_RED, e.muster.pickUnit(0), door.x, door.y, 0);
    expect(e.fortune.mysteryWeights(TEAM_BLUE).why).not.toBe(WHY_RESCUE);
    base.hp = Math.trunc((base.maxhp * LUCK.rescueHp) / 100) - 1;
    const { w, why } = e.fortune.mysteryWeights(TEAM_BLUE);
    expect(why).toBe(WHY_RESCUE);
    w.forEach((x, k) => expect(x > 0).toBe(!!MYSTERY[k]!.squad && MYSTERY[k]!.squad!.rarity >= 2));
    const { roll } = e.fortune.mysteryRoll(TEAM_BLUE);
    expect(MYSTERY[roll]!.squad!.rarity).toBeGreaterThanOrEqual(2);
    expect(T.rescued).toBe(1);
    expect(e.fortune.mysteryWeights(TEAM_BLUE).why).not.toBe(WHY_RESCUE);
    // no luck at all: no rescue either
    const off = engine(-1);
    off.blds.find((b) => b.type === 'base' && b.team === TEAM_BLUE)!.hp = 1;
    off.spawnUnit(TEAM_RED, off.muster.pickUnit(0), door.x, door.y, 0);
    off.fortune.mysteryRoll(TEAM_BLUE);
    expect(off.team[TEAM_BLUE]!.rescued).toBe(0);
  });
});

describe('rubble with luck', () => {
  it('a filler near home leans to towers, the middle to bar2, one draw either way', () => {
    const ts = tiles(31), home = ts[baseTile(TEAM_BLUE)]!;
    const zoned = (z: number) => ts.find((t) => !t.obst && zoneOf(hexDist(t.c, t.r, home.c, home.r)) === z)!;
    const count = (luck: number, z: number) => {
      const e = engine(luck), tile = zoned(z), n = [0, 0, 0, 0, 0, 0];
      const ref = engine(-1);
      for (let k = 0; k < 3000; k++) {
        n[e.fortune.fillerCard(TEAM_BLUE, tile)]!++;
        ref.fortune.fillerCard(TEAM_BLUE, tile);
        if (k % 500 === 0) expect(e.rng.offer.peek()).toBe(ref.rng.offer.peek());
      }
      return n;
    };
    const near0 = count(0, 1), near3 = count(3, 1), mid0 = count(0, 2), mid3 = count(3, 2);
    expect(near3[OF_BAR1]!).toBeLessThan(near0[OF_BAR1]!);
    expect(mid3[OF_BAR2]!).toBeGreaterThan(mid0[OF_BAR2]!);
    expect(near3[OF_MINE]).toBe(0);
  });

  it('a barracks on rubble rolls the tilted table', () => {
    const roll = (luck: number) => {
      const e = engine(luck);
      let sum = 0;
      for (let k = 0; k < 4000; k++) sum += e.fortune.barracksRarity(TEAM_BLUE, OF_BAR2);
      return sum;
    };
    expect(roll(3)).toBeGreaterThan(roll(0));
  });
});

describe('a match with luck', () => {
  it('a stored config from before luck reads as no luck', () => {
    const { luck: _, ...old } = sideSetup();
    expect(parseConfig({ seed: 7, aiBlue: false, aiRed: true, blue: old })!.blue.luck).toBe(-1);
    expect(parseConfig({ seed: 7, aiBlue: false, aiRed: true })!.blue.luck).toBe(-1);
    expect(parseConfig({ seed: 7, aiBlue: false, aiRed: true, blue: { ...old, luck: 2 } })!.blue.luck).toBe(2);
    expect(parseConfig({ seed: 7, aiBlue: false, aiRed: true, blue: { ...old, luck: 9 } })).toBeNull();
  });

  it('is deterministic and survives a snapshot', () => {
    const run = (restoreAt: number) => {
      let e = new Engine({ seed: 5150, aiBlue: true, aiRed: true, blue: { luck: 3 }, red: { luck: 1 } });
      while (e.phase !== PHASE_END && e.tick < 6000) {
        e.step(null);
        if (e.tick === restoreAt) e = Engine.restore(JSON.parse(JSON.stringify(e.snapshot())));
      }
      return e.hash();
    };
    expect(run(-1)).toBe(run(-1));
    expect(run(2500)).toBe(run(-1));
    expect(run(-1)).not.toBe(new Engine({ seed: 5150, aiBlue: true, aiRed: true }).hash());
  }, 180_000);
});
