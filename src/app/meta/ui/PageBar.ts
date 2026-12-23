// The five pages: along the bottom, or down the left side of a phone lying down. The battle is in the
// middle and a little larger, whatever the page.

import { el, fill } from './el';
import type { IconName } from './iconList';
import { icon } from './MetaIcon';
import { M } from './MetaLang';
import { PAGES, type PageId } from './panelList';
import { RedDot } from './RedDot';
import { mark } from './RewardTile';

export interface PageState {
  dot?: boolean | number;
  /** Not open yet: what opens it. A tap says so instead of going there. */
  locked?: string;
}
export type PageStates = Partial<Record<PageId, PageState>>;

export class PageBar {
  readonly el: HTMLElement = el('nav', 'm-bar');
  private states: PageStates = {};
  private on: PageId = 'battle';

  constructor(private readonly onPick: (id: PageId) => void) {
    this.draw();
  }

  set(on: PageId, states: PageStates = this.states): void {
    this.on = on;
    this.states = { ...this.states, ...states };
    this.draw();
  }

  locked(id: PageId): string {
    return this.states[id]?.locked ?? '';
  }

  /** The next page that way, for the arrow keys; the same one at the end. Locked ones are passed. */
  beside(step: 1 | -1): PageId {
    for (let i = PAGES.indexOf(this.on) + step; PAGES[i]; i += step) if (!this.locked(PAGES[i]!)) return PAGES[i]!;
    return this.on;
  }

  draw(): void {
    const at = document.activeElement instanceof HTMLElement && this.el.contains(document.activeElement) ? document.activeElement.dataset.page : undefined;
    fill(this.el, ...PAGES.map((id) => {
      const st = this.states[id] ?? {};
      const b = el(
        'button', `m-page${id === 'battle' ? ' mid' : ''}${id === this.on ? ' on' : ''}${st.locked ? ' locked' : ''}`,
        icon(`nav_${id}` as IconName),
        el('span', 'm-lbl1', M(`ui.page.${id}`)),
        st.locked ? mark('locked') : new RedDot(st.dot ?? false).el,
      );
      b.type = 'button';
      b.dataset.page = id;
      if (id === this.on) b.setAttribute('aria-current', 'page');
      b.addEventListener('click', () => this.onPick(id));
      return b;
    }));
    if (at) this.el.querySelector<HTMLElement>(`[data-page="${at}"]`)?.focus();
  }
}
