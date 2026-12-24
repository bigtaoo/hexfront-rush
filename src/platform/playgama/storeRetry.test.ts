import { describe, expect, it, vi } from 'vitest';
import { SafeStore } from '../types';
import { BridgeStore, REREADS, type StoreHost } from './bridgeStore';

/** A host whose writes are answered by hand, with every timer run by hand. */
async function rig(stored: Map<string, string> | null = new Map()) {
  const sent: { got: Record<string, string>; answer: (ok: boolean) => Promise<void> }[] = [];
  const later: (() => void)[] = [], rereads: (() => void)[] = [], resends: (() => void)[] = [];
  const host: StoreHost = {
    load: async () => stored,
    save: (entries) => {
      let ok: (v: boolean) => void;
      const p = new Promise<boolean>((r) => (ok = r));
      sent.push({ got: Object.fromEntries(entries), answer: async (v) => (ok(v), void (await p), void (await Promise.resolve())) });
      return p;
    },
  };
  const store = await BridgeStore.create(host, ['k'], (f) => void later.push(f), () => false, (f) => void rereads.push(f), (f) => void resends.push(f));
  const held = vi.fn();
  store.onHeld(held);
  const run = (q: (() => void)[]) => q.splice(0).forEach((f) => f());
  return { store, sent, held, rereads, resends, tick: () => run(later), resend: () => run(resends), reread: () => run(rereads) };
}

describe('a write the host refused (D634)', () => {
  it('goes again by itself, with the newest value, until the host takes it', async () => {
    const r = await rig();
    r.store.setItem('k', '1');
    r.tick();
    expect(r.resends).toHaveLength(0);
    await r.sent[0].answer(false);
    expect([r.resends.length, r.held.mock.calls.length]).toEqual([1, 0]);
    r.resend();
    expect(r.sent[1].got).toEqual({ k: '1' });
    await r.sent[1].answer(false);
    expect(r.held).toHaveBeenCalledWith('k: refused');
    r.resend();
    await r.sent[2].answer(true);
    expect([r.resends.length, r.sent.length]).toEqual([0, 3]);
    r.store.flush();
    expect(r.sent).toHaveLength(3);
  });

  it('goes again as the page is hidden or shown (flush), and only one timer runs', async () => {
    const r = await rig();
    r.store.setItem('k', '1');
    r.tick();
    await r.sent[0].answer(false);
    r.store.flush();
    expect(r.sent[1].got).toEqual({ k: '1' });
    r.store.flush(); // it is on its way
    expect(r.sent).toHaveLength(2);
    await r.sent[1].answer(false);
    expect([r.resends.length, r.held.mock.calls.length]).toEqual([1, 1]);
  });

  it('counts the last write of a key alone, whatever order the answers come in', async () => {
    const r = await rig();
    r.store.setItem('k', '1');
    r.tick();
    r.store.setItem('k', '2');
    r.tick();
    await r.sent[1].answer(false);
    await r.sent[0].answer(true);
    r.resend();
    expect(r.sent[2]?.got).toEqual({ k: '2' });
  });

  it('never forces out a save while the player\'s own has not been read, but says so in the end', async () => {
    const r = await rig(null);
    r.store.setItem('k', 'empty');
    r.store.flush();
    for (let i = 0; i < REREADS; i++) {
      expect(r.held).not.toHaveBeenCalled();
      r.reread();
      await new Promise((f) => setTimeout(f, 0));
    }
    expect(r.held.mock.calls).toEqual([['unread']]);
    r.store.flush();
    expect(r.sent).toHaveLength(0);
  });
});

describe('a purchase over the host\'s store', () => {
  it('is used up only after the save that holds its goods: that one is on its way before confirm asks', async () => {
    const r = await rig();
    const safe = new SafeStore(r.store);
    safe.setItem('k', 'goods'); // till.ts settle: the save, then consume, in one task
    const saved = r.store.confirm();
    expect(r.sent.map((s) => s.got)).toEqual([{ k: 'goods' }]);
    await r.sent[0].answer(true);
    expect(await saved).toBe(true);
  });

  it('is not used up while the host refuses', async () => {
    const r = await rig();
    r.store.setItem('k', 'goods');
    const saved = r.store.confirm();
    await r.sent[0].answer(false);
    expect(await saved).toBe(false);
  });
});
