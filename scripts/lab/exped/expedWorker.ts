// One worker thread of the expedition's measurement (expedRuns.ts).
import { parentPort } from 'node:worker_threads';
import { play, type Job } from './expedMatch';

parentPort!.on('message', (j: Job) => parentPort!.postMessage({ file: j.file, row: play(j) }));
