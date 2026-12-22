// The ways to play, a card each: the campaign, the day's challenge, a quick match, and a match against
// somebody where there is a relay for it. On a card's corner is what its first win of the day still pays.

import { CHAPTERS, nextStage, SKIRMISH_LEVELS, starCount, stageLabel } from '../../campaign';
import { chapterOfNext } from '../../campaignUi';
import { T } from '../../i18n';
import { REWARDS_ECONOMY } from '../core/economy/rewards';
import type { MetaHub } from '../core/metaHub';
import type { MetaMode } from '../core/metaMode';
import { BannerCard } from '../ui/BannerCard';
import { el, tap } from '../ui/el';
import { icon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import type { HomeDoor } from './HomeDoor';

export class AdventurePage implements MetaPanel {
  /** The quick match's difficulties are laid out under its card; kept while the page is this one. */
  private picking = false;

  constructor(private readonly hub: MetaHub, private readonly door: HomeDoor) {}

  build(ctx: PanelCtx): void {
    const { save } = this.hub, { door } = this, today = door.today, ch = chapterOfNext(save);
    const daily = save.dailyDay === today ? starCount(save.dailyGoals) : 0;
    const streak = save.streak > 0 && save.streakDay >= today - 1;
    const levels = this.levels();
    const quick = new BannerCard({ key: 'quick', icon: 'bn_quick', title: T('quick'), sub: M('home.quickSub') }, () => {
      this.picking = !this.picking;
      ctx.sound('tap');
      this.fold(quick, levels);
    });
    this.fold(quick, levels);
    ctx.body.append(el(
      'div', 'm-sec m-home-ways',
      this.card(new BannerCard({
        key: 'campaign', icon: 'bn_campaign', title: T('campaign'),
        sub: T('chapterN', { n: ch + 1, name: T(`ch_${CHAPTERS[ch]!.key}`) }), right: stageLabel(nextStage(save.stages)),
      }, () => door.map()), 'stage'),
      this.card(new BannerCard({
        key: 'daily', icon: 'bn_daily', title: T('daily'),
        sub: streak ? T('streak', { n: save.streak }) : T('dailyNew'), right: `★ ${daily}/3`,
      }, () => door.daily()), 'daily'),
      el('div', 'm-home-way', this.card(quick, 'quick'), levels),
      door.has('onlineBtn') && this.card(new BannerCard({ key: 'online', icon: 'bn_online', title: T('online'), sub: M('home.onlineSub') }, () => door.press('onlineBtn')), 'online'),
    ));
  }

  /** A card with its corner: what the day's first win in this mode pays, gone once it is paid. */
  private card(b: BannerCard, mode: MetaMode): HTMLElement {
    const { gate, clock, save } = this.hub, { firstWin } = save.meta;
    const paid = firstWin.day === clock.dayKey && !!firstWin.modes[mode];
    const crowns = REWARDS_ECONOMY.firstWin.find((g) => g.k === 'crowns')?.n;
    const due = !paid && !!crowns && gate.open('rewards');
    return el('div', 'm-home-card', b.el, due && el('span', 'm-tag m-home-first', M('home.firstWin'), icon('rw_crowns'), `+${crowns}`));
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
