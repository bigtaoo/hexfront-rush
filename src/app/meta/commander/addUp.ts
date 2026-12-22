import type { Reward } from '../core/reward';

/** The rewards with the same thing given twice put together, in the order each first comes: what
 *  several levels or goals pay at once is one row of tiles, not one per level. */
export function addUp(list: readonly Reward[]): Reward[] {
  const out = new Map<string, Reward>();
  for (const r of list) {
    const key = `${r.k}:${r.id ?? ''}`, had = out.get(key);
    if (had) had.n += r.n;
    else out.set(key, { ...r });
  }
  return [...out.values()];
}
