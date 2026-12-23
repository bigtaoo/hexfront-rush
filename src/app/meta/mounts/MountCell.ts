// A place of the grid or a post: the mount there, its grade, and how it answers to one held over it.

import { el, fill } from '../ui/el';
import { icon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import { mark } from '../ui/RewardTile';
import { gradeRarity, mountIcon, mountTitle } from './mountText';
import type { Mount } from './Stable';

export interface CellLook {
  /** Chosen by a tap. */
  on: boolean;
  /** It would become one with the mount in hand. */
  mate: boolean;
  /** It rides along (a tick; a post needs none). */
  rides: boolean;
}

export class MountCell {
  readonly el: HTMLButtonElement = el('button', 'm-cell m-mounts-cell');
  private readonly pic = el('span', 'm-cellPic');
  private was = '';

  /** `post`: what the post is called; '' on the grid. */
  constructor(private readonly post: string, onTap: () => void) {
    this.el.type = 'button';
    this.el.addEventListener('click', onTap);
    this.el.append(this.pic);
    if (post) this.el.append(el('span', 'm-mounts-post', post));
  }

  set(m: Mount | null, { on, mate, rides }: CellLook): void {
    const says = JSON.stringify([m, on, mate, rides]);
    if (says === this.was) return;
    this.was = says;
    const b = this.el;
    b.className = `m-cell m-mounts-cell${m ? ` held q${gradeRarity(m.grade)}` : ''}${on ? ' on' : ''}${mate ? ' mate' : ''}`;
    b.setAttribute('aria-pressed', String(on));
    const name = [this.post, m ? mountTitle(m) : M('mounts.empty'), rides && M('mounts.rides')].filter(Boolean).join(', ');
    b.setAttribute('aria-label', name);
    fill(this.pic, ...MountCell.face(m), rides && mark('taken'));
  }

  /** The picture alone, for the one that follows the finger. */
  static ghost(m: Mount): HTMLElement {
    const g = el('span', `m-cellPic m-mounts-ghost q${gradeRarity(m.grade)}`, ...MountCell.face(m));
    g.setAttribute('aria-hidden', 'true');
    return g;
  }

  private static face(m: Mount | null): HTMLElement[] {
    return m ? [icon(mountIcon(m.id)), el('span', 'm-lv', String(m.grade))] : [];
  }
}
