// Shown once to a player from before the meta game: what the stars they hold brought, a row for each
// reason. It is all in the save already (CommanderSystem.welcomeOld); closing the panel says it was seen.

import type { MetaDeps } from '../core/metaDeps';
import { el } from '../ui/el';
import { MetaButton } from '../ui/MetaButton';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { RowList } from '../ui/RowList';
import type { GiftLine } from './GoalPay';

export class WelcomePanel implements MetaPanel {
  /** Kept from the first build on: a change of language builds the panel anew after it was seen. */
  private lines: readonly GiftLine[] | null = null;

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  title(): string {
    return M('commander.hello');
  }

  build(ctx: PanelCtx): void {
    this.lines ??= this.deps.hub.registry.get('commander').welcome() ?? [];
    const rows = this.lines.map(({ why, n, rewards }) => ({ key: why, title: M(`commander.${why}`, { n }), rewards }));
    ctx.body.append(el('p', 'm-prose', M('commander.thanks')), new RowList(rows).el);
    ctx.foot.append(new MetaButton({ label: M('ui.ok'), onTap: () => ctx.close() }).el);
  }

  drop(): void {
    this.deps.hub.registry.get('commander').welcomeSeen();
  }
}
