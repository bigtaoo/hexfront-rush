// One node on the talent tree: a tile that shows whose it is, how many points it holds, and whether it
// takes one now. It is written over in place, so a tile keeps the focus and its hop.

import { TALENT_ECONOMY as E } from '../core/economy/talent';
import { el, tap, text } from '../ui/el';
import { icon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import { nodeFaces, nodeIcon, nodeName, nodeWhose } from './nodeWords';
import type { TalentSpot } from './talentTree';

export interface TileState {
  lv: number;
  /** Points its line needs before it opens; 0: it is open. */
  missing: number;
  /** It takes a point now. */
  ready: boolean;
  on: boolean;
}

export class NodeTile {
  readonly el: HTMLButtonElement;
  private readonly n = el('span', 'm-talent-n');

  constructor(private readonly spot: TalentSpot, onTap: () => void) {
    const faces = nodeFaces(spot);
    this.el = tap('m-tapOn m-talent-node', onTap, '', el('span', `m-talent-face${faces.length > 1 ? ' two' : ''}`, ...faces.map((f) => icon(f))), this.n);
    // the troops say whose it is; the small sign says what of theirs
    if (spot.of) this.el.append(el('span', 'm-talent-sign', icon(nodeIcon(spot))));
  }

  set({ lv, missing, ready, on }: TileState): void {
    const { classList } = this.el, whose = nodeWhose(this.spot), max = lv >= E.points;
    classList.toggle('has', lv > 0);
    classList.toggle('max', max);
    classList.toggle('shut', missing > 0);
    classList.toggle('ready', ready);
    classList.toggle('on', on);
    this.el.setAttribute('aria-pressed', String(on));
    text(this.n, `${lv}/${E.points}`);
    const state = missing > 0 ? M('ui.locked') : max ? M('ui.max') : `${lv}/${E.points}`;
    this.el.setAttribute('aria-label', [nodeName(this.spot), whose, state].filter(Boolean).join(', '));
  }

  /** A point went in. */
  hop(): void {
    this.el.classList.remove('up');
    void this.el.offsetWidth; // so that a second point in a row hops again
    this.el.classList.add('up');
  }
}
