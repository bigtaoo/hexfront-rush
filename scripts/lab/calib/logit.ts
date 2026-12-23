// Logistic regression by Newton's method, with the coefficients' standard errors counted by pair
// (the two matches of a pair share a map): log odds of side a's win = sum of b_k x_k. No constant:
// a pair is played in both colours, so neither side has anything the x do not say.

export interface Fit {
  b: number[];
  se: number[];
  /** Log likelihood, and that of a coin. */
  ll: number;
  ll0: number;
}

/** The inverse of a small symmetric matrix (Gauss-Jordan). */
function inverse(m: readonly number[][]): number[][] {
  const n = m.length, a = m.map((r, i) => [...r, ...r.map((_, j) => (i === j ? 1 : 0))]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(a[r]![c]!) > Math.abs(a[p]![c]!)) p = r;
    [a[c], a[p]] = [a[p]!, a[c]!];
    const d = a[c]![c]!;
    if (Math.abs(d) < 1e-12) throw new Error(`logit: column ${c} says nothing the others do not`);
    for (let j = 0; j < 2 * n; j++) a[c]![j]! /= d;
    for (let r = 0; r < n; r++) {
      const f = a[r]![c]!;
      if (r !== c && f) for (let j = 0; j < 2 * n; j++) a[r]![j]! -= f * a[c]![j]!;
    }
  }
  return a.map((r) => r.slice(n));
}

/** `x[i]` and the wins (0 to 2, a draw is half) of pair i's two matches. */
export function logit(x: readonly number[][], wins: readonly number[]): Fit {
  const k = x[0]!.length;
  let b = new Array<number>(k).fill(0), inv: number[][] = [];
  const p = (r: readonly number[]): number => 1 / (1 + Math.exp(-r.reduce((s, v, j) => s + v * b[j]!, 0)));
  for (let it = 0; it < 12; it++) {
    const g = new Array<number>(k).fill(0), h = b.map(() => new Array<number>(k).fill(0));
    x.forEach((r, i) => {
      const q = p(r), w = 2 * q * (1 - q), d = wins[i]! - 2 * q;
      for (let j = 0; j < k; j++) {
        if (!r[j]) continue;
        g[j]! += d * r[j]!;
        for (let l = 0; l < k; l++) h[j]![l]! += w * r[j]! * r[l]!;
      }
    });
    inv = inverse(h);
    const step = inv.map((r) => r.reduce((s, v, j) => s + v * g[j]!, 0));
    b = b.map((v, j) => v + step[j]!);
    if (step.every((s) => Math.abs(s) < 1e-9)) break;
  }
  // the sandwich: how far the pairs' scores really scatter, not how far independent matches would
  const meat = b.map(() => new Array<number>(k).fill(0));
  let ll = 0;
  x.forEach((r, i) => {
    const q = p(r), d = wins[i]! - 2 * q;
    ll += wins[i]! * Math.log(q) + (2 - wins[i]!) * Math.log(1 - q);
    for (let j = 0; j < k; j++) for (let l = 0; l < k; l++) meat[j]![l]! += d * d * r[j]! * r[l]!;
  });
  const half = inv.map((r) => meat[0]!.map((_, l) => r.reduce((s, v, j) => s + v * meat[j]![l]!, 0)));
  const se = b.map((_, j) => Math.sqrt(half[j]!.reduce((s, v, l) => s + v * inv[l]![j]!, 0)));
  return { b, se, ll, ll0: -2 * x.length * Math.log(2) };
}
