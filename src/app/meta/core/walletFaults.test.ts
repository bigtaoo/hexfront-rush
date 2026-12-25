import { afterEach, describe, expect, it, vi } from 'vitest';
import { metaRig } from '../../../test/metaRig';
import { faultReport } from '../../../shared/faultReport';

const broken = (): never => {
  throw new RangeError('of player Q');
};

describe('the wallet when the change it carries throws', () => {
  afterEach(() => vi.restoreAllMocks());

  it('has what it gave and took written down and said all the same, and says the fault', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const report = vi.spyOn(faultReport, 'report').mockImplementation(() => undefined);
    const r = metaRig(), { wallet } = r.hub, got = r.hear('grant'), paid = r.hear('spend');
    expect(wallet.grant([{ k: 'gems', n: 50 }], 'purchase', broken)).toEqual([{ k: 'gems', n: 50 }]);
    expect(wallet.spend({ k: 'gems', n: 20 }, 'unit_up', broken)).toBe(true);
    expect([r.save.meta.gems, JSON.parse(r.disk).meta.gems, r.writes]).toEqual([30, 30, 2]);
    expect([got.length, paid.length]).toEqual([1, 1]);
    expect(report.mock.calls.map(([kind, detail]) => `${kind} ${detail}`)).toEqual([
      expect.stringMatching(/^wallet .*RangeError$/), expect.stringMatching(/^wallet .*RangeError$/),
    ]);
  });
});
