// One piece of gear. Worn, it is forged here: whom the next level is for, what it costs, what it does to
// the player's power. Out of the bag, it stands beside the one worn, with the power after a change.

import { GEAR_ECONOMY as E } from '../core/economy/gear';
import type { MetaDeps } from '../core/metaDeps';
import type { GearItem } from '../core/metaState';
import { gearSlot } from '../core/reward';
import { CompareBlock } from '../ui/CompareBlock';
import { CurrencyPill } from '../ui/CurrencyPill';
import { el, text } from '../ui/el';
import { HeroHead } from '../ui/HeroHead';
import { MetaButton } from '../ui/MetaButton';
import { icon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { ProgressBar } from '../ui/ProgressBar';
import { AffixCard } from './AffixCard';
import { affixCount, affixesOf, waiting } from './affixes';
import { dress } from './GearBag';
import { gradeOf, mainName, pieceName, slotIcon, slotName } from './gearText';
import { forgeLevel } from './pieces';
import { TroopStrip } from './TroopStrip';
import './gear.css';

export class ForgePanel implements MetaPanel {
  private off: Array<() => void> = [];

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  title(): string {
    return M('gear.piece');
  }

  /** `arg`: the piece's uid. For anything else the first piece worn, and with none worn a line that says so. */
  build(ctx: PanelCtx, arg?: unknown): void {
    const { hub } = this.deps, gear = hub.registry.get('gear'), { bag } = gear;
    const first = bag.find(Number(arg)) ?? E.does.map((_, slot) => bag.worn(slot)).find((it) => it);
    if (!first) return void ctx.body.append(el('p', 'm-hint m-gear-hint', M('gear.source')));
    const { uid } = first, slot = gearSlot(first.id);
    const crowns = new CurrencyPill('rw_crowns', 0, M('ui.good.crowns'));
    const hero = new HeroHead({ icon: slotIcon(slot), name: slotName(slot), rarity: gradeOf(first), sub: mainName(slot) });
    const stage = el('div', 'm-gear-hero', hero.el);
    const power = new CompareBlock([]), strip = new TroopStrip(), moves = el('p', 'm-hint m-gear-hint');
    const stones = new ProgressBar(0, 1);
    stones.el.setAttribute('aria-label', M('ui.good.forge'));
    const bar = el('div', 'm-gear-stones', icon('rw_forge'), stones.el);
    const mine = new AffixCard({ title: '', rows: [] }), other = new AffixCard({ title: '', rows: [] });
    const cards = el('div', 'm-gear-cards', mine.el, other.el);
    const small = (label: string, onTap: () => void | Promise<unknown>): MetaButton => new MetaButton({ label, kind: 'wood', size: 's', onTap });
    const lock = small('', () => void bag.lock(uid, !bag.find(uid)?.lock));
    const roll = small(M('gear.reroll'), () => ctx.open('gear.reroll', uid));
    const away = small(M('gear.off'), () => void ctx.sound(bag.off(slot) ? 'build' : 'error'));
    const apart = small(M('gear.salvage'), () => this.salvage(ctx, uid));
    const wear = new MetaButton({ label: M('gear.wear'), onTap: () => void ctx.sound(bag.wear(uid) ? 'build' : 'error') });
    const up = new MetaButton({ label: '', onTap: () => this.raise(ctx, slot, stage) });

    const draw = (): void => {
      const it = bag.find(uid);
      if (!it) return; // taken apart: the panel is on its way out
      const on = bag.isWorn(it), worn = bag.worn(slot), lv = forgeLevel(it), step = gear.forge.next(slot), open = hub.gate.open('gear');
      const held = { stones: hub.wallet.count('forge'), crowns: hub.wallet.count('crowns') };
      crowns.set(held.crowns);
      hero.set({ lv: lv || undefined });
      const then = on && !step ? undefined : hub.power(hub.trial((meta) => (on ? void meta.gear.items.find((i) => i.uid === uid)!.lv++ : dress(meta.gear, uid))));
      const now = hub.power();
      power.set([{ label: M('ui.power'), icon: 'st_power', now: String(now), after: then === undefined ? undefined : String(then) }]);
      power.el.classList.toggle('down', (then ?? now) < now);
      const takes = bag.levelOf(slot);
      text(moves, !on && takes > lv ? M('gear.moves', { n: takes }) : '');
      strip.set(on ? lv : takes);
      if (step) stones.set(held.stones, step.stones);
      else stones.set(1, 1, M('ui.max'));
      mine.set({ title: M(on || !worn ? 'gear.affixes' : 'gear.this'), rows: affixesOf(it), small: !on && !!worn });
      if (!on && worn) other.set({ title: M('gear.worn'), rows: affixesOf(worn), small: true });
      lock.set({ label: M(it.lock ? 'gear.unlock' : 'gear.lock'), off: !open });
      roll.set({ dot: !!waiting(it), off: !open });
      apart.set({ off: !gear.salvage.can(it) || !open });
      wear.set({ off: !open, dot: bag.beats(it) });
      up.set({
        label: M(step ? 'gear.forge' : 'ui.max'),
        price: step && { icon: 'rw_crowns', n: step.crowns, lacking: held.crowns < step.crowns },
        off: !step || !open, dot: gear.forge.ready(slot),
      });
      // last: a button's set() writes its classes afresh
      for (const [e, there] of [
        [bar, on], [other.el, !on && !!worn], [cards, affixCount(it) > 0 || (!on && !!worn)], [away.el, on], [apart.el, !on],
        [roll.el, affixCount(it) > 0], [wear.el, !on], [up.el, on],
      ] as const) e.classList.toggle('hidden', !there);
    };
    draw();
    ctx.head.append(crowns.el);
    ctx.body.append(el(
      'div', 'm-gear-one', stage,
      el('div', 'm-sec m-gear-nums', power.el, bar, strip.el, moves, cards),
      el('div', 'm-line m-gear-acts', lock.el, roll.el, away.el, apart.el),
    ));
    ctx.foot.append(wear.el, up.el);
    const { bus } = hub;
    this.off = [bus.on('open', draw), bus.on('grant', draw), bus.on('spend', draw), bus.on('gearWorn', draw), bag.onTouch(draw)];
  }

  drop(): void {
    for (const stop of this.off.splice(0)) stop();
  }

  private raise(ctx: PanelCtx, slot: number, stage: HTMLElement): void {
    const { hub } = this.deps, { forge } = hub.registry.get('gear'), step = forge.next(slot);
    if (!step) return;
    if (forge.forge(slot)) {
      ctx.sound('build');
      stage.classList.remove('up');
      void stage.offsetWidth; // so that a second level in a row jumps again
      stage.classList.add('up');
      return;
    }
    ctx.sound('error');
    const short = step.stones - hub.wallet.count('forge');
    if (short > 0) ctx.toast(M('city.short', { name: M('ui.good.forge'), n: short }), 'rw_forge');
    else ctx.toast(M('ui.lacking', { name: M('ui.good.crowns') }), 'rw_crowns');
  }

  private async salvage(ctx: PanelCtx, uid: number): Promise<void> {
    const { bag, salvage } = this.deps.hub.registry.get('gear'), it: GearItem | null = bag.find(uid);
    if (!it) return;
    const n = salvage.value([it])[0]!.n;
    const yes = await ctx.confirm({ title: M('gear.salvage'), text: M(it.lv ? 'gear.salvageForged' : 'gear.salvageOne', { name: pieceName(it), n }), ok: M('gear.salvage') });
    if (!yes || !ctx.alive) return;
    const got = salvage.take([uid]);
    ctx.sound(got.length ? 'build' : 'error');
    if (!got.length) return;
    ctx.close();
    await ctx.gain(got);
  }
}
