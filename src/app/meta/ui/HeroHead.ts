// The upper half of a panel about one thing: its picture, its name, quality, level, stars and power.

import { el, fill, text } from './el';
import type { IconName } from './iconList';
import { LevelBadge } from './LevelBadge';
import { MetaIcon } from './MetaIcon';
import { M } from './MetaLang';
import { Stars } from './Stars';
import { rarityName, short, type Rarity } from './words';

export interface HeroOpts {
  icon: IconName;
  /** In the picture's place: a portrait in its frame, say. Read once. */
  art?: HTMLElement;
  name: string;
  lv?: number;
  rarity?: Rarity;
  stars?: { n: number; max: number };
  power?: number;
  /** A line under it all: what the thing is for. */
  sub?: string;
}

export class HeroHead {
  readonly el: HTMLElement;
  private readonly pic: MetaIcon;
  private readonly title = el('h3', 'm-heroName');
  private readonly facts = el('div', 'm-facts');
  private readonly sub = el('p', 'm-sub');

  constructor(private o: HeroOpts) {
    this.pic = new MetaIcon(o.icon, 'xl');
    this.el = el('div', 'm-hero', el('div', 'm-stand', o.art ?? this.pic.el), el('div', 'm-heroText', this.title, this.facts, this.sub));
    this.set(o);
  }

  set(o: Partial<HeroOpts>): void {
    this.o = { ...this.o, ...o };
    const { icon: pic, name, lv, rarity, stars, power, sub = '' } = this.o;
    this.pic.set(pic);
    text(this.title, name);
    text(this.sub, sub);
    this.el.className = `m-hero${rarity === undefined ? '' : ` q${rarity}`}`;
    fill(
      this.facts,
      rarity !== undefined && el('span', 'm-rar', rarityName(rarity)),
      lv !== undefined && new LevelBadge(lv).el,
      stars && new Stars(stars.n, stars.max).el,
      power !== undefined && el('span', 'm-power', `${M('ui.power')} ${short(power)}`),
    );
  }
}
