import { describe, expect, it } from 'vitest';
import { UNIT_KEYS } from '../sim/rules';
import { CODEX_UNITS, META_V, bank, freshCodex, freshMeta, loadMeta } from './metaSave';

describe('the save\'s codex and unlocks (D244)', () => {
  it('starts empty and unseen', () => {
    expect(freshMeta()).toEqual({ metaV: META_V, codex: freshCodex(), starsSeen: -1, boardTheme: '', banner: 0 });
  });

  it('moves a save from before the codex up: castle and guard once per match, stars taken as seen', () => {
    const m = loadMeta({ wins: 7, losses: 3, draws: 1 });
    expect(m.metaV).toBe(META_V);
    expect(m.codex).toEqual({ units: { guard: 11 }, builds: { base: 11 }, events: {} });
    expect(m.starsSeen).toBe(-1);
    // a brand-new save has nothing to count
    expect(loadMeta({}).codex).toEqual(freshCodex());
  });

  it('keeps a current save as it is', () => {
    const r = {
      metaV: 1, wins: 50, starsSeen: 12, boardTheme: 'desert', banner: 2,
      codex: { units: { militia: 40, guard: 3 }, builds: { mine: 5 }, events: { chest: 2 } },
    };
    const m = loadMeta(r);
    expect(m.codex).toEqual(r.codex);
    expect(m).toMatchObject({ starsSeen: 12, boardTheme: 'desert', banner: 2 });
  });

  it('drops what it does not know and fixes bad values', () => {
    const m = loadMeta({
      metaV: 1, starsSeen: 'x', boardTheme: 'lava', banner: 99,
      codex: { units: { militia: -4, ogre: 2.7, dragon: 5, drake: Infinity }, builds: 'no', events: null },
    });
    expect(m.codex).toEqual({ units: { ogre: 2 }, builds: {}, events: {} });
    expect(m).toMatchObject({ starsSeen: -1, boardTheme: '', banner: 0 });
    expect(loadMeta({ metaV: 1, banner: -1 }).banner).toBe(0);
  });

  it('banks a match into the codex', () => {
    const c = freshCodex();
    bank(c, { units: { militia: 3 }, builds: { mine: 1 }, events: {} });
    bank(c, { units: { militia: 2, bowman: 1 }, builds: {}, events: { camp: 1 } });
    expect(c).toEqual({ units: { militia: 5, bowman: 1 }, builds: { mine: 1 }, events: { camp: 1 } });
  });

  it('lists every troop of the rules and the guard', () => {
    expect(CODEX_UNITS).toEqual([...UNIT_KEYS, 'guard']);
  });
});
