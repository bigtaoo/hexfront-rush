// The numbers a case's rows come to. The unit is the pair, not the match: the two matches of a pair
// share their map, so counting them as two independent ones would call the interval too narrow or
// too wide. Intervals are 95%.

import type { Row } from './calibCase';

export interface Rate {
  /** Matches. */
  n: number;
  /** Side a's share of the wins (a draw is half), 0 to 1, and the half width of its interval. */
  win: number;
  ci: number;
}

export function rate(pairs: readonly Row[][]): Rate {
  const xs = pairs.map((p) => p.reduce((s, r) => s + r.win, 0) / p.length);
  const n = xs.length, win = xs.reduce((a, b) => a + b, 0) / (n || 1);
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - win) ** 2, 0) / Math.max(1, n - 1));
  // a floor from Wilson's middle: a case won 40 of 40 is not known to the last digit
  const floor = Math.sqrt((((win * n + 2) / (n + 4)) * (1 - (win * n + 2) / (n + 4))) / (2 * (n + 4)));
  return { n: 2 * n, win, ci: 1.96 * (win < 0.03 || win > 0.97 ? Math.max(floor, sd / Math.sqrt(n || 1)) : sd / Math.sqrt(n || 1)) };
}

export const quantile = (xs: readonly number[], p: number): number => {
  const s = xs.slice().sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))]! : 0;
};

export interface Lengths {
  p10: number;
  p50: number;
  p90: number;
  /** Shares of the matches: over in 90 s, past the siege's start (5:00), run out on the clock. */
  quick: number;
  late: number;
  clock: number;
  /** Won by the side that held under 45% of the land at 1:00. */
  turned: number;
}

export function lengths(pairs: readonly Row[][]): Lengths {
  const rows = pairs.flat(), t = rows.map((r) => r.secs);
  const part = (f: (r: Row) => boolean): number => rows.filter(f).length / (rows.length || 1);
  return {
    p10: quantile(t, 0.1), p50: quantile(t, 0.5), p90: quantile(t, 0.9),
    quick: part((r) => r.secs <= 90), late: part((r) => r.secs > 300), clock: part((r) => r.why === 'time'),
    turned: part((r) => (r.win === 1 && r.at60 >= 0 && r.at60 < 45) || (r.win === 0 && r.at60 > 55)),
  };
}

export const mmss = (s: number): string => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
export const pct = (x: number, d = 0): string => (100 * x).toFixed(d) + '%';

/** One line of a report. */
export function line(name: string, pairs: readonly Row[][]): string {
  const r = rate(pairs), l = lengths(pairs);
  return `${name.padEnd(34)} ${pct(r.win, 1).padStart(6)} ±${(100 * r.ci).toFixed(1).padStart(4)}  n=${String(r.n).padStart(5)}  `
    + `length ${mmss(l.p10)} ${mmss(l.p50)} ${mmss(l.p90)}  <=1:30 ${pct(l.quick).padStart(4)}  >5:00 ${pct(l.late).padStart(4)}  clock ${pct(l.clock).padStart(3)}  turned ${pct(l.turned).padStart(3)}`;
}
