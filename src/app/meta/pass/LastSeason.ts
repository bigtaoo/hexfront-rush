// The season that ended, as the season page tells of it, and what was paid out when it did. It lies in
// the save's `seen` table under names of the pass's own:
//   pass.season             the season whose page was seen
//   pass.last.season .tier .xp   the pass as it stood at its end; kept until the next one ends
//   pass.gift.<k>[_<id>]    what was given then; gone once the page was seen
// The second lot also undoes an end that never was: a device whose clock ran ahead into the next month
// and was put right again would otherwise have lost a pass paid for.

import type { Save } from '../../save';
import { REWARD_KINDS, type Reward } from '../core/reward';

const GIFT = 'pass.gift.';

export interface Ended {
  season: number;
  tier: number;
  xp: number;
}

export class LastSeason {
  constructor(private readonly save: Save) {}

  /** The season whose page was looked at last, -1 for none. */
  get told(): number {
    return this.save.meta.seen['pass.season'] ?? -1;
  }

  /** The page of `season` was seen, or needs none: what the last one gave is not shown again. */
  tell(season: number): void {
    const { seen } = this.save.meta;
    if (season > 0) seen['pass.season'] = season;
    for (const key of Object.keys(seen)) if (key.startsWith(GIFT)) delete seen[key];
  }

  write(e: Ended, given: readonly Reward[]): void {
    const { seen } = this.save.meta;
    this.put('season', e.season);
    this.put('tier', e.tier);
    this.put('xp', e.xp);
    for (const r of given) {
      const key = `${GIFT}${r.k}${r.id === undefined ? '' : `_${r.id}`}`;
      // two ends that nobody looked at in between are told together
      seen[key] = (seen[key] ?? 0) + r.n;
    }
  }

  /** The season that ended last, null when none has. */
  read(): Ended | null {
    const { seen } = this.save.meta, season = seen['pass.last.season'];
    return season ? { season, tier: Math.min(2, seen['pass.last.tier'] ?? 0), xp: seen['pass.last.xp'] ?? 0 } : null;
  }

  forget(): void {
    for (const what of ['season', 'tier', 'xp']) this.put(what, 0);
  }

  /** What was given at the end and not looked at yet; what makes no sense is left out. */
  gifts(): Reward[] {
    const out: Reward[] = [];
    for (const [key, n] of Object.entries(this.save.meta.seen)) {
      if (!key.startsWith(GIFT) || !(n > 0)) continue;
      const [k, id] = key.slice(GIFT.length).split('_');
      const kind = REWARD_KINDS.find((x) => x === k);
      if (kind) out.push(id === undefined ? { k: kind, n } : { k: kind, id: Number(id), n });
    }
    return out;
  }

  private put(what: string, n: number): void {
    const { seen } = this.save.meta;
    if (n > 0) seen[`pass.last.${what}`] = n;
    else delete seen[`pass.last.${what}`];
  }
}
