// The battle report (D403): what each of the player's troops did in the match just over. A row a
// troop, a column a deed; a tap on a column puts the rows in its order, and the best of it is marked.
// The columns are headed by pictures, which hold in every language at 360 px; their words are below.

import type { MetaDeps } from '../core/metaDeps';
import { el, fill, tap } from '../ui/el';
import { icon, rewardIcon } from '../ui/MetaIcon';
import type { IconName } from '../ui/iconList';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { rewardName, short } from '../ui/words';
import type { TroopLine } from './TroopTally';
import './rewards.css';

type Deed = Exclude<keyof TroopLine, 'unit'>;
const COLUMNS: readonly { by: Deed; icon: IconName; word: string }[] = [
  { by: 'out', icon: 'nav_units', word: 'rewards.out' },
  { by: 'downs', icon: 'st_dmg', word: 'rewards.downs' },
  { by: 'wreck', icon: 'st_wreck', word: 'rewards.wreck' },
  { by: 'razed', icon: 'st_barracks', word: 'rewards.razed' },
  { by: 'heal', icon: 'st_heal', word: 'rewards.heal' },
];

export class BoardPanel implements MetaPanel {
  /** Kept when the language changes the panel under it. */
  private by: Deed = 'downs';

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  title(): string {
    return M('rewards.board');
  }

  build(ctx: PanelCtx): void {
    const lines = this.deps.hub.registry.get('rewards').board;
    if (!lines.length) {
      ctx.body.append(el('p', 'm-hint m-rewards-hint', M('ui.empty')));
      return;
    }
    // a column nobody did anything in says nothing: a match without a healer has no healing
    const columns = COLUMNS.filter((c) => c.by === 'out' || lines.some((l) => l[c.by] > 0));
    if (!columns.some((c) => c.by === this.by)) this.by = 'out';
    const head = el('div', 'm-rewards-head', el('span', ''));
    const rows = el('ul', 'm-rewards-rows');
    const heads = columns.map((c) => tap('m-rewards-col', () => {
      this.by = c.by;
      ctx.sound('tap');
      draw();
    }, M(c.word), icon(c.icon)));
    head.append(...heads);
    const draw = (): void => {
      heads.forEach((h, i) => h.setAttribute('aria-pressed', String(columns[i]!.by === this.by)));
      const best = Math.max(...lines.map((l) => l[this.by]));
      const order = [...lines].sort((a, b) => b[this.by] - a[this.by] || b.out - a.out || a.unit - b.unit);
      fill(rows, ...order.map((l) => el(
        'li', best > 0 && l[this.by] === best ? 'best' : '',
        el('span', 'm-rewards-who', icon(rewardIcon({ k: 'card', id: l.unit })), el('b', 'm-fitWord', rewardName({ k: 'card', id: l.unit }))),
        ...columns.map((c) => el('span', c.by === this.by ? 'on' : '', l[c.by] ? short(l[c.by]) : '–')),
      )));
    };
    draw();
    const table = el('div', 'm-rewards-board', head, rows);
    table.setAttribute('style', `--n:${columns.length}`);
    ctx.body.append(table, el('div', 'm-rewards-legend', ...columns.map((c) => el('span', '', icon(c.icon), M(c.word)))));
  }
}
