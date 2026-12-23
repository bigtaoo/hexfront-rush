// The season pass's panel: where the player stands and how long the season runs, the levels with the
// free side and the paid one, the supreme pass's own ten under them; on a second tab what can be
// bought and the funds. A build that cannot take money shows the free side alone. It opens at the
// player's own level; asked with 'offers', at the second tab.

import type { MetaDeps } from '../core/metaDeps';
import { PASS_ECONOMY as P } from '../core/economy/pass';
import { Countdown } from '../ui/Countdown';
import { el, tap, text } from '../ui/el';
import { LevelBadge } from '../ui/LevelBadge';
import { MetaButton } from '../ui/MetaButton';
import { icon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { ProgressBar } from '../ui/ProgressBar';
import { RewardTrack, type TrackLevel, type TrackSide } from '../ui/RewardTrack';
import { TabBar } from '../ui/TabBar';
import { FREE, PassBook, type PassState, type Track } from './PassBook';
import { PassBuy } from './PassBuy';
import { PassOffers } from './PassOffers';
import { passName } from './passWords';
import './pass.css';

/** A lock is what money opens; a level not reached yet is plain. */
const LOOKS: Record<PassState, TrackSide['state']> = { taken: 'taken', ready: 'ready', locked: 'plain', shut: 'locked' };
const GROW = ['open', 'grant', 'activity', 'purchase', 'day'] as const;

export class PassPage implements MetaPanel {
  private off: Array<() => void> = [];
  private clock: Countdown | null = null;
  private toLevel: () => void = () => undefined;

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  build(ctx: PanelCtx, arg?: unknown): void {
    const { hub } = this.deps, sys = hub.registry.get('pass');
    sys.look();
    // what the player holds stays in sight even where nothing is sold any more
    const paid = hub.till.open || sys.book().tier > FREE, more = hub.till.open || PassOffers.funds(hub).length > 0;

    const name = el('b', 'm-pass-name'), lv = new LevelBadge(0), xp = new ProgressBar(0, 1), hint = el('small', 'm-hint');
    const clock = (this.clock = new Countdown({ until: 0, now: () => hub.clock.now(), onEnd: () => show() }));
    const take = (track: Track, n: number): void => {
      const got = sys.claim(track, n);
      if (got.length) void ctx.gain(got);
    };
    const main = new RewardTrack(paid ? [M('pass.free'), M('pass.gold')] : [''], (n, side) => take(side ? 'paid' : 'free', n));
    const top = new RewardTrack([''], (n) => take('top', n));
    const road = el('div', 'm-pass-road scroll', main.el, paid && el('h3', 'm-pass-topName', M('pass.topName', { a: P.levels + 1, b: P.levels + P.jump })), paid && top.el);
    top.el.classList.add('m-pass-top');

    const all = new MetaButton({ label: M('ui.claimAll'), onTap: () => {
      const got = sys.claimAll();
      if (got.length) return ctx.gain(got);
    } });
    const buy = new PassBuy(hub, ctx);
    const offers = new PassOffers(hub, ctx, buy, () => turn('track'));
    offers.el.classList.add('scroll');
    const tabs = new TabBar([], more && arg === 'offers' ? 'offers' : 'track', () => turn(tabs.current));

    const show = (): void => {
      sys.look();
      const book = sys.book(), full = book.level >= book.top, waits = book.waits().length > 0;
      text(name, passName(book.tier));
      lv.set(book.level);
      xp.set(book.into, P.activity, full ? M('ui.max') : undefined);
      text(hint, full ? M('pass.full') : M('pass.grow'));
      clock.set({ until: hub.clock.now() + hub.clock.left('season') });
      const levels = (tracks: readonly Track[]): TrackLevel[] => {
        const [from, to] = PassBook.span(tracks[0]!);
        return Array.from({ length: to - from + 1 }, (_, i) => from + i).map((n) => ({
          lv: n, sides: tracks.map((t) => ({ rewards: book.reward(t, n), state: LOOKS[book.state(t, n)] })),
        }));
      };
      main.set(book.level, levels(paid ? ['free', 'paid'] : ['free']));
      if (paid) top.set(book.level, levels(['top']));
      all.set({ off: !waits, dot: waits });
      const fund = PassOffers.funds(hub).some((id) => sys.funds.waits(id).length > 0);
      tabs.set([{ id: 'track', label: M('pass.tab.track'), dot: waits }, { id: 'offers', label: M('pass.tab.offers'), dot: fund }]);
      offers.draw();
    };
    this.toLevel = () => (sys.book().level > P.levels ? top : main).reveal();
    const turn = (to: string): void => {
      tabs.set([], to);
      show();
      road.classList.toggle('hidden', to !== 'track');
      offers.el.classList.toggle('hidden', to === 'track');
      if (to === 'track') this.toLevel();
    };

    ctx.body.classList.add('m-pass-body');
    ctx.body.append(
      el('div', 'm-pass-head',
        el('div', 'm-pass-who', icon('in_pass', 'm'), el('div', 'm-pass-at', el('div', 'm-pass-line', name, lv.el), xp.el),
          tap('m-pass-when', () => ctx.open('pass.season'), M('pass.season'), icon('in_season', 's'), clock.el)),
        hint, more && tabs.el),
      road, ...(more ? [offers.el] : []),
    );
    if (hub.gate.open('tasks')) ctx.foot.append(new MetaButton({ label: M('ui.sys.tasks'), kind: 'wood', onTap: () => ctx.open('tasks') }).el);
    ctx.foot.append(all.el);
    turn(tabs.current);
    void buy.load(show);
    this.off = GROW.map((e) => hub.bus.on(e, show));
  }

  shown(): void {
    this.toLevel();
  }

  drop(): void {
    this.clock?.stop();
    for (const stop of this.off.splice(0)) stop();
  }
}
