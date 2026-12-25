// Every achievement with what it pays: those that wait to be taken, those under way, the taken.

import { T } from '../../../shared/i18n';
import { bigName } from '../arena/tierFace';
import type { MetaDeps } from '../core/metaDeps';
import type { Reward } from '../core/reward';
import { el, text } from '../ui/el';
import type { RowItem } from '../ui/ListRow';
import { MetaButton } from '../ui/MetaButton';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { RowList } from '../ui/RowList';
import type { AchView } from './AchBook';
import type { Ach } from './achList';
import './tasks.css';

const STEPS = ['', ' I', ' II', ' III', ' IV'];

/** An achievement's name and what it asks. */
export function achWords(a: Ach): { name: string; asks: string } {
  if (a.old !== null) return { name: T(`ach_${a.old}`), asks: T(`ach_${a.old}_d`) };
  const name = `${M(`tasks.ach.${a.feat}`)}${STEPS[a.step]}`;
  return { name, asks: M(`tasks.ach.${a.feat}_d`, a.feat === 'tier' ? { name: bigName(a.n) } : { n: a.n }) };
}

export class AchievementsPanel implements MetaPanel {
  private off: Array<() => void> = [];
  private draw: () => void = () => undefined;

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  title(): string {
    return T('achievements');
  }

  build(ctx: PanelCtx): void {
    const { hub } = this.deps, { ach } = hub.registry.get('tasks');
    const sum = el('p', 'm-secTitle'), list = new RowList([]);
    const all = new MetaButton({ label: M('ui.claimAll'), kind: 'gold', onTap: () => this.gain(ctx, ach.claim()) });
    this.draw = () => {
      const views = ach.list();
      text(sum, M('tasks.earned', { n: views.filter((v) => v.state !== 'wait').length, all: views.length }));
      list.set(views.map((v) => this.row(ctx, v)));
      all.set({ off: !views.some((v) => v.state === 'ready') });
    };
    this.draw();
    ctx.body.append(el('div', 'm-sec m-tasks-achs', sum, list.el));
    ctx.foot.append(all.el);
    this.off = (['open', 'achieved'] as const).map((name) => hub.bus.on(name, () => this.draw()));
  }

  drop(): void {
    for (const stop of this.off.splice(0)) stop();
  }

  private row(ctx: PanelCtx, { ach, state, got }: AchView): RowItem {
    const { name, asks } = achWords(ach);
    // a tier is no number to a player
    const bar = state === 'wait' && got && got.need > 1 && !(ach.old === null && ach.feat === 'tier');
    return {
      key: String(ach.id), title: name, sub: asks, icon: ach.icon, state: state === 'taken' ? 'taken' : 'plain',
      bar: bar ? { value: got.have, max: got.need } : undefined,
      rewards: state === 'taken' ? undefined : ach.gift,
      button: state === 'ready' ? { label: M('ui.claim'), kind: 'gold', onTap: () => this.gain(ctx, this.deps.hub.registry.get('tasks').ach.claim(ach.id)) } : undefined,
    };
  }

  private gain(ctx: PanelCtx, got: readonly Reward[]): Promise<void> | void {
    this.draw();
    return got.length ? ctx.gain(got) : undefined;
  }
}
