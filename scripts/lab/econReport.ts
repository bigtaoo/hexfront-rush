// What the simulation prints: the curves against META-PLAN.md 7.2, the books, the tables' sources.

import { KING, tierOf } from '../../src/app/meta/core/tierTable';
import { SOURCES } from './econTables';
import { dayStat, flow, type Group } from './econRuns';
import type { DayRow } from './econSim';

const BIG = ['青铜', '白银', '黄金', '铂金', '钻石', '王者'], STEP = ['', 'I', 'II', 'III'];
export const tierName = (rank: number): string => {
  const t = tierOf(Math.round(rank));
  return BIG[Math.floor(t.rank / 3)]! + STEP[t.step]!;
};
/** The tier whose standard rival a power is a match for: what stands in where there is no arena. */
const rankOf = (power: number): number => {
  let r = 0;
  while (r < KING && tierOf(r + 1).base <= power) r++;
  return r;
};
const f1 = (n: number): string => n.toFixed(1);
const row = (cells: readonly (string | number)[]): string => `| ${cells.join(' | ')} |`;
const head = (cells: readonly string[]): string => `${row(cells)}\n|${cells.map(() => '---').join('|')}|`;
const nameOf = (g: Group): string => `${g.activity.name}·${g.spender.name}`;

/** META-PLAN.md 7.2, the free player: units, buildings, the big tiers allowed. */
export const PACE = [
  { day: 1, units: [2, 3], build: [3, 3], big: [0, 0] },
  { day: 7, units: [5, 5], build: [8, 8], big: [1, 1] },
  { day: 30, units: [8, 9], build: [15, 15], big: [2, 3] },
  { day: 90, units: [12, 12], build: [24, 24], big: [4, 4] },
] as const;

const span = (g: Group, day: number, pick: (r: DayRow) => number, show: (n: number) => string): string => {
  const s = dayStat(g, day, pick);
  return `${show(s.mid)}（${show(s.lo)}–${show(s.hi)}）`;
};

export function curves(groups: readonly Group[], days: readonly number[]): string {
  const out = [head(['玩家', '天', '兵种', '建筑', '战力', '当前段位', '本季最高', '统帅', '关'])];
  for (const g of groups) {
    for (const d of days) {
      if (d > g.runs[0]!.rows.length) continue;
      out.push(row([nameOf(g), d, span(g, d, (r) => r.units, f1), span(g, d, (r) => r.build, f1), span(g, d, (r) => r.power, String),
        span(g, d, (r) => r.rank, tierName), tierName(dayStat(g, d, (r) => r.peak).mid), dayStat(g, d, (r) => r.commander).mid, dayStat(g, d, (r) => r.stages).mid]));
    }
  }
  return out.join('\n');
}

/** Against 7.2: the normal free player, and how much further the paying ones are. */
export function pace(groups: readonly Group[]): string {
  const out = [head(['天', '项', '目标', '免费', '月卡', '重氪', '免费的离散（标准差）', '对上了吗'])];
  const of = (k: string): Group => groups.find((g) => g.activity.key === 'normal' && g.spender.key === k)!;
  const free = of('free'), card = of('card'), whale = of('whale');
  for (const p of PACE) {
    if (p.day > free.runs[0]!.rows.length) continue;
    for (const [what, pick, [lo, hi], slack] of [['兵种', (r: DayRow) => r.units, p.units, 0.5], ['建筑', (r: DayRow) => r.build, p.build, 1]] as const) {
      const s = dayStat(free, p.day, pick);
      const ok = s.mid >= lo - slack && s.mid <= hi + slack;
      out.push(row([p.day, what, lo === hi ? lo : `${lo}–${hi}`, f1(s.mid), f1(dayStat(card, p.day, pick).mid), f1(dayStat(whale, p.day, pick).mid), s.sd.toFixed(2), ok ? '是' : s.mid < lo ? '慢' : '快']));
    }
    const tier = (r: DayRow): number => (free.runs[0]!.opt.release < 2 ? rankOf(r.power) : r.peak);
    const s = dayStat(free, p.day, tier), big = Math.floor(s.mid / 3);
    out.push(row([p.day, free.runs[0]!.opt.release < 2 ? '战力够得上的段位（还没有竞技场）' : '段位（本季最高）', p.big[0] === p.big[1] ? BIG[p.big[0]]! : `${BIG[p.big[0]]}–${BIG[p.big[1]]}`, tierName(s.mid),
      tierName(dayStat(card, p.day, tier).mid), tierName(dayStat(whale, p.day, tier).mid), `${s.sd.toFixed(2)} 小段`, big >= p.big[0] && big <= p.big[1] ? '是' : big < p.big[0] ? '慢' : '快']));
  }
  return out.join('\n');
}

const WORD: Record<string, string> = {
  crowns: '王冠', gems: '宝石', plans: '图纸', ticket: '招募券', medal: '远征勋章', card0: '普通卡', card1: '稀有卡', card2: '史诗卡', card3: '传说卡', shard: '圣物碎片', breakcard: '突破卡', forge: '锻造石', egg: '坐骑蛋',
};

/** How many days a paying player needs for what a free one has after D days (per activity). */
export function speed(groups: readonly Group[]): string {
  const out = [head(['玩家', '比免费的第几天', '兵种用了几天（快几倍）', '建筑用了几天（快几倍）'])];
  for (const g of groups) {
    if (g.spender.key === 'free') continue;
    const free = groups.find((x) => x.activity === g.activity && x.spender.key === 'free')!;
    const n = free.runs[0]!.rows.length;
    for (const d of [7, 30, 60, 90].filter((x) => x <= n)) {
      const took = (pick: (r: DayRow) => number): string => {
        const goal = dayStat(free, d, pick).mid;
        let t = 1;
        while (t < d && dayStat(g, t, pick).mid < goal) t++;
        return `${t}（×${(d / t).toFixed(1)}）`;
      };
      out.push(row([nameOf(g), d, took((r) => r.units), took((r) => r.build)]));
    }
  }
  return out.join('\n');
}

/** Where a good comes from and goes to, per day, over some stretches of days. */
export function books(g: Group, goods: readonly string[], spans: readonly (readonly [number, number])[]): string {
  const out = [`**${nameOf(g)}**`, '', head(['货币', '天', '每天进', '来源', '每天出', '去处'])];
  const list = (x: { src: string; n: number }[], total: number): string => x.map((e) => `${e.src} ${Math.round((100 * e.n) / total)}%`).slice(0, 7).join('、');
  for (const k of goods) {
    for (const [from, to] of spans) {
      const i = flow(g, k, 'in', from, to), o = flow(g, k, 'out', from, to);
      const a = i.reduce((s, x) => s + x.n, 0), b = o.reduce((s, x) => s + x.n, 0);
      if (a > 0) out.push(row([WORD[k] ?? k, `${from}–${to}`, a.toFixed(a < 10 ? 1 : 0), list(i, a), b ? b.toFixed(b < 10 ? 1 : 0) : '', b ? list(o, b) : '']));
    }
  }
  return out.join('\n');
}

/** What the players who look for a shortcut get a day, next to the one who plays everything. */
export function shortcuts(normal: Group, others: readonly Group[], spans: readonly (readonly [number, number])[]): string {
  const out = [head(['玩家', '天', '王冠（每天）', '卡（每天）', '图纸（每天）', '每局王冠', '每局卡', '兵种', '建筑'])];
  for (const g of [normal, ...others]) {
    for (const [from, to] of spans) {
      const sum = (k: string, src?: string): number => flow(g, k, 'in', from, to).reduce((s, x) => s + (!src || x.src === src ? x.n : 0), 0);
      const cards = (src?: string): number => [0, 1, 2, 3].reduce((s, r) => s + sum(`card${r}`, src), 0);
      let played = 0;
      for (const r of g.runs) for (const d of r.rows.slice(from - 1, to)) played += d.matches;
      played /= g.runs.length * (to - from + 1);
      out.push(row([nameOf(g), `${from}–${to}`, sum('crowns').toFixed(0), f1(cards()), f1(sum('plans')), f1(sum('crowns', 'match') / played), f1(cards('match') / played),
        f1(dayStat(g, to, (r) => r.units).mid), f1(dayStat(g, to, (r) => r.build).mid)]));
    }
  }
  return out.join('\n');
}

export function sources(): string {
  const out = [head(['系统', '用的是', '还是建议值的字段', '形状对不上的字段'])];
  for (const s of SOURCES) out.push(row([s.id, !s.real.length ? '建议值' : s.proposed.length ? '一半一半' : '游戏自己的表', s.proposed.join('、') || '无', s.odd.join('、') || '无']));
  return out.join('\n');
}

/** Days as CSV, one line per player, seed and day: for whoever wants every day's curve. */
export function csv(groups: readonly Group[]): string {
  const out = ['player,seed,day,units,build,power,rank,peak,commander,stages,crowns,gems,plans,matches,wins'];
  for (const g of groups) {
    for (const r of g.runs) {
      for (const d of r.rows) out.push([`${g.activity.key}-${g.spender.key}`, r.opt.seed, d.day, d.units.toFixed(2), d.build.toFixed(2), d.power, d.rank, d.peak, d.commander, d.stages, d.crowns, d.gems, d.plans, d.matches, d.wins].join(','));
    }
  }
  return out.join('\n');
}

