// The mine cart: how far it is loaded and with what, how fast it loads and why, the button that
// empties it, and the quick haul for an ad. Once a second the numbers are written over in place; a
// row, a picture or a button is built anew only when what it says is another (`fresh`).

import type { MetaDeps } from '../core/metaDeps';
import { IDLE_ECONOMY as E } from '../core/economy/idle';
import type { Reward } from '../core/reward';
import { el, text } from '../ui/el';
import { MetaButton } from '../ui/MetaButton';
import { MetaIcon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { ProgressBar } from '../ui/ProgressBar';
import { RewardRow } from '../ui/RewardRow';
import { clockText } from '../ui/words';
import { cartIcon } from './cartIcon';
import './idle.css';

const TICK_MS = 1000;
/** A rate or a part of it: one place after the point, and that only where it has one. */
const tenth = (n: number): string => String(Math.round(n * 10) / 10);

/** A line of the table whose value moves on by itself; with '' for a value it is not there. */
function line(cls = '') {
  const dt = el('dt', ''), dd = el('dd', ''), row = el('div', cls, dt, dd);
  return {
    el: row,
    set(label: string, value: string): void {
      text(dt, label);
      text(dd, value);
      row.classList.toggle('m-idle-none', value === '');
    },
  };
}

export class IdlePanel implements MetaPanel {
  private timer: ReturnType<typeof setInterval> | null = null;
  private off: Array<() => void> = [];
  /** Writes the panel's numbers as they are now. */
  private drawn: () => void = () => undefined;
  /** What each piece that is built anew said last. */
  private readonly was = new Map<string, string>();

  constructor(private readonly deps: Pick<MetaDeps, 'hub' | 'ads'>) {}

  build(ctx: PanelCtx): void {
    const { hub, ads } = this.deps, idle = hub.registry.get('idle');
    idle.begin();
    this.was.clear();

    const pic = new MetaIcon('in_idle', 'xl'), cart = el('div', 'm-stand m-idle-cart', pic.el);
    const bar = new ProgressBar(0, 1, '', 'gold'), state = el('p', 'm-idle-state');
    const row = new RewardRow([]), none = el('p', 'm-hint m-idle-note', M('idle.nothing'));
    row.el.classList.add('m-idle-goods');
    const rate = line('m-idle-rate'), base = line('m-idle-part'), mine = line('m-idle-part'), arena = line('m-idle-part'), bonus = line('m-idle-part');
    const card = line(), plan = line();
    const quick = el('p', 'm-hint m-idle-note');

    const claim = new MetaButton({ label: M('ui.claim'), onTap: () => this.claim(ctx) });
    const rush = new MetaButton({ label: M('idle.rush'), kind: 'gold', ad: true, onTap: () => this.rush(ctx) });

    const draw = (): void => {
      const now = hub.clock.now(), load = idle.load(hub.save, now), r = idle.rate(), goods = idle.inside(now);
      pic.set(cartIcon(load));
      cart.classList.toggle('going', load.ms > 0 && !load.full);
      bar.set(load.ms, load.cap, `${clockText(load.ms)} / ${clockText(load.cap)}`);
      text(state, load.full ? M('idle.full') : M('idle.fullIn', { t: clockText(load.cap - load.ms) }));
      state.classList.toggle('full', load.full);
      if (this.fresh('goods', JSON.stringify(goods))) row.set(goods);
      none.classList.toggle('m-idle-none', goods.length > 0);

      rate.set(M('idle.perHour'), tenth(r.milli / 1000));
      base.set(M('idle.cart'), tenth(r.base));
      mine.set(M('idle.mine', { n: r.mineLv }), `+${tenth(r.mine)}`);
      arena.set(M('ui.sys.arena'), r.arena ? `+${tenth(r.arena)}` : '');
      bonus.set(M('idle.bonus'), r.pct ? M('idle.plus', { n: r.pct }) : '');
      // full before it comes: there is no next one to wait for
      const due = (at: number): string => (at ? clockText(at - now) : '');
      card.set(M('idle.cardEvery', { h: E.cardHours }), due(idle.next('card', now)));
      plan.set(M('idle.planEvery', { h: E.planHours }), due(idle.next('plans', now)));

      if (this.fresh('claim', `${goods.length > 0} ${load.full}`)) claim.set({ off: !goods.length, dot: load.full });
      const how = ads.offer('idle_rush'), left = hub.quota.left('idle_rush');
      if (this.fresh('rush', String(how))) rush.set({ ad: how === 'ad' });
      rush.el.classList.toggle('m-idle-none', !how);
      // where no ad can play there is no quick haul to speak of, nor a word about one
      text(quick, how ? M('idle.rushHint', { h: E.rushHours, n: left }) : hub.gate.open('idle') && !left ? M('idle.rushNone') : '');
    };
    draw();
    this.drawn = draw;

    ctx.body.append(el(
      'div', 'm-split',
      el('div', 'm-sec', cart, bar.el, state, row.el, none),
      el('div', 'm-sec', el('dl', 'm-stats', rate.el, base.el, mine.el, arena.el, bonus.el, card.el, plan.el), quick),
    ));
    ctx.foot.append(claim.el, rush.el);
    this.off = [hub.bus.on('open', draw), hub.bus.on('grant', draw)];
    this.timer = setInterval(draw, TICK_MS);
  }

  drop(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    for (const stop of this.off.splice(0)) stop();
  }

  /** Whether `key` says something else than the last time. */
  private fresh(key: string, says: string): boolean {
    if (this.was.get(key) === says) return false;
    this.was.set(key, says);
    return true;
  }

  private claim(ctx: PanelCtx): Promise<void> | void {
    const got = this.deps.hub.registry.get('idle').claim();
    this.drawn();
    return this.show(ctx, got);
  }

  private rush(ctx: PanelCtx): void {
    // nothing is held until the ad is over: it may never say so (Ads.watch)
    this.deps.hub.registry.get('idle').rush(this.deps.ads, (got) => {
      if (!ctx.alive) return; // it is in the save; whoever has gone on is not stopped for it
      this.drawn();
      void this.show(ctx, got);
    });
  }

  private show(ctx: PanelCtx, got: readonly Reward[]): Promise<void> | void {
    return got.length ? ctx.gain(got) : undefined;
  }
}
