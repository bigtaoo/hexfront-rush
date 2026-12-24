// How often each of the expedition's five fights is won, by kind of player (docs/meta/fix/exped.md):
//   J=6 node --import ./scripts/tsResolve.mjs scripts/lab/exped/expedRuns.ts <runs> [kinds] [own, ...] [from]
// `kinds`: names of KINDS, comma-separated, or all. `own`: the percent of the player's own power the
// rivals go by, one or more to try; `game` is what the game does (exped/foeBase.ts). Run `i` is the
// same run whatever is being tried. Kept under data/exped/ (not in git), so only what is missing is played.

import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { constants, setPriority } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';
import { EXPED_ECONOMY as E } from '../../../src/app/meta/core/economy/exped';
import { Power } from '../../../src/app/meta/core/power';
import { TIERS } from '../../../src/app/meta/core/tierTable';
import { foeBase } from '../../../src/app/meta/exped/foeBase';
import { ENGINE_VERSION } from '../../../src/sim/rules';
import { GROWN, sideOf } from '../calib/builds';
import type { Side } from '../loadoutArg';
import type { Job, Row } from './expedMatch';

/** What a player with everything brings: src/test/fullSave.ts through the game's own Loadout, 2026-12-24. */
const FULL: Side = {
  unitHp: [210, 208, 212, 203, 201, 205, 201, 204, 213, 201], unitAtk: [198, 200, 198, 193, 193, 203, 211, 199, 203, 193],
  trait: [3, 3, 3, 3, 3, 3, 3, 3, 3, 3], tower: 204, guard: 228, raze: 134, castle: 216, income: 121, gold: 130, towers: 2, barracks: 1, lead: 10, relic: 1, relicLv: 10,
};
const grown = (power: number): Side => sideOf((s) => Power.of(s), GROWN.whole!, power);
/** The player and the base of their small tier. */
const KINDS: Record<string, { side: Side; base: number }> = {
  low: { side: sideOf((s) => Power.of(s), GROWN.player!, 1800), base: TIERS[0]!.base },
  even: { side: sideOf((s) => Power.of(s), GROWN.player!, 1530), base: TIERS[7]!.base },
  day90: { side: grown(3230), base: TIERS[14]!.base },
  p4500: { side: grown(4500), base: TIERS[15]!.base },
  p5800: { side: grown(5800), base: TIERS[15]!.base },
  full: { side: FULL, base: TIERS[15]!.base },
};

const [runs = 100, kinds = 'all', owns = 'game', from = 0] = process.argv.slice(2) as unknown as [number, string, string, number];
const n = Number(runs), first = Number(from);
const dir = fileURLToPath(new URL(`../../../data/exped/v${ENGINE_VERSION}/`, import.meta.url));
mkdirSync(dir, { recursive: true });

const cases = (kinds === 'all' ? Object.keys(KINDS) : kinds.split(',')).flatMap((k) => owns.split(',').map((o) => {
  const { side, base } = KINDS[k]!, own = Power.of(side);
  const at = o === 'game' ? foeBase(base, own) : Math.max(base, (own * Number(o)) / 100);
  const foes = E.rivals.map((r) => Math.round((at * r) / 100));
  return { k, o, own, foes, side, file: `${dir}${k}-${own}-${foes.join('-')}.jsonl`, rows: new Map<number, Row>() };
}));
for (const c of cases) {
  for (const line of existsSync(c.file) ? readFileSync(c.file, 'utf8').split('\n') : []) {
    try {
      const r = JSON.parse(line) as Row;
      c.rows.set(r.i, r);
    } catch { /* an empty or a torn line */ }
  }
}
const jobs: Job[] = [];
for (let i = first; i < first + n; i++) for (const c of cases) if (!c.rows.has(i)) jobs.push({ file: c.file, i, mine: c.side, foes: c.foes });

setPriority(constants.priority.PRIORITY_BELOW_NORMAL);
let next = 0;
await Promise.all(Array.from({ length: Math.min(Number(process.env.J) || 6, jobs.length) }, () => new Promise<void>((ok, fail) => {
  const w = new Worker(new URL('./expedWorker.ts', import.meta.url));
  const hand = (): void => {
    if (next < jobs.length) return w.postMessage(jobs[next++]);
    void w.terminate();
    ok();
  };
  w.on('message', (m: { file: string; row: Row }) => {
    for (const c of cases) if (c.file === m.file) c.rows.set(m.row.i, m.row);
    appendFileSync(m.file, '\n' + JSON.stringify(m.row));
    hand();
  });
  w.once('error', fail);
  hand();
})));

for (const c of cases) {
  const rows = [...c.rows.values()].filter((r) => r.i >= first && r.i < first + n), m = rows.length;
  const cells = E.rivals.map((_, f) => {
    const p = rows.reduce((a, r) => a + r.win[f]!, 0) / m;
    return `${(100 * p).toFixed(0).padStart(3)} ±${(196 * Math.sqrt((p * (1 - p)) / m)).toFixed(0)}`;
  });
  const row = rows.reduce((a, r) => a + (r.win.indexOf(0) < 0 ? r.win.length : r.win.indexOf(0)), 0) / m;
  console.log(`${c.k.padEnd(6)} ${String(c.own).padStart(5)} own ${c.o.padEnd(5)} foes ${c.foes.join('/')}  ${cells.join('  ')}  streak ${row.toFixed(1)}  all five ${((100 * rows.filter((r) => !r.win.includes(0)).length) / m).toFixed(1)}%  (${m})`);
}
