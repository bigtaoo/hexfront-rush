// Rolling a piece's affixes again. Before: which of them to hold on to, and what it costs. After: the old
// and the new side by side, the player's power with each, and one of the two to take.

import { GEAR_ECONOMY as E } from '../core/economy/gear';
import type { MetaDeps } from '../core/metaDeps';
import { gearSlot } from '../core/reward';
import { CurrencyPill } from '../ui/CurrencyPill';
import { el, fill } from '../ui/el';
import { HeroHead } from '../ui/HeroHead';
import { MetaButton } from '../ui/MetaButton';
import { icon, rewardIcon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { short } from '../ui/words';
import { AffixCard } from './AffixCard';
import { affixCount, affixesOf, waiting } from './affixes';
import { dress } from './GearBag';
import { gradeOf, slotIcon, slotName } from './gearText';
import './gear.css';

export class RerollPanel implements MetaPanel {
  private off: Array<() => void> = [];

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  /** Not the word on the button: beside two counts there is no room for it in Russian or Japanese. */
  title(): string {
    return M('gear.affixes');
  }

  /** `arg`: the piece's uid. A piece without affixes, or none, has nothing here. */
  build(ctx: PanelCtx, arg?: unknown): void {
    const { hub } = this.deps, { bag, reroll } = hub.registry.get('gear'), first = bag.find(Number(arg));
    if (!first || !affixCount(first)) return void ctx.body.append(el('p', 'm-hint m-gear-hint', M('gear.plain')));
    const { uid } = first, slot = gearSlot(first.id), held = new Set<number>();
    const stones = new CurrencyPill('rw_forge', 0, M('ui.good.forge')), gems = new CurrencyPill('rw_gems', 0, M('ui.good.gems'));
    const hero = new HeroHead({ icon: slotIcon(slot), name: slotName(slot), rarity: gradeOf(first) });
    const old = new AffixCard({ title: '', rows: [] }), fresh = new AffixCard({ title: '', rows: [] });
    const hint = el('p', 'm-hint m-gear-hint'), cost = el('p', 'm-line m-gear-comes');
    const go = new MetaButton({ label: M('gear.reroll'), onTap: () => this.roll(ctx, uid, [...held]) });
    const settle = (news: boolean) => (): void => {
      held.clear();
      ctx.sound(reroll.take(uid, news) ? 'build' : 'error');
    };
    const keep = new MetaButton({ label: M('gear.keepOld'), kind: 'wood', onTap: settle(false) });
    const take = new MetaButton({ label: M('gear.takeNew'), onTap: settle(true) });
    /** The power with the piece worn and `aff` on it. */
    const powerWith = (aff: number[]): number => hub.power(hub.trial((meta) => {
      meta.gear.items.find((i) => i.uid === uid)!.aff = aff;
      dress(meta.gear, uid);
    }));

    const draw = (): void => {
      const it = bag.find(uid);
      if (!it) return;
      const now = affixesOf(it), news = waiting(it), open = hub.gate.open('gear');
      stones.set(hub.wallet.count('forge'));
      gems.set(hub.wallet.count('gems'));
      if (news) {
        const [was, will] = [now, news].map((row) => powerWith(row.map((a) => a.code))) as [number, number];
        old.set({ title: M('gear.old'), rows: now, power: was, best: was > will, small: true });
        fresh.set({ title: M('gear.new'), rows: news, power: will, best: will > was, small: true });
        // The green button is the one that makes the player stronger: a quick tap must not lose power.
        keep.set({ kind: was > will ? 'go' : 'wood' });
        take.set({ kind: was > will ? 'wood' : 'go' });
        hint.textContent = M('gear.choose');
      } else {
        old.set({
          title: M('gear.affixes'), rows: now, held,
          onHold: now.length < 2 ? undefined : (at) => {
            if (!held.delete(at) && held.size < now.length - 1) held.add(at);
            draw();
            old.el.querySelectorAll('button')[at]?.focus();
          },
        });
        fill(hint, M('gear.safe'), now.length > 1 && el('br'), now.length > 1 && M('gear.holdHint', { n: E.hold }));
      }
      const price = reroll.price(it, held.size);
      fill(cost, ...price.map((c) => el('span', `m-gear-gets${hub.wallet.has([c]) ? '' : ' lacking'}`, icon(rewardIcon(c)), el('b', '', short(c.n)))));
      go.set({ off: !open || !reroll.can(it, [...held]) });
      keep.set({ off: !open });
      take.set({ off: !open });
      for (const [e, there] of [[fresh.el, !!news], [cost, !news], [go.el, !news], [keep.el, !!news], [take.el, !!news]] as const) e.classList.toggle('hidden', !there);
    };
    draw();
    ctx.head.append(stones.el, gems.el);
    ctx.body.append(el('div', 'm-gear-one roll', hero.el, el('div', 'm-sec m-gear-nums', el('div', 'm-gear-cards', old.el, fresh.el), hint)));
    ctx.foot.append(cost, go.el, keep.el, take.el);
    const { bus } = hub;
    this.off = [bus.on('open', draw), bus.on('grant', draw), bus.on('spend', draw), bag.onTouch(draw)];
  }

  drop(): void {
    for (const stop of this.off.splice(0)) stop();
  }

  private roll(ctx: PanelCtx, uid: number, held: number[]): void {
    const { hub } = this.deps, { bag, reroll } = hub.registry.get('gear'), it = bag.find(uid);
    if (!it) return;
    if (reroll.roll(uid, held)) return void ctx.sound('build');
    ctx.sound('error');
    const lacks = reroll.price(it, held.length).find((c) => !hub.wallet.has([c]));
    if (lacks) ctx.toast(M('city.short', { name: M(`ui.good.${lacks.k}`), n: lacks.n - hub.wallet.count(lacks.k) }), rewardIcon(lacks));
  }
}
