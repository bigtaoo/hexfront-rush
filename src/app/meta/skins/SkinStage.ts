// The large picture of a castle or a flag with its name, its stars and a line under it. A castle is shown
// as the board shows it, from the very picture the board uses; what lies there is one file with both
// sides' castles in it, of which the player's own is the left one. Without it (no net), the skin's icon.

import { CASTLE_URLS } from '../../../view/castleSkins';
import { BuildingPic } from '../city/BuildingPic';
import { SKINS_ECONOMY as E } from '../core/economy/skins';
import { el, fill, text } from '../ui/el';
import { MetaIcon } from '../ui/MetaIcon';
import { Stars } from '../ui/Stars';
import { CASTLES, type SkinKind } from './skinBook';
import { plainIcon, plainName, skinIcon, skinName } from './skinText';
import './skins.css';

export interface StageOpts {
  kind: SkinKind;
  /** -1: the plain castle, or no flag. */
  id: number;
  stars: number;
  /** What it gives, or where it comes from. */
  sub: string;
  /** The flag that is worn, small beside a castle; -1: none. */
  flag?: number;
}

export class SkinStage {
  private readonly stand = el('div', 'm-stand m-skins-stand');
  private readonly name = el('h3', 'm-heroName');
  private readonly facts = el('div', 'm-facts');
  private readonly sub = el('p', 'm-sub');
  readonly el: HTMLElement = el('div', 'm-hero m-skins-stage', this.stand, el('div', 'm-heroText', this.name, this.facts, this.sub));
  private drawn = '';

  set({ kind, id, stars, sub, flag = -1 }: StageOpts): void {
    const pic = `${kind} ${id} ${flag}`;
    if (pic !== this.drawn) {
      this.drawn = pic;
      fill(this.stand, this.picture(kind, id), flag >= 0 && el('span', 'm-skins-by', new MetaIcon(skinIcon(flag)).el));
    }
    text(this.name, id < 0 ? plainName(kind) : skinName(id));
    text(this.sub, sub);
    fill(this.facts, id >= 0 && new Stars(stars, E.starMax).el);
    this.stand.classList.toggle('unowned', id >= 0 && !stars);
  }

  /** A star gained: it hops, a second one in a row again. */
  hop(): void {
    this.el.classList.remove('up');
    void this.el.offsetWidth;
    this.el.classList.add('up');
  }

  private picture(kind: SkinKind, id: number): HTMLElement {
    if (id < 0) return kind === 'castle' ? new BuildingPic('castle', 1).el : new MetaIcon(plainIcon(kind)).el;
    const url = CASTLE_URLS[CASTLES[id] ?? ''];
    if (!url) return new MetaIcon(skinIcon(id)).el;
    const img = el('img'), box = el('span', 'm-ico m-skins-castle', img);
    img.decoding = 'async';
    img.draggable = false;
    img.alt = '';
    img.addEventListener('error', () => box.replaceWith(new MetaIcon(skinIcon(id)).el), { once: true });
    img.src = url;
    return box;
  }
}
