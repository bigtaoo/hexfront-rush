// The two of them side by side before the match: name, frame, commander, tier and power, the ground
// they meet on, and that leaving counts. "Start" sets the match out against exactly this rival.

import type { MetaDeps } from '../core/metaDeps';
import type { MetaRival } from '../core/metaRival';
import { nextBig } from '../core/tierTable';
import { commanderLevel } from '../core/economy/commander';
import { T } from '../../../shared/i18n';
import { el } from '../ui/el';
import { Face } from '../ui/Face';
import { MetaButton } from '../ui/MetaButton';
import { icon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { short } from '../ui/words';
import { GroundTile } from './GroundTile';
import { bigOf } from './Ladder';
import { RivalFace } from './RivalFace';
import { groundName, tierIcon, tierName } from './tierFace';
import './arena.css';

/** Two powers nearer to each other than this are even: at one power the
 *  styles are not equally strong either (RivalMaker.ts). */
const EVEN = 0.05;

export class VersusPanel implements MetaPanel {
  constructor(private readonly deps: Pick<MetaDeps, 'hub' | 'launch'>) {}

  title(): string {
    const { arena } = this.deps.hub.save.meta;
    return arena.promo ? M('arena.promo') : M('ui.sys.arena');
  }

  build(ctx: PanelCtx, arg?: unknown): void {
    const { hub, launch } = this.deps, { meta } = hub.save, a = meta.arena;
    const rival = (arg as MetaRival | undefined) ?? hub.registry.get('arena').rival();
    const mine = hub.power();
    ctx.body.append(
      el(
        'div', 'm-arena-vs',
        this.side('me', new Face().me(meta.frame), T('you'), commanderLevel(meta.xp), a.rank, mine),
        el('b', 'm-arena-v', 'VS'),
        this.side('foe', new RivalFace().rival(rival.name, rival.frame), rival.name, rival.commander, rival.tier, rival.power),
      ),
      this.odds(rival.power / mine - 1),
      el('div', 'm-arena-ground', new GroundTile(bigOf(a.rank)).el, el(
        'div', '', el('b', '', groundName(a.rank)),
        el('small', '', a.promo ? M('arena.due', { s: tierName(nextBig(a.rank).rank) }) : M('arena.leaveLoses')),
      )),
    );
    ctx.foot.append(new MetaButton({ label: M('arena.start'), onTap: () => launch.meta({ kind: 'arena' }, rival) }).el);
  }

  /** Who has the edge, by how far the other's power is over this one's. */
  private odds(over: number): HTMLElement {
    const [cls, says] = Math.abs(over) <= EVEN ? (['', 'arena.oddsEven'] as const) : over < 0 ? (['up', 'arena.oddsUp'] as const) : (['down', 'arena.oddsDown'] as const);
    return el('p', `m-arena-odds ${cls}`, M(says));
  }

  private side(cls: string, face: Face, name: string, lv: number, rank: number, power: number): HTMLElement {
    return el(
      'div', `m-arena-side ${cls}`, face.el, el('b', 'm-arena-name', name),
      el('small', '', M('ui.lv', { n: lv })),
      el('span', 'm-arena-tier', icon(tierIcon(rank), 's'), tierName(rank)),
      el('span', 'm-arena-might', icon('st_power', 's'), short(power)),
    );
  }
}
