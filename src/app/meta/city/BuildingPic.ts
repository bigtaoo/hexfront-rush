// A building as the board shows it, cut from the board's own atlas (atlasFigure.ts) and fitted into the
// box a MetaIcon would have. The barracks is the one the player really starts with: its rarity is
// drawn, so a milestone changes the picture too.

import { figureSvg, fillFigures } from '../../atlasFigure';
import { FRAMES } from '../../../view/atlasPages';
import type { Building } from '../core/metaState';
import { el } from '../ui/el';
import { gainOf } from './gains';

/** The atlas frame of `b` at level `lv`. */
export const frameOf = (b: Building, lv: number): string => (b === 'castle' ? 'base_blue' : b === 'barracks' ? `barracks${Math.max(0, gainOf(b, lv).step) + 1}_blue` : `${b}_blue`);

export class BuildingPic {
  readonly el: HTMLElement = el('span', 'm-ico m-city-pic');
  private frame = '';

  constructor(b: Building, lv: number) {
    this.el.setAttribute('aria-hidden', 'true');
    this.set(b, lv);
  }

  set(b: Building, lv: number): void {
    const frame = frameOf(b, lv);
    if (frame === this.frame) return;
    this.frame = frame;
    // the longer side fills the box and the other follows: a box of another shape than the frame would
    // show the frame's neighbours on the atlas page
    const f = FRAMES[frame]!.frame;
    this.el.innerHTML = figureSvg(frame, f.w > f.h ? 'wide' : '');
    fillFigures(this.el);
  }
}
