// Searches the unit table instead of hand-tuning it (D221): unit stats are touchy, a hand nudge
// moves a matchup from 77% to 20%, so a local search walks the integer/tenth steps and keeps what
// scores better against the bench targets below. It rewrites UNITS in memory only; the winner is
// printed as a design table to paste into rules.ts.
//
//   node --import ./scripts/tsResolve.mjs scripts/lab/unitSearch.ts <chain seed> <iterations> [out.json] [start.json]
//   node --import ./scripts/tsResolve.mjs scripts/lab/unitSearch.ts show [design.json]   (default: rules.ts)
//
// The score, lower is better:
//   - each kind's mean share against the others sits near its rarity's target (a rarer kind
//     costs more gold for its barracks, so it may be a little better per spawn-second), and never
//     outside 33..67;
//   - every kind has two matchups it wins (>= 55) and two it loses (<= 45): a role, not a rank;
//   - the militia hunts the missile line (wins against the three ranged kinds), the adept beats at
//     least one of the four heavy kinds, the ogre stays well under the colossus;
//   - in the composition bench no composition averages outside 35..65 and pure heavy is not safe
//     against everything (its worst pairing under 45);
//   - and a small pull back towards the current table, so the search does not wander for nothing.
//
// ONLY=healer,breaker mutates just those kinds (D265): the rest of the table stays as it is.

import { writeFileSync, readFileSync } from 'node:fs';
import { unitDesigns, UNIT_KEYS, UNITS, unitDef, type Prefer, type UnitDesign, type UnitKey } from '../../src/sim/rules';
import { clash, compMatch, COMPS } from './arena';

type Design = Record<UnitKey, UnitDesign>;

const TARGET = [40, 47, 53, 60];
/** A kind whose worth is off the field sits under its rarity's target here: the ram's is in the
 *  buildings it takes down, which the arena (no buildings in reach) never sees. */
const OWN_TARGET: Partial<Record<UnitKey, number>> = { breaker: 42 };
const ONLY = (process.env.ONLY || '').split(',').filter((k): k is UnitKey => (UNIT_KEYS as readonly string[]).includes(k));
const MUTABLE: readonly UnitKey[] = ONLY.length ? ONLY : UNIT_KEYS;
const HEAVY: UnitKey[] = ['shield', 'ogre', 'colossus', 'drake'];
const RANGED: UnitKey[] = ['slinger', 'bowman', 'adept'];
const PREFS: Prefer[] = ['', 'ranged', 'big'];
const CAN_PREFER: UnitKey[] = ['militia', 'slinger', 'shield', 'bowman', 'ogre', 'adept'];

const clone = (d: Design): Design => JSON.parse(JSON.stringify(d)) as Design;
const apply = (d: Design): void => {
  for (const k of UNIT_KEYS) UNITS[k] = unitDef(k, d[k]);
};

export interface Bench {
  pair: Record<UnitKey, Record<UnitKey, number>>;
  mean: Record<UnitKey, number>;
  mix: number[][];
}

function bench(d: Design, seeds: number[]): Bench {
  apply(d);
  const pair = {} as Bench['pair'];
  for (const a of UNIT_KEYS) pair[a] = {} as Record<UnitKey, number>;
  for (let i = 0; i < UNIT_KEYS.length; i++) {
    const a = UNIT_KEYS[i];
    pair[a][a] = 50;
    for (let j = i + 1; j < UNIT_KEYS.length; j++) {
      const b = UNIT_KEYS[j];
      let s = 0;
      for (const sd of seeds) s += clash(a, b, sd) + (1 - clash(b, a, sd));
      const v = (100 * s) / (2 * seeds.length);
      pair[a][b] = v;
      pair[b][a] = 100 - v;
    }
  }
  const mean = {} as Bench['mean'];
  for (const a of UNIT_KEYS) mean[a] = UNIT_KEYS.filter((b) => b !== a).reduce((t, b) => t + pair[a][b], 0) / (UNIT_KEYS.length - 1);
  const n = COMPS.length;
  const mix = COMPS.map(() => new Array<number>(n).fill(50));
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const v = compMatch(COMPS[i].of, COMPS[j].of, seeds);
    mix[i][j] = v;
    mix[j][i] = 100 - v;
  }
  return { pair, mean, mix };
}

const over = (v: number, lim: number): number => Math.max(0, v - lim);

function score(d: Design, b: Bench): number {
  let s = 0;
  for (const k of UNIT_KEYS) {
    const m = b.mean[k];
    s += (m - (OWN_TARGET[k] ?? TARGET[d[k].rarity])) ** 2 + 30 * over(Math.abs(m - 50), 17) ** 2;
    const row = UNIT_KEYS.filter((o) => o !== k).map((o) => b.pair[k][o]).sort((x, y) => y - x);
    s += 0.5 * over(55, row[1]) ** 2 + 0.5 * over(row[row.length - 2], 45) ** 2;
  }
  s += 5 * over(b.mean.ogre - b.mean.colossus, -8) ** 2;
  s += over(55, Math.max(...HEAVY.map((h) => b.pair.adept[h]))) ** 2;
  s += over(60, RANGED.reduce((t, r) => t + b.pair.militia[r], 0) / RANGED.length) ** 2;
  const hv = COMPS.findIndex((c) => c.name === 'heavy');
  for (let i = 0; i < COMPS.length; i++) {
    const off = b.mix[i].filter((_, j) => j !== i);
    const mean = off.reduce((t, v) => t + v, 0) / off.length;
    s += 3 * over(Math.abs(mean - 50), 15) ** 2;
    if (i === hv) s += 2 * over(Math.min(...off), 45) ** 2 + 2 * over(mean, 58) ** 2;
  }
  for (const k of UNIT_KEYS) {
    const a = unitDesigns()[k], c = d[k];
    s += 20 * (((c.hp - a.hp) / a.hp) ** 2 + ((c.dmg / c.rate - a.dmg / a.rate) / (a.dmg / a.rate)) ** 2);
  }
  // a big troop (BIG_HP) must stay big and a small one small, or a preference changes its prey.
  // The ram stays small (D265): as a big troop it drew every bowman and adept off the line, and a
  // mix with one in it won every pairing.
  if (d.shield.hp >= 250 || d.healer.hp >= 250 || d.ogre.hp < 250 || d.drake.hp < 250 || d.breaker.hp >= 250) s += 1e6;
  return s;
}

/** A small deterministic generator (xorshift32): a chain is reproducible from its seed. */
class Rng {
  private s: number;
  constructor(seed: number) {
    this.s = (seed * 2654435761) >>> 0 || 1;
  }
  next(): number {
    let x = this.s;
    x ^= x << 13; x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5; x >>>= 0;
    this.s = x;
    return x / 4294967296;
  }
  int(n: number): number {
    return Math.floor(this.next() * n);
  }
}

const r1 = (v: number): number => Math.round(v * 10) / 10;

function mutate(d: Design, rng: Rng): Design {
  const n = clone(d);
  const steps = 1 + rng.int(2);
  for (let s = 0; s < steps; s++) {
    const k = MUTABLE[rng.int(MUTABLE.length)];
    const u = n[k];
    const sign = rng.next() < 0.5 ? -1 : 1;
    const what = rng.int(8);
    if (what <= 1) u.hp = Math.max(30, Math.round(u.hp * (1 + sign * (0.04 + 0.08 * rng.next()))));
    else if (what === 2) u.dmg = Math.max(3, u.dmg + sign * (1 + rng.int(2)));
    else if (what === 3) u.rate = Math.min(2.2, Math.max(0.5, r1(u.rate + sign * 0.1)));
    else if (what === 4 && u.ranged) u.range = Math.min(3.2, Math.max(1.4, r1(u.range + sign * 0.1)));
    else if (what === 5 && u.splash) u.splash = Math.min(1, Math.max(0.3, r1(u.splash + sign * 0.1)));
    else if (what === 6 && CAN_PREFER.includes(k)) {
      if (rng.next() < 0.5) u.prefer = PREFS[rng.int(PREFS.length)];
      else u.seek = Math.min(6, Math.max(3, (u.seek || 4) + sign * 0.5));
      if (!u.prefer) delete u.seek;
    } else if (what === 7 && u.heal) u.heal = Math.max(4, u.heal + sign * (1 + rng.int(2)));
    else if (what === 7 && u.aggro) u.aggro = Math.min(2.4, Math.max(0.8, r1(u.aggro + sign * 0.2)));
  }
  return n;
}

function show(d: Design, b: Bench, sc: number): string {
  const pad = (s: string, w: number) => s.padStart(w);
  const lines = [`score ${sc.toFixed(1)}`];
  lines.push(pad('', 9) + UNIT_KEYS.map((k) => pad(k.slice(0, 7), 8)).join('') + pad('mean', 8));
  for (const a of UNIT_KEYS) {
    lines.push(pad(a, 9) + UNIT_KEYS.map((o) => pad(o === a ? '-' : `${Math.round(b.pair[a][o])}%`, 8)).join('') + pad(`${Math.round(b.mean[a])}%`, 8));
  }
  lines.push('', pad('', 8) + COMPS.map((c) => pad(c.name, 8)).join('') + pad('mean', 8) + pad('worst', 8));
  COMPS.forEach((c, i) => {
    const off = b.mix[i].filter((_, j) => j !== i);
    lines.push(pad(c.name, 8) + b.mix[i].map((v, j) => pad(i === j ? '-' : `${Math.round(v)}%`, 8)).join('') +
      pad(`${Math.round(off.reduce((t, v) => t + v, 0) / off.length)}%`, 8) + pad(`${Math.round(Math.min(...off))}%`, 8));
  });
  lines.push('', 'design:');
  for (const k of UNIT_KEYS) lines.push(`  ${k}: ${JSON.stringify(d[k])},`);
  return lines.join('\n');
}

/** Fights are near all-or-nothing and swing on the seed, so the search scores six seeds and the
 *  table is then checked on six it never saw. */
const SEARCH = [11, 22, 33, 44, 55, 66], CHECK = [77, 88, 99, 111, 122, 133];
/** A refining pass (WIDE=1) scores on both sets and checks on a third. */
const WIDE = process.env.WIDE === '1', THIRD = [144, 155, 166, 177, 188, 199];

const load = (p?: string): Design => (p ? (JSON.parse(readFileSync(p, 'utf8')) as Design) : clone(unitDesigns() as Design));

if (process.argv[1]?.includes('unitSearch')) {
  const args = process.argv.slice(2);
  if (args[0] === 'show') {
    const d = load(args[1]);
    for (const seeds of WIDE ? [[...SEARCH, ...CHECK], THIRD] : [SEARCH, CHECK]) {
      const b = bench(d, seeds);
      console.log(`seeds ${seeds.join(' ')}\n${show(d, b, score(d, b))}\n`);
    }
  } else {
    const chain = Number(args[0] || 1), iters = Number(args[1] || 200), out = args[2] || `unitSearch-${chain}.json`;
    const rng = new Rng(chain);
    const seeds = WIDE ? [...SEARCH, ...CHECK] : SEARCH;
    let cur = load(args[3]);
    let curB = bench(cur, seeds);
    let curS = score(cur, curB);
    let best = cur, bestS = curS, bestB = curB;
    console.log(`chain ${chain}: start ${curS.toFixed(1)}`);
    for (let it = 1; it <= iters; it++) {
      const cand = mutate(cur, rng);
      const b = bench(cand, seeds);
      const sc = score(cand, b);
      // annealed acceptance: early on a slightly worse table may be kept to leave a local pit
      const temp = (WIDE ? 10 : 40) * (1 - it / iters);
      if (sc < curS || rng.next() < Math.exp((curS - sc) / Math.max(1e-6, temp))) {
        cur = cand;
        curS = sc;
        curB = b;
      }
      if (sc < bestS) {
        best = cand;
        bestS = sc;
        bestB = b;
        writeFileSync(out, JSON.stringify(best, null, 1));
        console.log(`it ${it}: best ${bestS.toFixed(1)}`);
      }
    }
    console.log(show(best, bestB, bestS));
  }
}
