// One match of the elite campaign's measurement: a player of the stage's recommended power (blue)
// against the stage's rival. Everything follows from the job, so a job is the same match always.
//
// The player is `calib`'s "player" build (troops and buildings together, as growth goes) with troops
// that stray from their average, no two alike, the chapter's gear, mounts and skins on top (eliteKit.ts),
// and the AI's five styles in turn: on a stage's own map there is nothing else to tell one match
// from the next. Even jobs are played on the stage's own map, which is the one the game plays, odd
// ones on others. What the table is set by is the own map (D613); the others tell a hard map from a
// strong rival.

import { createHash } from 'node:crypto';
import { STAGES_PER_CHAPTER, eventsGoal, eliteStage } from '../../../src/app/campaign';
import { Power } from '../../../src/app/meta/core/power';
import { joinSide } from '../../../src/app/meta/core/sides';
import { wearKit } from '../../../src/app/meta/elite/eliteKit';
import { eliteSide } from '../../../src/app/meta/elite/eliteRival';
import { Prng } from '../../../src/sim/prng';
import { TEAM_BLUE, TEAM_NONE, TEAM_RED } from '../../../src/sim/rules';
import { playBalanceMatch } from '../../balanceMatch';
import { BUILDS, sideOf } from '../calib/builds';
import type { Side } from '../loadoutArg';

export interface Job {
  /** The file its row is kept in. */
  file: string;
  id: number;
  /** The player's power, and the rival's loadout and income (campaign.ts ELITE). */
  mine: number;
  loadout: number;
  income?: number;
  i: number;
}

export interface Row {
  i: number;
  win: 0 | 1;
  secs: number;
  /** result.reason: 'razed', 'time' ... */
  why: string;
  /** Percent, the least hp the player's castle was at. */
  low: number;
  /** The events' star was earned. */
  events: 0 | 1;
}

/** How far a troop's hp and damage stray from the player's average, of what they have over 100. */
const STRAY = 0.4;

export function player(power: number, i: number, id: number): Side {
  const style = styleOf(i), rng = new Prng(77_000 + i);
  const stray = Array.from({ length: 20 }, () => 1 + (STRAY * (rng.int(201) - 100)) / 100);
  const lean = (list: number[], from: number): number[] => list.map((v, k) => Math.min(400, Math.round(100 + (v - 100) * stray[from + k]!)));
  return sideOf((s) => Power.of(s), (t) => {
    const s = BUILDS.player!(t);
    const grown = { ...s, unitHp: lean(s.unitHp!, 0), unitAtk: lean(s.unitAtk!, 10) };
    return wearKit(grown, Math.floor(id / STAGES_PER_CHAPTER), style, 88_000 + 100 * i) as Side;
  }, power);
}
const styleOf = (i: number): number => (i >> 1) % 5;

/** What the sides are made by, in a few letters: matches kept under another print were between others. */
export const print = (): string => createHash('sha1')
  .update(JSON.stringify([0, 9, 18, 27, 36, 41].map((id) => [eliteSide(id, 1500), player(1600, id, id)]))).digest('hex').slice(0, 8);

export const ownMap = (i: number): boolean => i % 2 === 0;

export function play(j: Job): Row {
  const st = eliteStage(j.id);
  const blue = { ...joinSide(st.you, { ...player(j.mine, j.i, j.id), style: styleOf(j.i) }), skill: 3 };
  const seed = ownMap(j.i) ? st.seed : (st.seed * 7 + j.i * 7919) >>> 0;
  const m = playBalanceMatch(seed, { blue, red: eliteSide(j.id, j.loadout, j.income), siege: st.siege, limit: st.limit });
  const taken = (t: number): number => Object.values(m.side[t]!.events).reduce((a, b) => a + b, 0);
  const mine = taken(TEAM_BLUE);
  return {
    i: j.i,
    // as the game credits it: an even split at the time limit is a win (outcome.ts)
    win: m.winner === TEAM_BLUE || (m.winner === TEAM_NONE && m.reason === 'time') ? 1 : 0,
    secs: m.secs, why: m.reason, low: Math.round(100 * m.side[TEAM_BLUE]!.castleLow),
    events: eventsGoal(mine, mine + taken(TEAM_RED) + m.eventsLeft) ? 1 : 0,
  };
}
