import { describe, expect, it } from 'vitest';
import { ANSWER_MS, WINDOW_MS } from './bridgePayments';
import { Player } from './testPlayer';

// One purchase, two names, and hosts that say now the one, now the other (purchaseToken.ts): whatever
// they say, what is paid for is given, and given once.

type Named = 'all' | 'order' | 'external';
const NAMED: Named[] = ['all', 'order', 'external'];

/** `done` as the save of an earlier version has it. */
function keep(p: Player, done: string[]): void {
  const save = JSON.parse(p.stored);
  save.meta.pay.done = done;
  p.stored = JSON.stringify(save);
}

const doneIn = (p: Player): string[] => JSON.parse(p.stored).meta.pay.done;

describe('a purchase by its two names, through the till', () => {
  for (const orders of [true, 'same'] as const) {
    for (const consumption of ['ok', 'fail', 'lost', 'mute'] as const) {
      it(`given once, and so is the next one: orders ${orders}, consumption ${consumption}`, async () => {
        for (const receipt of NAMED) {
          for (const lists of NAMED) {
            const p = new Player(), a = p.page(), how = `window ${receipt}, list ${lists}`;
            Object.assign(p.shop, { orders, receipt, lists, consumption });
            const buy = a.till.buy('gems_1');
            await p.clock.pass();
            expect(await p.after(buy, ANSWER_MS), how).toHaveLength(1);
            const again = a.till.restore();
            await p.clock.pass();
            await p.after(again, ANSWER_MS);
            expect(a.gems, how).toBe(100);
            a.leave();
            // the page is opened anew, and the host is well again
            p.shop.consumption = 'ok';
            const b = p.page();
            await p.after(b.till.restore());
            expect([b.gems, p.shop.paid.length], how).toEqual([100, 0]);
            b.leave();
            // another one, its answer lost with the page
            p.shop.pay('gems_1');
            const c = p.page();
            await p.after(c.till.restore());
            expect([c.gems, p.shop.paid.length], how).toEqual([200, 0]);
          }
        }
      });
    }
  }

  it('the second of one order number, its answer lost, comes from a list without the other name', async () => {
    const p = new Player(), a = p.page();
    Object.assign(p.shop, { orders: 'same', lists: 'order' });
    await p.after(a.till.buy('gems_1'));
    p.shop.window = 'lost';
    expect(await p.after(a.till.buy('gems_1'))).toEqual([{ k: 'gems', n: 100 }]);
    expect(await p.after(a.till.buy('gems_2'))).toEqual([{ k: 'gems', n: 1000 }]);
    expect([a.gems, p.shop.paid.length]).toEqual([1200, 0]);
  });

  it('the host let go of it and its answer was lost: the next one of that number is given', async () => {
    for (const lists of NAMED) {
      const p = new Player(), a = p.page();
      Object.assign(p.shop, { orders: 'same', lists, consumption: 'lost' });
      await p.after(a.till.buy('gems_1'));
      expect(p.shop.paid).toEqual([]);
      Object.assign(p.shop, { consumption: 'ok', window: 'lost' });
      expect(await p.after(a.till.buy('gems_2')), lists).toEqual([{ k: 'gems', n: 1000 }]);
      expect(await p.after(a.till.buy('gems_1')), lists).toEqual([{ k: 'gems', n: 100 }]);
      expect([a.gems, p.shop.paid.length], lists).toEqual([1200, 0]);
    }
  });

  it('the host let go of it and never says so: seen in the list, and the same is sold again', async () => {
    const p = new Player(), a = p.page();
    p.shop.consumption = 'mute';
    const buy = a.till.buy('gems_1');
    await p.clock.pass();
    await p.after(buy, ANSWER_MS);
    expect(await p.after(a.till.buy('gems_1'))).toEqual([{ k: 'gems', n: 100 }]);
    expect(a.gems).toBe(200);
    p.shop.consumption = 'ok';
    p.shop.wake();
    await p.clock.pass();
    await p.after(a.till.restore());
    expect([a.gems, p.shop.paid.length]).toEqual([200, 0]);
  });

  it('the window says the order number, the list the other name: written down by both', async () => {
    const p = new Player(), a = p.page();
    Object.assign(p.shop, { orders: 'same', receipt: 'order', lists: 'external', consumption: 'fail' });
    await p.after(a.till.buy('gems_1'));
    expect(doneIn(p)).toEqual(['o|x1']);
    expect(p.shop.calls.slice(0, 3)).toEqual(['purchase gems_1', 'list', 'save']);
  });

  it('a window without any name: the list is believed', async () => {
    const p = new Player(), a = p.page();
    Object.assign(p.shop, { receipt: 'none', consumption: 'fail' });
    expect(await p.after(a.till.buy('gems_1'))).toHaveLength(1);
    expect(doneIn(p)).toEqual(['o1|x1']);
  });

  it('the list could not be read when the window said half of the name: put together later on the page', async () => {
    const p = new Player(), a = p.page();
    Object.assign(p.shop, { receipt: 'order', lists: 'external', list: 'fail', consumption: 'fail' });
    await p.after(a.till.buy('gems_1'));
    p.shop.list = 'ok';
    await p.after(a.till.restore());
    const b = p.page();
    p.shop.consumption = 'ok';
    await p.after(b.till.restore());
    expect([a.gems, b.gems, p.shop.paid.length]).toEqual([100, 100, 0]);
  });

  it('two of one product with one number on the list: both given', async () => {
    const p = new Player();
    Object.assign(p.shop, { orders: 'same', lists: 'order' });
    p.shop.pay('gems_1');
    p.shop.pay('gems_1');
    const a = p.page();
    await p.after(a.till.restore());
    expect([a.gems, p.shop.paid.length]).toEqual([200, 0]);
  });

  it('a list that is late and older than the consumption gives nothing twice', async () => {
    for (const lists of NAMED) {
      for (const orders of [true, 'same'] as const) {
        const p = new Player(), a = p.page();
        Object.assign(p.shop, { orders, lists, list: 'old' });
        p.shop.pay('gems_1');
        const asked = a.till.restore();
        await p.clock.pass();
        await p.after(asked, ANSWER_MS);
        p.shop.list = 'ok';
        await p.after(a.till.restore());
        p.shop.wake();
        await p.clock.pass();
        expect([a.gems, p.shop.paid.length], lists).toEqual([100, 0]);
        // and holds nothing back afterwards
        p.shop.pay('gems_1');
        await p.after(a.till.restore());
        expect([a.gems, p.shop.paid.length], lists).toEqual([200, 0]);
      }
    }
  });

  it('a window that answers after the list has brought its purchase gives nothing twice', async () => {
    for (const receipt of NAMED) {
      for (const lists of NAMED) {
        const p = new Player(), a = p.page();
        Object.assign(p.shop, { orders: 'same', receipt, lists, window: 'open' });
        const buy = a.till.buy('gems_1');
        await p.clock.pass();
        await p.after(buy, WINDOW_MS);
        p.shop.answer(true);
        await p.clock.pass();
        await p.after(a.till.restore());
        expect([a.gems, p.shop.paid.length], `${receipt} ${lists}`).toEqual([100, 0]);
      }
    }
  });

  it('two tabs: what this one saw on the list and the other gave is not given on a press of the button', async () => {
    for (const lists of NAMED) {
      const p = new Player(), a = p.page(), b = p.page();
      Object.assign(p.shop, { orders: 'same', lists });
      const row = p.shop.pay('gems_1');
      await p.after(b.pay.pending());
      await p.after(a.till.restore());
      expect([a.gems, p.shop.paid.includes(row)], lists).toEqual([100, false]);
      p.shop.window = 'close';
      expect(await p.after(b.till.buy('gems_1')), lists).toBeNull();
      expect(b.gems, lists).toBe(0);
    }
  });

  it('a save of 0.12.4 or before: what it gave is not given again, and does not hold the next one back', async () => {
    // still on the list: let go of, and nothing more
    for (const [done, lists] of [['o', 'order'], ['o', 'all'], ['o|x1', 'all'], ['o|x1', 'order'], ['|x1', 'external']] as const) {
      const p = new Player();
      Object.assign(p.shop, { orders: 'same', lists });
      keep(p, [done]);
      p.shop.pay('gems_1');
      const a = p.page();
      await p.after(a.till.restore());
      expect([a.gems, p.shop.paid.length], `${done} ${lists}`).toEqual([0, 0]);
      p.shop.pay('gems_1');
      await p.after(a.till.restore());
      expect([a.gems, p.shop.paid.length], `${done} ${lists}`).toEqual([100, 0]);
    }
    // long gone from it: the next one is new
    for (const done of ['o', 'o|x9']) {
      const p = new Player();
      Object.assign(p.shop, { orders: 'same', lists: 'order', window: 'lost' });
      keep(p, [done]);
      const a = p.page();
      expect(await p.after(a.till.buy('gems_1')), done).toHaveLength(1);
      expect([a.gems, p.shop.paid.length], done).toEqual([100, 0]);
    }
  });

  it('a list that could not be read leaves what may have been given for the next time', async () => {
    const p = new Player(), a = p.page();
    Object.assign(p.shop, { orders: 'same', lists: 'order' });
    await p.after(a.till.buy('gems_1'));
    p.shop.pay('gems_1');
    a.pay.pending = async () => ({ list: [{ id: 'gems_1', token: 'o' }], whole: false });
    await p.after(a.till.restore());
    expect([a.gems, p.shop.paid.length, a.till.restored]).toEqual([100, 1, false]);
  });
});
