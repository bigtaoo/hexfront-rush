// The odds, in full, as the shops of most countries ask for them: how often each rarity comes, how often
// each thing in it, how many a pull gives, and what the guarantee does. Every number is worked out of
// the pool that is pulled from, so there is no second table to forget.

import type { MetaDeps } from '../core/metaDeps';
import { el } from '../ui/el';
import { icon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { percent } from '../ui/percent';
import type { Lot, Pool } from '../core/poolType';
import { lotName, prizeIcon, prizeName } from './pullFace';
import { chance, realShare } from './roll';

/** A chance as a percent, in full: 0.1833 is 18.33%. */
export const odds = (share: number): string => percent(share * 100, { digits: 2 });

export class OddsPanel implements MetaPanel {
  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  title(): string {
    return M('recruit.odds');
  }

  /** `arg`: the pool's id; the first open one's without. */
  build(ctx: PanelCtx, arg?: unknown): void {
    const open = this.deps.hub.registry.get('recruit').pools(), pool = open.find((p) => p.id === arg) ?? open[0];
    if (!pool) return void ctx.body.append(el('p', 'm-none', M('ui.soon')));
    const vars = { n: pool.pity, p: odds(realShare(pool)) };
    ctx.body.append(
      ...pool.lots.map((lot) => this.lot(pool, lot)),
      el('ul', 'm-recruit-rules', ...pool.words.rules.map((key) => el('li', '', M(key, vars)))),
    );
  }

  /** A rarity and what is in it, each as likely as the next. */
  private lot(pool: Pool, lot: Lot): HTMLElement {
    const share = chance(pool, lot), each = odds(share / lot.prizes.length);
    return el(
      'section', `m-recruit-lot q${lot.rarity}`,
      el('h3', '', el('span', '', lotName(lot)), el('b', '', odds(share))),
      el('ul', '', ...lot.prizes.map((p) => el('li', '', icon(prizeIcon(p)), el('span', '', prizeName(p)), el('b', '', `×${p.give.n}`), el('i', '', each)))),
    );
  }
}
