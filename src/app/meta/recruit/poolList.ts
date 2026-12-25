// The pools there are, found and not listed: every `pool.ts` in a system's directory. Never more than
// two (META-PLAN.md 5.3): the troops', and from phase 4 the relics'.

import { SYSTEM_IDS } from '../core/systems';
import type { Pool } from '../core/poolType';

type PoolFiles = Readonly<Record<string, { default: Pool }>>;
const FILES: PoolFiles = import.meta.glob<{ default: Pool }>('../*/pool.ts', { eager: true });

/** The pools in the order of their systems. Two with one id, one record in the save or one seed would
 *  draw each other's cards: it throws. */
export function poolsOf(files: PoolFiles): readonly Pool[] {
  const all = Object.values(files).map((f) => f.default).sort((a, b) => SYSTEM_IDS.indexOf(a.system) - SYSTEM_IDS.indexOf(b.system));
  for (const key of ['id', 'save', 'seed'] as const) {
    if (new Set(all.map((p) => p[key])).size < all.length) throw new Error(`two pools with one ${key}`);
  }
  return all;
}

export const POOLS = poolsOf(FILES);
