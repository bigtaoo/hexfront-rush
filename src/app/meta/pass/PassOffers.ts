// The second tab of the pass: what can be bought, each with everything it holds written out, how many
// rewards it opens at once and how long the season still runs; under it the two funds.

import type { MetaHub } from '../core/metaHub';
import type { Reward } from '../core/reward';
import { BannerCard } from '../ui/BannerCard';
import { el, fill, type Kid } from '../ui/el';
import type { IconName } from '../ui/iconList';
import { icon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import type { PanelCtx } from '../ui/panel';
import { RewardRow } from '../ui/RewardRow';
import { rewardName, short } from '../ui/words';
import { PASS_ECONOMY as P } from '../core/economy/pass';
import { FUND_IDS, FUND_PRODUCT, type FundId } from './Funds';
import { PassBook, TRACKS, type Track } from './PassBook';
import type { PassBuy } from './PassBuy';
import type { PassProduct } from './PassDeal';
import { passName } from './passWords';

const FUND_ICON: Record<FundId, IconName> = { growth: 'in_fund', tier: 'in_rankfund' };
const TIER_OF: Record<PassProduct, number> = { pass_gold: 1, pass_king: 2, pass_up: 2 };

export class PassOffers {
  readonly el = el('div', 'm-pass-offers');

  constructor(private readonly hub: MetaHub, private readonly ctx: PanelCtx, private readonly buy: PassBuy, private readonly bought: () => void) {}

  /** The funds there is a reason to show: one held with steps left, one that can be bought now. */
  static funds(hub: MetaHub): FundId[] {
    const { funds } = hub.registry.get('pass');
    return FUND_IDS.filter((id) => (funds.owns(id) ? !funds.done(id) : hub.till.open && (id === 'growth' || hub.gate.open('arena'))));
  }

  draw(): void {
    const { hub } = this, sys = hub.registry.get('pass'), { save } = hub;
    const cards = sys.deal.offers().map((id) => this.card(id)).filter((c) => c !== null);
    const funds = PassOffers.funds(hub).filter((id) => sys.funds.owns(id) || this.buy.sells(FUND_PRODUCT[id]));
    fill(
      this.el,
      ...cards,
      sys.book().tier >= 2 && el('p', 'm-pass-has', icon('in_pass', 's'), M('pass.hasKing')),
      ...funds.map((id) => new BannerCard({
        key: id, icon: FUND_ICON[id], title: M(`pass.fund.${id}`), sub: M('pass.fund.sum', { n: short(sys.funds.total(id)) }),
        dot: sys.funds.waits(id, save).length > 0,
      }, () => this.ctx.open(id === 'growth' ? 'pass.fund' : 'pass.rankfund')).el),
      el('p', 'm-hint', M('pass.kept')),
    );
  }

  private card(id: PassProduct): HTMLElement | null {
    const button = this.buy.button(id, () => M('pass.thanks', { name: passName(TIER_OF[id]) }), this.bought);
    if (!button) return null;
    const book = this.hub.registry.get('pass').book(), now = this.atOnce(id, book);
    return el(
      'section', `m-pass-card ${id}`,
      el('h3', '', id === 'pass_up' ? M('pass.up') : passName(TIER_OF[id])),
      el('ul', '', ...this.holds(id).map((k) => el('li', '', ...k))),
      now > 0 && el('p', 'm-pass-now', M('pass.now', { n: now })),
      button.el,
      el('small', 'm-hint', M('pass.thisSeason')),
    );
  }

  private holds(id: PassProduct): Kid[][] {
    const { deal } = this.hub.registry.get('pass'), frame = deal.frame();
    const paid: Kid[] = [M('pass.has.paid', { n: P.levels }), new RewardRow(this.sum('paid'), { size: 's' }).el];
    const jump: Kid[] = [M('pass.has.jump', { n: P.jump })];
    const top: Kid[] = [M('pass.has.top', { a: P.levels + 1, b: P.levels + P.jump }), new RewardRow(this.sum('top'), { size: 's' }).el];
    const worn: Kid[] = [frame.k === 'frame' ? M('pass.has.frame') : rewardName(frame), new RewardRow([frame], { size: 's' }).el];
    return id === 'pass_gold' ? [paid] : id === 'pass_up' ? [jump, top, worn] : [paid, jump, top, worn];
  }

  /** All a track pays, the cards of every troop as one number: which ones is drawn level by level. */
  private sum(track: Track): Reward[] {
    const book = this.hub.registry.get('pass').book(), [from, to] = PassBook.span(track), all = new Map<Reward['k'], number>();
    for (let lv = from; lv <= to; lv++) for (const r of book.reward(track, lv)) all.set(r.k, (all.get(r.k) ?? 0) + r.n);
    return [...all].map(([k, n]) => ({ k, n }));
  }

  /** How many rewards it opens the moment it is bought, over those that wait already. */
  private atOnce(id: PassProduct, book: PassBook): number {
    const { pass } = this.hub.save.meta, tier = TIER_OF[id];
    const lv = tier === 2 ? book.level + P.jump : book.level;
    return TRACKS.slice(0, tier + 1).reduce((n, track) => {
      const [from, to] = PassBook.span(track);
      return n + Math.max(0, Math.min(to, lv) - from + 1) - pass[track].filter((x) => x <= lv).length;
    }, -book.waits().length);
  }
}
