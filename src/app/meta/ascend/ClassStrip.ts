// The class bonuses on the troops' page (units/UnitsPage.ts): what each class has now, and how many of its
// troops have come to the level that brings the next step. A tap names the troops and says it in words.

import { ASCEND_ECONOMY } from '../core/economy/ascend';
import type { MetaHub } from '../core/metaHub';
import { i18n } from '../../../shared/i18n';
import { el, tap, text } from '../ui/el';
import { icon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import type { PanelCtx } from '../ui/panel';
import { ProgressBar } from '../ui/ProgressBar';
import { percent } from '../ui/percent';
import { rewardName } from '../ui/words';
import { CLASS_IDS, membersOf, type ClassId } from './classes';
import './ascend.css';

export class ClassStrip {
  readonly el: HTMLElement;
  private readonly chips: ReadonlyArray<{ c: ClassId; pct: HTMLElement; bar: ProgressBar }>;

  constructor(private readonly hub: MetaHub, private readonly ctx: Pick<PanelCtx, 'info'>) {
    const parts = CLASS_IDS.map((c) => {
      const pct = el('b', 'm-ascend-pct'), bar = new ProgressBar(0, 1);
      const words = el('span', 'm-ascend-class', el('span', 'm-ascend-className', M(`ascend.c.${c}`)), pct);
      return { c, pct, bar, el: tap('m-tapOn m-ascend-chip', () => this.tell(c), '', icon(`cls_${c}`), words, bar.el) };
    });
    this.chips = parts;
    const { at, pct } = ASCEND_ECONOMY;
    this.el = el(
      'div', 'm-sec m-ascend',
      el('h3', 'm-secTitle', M('ascend.classes')),
      el('div', 'm-ascend-chips', ...parts.map((p) => p.el)),
      el('p', 'm-hint m-ascend-says', M('ascend.classHint', { lv: at.join(' / '), p: pct.map((n) => percent(n, { plus: true })).join(' / ') })),
    );
    this.draw();
  }

  draw(): void {
    const open = this.hub.gate.open('ascend');
    this.el.hidden = !open;
    if (!open) return;
    for (const { c, pct, bar } of this.chips) {
      const now = this.hub.registry.get('ascend').classState(c);
      text(pct, percent(now.pct, { plus: now.pct > 0 }));
      if (now.next) bar.set(now.next.have, now.of);
      else bar.set(1, 1, M('ui.max'));
    }
  }

  private tell(c: ClassId): void {
    const { pct, next, of } = this.hub.registry.get('ascend').classState(c);
    const who = membersOf(c).map((u) => rewardName({ k: 'card', id: u })).join(['zh', 'ja'].includes(i18n.lang) ? '、' : ', ');
    const says = next ? M('ascend.classNext', { who, have: next.have, of, lv: next.at, p: percent(next.pct, { plus: true }) }) : M('ascend.classFull', { who, p: percent(pct, { plus: true }) });
    this.ctx.info({ icon: `cls_${c}`, name: M(`ascend.c.${c}`), text: says });
  }
}
