// Plays the pairs a list of cases still lacks, on several threads, and stops handing out work when
// its time is up (what is started is finished and kept). Below normal priority and at most half the
// machine's threads: other work goes on beside it.

import { availableParallelism, constants, setPriority } from 'node:os';
import { Worker } from 'node:worker_threads';
import type { Case, Job, Row } from './calibCase';
import type { RowStore } from './rowStore';

/** Pairs in one hand-out. */
const CHUNK = 2;

export class MatchPool {
  private readonly store: RowStore;
  private readonly threads: number;

  constructor(store: RowStore, threads = Number(process.env.J) || 10) {
    this.store = store;
    this.threads = Math.max(1, Math.min(threads, Math.floor(availableParallelism() / 2)));
  }

  /** The missing ones of the first `pairs` pairs from `from` on of every case, all cases' first pairs before any
   *  case's later ones: a run cut short has measured everything a little. */
  private missing(cases: readonly Case[], pairs: number, from: number): Job[] {
    const out: Job[] = [];
    for (let i = from; i < from + pairs; i++) for (const c of cases) if (!this.store.has(c, i)) out.push({ id: c.id, i, ...c.sides(i) });
    return out;
  }

  /** Returns how many pairs are still missing when `secs` seconds are over. */
  async play(cases: readonly Case[], pairs: number, secs: number, from = 0): Promise<number> {
    const once = [...new Map(cases.map((c) => [c.id, c])).values()];
    const jobs = this.missing(once, pairs, from);
    if (!jobs.length || secs <= 0) return jobs.length;
    setPriority(constants.priority.PRIORITY_BELOW_NORMAL);
    const until = performance.now() + secs * 1000;
    let next = 0;
    const work = () => new Promise<void>((ok, fail) => {
      const w = new Worker(new URL('./calibWorker.ts', import.meta.url));
      const hand = (): void => {
        if (next >= jobs.length || performance.now() > until) {
          void w.terminate();
          ok();
          return;
        }
        w.postMessage(jobs.slice(next, (next += CHUNK)));
      };
      w.on('message', (m: 'done' | { id: string; rows: Row[] }) => {
        if (m === 'done') hand();
        else this.store.add(m.id, m.rows);
      });
      w.once('error', fail);
      hand();
    });
    await Promise.all(Array.from({ length: Math.min(this.threads, Math.ceil(jobs.length / CHUNK)) }, work));
    return Math.max(0, jobs.length - next);
  }
}
