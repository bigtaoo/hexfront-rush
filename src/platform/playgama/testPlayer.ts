import { grownSave, metaRig } from '../../test/metaRig';
import { BridgePayments } from './bridgePayments';
import { HandClock } from './testClock';
import { TestShop } from './testShop';

/** One player: the host's shop and the save as the host has it, over as many pages as it takes. */
export class Player {
  readonly shop = new TestShop();
  readonly clock = new HandClock();
  /** The save the host holds; only a confirmed write reaches it. */
  stored = JSON.stringify(grownSave());
  /** How the host takes a write. */
  writes: 'ok' | 'fail' | 'hang' = 'ok';

  page(settled: () => boolean = () => true) {
    const windows: boolean[] = [];
    const api = this.shop.page();
    const pay = new BridgePayments({
      api: () => api,
      wait: this.clock.wait,
      saved: async () => {
        if (this.writes === 'hang') return new Promise<never>(() => {});
        if (this.writes === 'fail') return false;
        this.stored = r.disk || this.stored;
        this.shop.calls.push('save');
        return true;
      },
      window: (open) => void windows.push(open),
      stored: async () => this.stored,
    });
    const r = metaRig({ payments: pay, settled, save: JSON.parse(this.stored) });
    const { till } = r.hub;
    till.sell({ id: 'gems_1', cents: 99, give: () => [{ k: 'gems', n: 100 }] });
    till.sell({ id: 'gems_2', cents: 299, give: () => [{ k: 'gems', n: 1000 }] });
    till.sell({ id: 'no_ads', cents: 299, give: () => [], mark: () => (r.save.meta.pay.noAds = true), owned: () => r.save.meta.pay.noAds });
    // as metaHub.ts is asked to wire it (docs/meta/pay.md)
    pay.onLate(() => void till.restore());
    /** The page is closed, its last batch of writes gone out. */
    const leave = () => void (this.stored = r.disk || this.stored);
    return { pay, till, windows, leave, get gems() { return r.save.meta.gems; }, get noAds() { return r.save.meta.pay.noAds; } };
  }

  /** What `job` comes to once the clock went on by `ms`. */
  async after<T>(job: Promise<T>, ms = 0): Promise<T> {
    await this.clock.pass(ms);
    return Promise.race([job, Promise.reject(new Error('still waiting'))]);
  }
}
