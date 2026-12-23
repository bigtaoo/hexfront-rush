// The affixes of a piece on a card of their own, so that two can stand beside each other: this one and the
// one worn, the old ones and the new. A row may be tapped where affixes can be held on to.

import { el, fill, tap } from '../ui/el';
import { icon, rewardIcon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import { mark } from '../ui/RewardTile';
import type { Affix } from './affixes';
import { gainRow } from './gearText';

export interface AffixCardOpts {
  title: string;
  rows: readonly Affix[];
  /** The player's power with these, under the title. */
  power?: number;
  /** The better of the two that stand here. */
  best?: boolean;
  /** Two cards share a phone's width: a troop is its picture there, since names like "Steinkoloss" would
   *  break. The words stay for a screen reader. What the buildings get has no picture a player knows: its
   *  words go on a line of their own, under the number. */
  small?: boolean;
  /** Places held on to; with `onHold` a tap on a row changes that. */
  held?: ReadonlySet<number>;
  onHold?: (at: number) => void;
}

export class AffixCard {
  readonly el: HTMLElement = el('section', 'm-gear-card');

  constructor(o: AffixCardOpts) {
    this.set(o);
  }

  set(o: AffixCardOpts): void {
    this.el.className = `m-gear-card${o.best ? ' best' : ''}`;
    fill(
      this.el,
      el('h4', '', o.title),
      o.power !== undefined && el('p', 'm-gear-power', icon('st_power'), el('b', '', String(o.power))),
      ...o.rows.map((a, at) => this.row(a, at, o)),
      !o.rows.length && el('p', 'm-hint', M('gear.plain')),
    );
  }

  private row(a: Affix, at: number, { held, onHold, small }: AffixCardOpts): HTMLElement {
    const { label, icon: ico, value } = gainRow(a), on = !!held?.has(at);
    const cls = `m-gear-affix${a.double ? ' double' : ''}${on ? ' held' : ''}`;
    const kids = [icon(ico), el('span', '', label), el('b', '', value)];
    if (small && a.unit !== undefined) {
      const row = el('div', `${cls} pic`, icon(rewardIcon({ k: 'card', id: a.unit })), icon(ico), el('b', '', value));
      row.setAttribute('role', 'img');
      row.setAttribute('aria-label', `${label} ${value}`);
      return row;
    }
    if (!onHold) return el('div', small ? `${cls} under` : cls, ...kids);
    const lock = el('i', 'm-gear-hold', mark('locked'));
    const b = tap(`${cls} m-tapOn`, () => onHold(at), `${label} ${value}, ${M('gear.hold')}`, ...kids, lock);
    b.setAttribute('aria-pressed', String(on));
    return b;
  }
}
