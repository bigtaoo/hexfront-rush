// `npm run campaigntune -- elite`: how strong a loadout each elite stage's rival must bring for the
// recommended power (economy/elite.ts, from 1250 to 2050 in even steps) to win half the time.
//   npm run campaigntune -- elite tune [n]    two loadouts a stage, n / 2 matches each (80), then n
//                                             more at the even point these give, then the table
//   npm run campaigntune -- elite check [n]   the game's own table (campaign.ts ELITE) on n matches a
//                                             stage (200) the tuning never saw: win rate with its
//                                             95% interval, own map and others, length, par
//   J=6                                       threads
// It takes up where it was cut off (elitePool.ts).

import { ELITE, STAGE_COUNT, stageLabel } from '../../../src/app/campaign';
import { elitePower } from '../../../src/app/meta/elite/eliteRival';
import { fit, median, share, type Played } from './eliteFit';
import { ownMap, type Row } from './eliteMatch';
import { ElitePool, type Batch } from './elitePool';

/** The first two loadouts, of the recommended power. */
const SCOUT = [0.85, 1.08];
/** Where the check's matches start: the tuning's are below. */
const FRESH = 10_000;

const ids = Array.from({ length: STAGE_COUNT }, (_, id) => id);
const ten = (v: number): number => Math.round(v / 10) * 10;
const fmt = (s: number): string => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
/** A par a player of the recommended power beats about half the time they win (campaign.ts). */
const parOf = (rows: readonly Row[]): number => Math.ceil((median(rows.filter((r) => r.win).map((r) => r.secs)) * 1.1) / 15) * 15;
const wins = (rows: readonly Row[]): number => rows.reduce((s, r) => s + r.win, 0);

async function tune(pool: ElitePool, n: number): Promise<void> {
  const played = (batches: readonly Batch[]): Played[] => batches.map((b) => ({ id: b.id, x: Math.log(b.loadout / b.mine), rows: pool.rows(b) }));
  const at = (id: number, loadout: number, from: number, count: number): Batch => ({ id, mine: elitePower(id), loadout: ten(loadout), from, n: count });
  const scouts = ids.flatMap((id) => SCOUT.map((k, s) => at(id, k * elitePower(id), 1000 * s, n / 2)));
  await pool.play(scouts);
  const first = fit(played(scouts), STAGE_COUNT);
  console.log(`scouted: steepness ${first.steep.toFixed(2)}`);
  const near = ids.map((id) => at(id, elitePower(id) * Math.exp(first.even[id]!), 2000, n));
  await pool.play(near);
  const all = [...scouts, ...near], f = fit(played(all), STAGE_COUNT);
  console.log(`steepness ${f.steep.toFixed(2)}`);
  for (const id of ids) {
    const rows = all.filter((b) => b.id === id).flatMap((b) => pool.rows(b)), P = elitePower(id);
    const k = (v: number): string => String(ten(P * Math.exp(v))).padStart(5);
    console.log(`${stageLabel(id)}  recommended ${P}  loadout ${k(f.even[id]!)}  (own map ${k(f.own[id]!)}, others ${k(f.others[id]!)})  par ${parOf(rows)}`);
  }
}

async function check(pool: ElitePool, n: number): Promise<void> {
  const batches = ids.map((id): Batch => ({ id, mine: elitePower(id), loadout: ELITE[id]!.loadout, from: FRESH, n }));
  await pool.play(batches);
  const everything = batches.flatMap((b) => pool.rows(b));
  const line = (name: string, rows: readonly Row[], rest = ''): void => {
    const s = share(wins(rows), rows.length), own = rows.filter((r) => ownMap(r.i)), others = rows.filter((r) => !ownMap(r.i));
    const part = (xs: readonly Row[]): string => String(Math.round((100 * wins(xs)) / (xs.length || 1))).padStart(3);
    const t = rows.map((r) => r.secs), clock = rows.filter((r) => r.why === 'time').length / (rows.length || 1);
    const star = rows.filter((r) => r.win && r.events).length / (wins(rows) || 1);
    console.log(`${name.padEnd(5)} win ${s.pct.toFixed(1).padStart(5)}% [${s.lo.toFixed(0)}-${s.hi.toFixed(0)}] n=${rows.length}  own ${part(own)} others ${part(others)}  length ${fmt(median(t))} clock ${Math.round(100 * clock)}%  events ${Math.round(100 * star)}%  par ${parOf(rows)}${rest}`);
  };
  for (const b of batches) line(stageLabel(b.id), pool.rows(b), ` (set ${ELITE[b.id]!.par})  ${b.mine} v ${b.loadout}`);
  for (let c = 0; c < 6; c++) line(`ch ${c + 1}`, batches.slice(7 * c, 7 * c + 7).flatMap((b) => pool.rows(b)));
  line('all', everything);
}

const [, what = 'check', nArg] = process.argv.slice(2);
if (what === 'tune') await tune(new ElitePool(), Number(nArg) || 80);
else if (what === 'check') await check(new ElitePool(), Number(nArg) || 200);
else throw new Error(`campaigntune elite: tune or check, not ${what}`);
