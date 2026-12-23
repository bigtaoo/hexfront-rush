// A picture of the meta screens by its name (iconList.ts). Which file it is, is found out here: the
// art drawn for it if icons/ has it, else a picture the game already has, else a wooden block with
// the name's first letter. A screen therefore never waits for art and never breaks for lack of it.

import { UNIT_KEYS } from '../../../sim/rules';
import { figureSvg, fillFigures } from '../../atlasFigure';
import { gearSlot, type Reward } from '../core/reward';
import { el, fill } from './el';
import { iconSpec, type IconName } from './iconList';

/** The art handed in, by file. `no-inline`: a picture is fetched when a screen shows it, and none
 *  travels in the code as base64. */
const FILES = import.meta.glob<string>('./icons/*.webp', { eager: true, query: '?url&no-inline', import: 'default' });
const TROOP = /^rw_card_(\d+)$/;

/** The picture's address, or '' while there is none. */
export const iconUrl = (name: string): string => FILES[`./icons/${name}.webp`] ?? iconSpec(name)?.stand ?? '';

/** The letter on the block that stands in: of the name's own word, past the kind it begins with. */
export const iconLetter = (name: string): string => {
  const parts = name.split('_');
  const word = parts.length > 1 && !/^\d+$/.test(parts[1]!) ? parts[1]! : parts[0]!;
  return word.charAt(0).toUpperCase() + (/_(\d+)$/.exec(name)?.[1] ?? '');
};

/** The icon of a reward or a price (docs/meta/contract-0.md): `rw_<kind>`, with its number where the
 *  kind has several. A kind that needs a number and came without one gets the "any troop" card. */
export function rewardIcon(r: Pick<Reward, 'k' | 'id'>): IconName {
  // a piece of gear is drawn by where it is worn; its grade is the tile's edge
  if (r.id !== undefined) return `rw_${r.k}_${r.k === 'gear' ? gearSlot(r.id) : r.id}` as IconName;
  return (iconSpec(`rw_${r.k}`) ? `rw_${r.k}` : 'card_any') as IconName;
}

export class MetaIcon {
  readonly el: HTMLElement = el('span', 'm-ico');
  private name = '';

  /** `cls` adds a size: 's' 'm' 'l' 'xl' (m-ico-s ...), nothing for "as the place says";
   *  'whole' is wholeCard()'s. */
  constructor(name: IconName, cls: '' | 's' | 'm' | 'l' | 'xl' | 'whole' = '') {
    if (cls) this.el.classList.add(`m-ico-${cls}`);
    // decoration: the words beside it, or its button's label, say what it is
    this.el.setAttribute('aria-hidden', 'true');
    this.set(name);
  }

  set(name: IconName): void {
    if (name === this.name) return;
    this.name = name;
    this.el.classList.remove('hole');
    const url = iconUrl(name);
    const troop = TROOP.exec(name);
    const key = troop ? UNIT_KEYS[Number(troop[1])] : undefined;
    if (!url && key) {
      // a troop's card shows the very toy the board has: no second set of pictures (atlasFigure.ts)
      this.el.innerHTML = figureSvg(`${key}_blue`);
      const svg = this.el.querySelector('svg');
      if (!svg) return this.hole();
      // the frame's own shape: in a square box the drawing would show its neighbours in the atlas
      const w = Number(svg.getAttribute('width')), h = Number(svg.getAttribute('height')), most = Math.max(w, h);
      svg.style.width = `${(w / most) * 100}%`;
      svg.style.height = `${(h / most) * 100}%`;
      fillFigures(this.el);
      return;
    }
    if (!url) return this.hole();
    const img = el('img');
    img.decoding = 'async';
    img.draggable = false;
    img.alt = '';
    img.addEventListener('error', () => this.name === name && this.hole(), { once: true });
    img.src = url;
    fill(this.el, img);
  }

  /** No picture yet, or one that would not load. */
  private hole(): void {
    this.el.classList.add('hole');
    fill(this.el, iconLetter(this.name));
  }
}

/** A picture drawn as large as the card it is for (use 'banner' or 'card'): it lies under the card's
 *  words and is cut to the card's shape. Null while it is not drawn yet; then the card is laid out
 *  around an ordinary icon. */
export function wholeCard(name: IconName): HTMLElement | null {
  const use = iconSpec(name)?.use;
  return (use === 'banner' || use === 'card') && iconUrl(name) ? new MetaIcon(name, 'whole').el : null;
}

/** Just the element, for a picture that never changes. */
export const icon = (name: IconName, cls: '' | 's' | 'm' | 'l' | 'xl' = ''): HTMLElement => new MetaIcon(name, cls).el;
