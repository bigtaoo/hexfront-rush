import { describe, expect, it } from 'vitest';
import { UNIT_KEYS } from '../../../sim/rules';
import { POWER } from './economy/power';
import { LoadoutDraft } from './loadoutDraft';
import { Power } from './power';
import { RIVAL_STYLES, RivalLoadout } from './rivalLoadout';
import { BIG_TIERS, KING, TIERS, nextBig, rivalPower, tierOf } from './tierTable';

describe('power', () => {
  it('is a thousand for the standard side, and ten percent more of everything is ten percent more', () => {
    expect(Power.of({})).toBe(1000);
    const d = new LoadoutDraft().all(10);
    for (const k of ['castle', 'income', 'tower', 'guard', 'raze'] as const) d.more(k, 10);
    expect(Power.of(d.side())).toBe(1100);
    expect(POWER.units + POWER.castle + POWER.income + POWER.tower + POWER.guard + POWER.raze).toBeCloseTo(1);
  });

  it('goes up with every single thing a build can have', () => {
    const adds: ((d: LoadoutDraft) => unknown)[] = [
      ...UNIT_KEYS.map((_, i) => (d: LoadoutDraft) => d.unit(i, 60)), (d) => d.all(0, 6), (d) => d.more('tower', 10), (d) => d.more('guard', 10), (d) => d.more('raze', 10),
      (d) => d.more('castle', 10), (d) => d.more('income', 5), (d) => d.gold(15), (d) => d.towers(1), (d) => d.barracks(0), (d) => d.relic(1, 1),
    ];
    for (const add of adds) {
      const d = new LoadoutDraft();
      add(d);
      expect(Power.of(d.side())).toBeGreaterThan(1000);
    }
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
