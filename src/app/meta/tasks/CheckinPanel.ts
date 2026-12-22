// The seven days: what each gives, which are taken, today's to take. It comes up by itself once a day
// (TasksSystem.greets) until it has been seen, and goes once today's is taken.

import type { MetaDeps } from '../core/metaDeps';
import { Countdown } from '../ui/Countdown';
import { el, fill } from '../ui/el';
import { MetaButton } from '../ui/MetaButton';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { RewardTile } from '../ui/RewardTile';
import './tasks.css';

export class CheckinPanel implements MetaPanel {
  private off: Array<() => void> = [];
  private clock: Countdown | null = null;

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  title(): string {
    return M('tasks.checkin');
  }

  build(ctx: PanelCtx): void {
    const { hub } = this.deps, { check } = hub.registry.get('tasks');
    const days = el('ol', 'm-tasks-days'), hint = el('p', 'm-hint m-tasks-hint', M('tasks.checkinHint'));
    const claim = new MetaButton({
      label: M('ui.claim'), kind: 'gold',
      onTap: async () => {
        const got = check.claim();
        draw();
        if (got.length) await ctx.gain(got);
        if (ctx.alive) ctx.close();
      },
    });
    const clock = this.clock = new Countdown({ until: 0, now: () => hub.clock.now(), words: (t) => M('tasks.next', { t }), onEnd: () => hub.look() });
    const draw = (): void => {
      const due = check.due(hub.save, hub.clock.moment());
      fill(days, ...check.days().map((d, i) => el(
        'li', `m-tasks-day ${d.state}`,
        el('b', '', M('tasks.day', { n: i + 1 })),
        ...d.rewards.map((r) => new RewardTile(r, { state: d.state === 'locked' ? 'plain' : d.state, onTap: (x) => ctx.info(x) }).el),
      )));
      claim.set({ off: !due, label: M(due ? 'ui.claim' : 'ui.claimed') });
      clock.el.classList.toggle('hidden', due);
      if (!due) clock.set({ until: hub.clock.now() + hub.clock.left('day') });
    };
    draw();
    check.looked();
    ctx.body.append(el('div', 'm-sec', days, hint, el('p', 'm-tasks-next', clock.el)));
    ctx.foot.append(claim.el);
    this.off = (['open', 'day'] as const).map((name) => hub.bus.on(name, draw));
  }

  drop(): void {
    for (const stop of this.off.splice(0)) stop();
    this.clock?.stop();
    this.clock = null;
  }
}
