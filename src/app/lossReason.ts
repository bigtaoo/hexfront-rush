// Why a match was lost, said from that match's own numbers: the one gap between the two sides that
// cost the most, as a line under the results ("the rival had 2 epic barracks, you had 0"). It
// replaces the rotating general tips, which said the same things to every loss and, worse, could
// not be checked against what just happened. Where no gap stands out the general tip stays.
//
// The weights follow what moves a match (COUNTERPLAY §0'.5, the lever table): a free epic or
// legendary barracks lifts a side from 50% to 85-90% wins, a common one to 56%, ten points of
// income to 64%. So a rarer barracks counts three times a mine gap point, a mine (which pays for
// itself in 25 s and then keeps paying) twice, and a bare barracks count or the chests and camps
// once -- each only when the gap is big enough not to be noise. The army size comes last: it is
// what the other gaps turn into, so it is the reason only when nothing upstream explains it.
//
// Towers are never the advice: a free tower is a 37% lever, worse than nothing.

import type { SideStats } from './matchStats';

export interface LossReason {
  key: 'lr_big' | 'lr_mines' | 'lr_barracks' | 'lr_events' | 'lr_army';
  /** The line's numbers: y yours, r the rival's, d the gap. */
  vars: { y: number; r: number; d: number };
}

/** A gap must score at least this to be named. */
export const REASON_MIN = 2;

/** The biggest gap the rival won in this match, or null (fall back to the general tip). Ties go
 *  to the earlier gap in the list below: the rarer barracks, then mines, barracks, map events.
 *  The army size only when none of those is big enough. */
export function lossReason(you: SideStats, rival: SideStats): LossReason | null {
  const gaps: [LossReason['key'], number, number, number][] = [];
  const add = (key: LossReason['key'], y: number, r: number, score: number) => gaps.push([key, y, r, score]);
  const d = (k: keyof SideStats) => rival[k] - you[k];
  // mines and barracks: the most standing at once (D241), less the ones the stage handed out
  const mines = d('mines') - d('minesAtStart'), barracks = d('barracks') - d('barracksAtStart');
  if (d('big') >= 1) add('lr_big', you.big, rival.big, 3 * d('big'));
  if (mines >= 1 && d('mines') >= 1) add('lr_mines', you.mines, rival.mines, 2 * mines);
  if (barracks >= 2 && d('barracks') >= 1) add('lr_barracks', you.barracks, rival.barracks, barracks);
  if (d('events') >= 2) add('lr_events', you.events, rival.events, d('events'));
  let best: (typeof gaps)[number] | null = null;
  for (const g of gaps) if (g[3] >= REASON_MIN && (!best || g[3] > best[3])) best = g;
  // the army is what the gaps above turn into: named only when none of them explains the loss
  if (!best && d('peak') >= 6 && rival.peak >= 1.5 * you.peak) best = ['lr_army', you.peak, rival.peak, 0];
  return best && { key: best[0], vars: { y: best[1], r: best[2], d: best[2] - best[1] } };
}
