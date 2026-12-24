import { describe, expect, it, vi } from 'vitest';
import { SafeStore } from '../platform/types';
import { OtherTab } from './otherTab';
import { SAVE_KEY, freshSave, loadSave, persist } from './save';

/** Two tabs of one player over one store. */
function rig(async = false) {
  const store = new SafeStore(null);
  const tab = () => {
    const t = { save: loadSave(store), free: true, hidden: false, done: vi.fn(), take: vi.fn(() => void Object.assign(t.save, loadSave(store))) };
    const stored = (): string | null | Promise<string | null> => (async ? Promise.resolve(store.getItem(SAVE_KEY)) : store.getItem(SAVE_KEY));
    const other = new OtherTab({ rev: () => t.save.rev, stored, free: () => t.free, hidden: () => t.hidden, done: () => t.done(), take: (text) => (store.setItem(SAVE_KEY, text), t.take()) });
    return Object.assign(t, { other, look: () => other.look(), write: (wins: number) => ((t.save.wins = wins), other.behind || persist(store, t.save)) });
  };
  persist(store, freshSave());
  return { store, a: tab(), b: tab() };
}

describe('a second tab of the same player', () => {
  it('takes the save the first went on with, before it writes over it', () => {
    const { store, a, b } = rig();
    a.write(1);
    a.write(2);
    b.look();
    expect(b.save.wins).toBe(2);
    b.save.losses = 1;
    persist(store, b.save);
    expect(loadSave(store)).toMatchObject({ wins: 2, losses: 1 });
  });

  it('takes nothing when nobody else has written, nor an older one that storage answers with', () => {
    const { store, a } = rig();
    const old = store.getItem(SAVE_KEY)!;
    a.write(1);
    a.look();
    store.setItem(SAVE_KEY, old);
    a.look();
    expect(a.take).not.toHaveBeenCalled();
    expect(a.save.wins).toBe(1);
  });

  it('leaves a match alone, and a text that is no save', () => {
    const { store, a, b } = rig();
    a.write(1);
    b.free = false;
    b.look();
    expect(b.take).not.toHaveBeenCalled();
    b.free = true;
    for (const bad of ['{nope', '42', 'null', '{"rev":"9"}']) {
      store.setItem(SAVE_KEY, bad);
      b.look();
    }
    expect(b.take).not.toHaveBeenCalled();
  });

  it('out of sight writes nothing over what another has gone on to (D595)', () => {
    const { store, a, b } = rig();
    b.hidden = true;
    b.write(1); // nobody else has written: as ever
    expect(loadSave(store).wins).toBe(1);
    a.look();
    a.write(2);
    b.write(9); // a clock of a panel left open
    expect([loadSave(store).wins, b.other.behind, b.other.waiting]).toEqual([2, true, true]);
    b.hidden = false;
    b.look();
    expect([b.save.wins, b.other.behind, b.other.waiting, b.done.mock.calls.length]).toEqual([2, false, false, 1]);
  });

  it('keeps a new day waiting until a slow host has answered', async () => {
    const { a, b } = rig(true);
    a.write(1);
    b.look();
    b.look();
    expect([b.other.waiting, b.done.mock.calls.length]).toEqual([true, 0]);
    await vi.waitFor(() => expect(b.done).toHaveBeenCalledTimes(1));
    expect([b.other.waiting, b.save.wins]).toEqual([false, 1]);
  });

  it('asks again whether it may once a slow host has answered', async () => {
    const { a, b } = rig(true);
    a.write(1);
    b.look();
    b.free = false; // a match began while the host thought about it
    await Promise.resolve().then(() => {});
    expect(b.take).not.toHaveBeenCalled();
    b.free = true;
    b.look();
    await vi.waitFor(() => expect(b.save.wins).toBe(1));
    // and something written here meanwhile is not lost to it
    a.write(2);
    b.look();
    b.write(7);
    b.write(8);
    await new Promise((r) => setTimeout(r, 0));
    expect(b.save.wins).toBe(8);
  });

  it('asks a slow host nothing as it writes: the answer would come after the write anyway (D637)', async () => {
    const { store, b } = rig(true);
    const read = vi.spyOn(store, 'getItem');
    b.hidden = true;
    for (let i = 1; i <= 5; i++) b.write(i);
    expect(read.mock.calls.length).toBeLessThanOrEqual(1);
    await new Promise((r) => setTimeout(r, 0));
    b.write(6);
    expect(read.mock.calls.length).toBeLessThanOrEqual(1);
    // the goods the other tab's save has are still not written over
    b.free = false;
    void b.other.claim();
    b.write(7);
    expect(loadSave(store).wins).toBe(6);
  });
});
