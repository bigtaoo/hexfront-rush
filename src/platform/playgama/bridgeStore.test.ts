import { describe, expect, it } from 'vitest';
import { PlaygamaBridge, STORAGE_WAIT_MS } from './bridge';
import { BridgeStore, REREADS } from './bridgeStore';
import { fakeBridge, noWait, slowStore, ticks } from './testBridge';

describe('BridgeStore', () => {
  it('batches writes into one save, and writes at once while hidden', async () => {
    const f = fakeBridge({ stored: { s: 'old' } });
    const b = new PlaygamaBridge(f.global, noWait);
    await b.init();
    const later: (() => void)[] = [];
    let hidden = false;
    const s = await BridgeStore.create(b, ['s'], (fn) => later.push(fn), () => hidden);
    expect(s.getItem('s')).toBe('old');
    s.setItem('s', '1');
    s.setItem('t', '2');
    expect(s.getItem('s')).toBe('1');
    expect(later.length).toBe(1);
    later[0]!();
    await Promise.resolve();
    expect(f.saved).toEqual([[['s', 't'], ['1', '2']]]);
    hidden = true;
    s.setItem('s', '3');
    await Promise.resolve();
    expect(f.saved.length).toBe(2);
  });

  it('gives up a read that never answers, and then writes nothing over what the platform may hold', async () => {
    const t = await slowStore({ s: 'cloud' });
    const later: (() => void)[] = [];
    const made = BridgeStore.create(t.b, ['s'], (fn) => later.push(fn), () => false, () => {});
    await ticks();
    t.timeout();
    const s = await made;
    expect(t.waits).toContain(STORAGE_WAIT_MS);
    expect(s.held).toBe(true);
    expect(s.getItem('s')).toBeNull();
    s.setItem('s', 'fresh');
    expect(s.getItem('s')).toBe('fresh');
    for (const fn of later) fn();
    s.flush();
    // the read comes in after all, with the player's save: it stays theirs
    t.answer(['s']);
    await ticks();
    s.setItem('s', 'fresher');
    s.flush();
    expect(t.f.saved).toEqual([]);
    expect(s.held).toBe(true);
  });

  it('lets the held writes go once a late read shows the platform holds nothing', async () => {
    const t = await slowStore();
    const s0 = BridgeStore.create(t.b, ['s'], (fn) => fn(), () => false, () => {});
    await ticks();
    t.timeout();
    const s = await s0;
    s.setItem('s', 'a');
    s.setItem('t', 'b');
    expect(t.f.saved).toEqual([]);
    t.answer(['s', 't']);
    await ticks();
    expect(s.held).toBe(false);
    expect(t.f.saved).toEqual([[['s', 't'], ['a', 'b']]]);
    s.setItem('s', 'c');
    expect(t.f.saved.length).toBe(2);
  });

  it('holds the writes when the read fails, before or after the wait', async () => {
    const early = await slowStore();
    const a0 = BridgeStore.create(early.b, ['s'], (fn) => fn(), () => false, () => {});
    await ticks();
    early.fail();
    const a = await a0;
    expect(a.held).toBe(true);
    a.setItem('s', 'x');
    expect(early.f.saved).toEqual([]);

    const late = await slowStore();
    const b0 = BridgeStore.create(late.b, ['s'], (fn) => fn(), () => false, () => {});
    await ticks();
    late.timeout();
    const b = await b0;
    late.fail();
    await ticks();
    b.setItem('s', 'y');
    expect(b.held).toBe(true);
    expect(late.f.saved).toEqual([]);
  });

  it('reads an answer that is not the array asked for as unknown', async () => {
    const f = fakeBridge();
    f.global.bridge!.storage!.get = async () => ({ s: 'x' });
    const b = new PlaygamaBridge(f.global, noWait);
    await b.init();
    expect(await b.load(['s'])).toBeNull();
    const s = await BridgeStore.create(b, ['s'], (fn) => fn(), () => false, () => {});
    s.setItem('s', '1');
    expect(f.saved).toEqual([]);
  });

  it('reads again after a failed read, and lets the writes go once that shows nothing is stored', async () => {
    const t = await slowStore();
    const retries: (() => void)[] = [];
    const s0 = BridgeStore.create(t.b, ['s'], (fn) => fn(), () => false, (fn) => retries.push(fn));
    await ticks();
    t.fail();
    const s = await s0;
    s.setItem('s', 'a');
    expect(retries.length).toBe(1);
    // the second read fails past the wait as well
    retries[0]!();
    await ticks();
    t.timeout();
    await ticks();
    t.fail();
    await ticks();
    expect(retries.length).toBe(2);
    expect(t.f.saved).toEqual([]);
    retries[1]!();
    await ticks();
    t.answer(['s']);
    await ticks();
    expect(s.held).toBe(false);
    expect(t.f.saved).toEqual([[['s'], ['a']]]);
  });

  it('stops reading again after REREADS tries, and never reads again after a read found a save', async () => {
    const t = await slowStore();
    const retries: (() => void)[] = [];
    const s0 = BridgeStore.create(t.b, ['s'], (fn) => fn(), () => false, (fn) => retries.push(fn));
    await ticks();
    t.fail();
    const s = await s0;
    for (let i = 0; i < REREADS; i++) {
      retries[i]!();
      await ticks();
      t.fail();
      await ticks();
    }
    expect(retries.length).toBe(REREADS);
    expect(s.held).toBe(true);

    const u = await slowStore({ s: 'cloud' });
    const more: (() => void)[] = [];
    const v0 = BridgeStore.create(u.b, ['s'], (fn) => fn(), () => false, (fn) => more.push(fn));
    await ticks();
    u.timeout();
    const v = await v0;
    // the game has read its (empty) save by the time the late answer brings the stored one
    expect(v.getItem('s')).toBeNull();
    u.answer(['s']);
    await ticks();
    expect(more.length).toBe(1);
    more[0]!();
    await ticks();
    expect(u.reads()).toBe(1);
    v.setItem('s', 'fresh');
    expect(v.held).toBe(true);
    expect(u.f.saved).toEqual([]);
  });

  it('tells the game of a save that answers after it has read, and hands it over in place of the session', async () => {
    const t = await slowStore({ s: 'cloud', o: 'opt' });
    const s0 = BridgeStore.create(t.b, ['s', 'o'], (fn) => fn(), () => false, () => {});
    await ticks();
    t.timeout();
    const s = await s0;
    let told = 0;
    s.onLate(() => told++);
    expect(s.adoptLate()).toBe(false); // nothing has come yet
    expect(s.getItem('s')).toBeNull();
    s.setItem('s', 'fresh');
    t.answer(['s', 'o']);
    await ticks();
    expect(told).toBe(1);
    // it waits: nothing of the session goes over it, and the session still reads its own
    expect(s.held).toBe(true);
    expect(s.getItem('s')).toBe('fresh');
    expect(t.f.saved).toEqual([]);
    // a listener that comes after the answer is told at once
    let toldLate = 0;
    s.onLate(() => toldLate++);
    expect(toldLate).toBe(1);
    // taken: the cache is the stored save, and the writes go again
    expect(s.adoptLate()).toBe(true);
    expect(s.held).toBe(false);
    expect(s.getItem('s')).toBe('cloud');
    expect(s.getItem('o')).toBe('opt');
    s.setItem('s', 'cloud+1');
    expect(t.f.saved).toEqual([[['s'], ['cloud+1']]]);
    expect(s.adoptLate()).toBe(false); // once
  });

  it('takes a save that answers past the wait but before the game has read it, as if it came in time', async () => {
    const t = await slowStore({ s: 'cloud' });
    const s0 = BridgeStore.create(t.b, ['s'], (fn) => fn(), () => false, () => {});
    await ticks();
    t.timeout();
    const s = await s0;
    expect(s.held).toBe(true);
    // boot's code is still on its way: nothing has read the cache yet
    t.answer(['s']);
    await ticks();
    expect(s.held).toBe(false);
    expect(s.getItem('s')).toBe('cloud');
    s.setItem('s', 'cloud+1');
    expect(t.f.saved).toEqual([[['s'], ['cloud+1']]]);
  });

  it('reads again after a read that never answers, and takes what the next read finds', async () => {
    const t = await slowStore();
    const retries: (() => void)[] = [];
    const s0 = BridgeStore.create(t.b, ['s'], (fn) => fn(), () => false, (fn) => retries.push(fn));
    await ticks();
    t.timeout();
    const s = await s0;
    s.getItem('s');
    s.setItem('s', 'a');
    // the first read hangs for good; a second is asked for all the same
    expect(retries.length).toBe(1);
    retries[0]!();
    await ticks();
    expect(t.reads()).toBe(2);
    t.answer(['s']);
    await ticks();
    expect(s.held).toBe(false);
    expect(t.f.saved).toEqual([[['s'], ['a']]]);
  });
});
