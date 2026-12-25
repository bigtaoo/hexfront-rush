import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SafeStore } from '../platform/types';
import { fullSave } from '../test/fullSave';
import { faultReport } from '../shared/faultReport';
import { BAD_KEY, SAVE_KEY, freshSave, loadSave, metaReadOnly, persist } from './save';
import { META_V } from './metaSave';

const said = vi.fn();
beforeEach(() => {
  said.mockClear();
  vi.spyOn(faultReport, 'report').mockImplementation((kind) => said(kind));
});

/** A store that holds `text`. */
function holding(text: string): SafeStore {
  const store = new SafeStore(null);
  store.setItem(SAVE_KEY, text);
  return store;
}

describe('a save that cannot be read (D632)', () => {
  it.each(['{"wins":12,"meta":{"crow', '42', '[1,2]', '"text"', 'true'])('is put aside before a fresh one takes its place: %s', (bad) => {
    const store = holding(bad), s = loadSave(store);
    expect(s).toEqual(freshSave());
    persist(store, s);
    expect(store.getItem(BAD_KEY)).toBe(bad);
    expect(loadSave(store).rev).toBe(1);
    expect(said.mock.calls).toEqual([['save_reset']]);
  });

  it('is only the last of them', () => {
    const store = holding('{one');
    loadSave(store);
    store.setItem(SAVE_KEY, '{two');
    loadSave(store);
    expect(store.getItem(BAD_KEY)).toBe('{two');
  });

  it('is no matter where there was none, or where the copy cannot be kept', () => {
    for (const none of [new SafeStore(null), holding(''), holding('null')]) {
      expect(loadSave(none)).toEqual(freshSave());
      expect(none.getItem(BAD_KEY)).toBeNull();
    }
    expect(said).not.toHaveBeenCalled();
    const full = { getItem: () => '{bad', setItem: () => {
      throw new Error('full');
    } };
    expect(loadSave(full)).toEqual(freshSave());
  });
});

describe('a save from a later version (D635)', () => {
  /** What a version after this one might write: more in the meta, the codex, the looks and beside them. */
  const later = () => {
    const s = fullSave();
    return {
      ...s, metaV: META_V + 1, rev: 40, banner: 99, boardTheme: 'moon', pets: { cat: 3 },
      codex: { units: { ...s.codex.units, dragon: 9 }, builds: { harbour: 2 }, events: {} },
      meta: { ...s.meta, crowns: 777, pearls: 5, gear: { ...s.meta.gear, sets: [1, 2] } },
    };
  };

  it('keeps all of its meta through a session of this one, and what this one played beside it', () => {
    const was = later(), store = holding(JSON.stringify(was));
    const s = loadSave(store);
    expect([s.metaV, s.meta.crowns, metaReadOnly(store)]).toEqual([META_V, 777, true]);
    s.wins++;
    s.meta.crowns = 0;
    persist(store, s);
    persist(store, s);
    expect(JSON.parse(store.getItem(SAVE_KEY)!)).toEqual({ ...JSON.parse(JSON.stringify(was)), wins: was.wins + 1, rev: 42 });
    expect(said.mock.calls).toEqual([['save_newer']]);
    // and once more, from the disk
    persist(store, loadSave(store));
    expect(JSON.parse(store.getItem(SAVE_KEY)!)).toMatchObject({ metaV: META_V + 1, pets: { cat: 3 }, meta: { crowns: 777, pearls: 5 } });
  });

  it('goes with the save it came with: one of this version taken after it is written whole', () => {
    const store = holding(JSON.stringify(later())), mine = loadSave(store);
    const other = { ...freshSave(), rev: 90 };
    other.meta.crowns = 12;
    store.setItem(SAVE_KEY, JSON.stringify(other)); // another tab's (game.ts takes it so)
    Object.assign(mine, loadSave(store));
    mine.meta.crowns = 13;
    persist(store, mine);
    expect(metaReadOnly(store)).toBe(false);
    expect(JSON.parse(store.getItem(SAVE_KEY)!)).toEqual(JSON.parse(JSON.stringify({ ...other, rev: 91, meta: { ...other.meta, crowns: 13 } })));
  });
});

describe('many writes in one task (D636)', () => {
  it('count one by one, and go as one, with the newest of them', async () => {
    const setItem = vi.fn(), store = SafeStore.batched({ getItem: () => null, setItem });
    const s = freshSave();
    for (let i = 0; i < 5; i++) {
      s.wins++;
      persist(store, s);
      // a listener of the bus hears of the change after its write, and may read the save again
      expect(loadSave(store)).toMatchObject({ wins: i + 1, rev: i + 1 });
    }
    expect(setItem).not.toHaveBeenCalled();
    await Promise.resolve();
    expect(setItem).toHaveBeenCalledTimes(1);
    expect(JSON.parse(setItem.mock.calls[0][1] as string)).toMatchObject({ wins: 5, rev: 5 });
  });
});
