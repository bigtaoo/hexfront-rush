// The nests: eggs are laid in, wait their hours and hatch. On top stands what came out last, or how
// many eggs there are; below the nests, what an egg can turn out to be and where eggs come from.

import { MOUNTS_ECONOMY as E } from '../core/economy/mounts';
import type { MetaDeps } from '../core/metaDeps';
import { CurrencyPill } from '../ui/CurrencyPill';
import { el, fill, text } from '../ui/el';
import { MetaButton } from '../ui/MetaButton';
import { icon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { bonusOf } from './bonus';
import { eggIcon, eggName, gifts, gradeRarity, mountIcon, mountTitle } from './mountText';
import { NestRow, type NestAct } from './NestRow';
import type { Mount } from './Stable';
import './mounts.css';

const TICK_MS = 1000;

export class NestPanel implements MetaPanel {
  private off: Array<() => void> = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private ctx!: PanelCtx;
  private rows: NestRow[] = [];
  private gems!: CurrencyPill;
  private stage!: HTMLElement;
  private heading!: HTMLElement;
  private note!: HTMLElement;
  private gives!: HTMLElement;
  /** What came out while this is up. */
  private out: Mount | null = null;

  constructor(private readonly deps: Pick<MetaDeps, 'hub' | 'ads'>) {}

  title(): string {
    return M('mounts.nests');
  }

  build(ctx: PanelCtx): void {
    const { hub } = this.deps;
    this.ctx = ctx;
    this.out = null;
    hub.registry.get('mounts').begin();
    this.gems = new CurrencyPill('rw_gems', 0, M('ui.good.gems'));
    this.stage = el('div', 'm-stand');
    this.heading = el('h3', 'm-heroName');
    this.note = el('p', 'm-hint');
    this.gives = el('div', 'm-mounts-gifts');
    const words = el('div', 'm-heroText', this.heading, this.gives, this.note);
    words.setAttribute('aria-live', 'polite');
    this.rows = E.nestAt.map((_, i) => new NestRow(i, (what, at) => this.act(what, at)));
    ctx.head.append(this.gems.el);
    ctx.body.append(el('div', 'm-hero m-mounts-out', this.stage, words), el('div', 'm-sec m-mounts-nests', ...this.rows.map((r) => r.el)), NestPanel.odds());
    if (hub.gate.open('exped')) ctx.foot.append(new MetaButton({ label: M('ui.sys.exped'), kind: 'wood', onTap: () => ctx.open('exped') }).el);
    this.show();
    this.draw();
    const { bus } = hub, draw = (): void => this.draw();
    const again = (): void => {
      this.out = null; // another save may have come in
      this.show();
      this.draw();
    };
    this.off = [bus.on('open', again), bus.on('level', draw), bus.on('grant', draw), bus.on('spend', draw), bus.on('hatched', draw)];
    this.timer = setInterval(draw, TICK_MS);
  }

  drop(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    for (const stop of this.off.splice(0)) stop();
  }

  private draw(): void {
    const { hub, ads } = this.deps, mounts = hub.registry.get('mounts'), gems = hub.wallet.count('gems'), { eggs } = hub.save.meta;
    this.gems.set(gems);
    for (const nest of mounts.nests()) {
      const price = mounts.price(nest.i);
      this.rows[nest.i]!.set({ nest, eggs, price, lacking: gems < price, ad: mounts.offer(nest.i, ads) });
    }
    if (!this.out) text(this.heading, M('mounts.eggs', { n: eggs }));
  }

  private act(what: NestAct, i: number): void {
    const { hub, ads } = this.deps, { ctx } = this, mounts = hub.registry.get('mounts');
    if (what === 'rush') return mounts.rush(i, ads, () => this.draw());
    if (what === 'hatch') {
      const got = mounts.hatch(i);
      if (!got) return this.refuse(M('mounts.full'), 'in_mounts');
      ctx.sound('build');
      this.out = got.mount;
      this.show();
      return;
    }
    if (what === 'pay') {
      if (!mounts.pay(i)) return this.refuse(M('ui.lacking', { name: M('ui.good.gems') }), 'rw_gems');
      return ctx.sound('tap');
    }
    if (!mounts.lay(i)) return this.refuse(M('mounts.source'), 'rw_egg');
    ctx.sound('tap');
  }

  private refuse(why: string, pic: 'in_mounts' | 'rw_gems' | 'rw_egg'): void {
    this.ctx.sound('error');
    this.ctx.toast(why, pic);
    this.draw();
  }

  /** The stage: the mount that just came out, or an egg and where more come from. */
  private show(): void {
    const { out, stage } = this;
    stage.className = `m-stand${out ? ` q${gradeRarity(out.grade)}` : ''}`;
    fill(stage, icon(out ? mountIcon(out.id) : 'egg_common'));
    fill(this.gives, ...(out ? gifts(bonusOf(out), true) : []));
    text(this.note, out ? M('mounts.out') : M('mounts.source'));
    if (!out) return;
    text(this.heading, mountTitle(out));
    void stage.offsetWidth; // so that a second one in a row hops again
    stage.classList.add('hop');
  }

  /** What an egg can turn out to be as it is laid. */
  private static odds(): HTMLElement {
    const row = ({ hours, grade, odds }: (typeof E.eggs)[number], i: number): HTMLElement =>
      el('div', '', el('dt', '', icon(eggIcon(i)), el('span', '', eggName(i))), el('dd', '', M('mounts.eggRow', { h: hours, n: grade, p: odds })));
    return el('div', 'm-sec', el('h3', 'm-secTitle', M('mounts.odds')), el('dl', 'm-stats m-mounts-odds', ...E.eggs.map(row)));
  }
}
