import { describe, expect, it } from 'vitest';
import { TILE } from '../sim/hex';
import { BUILD, UNIT_KEYS, UNITS } from '../sim/rules';
import { FRAMES } from '../view/atlasPages';
import '../test/atlasTables'; // every page's table, the late ones' too
import { CODEX_PAGES, codexEntries, codexLit, codexTally } from './codex';
import en from '../shared/lang/en';
import { tallyEvents } from './meta';
import { freshCodex } from './metaSave';

type Ev = { type: string; team: number; unit?: string; kind?: string };
const eng = (events: Ev[]) => events as never;

describe('the unit codex (D242)', () => {
  it('has a page per troop of the rules plus the guard, each with its rarity', () => {
    const units = codexEntries('units');
    expect(units.map((e) => e.key)).toEqual([...UNIT_KEYS, 'guard']);
    for (const k of UNIT_KEYS) expect(units.find((e) => e.key === k)!.rarity).toBe(UNITS[k].rarity);
    expect(codexEntries('builds').map((e) => e.key)).toEqual(['base', 'mine', 'tower', 'barracks', 'mystery']);
    expect(codexEntries('events').map((e) => e.key)).toEqual(['chest', 'hoard', 'camp', 'warband']);
  });

  it('reads its numbers from the rules', () => {
    const ogre = codexEntries('units').find((e) => e.key === 'ogre')!;
    expect(ogre.stats.find((s) => s.label === 'cs_hp')!.value).toBe(UNITS.ogre.hp);
    expect(ogre.stats.find((s) => s.label === 'cs_dmg')!.value).toBe(UNITS.ogre.dmg);
  });

  it('shows what sets a troop apart: splash, the healer\'s mending, the ram\'s blows on a wall (D271)', () => {
    const units = codexEntries('units');
    const get = (k: string, label: string) => units.find((e) => e.key === k)!.stats.find((s) => s.label === label);
    expect(get('healer', 'cs_heal')!.vars).toEqual({ h: UNITS.healer.heal, n: UNITS.healer.casts });
    expect(get('breaker', 'cs_bld')!.value).toBe(UNITS.breaker.bldMult);
    expect(get('adept', 'cs_splash')!.value).toBe(Math.round((UNITS.adept.splash / TILE) * 10) / 10);
    expect(get('drake', 'cs_splash')).toBeTruthy();
    // the plain troops carry no extra lines
    for (const l of ['cs_splash', 'cs_heal', 'cs_bld']) expect(get('militia', l), l).toBeUndefined();
    const tower = codexEntries('builds').find((e) => e.key === 'tower')!;
    expect(tower.stats.find((s) => s.label === 'cs_splash')!.value).toBe(Math.round(((BUILD.tower.splash ?? 0) / TILE) * 10) / 10);
  });

  it('names only frames and text the game has', () => {
    for (const p of CODEX_PAGES) {
      for (const e of codexEntries(p)) {
        expect(FRAMES[e.frame], e.frame).toBeTruthy();
        for (const k of [e.name, e.role, e.counted, ...e.stats.flatMap((s) => [s.label, s.unit ?? 'cx_sec'])]) expect(en[k], k).toBeTruthy();
      }
    }
  });

  it('lights an entry once it has been had, and counts the lit ones', () => {
    const c = freshCodex();
    expect(codexLit(c, 'units', 'militia')).toBe(false);
    expect(codexTally(c)).toEqual({ lit: 0, total: UNIT_KEYS.length + 1 + 5 + 4 });
    c.units.militia = 1;
    c.events.camp = 2;
    expect(codexLit(c, 'units', 'militia')).toBe(true);
    expect(codexLit(c, 'units', 'ogre')).toBe(false);
    expect(codexTally(c).lit).toBe(2);
  });

  it('counts only the player\'s own troops, buildings and map events from a tick\'s events', () => {
    const c = freshCodex();
    tallyEvents(eng([
      { type: 'spawn', team: 0, unit: 'militia' }, { type: 'spawn', team: 0, unit: 'militia' },
      { type: 'spawn', team: 1, unit: 'ogre' },
      { type: 'built', team: 0, kind: 'mine' }, { type: 'barracks', team: 0, unit: 'bowman' },
      { type: 'mysteryNothing', team: 0 }, { type: 'mysteryWin', team: 0, unit: 'drake' },
      { type: 'mapEvent', team: 0, kind: 'camp' }, { type: 'mapEvent', team: 1, kind: 'chest' },
      { type: 'dmg', team: 0 },
    ]), 0, c);
    expect(c).toEqual({ units: { militia: 2 }, builds: { mine: 1, barracks: 1, mystery: 2 }, events: { camp: 1 } });
  });
});
