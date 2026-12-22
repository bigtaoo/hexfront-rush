// One worker thread of the calibration (matchPool.ts): plays the pairs it is handed, both colours.
import { parentPort } from 'node:worker_threads';
import { TEAM_BLUE, TEAM_RED } from '../../../src/sim/rules';
import { playBalanceMatch } from '../../balanceMatch';
import { seedOf, type Job, type Row } from './calibCase';

function play(j: Job, blue: 0 | 1): Row {
  const m = playBalanceMatch(seedOf(j.i), blue ? { blue: j.a, red: j.b } : { blue: j.b, red: j.a });
  const me = blue ? TEAM_BLUE : TEAM_RED, foe = blue ? TEAM_RED : TEAM_BLUE;
  const A = m.side[me]!, B = m.side[foe]!;
  const share = (s: number): number => {
    const v = m.share[s - 1];
    return v === undefined ? -1 : Math.round(100 * (blue ? v : 1 - v));
  };
  return {
    i: j.i, blue, win: m.winner === me ? 1 : m.winner === foe ? 0 : 0.5, secs: m.secs, why: m.reason,
    downA: A.castleAt, downB: B.castleAt, lowA: Math.round(100 * A.castleLow), lowB: Math.round(100 * B.castleLow), at60: share(60), at120: share(120),
  };
}

parentPort!.on('message', (jobs: Job[]) => {
  for (const j of jobs) parentPort!.postMessage({ id: j.id, rows: [play(j, 1), play(j, 0)] });
  parentPort!.postMessage('done');
});
