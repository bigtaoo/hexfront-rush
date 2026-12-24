// One run of the expedition, played out: five fights of the L3 AI against the L3 AI, the castle going
// into each as the last one left it and a buff turned blind after each win. A fight lost is played
// again on other seeds until it is won, so that the later ones are measured too; what counts is every
// fight's first try. Everything follows from the job, so a job is the same run always.

import { TEAM_BLUE } from '../../../src/sim/rules';
import { RIVAL_STYLES, RivalLoadout } from '../../../src/app/meta/core/rivalLoadout';
import { Prng } from '../../../src/sim/prng';
import { playBalanceMatch } from '../../balanceMatch';
import type { Side } from '../loadoutArg';
import { ExpedRun } from '../econExped';

export interface Job {
  file: string;
  i: number;
  mine: Side;
  /** The power of each of the five rivals. */
  foes: readonly number[];
}

export interface Row {
  i: number;
  /** Each fight's first try: 1 won. */
  win: (0 | 1)[];
  /** The castle's percent each fight began with. */
  castle: number[];
}

/** Tries at one fight before the run goes on without having won it. */
const TRIES = 12;

export function play(j: Job): Row {
  const run = new ExpedRun(), rng = new Prng(51_000 + j.i), win: (0 | 1)[] = [], castle: number[] = [];
  j.foes.forEach((power, n) => {
    const style = (j.i + n) % RIVAL_STYLES;
    const red = { ...RivalLoadout.forPower(Math.round(power), style, 1000 * j.i + n), skill: 3, luck: -1 } as Side;
    // the player's own way of playing changes with every five runs, so each meets each
    const blue = { ...run.side(j.mine), skill: 3, luck: -1, style: Math.floor(j.i / RIVAL_STYLES) % RIVAL_STYLES } as Side;
    castle.push(run.castle);
    let left = 0;
    for (let t = 0; t < TRIES; t++) {
      const m = playBalanceMatch((90_001 + j.i * 7919 + n * 104_729 + t * 1_299_709) >>> 0, { blue, red });
      const won = m.winner === TEAM_BLUE;
      if (!t) win.push(won ? 1 : 0);
      left = Math.round(100 * m.side[TEAM_BLUE]!.castleLow);
      if (won) break;
    }
    run.won(left, n === j.foes.length - 1, (w) => {
      let at = rng.int(w.reduce((a, b) => a + b, 0));
      return w.findIndex((x) => (at -= x) < 0);
    });
  });
  return { i: j.i, win, castle };
}
