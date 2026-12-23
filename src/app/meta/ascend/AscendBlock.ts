// The breakthrough on a troop's panel (units/UnitPanel.ts): its trait in a sentence, what the three
// breakthroughs make of it, the cards towards the next one, and the button beside the upgrade. It is not
// there at all while breakthroughs are not open.

import { UNIT_KEYS } from '../../../sim/rules';
import { ASCEND_ECONOMY } from '../core/economy/ascend';
import type { MetaHub } from '../core/metaHub';
import { el, fill, text } from '../ui/el';
import type { HeroOpts } from '../ui/HeroHead';
import { LevelBadge } from '../ui/LevelBadge';
import { MetaButton } from '../ui/MetaButton';
import { icon, rewardIcon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import type { PanelCtx } from '../ui/panel';
import { ProgressBar } from '../ui/ProgressBar';
import { mark } from '../ui/RewardTile';
import { rewardName, rewardRarity } from '../ui/words';
import { AscendSystem, TIERS } from './ascend';
import type { AscendMade } from './AscendPanel';
import { TraitText } from './traitText';
import './ascend.css';

export class AscendBlock {
  readonly el: HTMLElement;
  /** For the panel's foot. */
  readonly button: MetaButton;
  private readonly trait: TraitText;
  private readonly name = el('h3', 'm-secTitle');
  private readonly says = el('p', 'm-hint m-ascend-says');
  private readonly rows: ReadonlyArray<{ el: HTMLElement; value: HTMLElement; tick: HTMLElement }>;
  private readonly cards = new ProgressBar(0, 1);
  private readonly need: HTMLElement;
  private readonly spare = el('p', 'm-hint m-ascend-says');
  private readonly power = el('p', 'm-ascend-power');

  constructor(private readonly hub: MetaHub, private readonly ctx: PanelCtx, private readonly u: number) {
    this.trait = new TraitText(UNIT_KEYS[u]!);
    this.rows = ASCEND_ECONOMY.at.map((at) => {
      const value = el('b'), tick = mark('taken');
      return { value, tick, el: el('li', 'm-ascend-tier', new LevelBadge(at).el, value, tick) };
    });
    this.cards.el.setAttribute('aria-label', M('ui.good.breakcard'));
    const more = new MetaButton({ label: M('ui.more'), kind: 'wood', size: 's', onTap: () => this.whence() });
    this.need = el('div', 'm-ascend-cards', icon(rewardIcon(this.card), 's'), this.cards.el, more.el);
    this.button = new MetaButton({ label: M('ui.sys.ascend'), onTap: () => this.press() });
    this.el = el('div', 'm-sec m-ascend', this.name, this.says, el('ol', 'm-ascend-tiers', ...this.rows.map((r) => r.el)), this.need, this.spare, this.power);
    this.draw();
  }

  private get card() {
    return { k: 'breakcard' as const, id: this.u };
  }

  private get open(): boolean {
    return this.hub.gate.open('ascend');
  }

  /** The stars in the panel's head. */
  stars(): HeroOpts['stars'] {
    return this.open ? { n: this.hub.registry.get('ascend').done(this.u), max: TIERS } : undefined;
  }

  draw(): void {
    const { hub, u, open } = this;
    this.el.hidden = !open;
    if (!open) return void (this.button.el.hidden = true);
    const ascend = hub.registry.get('ascend'), done = ascend.done(u), step = ascend.next(u), grown = ascend.grown(u);
    text(this.name, this.trait.name() || M('ui.sys.ascend'));
    text(this.says, this.trait.says(Math.max(1, done)));
    this.rows.forEach((r, i) => {
      text(r.value, this.trait.value(i + 1));
      r.el.classList.toggle('on', i < done);
      r.el.classList.toggle('next', i === done);
      r.tick.classList.toggle('off', i >= done);
    });
    this.need.hidden = !step;
    text(this.spare, step ? '' : M('ascend.spare', { n: ascend.spare(u) }));
    if (step) this.cards.set(hub.wallet.count('breakcard', u), step.cards);
    const gain = step ? this.gain(done + 1) : null;
    this.power.hidden = !gain;
    if (gain) fill(this.power, icon('st_power', 's'), M('ui.sys.ascend'), el('b', '', `+${gain}`));
    this.button.el.hidden = !step;
    this.button.set({
      kind: grown ? 'gold' : 'wood',
      price: step && { icon: 'rw_crowns', n: step.crowns, lacking: hub.wallet.count('crowns') < step.crowns },
      dot: ascend.ready(u),
    });
  }

  /** The power breakthrough `n` would add. */
  private gain(n: number): number {
    const { hub, u } = this;
    return hub.power(hub.trial((meta) => void (meta.ascend[u] = AscendSystem.bits(n)))) - hub.power();
  }

  private press(): void {
    const { hub, ctx, u } = this, ascend = hub.registry.get('ascend'), step = ascend.next(u), power = hub.power();
    if (!step) return;
    if (ascend.ascend(u)) {
      ctx.sound('legend');
      return ctx.open('ascend', { u, power } satisfies AscendMade);
    }
    ctx.sound('error');
    const short = step.cards - hub.wallet.count('breakcard', u);
    if (!ascend.grown(u)) ctx.toast(M('ascend.need', { n: step.at }), rewardIcon({ k: 'card', id: u }));
    else if (short > 0) ctx.toast(M('ascend.short', { n: short }), rewardIcon(this.card));
    else ctx.toast(M('ui.lacking', { name: M('ui.good.crowns') }), 'rw_crowns');
  }

  /** Where the cards come from: the elite stages, whose way in is on the adventure page. */
  private whence(): void {
    const { hub, ctx, card, u } = this;
    ctx.info({
      icon: rewardIcon(card),
      name: `${rewardName({ k: 'card', id: u })}: ${rewardName(card)}`,
      rarity: rewardRarity(card) ?? undefined,
      text: M('ascend.source'),
      owned: hub.wallet.count('breakcard', u),
      onSource: hub.gate.open('elite') ? () => ctx.open('home.adventure') : undefined,
    });
  }
}
