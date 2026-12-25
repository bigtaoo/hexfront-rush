// One line on the battle page: what the day still has. The expedition's run, the first wins of the
// modes there are, and when the mine cart is full; with the first two done, when they are new again.
// It reads everything anew each time the page looks round, so a midnight that passes shows by itself.

import { i18n } from '../../../shared/i18n';
import type { MetaHub } from '../core/metaHub';
import type { MetaMode } from '../core/metaMode';
import type { SystemId } from '../core/systems';
import { STEPS } from '../exped/exped';
import { el } from '../ui/el';
import { M } from '../ui/MetaLang';
import { dotted } from '../ui/words';

const MINUTE = 60_000;
/** The modes with a first win of the day, and the system each waits for. */
const WINS: ReadonlyArray<readonly [MetaMode, SystemId | null]> = [['stage', null], ['quick', null], ['daily', null], ['arena', 'arena'], ['exped', 'exped'], ['elite', 'elite']];

export class TodayLine {
  readonly el: HTMLElement = el('p', 'm-home-today');
  private said = '';

  constructor(private readonly hub: MetaHub) {
    this.el.dataset.keep = ''; // a guide's words go over it (GuideMark.ts)
    this.draw();
  }

  draw(): void {
    const says = this.says();
    if (says === this.said) return;
    this.said = says;
    this.el.textContent = says;
    this.el.classList.toggle('hidden', !says);
  }

  private says(): string {
    const { gate, save } = this.hub;
    if (!save.tutorialDone || !gate.open('rewards')) return '';
    const parts: string[] = [], wins = WINS.filter(([, sys]) => !sys || gate.open(sys)), rewards = this.hub.registry.get('rewards');
    let done = true;
    const count = (name: string, have: number, of: number): void => {
      done &&= have >= of;
      parts.push(`${name} ${have}/${of}`);
    };
    if (gate.open('exped')) {
      const run = this.hub.registry.get('exped').run();
      count(M('ui.sys.exped'), run.over || run.step >= STEPS ? 1 : 0, 1);
    }
    count(M('home.todayWins'), wins.filter(([mode]) => !rewards.firstWinOpen(mode)).length, wins.length);
    return dotted([...(done ? [M('home.todayDone', { t: this.fresh() })] : parts), ...this.cart()]);
  }

  private cart(): string[] {
    if (!this.hub.gate.open('idle')) return [];
    const { full, ms, cap } = this.hub.registry.get('idle').load();
    return [full ? M('idle.full') : M('home.todayCart', { t: TodayLine.span(cap - ms) })];
  }

  /** The time of day of the next midnight the game goes by (UTC), on the player's own clock. */
  private fresh(): string {
    const { clock } = this.hub;
    return new Intl.DateTimeFormat(i18n.lang, { hour: 'numeric', minute: '2-digit' }).format(clock.now() + clock.left('day'));
  }

  /** Whole hours, then whole minutes in the last one, rounded up, as the player's language writes them.
   *  Turkish has "s" for an hour at its shortest, which reads as a second. */
  private static span(ms: number): string {
    const m = Math.ceil(ms / MINUTE), hours = m > 60;
    return new Intl.NumberFormat(i18n.lang, { style: 'unit', unit: hours ? 'hour' : 'minute', unitDisplay: i18n.lang === 'tr' ? 'short' : 'narrow' }).format(hours ? Math.ceil(m / 60) : m);
  }
}
