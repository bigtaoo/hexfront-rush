// The tier road: what every small tier gives the first time it is reached, king at the end. Rewards
// are kept as a count, so taking one takes those before it as well (arena.ts takeRoad).

import type { MetaDeps } from '../core/metaDeps';
import { KING, SMALL_TIERS } from '../core/tierTable';
import { el } from '../ui/el';
import type { RowItem } from '../ui/ListRow';
import { MetaButton } from '../ui/MetaButton';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { RowList } from '../ui/RowList';
import { groundName, tierIcon, tierName } from '../ui/tierFace';
import './arena.css';

export class RoadPage implements MetaPanel {
  private off: Array<() => void> = [];
  private list: RowList | null = null;

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  title(): string {
    return M('arena.road');
  }

  build(ctx: PanelCtx): void {
    const { hub } = this.deps, arena = hub.registry.get('arena');
    const take = async (rank?: number): Promise<void> => {
      const got = arena.takeRoad(rank);
      if (got.length) await ctx.gain(got);
    };
    const list = (this.list = new RowList([]));
    const all = new MetaButton({ label: M('ui.claimAll'), kind: 'gold', onTap: () => take() });
    const draw = (): void => {
      const { road, best } = hub.save.meta.arena;
      list.set(Array.from({ length: KING }, (_, i): RowItem => {
        const rank = i + 1, open = rank <= best;
        return {
          key: String(rank), title: tierName(rank), icon: tierIcon(rank), rewards: arena.road(rank),
          ...(rank % SMALL_TIERS ? {} : { sub: M('arena.newGround', { s: groundName(rank) }) }),
          ...(rank <= road ? { state: 'taken' as const } : open ? { button: { label: M('ui.claim'), kind: 'gold' as const, dot: true, onTap: () => take(rank) } } : {}),
        };
      }));
      all.set({ off: best <= road, dot: best > road });
    };
    draw();
    ctx.body.append(el('div', 'm-arena-road', list.el));
    ctx.foot.append(all.el);
    this.off = (['open', 'grant', 'arena'] as const).map((e) => hub.bus.on(e, draw));
  }

  /** The next one to be reached or taken is in sight. */
  shown(): void {
    const row = this.list?.el.querySelectorAll('.m-row')[Math.max(0, this.deps.hub.save.meta.arena.road - 1)];
    row?.scrollIntoView({ block: 'start' });
  }

  drop(): void {
    for (const f of this.off.splice(0)) f();
  }
}
