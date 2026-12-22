// The tabs over a panel's content: the menu's own .tabs and .tab (index.html). A tab says what it
// shows in one word; the content is the panel's own business.

import { el, fill } from './el';
import { RedDot } from './RedDot';

export interface Tab {
  id: string;
  label: string;
  dot?: boolean;
}

export class TabBar {
  readonly el: HTMLElement = el('div', 'tabs m-tabs');

  constructor(private tabs: readonly Tab[], private on: string, private readonly onPick: (id: string) => void) {
    this.el.setAttribute('role', 'tablist');
    this.draw();
  }

  get current(): string {
    return this.on;
  }

  set(tabs: readonly Tab[], on = this.on): void {
    this.tabs = tabs;
    this.on = on;
    this.draw();
  }

  /** A tap, or a key: MetaKeys.ts steps with the arrows. */
  pick(id: string): void {
    if (id === this.on || !this.tabs.some((t) => t.id === id)) return;
    this.on = id;
    this.draw();
    this.onPick(id);
  }

  private draw(): void {
    const focused = this.el.contains(document.activeElement);
    fill(this.el, ...this.tabs.map((t) => {
      const b = el('button', `tab${t.id === this.on ? ' on' : ''}`, el('span', '', t.label), t.dot && new RedDot(true).el);
      b.type = 'button';
      b.dataset.tab = t.id;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(t.id === this.on));
      b.tabIndex = t.id === this.on ? 0 : -1;
      b.addEventListener('click', () => this.pick(t.id));
      return b;
    }));
    // drawn anew under a keyboard player's hands: the focus goes on with the tab that is on now
    if (focused) this.el.querySelector<HTMLElement>('.tab.on')?.focus();
  }
}
