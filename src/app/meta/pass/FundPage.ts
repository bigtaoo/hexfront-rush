// A fund's panel, one class for both: what it pays in all and for what, step by step, which steps the
// player has reached already (before buying too: they can be taken right after), and one button, to
// buy it or to take all that waits.

import { tierIcon, tierName } from '../arena/tierFace';
import type { MetaDeps } from '../core/metaDeps';
import { el, fill } from '../ui/el';
import { HeroHead } from '../ui/HeroHead';
import type { RowItem } from '../ui/ListRow';
import { MetaButton } from '../ui/MetaButton';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { RowList } from '../ui/RowList';
import { short } from '../ui/words';
import { FUND_PRODUCT, type FundId } from './Funds';
import { PassBuy } from './PassBuy';
import './pass.css';

const DRAWN = ['open', 'grant', 'purchase', 'day'] as const;

export class FundPage implements MetaPanel {
  private off: Array<() => void> = [];

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>, private readonly id: FundId) {}

  title(): string {
    return M(`pass.fund.${this.id}`);
  }

  build(ctx: PanelCtx): void {
    const { hub } = this.deps, { id } = this, { funds } = hub.registry.get('pass');
    const hero = new HeroHead({ icon: id === 'growth' ? 'in_fund' : 'in_rankfund', name: M('pass.fund.sum', { n: short(funds.total(id)) }), sub: M(`pass.fund.${id}How`) });
    const list = new RowList([]), buy = new PassBuy(hub, ctx);
    const take = (i?: number): void => {
      const got = funds.claim(id, i);
      if (got.length) void ctx.gain(got);
    };
    const all = new MetaButton({ label: M('ui.claimAll'), onTap: () => take() });
    // kept while it is up: it holds the purchase under way
    let pay: MetaButton | null = null;

    const show = (): void => {
      const waits = funds.waits(id).length > 0, own = funds.owns(id), reached = funds.reached(id);
      list.set(funds.steps(id).map((at, i): RowItem => {
        const state = funds.state(id, i), there = reached >= at;
        return {
          key: String(i),
          icon: id === 'growth' ? 'avatar' : tierIcon(at),
          title: id === 'growth' ? M('pass.fund.lv', { n: at }) : tierName(at),
          rewards: [{ k: 'gems', n: funds.gems(id, i) }],
          state: state === 'taken' ? 'taken' : 'plain',
          ...(state === 'ready' ? { button: { label: M('ui.claim'), dot: true, onTap: () => take(i) } } : there ? { right: M('pass.fund.there') } : { right: M('ui.locked') }),
        };
      }));
      all.set({ off: !waits, dot: waits });
      pay ??= buy.button(FUND_PRODUCT[id], () => M('pass.thanks', { name: this.title() }), show);
      fill(ctx.foot, own ? !funds.done(id) && all.el : hub.till.open && pay?.el);
    };

    ctx.body.classList.add('m-pass-fund');
    ctx.body.append(hero.el, list.el, el('p', 'm-hint', M('pass.kept')));
    show();
    void buy.load(show);
    this.off = DRAWN.map((e) => hub.bus.on(e, show));
  }

  drop(): void {
    for (const stop of this.off.splice(0)) stop();
  }
}
