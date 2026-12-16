// One worker thread of `npm run balance` (J=… workers): plays the seeds it is handed and posts the
// stats back. A worker inherits the parent's --import, so it resolves src/ the same way.
import { parentPort, workerData } from 'node:worker_threads';
import { playBalanceMatch, type MatchStats } from './balanceMatch';

const seeds = workerData as number[];
const out: MatchStats[] = seeds.map((s) => playBalanceMatch(s));
parentPort!.postMessage(out);
