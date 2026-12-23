// The cabinet: four sets of three pieces, what each gives once it is whole, and how far it is to the
// next piece. A missing piece is had for spare ones by a tap on it; with nothing missing the spares go
// for crowns.

import type { MetaDeps } from '../core/metaDeps';
import { SKINS_ECONOMY as E } from '../core/economy/skins';
import { el, text } from '../ui/el';
import type { Cell } from '../ui/GridCell';
import { IconGrid } from '../ui/IconGrid';
import { MetaButton } from '../ui/MetaButton';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { ProgressBar } from '../ui/ProgressBar';
import { sentences } from '../ui/words';
import { hasPiece, isWhole, PIECE_IDS, piecesOf, SET_IDS, setOf, sparePieces } from './skinBook';
import { gift, pieceIcon, pieceName, pieceWhence, setName } from './skinText';
import './skins.css';

export class SetsPage implements MetaPanel {
  private off = (): void => undefined;

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  title(): string {
    return M('skins.sets');
  }

  build(ctx: PanelCtx): void {
    const { hub } = this.deps, skins = hub.registry.get('skins');
    const next = new ProgressBar(0, E.winsPerPiece);
    next.el.setAttribute('aria-label', M('skins.toNext'));
    const shelves = SET_IDS.map((set) => {
      const { stat, pct } = E.sets[set]!, grid = new IconGrid([], (key) => void this.tap(ctx, Number(key)));
      const got = el('span', 'm-skins-got');
      const box = el('section', 'm-skins-set', el('h3', 'm-skins-setName', setName(set)), el('p', 'm-skins-gift', gift(stat, pct)), got, grid.el);
      return { set, box, grid, got };
    });
    const spares = el('p', 'm-hint m-skins-hint');
    const sell = new MetaButton({ label: '', kind: 'gold', icon: 'rw_crowns', onTap: () => {
      const n = skins.spareCrowns();
      if (skins.sellSpares()) return ctx.gain([{ k: 'crowns', n }]);
    } });

    const draw = (): void => {
      const { save } = hub, n = sparePieces(save), crowns = skins.spareCrowns(), done = PIECE_IDS.every((p) => hasPiece(save, p));
      next.set(skins.towards(), E.winsPerPiece);
      for (const { set, box, grid, got } of shelves) {
        const pieces = piecesOf(set), whole = isWhole(save, set);
        grid.set(pieces.map((p) => this.cell(p)));
        text(got, whole ? M('skins.active') : `${pieces.filter((p) => hasPiece(save, p)).length}/${E.setSize}`);
        box.classList.toggle('whole', whole);
      }
      text(spares, sentences(M('skins.spares', { n }), done ? M('skins.sparesSell', { n: E.spareCrowns }) : M('skins.sparesTrade', { n: E.sparesPerPiece })));
      sell.set({ label: M('skins.sell', { n: crowns }) });
      sell.el.classList.toggle('hidden', !crowns);
    };
    draw();
    ctx.body.append(
      el('div', 'm-sec m-skins-next', el('h3', 'm-secTitle', M('skins.toNext')), next.el),
      el('div', 'm-skins-sets', ...shelves.map((s) => s.box)),
      spares,
    );
    ctx.foot.append(sell.el);
    this.off = skins.watch(draw);
  }

  drop(): void {
    this.off();
  }

  private cell(id: number): Cell {
    const { hub } = this.deps, n = hub.save.meta.pieces[id] ?? 0;
    return {
      key: String(id), icon: pieceIcon(id), name: pieceName(id),
      state: n ? 'plain' : 'locked',
      ...(n > 1 ? { n } : {}),
      dot: hub.registry.get('skins').canTrade(id),
    };
  }

  /** A missing piece the spares are enough for is offered for them; any other says what it is. */
  private async tap(ctx: PanelCtx, id: number): Promise<void> {
    const { hub } = this.deps, skins = hub.registry.get('skins'), { stat, pct } = E.sets[setOf(id)]!;
    if (!skins.canTrade(id)) {
      return ctx.info({
        icon: pieceIcon(id), name: pieceName(id), owned: hub.save.meta.pieces[id] ?? 0, source: pieceWhence(),
        text: M('skins.setFor', { set: setName(setOf(id)), gift: gift(stat, pct) }),
      });
    }
    const yes = await ctx.confirm({ title: pieceName(id), text: M('skins.trade', { n: E.sparesPerPiece }), ok: M('skins.tradeOk') });
    if (yes && ctx.alive && skins.trade(id)) void ctx.gain([{ k: 'piece', id, n: 1 }]);
  }
}
