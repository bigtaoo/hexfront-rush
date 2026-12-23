// The player's portrait in the frame worn: over every page, in the commander's panel, in the arena. The
// frame is the picture drawn for it where there is one, else a plain rim.

import { el, fill } from './el';
import type { IconName } from './iconList';
import { icon, iconUrl } from './MetaIcon';

export class Face {
  readonly el = el('span', 'm-portrait');
  protected readonly inner = el('span', 'm-portraitHead');
  private readonly rim = el('span', 'm-portraitRim');
  /** The frame that is drawn now; -1: none yet. */
  private frame = -1;

  constructor() {
    this.el.setAttribute('aria-hidden', 'true');
    this.el.append(this.inner, this.rim);
  }

  me(frame: number): this {
    if (!this.inner.firstChild) fill(this.inner, icon('avatar'));
    return this.framed(frame);
  }

  /** A frame's number is its picture's (core/frames.ts); 0 is the plain one and has none. */
  protected framed(frame: number): this {
    if (frame === this.frame) return this;
    this.frame = frame;
    const art = `rw_frame_${frame}` as IconName, drawn = frame > 0 && iconUrl(art) !== '';
    this.el.classList.toggle('drawn', drawn);
    this.el.dataset.frame = String(frame);
    fill(this.rim, drawn && icon(art));
    return this;
  }
}
