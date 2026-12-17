import { describe, expect, it } from 'vitest';
import { CODEX_PAGES, codexEntries } from './codex';
import { MASTERY_AT, TIERS, masteryAt, masteryTotal, nextAt, tierOf, tierUps, topUnit } from './mastery';
import { freshCodex, type Codex } from './metaSave';

const codex = (units: Record<string, number> = {}, builds: Record<string, number> = {}, events: Record<string, number> = {}): Codex => ({ units, builds, events });

describe('mastery tiers (D301)', () => {
  it('names every codex entry, each tier asking for more than the last', () => {
    for (const p of CODEX_PAGES) for (const e of codexEntries(p)) {
      expect(MASTERY_AT[p][e.key], `${p}.${e.key}`).toBeDefined();
      const [one, two, three] = masteryAt(p, e.key);
      expect(one).toBe(1);
      expect(two).toBeGreaterThan(one);
      expect(three).toBeGreaterThan(two);
    }
  });

  it('reads a count as its tier and the count the next one asks for', () => {
    expect(tierOf(0, 'units', 'militia')).toBe(0);
    expect(tierOf(1, 'units', 'militia')).toBe(1);
    expect(nextAt(1, 'units', 'militia')).toBe(MASTERY_AT.units.militia![0]);
    expect(tierOf(MASTERY_AT.units.militia![0], 'units', 'militia')).toBe(2);
    expect(tierOf(MASTERY_AT.units.militia![1], 'units', 'militia')).toBe(TIERS);
    expect(nextAt(1e9, 'units', 'militia')).toBe(0);
  });

  it('the codex title: tiers added up of three per entry', () => {
    const all = codexEntries('units').length + codexEntries('builds').length + codexEntries('events').length;
    expect(masteryTotal(freshCodex())).toEqual({ tiers: 0, max: all * TIERS });
    // one match: what is met is tier 1, nothing more
    expect(masteryTotal(codex({ militia: 200, guard: 1 }, { base: 1, barracks: 30 }, { chest: 1 })).tiers).toBe(5);
    expect(masteryTotal(codex({ militia: 1e6 })).tiers).toBe(3);
  });

  it('lists the tiers a match raised', () => {
    const before = codex({ militia: 600, drake: 1 });
    const after = codex({ militia: 700, drake: 2, healer: 1 });
    expect(tierUps(before, after)).toEqual([
      { page: 'units', key: 'militia', tier: 2 },
      { page: 'units', key: 'healer', tier: 1 },
    ]);
    expect(tierUps(after, after)).toEqual([]);
  });

  it('puts the troop furthest along toward gold beside the logo, once one is at tier 2 (D303)', () => {
    expect(topUnit(codex({ militia: 600, guard: 9999 }))).toBeNull();
    expect(topUnit(codex({ militia: 680 }))).toBe('militia');
    // a tenth of the way for the militia, half for the healer
    expect(topUnit(codex({ militia: 680, healer: 1100 }))).toBe('healer');
    // the guard is the castle's, never the player's troop
    expect(topUnit(codex({ guard: 1e6 }))).toBeNull();
  });

  it('asks for about 30–50 matches of the third tier of a common troop (an AI match fields ~170 militia)', () => {
    const matches = MASTERY_AT.units.militia![1] / 170;
    expect(matches).toBeGreaterThan(30);
    expect(matches).toBeLessThan(50);
  });
});
