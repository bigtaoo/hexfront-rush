// The save that has everything opens a great many tests and every walk of scripts/lab/verify. A piece
// of it the loader does not take would quietly be a fresh one, and what was checked with it is not
// what a player far on has.

import { describe, expect, it } from 'vitest';
import { SafeStore } from '../platform/types';
import { loadSave, persist } from '../app/save';
import { fullSave } from './fullSave';

describe('the full save', () => {
  it('goes through the loader as it is', () => {
    const store = new SafeStore(null), save = fullSave();
    persist(store, save);
    expect(loadSave(store)).toEqual(save);
  });

  it('and through a second one', () => {
    const store = new SafeStore(null);
    persist(store, fullSave());
    const once = loadSave(store);
    persist(store, once);
    expect(loadSave(store)).toEqual(once);
  });
});
