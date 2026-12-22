import { describe, expect, it } from 'vitest';
import { UNIT_KEYS } from '../sim/rules';
import { CODEX_UNITS, META_V, bank, copyCodex, freshCodex, freshMeta, loadMeta } from './metaSave';
import { META_STATE } from './meta/core/metaState';

describe('the save\'s codex and unlocks (D244)', () => {
  it('starts empty and unseen', () => {
    expect(freshMeta()).toEqual({ metaV: META_V, codex: freshCodex(), starsSeen: -1, boardTheme: '', banner: 0, title: -1, paint: 0, meta: META_STATE.fresh() });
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
      metaV: 2, wins: 50, starsSeen: 12, boardTheme: 'desert', banner: 2, title: 3, paint: 4,
      codex: { units: { militia: 40, guard: 3 }, builds: { mine: 5 }, events: { chest: 2 } },
    };
    const m = loadMeta(r);
    expect(m.codex).toEqual(r.codex);
    expect(m).toMatchObject({ starsSeen: 12, boardTheme: 'desert', banner: 2, title: 3, paint: 4 });
  });

  it('moves a 0.6.0 save (v1) up: codex and picks kept, the title shown by itself, the banner\'s own colours (D305)', () => {
    const r = {
      metaV: 1, wins: 80, starsSeen: 20, boardTheme: 'snow', banner: 3,
      // a stray field of the same name is not trusted before v2
      title: 5, paint: 2,
      codex: { units: { militia: 9000, healer: 300, guard: 80 }, builds: { base: 80, barracks: 2000 }, events: { chest: 70 } },
    };
    const m = loadMeta(r);
    expect(m).toEqual({ metaV: META_V, codex: r.codex, starsSeen: 20, boardTheme: 'snow', banner: 3, title: -1, paint: 0, meta: META_STATE.fresh() });
    // and the next load reads it back as it was written
    expect(loadMeta({ ...r, ...m })).toEqual(m);
  });

  it('moves a save from before the codex (v0) straight up', () => {
    const m = loadMeta({ wins: 2, losses: 1 });
    expect(m).toEqual({ metaV: META_V, codex: { units: { guard: 3 }, builds: { base: 3 }, events: {} }, starsSeen: -1, boardTheme: '', banner: 0, title: -1, paint: 0, meta: META_STATE.fresh() });
  });

  it('fixes a bad title or colour of a v2 save', () => {
    for (const [title, paint] of [[6, 6], [-2, -1], [1.5, 0.5], ['x', null]] as const) {
      expect(loadMeta({ metaV: 2, title, paint })).toMatchObject({ title: -1, paint: 0 });
    }
    expect(loadMeta({ metaV: 2, title: 0, paint: 5 })).toMatchObject({ title: 0, paint: 5 });
  });

  it('copies a codex deep enough that banking into it leaves the copy alone', () => {
    const c = { units: { militia: 3 }, builds: { mine: 1 }, events: {} };
    const before = copyCodex(c);
    bank(c, { units: { militia: 2 }, builds: { mine: 1 }, events: { camp: 1 } });
    expect(before).toEqual({ units: { militia: 3 }, builds: { mine: 1 }, events: {} });
  });

  it('drops what it does not know and fixes bad values', () => {
    const m = loadMeta({
      metaV: 2, starsSeen: 'x', boardTheme: 'lava', banner: 99,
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
