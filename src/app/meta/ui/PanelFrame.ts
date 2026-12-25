// The wood around a panel: title, the way back, the part that scrolls, the part that stays.

import { el, text } from './el';
import { M } from './MetaLang';
import type { Layout } from './panelList';

const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/></svg>';

export class PanelFrame {
  /** The whole layer, the dimmed part around a dialog included. */
  readonly el: HTMLElement;
  readonly head = el('div', 'm-headSlot');
  readonly body = el('div', 'm-body scroll');
  readonly foot = el('div', 'm-foot');
  private readonly name = el('h2', 'm-title');
  private readonly back = el('button', 'm-x');

  constructor(readonly layout: Layout, onBack: () => void) {
    this.back.type = 'button';
    this.back.innerHTML = CROSS;
    this.back.dataset.back = '';
    this.back.addEventListener('click', onBack);
    const top = layout === 'page' ? null : el('header', 'm-head', this.name, this.head, this.back);
    this.el = el('section', `m-layer ${layout}`, el('div', 'm-card', top, this.body, this.foot));
    if (layout === 'page') return;
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-modal', 'true');
    // a tap beside the card is a way back too; one that began on the card and slid off is not
    let from: EventTarget | null = null;
    this.el.addEventListener('pointerdown', (e) => (from = e.target));
    this.el.addEventListener('click', (e) => e.target === this.el && from === this.el && onBack());
  }

  title(s: string): void {
    text(this.name, s);
    this.el.setAttribute('aria-label', s);
    this.back.setAttribute('aria-label', M(this.layout === 'full' ? 'ui.back' : 'ui.close'));
  }

  /** Its panel is still on its way: the mark that says so (shell.css). */
  wait(on: boolean): void {
    this.el.classList.toggle('m-wait', on);
    if (on) this.body.setAttribute('aria-busy', 'true');
    else this.body.removeAttribute('aria-busy');
  }

  /** As it was before the panel filled it. */
  clear(): void {
    for (const e of [this.head, this.body, this.foot]) e.replaceChildren();
  }
}
