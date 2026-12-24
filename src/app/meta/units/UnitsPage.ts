// The troops' page: the ten of them with their level, the cards towards the next one, and a red dot on
// those that can go up or break through now. A tap opens the troop (UnitPanel.ts). Under them the class
// bonuses, once breakthroughs are open (ascend/ClassStrip.ts), and last the next system to come, locked.

import { UNIT_KEYS } from '../../../sim/rules';
import { ClassStrip } from '../ascend/ClassStrip';
import { UNITS_ECONOMY } from '../core/economy/units';
import type { MetaDeps } from '../core/metaDeps';
import { LockedNext } from '../home/LockedNext';
import { el } from '../ui/el';
import { RelicEntry } from '../relics/RelicEntry';
import type { Cell } from '../ui/GridCell';
import { IconGrid } from '../ui/IconGrid';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { rewardIcon } from '../ui/MetaIcon';
import { rewardName, rewardRarity } from '../ui/words';

export class UnitsPage implements MetaPanel {
  private off: Array<() => void> = [];

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  build(ctx: PanelCtx): void {
    const grid = new IconGrid(this.cells(), (key) => ctx.open('units.page', Number(key)));
    const relics = new RelicEntry(this.deps.hub, () => ctx.open('relics'));
    const classes = new ClassStrip(this.deps.hub, ctx);
    const next = new LockedNext(this.deps.hub, ['relics', 'ascend'], ctx);
    ctx.body.append(relics.el, el('div', 'm-sec', grid.el, classes.el, el('p', 'm-hint m-units-hint', M('units.hint', { hp: UNITS_ECONOMY.hp, atk: UNITS_ECONOMY.atk }))), next.el);
    // the page stays under a troop's panel and is not told when that closes: it follows the save itself
    const { bus } = this.deps.hub, again = (): void => {
      relics.draw();
      grid.set(this.cells());
      classes.draw();
      next.draw();
    };
    this.off = [bus.on('open', again), bus.on('grant', again), bus.on('spend', again), bus.on('relicWorn', again), bus.on('level', again)];
  }

  drop(): void {
    for (const stop of this.off.splice(0)) stop();
  }

  private cells(): Cell[] {
    const { hub } = this.deps, units = hub.registry.get('units'), ascend = hub.registry.get('ascend');
    const open = hub.gate.open('units'), through = hub.gate.open('ascend');
    return UNIT_KEYS.map((_, u) => {
      const card = { k: 'card' as const, id: u }, step = units.next(u);
      return {
        key: String(u),
        icon: rewardIcon(card),
        name: rewardName(card),
        rarity: rewardRarity(card) ?? undefined,
        lv: hub.save.meta.unitLv[u],
        ...(step ? { bar: { value: hub.wallet.count('card', u), max: step.cards } } : { hint: M('ui.max') }),
        dot: (open && units.ready(u)) || (through && ascend.ready(u)),
      };
    });
  }
}
