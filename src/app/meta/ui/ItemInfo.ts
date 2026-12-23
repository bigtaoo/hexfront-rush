// The small card about a thing: what it is, how many there are, where more come from.

import { el } from './el';
import { HeroHead } from './HeroHead';
import { MetaButton } from './MetaButton';
import { M } from './MetaLang';
import type { InfoOpts, MetaPanel, PanelCtx } from './panel';
import { StatTable } from './StatTable';
import { short } from './words';

export class ItemInfo implements MetaPanel {
  constructor(private readonly what: () => InfoOpts) {}

  title(): string {
    return this.what().name;
  }

  build(ctx: PanelCtx): void {
    const o = this.what();
    ctx.body.append(new HeroHead({ icon: o.icon, name: o.name, rarity: o.rarity }).el);
    if (o.text) ctx.body.append(el('p', 'm-prose', o.text));
    if (o.owned !== undefined) ctx.body.append(el('p', 'm-owned', M('ui.owned', { n: short(o.owned) })));
    if (o.source) ctx.body.append(new StatTable([{ label: M('ui.source'), value: o.source }]).el);
    if (!o.onSource) return;
    const go = (): void => {
      ctx.close();
      o.onSource!();
    };
    ctx.foot.append(new MetaButton({ label: M('ui.go'), onTap: go }).el);
  }
}
