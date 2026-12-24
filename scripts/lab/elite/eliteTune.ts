// `npm run campaigntune -- elite`: how strong a loadout each elite stage's rival must bring for the
// recommended power (economy/elite.ts, from 1250 to 2050 in even steps) to win half the time.
//   npm run campaigntune -- elite tune [n]    two loadouts a stage, n / 2 matches each (80), then n
//                                             more at the even point these give, then the table
//   npm run campaigntune -- elite check [n]   the game's own table (campaign.ts ELITE) on n matches a
//                                             stage (200) the tuning never saw: win rate with its
//                                             95% interval, own map and others, length, par
//   npm run campaigntune -- elite refit       plays nothing: the table once more, from every match
//                                             kept, the check's too; what it moves by 3% or more is
//                                             worth moving, and is then checked afresh:
//   npm run campaigntune -- elite check 200 2-2,3-1   only these stages, on matches of their own
//                                             that neither the tuning nor the full check saw (from
//                                             20000 on; a last argument starts them elsewhere, for
//                                             a second go)
// A rival's loadout is one fixed set of troops on one fixed map: a few percent more power is another
// set, and on the stage's own map that can move the win rate far more than the curve says. So the
// fit only proposes; what counts is the check of the very loadout the table holds.
//   npm run campaigntune -- elite scan 80 2-2:0.9/0.95,3-1:1.06/1.12
//                                             these stages with other loadouts, of the table's own,
//                                             n matches each: what to pick from, before the check
//                                             (1.1@94: with the rival's income held at 94)
//   npm run campaigntune -- elite own 400 1-7,2-2      the check on the stage's own map only, the one the
//                                             game plays, n matches a stage (from 40000 on; a last
//                                             argument starts them elsewhere)
//   OWN=1 ... scan                            the scan on the own map only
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
/** And those of the check of a few stages, after a refit that has used the check's. */
const AFRESH = 20_000;

/** Those of the check on the own maps, */
const OWN = 40_000;
/** and those of a scan. */
const SCAN = 3000;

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

function refit(pool: ElitePool): void {
  const kept = pool.everything().filter((b) => b.mine === elitePower(b.id) && b.income === ELITE[b.id]!.income);
  const f = fit(kept.map((b) => ({ id: b.id, x: Math.log(b.loadout / b.mine), rows: b.rows })), STAGE_COUNT);
  console.log(`steepness ${f.steep.toFixed(2)}, ${kept.reduce((s, b) => s + b.rows.length, 0)} matches`);
  for (const id of ids) {
    const now = ELITE[id]!.loadout, to = elitePower(id) * Math.exp(f.even[id]!), off = 100 * (to / now - 1);
    console.log(`${stageLabel(id)}  set ${now}  fits ${ten(to)}  ${off.toFixed(1)}%${Math.abs(off) >= 3 ? '  <<' : ''}`);
  }
}

/** One line of a check: the win rate of `rows` with its interval, own map and others, and the rest. */
function line(name: string, rows: readonly Row[], rest = ''): void {
  const s = share(wins(rows), rows.length), own = rows.filter((r) => ownMap(r.i)), others = rows.filter((r) => !ownMap(r.i));
  const part = (xs: readonly Row[]): string => String(Math.round((100 * wins(xs)) / (xs.length || 1))).padStart(3);
  const t = rows.map((r) => r.secs), clock = rows.filter((r) => r.why === 'time').length / (rows.length || 1);
  const star = rows.filter((r) => r.win && r.events).length / (wins(rows) || 1);
  console.log(`${name.padEnd(5)} win ${s.pct.toFixed(1).padStart(5)}% [${s.lo.toFixed(0)}-${s.hi.toFixed(0)}] n=${rows.length}  own ${part(own)} others ${part(others)}  length ${fmt(median(t))} clock ${Math.round(100 * clock)}%  events ${Math.round(100 * star)}%  par ${parOf(rows)}${rest}`);
}

async function check(pool: ElitePool, n: number, only: readonly string[], from: number, own = false): Promise<void> {
  const some = only.length ? ids.filter((id) => only.includes(stageLabel(id))) : ids;
  const batches = some.map((id): Batch => ({ id, mine: elitePower(id), loadout: ELITE[id]!.loadout, from, n, own }));
  await pool.play(batches);
  for (const b of batches) line(stageLabel(b.id), pool.rows(b), ` (set ${ELITE[b.id]!.par})  ${b.mine} v ${b.loadout}`);
  for (let c = 0; c < 6 && !only.length; c++) line(`ch ${c + 1}`, batches.slice(7 * c, 7 * c + 7).flatMap((b) => pool.rows(b)));
  line('all', batches.flatMap((b) => pool.rows(b)));
}

async function scan(pool: ElitePool, n: number, wants: readonly string[]): Promise<void> {
  const batches = wants.flatMap((w): Batch[] => {
    const [label, times = ''] = w.split(':'), id = ids.find((k) => stageLabel(k) === label);
    if (id === undefined) throw new Error(`no stage ${label}`);
    return times.split('/').map((k) => {
      const [time, income] = k.split('@');
      const held = income ? { income: Number(income) } : {};
      return { id, mine: elitePower(id), loadout: ten(Number(time) * ELITE[id]!.loadout), ...held, from: SCAN, n, own: !!process.env.OWN };
    });
  });
  await pool.play(batches);
  for (const b of batches) line(stageLabel(b.id), pool.rows(b), `  ${b.mine} v ${b.loadout}${b.income ? ` income ${b.income}` : ''}`);
}

const [, what = 'check', nArg, only, from] = process.argv.slice(2);
if (what === 'tune') await tune(new ElitePool(), Number(nArg) || 80);
else if (what === 'check') await check(new ElitePool(), Number(nArg) || 200, only?.split(',') ?? [], only ? Number(from) || AFRESH : FRESH);
else if (what === 'own') await check(new ElitePool(), Number(nArg) || 400, only?.split(',') ?? [], Number(from) || OWN, true);
else if (what === 'scan') await scan(new ElitePool(), Number(nArg) || 80, only?.split(',') ?? []);
else if (what === 'refit') refit(new ElitePool());
else throw new Error(`campaigntune elite: tune, check, own, scan or refit, not ${what}`);
