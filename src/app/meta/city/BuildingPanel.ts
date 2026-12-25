// One building: how it looks, what its next level costs and changes, and what its milestones bring.
// Everything is written over in place when the save changes, so the button under the player's thumb
// stays the same button from level to level.

import type { MetaDeps } from '../core/metaDeps';
import { BUILDINGS, type Building } from '../core/metaState';
import { CompareBlock, type CompareRow } from '../ui/CompareBlock';
import { CurrencyPill } from '../ui/CurrencyPill';
import { el, text } from '../ui/el';
import { LevelBadge } from '../ui/LevelBadge';
import { MetaButton } from '../ui/MetaButton';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { ProgressBar } from '../ui/ProgressBar';
import { BuildingPic } from '../ui/BuildingPic';
import { added } from '../ui/percent';
import { frameOf, stepText, WORDS } from './buildingText';
import { each, gainOf } from './gains';
import { MilestoneList } from './MilestoneList';
import './city.css';

/** Which building `arg` means: its name, or its place in BUILDINGS, as a number or written. */
export function buildingOf(arg: unknown): Building {
  return BUILDINGS.find((b) => b === arg) ?? BUILDINGS[Number(arg)] ?? BUILDINGS[0];
}

export class BuildingPanel implements MetaPanel {
  private off: Array<() => void> = [];

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  build(ctx: PanelCtx, arg?: unknown): void {
    const { hub } = this.deps, b = buildingOf(arg), words = WORDS[b], city = hub.registry.get('city');
    const pill = new CurrencyPill('rw_crowns', 0, M('ui.good.crowns'));
    const pic = new BuildingPic(frameOf(b, city.level(b))), level = new LevelBadge(1);
    const brings = el('p', 'm-sub m-city-note'), away = el('p', 'm-sub m-city-note');
    const stage = el(
      'div', 'm-hero m-city-hero',
      el('div', 'm-stand', pic.el),
      el('div', 'm-heroText', el('h3', 'm-heroName', words.name()), el('div', 'm-facts', level.el), brings, away),
    );
    const plans = new ProgressBar(0, 1);
    plans.el.setAttribute('aria-label', M('ui.good.plans'));
    const more = new MetaButton({ label: M('ui.more'), kind: 'wood', size: 's', onTap: () => this.whence(ctx) });
    const row = el('div', 'm-city-plans', plans.el, more.el);
    const compared = new CompareBlock([]), miles = new MilestoneList(b, 1);
    const up = new MetaButton({ label: '', onTap: () => this.raise(ctx, b, stage) });

    const draw = (): void => {
      const lv = city.level(b), step = city.next(b), crowns = hub.wallet.count('crowns');
      pill.set(crowns);
      pic.set(frameOf(b, lv));
      level.set(lv);
      text(brings, this.brings(b));
      text(away, b === 'mine' && hub.gate.open('idle') ? M('city.away') : '');
      row.classList.toggle('hidden', !step);
      if (step) plans.set(hub.wallet.count('plans'), step.plans);
      compared.set(this.compared(b));
      miles.set(lv);
      up.set({
        label: M(step ? 'ui.upgrade' : 'ui.max'),
        price: step && { icon: 'rw_crowns', n: step.crowns, lacking: crowns < step.crowns },
        off: !step || !hub.gate.open('city'),
        dot: hub.gate.open('city') && city.ready(b),
      });
    };
    draw();
    ctx.head.append(pill.el);
    ctx.body.append(el(
      'div', 'm-city-split',
      stage,
      el('div', 'm-sec m-city-nums', row, compared.el),
      miles.el,
    ));
    ctx.foot.append(up.el);
    this.off = [hub.bus.on('open', draw), hub.bus.on('grant', draw), hub.bus.on('spend', draw)];
  }

  drop(): void {
    for (const stop of this.off.splice(0)) stop();
  }

  /** What the levels bring. A share the matches do not play as it is is not promised a level: it says
   *  instead which level is the next to change something, and to what. */
  private brings(b: Building): string {
    const what = WORDS[b].level();
    if (Number.isInteger(each(b))) return M('city.each', { what, n: added(each(b)) });
    const next = this.deps.hub.registry.get('city').nextPlayed(b);
    return next ? M('city.then', { lv: M('ui.lv', { n: next.at }), what, n: added(next.percent) }) : '';
  }

  /** What a level changes: the player's power, and what the building brings by itself, all its levels
   *  together, as a match has it. */
  private compared(b: Building): CompareRow[] {
    const { hub } = this.deps, city = hub.registry.get('city'), lv = city.level(b), words = WORDS[b];
    const next = city.next(b) && city.raised(b), now = gainOf(b, lv), then = next && gainOf(b, lv + 1);
    return [
      { label: M('ui.power'), icon: 'st_power', now: String(hub.power()), after: next ? String(hub.power(next)) : undefined },
      { label: words.level(), icon: words.levelIcon, now: added(city.played(b)), after: next ? added(city.played(b, next)) : undefined },
      { label: words.step(), icon: words.stepIcon, now: stepText(b, now.step), after: then ? stepText(b, then.step) : undefined },
    ];
  }

  private raise(ctx: PanelCtx, b: Building, stage: HTMLElement): void {
    const { hub } = this.deps, city = hub.registry.get('city'), step = city.next(b);
    if (!step) return;
    if (city.upgrade(b)) {
      ctx.sound('build');
      stage.classList.remove('up');
      void stage.offsetWidth; // so that a second level in a row jumps again
      stage.classList.add('up');
      return;
    }
    ctx.sound('error');
    const plans = step.plans - hub.wallet.count('plans'), crowns = step.crowns - hub.wallet.count('crowns');
    if (plans > 0) ctx.toast(M('city.short', { name: M('ui.good.plans'), n: plans }), 'rw_plans');
    if (crowns > 0) ctx.toast(M('city.short', { name: M('ui.good.crowns'), n: crowns }), 'rw_crowns');
  }

  /** Where the plans come from. */
  private whence(ctx: PanelCtx): void {
    ctx.info({ icon: 'rw_plans', name: M('ui.good.plans'), text: M('city.source'), owned: this.deps.hub.wallet.count('plans') });
  }
}
