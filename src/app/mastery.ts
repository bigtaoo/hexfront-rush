// The codex's mastery (D301): three tiers for every entry, read from the counts the codex already
// keeps (metaSave.ts Codex), so it needs no field of its own in the save. Tier 1 lights the entry
// (the first one had, as before), tier 2 shows all its numbers, tier 3 puts a gold rim on its card.
// The counts for tiers 2 and 3 were worked back from 120 AI-vs-AI matches on the engine as it is
// (v35; the mystery's counts again on v41, D341): tier 2 is about four matches' worth of the AI's
// own output, tier 3 about forty, so a player who keeps playing gets the gold rims somewhere
// between the 30th and the 50th match. The troop drawn least (the colossus, the drake) and the
// rarest events (the hoard, the warband) take about as long as the commonest, since each entry's
// numbers follow its own average.

import { CODEX_PAGES, codexCount, codexEntries, type CodexPage } from './codex';
import type { Codex } from './metaSave';

export const TIERS = 3;

/** Tier 2 and tier 3's counts, by page and entry (tier 1 is the first one). The AI's average a
 *  match, for the record: militia 171, slinger 205, shield 64, bowman 76, ogre 19, adept 21,
 *  colossus 2.5, drake 2.9, healer 55, ram 13.5; mines 5.8, towers 4.9, barracks 35, mystery rolls
 *  12.6 on v35, 8.0 on v41 (the map lays fewer of them since D284, so its tiers came down, D341);
 *  chests 1.7, camps 0.8, hoards 0.4, warbands 0.4; the castle and its guard once a match. */
export const MASTERY_AT: Readonly<Record<CodexPage, Readonly<Record<string, readonly [number, number]>>>> = {
  units: {
    militia: [680, 6800], slinger: [820, 8200], shield: [260, 2600], bowman: [300, 3000], ogre: [80, 780],
    adept: [80, 830], colossus: [10, 100], drake: [12, 120], healer: [220, 2200], breaker: [54, 540], guard: [4, 40],
  },
  builds: { base: [4, 40], mine: [23, 230], tower: [20, 200], barracks: [140, 1400], mystery: [32, 320] },
  events: { chest: [7, 70], hoard: [2, 16], camp: [3, 32], warband: [2, 16] },
};

/** An entry the table does not name yet (a troop added to the rules later): a middling pace. */
const FALLBACK: readonly [number, number] = [50, 500];

/** The counts each tier asks for: [1, tier 2, tier 3]. */
export function masteryAt(page: CodexPage, key: string): readonly [number, number, number] {
  const [two, three] = MASTERY_AT[page][key] ?? FALLBACK;
  return [1, two, three];
}

/** The tier a count reaches, 0 (not met) to TIERS. */
export function tierOf(n: number, page: CodexPage, key: string): number {
  const at = masteryAt(page, key);
  let t = 0;
  while (t < TIERS && n >= at[t]!) t++;
  return t;
}

export const entryTier = (codex: Codex, page: CodexPage, key: string): number => tierOf(codexCount(codex, page, key), page, key);

/** The count the next tier asks for, or 0 when the entry is at the top. */
export function nextAt(n: number, page: CodexPage, key: string): number {
  const t = tierOf(n, page, key);
  return t < TIERS ? masteryAt(page, key)[t]! : 0;
}

/** Every entry's tiers added up, and the most there are (the codex's title shows them). */
export function masteryTotal(codex: Codex): { tiers: number; max: number } {
  let tiers = 0, max = 0;
  for (const p of CODEX_PAGES) for (const e of codexEntries(p)) {
    max += TIERS;
    tiers += entryTier(codex, p, e.key);
  }
  return { tiers, max };
}

export interface TierUp {
  page: CodexPage;
  key: string;
  /** The tier reached. */
  tier: number;
}

/** The entries whose tier went up between two states of the codex, in the codex's order. */
export function tierUps(before: Codex, after: Codex): TierUp[] {
  const out: TierUp[] = [];
  for (const p of CODEX_PAGES) for (const e of codexEntries(p)) {
    const was = entryTier(before, p, e.key), now = entryTier(after, p, e.key);
    if (now > was) out.push({ page: p, key: e.key, tier: now });
  }
  return out;
}

/** The troop that stands beside the lobby's logo (D303): the one furthest along toward its gold
 *  rim, once one has reached tier 2; null before (the castle guard stays). The guard is not one:
 *  it is the castle's, not a troop the player fielded. A tie goes to the first in the rules. */
export function topUnit(codex: Codex): string | null {
  let best: string | null = null, bestAt = -1;
  for (const e of codexEntries('units')) {
    if (e.key === 'guard') continue;
    const n = codexCount(codex, 'units', e.key);
    if (tierOf(n, 'units', e.key) < 2) continue;
    const along = Math.min(1, n / masteryAt('units', e.key)[2]);
    if (along > bestAt) {
      best = e.key;
      bestAt = along;
    }
  }
  return best;
}
