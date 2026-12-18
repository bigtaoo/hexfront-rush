// The wait for the art behind the menu (artGate.ts, D179): a solo match starts on the small troops'
// pages and is held, under the loading screen, only once a troop whose page is still out is on the
// field; the online lobby waits for every page.

import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../view/digits', () => ({ digitsReady: () => true, loadDigits: () => Promise.resolve() }));

import { UNITS_BY_RARITY, type UnitKey } from '../sim/rules';
import type { Engine } from '../sim/engine';
import { atlas } from '../view/art';
import { PAGES } from '../view/atlasPages';
import { ArtGate, startPages } from './artGate';
import type { Game } from './game';
import type { Loading } from './loading';
import { FakeWarm } from '../test/fakes/fakeWarm';

const BIG: UnitKey[] = [...UNITS_BY_RARITY[2]!, ...UNITS_BY_RARITY[3]!];
const SMALL: UnitKey[] = [...UNITS_BY_RARITY[0]!, ...UNITS_BY_RARITY[1]!];
const pagesOf = (types: UnitKey[]): Set<number> => new Set(types.flatMap((t) => atlas.unitPages(t)));
/** The pages only the two higher rarities' troops are on (pack.py's big troops' page). */
const bigOnly = (): number[] => [...pagesOf(BIG)].filter((n) => !pagesOf(SMALL).has(n));

const fakeEngine = (units: UnitKey[], barracks: UnitKey[] = []): Engine => ({ units: units.map((type) => ({ type })), blds: barracks.map((unit) => ({ unit })) }) as unknown as Engine;

/** Pages that are in, by number; the rest are on their way until `arrive`. */
class FakePages {
  readonly in = new Set<number>([...PAGES.keys()].filter((n) => PAGES[n]!.first));
  private readonly waits: { pages: readonly number[]; done: () => void }[] = [];
  constructor() {
    vi.spyOn(atlas, 'pageIn').mockImplementation((n) => this.in.has(n));
    vi.spyOn(atlas, 'pageReady').mockImplementation((n) => this.in.has(n));
    vi.spyOn(atlas, 'artReady').mockImplementation(() => PAGES.every((_, n) => this.in.has(n)));
    vi.spyOn(atlas, 'whenPages').mockImplementation((pages) => new Promise<void>((done) => this.waits.push({ pages, done })));
  }
  async arrive(...pages: number[]): Promise<void> {
    // the waits asked for so far reach whenPages first (after the number glyphs)
    await new Promise((r) => setTimeout(r, 0));
    for (const n of pages) this.in.add(n);
    for (const w of this.waits.splice(0)) {
      if (w.pages.every((n) => this.in.has(n))) w.done();
      else this.waits.push(w);
    }
    await new Promise((r) => setTimeout(r, 0));
  }
}

const fakeGame = () => {
  const g = {
    state: 'menu',
    mode: 'demo',
    eng: fakeEngine([]),
    started: 0,
    opened: 0,
    beginMatch(): void {
      g.started++;
      g.state = 'match';
      g.mode = 'solo';
    },
    watch: () => true,
    online: {
      open(): void {
        g.opened++;
      },
    },
  };
  return g;
};
const fakeLoading = () => {
  const l = { up: false, cover: () => void (l.up = true), uncover: () => void (l.up = false), waitAt: () => {} };
  return l;
};

afterEach(() => vi.restoreAllMocks());

describe('the pages a solo match waits for', () => {
  it('are the small troops\' pages, never one only the big troops are on', () => {
    const start = startPages();
    expect(start.length).toBeGreaterThan(0);
    for (const t of SMALL) for (const n of atlas.unitPages(t)) expect(start).toContain(n);
    // the tutorial and 1-1 are solo matches: the big troops' page is not waited for
    expect(bigOnly().length).toBeGreaterThan(0);
    for (const n of bigOnly()) expect(start).not.toContain(n);
  });

  it('every troop is drawn from some page', () => {
    for (const t of [...SMALL, ...BIG]) expect(atlas.unitPages(t).length).toBeGreaterThan(0);
  });

  it('a troop on the field or in a barracks whose page is out is missing; one given up is not', () => {
    const pages = new FakePages();
    expect(ArtGate.missingPages(fakeEngine([]))).toEqual([]);
    expect(ArtGate.missingPages(fakeEngine(['colossus']))).toEqual(atlas.unitPages('colossus'));
    expect(ArtGate.missingPages(fakeEngine([], ['drake']))).toEqual(atlas.unitPages('drake'));
    for (const n of atlas.unitPages('colossus')) pages.in.add(n);
    expect(ArtGate.missingPages(fakeEngine(['colossus']))).toEqual([]);
  });
});

describe('the art gate', () => {
  it('starts a solo match on the small troops\' pages and holds it while a big troop\'s page is out', async () => {
    const pages = new FakePages();
    const g = fakeGame();
    const loading = fakeLoading();
    const gate = new ArtGate(g as unknown as Game, loading as unknown as Loading);
    g.beginMatch();
    expect(g.started).toBe(0);
    expect(loading.up).toBe(true);
    await pages.arrive(...startPages());
    expect(g.started).toBe(1);
    expect(loading.up).toBe(false);
    // small troops only: the match runs
    g.eng = fakeEngine(['militia', 'bowman']);
    expect(gate.holds()).toBe(false);
    // a mystery turns up a colossus before its page is in: held, covered
    g.eng = fakeEngine(['militia', 'colossus']);
    expect(gate.holds()).toBe(true);
    expect(loading.up).toBe(true);
    expect(gate.holds()).toBe(true);
    await pages.arrive(...bigOnly());
    expect(gate.holds()).toBe(false);
    expect(loading.up).toBe(false);
  });

  it('keeps the screen up without a gap when the match fields a big troop at once', async () => {
    const pages = new FakePages();
    const g = fakeGame();
    const loading = fakeLoading();
    const gate = new ArtGate(g as unknown as Game, loading as unknown as Loading);
    g.beginMatch();
    g.eng = fakeEngine([], ['ogre']);
    const shown: boolean[] = [];
    const uncover = loading.uncover;
    loading.uncover = () => {
      shown.push(true);
      uncover();
    };
    await pages.arrive(...startPages());
    expect(g.started).toBe(1);
    expect(shown).toEqual([]);
    expect(loading.up).toBe(true);
    expect(gate.holds()).toBe(true);
    await pages.arrive(...bigOnly());
    expect(gate.holds()).toBe(false);
    expect(shown).toEqual([true]);
  });

  it('holds neither an online match nor the menu', () => {
    new FakePages();
    const g = fakeGame();
    const gate = new ArtGate(g as unknown as Game, fakeLoading() as unknown as Loading);
    g.eng = fakeEngine(['colossus']);
    expect(gate.holds()).toBe(false);
    g.state = 'match';
    g.mode = 'online';
    expect(gate.holds()).toBe(false);
  });

  it('opens the online lobby only once every page is in', async () => {
    const pages = new FakePages();
    const g = fakeGame();
    new ArtGate(g as unknown as Game, fakeLoading() as unknown as Loading);
    g.online.open();
    await pages.arrive(...startPages());
    expect(g.opened).toBe(0);
    await pages.arrive(...PAGES.keys());
    expect(g.opened).toBe(1);
  });

  it('a solo match asked for after the lobby waits only for its own pages', async () => {
    const pages = new FakePages();
    const g = fakeGame();
    const loading = fakeLoading();
    new ArtGate(g as unknown as Game, loading as unknown as Loading);
    g.online.open();
    await pages.arrive();
    g.beginMatch();
    await pages.arrive(...startPages());
    // the big troops' page is still out, and the match is under way all the same
    expect(bigOnly().every((n) => !pages.in.has(n))).toBe(true);
    expect(g.started).toBe(1);
    expect(g.opened).toBe(0);
    expect(loading.up).toBe(false);
  });

  it('a way in that throws does not leave the screen up, nor the next ask waiting behind it', async () => {
    const pages = new FakePages();
    const g = fakeGame();
    const loading = fakeLoading();
    type Waits = { wait: () => Promise<void> };
    const real = (ArtGate.prototype as unknown as Waits).wait;
    const runs: Promise<void>[] = [];
    vi.spyOn(ArtGate.prototype as unknown as Waits, 'wait').mockImplementation(function (this: Waits) {
      const run = real.call(this);
      run.catch(() => {});
      runs.push(run);
      return run;
    });
    g.beginMatch = () => {
      throw new Error('boom');
    };
    const gate = new ArtGate(g as unknown as Game, loading as unknown as Loading);
    g.beginMatch();
    expect(loading.up).toBe(true);
    await pages.arrive(...startPages());
    await expect(runs[0]).rejects.toThrow('boom');
    expect(loading.up).toBe(false);
    expect(gate.holds()).toBe(false);
    // the next ask is not taken for one still waiting
    g.online.open();
    await pages.arrive(...PAGES.keys());
    expect(g.opened).toBe(1);
  });

  it('nothing waits once the art is in', () => {
    const pages = new FakePages();
    for (const n of PAGES.keys()) pages.in.add(n);
    const g = fakeGame();
    const loading = fakeLoading();
    const gate = new ArtGate(g as unknown as Game, loading as unknown as Loading);
    g.beginMatch();
    g.online.open();
    expect(g.started).toBe(1);
    expect(g.opened).toBe(1);
    g.eng = fakeEngine(['colossus', 'drake']);
    expect(gate.holds()).toBe(false);
    expect(loading.up).toBe(false);
  });
});

describe('the art gate and the GPU (D345)', () => {
  it('begins a match only once its pages are up on the GPU, the screen over it until then', async () => {
    const pages = new FakePages();
    const warm = new FakeWarm();
    const late = startPages().filter((n) => !PAGES[n]!.first);
    for (const n of late) warm.down.add(n);
    const g = fakeGame();
    const loading = fakeLoading();
    new ArtGate(g as unknown as Game, loading as unknown as Loading, warm);
    g.beginMatch();
    await pages.arrive(...startPages());
    // in, not up: the match has not begun
    expect(g.started).toBe(0);
    expect(loading.up).toBe(true);
    expect(warm.asked).toEqual([startPages()]);
    await warm.land(...late);
    expect(g.started).toBe(1);
    expect(loading.up).toBe(false);
    // the screen stayed for the match's first frames
    expect(warm.asked[1]).toEqual([]);
  });

  it('waits under the screen for pages that are in but not up when a match is asked for', async () => {
    const pages = new FakePages();
    for (const n of PAGES.keys()) pages.in.add(n);
    const warm = new FakeWarm();
    const late = startPages().filter((n) => !PAGES[n]!.first);
    for (const n of late) warm.down.add(n);
    const g = fakeGame();
    const loading = fakeLoading();
    new ArtGate(g as unknown as Game, loading as unknown as Loading, warm);
    g.beginMatch();
    expect(g.started).toBe(0);
    expect(loading.up).toBe(true);
    await pages.arrive();
    await warm.land(...late);
    expect(g.started).toBe(1);
    expect(loading.up).toBe(false);
  });

  it('a match held for a big troop\'s page stays held until that page is up', async () => {
    const pages = new FakePages();
    const warm = new FakeWarm();
    const g = fakeGame();
    const loading = fakeLoading();
    const gate = new ArtGate(g as unknown as Game, loading as unknown as Loading, warm);
    g.beginMatch();
    await pages.arrive(...startPages());
    expect(g.started).toBe(1);
    g.eng = fakeEngine(['colossus']);
    expect(gate.holds()).toBe(true);
    for (const n of bigOnly()) warm.down.add(n);
    await pages.arrive(...bigOnly());
    expect(gate.holds()).toBe(true);
    expect(loading.up).toBe(true);
    await warm.land(...bigOnly());
    expect(gate.holds()).toBe(false);
    expect(loading.up).toBe(false);
  });

  it('the pages of the troops on the field, in or not', () => {
    new FakePages();
    expect(ArtGate.fieldPages(fakeEngine([]))).toEqual([]);
    expect(ArtGate.fieldPages(fakeEngine(['militia'], ['drake']))).toEqual([...new Set([...atlas.unitPages('militia'), ...atlas.unitPages('drake')])].sort((a, b) => a - b));
  });
});
