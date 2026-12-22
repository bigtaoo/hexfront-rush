// A player's portrait in its frame, on the matching and the versus screen. The frame is the picture
// drawn for it where there is one, else a rim in the frame's metal. The rival wears a troop's face,
// always the same one for the same name.

import { figureSvg, fillFigures } from '../../atlasFigure';
import { UNIT_KEYS } from '../../../sim/rules';
import { el, fill } from '../ui/el';
import type { IconName } from '../ui/iconList';
import { icon, iconUrl } from '../ui/MetaIcon';
import { RivalNames } from './RivalNames';

export class Face {
  readonly el = el('span', 'm-arena-face');
  private readonly inner = el('span', 'm-arena-head');
  private readonly rim = el('span', 'm-arena-rim');

  constructor() {
    this.el.setAttribute('aria-hidden', 'true');
    this.el.append(this.inner, this.rim);
  }

  /** The player: the portrait of the top bar. */
  me(frame: number): this {
    fill(this.inner, icon('avatar'));
    return this.framed(frame);
  }

  rival(name: string, frame: number): this {
    this.inner.innerHTML = figureSvg(`${UNIT_KEYS[RivalNames.id(name) % UNIT_KEYS.length]!}_red`);
    fillFigures(this.inner);
    return this.framed(frame);
  }

  /** Frame ids count from 1, the pictures from 0 (iconList.ts rw_frame); 0 is the plain one. */
  private framed(frame: number): this {
    const art = `rw_frame_${frame - 1}` as IconName, drawn = frame > 0 && iconUrl(art) !== '';
    this.el.className = `m-arena-face f${frame}${drawn ? ' drawn' : ''}`;
    fill(this.rim, drawn && icon(art));
    return this;
  }
}
