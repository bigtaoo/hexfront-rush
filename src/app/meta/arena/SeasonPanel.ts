// The season that ended: the highest tier of it, what that pays, and where the new one begins. Comes
// up by itself once (arena.ts greets); left without taking, the reward waits on the arena's page.
// Opened with `told` it is about an earlier one, whose reward was given while the player was away (D552):
// the same list, and nothing to take.

import type { MetaDeps } from '../core/metaDeps';
import type { Reward } from '../core/reward';
import { el } from '../ui/el';
import { HeroHead } from '../ui/HeroHead';
import { MetaButton } from '../ui/MetaButton';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { RewardRow } from '../ui/RewardRow';
import { tierIcon, tierName } from '../ui/tierFace';
import './arena.css';

/** What the panel is opened with (PanelCtx.open's `arg`); nothing: the reward that waits. */
export interface SeasonArg {
  told?: boolean;
}

export class SeasonPanel implements MetaPanel {
  /** What it was about: a change of language after the taking still finds it. */
  private end: { peak: number; pay: readonly Reward[] } | null = null;

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  title(): string {
    return M('arena.seasonEnd');
  }

  build(ctx: PanelCtx, arg?: unknown): void {
    const arena = this.deps.hub.registry.get('arena'), a = this.deps.hub.save.meta.arena;
    const told = (arg as SeasonArg | undefined)?.told === true;
    if (told) this.end ??= { peak: Math.max(0, a.told), pay: a.told < 0 ? [] : arena.seasonPay(a.told) };
    else this.end ??= { peak: Math.max(0, a.owed), pay: arena.owed() };
    if (told) arena.toldSeen();
    else arena.seasonSeen();
    const { peak, pay } = this.end;
    ctx.body.append(
      new HeroHead({ icon: tierIcon(peak), name: M('arena.seasonBest', { s: tierName(peak) }) }).el,
      el('div', 'm-arena-pay', new RewardRow(pay).el),
      el('p', 'm-arena-says', told ? M('arena.seasonPaid') : M('arena.seasonNow', { s: tierName(a.rank) })),
    );
    if (told) {
      ctx.foot.append(new MetaButton({ label: M('ui.ok'), onTap: () => ctx.close() }).el);
      return;
    }
    ctx.foot.append(new MetaButton({
      label: M('ui.claim'), kind: 'gold',
      onTap: async () => {
        const got = arena.takeSeason();
        ctx.close();
        if (got.length) await ctx.gain(got);
      },
    }).el);
  }
}
