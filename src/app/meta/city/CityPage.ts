// The city's page: the four buildings at one glance, two by two, or side by side on a phone lying down.
// A tap opens the building (BuildingPanel.ts).
//
// The ways into the later systems that belong to the city (the talents; gear and mounts in phase 5) go
// below the four, as banners (ui/BannerCard.ts); each is hidden until its system is open. The next one
// to come stands under them, locked (home/LockedNext.ts).

import type { MetaDeps } from '../core/metaDeps';
import { BUILDINGS } from '../core/metaState';
import { GearEntry } from '../gear/GearEntry';
import { LockedNext } from '../home/LockedNext';
import { MountsEntry } from '../mounts/MountsEntry';
import { SkinsEntry } from '../skins/SkinsEntry';
import { TalentEntry } from '../talent/TalentEntry';
import { el } from '../ui/el';
import { KeyedList } from '../ui/KeyedList';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { BuildingCard, type BuildingItem } from './BuildingCard';
import './city.css';

export class CityPage implements MetaPanel {
  private off: Array<() => void> = [];

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  build(ctx: PanelCtx): void {
    const four = el('div', 'm-city-four');
    const list = new KeyedList<BuildingItem>(four, (item) => new BuildingCard(item, (b) => ctx.open('city.building', b)));
    const talent = new TalentEntry(this.deps.hub, () => ctx.open('talent'));
    const skins = new SkinsEntry(this.deps.hub, () => ctx.open('skins'));
    const mounts = new MountsEntry(this.deps.hub, () => ctx.open('mounts'));
    const gear = new GearEntry(this.deps.hub, () => ctx.open('gear'));
    const next = new LockedNext(this.deps.hub, ['talent', 'skins', 'gear', 'mounts'], ctx);
    const draw = (): void => {
      list.sync(this.items());
      talent.draw();
      skins.draw();
      mounts.draw();
      gear.draw();
      next.draw();
    };
    draw();
    ctx.body.append(four, el('div', 'm-city-more', talent.el, skins.el, mounts.el, gear.el, next.el));
    // the page stays under a building's panel and is not told when that closes: it follows the save itself
    const { bus } = this.deps.hub;
    this.off = [bus.on('open', draw), bus.on('grant', draw), bus.on('spend', draw), bus.on('level', draw), bus.on('talentUp', draw), bus.on('talentReset', draw), bus.on('mountMerged', draw), bus.on('hatched', draw),
      bus.on('gearWorn', draw), bus.on('forged', draw), bus.on('rerolled', draw), bus.on('salvaged', draw), this.deps.hub.registry.get('skins').watch(draw)];
  }

  drop(): void {
    for (const stop of this.off.splice(0)) stop();
  }

  private items(): BuildingItem[] {
    const { hub } = this.deps, city = hub.registry.get('city'), open = hub.gate.open('city');
    const plans = hub.wallet.count('plans'), crowns = hub.wallet.count('crowns');
    return BUILDINGS.map((key) => ({ key, lv: city.level(key), step: city.next(key), plans, crowns, dot: open && city.ready(key) }));
  }
}
