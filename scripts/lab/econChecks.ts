// The bad cases looked for: goods piling up with nowhere to go, a day after which nothing moves, one
// source that is nearly everything, legendaries that stand still, a break of a week or two.

import { dayStat, flow, group, type Batch, type Group } from './econRuns';
import type { DayRow } from './econSim';
import { tierName } from './econReport';
import { T } from './econTables';

const MONTH = 30;

/** Days' worth of income lying about at the end of the run. */
function heap(g: Group, k: 'crowns' | 'gems' | 'plans'): number {
  const n = g.runs[0]!.rows.length;
  const daily = flow(g, k, 'in', Math.max(1, n - MONTH + 1), n).reduce((s, x) => s + x.n, 0);
  // gems up to the price of ten pulls are being saved, not lying about
  const kept = k === 'gems' ? T.recruit.ten : 0;
  return daily > 0 ? Math.max(0, dayStat(g, n, (r) => r[k]).mid - kept) / daily : 0;
}

/** The longest stretch of played days without a level of anything, the middle seed's. */
function stuck(g: Group): number {
  const longest = g.runs.map((r) => {
    let run = 0, most = 0;
    r.rows.forEach((d, i) => {
      const was = r.rows[i - 1];
      if (!was || d.units > was.units || d.build > was.build) run = 0;
      else if (d.matches > 0) most = Math.max(most, ++run);
    });
    return most;
  });
  return longest.sort((a, b) => a - b)[Math.floor(longest.length / 2)]!;
}

/** Findings, one line each, worst first; the thresholds are said in the line. */
export function badCases(b: Batch, groups: readonly Group[]): string {
  const out: string[] = [];
  const last = b.days;
  for (const g of groups) {
    const name = `${g.activity.name}·${g.spender.name}`;
    const say = (bad: boolean, text: string): void => void out.push(`- ${bad ? '**注意**' : '没事'} ${name}：${text}`);
    const heaps = (['crowns', 'gems', 'plans'] as const).map((k) => [k, heap(g, k)] as const);
    say(heaps.some(([k, n]) => n > (k === 'gems' ? 12 : 7)), `第 ${last} 天手里压着的货够几天的收入（王冠、图纸超过 7 天，宝石在攒十连的 ${T.recruit.ten} 之外超过 12 天算堆着）：${heaps.map(([k, n]) => `${k} ${n.toFixed(1)}`).join('，')}`);
    const st = stuck(g);
    say(st > 4, `最长连着 ${st} 个玩的日子什么都没升（超过 4 天算卡住）`);
    const shares = ['crowns', 'plans', 'card0', 'card3'].map((k) => {
      const f = flow(g, k, 'in', Math.min(8, last), last), sum = f.reduce((s, x) => s + x.n, 0);
      return { k, src: f[0]?.src ?? '', share: f[0] ? f[0].n / sum : 0 };
    });
    say(shares.some((x) => x.share > 0.6), `最大的单一来源（超过 60% 算偏）：${shares.map((x) => `${x.k} ${x.src} ${Math.round(100 * x.share)}%`).join('，')}`);
    const d = (day: number, pick: (r: DayRow) => number): number => dayStat(g, Math.min(day, last), pick).mid;
    const leg = [7, 30, 60, last].map((x) => d(x, (r) => r.byRar[3]!).toFixed(1));
    say(d(last, (r) => r.byRar[3]!) < d(last, (r) => r.units) * 0.6, `传说兵种平均等级，第 7、30、60、${last} 天：${leg.join('、')}（末了低于全体平均的六成算不动）`);
  }
  if (last < 60) return out.join('\n');
  // away for a week and for two, from day 31: how far behind, and how many days until as good again
  for (const len of [7, 14]) {
    const free = groups.find((g) => g.activity.key === 'normal' && g.spender.key === 'free')!;
    const gone = group({ ...b, away: [31, 30 + len] }, free.activity, free.spender);
    const back = 31 + len, day = Math.min(last, back + 13);
    const u = (g: Group, x: number): number => dayStat(g, x, (r) => r.units).mid;
    const w = (g: Group, x: number): number => {
      let m = 0, n = 0;
      for (const r of g.runs) for (const row of r.rows.slice(x - 1, x + 2)) (m += row.matches), (n += row.wins);
      return n / m;
    };
    let same = 0;
    while (same < back && u(free, back - same) > u(gone, back)) same++;
    out.push(`- 停玩 ${len} 天（第 31–${30 + len} 天）回来：兵种 ${u(gone, back).toFixed(1)}（没停的 ${u(free, back).toFixed(1)}，差 ${same} 天的进度），头三天胜率 ${Math.round(100 * w(gone, back))}%（没停的 ${Math.round(100 * w(free, back))}%），`
      + `两周后 ${u(gone, day).toFixed(1)} 对 ${u(free, day).toFixed(1)}，段位 ${tierName(dayStat(gone, day, (r) => r.rank).mid)} 对 ${tierName(dayStat(free, day, (r) => r.rank).mid)}`);
  }
  return out.join('\n');
}
