// A building as the board shows it, cut from the board's own atlas (atlasFigure.ts) and fitted into the
// box a MetaIcon would have.

import { figureSvg, fillFigures } from '../../atlasFigure';
import { FRAMES } from '../../../view/atlasPages';
import { el } from './el';

export class BuildingPic {
  readonly el: HTMLElement = el('span', 'm-ico m-city-pic');
  private frame = '';

  constructor(frame: string) {
    this.el.setAttribute('aria-hidden', 'true');
    this.set(frame);
  }

  /** `frame`: its name in the atlas (city/buildingText.ts, frameOf). */
  set(frame: string): void {
    if (frame === this.frame) return;
    this.frame = frame;
    // the longer side fills the box and the other follows: a box of another shape than the frame would
    // show the frame's neighbours on the atlas page
    const f = FRAMES[frame]!.frame;
    this.el.innerHTML = figureSvg(frame, f.w > f.h ? 'wide' : '');
    fillFigures(this.el);
  }
}
