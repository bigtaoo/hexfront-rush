// What scripts/checkBundle.mjs says of a build (scripts/bundleBudget.mjs, D684): a file over its
// limit fails, and so does a line that weighs nothing, or a renamed chunk would slip out of the check.
import { describe, expect, it } from 'vitest';
import { BUDGET, weigh, type BudgetLine } from '../../scripts/bundleBudget.mjs';

const TWO: BudgetLine[] = [{ name: 'boot', ext: 'js', max: 1000 }, { name: 'atlas-0', ext: 'webp', max: 500 }];
const fine: [string, number][] = [['boot-BZgT2Oxk.js', 1000], ['atlas-0-DyZO-B_T.webp', 400]];

describe('the bundle budget', () => {
  it('passes a build at its limits and says how full each is', () => {
    expect(weigh(fine, TWO)).toEqual({ errors: [], lines: ['boot-*.js 1.0 kB of 1.0 kB (100%)', 'atlas-0-*.webp 0.4 kB of 0.5 kB (80%)'] });
  });

  it('fails one byte over, by name and by how much', () => {
    expect(weigh([['boot-BZgT2Oxk.js', 1001], fine[1]], TWO).errors).toEqual(['boot-*.js: 1001 bytes, 1 over its 1000']);
  });

  it('fails when a file it weighs is gone, or there twice', () => {
    expect(weigh([fine[1]], TWO).errors).toHaveLength(1);
    expect(weigh([...fine, ['boot-AAAAAAAA.js', 10]], TWO).errors).toEqual(['boot-*.js: 2 files (boot-BZgT2Oxk.js, boot-AAAAAAAA.js), one expected']);
  });

  it('takes no other file for one of its own', () => {
    const others: [string, number][] = [['atlas-0-half-bDrV88B6.webp', 9999], ['boot-BZgT2Oxk.css', 9999], ['bootstrap-BZgT2Oxk.js', 9999]];
    expect(weigh([...fine, ...others], TWO).errors).toEqual([]);
  });

  it('holds what a player waits for, and each part of the home fetched later', () => {
    const late = ['RewardRow', 'mountsScreens', 'gearScreens', 'shopScreens', 'arenaScreens', 'skinsScreens', 'passScreens', 'besideGame'].map((n) => `${n}.js`);
    expect(BUDGET.map((b) => `${b.name}.${b.ext}`)).toEqual(['boot.js', 'HomeScreen.js', 'meta.css', ...late, 'atlas-0.webp', 'atlas-1.webp', 'atlas-2.webp']);
  });
});
