// What the bar over the pages and the bar under them say: who the player is, what they hold, which
// pages are open and which have something waiting. The dots are the systems' own (MetaHub.dots); the
// home only says whose dot shows where.

import { commanderLevel, COMMANDER_MAX, xpAt, xpStep } from '../core/economy/commander';
import { CITY_STAGE } from '../core/metaGate';
import type { MetaHub } from '../core/metaHub';
import type { SystemId } from '../core/systems';
import { M } from '../ui/MetaLang';
import { GoodsInfo } from './GoodsInfo';
import type { MetaShell } from '../ui/MetaShell';
import type { PageStates } from '../ui/PageBar';
import type { PageId } from '../ui/panelList';
import type { TopState } from '../ui/TopBar';
import { stageLabel } from '../../campaign';

/** The systems reached through a page. Its dot counts those with something to do, not what there is
 *  to take in each: the number says how many places to look in. */
const ON_PAGE: Readonly<Record<PageId, readonly SystemId[]>> = {
  shop: ['shop', 'recruit'],
  units: ['units', 'ascend', 'relics'],
  battle: ['idle', 'tasks', 'pass'],
  city: ['city', 'talent', 'skins', 'mounts', 'gear'],
  adventure: ['exped', 'arena', 'elite'],
};

export class HomeBars {
  /** The day the systems were last told of. */
  private day: number;

  constructor(private readonly shell: Pick<MetaShell, 'setTop' | 'setPages' | 'go' | 'stack'>, private readonly hub: MetaHub) {
    this.day = hub.clock.dayKey;
    const goods = new GoodsInfo(hub);
    shell.stack.about = (r) => goods.of(r);
    hub.bus.on('day', ({ day }) => (this.day = day));
  }

  /** The bars are drawn again every few seconds while the home is up: that is also how a midnight
   *  that passes meanwhile is noticed. */
  draw(): void {
    if (this.hub.clock.dayKey !== this.day) this.hub.look();
    this.shell.setTop(this.top());
    this.shell.setPages(this.pages());
  }

  top(): Partial<TopState> {
    const { hub } = this, more = this.pages().shop.locked ? undefined : (): void => this.shell.go('shop');
    const { xp } = hub.save.meta, lv = commanderLevel(xp);
    return {
      lv,
      xp: lv >= COMMANDER_MAX ? { value: 1, max: 1 } : { value: xp - xpAt(lv), max: xpStep(lv) },
      power: hub.power(),
      frame: hub.save.meta.frame,
      dot: hub.dots('commander') > 0,
      pills: [
        { icon: 'rw_crowns', value: hub.wallet.count('crowns'), name: M('ui.good.crowns'), onMore: more },
        { icon: 'rw_gems', value: hub.wallet.count('gems'), name: M('ui.good.gems'), onMore: more },
      ],
    };
  }

  pages(): Required<Record<PageId, Required<PageStates>[PageId]>> {
    const { gate } = this.hub, trained = this.hub.save.tutorialDone;
    const why: Readonly<Record<PageId, string | undefined>> = {
      shop: gate.open('recruit') || gate.open('shop') ? undefined : M('home.lockTutorial'),
      units: gate.open('units') ? undefined : M('home.lockTutorial'),
      battle: undefined,
      city: gate.open('city') ? undefined : M('home.lockStage', { s: stageLabel(CITY_STAGE) }),
      adventure: trained ? undefined : M('home.lockTutorial'),
    };
    const page = (id: PageId) => ({ dot: ON_PAGE[id].filter((s) => this.hub.dots(s) > 0).length, locked: why[id] });
    return { shop: page('shop'), units: page('units'), battle: page('battle'), city: page('city'), adventure: page('adventure') };
  }
}
