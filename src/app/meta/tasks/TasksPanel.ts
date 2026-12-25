// What to do today: the day's bar with its chests, the six tasks, the week's bar, and the ways to the
// check-in and the achievements. A task's row leads to where it is done; one drawn task a day can be
// swapped for another.

import type { MetaDeps } from '../core/metaDeps';
import type { Reward } from '../core/reward';
import { el, fill, tap, text } from '../ui/el';
import type { RowItem } from '../ui/ListRow';
import { MetaButton } from '../ui/MetaButton';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import type { PanelId } from '../ui/panelList';
import { RewardRow } from '../ui/RewardRow';
import { RowList } from '../ui/RowList';
import { T } from '../../../shared/i18n';
import { ActBar } from './ActBar';
import type { TaskView } from './DayBook';
import { LateNote } from './LateNote';
import type { TaskDef } from './taskPool';
import type { TasksSystem } from './tasks';
import './tasks.css';

const SWAP_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h14l-4-4M20 15H6l4 4" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export const taskName = (t: TaskDef): string => M(`tasks.do.${t.key}`, { n: t.n });

export class TasksPanel implements MetaPanel {
  private off: Array<() => void> = [];
  private bars: ActBar[] = [];
  private draw: () => void = () => undefined;

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  private get sys(): TasksSystem {
    return this.deps.hub.registry.get('tasks');
  }

  build(ctx: PanelCtx): void {
    const { hub } = this.deps, { day, check, ach } = this.sys;
    this.bars = (['day', 'week'] as const).map((span) => new ActBar(hub, day, span, (c) => void this.gain(ctx, day.open({ span, i: c.i }))));

    const list = new RowList([]), hint = el('p', 'm-hint m-tasks-hint');
    // the whole row is the way there, for a thumb; the button is it for the keyboard
    list.el.addEventListener('click', (e) => {
      const hit = e.target as Element, row = hit.closest('.m-row');
      if (!row || hit.closest('button')) return;
      const t = day.tasks()[[...row.parentElement!.children].indexOf(row)];
      if (t && !t.done) this.go(ctx, t.def);
    });
    const door = (label: string, icon: 'in_checkin' | 'in_achievements', to: 'tasks.checkin' | 'tasks.achievements'): MetaButton =>
      new MetaButton({ label, icon, kind: 'wood', size: 's', onTap: () => ctx.open(to) });
    const toCheck = door(M('tasks.checkin'), 'in_checkin', 'tasks.checkin'), toAch = door(T('achievements'), 'in_achievements', 'tasks.achievements');
    const all = new MetaButton({ label: M('ui.claimAll'), kind: 'gold', onTap: () => this.gain(ctx, day.open()) });
    const late = el('div', 'm-tasks-late');

    this.draw = () => {
      for (const b of this.bars) b.draw();
      const tasks = day.tasks(), now = hub.clock.moment();
      list.set(tasks.map((t) => this.row(ctx, t)));
      hint.classList.toggle('hidden', !tasks.some((t) => t.swap));
      text(hint, M(tasks.some((t) => t.stuck) ? 'tasks.swapNone' : 'tasks.swapHint'));
      all.set({ off: !day.ready(hub.save, now).length });
      toCheck.set({ dot: check.due(hub.save, now) });
      toAch.set({ dot: ach.waiting(hub.save).length > 0 });
      const note = new LateNote(hub.save).read();
      late.classList.toggle('hidden', !note);
      fill(late, note && el('p', '', M('tasks.late')), note && new RewardRow(note.rewards, { size: 's' }).el);
    };
    this.draw();

    ctx.body.append(late, el(
      'div', 'm-tasks',
      el('div', 'm-tasks-doors', toCheck.el, toAch.el),
      this.bars[0]!.el, el('div', 'm-sec m-tasks-list', list.el, hint), this.bars[1]!.el,
    ));
    ctx.foot.append(all.el);
    this.off = (['open', 'day', 'activity', 'grant', 'achieved', 'checkin'] as const).map((name) => hub.bus.on(name, () => this.draw()));
  }

  drop(): void {
    for (const stop of this.off.splice(0)) stop();
    for (const b of this.bars.splice(0)) b.stop();
    // it has been on the screen: the note is read
    const { hub } = this.deps, note = new LateNote(hub.save);
    if (!note.read()) return;
    note.clear();
    hub.persist();
  }

  private row(ctx: PanelCtx, t: TaskView): RowItem {
    const { def } = t, name = taskName(def);
    let right: HTMLButtonElement | undefined;
    if (t.swap) {
      right = tap('m-tasks-swap', () => this.swap(ctx, def.id), `${M('tasks.swap')}: ${name}`);
      right.innerHTML = SWAP_SVG;
      right.disabled = t.stuck;
    }
    return {
      key: String(def.id), title: name, icon: def.icon, sub: M('tasks.worth', { n: t.worth }), right,
      bar: def.n > 1 && !t.done ? { value: t.have, max: def.n } : undefined,
      button: { label: M('ui.go'), onTap: () => this.go(ctx, def) },
      state: t.done ? 'taken' : 'plain',
    };
  }

  /** To where the task is done. The battle page is what this panel lies on: it only has to go. */
  private go(ctx: PanelCtx, def: TaskDef): void {
    if (def.go === 'home') ctx.close();
    else ctx.open(def.go as PanelId);
  }

  private swap(ctx: PanelCtx, id: number): void {
    const { day } = this.sys, at = day.tasks().findIndex((t) => t.def.id === id);
    if (!day.swap(id)) return this.draw();
    this.draw();
    ctx.toast(M('tasks.swapped', { name: taskName(day.tasks()[at]!.def) }));
  }

  private gain(ctx: PanelCtx, got: readonly Reward[]): Promise<void> | void {
    this.draw();
    return got.length ? ctx.gain(got) : undefined;
  }
}
