// The recruits (META-PLAN.md 5.3): the table of cards, how far it is to the certain one, the odds a tap
// away, and the two buttons, one pull and ten. A pull is in the save before its card is turned
// (recruit.ts); the panel only holds back what would give the card away: while one is still turning,
// the count to the certain one stays as it was.
//
// A pull that costs no gems is taken by tapping a card. Gems are only ever spent by the button that
// shows the price, which then lets the player choose the card.

import type { MetaDeps } from '../core/metaDeps';
import type { Cost } from '../core/reward';
import { Countdown } from '../ui/Countdown';
import { CurrencyPill } from '../ui/CurrencyPill';
import { el, fill, text } from '../ui/el';
import type { IconName } from '../ui/iconList';
import { MetaButton, type Price } from '../ui/MetaButton';
import { rewardIcon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { ProgressBar } from '../ui/ProgressBar';
import { TabBar } from '../ui/TabBar';
import { rewardName } from '../ui/words';
import type { Pool } from '../core/poolType';
import { pullFace } from './pullFace';
import { PullTable } from './PullTable';
import { TEN, type PullCount, type RecruitSystem } from './recruit';
import './recruit.css';

/** The back of a pool's cards. */
const BACKS: Readonly<Record<Pool['id'], IconName>> = { units: 'card_back', relics: 'card_back_relic' };

export class RecruitPanel implements MetaPanel {
  private off: Array<() => void> = [];
  private pool: Pool | null = null;

  constructor(private readonly deps: Pick<MetaDeps, 'hub' | 'ads'>) {}

  /** `arg`: the id of the pool to begin with. */
  build(ctx: PanelCtx, arg?: unknown): void {
    const { hub } = this.deps, sys = hub.registry.get('recruit'), open = sys.pools();
    const first = this.pool ?? open.find((p) => p.id === arg) ?? open[0];
    if (!first) return void ctx.body.append(el('p', 'm-none', M('ui.soon')));
    let pool = (this.pool = first);

    const table = new PullTable({
      free: () => sys.how(pool, 1) !== 'gems',
      take: () => {
        // asked again at the last moment: a tap on a card never spends gems
        const got = sys.how(pool, 1) === 'gems' ? null : sys.pull(pool);
        return got && pullFace(got[0]!);
      },
      onChange: () => {
        tell();
        draw();
      },
      sound: (cue, vol) => {
        if (ctx.alive) ctx.sound(cue, vol);
      },
    }, BACKS[pool.id]);

    const gems = new CurrencyPill('rw_gems', 0, M('ui.good.gems')), tickets = new CurrencyPill('rw_ticket', 0, M('ui.good.ticket'));
    const words = el('span', 'm-recruit-words'), far = new ProgressBar(0, 1, '', 'gold');
    const slot = el('span', 'm-recruit-slot');
    const again = new Countdown({ until: 0, now: () => hub.clock.now(), words: (t) => M('recruit.again', { t }), onEnd: () => draw() });
    const ad = new MetaButton({ label: M('ui.free'), kind: 'gold', size: 's', ad: true, onTap: () => this.watch(ctx, sys, pool, table) });
    const odds = new MetaButton({ label: M('recruit.odds'), kind: 'wood', size: 's', onTap: () => ctx.open('recruit.odds', pool.id) });
    const one = new MetaButton({ label: '×1', kind: 'go', onTap: () => this.single(ctx, sys, pool, table) });
    const ten = new MetaButton({ label: `×${TEN}`, kind: 'gold', onTap: () => this.tenfold(ctx, sys, pool, table) });
    const tabs = open.length > 1 ? new TabBar(this.tabs(sys, open), pool.id, (id) => {
      pool = this.pool = open.find((p) => p.id === id) ?? pool;
      table.clear(BACKS[pool.id]);
      tell();
      draw();
    }) : null;

    // Not with the rest: the wallet's events come before the card is turned, and a count that starts
    // anew says that the certain one is under it.
    let told = '';
    const tell = (): void => {
      if (table.busy) return;
      const left = sys.left(pool);
      told = left === 1 ? M(pool.words.next) : M(pool.words.sure, { n: left });
      far.set(pool.pity - left, pool.pity - 1, '');
    };
    const draw = (): void => {
      table.light();
      gems.set(hub.wallet.count('gems'));
      tickets.el.hidden = !pool.ticket;
      tickets.set(sys.tickets(pool));
      tabs?.set(this.tabs(sys, open));
      text(words, table.waiting ? M('ui.flipOne') : told);
      const offer = pool.ad ? this.deps.ads.offer(pool.ad) : null, turn = pool.freeDaily > 0 ? 'day' : pool.freeWeekly ? 'week' : null;
      const later = !offer && !sys.free(pool) && turn;
      ad.set({ ad: offer === 'ad' });
      if (later) again.set({ until: hub.clock.now() + hub.clock.left(later) });
      else again.stop();
      fill(slot, offer ? ad.el : later && again.el);
      const how = sys.how(pool, 1), idle = !table.waiting;
      one.set({ label: idle && how === 'free' ? `×1 ${M('ui.free')}` : '×1', price: idle ? this.price(sys, pool, 1) : null, dot: idle && how !== 'gems' });
      ten.set({ price: this.price(sys, pool, TEN), tag: this.saved(sys, pool), off: table.waiting });
    };
    tell();
    draw();
    ctx.head.append(tickets.el, gems.el);
    ctx.body.append(el(
      'div', tabs ? 'm-recruit two' : 'm-recruit',
      tabs?.el,
      el('div', 'm-recruit-top', el('div', 'm-recruit-sure', words, far.el), slot, odds.el),
      table.el,
    ));
    ctx.foot.append(one.el, ten.el);
    this.off = [...(['open', 'grant', 'spend', 'day', 'ad'] as const).map((e) => hub.bus.on(e, draw)), () => again.stop()];
  }

  drop(): void {
    for (const stop of this.off.splice(0)) stop();
  }

  private tabs(sys: RecruitSystem, open: readonly Pool[]): Array<{ id: string; label: string; dot: boolean }> {
    return open.map((p) => ({ id: p.id, label: M(p.words.name), dot: sys.free(p) || sys.tickets(p) > 0 }));
  }

  /** What the next pull costs; null for the day's free one. */
  private price(sys: RecruitSystem, pool: Pool, count: PullCount): Price | null {
    const cost = sys.price(pool, count);
    return cost && { icon: rewardIcon(cost), n: cost.n, lacking: !this.deps.hub.wallet.has(cost) };
  }

  /** What ten at once save in gems, as a tag; tickets save nothing. */
  private saved(sys: RecruitSystem, pool: Pool): string | undefined {
    const off = Math.round((1 - pool.ten / (pool.one * TEN)) * 100);
    return sys.how(pool, TEN) === 'gems' && off > 0 ? `-${off}%` : undefined;
  }

  private single(ctx: PanelCtx, sys: RecruitSystem, pool: Pool, table: PullTable): void {
    // a button pressed twice in haste ends the show and buys nothing
    if (table.running) return void table.finish();
    if (table.waiting || sys.how(pool, 1) !== 'gems') return table.turn();
    const got = sys.pull(pool);
    if (!got) return this.lacking(ctx, sys.price(pool, 1));
    ctx.sound('coin');
    table.give(pullFace(got[0]!));
  }

  private tenfold(ctx: PanelCtx, sys: RecruitSystem, pool: Pool, table: PullTable): void {
    if (table.running) return void table.finish();
    const how = sys.how(pool, TEN), got = sys.pull(pool, TEN);
    if (!got) return this.lacking(ctx, sys.price(pool, TEN));
    if (how === 'gems') ctx.sound('coin');
    void table.all(got.map(pullFace));
  }

  private watch(ctx: PanelCtx, sys: RecruitSystem, pool: Pool, table: PullTable): void {
    sys.pullForAd(pool, this.deps.ads, (got) => {
      if (ctx.alive && got) table.give(pullFace(got[0]!));
    });
  }

  private lacking(ctx: PanelCtx, cost: Cost | null): void {
    ctx.sound('error');
    if (cost) ctx.toast(M('ui.lacking', { name: rewardName(cost) }), rewardIcon(cost));
  }
}
