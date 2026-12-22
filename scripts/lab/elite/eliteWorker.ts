// One worker thread of the elite measurement (elitePool.ts).
import { parentPort } from 'node:worker_threads';
import { play, type Job } from './eliteMatch';

parentPort!.on('message', (jobs: Job[]) => {
  for (const j of jobs) parentPort!.postMessage({ file: j.file, row: play(j) });
  parentPort!.postMessage('done');
});
