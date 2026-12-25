// The ways to play, a card each: the campaign, the expedition and the arena once they are there, the
// day's challenge, a quick match, and a match against somebody where there is a relay for it. On a
// card's corner is what its first win of the day still pays. Last is the next system to come, locked.

import { CHAPTERS, eliteOpen, nextStage, SKIRMISH_LEVELS, starCount, stageLabel } from '../../campaign';
import { chapterOfNext } from '../../campaignUi';
import { T } from '../../../shared/i18n';
import { REWARDS_ECONOMY } from '../core/economy/rewards';
import type { MetaHub } from '../core/metaHub';
import type { MetaMode } from '../core/metaMode';
import { elitePower } from '../elite/eliteRival';
import { BannerCard, type BannerOpts } from '../ui/BannerCard';
import { el, fill, tap } from '../ui/el';
import { icon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import type { PanelBook } from '../ui/PanelBook';
import { Subs } from '../ui/Subs';
import type { HomeDoor } from './HomeDoor';
import { LockedNext } from './LockedNext';

/** Fights in a day's expedition (metaState.ts `exped.step`). */
const EXPED_STEPS = 5;

export class AdventurePage implements MetaPanel {
  /** The quick match's difficulties are laid out under its card; kept while the page is this one. */
  private picking = false;
  private readonly subs = new Subs();
  /** Says anew what the systems' own cards say, on the buttons that are there: a panel gives the
   *  focus back to the one it was opened from. */
  private tell: Array<() => void> = [];

  constructor(private readonly hub: MetaHub, private readonly door: HomeDoor, private readonly book: Pick<PanelBook, 'has'>) {}

  build(ctx: PanelCtx): void {
    const { bus } = this.hub, ways = el('div', 'm-sec m-home-ways');
    const draw = (): void => {
      this.tell = [];
      fill(ways, ...this.cards(ctx));
    };
    const tell = (): void => this.tell.forEach((say) => say());
    draw();
    ctx.body.append(ways);
    this.subs.on(bus, ['open'], draw).on(bus, ['day', 'grant', 'level'], tell);
  }

  drop(): void {
    this.subs.drop();
  }

  private cards(ctx: PanelCtx): Array<HTMLElement | false> {
    const { save, clock } = this.hub, { door } = this, exped = () => this.hub.save.meta.exped, ch = chapterOfNext(save);
    const daily = new BannerCard(this.daily(), () => door.daily());
    this.tell.push(() => daily.set(this.daily()));
    const next = new LockedNext(this.hub, (['arena', 'exped', 'elite'] as const).filter((id) => id === 'elite' || this.book.has(id)), ctx);
    this.tell.push(() => next.draw());
    const levels = this.levels();
    const quick = new BannerCard({ key: 'quick', icon: 'bn_quick', title: T('quick'), sub: M('home.quickSub') }, () => {
      this.picking = !this.picking;
      ctx.sound('tap');
      this.fold(quick, levels);
    });
    this.fold(quick, levels);
    return [
      this.card(new BannerCard({
        key: 'campaign', icon: 'bn_campaign', title: T('campaign'),
        sub: T('chapterN', { n: ch + 1, name: T(`ch_${CHAPTERS[ch]!.key}`) }), right: stageLabel(nextStage(save.stages)),
      }, () => door.map()), 'stage'),
      this.elite(),
      this.way(ctx, 'exped', () => ({
        sub: M('home.expedSub', { n: EXPED_STEPS }), right: `${exped().day === clock.dayKey ? exped().step : 0}/${EXPED_STEPS}`,
      })),
      this.way(ctx, 'arena', () => ({ sub: M('home.arenaSub'), right: M('home.points', { n: this.hub.save.meta.arena.pts }) })),
      this.card(daily, 'daily'),
      el('div', 'm-home-way', this.card(quick, 'quick'), levels),
      door.has('onlineBtn') && this.card(new BannerCard({ key: 'online', icon: 'bn_online', title: T('online'), sub: M('home.onlineSub') }, () => door.press('onlineBtn'))),
      next.el,
    ];
  }

  /** The day's challenge as it stands now: a new one begins while the page is up. */
  private daily(): BannerOpts {
    const { save } = this.hub, { today } = this.door;
    const stars = save.dailyDay === today ? starCount(save.dailyGoals) : 0;
    const streak = save.streak > 0 && save.streakDay >= today - 1;
    return { key: 'daily', icon: 'bn_daily', title: T('daily'), sub: streak ? T('streak', { n: save.streak }) : T('dailyNew'), right: `★ ${stars}/3` };
  }

  /** A way that is a system of its own: there once it is open to the player and its panel is in. */
  private way(ctx: PanelCtx, id: 'exped' | 'arena', says: () => Pick<BannerOpts, 'sub' | 'right'>): HTMLElement | false {
    if (!this.hub.gate.open(id) || !this.book.has(id)) return false;
    const now = (): BannerOpts => ({ key: id, icon: `bn_${id}`, title: M(`ui.sys.${id}`), dot: this.hub.dots(id) > 0, ...says() });
    const b = new BannerCard(now(), () => ctx.open(id));
    this.tell.push(() => b.set(now()));
    return this.card(b, id);
  }

  /** The elite stages, once they are open: the next one and what it asks, or what opens the first
   *  (D713). A tap leads to their map all the same. */
  private elite(): HTMLElement | false {
    const { gate, registry } = this.hub;
    if (!gate.open('elite')) return false;
    const id = registry.get('elite').next(), shut = !eliteOpen(this.hub.save.hard, id);
    return this.card(new BannerCard({
      key: 'elite', icon: 'bn_elite', title: M('ui.sys.elite'), sub: M('commander.rec', { n: elitePower(id) }), right: stageLabel(id), dot: this.hub.dots('elite') > 0,
      ...(shut && { locked: M('elite.locked') }),
    }, () => this.door.elite()));
  }

  /** A card with its corner: what the day's first win in this mode pays, gone once it is paid. A match
   *  against somebody pays none (rewards/MatchPay.ts) and has no `mode` here. */
  private card(b: BannerCard, mode?: MetaMode): HTMLElement {
    const { gate, registry } = this.hub;
    const crowns = REWARDS_ECONOMY.firstWin.find((g) => g.k === 'crowns')?.n;
    if (!mode || !crowns || !gate.open('rewards')) return el('div', 'm-home-card', b.el);
    const corner = el('span', 'm-tag m-home-first', M('home.firstWin'), icon('rw_crowns'), `+${crowns}`);
    const card = el('div', 'm-home-card', b.el);
    const say = (): void => (registry.get('rewards').firstWinOpen(mode) ? card.append(corner) : corner.remove());
    say();
    this.tell.push(say);
    return card;
  }

  private levels(): HTMLElement {
    const { save } = this.hub;
    return el('div', 'm-home-levels', ...SKIRMISH_LEVELS.map((_, d) => {
      const b = tap(`m-tapOn m-home-level${d === save.skirmish ? ' on' : ''}`, () => this.door.quick(d), '', el('b', 'fit1', T(`diff${d}`)));
      const pct = REWARDS_ECONOMY.quickPct[d];
      if (pct !== undefined) b.append(el('small', '', icon('rw_crowns'), `${pct}%`));
      return b;
    }));
  }

  private fold(card: BannerCard, levels: HTMLElement): void {
    levels.classList.toggle('hidden', !this.picking);
    card.el.setAttribute('aria-expanded', String(this.picking));
  }
}
