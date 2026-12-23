import { describe, expect, it } from 'vitest';
import { UNIT_KEYS } from '../../../sim/rules';
import { POWER } from './economy/power';
import { UNITS_ECONOMY } from './economy/units';
import { LoadoutDraft } from './loadoutDraft';
import { Power } from './power';
import { RIVAL_STYLES, RivalLoadout } from './rivalLoadout';
import { BIG_TIERS, KING, TIERS, nextBig, rivalPower, tierOf } from './tierTable';

describe('power', () => {
  it('is a thousand for the standard side, and its parts multiply', () => {
    expect(Power.of({})).toBe(1000);
    const troops = Power.of(new LoadoutDraft().all(20).side()), income = Power.of(new LoadoutDraft().more('income', 10).side());
    expect(troops).toBe(Math.round(1000 * 1.2 ** POWER.units));
    expect(income).toBe(1100);
    expect(Math.abs(Power.of(new LoadoutDraft().all(20).more('income', 10).side()) - (troops * income) / 1000)).toBeLessThanOrEqual(1);
    expect(POWER.say.length).toBe(UNIT_KEYS.length);
  });

  it('gives one level more on every troop about one small tier, at every level', () => {
    const at = (lv: number): number => Power.of(new LoadoutDraft().all(UNITS_ECONOMY.hp * (lv - 1), UNITS_ECONOMY.atk * (lv - 1)).side());
    for (let lv = 1; lv < 15; lv++) {
      const more = at(lv + 1) / at(lv);
      expect(more).toBeGreaterThan(1.03);
      expect(more).toBeLessThan(1.07);
    }
  });

  it('never goes down with a building\'s level, and says how often it stays', () => {
    // META-PLAN.md 5.2, from the standard side: what each building has given by a level, and how
    // many of its 29 upgrades may leave the number as it is. The channel takes whole percents, so
    // 0.4% and 0.5% a level reach the match, and the power with it, only every second or third time.
    const from = (lv: number, ten: number, twenty: number, thirty: number, none = 0): number => (lv >= 30 ? thirty : lv >= 20 ? twenty : lv >= 10 ? ten : none);
    const city: Record<string, { stays: number; add: (d: LoadoutDraft, lv: number) => unknown }> = {
      castle: { stays: 1, add: (d, lv) => d.more('castle', 3 * (lv - 1)).more('guard', from(lv, 25, 50, 100)) },
      mine: { stays: 17, add: (d, lv) => d.more('income', 0.4 * (lv - 1)).gold(from(lv, 15, 30, 50)) },
      tower: { stays: 0, add: (d, lv) => d.more('tower', 3 * (lv - 1)).towers(from(lv, 0, 1, 2)) },
      barracks: { stays: 14, add: (d, lv) => d.all(0.5 * (lv - 1), 0).barracks(from(lv, -1, 0, 1, -1)) },
    };
    for (const [name, { stays, add }] of Object.entries(city)) {
      const at = Array.from({ length: 30 }, (_, i) => {
        const d = new LoadoutDraft();
        add(d, i + 1);
        return Power.of(d.side());
      });
      const steps = at.slice(1).map((p, i) => p - at[i]!);
      expect(Math.min(...steps), name).toBeGreaterThanOrEqual(0);
      expect(steps.filter((n) => n === 0).length, name).toBeLessThanOrEqual(stays);
    }
  });

  it('goes up with every single thing a build can have', () => {
    const adds: ((d: LoadoutDraft) => unknown)[] = [
      ...UNIT_KEYS.map((_, i) => (d: LoadoutDraft) => d.unit(i, 60)), (d) => d.all(0, 6), (d) => d.more('tower', 10), (d) => d.more('guard', 10), (d) => d.more('raze', 10),
      (d) => d.more('castle', 10), (d) => d.more('income', 5), (d) => d.gold(15), (d) => d.towers(1), (d) => d.barracks(0), (d) => d.relic(1, 1),
      ...UNIT_KEYS.map((_, i) => (d: LoadoutDraft) => d.trait(i, 1)),
    ];
    for (const add of adds) {
      const d = new LoadoutDraft();
      add(d);
      expect(Power.of(d.side())).toBeGreaterThan(1000);
    }
  });

  it('counts the banner by its level, and no other relic by its number', () => {
    const at = (id: number, lv: number): number => Power.of(new LoadoutDraft().relic(id, lv).side());
    expect(at(1, 10)).toBeGreaterThan(at(1, 1));
    for (const id of [2, 3, 4, 5]) expect(at(id, 10)).toBe(1000);
  });
});

describe('a rival of a given power', () => {
  it('has it, in every style, to a point or two', () => {
    let worst = 0;
    for (let p = 920; p <= 3500; p += 60) for (let style = 0; style < RIVAL_STYLES; style++) for (const seed of [1, 99, 123456]) {
      worst = Math.max(worst, Math.abs(Power.of(RivalLoadout.forPower(p, style, seed)) - p));
    }
    expect(worst).toBeLessThanOrEqual(2);
  });

  it('is the same one for the same seed and another for another', () => {
    const a = RivalLoadout.forPower(1600, 2, 5);
    expect(RivalLoadout.forPower(1600, 2, 5)).toEqual(a);
    expect(RivalLoadout.forPower(1600, 2, 6)).not.toEqual(a);
    expect(RivalLoadout.forPower(1600, 3, 5).style).toBe(3);
  });

  it('keeps to the channel\'s bounds in whole numbers, however strong or weak', () => {
    for (const p of [1, 500, 1000, 5000, 100000]) for (let style = 0; style < RIVAL_STYLES; style++) {
      const s = RivalLoadout.forPower(p, style, 3);
      for (const v of [...(s.unitHp ?? []), ...(s.unitAtk ?? []), s.tower ?? 100, s.guard ?? 100, s.castle ?? 100, s.income ?? 100]) {
        expect(Number.isInteger(v) && v >= 50 && v <= 400).toBe(true);
      }
      expect(s.raze ?? 100).toBeLessThanOrEqual(200);
    }
  });
});

describe('the tiers', () => {
  it('are sixteen, each harder than the one before', () => {
    expect(TIERS.map((t) => `${t.big} ${t.step}`)).toEqual([...BIG_TIERS.slice(0, 5).flatMap((b) => [3, 2, 1].map((n) => `${b} ${n}`)), 'king 0']);
    for (let i = 1; i <= KING; i++) expect(TIERS[i]!.base).toBeGreaterThan(TIERS[i - 1]!.base);
  });

  it('a rank out of range is the nearest one', () => {
    expect([tierOf(-3), tierOf(99), tierOf(NaN)].map((t) => t.rank)).toEqual([0, KING, 0]);
    expect([nextBig(0), nextBig(2), nextBig(14), nextBig(KING)].map((t) => t.rank)).toEqual([3, 3, KING, KING]);
  });

  it('a rival strays five percent either way', () => {
    expect([rivalPower(0, 0), rivalPower(0, 0.5), rivalPower(0, 0.99999)]).toEqual([950, 1000, 1050]);
  });
});
