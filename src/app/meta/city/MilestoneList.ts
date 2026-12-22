// The levels at which a building brings something of its own: which, what, and whether it is there yet.

import type { Building } from '../core/metaState';
import { el } from '../ui/el';
import { LevelBadge } from '../ui/LevelBadge';
import { M } from '../ui/MetaLang';
import { icon } from '../ui/MetaIcon';
import { mark } from '../ui/RewardTile';
import { stepText, WORDS } from './buildingText';
import { milestones } from './gains';

export class MilestoneList {
  readonly el: HTMLElement;
  private readonly rows: ReadonlyArray<{ at: number; el: HTMLElement; tick: HTMLElement }>;

  constructor(b: Building, lv: number) {
    const words = WORDS[b];
    this.rows = milestones(b).map(({ at, value }) => {
      const tick = mark('taken');
      const row = el('li', 'm-city-mile', new LevelBadge(at).el, icon(words.stepIcon), el('span', 'm-city-what', words.step()), el('b', '', stepText(b, value)), tick);
      return { at, el: row, tick };
    });
    this.el = el('div', 'm-sec m-city-miles', el('h3', 'm-secTitle', M('city.miles')), el('ul', 'm-city-list', ...this.rows.map((r) => r.el)));
    this.set(lv);
  }

  set(lv: number): void {
    const next = this.rows.find((r) => r.at > lv);
    for (const r of this.rows) {
      r.tick.classList.toggle('off', lv < r.at);
      r.el.classList.toggle('next', r === next);
    }
  }
}
