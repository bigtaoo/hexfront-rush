// The gear: the six places, the power they are part of, one button for the best of everything, and the bag.
// A tap on a piece opens its own page (ForgePanel.ts), where it stands beside the one worn.

import { GEAR_ECONOMY as E } from '../core/economy/gear';
import type { MetaDeps } from '../core/metaDeps';
import { GEAR_MAX, type GearItem } from '../core/metaState';
import { gearSlot } from '../core/reward';
import { CompareBlock } from '../ui/CompareBlock';
import { CurrencyPill } from '../ui/CurrencyPill';
import { el, text } from '../ui/el';
import { KeyedList } from '../ui/KeyedList';
import { MetaButton } from '../ui/MetaButton';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { Subs } from '../ui/Subs';
import { TabBar } from '../ui/TabBar';
import { waiting } from './affixes';
import { dress } from './GearBag';
import { GearCell, type GearTile } from './GearCell';
import { gradeOf } from './gearText';
import { pieceWorth } from './pieces';
import { SalvageBar } from './SalvageBar';
import './gear.css';

const SORTS = ['best', 'fresh', 'slot'] as const;
type Sort = (typeof SORTS)[number];
/** What a piece comes to once the bag is full, from the plainest to the best: what taking it apart brings. */
const STONES = `${E.salvage[0]}–${E.salvage.at(-1)}`;

/** The pieces in the order asked for; what is alike goes by the newest first. */
function sorted(items: readonly GearItem[], by: Sort): GearItem[] {
  const rows = items.map((it) => ({ it, worth: pieceWorth(it), slot: gearSlot(it.id) }));
  const good = (a: (typeof rows)[number], b: (typeof rows)[number]): number => b.worth - a.worth || gradeOf(b.it) - gradeOf(a.it) || b.it.uid - a.it.uid;
  rows.sort(by === 'fresh' ? (a, b) => b.it.uid - a.it.uid : by === 'slot' ? (a, b) => a.slot - b.slot || good(a, b) : good);
  return rows.map((r) => r.it);
}

export class GearPanel implements MetaPanel {
  private readonly subs = new Subs();

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  build(ctx: PanelCtx): void {
    const { hub } = this.deps, gear = hub.registry.get('gear'), { bag } = gear;
    const stones = new CurrencyPill('rw_forge', 0, M('ui.good.forge'));
    const tapped = (t: GearTile): void => (t.it ? ctx.open('gear.forge', t.it.uid) : this.empty(ctx, t.slot));
    const wornAt = el('div', 'm-gear-worn'), grid = el('div', 'm-grid m-gear-bag');
    const worn = new KeyedList<GearTile>(wornAt, (t) => new GearCell(t, tapped));
    const list = new KeyedList<GearTile>(grid, (t) => new GearCell(t, tapped));
    const power = new CompareBlock([]);
    const best = new MetaButton({ label: M('gear.wearBest'), onTap: () => void ctx.sound(bag.wearBest() ? 'build' : 'error') });
    const title = el('h3', 'm-secTitle'), none = el('p', 'm-hint m-gear-hint', M('gear.source'));
    const bar = new SalvageBar(hub, ctx);
    const clear = new MetaButton({ label: M('gear.salvage'), kind: 'wood', size: 's', onTap: () => bar.show(!bar.shown) });
    const warn = el('p', 'm-gear-warn');
    const tabs = new TabBar(SORTS.map((id) => ({ id, label: M(`gear.sort.${id}`) })), 'best', () => draw());

    const draw = (): void => {
      const better = bag.better(), up = new Set(better.map((it) => it.uid)), slots = new Set(better.map((it) => gearSlot(it.id)));
      stones.set(hub.wallet.count('forge'));
      worn.sync(E.does.map((_, slot): GearTile => {
        const it = bag.worn(slot);
        return { key: String(slot), slot, it, better: slots.has(slot), dot: !!it && (gear.forge.ready(slot) || !!waiting(it)) };
      }));
      const now = hub.power(), then = better.length ? hub.power(hub.trial((meta) => better.forEach((it) => dress(meta.gear, it.uid)))) : now;
      power.set([{ label: M('ui.power'), icon: 'st_power', now: String(now), after: String(then) }]);
      best.set({ off: !better.length || !hub.gate.open('gear'), dot: better.length > 0 });
      const items = sorted(bag.items().filter((it) => !bag.isWorn(it)), tabs.current as Sort);
      list.sync(items.map((it) => ({ key: String(it.uid), slot: gearSlot(it.id), it, better: up.has(it.uid), dot: !!waiting(it) })));
      // the count is of the worn ones too: over a bag with nothing in it, it reads as a mistake (D713)
      text(title, items.length ? `${M('gear.bag')} ${bag.used}/${GEAR_MAX}` : M('gear.bag'));
      text(warn, bag.full ? M('gear.full', { n: STONES }) : bag.near ? M('gear.near', { n: bag.room }) : '');
      warn.classList.toggle('full', bag.full);
      for (const [e, there] of [[none, !items.length], [tabs.el, items.length > 1], [clear.el, items.length > 0]] as const) e.classList.toggle('hidden', !there);
      if (!items.length) bar.show(false);
      bar.draw();
    };
    draw();
    // a bag that is filling up is what the player has to do something about: the way out lies open
    if (bag.near) bar.show(true);
    ctx.head.append(stones.el);
    ctx.body.append(el(
      'div', 'm-gear-split',
      el('div', 'm-sec m-gear-me', wornAt, power.el, best.el),
      el('div', 'm-sec m-gear-have', el('div', 'm-gear-top', title, clear.el), warn, bar.el, tabs.el, grid, none),
    ));
    // one tap can be six pieces put on, or a price and what it bought: the page is drawn once for all of it
    const { bus } = hub;
    let due = false;
    const soon = (): void => {
      if (due) return;
      due = true;
      queueMicrotask(() => {
        due = false;
        if (this.subs.live) draw();
      });
    };
    this.subs.on(bus, ['open', 'grant', 'spend', 'gearWorn', 'forged', 'salvaged'], soon).add(bag.onTouch(soon));
  }

  drop(): void {
    this.subs.drop();
  }

  /** An empty place: the best there is for it, or where such a thing comes from. */
  private empty(ctx: PanelCtx, slot: number): void {
    const it = this.deps.hub.registry.get('gear').bag.better().find((i) => gearSlot(i.id) === slot);
    if (it) ctx.open('gear.forge', it.uid);
    else ctx.toast(M('gear.source'), 'in_gear');
  }
}
