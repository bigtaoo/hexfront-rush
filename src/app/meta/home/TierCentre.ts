// The arena as the middle of the battle page, from the day it opens (phase 2): the badge of the tier
// and the points in it. The campaign goes on by the smaller button.

import { nextStage, stageLabel } from '../../campaign';
import { tierOf } from '../core/tierTable';
import type { MetaHub } from '../core/metaHub';
import type { PanelId } from '../ui/panelList';
import type { IconName } from '../ui/iconList';
import { el, fill, tap } from '../ui/el';
import type { ButtonOpts } from '../ui/MetaButton';
import { icon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import type { HomeCentre } from './HomeCentre';
import type { HomeDoor } from './HomeDoor';

export class TierCentre implements HomeCentre {
  readonly el: HTMLButtonElement;

  constructor(private readonly hub: Pick<MetaHub, 'save'>, private readonly door: Pick<HomeDoor, 'play'>, private readonly open: (id: PanelId) => void) {
    this.el = tap('m-tapOn m-home-plaque m-home-tier', () => open('arena'));
    this.draw();
  }

  draw(): void {
    const { arena } = this.hub.save.meta, tier = tierOf(arena.rank);
    const badge = (tier.big === 'king' ? 'tier_king' : `tier_${tier.big}_${tier.step}`) as IconName;
    fill(this.el, icon(badge, 'xl'), el('b', 'm-home-chapter', M('ui.sys.arena')), el('span', 'm-home-stars', M('home.points', { n: arena.pts })));
  }

  main(): ButtonOpts {
    return { label: M('ui.page.battle'), onTap: () => this.open('arena') };
  }

  second(): ButtonOpts {
    return { label: M('home.continue', { s: stageLabel(nextStage(this.hub.save.stages)) }), kind: 'wood', onTap: () => this.door.play() };
  }
}
