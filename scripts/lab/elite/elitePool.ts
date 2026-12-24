// The matches of the elite measurement: kept one file of JSON lines per stage and pairing under
// data/elite/v<engine>-<print>/ (data/ is not in git; the print is that of the power's weights and of
// what the two sides are made of, eliteMatch.ts), so a run plays only what is missing and can be cut
// off at any moment; and played on a few threads below normal priority.

import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { constants, setPriority } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';
import { ELITE } from '../../../src/app/campaign';
import { ENGINE_VERSION } from '../../../src/sim/rules';
import { print, type Job, type Row } from './eliteMatch';

const CHUNK = 4;

/** A stage, the two powers that meet on it, and which of its matches (by index). */
export interface Batch {
  id: number;
  mine: number;
  loadout: number;
  /** What the rival's income is held at (campaign.ts ELITE): the stage's own when left out. */
  income?: number;
  from: number;
  n: number;
  /** Only those on the stage's own map (eliteMatch.ts ownMap), still `n` of them. */
  own?: boolean;
}
/** The index of a batch's match `k`. */
const nth = (b: Batch, k: number): number => b.from + (b.own ? 2 * k : k);

type Pairing = Pick<Batch, 'id' | 'mine' | 'loadout' | 'income'>;
const incomeOf = (b: Pairing): number | undefined => b.income ?? ELITE[b.id]!.income;
const fileOf = (b: Pairing): string => `s${b.id}-${b.mine}-${b.loadout}${incomeOf(b) ? `i${incomeOf(b)}` : ''}`;

export class ElitePool {
  private readonly dir = fileURLToPath(new URL(`../../../data/elite/v${ENGINE_VERSION}-${print()}/`, import.meta.url));
  private readonly kept = new Map<string, Map<number, Row>>();
  private readonly threads: number;

  constructor(threads = Number(process.env.J) || 6) {
    this.threads = threads;
    mkdirSync(this.dir, { recursive: true });
  }

  private file(name: string): Map<number, Row> {
    let m = this.kept.get(name);
    if (m) return m;
    this.kept.set(name, (m = new Map()));
    const path = `${this.dir}${name}.jsonl`;
    for (const line of existsSync(path) ? readFileSync(path, 'utf8').split('\n') : []) {
      try {
        const row = JSON.parse(line) as Row;
        m.set(row.i, row);
      } catch { /* an empty or a torn line */ }
    }
    return m;
  }

  /** Every match kept, whatever run played it, by stage and pairing. */
  everything(): (Pairing & { rows: Row[] })[] {
    return readdirSync(this.dir).flatMap((f) => {
      const m = /^s(\d+)-(\d+)-(\d+)(?:i(\d+))?\.jsonl$/.exec(f);
      if (!m) return [];
      return [{
        id: Number(m[1]), mine: Number(m[2]), loadout: Number(m[3]), income: m[4] ? Number(m[4]) : undefined,
        rows: [...this.file(f.slice(0, -'.jsonl'.length)).values()],
      }];
    });
  }

  rows(b: Batch): Row[] {
    const m = this.file(fileOf(b));
    return Array.from({ length: b.n }, (_, k) => m.get(nth(b, k))).filter((r) => r !== undefined);
  }

  /** Plays what the batches lack, every batch's first matches before any one's later ones. */
  async play(batches: readonly Batch[]): Promise<void> {
    const jobs: Job[] = [];
    for (let k = 0; k < Math.max(0, ...batches.map((b) => b.n)); k++) {
      for (const b of batches) {
        const i = nth(b, k), file = fileOf(b);
        if (k < b.n && !this.file(file).has(i)) jobs.push({ file, id: b.id, mine: b.mine, loadout: b.loadout, income: incomeOf(b), i });
      }
    }
    setPriority(constants.priority.PRIORITY_BELOW_NORMAL);
    let next = 0;
    const work = (): Promise<void> => new Promise((ok, fail) => {
      const w = new Worker(new URL('./eliteWorker.ts', import.meta.url));
      const hand = (): void => {
        if (next < jobs.length) w.postMessage(jobs.slice(next, (next += CHUNK)));
        else {
          void w.terminate();
          ok();
        }
      };
      w.on('message', (m: 'done' | { file: string; row: Row }) => {
        if (m === 'done') return hand();
        this.file(m.file).set(m.row.i, m.row);
        appendFileSync(`${this.dir}${m.file}.jsonl`, '\n' + JSON.stringify(m.row));
      });
      w.once('error', fail);
      hand();
    });
    await Promise.all(Array.from({ length: Math.min(this.threads, Math.ceil(jobs.length / CHUNK)) }, work));
  }
}
