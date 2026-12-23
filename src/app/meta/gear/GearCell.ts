// A piece of gear in a grid, or the place of a slot with nothing in it. There may be two hundred of them:
// one is drawn once and touched again only where something about it changed.

import type { GearItem } from '../core/metaState';
import { el } from '../ui/el';
import { icon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import { mark } from '../ui/RewardTile';
import { gradeOf, pieceName, slotIcon, slotName } from './gearText';

export interface GearTile {
  key: string;
  slot: number;
  /** None: the empty place of the slot. */
  it?: GearItem | null;
  /** There is something better than this to put on, or this is it. */
  better?: boolean;
  /** Something about it waits: it can be forged, or a roll is not settled. */
  dot?: boolean;
}

const UP = '<svg viewBox="0 0 24 24"><path d="M12 20V6M5 12l7-7 7 7" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export class GearCell {
  readonly el: HTMLButtonElement = el('button', '');
  private drawn = '';

  constructor(private tile: GearTile, onTap: (tile: GearTile) => void) {
    this.el.type = 'button';
    this.el.addEventListener('click', () => onTap(this.tile));
    this.set(tile);
  }

  set(tile: GearTile): void {
    this.tile = tile;
    const { it, slot, better, dot } = tile;
    const says = [slot, it?.id, it?.lv, it?.lock, better, dot].join();
    if (says === this.drawn) return;
    this.drawn = says;
    this.el.className = `m-cell m-gear-cell ${it ? `q${gradeOf(it)}` : 'none'}`;
    this.el.setAttribute('aria-label', [
      it ? pieceName(it) : `${slotName(slot)}, ${M('ui.empty')}`,
      !!it?.lv && M('ui.lv', { n: it.lv }), better && M('gear.better'), it?.lock && M('gear.locked'),
    ].filter(Boolean).join(', '));
    const up = better ? el('i', 'm-gear-up') : null;
    if (up) up.innerHTML = UP;
    this.el.replaceChildren(el(
      'span', 'm-cellPic', icon(slotIcon(slot)),
      !!it?.lv && el('span', 'm-lv', String(it.lv)),
      it?.lock && mark('locked'), up, dot && el('i', 'm-dot'),
    ));
  }
}
