// Runs every kind of player over many seeds and sums a day up: the middle and the spread.

import { ACTIVITIES, SPENDERS, type Activity, type SimOptions, type Spender } from './econProfiles';
import { EconSim, type DayRow, type Run } from './econSim';

export interface Group { activity: Activity; spender: Spender; runs: Run[] }
export type Pick = (r: DayRow) => number;

export interface Batch { seeds: number; days: number; release: number; skill: number; away: readonly [number, number] }
export const BATCH: Batch = { seeds: 40, days: 90, release: 5, skill: 1, away: [0, 0] };

export const one = (o: SimOptions): Run => new EconSim(o).run();

export function group(b: Batch, activity: Activity, spender: Spender): Group {
  const runs: Run[] = [];
  for (let seed = 1; seed <= b.seeds; seed++) runs.push(one({ seed, days: b.days, release: b.release, activity, spender, skill: b.skill, away: b.away }));
  return { activity, spender, runs };
}

export const everybody = (b: Batch): Group[] => ACTIVITIES.flatMap((a) => SPENDERS.map((s) => group(b, a, s)));

/** The value at a share of the sorted list (0.5: the middle one). */
export function at(list: readonly number[], share: number): number {
  const s = [...list].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.round(share * (s.length - 1))))]!;
}
export const avg = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);

/** One number of a day over the group's seeds: middle, tenth and ninetieth percentile, spread. */
export function dayStat(gr: Group, day: number, pick: Pick): { mid: number; lo: number; hi: number; sd: number } {
  const v = gr.runs.map((r) => pick(r.rows[day - 1]!));
  const m = avg(v);
  return { mid: at(v, 0.5), lo: at(v, 0.1), hi: at(v, 0.9), sd: Math.sqrt(avg(v.map((x) => (x - m) ** 2))) };
}

/** The books of a group: a good's sources (or uses) over some days, per seed and day. */
export function flow(gr: Group, k: string, way: 'in' | 'out', from: number, to: number): { src: string; n: number }[] {
  const sum = new Map<string, number>();
  for (const r of gr.runs) for (const [src, n] of r.books.by(k, way, from, to)) sum.set(src, (sum.get(src) ?? 0) + n);
  const per = gr.runs.length * (to - from + 1);
  return [...sum].map(([src, n]) => ({ src, n: n / per })).sort((a, b) => b.n - a.n);
}
