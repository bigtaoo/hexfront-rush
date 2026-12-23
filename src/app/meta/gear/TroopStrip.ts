// What a slot's own stat comes to, troop by troop. Forging lifts two of them at a time, so this shows whom
// the level now pays for and, marked, whom the next one is for.

import { UNIT_KEYS } from '../../../sim/rules';
import { percent } from '../city/buildingText';
import { el, fill } from '../ui/el';
import { icon, rewardIcon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import { unitName } from './gearText';
import { mainOf, nextPair } from './pieces';
import { GEAR_ECONOMY as E } from '../core/economy/gear';

export class TroopStrip {
  readonly el: HTMLElement = el('ul', 'm-gear-troops');

  set(lv: number): void {
    const { all, more } = mainOf(lv), next = nextPair(lv);
    fill(this.el, ...UNIT_KEYS.map((_, id) => {
      const pct = all + (more.includes(id) ? E.pairPct : 0), up = next.includes(id);
      const li = el('li', up ? 'up' : '', icon(rewardIcon({ k: 'card', id })), el('span', '', percent(up ? pct + E.pairPct : pct)));
      li.setAttribute('aria-label', `${unitName(id)}: ${M('ui.now')} ${percent(pct)}${up ? `, ${M('ui.after')} ${percent(pct + E.pairPct)}` : ''}`);
      return li;
    }));
  }
}
