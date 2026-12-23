// One of the two activity bars, the day's or the week's: how much there is, how long it lasts, its
// three chests, and what is in the one that is looked at (the next one, until another is tapped).

import type { MetaHub } from '../core/metaHub';
import { Countdown } from '../ui/Countdown';
import { el, text } from '../ui/el';
import { M } from '../ui/MetaLang';
import { MilestoneBar, type Milestone } from '../ui/MilestoneBar';
import { RewardRow } from '../ui/RewardRow';
import type { Chest, DayBook, Span } from './DayBook';

const CHESTS = ['chest_wood', 'chest_silver', 'chest_gold'] as const;

export class ActBar {
  readonly el: HTMLElement;
  private readonly have = el('b', 'm-tasks-have');
  private readonly bar = new MilestoneBar(0, [], (i) => this.tapped(i));
  private readonly at = el('span', 'm-hint');
  private readonly inside = new RewardRow([], { size: 's' });
  private readonly clock: Countdown;
  private pick: number | null = null;
  private was = '';

  constructor(private readonly hub: MetaHub, private readonly book: DayBook, readonly span: Span, private readonly onOpen: (c: Chest) => void) {
    this.clock = new Countdown({
      until: this.end(), now: () => hub.clock.now(),
      words: (t) => M(span === 'day' ? 'tasks.left' : 'tasks.weekLeft', { t }),
      // the hub says that a day has begun, and with it everyone who waits for one
      onEnd: () => hub.look(),
    });
    this.el = el(
      'section', `m-sec m-tasks-bar ${span}`,
      el('div', 'm-tasks-top', el('b', 'm-tasks-span', M(span === 'day' ? 'tasks.today' : 'tasks.week')), this.have, this.clock.el),
      this.bar.el,
      el('div', 'm-tasks-in', this.at, this.inside.el),
    );
    this.draw();
  }

  draw(): void {
    const chests = this.book.chests(this.span), act = this.book.act(this.span), says = JSON.stringify([act, chests, this.pick]);
    if (says === this.was) return;
    this.was = says;
    text(this.have, String(act));
    this.bar.set(act, chests.map((c): Milestone => ({ at: c.at, state: c.state, chest: CHESTS[c.i] })));
    const seen = chests[this.pick ?? chests.findIndex((c) => c.state !== 'taken')] ?? chests.at(-1)!;
    text(this.at, M('tasks.at', { n: seen.at }));
    this.inside.set(seen.rewards);
    this.clock.set({ until: this.end() });
  }

  stop(): void {
    this.clock.stop();
  }

  private end(): number {
    const { clock } = this.hub;
    return clock.now() + clock.left(this.span);
  }

  private tapped(i: number): void {
    const c = this.book.chests(this.span)[i];
    if (!c) return;
    if (c.state === 'ready') {
      this.pick = null;
      return this.onOpen(c);
    }
    this.pick = i;
    this.draw();
  }
}
