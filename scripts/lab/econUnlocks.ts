// When a player gets to a system, in the simulation's own words: metaGate.ts keeps these conditions
// to itself and cannot be loaded by a plain Node script, so they are said again here, and
// src/app/meta/core/econGuard.test.ts compares the two, system by system.

import { STAGES_PER_CHAPTER } from '../../src/app/campaign';
import { SYSTEM_LEVEL, type SystemId } from '../../src/app/meta/core/systems';

/** What a condition may ask for: 'start' (at once), the tutorial done, a stage won on Normal (its
 *  number from 0), a commander level. */
export type Need = { at: 'start' } | { at: 'tutorial' } | { at: 'stage'; n: number } | { at: 'commander'; n: number };

const start: Need = { at: 'start' }, tutorial: Need = { at: 'tutorial' };
const stage = (n: number): Need => ({ at: 'stage', n }), lv = (n: number): Need => ({ at: 'commander', n });

export const NEEDS: Readonly<Record<SystemId, Need>> = {
  rewards: start, commander: start, home: start,
  units: tutorial, recruit: tutorial,
  city: stage(2), idle: stage(2), shop: stage(2),
  arena: stage(STAGES_PER_CHAPTER - 1), tasks: lv(5), exped: lv(8), pass: lv(5),
  relics: lv(10), talent: lv(10), skins: lv(10), ascend: lv(12), elite: stage(2 * STAGES_PER_CHAPTER - 1),
  gear: lv(15), mounts: lv(18),
};

/** `won`: how many stages of the normal campaign are won (they are won in order). */
export function reached(id: SystemId, release: number, won: number, commander: number): boolean {
  if (release < SYSTEM_LEVEL[id]) return false;
  const n = NEEDS[id];
  return n.at === 'start' || (n.at === 'tutorial' ? won > 0 : n.at === 'stage' ? won > n.n : commander >= n.n);
}
