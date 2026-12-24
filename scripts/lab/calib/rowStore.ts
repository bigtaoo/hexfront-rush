// The matches already played, one file of JSON lines per case under data/calib/v<engine>/ (data/ is
// not in git). A run reads what is there and plays only what is missing, so a long batch can be cut
// off at any moment and taken up again; a new engine version starts from nothing.

import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { VERSION, type Case, type Row } from './calibCase';

export class RowStore {
  private readonly dir = fileURLToPath(new URL(`../../../data/calib/v${VERSION}/`, import.meta.url));
  private readonly kept = new Map<string, Map<number, Row[]>>();

  constructor() {
    mkdirSync(this.dir, { recursive: true });
  }

  /** The case's finished pairs, by index. A line cut short by a kill is a pair not played. */
  private pairs(id: string): Map<number, Row[]> {
    let m = this.kept.get(id);
    if (m) return m;
    m = new Map();
    const file = this.dir + id + '.jsonl';
    for (const line of existsSync(file) ? readFileSync(file, 'utf8').split('\n') : []) {
      try {
        const rows = JSON.parse(line) as Row[];
        m.set(rows[0]!.i, rows);
      } catch { /* an empty or a torn line */ }
    }
    this.kept.set(id, m);
    return m;
  }

  has(c: Case, i: number): boolean {
    return this.pairs(c.id).has(i);
  }

  add(id: string, rows: Row[]): void {
    this.pairs(id).set(rows[0]!.i, rows);
    appendFileSync(this.dir + id + '.jsonl', '\n' + JSON.stringify(rows));
  }

  /** The case's first `n` pairs from pair `from` on, as far as they are played, in order. */
  first(c: Case, n = Infinity, from = 0): Row[][] {
    return [...this.pairs(c.id)].filter(([i]) => i >= from && i < from + n).sort((x, y) => x[0] - y[0]).map(([, r]) => r);
  }
}
