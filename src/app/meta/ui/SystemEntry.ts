// The way to a system from the page it belongs to: a card with its name and its dot, and what the
// system has to say of itself. Not there until the system is open to the player.

import type { MetaHub } from '../core/metaHub';
import type { SystemId } from '../core/systems';
import { BannerCard, type BannerOpts } from './BannerCard';
import { M } from './MetaLang';

/** What a system says on its card besides its name. */
export type EntrySays = Pick<BannerOpts, 'icon' | 'sub' | 'right'>;

export abstract class SystemEntry {
  private readonly card: BannerCard;

  constructor(protected readonly hub: MetaHub, private readonly id: SystemId, onTap: () => void) {
    this.card = new BannerCard(this.opts(), onTap);
    this.draw();
  }

  get el(): HTMLElement {
    return this.card.el;
  }

  draw(): void {
    this.card.set(this.opts());
    this.el.classList.toggle('hidden', !this.hub.gate.open(this.id));
  }

  /** The picture, the line under the name and what stands at the right. Asked for while the card is
   *  being made, so it reads the hub and no field of its own. */
  protected abstract says(): EntrySays;

  private opts(): BannerOpts {
    return { key: this.id, title: M(`ui.sys.${this.id}`), dot: this.hub.dots(this.id) > 0, ...this.says() };
  }
}
