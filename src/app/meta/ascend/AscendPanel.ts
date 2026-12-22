// A breakthrough made: the troop hops, its new star is stamped on, and what its trait does now stands under
// it, with the power it brought.

import { UNIT_KEYS } from '../../../sim/rules';
import type { MetaDeps } from '../core/metaDeps';
import { CompareBlock, type CompareRow } from '../ui/CompareBlock';
import { el } from '../ui/el';
import { HeroHead } from '../ui/HeroHead';
import { MetaButton } from '../ui/MetaButton';
import { rewardIcon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { rewardName, rewardRarity } from '../ui/words';
import { TIERS } from './ascend';
import { TraitText } from './traitText';
import './ascend.css';

/** What the panel is told: which troop, and the power before. */
export interface AscendMade {
  u: number;
  power: number;
}

export class AscendPanel implements MetaPanel {
  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  build(ctx: PanelCtx, arg?: unknown): void {
    const { hub } = this.deps, made = (arg ?? {}) as Partial<AscendMade>, u = UNIT_KEYS[made.u ?? 0] ? made.u ?? 0 : 0;
    const card = { k: 'card' as const, id: u }, trait = new TraitText(UNIT_KEYS[u]!), n = hub.registry.get('ascend').done(u), power = hub.power();
    const hero = new HeroHead({ icon: rewardIcon(card), name: rewardName(card), rarity: rewardRarity(card) ?? undefined, stars: { n, max: TIERS } });
    const rows: CompareRow[] = [
      ...(n && trait.value(n) ? [{ label: trait.name() || M('ui.sys.ascend'), now: n > 1 ? trait.value(n - 1) : '–', after: trait.value(n) }] : []),
      { label: M('ui.power'), icon: 'st_power' as const, now: String(made.power ?? power), after: String(power) },
    ];
    ctx.body.append(el(
      'div', `m-split m-ascend-made n${n}`,
      hero.el,
      el('div', 'm-sec', new CompareBlock(rows).el, n > 0 && el('p', 'm-hint m-ascend-says', trait.says(n))),
    ));
    ctx.foot.append(new MetaButton({ label: M('ui.ok'), onTap: () => ctx.close() }).el);
  }
}
