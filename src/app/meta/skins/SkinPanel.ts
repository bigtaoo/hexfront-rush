// One castle or flag: what it gives and what one more star would, where it comes from, putting it on,
// buying it and its stars. It counts by being owned, so the power beside it is the player's own, worn or
// not. Everything is written over in place, so the button under the thumb stays the same from star to star.

import type { MetaDeps } from '../core/metaDeps';
import { SKINS_ECONOMY as E } from '../core/economy/skins';
import { percent } from '../city/buildingText';
import { CompareBlock } from '../ui/CompareBlock';
import { CurrencyPill } from '../ui/CurrencyPill';
import { el, text } from '../ui/el';
import { MetaButton, type ButtonOpts } from '../ui/MetaButton';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import type { PanelId } from '../ui/panelList';
import { StatTable } from '../ui/StatTable';
import { isFull, kindOf, passIn, pctOf, rowOf, SKIN_IDS, spareOf, starsOf } from './skinBook';
import { SkinStage } from './SkinStage';
import { STATS, whence } from './skinText';
import './skins.css';

/** Which skin `arg` means, as a number or written; the first for anything else. */
const skinOf = (arg: unknown): number => SKIN_IDS.find((id) => String(id) === String(arg)) ?? 0;

export class SkinPanel implements MetaPanel {
  private off = (): void => undefined;

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  build(ctx: PanelCtx, arg?: unknown): void {
    const { hub } = this.deps, id = skinOf(arg), kind = kindOf(id), skins = hub.registry.get('skins'), { stat } = rowOf(id);
    const pill = new CurrencyPill('rw_gems', 0, M('ui.good.gems'));
    const stage = new SkinStage(), gives = new CompareBlock([]), from = new StatTable([{ label: M('ui.source'), value: whence(id, hub.clock.season, hub.till.none) }]);
    const note = el('p', 'm-hint m-skins-hint');
    const wear = new MetaButton({ label: '', kind: 'wood', onTap: () => {
      const on = skins.worn(kind) === id;
      ctx.sound((on ? skins.bare(kind) : skins.wear(id)) ? 'build' : 'error');
    } });
    const up = new MetaButton({ label: '', onTap: () => this.raise(ctx, id, stage) });
    const way = this.way(id);
    const go = new MetaButton({ label: M('ui.go'), onTap: () => {
      if (way) return ctx.open(way);
    } });

    const draw = (): void => {
      const { save } = hub, stars = starsOf(save, id), next = skins.next(id), spare = spareOf(save, id), open = hub.gate.open('skins');
      const gems = hub.wallet.count('gems');
      pill.set(gems);
      stage.set({ kind, id, stars, sub: '' });
      const top = stars >= E.starMax;
      gives.set([
        { label: M(STATS[stat].key), icon: STATS[stat].icon, now: percent(pctOf(id, stars)), after: top ? undefined : percent(pctOf(id, stars + 1)) },
        { label: M('ui.power'), icon: 'st_power', now: String(hub.power()), after: top ? undefined : String(this.powerAt(id, stars + 1)) },
      ]);
      text(note, spare ? M('skins.spare', { n: spare }) : isFull(save, id) && rowOf(id).from.by === 'pass' ? M('skins.dup', { n: E.dupGems }) : M('skins.owning'));
      wear.set({ label: M(skins.worn(kind) === id ? 'skins.off' : 'skins.wear'), off: !open });
      const price: ButtonOpts['price'] = next?.by === 'gems' ? { icon: 'rw_gems', n: next.gems, lacking: gems < next.gems } : null;
      up.set({ label: M(top ? 'skins.full' : stars ? 'skins.star' : 'ui.buy'), price, off: !next || !open, dot: open && skins.calls(id) });
      // last: a button's set() writes its classes afresh
      for (const [b, there] of [[wear, stars > 0], [up, stars > 0 || !!next], [go, !stars && !!way]] as const) b.el.classList.toggle('hidden', !there);
    };
    draw();
    ctx.head.append(pill.el);
    ctx.body.append(el('div', 'm-skins-split one', stage.el, el('div', 'm-sec', gives.el, from.el, note)));
    ctx.foot.append(wear.el, up.el, go.el);
    this.off = skins.watch(draw);
  }

  drop(): void {
    this.off();
  }

  /** The player's power with skin `id` at so many stars. */
  private powerAt(id: number, stars: number): number {
    const { hub } = this.deps;
    return hub.power(hub.trial((meta) => void (meta.skins.stars[id] = stars)));
  }

  /** The panel its first copy is found in; null: this one, or none to be had now. */
  private way(id: number): PanelId | null {
    const { hub } = this.deps, { from } = rowOf(id);
    if (from.by === 'arena' && hub.gate.open('arena')) return 'arena.road';
    return from.by === 'pass' && passIn(id, hub.clock.season) === 0 && hub.gate.open('pass') ? 'pass' : null;
  }

  private raise(ctx: PanelCtx, id: number, stage: SkinStage): void {
    const { hub } = this.deps, skins = hub.registry.get('skins'), had = starsOf(hub.save, id) > 0;
    if (had ? skins.starUp(id) : skins.buy(id)) {
      ctx.sound('build');
      return stage.hop();
    }
    ctx.sound('error');
    if (skins.next(id)?.by === 'gems') ctx.toast(M('ui.lacking', { name: M('ui.good.gems') }), 'rw_gems');
  }
}
