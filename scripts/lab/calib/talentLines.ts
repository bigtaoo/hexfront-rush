// The three talent lines in matches (docs/meta/talent.md 3).
//   SECS=55 J=6 node --import ./scripts/tsResolve.mjs scripts/lab/calib/talentLines.ts [pairs=200]
// `full`: a line with all of its 50 points against the same player with none; the power formula says
// what that should win. `even`: a level-60 player's 59 points (one line full, 9 in the next) against
// another line's and against plain troops, the weaker side brought up to the same power.

import { UNIT_KEYS } from '../../../src/sim/rules';
import { TALENT_ECONOMY as E } from '../../../src/app/meta/core/economy/talent';
import { LoadoutDraft, type MetaSide } from '../../../src/app/meta/core/loadoutDraft';
import { Power } from '../../../src/app/meta/core/power';
import { LINES, SPOTS, TalentTree } from '../../../src/app/meta/talent/talentTree';
import { checked, type Side } from '../loadoutArg';
import { BUILDS, sideOf } from './builds';
import { versus, type Case } from './calibCase';
import { line, rate } from './calibStats';
import { MatchPool } from './matchPool';
import { RowStore } from './rowStore';

const down = (l: number, n: number): number[] => SPOTS.map((s) => (s.line === l ? Math.max(0, Math.min(E.points, n - (s.at % E.nodes) * E.points)) : 0));

/** `base` with the points in it and `more` percent on every troop: percentages add, as in a match. */
function side(base: Side, points: number[] | null, more = 0, extra = 0): MetaSide {
  const d = new LoadoutDraft();
  UNIT_KEYS.forEach((_, i) => d.unit(i, (base.unitHp?.[i] ?? 100) - 100 + more + (i < extra ? 1 : 0), (base.unitAtk?.[i] ?? 100) - 100 + more));
  for (const k of ['castle', 'income', 'tower', 'guard', 'raze'] as const) d.more(k, (base[k] ?? 100) - 100);
  d.gold((base.gold ?? 60) - 60);
  points?.forEach((n, i) => TalentTree.give(i, n, d));
  return d.side();
}
/** The same, with as much on the troops as makes it `power`. */
function upTo(base: Side, points: number[] | null, power: number): MetaSide {
  let best = side(base, points);
  for (let more = 0; more < 80; more++) for (let x = 0; x < UNIT_KEYS.length; x++) {
    const s = side(base, points, more, x);
    if (Power.of(s) > power) return best;
    best = s;
  }
  return best;
}

const cases: (Case & { says: number })[] = [];
const put = (name: string, a: MetaSide, b: MetaSide): void => {
  const r = Power.of(a) / Power.of(b);
  cases.push({ ...versus(name, checked(a as Side), checked(b as Side)), says: 1 / (1 + r ** -5.45) });
};
for (const at of [1000, 1600]) {
  const base = at === 1000 ? {} : sideOf(Power.of, BUILDS.player!, at);
  LINES.forEach((n, l) => put(`full ${n} at ${at}`, side(base, down(l, 50)), side(base, null)));
  const mixed = LINES.map((_, l) => down(l, 50).map((n, i) => n + down(l === 0 ? 1 : 0, 9)[i]!));
  const top = Math.max(...mixed.map((m) => Power.of(side(base, m))));
  const even = mixed.map((m) => upTo(base, m, top)), plain = upTo(base, null, top);
  for (const [a, b] of [[0, 1], [0, 2], [1, 2]] as const) put(`even ${LINES[a]} v ${LINES[b]} at ${at}`, even[a]!, even[b]!);
  LINES.forEach((n, l) => put(`even ${n} v plain at ${at}`, even[l]!, plain));
}

const pairs = Number(process.argv[2] ?? 200), store = new RowStore();
const wanted = cases.filter((c) => c.name.includes(process.env.ONLY ?? ''));
const left = await new MatchPool(store).play(wanted, pairs, Number(process.env.SECS ?? 55));
for (const c of wanted) {
  const rows = store.first(c, pairs), r = rate(rows);
  console.log(`${line(c.name, rows)}  formula ${(100 * c.says).toFixed(1)}%  off ${(100 * (r.win - c.says)).toFixed(1)}`);
}
console.log(left ? `${left} pairs still to play` : 'complete');
