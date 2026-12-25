import { describe, expect, it } from 'vitest';
import { freshSave } from '../../save';
import { STAGE_COUNT, STAGES_PER_CHAPTER } from '../../campaign';
import { ACTIVITIES, SPENDERS } from '../../../../scripts/lab/econProfiles';
import { one } from '../../../../scripts/lab/econRuns';
import { allOnce, costToTop, BOUGHT, holdsGift, sumUp, uncounted, POTS } from '../../../../scripts/lab/econOnce';
import { merged, SOURCES, T, type Source } from '../../../../scripts/lab/econTables';
import { reached } from '../../../../scripts/lab/econUnlocks';
import { COMMANDER_MAX, commanderLevel, xpAt } from './economy/commander';
import { META_LEVEL_MAX, MetaGate } from './metaGate';
import { SYSTEM_IDS } from './systems';

/** The most a player may ever get once, all one-time rewards together. The numbers come from the
 *  economy tables, or from docs/meta/econ.md's proposal while a table is empty. Raise a cap only
 *  together with a run of `npm run econ`, whose pace must still hold. */
const CAP: Record<string, number> = {
  crowns: 50000, gems: 5000, ticket: 30, plans: 1550,
  card0: 40, card1: 40, card2: 40, card3: 24, cardAny: 40,
  shard: 420, breakcard: 52, frame: 6, skin: 3, egg: 3, relic: 1,
};
/** And against what all troops and buildings cost to the top, percent. */
const SHARE = { crowns: 25, plans: 40, cards: [3, 3, 3, 3] };

/** What money buys once: the first pack, the two funds, the packs' doubled first purchase. */
const CAP_BOUGHT: Record<string, number> = { gems: 24000, card3: 1, frame: 1 };

const over = (sum: Record<string, number>, cap = CAP): string[] =>
  Object.entries(sum).filter(([k, n]) => n > (cap[k] ?? 0)).map(([k, n]) => `${k}: ${n} once in all, the cap is ${cap[k] ?? 0}`);

describe('the one-time rewards', () => {
  it('stay under their cap, all together', () => {
    expect(over(allOnce())).toEqual([]);
  });

  it('and pay for a small part of the way only', () => {
    const got = allOnce(), top = costToTop();
    expect((100 * got.crowns!) / top.crowns).toBeLessThan(SHARE.crowns);
    expect((100 * got.plans!) / top.plans).toBeLessThan(SHARE.plans);
    top.cards.forEach((n, r) => expect((100 * (got[`card${r}`] ?? 0)) / n).toBeLessThan(SHARE.cards[r]!));
  });

  it('are finite, whole numbers above nothing, from every source', () => {
    for (const p of [...POTS, ...BOUGHT]) {
      expect(p.gifts.length, p.key).toBeGreaterThan(0);
      for (const x of p.gifts) expect(Number.isSafeInteger(x.n) && x.n > 0, `${p.key} ${x.k} ${x.n}`).toBe(true);
    }
  });

  it('that are bought have a cap too, and a fund gives about ten times its price in gems', () => {
    expect(over(sumUp(BOUGHT.flatMap((p) => p.gifts)), CAP_BOUGHT)).toEqual([]);
    for (const fund of [T.shop.growth, T.shop.tier]) {
      const pack = T.shop.gems.find((x) => x.cents === fund.cents)!;
      expect(fund.gems.length).toBe(fund.at.length);
      expect(fund.gems.reduce((a, b) => a + b, 0) / pack.gems).toBeLessThanOrEqual(11);
    }
  });

  it('miss nothing the game has in its tables', () => {
    expect(uncounted()).toEqual([]);
  });

  it('go red when a table gives more, in another shape, under another name, or something new', () => {
    const road = [{ k: 'crowns' as const, n: 9000 }];
    expect(over(sumUp([...POTS.flatMap((p) => p.gifts), ...road]))).toHaveLength(1);
    expect(over({ mystery: 1 })).toHaveLength(1);

    const filled = (real: object): string[] => {
      const m = merged(T.arena, real);
      const s: Source = { id: 'arena', filled: true, real: m.real, proposed: m.proposed, odd: m.odd, extra: Object.entries(real).filter(([k]) => !(k in T.arena)) };
      return uncounted([s]).map((line) => line.split(':')[0]!);
    };
    expect(filled({ road: () => road })).toEqual([]);
    expect(filled({ road })).toEqual(['arena.road']);
    expect(filled({ tierRoad: [road] })).toEqual(['arena.road', 'arena.tierRoad']);
    expect(filled({ road: () => road, first: (n: number) => [{ k: 'gems', n }] })).toEqual(['arena.first']);
    expect(filled({ road: () => road, names: ['a'], base: (n: number) => 2 * n })).toEqual([]);
    expect(holdsGift(() => { throw new Error('no'); })).toBe(false);
  });

  it('an old player is welcomed out of the same pots, and not far up the commander’s road', () => {
    // the goals held already are paid as the campaign's own; on top comes experience alone
    const stars = 2 * 3 * STAGE_COUNT;
    expect(commanderLevel(stars * T.rewards.welcomeXpPerStar)).toBeLessThanOrEqual(COMMANDER_MAX / 3);
  });
});

describe('the economy simulation', () => {
  const run = (seed: number, release: number) => one({ seed, days: 20, release, activity: ACTIVITIES[1]!, spender: SPENDERS[2]!, skill: 1, away: [0, 0] });

  it('comes out the same for the same seed', () => {
    for (const release of [1, META_LEVEL_MAX]) {
      expect(run(3, release).rows).toEqual(run(3, release).rows);
      expect(run(4, release).rows).not.toEqual(run(3, release).rows);
    }
  });

  it('opens each system when the game does', () => {
    for (let release = 0; release <= META_LEVEL_MAX; release++) {
      const gate = new MetaGate(freshSave, release);
      for (let won = 0; won <= 2 * STAGES_PER_CHAPTER + 1; won++) {
        for (let lv = 1; lv <= 20; lv++) {
          const s = freshSave();
          s.tutorialDone = won > 0;
          s.stages = new Array<number>(won).fill(1);
          s.meta.xp = xpAt(lv);
          s.meta.seen['gate.from'] = 1; // a player new to these levels
          expect(SYSTEM_IDS.filter((id) => reached(id, release, won, lv)), `release ${release}, ${won} won, level ${lv}`).toEqual(gate.opened(s));
        }
      }
    }
  });

  it('reads a table of the game’s own as soon as there is one', () => {
    expect(SOURCES.map((s) => s.id).sort()).toEqual(SYSTEM_IDS.filter((id) => id !== 'home').sort());
    const m = merged({ a: 1, b: [1], c: 2 }, { a: 5, b: 3 });
    expect(m).toEqual({ table: { a: 5, b: [1], c: 2 }, real: ['a'], proposed: ['c'], odd: ['b'] });
  });
});
