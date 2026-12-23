// One relic: what it is good for, what its next level costs and changes, and taking it along. Everything
// is written over in place when the save changes, so the button under the player's thumb stays the same
// button from level to level.
//
// A relic only counts while it is taken along. The power beside its levels is therefore the player's
// with this one along, whichever it is now; what changing over would bring stands apart, above.

import type { Save } from '../../save';
import { RELIC_DUP_SHARDS } from '../core/economy/relics';
import type { MetaDeps } from '../core/metaDeps';
import { CompareBlock, type CompareRow } from '../ui/CompareBlock';
import { CurrencyPill } from '../ui/CurrencyPill';
import { el, text } from '../ui/el';
import { HeroHead } from '../ui/HeroHead';
import { MetaButton } from '../ui/MetaButton';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { ProgressBar } from '../ui/ProgressBar';
import { isRelic, RELIC_IDS, relicStats } from './effects';
import { giftRows, relicIcon, relicName, relicWhat } from './relicText';
import './relics.css';

/** Which relic `arg` means, as a number or written; the first for anything else. */
const relicOf = (arg: unknown): number => (isRelic(Number(arg)) ? Number(arg) : RELIC_IDS[0]!);

export class RelicPanel implements MetaPanel {
  private off: Array<() => void> = [];

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  build(ctx: PanelCtx, arg?: unknown): void {
    const { hub } = this.deps, id = relicOf(arg), relics = hub.registry.get('relics');
    const pill = new CurrencyPill('rw_crowns', 0, M('ui.good.crowns'));
    const hero = new HeroHead({ icon: relicIcon(id), name: relicName(id), sub: relicWhat(id) });
    const stage = el('div', 'm-relics-hero', hero.el);
    const shards = new ProgressBar(0, 1);
    shards.el.setAttribute('aria-label', M('ui.good.shard'));
    const more = new MetaButton({ label: M('ui.more'), kind: 'wood', size: 's', onTap: () => this.whence(ctx) });
    const row = el('div', 'm-relics-shards', shards.el, more.el);
    const title = el('h3', 'm-secTitle'), gives = new CompareBlock([]);
    const swap = new CompareBlock([]);
    swap.el.classList.add('m-relics-swap');
    const wear = new MetaButton({ label: '', kind: 'wood', onTap: () => void ctx.sound(relics.wear(id) ? 'build' : 'error') });
    const up = new MetaButton({ label: '', onTap: () => this.raise(ctx, id, stage) });
    const find = new MetaButton({ label: M('relics.find'), onTap: () => ctx.open('recruit', 'relics') });

    const draw = (): void => {
      const lv = relics.level(id), step = relics.next(id), worn = relics.worn() === id, open = hub.gate.open('relics');
      const crowns = hub.wallet.count('crowns');
      pill.set(crowns);
      hero.set({ lv: lv || undefined });
      if (step) shards.set(hub.wallet.count('shard'), step.shards);
      else shards.set(1, 1, M('ui.max'));
      row.classList.toggle('hidden', !lv);
      text(title, lv ? '' : M('relics.unfound'));
      gives.set(this.gives(id, lv));
      if (lv && !worn) {
        const now = hub.power(), then = this.powerWith(id, lv);
        swap.set([{ label: M('relics.along'), icon: 'st_power', now: String(now), after: String(then) }]);
        swap.el.classList.toggle('down', then < now);
      }
      swap.el.classList.toggle('hidden', !lv || worn);
      wear.set({ label: M(worn ? 'relics.worn' : 'relics.wear'), off: worn || !open, dot: open && !relics.worn() });
      up.set({
        label: M(step ? 'ui.upgrade' : 'ui.max'),
        price: step && { icon: 'rw_crowns', n: step.crowns, lacking: crowns < step.crowns },
        off: !step || !open,
        dot: open && worn && relics.ready(id),
      });
      // last: a button's set() writes its classes afresh
      for (const [b, there] of [[wear, lv > 0], [up, lv > 0], [find, !lv && hub.gate.open('recruit')]] as const) b.el.classList.toggle('hidden', !there);
    };
    draw();
    ctx.head.append(pill.el);
    ctx.body.append(el('div', 'm-relics-split one', stage, el('div', 'm-sec m-relics-nums', row, title, gives.el), swap.el));
    ctx.foot.append(wear.el, up.el, find.el);
    const { bus } = hub;
    this.off = [bus.on('open', draw), bus.on('grant', draw), bus.on('spend', draw), bus.on('relicWorn', draw)];
  }

  drop(): void {
    for (const stop of this.off.splice(0)) stop();
  }

  /** What it gives now and after the next level; of one not found yet, what it would give to begin with. */
  private gives(id: number, lv: number): CompareRow[] {
    const relics = this.deps.hub.registry.get('relics'), at = lv || 1, top = !lv || !relics.next(id);
    const camp = (l: number): number => relics.camp(relicStats(id, l).find((s) => s.stat === 'camp')?.n ?? 0);
    const now = giftRows(id, at, camp), then = top ? [] : giftRows(id, at + 1, camp);
    const rows = now.map(({ label, icon, value }, i): CompareRow => ({ label, icon, now: value, after: then[i]?.value }));
    if (!lv) return rows;
    return [{ label: M('ui.power'), icon: 'st_power', now: String(this.powerWith(id, lv)), after: top ? undefined : String(this.powerWith(id, lv + 1)) }, ...rows];
  }

  /** The player's power with relic `id` along at level `lv`. */
  private powerWith(id: number, lv: number): number {
    const { hub } = this.deps;
    const then: Save = hub.trial((meta) => {
      meta.relics.lv[id] = lv;
      meta.relics.worn[0] = id;
    });
    return hub.power(then);
  }

  private raise(ctx: PanelCtx, id: number, stage: HTMLElement): void {
    const { hub } = this.deps, relics = hub.registry.get('relics'), step = relics.next(id);
    if (!step) return;
    if (relics.upgrade(id)) {
      ctx.sound('build');
      stage.classList.remove('up');
      void stage.offsetWidth; // so that a second level in a row jumps again
      stage.classList.add('up');
      return;
    }
    ctx.sound('error');
    const short = step.shards - hub.wallet.count('shard');
    if (short > 0) ctx.toast(M('city.short', { name: M('ui.good.shard'), n: short }), 'rw_shard');
    else ctx.toast(M('ui.lacking', { name: M('ui.good.crowns') }), 'rw_crowns');
  }

  /** Where the shards come from. */
  private whence(ctx: PanelCtx): void {
    const { hub } = this.deps;
    ctx.info({
      icon: 'rw_shard',
      name: M('ui.good.shard'),
      text: M('relics.source', { n: RELIC_DUP_SHARDS }),
      owned: hub.wallet.count('shard'),
      onSource: hub.gate.open('recruit') ? () => ctx.open('recruit', 'relics') : undefined,
    });
  }
}
