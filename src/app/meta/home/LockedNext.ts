// The system a page has next, grey and with what opens it (NextUnlock.ts): one card, not a row of locks.
// A tap says what it is for.

import type { MetaHub } from '../core/metaHub';
import type { SystemId } from '../core/systems';
import { BannerCard, type BannerOpts } from '../ui/BannerCard';
import type { IconName } from '../ui/iconList';
import { M } from '../ui/MetaLang';
import type { PanelCtx } from '../ui/panel';
import { NextUnlock } from './NextUnlock';

/** The systems that may stand locked on a page, each with its picture there. */
const PICTURE: Partial<Record<SystemId, IconName>> = {
  arena: 'bn_arena', exped: 'bn_exped', elite: 'bn_elite',
  talent: 'in_talent', skins: 'in_skins', gear: 'in_gear', mounts: 'in_mounts', relics: 'in_relics', ascend: 'cls_melee',
};

export class LockedNext {
  private readonly card: BannerCard;
  private readonly next: NextUnlock;
  private id: SystemId | null = null;

  /** `ids`: what the page can come to have, in its own order. */
  constructor(hub: MetaHub, private readonly ids: readonly SystemId[], private readonly ctx: Pick<PanelCtx, 'info'>) {
    this.next = new NextUnlock(hub);
    this.card = new BannerCard({ key: '', icon: 'in_talent', title: '' }, () => this.tell());
    this.el.classList.add('m-lockNext');
    this.draw();
  }

  get el(): HTMLElement {
    return this.card.el;
  }

  draw(): void {
    this.id = this.next.of(this.ids);
    this.el.classList.toggle('hidden', !this.id);
    if (this.id) this.card.set(this.says(this.id));
  }

  private says(id: SystemId): BannerOpts {
    return { key: id, icon: PICTURE[id]!, title: M(`ui.sys.${id}`), locked: this.next.says(id) };
  }

  private tell(): void {
    const { id } = this;
    if (id) this.ctx.info({ icon: PICTURE[id]!, name: M(`ui.sys.${id}`), text: M(`ui.what.${id}`), source: this.next.says(id) });
  }
}
