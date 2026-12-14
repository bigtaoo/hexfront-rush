// towers.ts (`node --import ./scripts/tsResolve.mjs scripts/lab/towers.ts [knob=value ...]`): what a watchtower is worth, and whether the balance report's "the side with
// more towers won X%" line is about towers at all.
//
// That line is confounded: the built-in opponent builds towers when enemy troops stand near its
// castle (ai.ts `threat`), so a side losing the fight builds more of them. Three readings that are
// not:
//   weight   the tower weight of one side's AI swept (0, 200, 400; 100 is the standard side): if
//            towers paid for themselves, building more would win more; if turtling paid, 400 would
//   free     a head start of 1 or 2 towers by the castle (levers.ts): the price of a tower at home
//   mirror   standard against standard: the plain "more towers" line, the same line counted on
//            towers built before 1:30 (before most threats), and how many towers die
// A variant changes the tower before all three, so a proposal is measured on the same seeds:
//   towers.ts                           the tower as it is
//   towers.ts cost=75 splash=0.5 dmg=26 hp=600 range=3 rate=0.8
//   N=40 towers.ts                      seeds a line (two matches each, colours swapped)

import { AI_STYLES } from '../../src/sim/ai';
import { BUILD, OFFER_LIST, OF_TOWER } from '../../src/sim/rules';
import { ticks } from '../../src/sim/fixed';
import { TILE } from '../../src/sim/hex';
import { duel } from './ladder';
import { playBalanceMatch, type MatchStats, type SideStats } from '../balanceMatch';

const N = Number(process.env.N) || 30;
const TURTLE = 3;

for (const a of process.argv.slice(2)) {
  const [k, v] = a.split('=');
  const x = Number(v);
  const t = BUILD.tower;
  if (k === 'cost') (OFFER_LIST[OF_TOWER] as { cost: number }).cost = x;
  else if (k === 'dmg') t.dmg = x;
  else if (k === 'hp') t.hp = x;
  else if (k === 'rate') t.rate = ticks(x);
  else if (k === 'range') t.range = Math.round(x * TILE);
  else if (k === 'splash') t.splash = Math.round(x * TILE);
  else throw new Error(`unknown tower knob ${a}`);
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const median = (xs: number[]) => [...xs].sort((x, y) => x - y)[xs.length >> 1] ?? 0;
const pctOf = (p: { wins: number; games: number }) => `${Math.round((100 * p.wins) / p.games)}%`;
const t = BUILD.tower;
console.log(
  `tower: cost ${OFFER_LIST[OF_TOWER]!.cost}  hp ${t.hp}  dmg ${t.dmg}  rate ${t.rate}t  range ${(t.range! / TILE).toFixed(2)}  splash ${((t.splash ?? 0) / TILE).toFixed(2)}   ${N * 2} matches a line\n`,
);

const style = AI_STYLES[TURTLE] as number[];
const line: string[] = [];
for (const w of [0, 200, 400]) {
  style.splice(0, 4, 100, w, 100, 100);
  const p = duel({ style: TURTLE }, {}, N);
  line.push(`${w}: ${pctOf(p)} (${fmt(median(p.secs))})`);
}
console.log(`weight   tower weight against 100:  ${line.join('   ')}`);

const free: string[] = [];
for (const n of [1, 2]) free.push(`${n}: ${pctOf(duel({ towers: n }, {}, N))}`);
console.log(`free     towers by the castle from the start:  ${free.join('   ')}`);

const ms: MatchStats[] = [];
for (let i = 0; i < 2 * N; i++) ms.push(playBalanceMatch(9001 + i * 7919));
const edge = (f: (S: SideStats) => number): string => {
  let won = 0, n = 0;
  for (const m of ms) {
    const [a, b] = [m.side[1]!, m.side[2]!];
    if (f(a) === f(b) || !m.winner) continue;
    n++;
    if ((f(a) > f(b)) === (m.winner === 1)) won++;
  }
  return n ? `${Math.round((100 * won) / n)}% (${n})` : '-';
};
let built = 0, lost = 0;
for (const m of ms) for (const S of [m.side[1]!, m.side[2]!]) { built += S.flips.tower ?? 0; lost += S.lost.tower ?? 0; }
console.log(
  `mirror   more towers won ${edge((S) => S.flips.tower ?? 0)}  | more towers by 1:30 won ${edge((S) => S.at90.tower)}` +
    `  | towers a side ${(built / ms.length / 2).toFixed(1)}, ${Math.round((100 * lost) / Math.max(1, built))}% of them lost  | median ${fmt(median(ms.map((m) => m.secs)))}`,
);
