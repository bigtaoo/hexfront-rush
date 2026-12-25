// One building on the city page: the building, its level, what its next level asks for and what waits
// at its next milestone. The whole card is the button that opens it.

import type { Building } from '../core/metaState';
import { el, tap, text } from '../ui/el';
import type { IconName } from '../ui/iconList';
import type { Row } from '../ui/KeyedList';
import { LevelBadge } from '../ui/LevelBadge';
import { icon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import { RedDot } from '../ui/RedDot';
import { short } from '../ui/words';
import { BuildingPic } from '../ui/BuildingPic';
import { frameOf, stepText, WORDS } from './buildingText';
import type { BuildStep } from './city';
import { nextMilestone } from './gains';

export interface BuildingItem {
  key: Building;
  lv: number;
  /** What the next level asks for; null at the top. */
  step: BuildStep | null;
  /** What the player holds of it. */
  plans: number;
  crowns: number;
  dot: boolean;
}

export class BuildingCard implements Row<BuildingItem> {
  readonly el: HTMLButtonElement;
  private readonly pic: BuildingPic;
  private readonly level: LevelBadge;
  private readonly plans = el('span', '');
  private readonly crowns = el('span', '');
  private readonly price: HTMLElement;
  private readonly top = el('span', 'm-city-top');
  private readonly at = el('span', 'm-city-at');
  private readonly gain = el('span', '');
  private readonly amount = el('b', '');
  private readonly step = el('span', 'm-city-step', this.gain, this.amount);
  private readonly next: HTMLElement;
  private readonly dot = new RedDot();

  constructor(item: BuildingItem, onTap: (b: Building) => void) {
    this.pic = new BuildingPic(frameOf(item.key, item.lv));
    this.level = new LevelBadge(item.lv);
    const cost = (name: IconName, n: HTMLElement): HTMLElement => el('span', 'm-city-cost', icon(name), n);
    this.price = el('span', 'm-city-price', cost('rw_plans', this.plans), cost('rw_crowns', this.crowns));
    this.next = el('span', 'm-city-next', this.at, this.step);
    this.el = tap(
      'm-city-card',
      () => onTap(item.key),
      '',
      el('span', 'm-city-stand', this.pic.el, this.level.el),
      el('b', 'm-city-name m-fitWord', WORDS[item.key].name()),
      this.price,
      this.top,
      this.next,
      this.dot.el,
    );
    this.set(item);
  }

  set({ key, lv, step, plans, crowns, dot }: BuildingItem): void {
    this.pic.set(frameOf(key, lv));
    this.level.set(lv);
    this.dot.set(dot);
    this.price.classList.toggle('hidden', !step);
    text(this.top, step ? '' : M('ui.max'));
    if (step) {
      // the plans are the building's own and are counted; the crowns stand at the top of the page
      text(this.plans, `${short(plans)}/${step.plans}`);
      text(this.crowns, short(step.crowns));
      this.plans.classList.toggle('lacking', plans < step.plans);
      this.crowns.classList.toggle('lacking', crowns < step.crowns);
    }
    const mile = nextMilestone(key, lv);
    text(this.at, mile ? M('ui.lv', { n: mile.at }) : '');
    this.next.classList.toggle('hidden', !mile);
    text(this.gain, mile ? WORDS[key].step() : '');
    text(this.amount, mile ? stepText(key, mile.value) : '');
  }
}
