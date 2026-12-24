import { describe, expect, it } from 'vitest';
import { hex, playMatch, type MatchOpts } from '../test/scriptedPlayer';
import golden from './goldenLoadout.json';
import { ReplayRun } from './replayRun';
import { ENGINE_VERSION } from './rules';
import { hasLoadout, hasTraits, UNIT_COUNT, type SideConfig } from './setup';

// The golden hashes of two whole matches with something brought along (D685). golden.json's six are
// all played at the standard numbers, so a change that touches only what a loadout does (sidePower.ts,
// traits.ts, the banner, `lead`, a start with barracks and towers) left every one of them as it was.
// The same rule holds here: the values change only together with an ENGINE_VERSION bump
// (UPDATE_GOLDEN=1 npx vitest run src/sim/goldenLoadout.test.ts prints the new ones).

const list = (f: (i: number) => number): number[] => Array.from({ length: UNIT_COUNT }, (_, i) => f(i));

/** Halfway through the meta game: every troop at a number of its own, some of them broken through,
 *  a head start that brings its `lead`, and a side with luck against one without. */
const GROWN: { blue: Partial<SideConfig>; red: Partial<SideConfig> } = {
  blue: {
    unitHp: list((i) => 104 + i * 7), unitAtk: list((i) => 160 - i * 5), tower: 124, guard: 118, raze: 109,
    trait: list((i) => i % 4), relic: 1, relicLv: 4, lead: 6, gold: 110, income: 106, barracks: 1, towers: 1, luck: 2,
  },
  red: { unitHp: list((i) => 150 - i * 4), unitAtk: list((i) => 108 + i * 3), tower: 111, guard: 137, trait: list((i) => (i * 3) % 4), castle: 120 },
};

/** Near the ends of the ranges on both sides, every troop broken through three times. */
const CAPPED: { blue: Partial<SideConfig>; red: Partial<SideConfig> } = {
  blue: { unitHp: list(() => 397), unitAtk: list(() => 389), tower: 400, guard: 399, raze: 200, trait: list(() => 3), relic: 1, relicLv: 100, lead: 20, barracks: 3, towers: 3 },
  red: { unitHp: list(() => 400), unitAtk: list(() => 393), tower: 391, guard: 400, raze: 187, trait: list(() => 3), relic: 1, relicLv: 73, lead: 11, barracks: 2, towers: 2, castle: 310 },
};

describe('golden hashes of matches with a loadout', () => {
  it('goldenLoadout.json is for this engine version', () => {
    expect(golden.v).toBe(ENGINE_VERSION);
  });

  const cases: [string, { seed: number; hash: string }, MatchOpts][] = [
    ['grown, scripted vs AI', golden.grown, GROWN],
    ['capped, AI vs AI', golden.capped, { ...CAPPED, aiBlue: true }],
  ];
  // whole matches, twice each: the room golden.test.ts gives its own
  it.each(cases)('%s ends on the pinned state, and so does its replay', (name, pin, opts) => {
    const m = playMatch(pin.seed, opts);
    // nothing was clamped back to the standard: what is pinned is a match with a loadout
    expect([hasLoadout(m.config), hasTraits(m.config)]).toEqual([true, true]);
    expect(m.config).toMatchObject({ blue: opts.blue, red: opts.red });
    const hash = hex(m.engine.hash());
    if (process.env.UPDATE_GOLDEN) console.log(`golden v${ENGINE_VERSION} ${name}, seed ${pin.seed}: ${hash} (tick ${m.engine.tick}, ${m.engine.result?.reason})`);
    expect(hash).toBe(pin.hash);
    expect(new ReplayRun(m.engine.makeReplay(m.log)).ok).toBe(true);
  }, 180_000);
});
