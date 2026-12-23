// Taking many pieces apart at once: the grades to clear out, how many pieces that is and what they come to.
// Folded away until it is asked for. It asks before anything goes.

import { GEAR_ECONOMY as E } from '../core/economy/gear';
import type { MetaHub } from '../core/metaHub';
import type { GearItem } from '../core/metaState';
import { el, fill, tap } from '../ui/el';
import { icon, rewardIcon } from '../ui/MetaIcon';
import { MetaButton } from '../ui/MetaButton';
import { M } from '../ui/MetaLang';
import type { PanelCtx } from '../ui/panel';
import { rarityName, short, type Rarity } from '../ui/words';

const GRADES = E.salvage.map((_, i) => i as Rarity);

export class SalvageBar {
  readonly el: HTMLElement = el('div', 'm-gear-salvage hidden');
  private readonly picks = el('div', 'm-gear-picks');
  private readonly comes = el('p', 'm-line m-gear-comes');
  private readonly go: MetaButton;
  /** The ordinary ones to begin with: whoever clears out begins there. */
  private readonly on = new Set<Rarity>([0]);

  constructor(private readonly hub: MetaHub, private readonly ctx: PanelCtx) {
    this.go = new MetaButton({ label: '', kind: 'wood', size: 's', onTap: () => this.run() });
    this.el.append(this.picks, el('div', 'm-line', this.comes, this.go.el), el('p', 'm-hint', M('gear.spared')));
  }

  get shown(): boolean {
    return !this.el.classList.contains('hidden');
  }
  show(on: boolean): void {
    this.el.classList.toggle('hidden', !on);
    this.draw();
  }

  private get salvage() {
    return this.hub.registry.get('gear').salvage;
  }
  private chosen(): GearItem[] {
    return GRADES.filter((g) => this.on.has(g)).flatMap((g) => this.salvage.spare(g));
  }

  draw(): void {
    if (!this.shown) return;
    const focus = this.picks.contains(document.activeElement) ? [...this.picks.children].indexOf(document.activeElement!) : -1;
    fill(this.picks, ...GRADES.map((g) => {
      const n = this.salvage.spare(g).length, on = this.on.has(g);
      const b = tap(`m-tapOn m-gear-pick q${g}${on ? ' on' : ''}${n ? '' : ' none'}`, () => this.flip(g), '', el('span', 'fit1', rarityName(g)), el('b', '', String(n)));
      b.setAttribute('aria-pressed', String(on));
      return b;
    }));
    if (focus >= 0) (this.picks.children[focus] as HTMLElement).focus();
    const items = this.chosen();
    fill(this.comes, ...this.salvage.value(items).map((r) => el('span', 'm-gear-gets', icon(rewardIcon(r)), el('b', '', `+${short(r.n)}`))));
    this.go.set({ label: `${M('gear.salvage')} (${items.length})`, off: !items.length || !this.hub.gate.open('gear') });
  }

  private flip(g: Rarity): void {
    if (!this.on.delete(g)) this.on.add(g);
    this.draw();
  }

  private async run(): Promise<void> {
    const items = this.chosen(), { ctx } = this;
    const yes = await ctx.confirm({ title: M('gear.salvage'), text: M('gear.salvageMany', { n: items.length }), ok: M('gear.salvage') });
    if (!yes || !ctx.alive) return;
    const got = this.salvage.take(items.map((it) => it.uid));
    ctx.sound(got.length ? 'build' : 'error');
    if (got.length) await ctx.gain(got);
  }
}
