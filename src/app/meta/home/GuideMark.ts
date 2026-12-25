// A guide on the screen: a ring round the thing meant and a few words beside it. It lies over
// everything. The ring takes no tap: the thing under it works as if it were not there. A tap on the
// words only puts them away. They stand clear of the main button and of the line over it where there is room above.

import { el, text } from '../ui/el';
import { markPlace, type Spot } from './markPlace';

/** The ring stands this far out from the thing. */
const RING = 4;

export class GuideMark {
  private readonly ring = el('i', 'm-home-ring');
  private readonly words = el('span');
  private readonly tip = el('i', 'm-home-tip');
  private readonly stem = el('i', 'm-home-stem');
  private readonly say = el('div', 'm-home-say', this.words, this.stem, this.tip);
  private readonly el = el('div', 'm-home-mark', this.ring, this.say);

  /** `find`: the thing as it is now; the bars build their buttons anew at every change. */
  constructor(private readonly host: HTMLElement, private readonly find: () => HTMLElement | null, private readonly line: () => string, gone: () => void) {
    // read out as it comes; it takes no focus
    this.say.setAttribute('role', 'status');
    this.say.addEventListener('click', gone);
    host.append(this.el);
  }

  /** Beside the thing, wherever that is now. False: it is not there to be pointed at. */
  place(): boolean {
    const at = this.target;
    if (!at) return false;
    text(this.words, this.line());
    const box = this.host.getBoundingClientRect(), r = at.getBoundingClientRect(), say = this.say.getBoundingClientRect();
    const spot = (b: DOMRect): Spot => ({ x: b.left - box.left, y: b.top - box.top, w: b.width, h: b.height });
    const t = spot(r), keep = [...this.host.querySelectorAll<HTMLElement>('[data-main], [data-keep]')]
      .filter((e) => e !== at && e.getClientRects().length).map((e) => spot(e.getBoundingClientRect()));
    const p = markPlace(t, { w: this.say.offsetWidth || say.width, h: this.say.offsetHeight || say.height }, box.width, box.height, keep);
    const { style } = this.ring;
    style.left = `${t.x - RING}px`;
    style.top = `${t.y - RING}px`;
    style.width = `${t.w + 2 * RING}px`;
    style.height = `${t.h + 2 * RING}px`;
    this.say.style.left = `${p.x}px`;
    this.say.style.top = `${p.y}px`;
    this.say.dataset.side = p.side;
    this.stem.style.left = `${p.tip}px`;
    this.stem.style.height = `${p.far}px`;
    const along = p.side === 'above' || p.side === 'below';
    this.tip.style.left = along ? `${p.tip}px` : '';
    this.tip.style.top = along ? (p.far ? `calc(100% + ${p.far + 2}px)` : '') : `${p.tip}px`;
    return true;
  }

  /** The thing, where a tap would reach it: on the screen, under no panel and not rolled out of its list. */
  get target(): HTMLElement | null {
    const at = this.find();
    if (!at || !at.getClientRects().length || at.closest('[inert]')) return null;
    const list = at.closest('.scroll');
    if (!list) return at;
    const r = at.getBoundingClientRect(), box = list.getBoundingClientRect(), y = (r.top + r.bottom) / 2;
    return y >= box.top && y <= box.bottom ? at : null;
  }

  /** The tap is on the words. */
  holds(at: EventTarget | null): boolean {
    return at instanceof Node && this.say.contains(at);
  }

  remove(): void {
    this.el.remove();
  }
}
