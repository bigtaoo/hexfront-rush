// What the bar over the pages and the bar under them say: who the player is, what they hold, which
// pages are open and which have something waiting. The dots are the systems' own (MetaHub.dots); the
// home only says whose dot shows where.

import { commanderLevel, COMMANDER_MAX, xpAt, xpStep } from '../core/economy/commander';
import type { MetaHub } from '../core/metaHub';
import type { SystemId } from '../core/systems';
import { M } from '../ui/MetaLang';
import type { MetaShell } from '../ui/MetaShell';
import type { PageStates } from '../ui/PageBar';
import type { PageId } from '../ui/panelList';
import type { TopState } from '../ui/TopBar';
import { stageLabel } from '../../campaign';

/** The systems reached through a page: their dots are the page's. */
const ON_PAGE: Readonly<Record<PageId, readonly SystemId[]>> = {
  shop: ['shop', 'recruit'],
  units: ['units', 'ascend', 'relics'],
  battle: ['idle', 'tasks', 'pass'],
  city: ['city', 'talent', 'skins', 'mounts', 'gear'],
  adventure: ['exped', 'arena', 'elite'],
};
/** The stage whose win opens the city and the mine (metaGate.ts). */
const CITY_STAGE = 2;

export class HomeBars {
  constructor(private readonly shell: Pick<MetaShell, 'setTop' | 'setPages'>, private readonly hub: MetaHub) {}

  draw(): void {
    this.shell.setTop(this.top());
    this.shell.setPages(this.pages());
  }

  top(): Partial<TopState> {
    const { hub } = this, { xp } = hub.save.meta, lv = commanderLevel(xp);
    return {
      lv,
      xp: lv >= COMMANDER_MAX ? { value: 1, max: 1 } : { value: xp - xpAt(lv), max: xpStep(lv) },
      power: hub.power(),
      frame: hub.save.meta.frame,
      dot: hub.dots('commander') > 0,
      pills: [
        { icon: 'rw_crowns', value: hub.wallet.count('crowns'), name: M('ui.good.crowns') },
        { icon: 'rw_gems', value: hub.wallet.count('gems'), name: M('ui.good.gems') },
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
    const page = (id: PageId) => ({ dot: ON_PAGE[id].reduce((n, s) => n + this.hub.dots(s), 0), locked: why[id] });
    return { shop: page('shop'), units: page('units'), battle: page('battle'), city: page('city'), adventure: page('adventure') };
  }
}
