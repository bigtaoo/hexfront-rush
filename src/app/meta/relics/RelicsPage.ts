// The relics' page: the one that goes along, and all there are with their level and the shards towards
// the next one. A tap opens the relic (RelicPanel.ts), also one not found yet: what it does is the reason
// to look for it.

import { RELIC_DUP_SHARDS } from '../core/economy/relics';
import type { MetaDeps } from '../core/metaDeps';
import { CurrencyPill } from '../ui/CurrencyPill';
import { el, text } from '../ui/el';
import type { Cell } from '../ui/GridCell';
import { HeroHead } from '../ui/HeroHead';
import { IconGrid } from '../ui/IconGrid';
import { MetaButton } from '../ui/MetaButton';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { RELIC_IDS } from './effects';
import { relicIcon, relicName, relicWhat } from './relicText';
import './relics.css';

export class RelicsPage implements MetaPanel {
  private off: Array<() => void> = [];

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  build(ctx: PanelCtx): void {
    const { hub } = this.deps, relics = hub.registry.get('relics');
    const shards = new CurrencyPill('rw_shard', 0, M('ui.good.shard')), crowns = new CurrencyPill('rw_crowns', 0, M('ui.good.crowns'));
    const worn = new HeroHead({ icon: 'slot_empty', name: '' });
    const grid = new IconGrid([], (key) => ctx.open('relics.page', Number(key)));
    const hint = el('p', 'm-hint m-relics-hint');
    const find = new MetaButton({ label: M('relics.find'), onTap: () => ctx.open('recruit', 'relics') });

    const draw = (): void => {
      const id = relics.worn();
      shards.set(hub.wallet.count('shard'));
      crowns.set(hub.wallet.count('crowns'));
      worn.set(id
        ? { icon: relicIcon(id), name: relicName(id), lv: relics.level(id), sub: relicWhat(id) }
        : { icon: 'slot_empty', name: M('relics.none'), lv: undefined, sub: M('relics.one') });
      text(hint, M('relics.twice', { n: RELIC_DUP_SHARDS }));
      grid.set(this.cells());
      find.el.classList.toggle('hidden', !hub.gate.open('recruit'));
    };
    draw();
    ctx.head.append(shards.el, crowns.el);
    ctx.body.append(el('div', 'm-relics-split', el('div', 'm-relics-worn', worn.el), el('div', 'm-sec m-relics-shelf', grid.el, hint)));
    ctx.foot.append(find.el);
    // the page stays under a relic's panel and is not told when that closes: it follows the save itself
    const { bus } = hub;
    this.off = [bus.on('open', draw), bus.on('grant', draw), bus.on('spend', draw), bus.on('relicWorn', draw)];
  }

  drop(): void {
    for (const stop of this.off.splice(0)) stop();
  }

  private cells(): Cell[] {
    const { hub } = this.deps, relics = hub.registry.get('relics'), worn = relics.worn(), open = hub.gate.open('relics');
    return RELIC_IDS.map((id) => {
      const lv = relics.level(id), step = relics.next(id);
      const cell = { key: String(id), icon: relicIcon(id), name: relicName(id) };
      if (!lv) return { ...cell, state: 'locked' as const };
      return {
        ...cell,
        lv,
        state: id === worn ? 'on' as const : 'plain' as const,
        ...(step ? { bar: { value: hub.wallet.count('shard'), max: step.shards } } : { hint: M('ui.max') }),
        dot: open && relics.calls(id),
      };
    });
  }
}
