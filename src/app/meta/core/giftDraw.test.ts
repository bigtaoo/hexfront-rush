import { describe, expect, it } from 'vitest';
import { UNIT_KEYS, UNITS } from '../../../sim/rules';
import { REWARDS_ECONOMY } from './economy/rewards';
import { g, gifts } from './gift';
import { GiftDraw } from './giftDraw';

const seeds = Array.from({ length: 400 }, (_, i) => i + 1);

describe('a table\'s gifts as rewards', () => {
  it('gives a card without a troop one of its rarity, all of them in time', () => {
    for (let rar = 0; rar < 4; rar++) {
      const got = new Set(seeds.map((s) => new GiftDraw(s).out([g('card', 4, rar)])[0]!.id!));
      expect([...got].sort((a, b) => a - b)).toEqual(UNIT_KEYS.map((k, i) => (UNITS[k].rarity === rar ? i : -1)).filter((i) => i >= 0));
    }
  });

  it('draws by the weights where no rarity is named, and from every troop without any', () => {
    const some = UNIT_KEYS.map((_, i) => (i === 2 || i === 5 ? 3 : 0));
    expect(new Set(seeds.map((s) => new GiftDraw(s, some).troop()))).toEqual(new Set([2, 5]));
    for (const none of [undefined, UNIT_KEYS.map(() => 0)]) expect(new Set(seeds.map((s) => new GiftDraw(s, none).troop())).size).toBe(UNIT_KEYS.length);
  });

  it('is the same again for the same seed, and hands on plain rewards', () => {
    const list = [g('crowns', 40), g('card', 4), { ...g('card', 2), id: 7 }, g('breakcard', 1, 3)];
    const got = new GiftDraw(9).out(list);
    expect(new GiftDraw(9).out(list)).toEqual(got);
    expect(got[0]).toEqual({ k: 'crowns', n: 40 });
    expect(got[2]).toEqual({ k: 'card', n: 2, id: 7 });
    expect(got.every((r) => !('rar' in r))).toBe(true);
  });

  it('keeps to the weights', () => {
    const d = new GiftDraw(3), n = [0, 0, 0];
    for (let i = 0; i < 6000; i++) n[d.pick([60, 0, 40])]!++;
    expect(n[1]).toBe(0);
    expect(n[0]! / 6000).toBeCloseTo(0.6, 1);
  });

  it('leaves out what is worth nothing: gems only where a boss falls', () => {
    const { clear } = REWARDS_ECONOMY.campaign.normal;
    expect(clear(0, false).map((x) => x.k)).toEqual(['crowns', 'plans']);
    expect(clear(0, true).map((x) => x.k)).toEqual(['crowns', 'plans', 'gems']);
    expect(gifts(g('gems', 0))).toEqual([]);
  });
});
