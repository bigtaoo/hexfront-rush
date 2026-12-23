// The gear in matches (docs/meta/gear.md 3).
//   SECS=55 J=4 node --import ./scripts/tsResolve.mjs scripts/lab/calib/gearLines.ts [pairs=200]
//   ONLY=x: the cases whose name has x in it; SECS=0 only prints what has been played
// `stat`: one affix as strong as six pieces could ever have it, and further, against none. `set`: six
// pieces against none, and what the power formula says that should win. `even`: a player with a full set
// against one of the same power whose strength is all in the troops.

import { UNIT_KEYS } from '../../../src/sim/rules';
import { GEAR_ECONOMY as E } from '../../../src/app/meta/core/economy/gear';
import { LoadoutDraft, type MetaSide } from '../../../src/app/meta/core/loadoutDraft';
import type { GearItem } from '../../../src/app/meta/core/metaState';
import { Power } from '../../../src/app/meta/core/power';
import { gearId } from '../../../src/app/meta/core/reward';
import { APPLY, gainsOf } from '../../../src/app/meta/gear/pieces';
import { checked, type Side } from '../loadoutArg';
import { BUILDS, sideOf } from './builds';
import { versus, type Case } from './calibCase';
import { line, rate } from './calibStats';
import { MatchPool } from './matchPool';
import { RowStore } from './rowStore';

const BUILDINGS = ['castle', 'income', 'tower', 'guard', 'raze'] as const;
type Gives = (d: LoadoutDraft) => void;

/** `base` with `gives` on top and `more` percent on every troop: percentages add, as in a match. */
function side(base: Side, gives: Gives = () => undefined, more = 0, extra = 0): MetaSide {
  const d = new LoadoutDraft();
  UNIT_KEYS.forEach((_, i) => d.unit(i, (base.unitHp?.[i] ?? 100) - 100 + more + (i < extra ? 1 : 0), (base.unitAtk?.[i] ?? 100) - 100 + more));
  for (const k of BUILDINGS) d.more(k, (base[k] ?? 100) - 100);
  d.gold((base.gold ?? 60) - 60);
  gives(d);
  return d.side();
}
/** `base` with as much on the troops as makes it `power`. */
function upTo(base: Side, power: number): MetaSide {
  let best = side(base);
  for (let more = 0; more < 80; more++) for (let x = 0; x < UNIT_KEYS.length; x++) {
    const s = side(base, undefined, more, x);
    if (Power.of(s) > power) return best;
    best = s;
  }
  return best;
}
/** Six pieces of `grade` at level `lv`, out of the `n`th bag. */
const set = (grade: number, lv: number, n: number): Gives => (d) => {
  for (let slot = 0; slot < E.slots; slot++) {
    const it: GearItem = { uid: slot + 1, id: gearId(slot, grade), lv, seed: 1000 * n + 17 * slot + 1, rolls: 0, aff: [], lock: false };
    for (const g of gainsOf(it)) APPLY[g.stat](d, g);
  }
};

const cases: (Case & { says: number })[] = [];
const put = (name: string, a: MetaSide, b: MetaSide): void => {
  const r = Power.of(a) / Power.of(b);
  cases.push({ ...versus(name, checked(a as Side), checked(b as Side)), says: 1 / (1 + r ** -5.45) });
};
const strong = sideOf(Power.of, BUILDS.player!, 2400), plain: Side = {};
for (const [stat, pct] of [['castle', 48], ['castle', 150], ['raze', 72], ['tower', 24], ['tower', 72], ['guard', 150]] as const) {
  put(`stat ${stat} +${pct}`, side(plain, (d) => void d.more(stat, pct)), side(plain));
}
UNIT_KEYS.forEach((key, i) => {
  // as much of each as is worth the same by the formula, large enough to be seen at all
  const pct = Math.round(400 / [4.5, 8.5, 3, 4, 4.5, 2, 1.5, 3, 1.5, 1][i]!);
  put(`stat ${key} hp +${Math.min(300, pct)}`, side(plain, (d) => void d.unit(i, Math.min(300, pct), 0)), side(plain));
  put(`stat ${key} atk +${Math.min(300, pct)}`, side(plain, (d) => void d.unit(i, 0, Math.min(300, pct))), side(plain));
});
for (const [at, base] of [[1000, plain], [2400, strong]] as const) for (const [grade, lv] of [[1, 3], [3, 10]] as const) {
  const with6 = side(base, set(grade, lv, 1));
  put(`set grade ${grade} lv ${lv} at ${at}`, with6, side(base));
  if (grade === 3) put(`even set v troops at ${at}`, with6, upTo(base, Power.of(with6)));
}

const pairs = Number(process.argv[2] ?? 200), store = new RowStore();
const wanted = cases.filter((c) => c.name.includes(process.env.ONLY ?? ''));
const left = await new MatchPool(store).play(wanted, pairs, Number(process.env.SECS ?? 55));
for (const c of wanted) {
  const rows = store.first(c, pairs), r = rate(rows);
  console.log(`${line(c.name, rows)}  formula ${(100 * c.says).toFixed(1)}%  off ${(100 * (r.win - c.says)).toFixed(1)}`);
}
console.log(left ? `${left} pairs still to play` : 'complete');
