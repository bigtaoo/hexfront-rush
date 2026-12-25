// The month's leaderboard, read when it is opened. Only reached where the platform has one the game
// can draw itself (RatingBoard.ts `ready`).

import { T } from '../../../shared/i18n';
import type { MetaDeps } from '../core/metaDeps';
import { el } from '../ui/el';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { RowList } from '../ui/RowList';
import type { BoardRow } from './RatingBoard';
import { tierIcon, tierName } from '../ui/tierFace';
import './arena.css';

export class BoardPage implements MetaPanel {
  /** Kept through a change of language: the board is not read twice. */
  private rows: Promise<BoardRow[] | null> | null = null;

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  title(): string {
    return M('arena.board');
  }

  build(ctx: PanelCtx): void {
    const { hub } = this.deps, arena = hub.registry.get('arena'), a = hub.save.meta.arena;
    this.rows ??= arena.board?.rows() ?? Promise.resolve(null);
    const mine = new RowList([{
      key: 'me', state: 'me', icon: tierIcon(a.rank), title: tierName(a.rank), right: M('arena.points', { n: arena.rating }),
    }]);
    const place = el('div', '', el('p', 'm-none', M('arena.reading')));
    ctx.body.append(mine.el, place);
    void this.rows.then((rows) => {
      if (!ctx.alive || !place.isConnected) return;
      place.replaceChildren(rows ? new RowList(rows.map((r, i) => ({
        key: String(i), rank: r.rank, title: r.name || T('boardAnon'), right: M('arena.points', { n: r.points }),
      })), M('arena.boardEmpty')).el : el('p', 'm-none', M('ui.failed')));
    });
  }
}
