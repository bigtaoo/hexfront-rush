// The achievements' rewards. The first twelve are earned and shown as they always were (result.ts
// writes Save.ach); here they only pay. The others are earned here, from what the save holds, and
// written down once they are, so a number that goes down again takes none away. A reward waits until
// it is taken, and each is taken once: who earned one before there was a reward finds it waiting.

import { achProgress, type AchProgress } from '../../achProgress';
import { dayNumber } from '../../campaign';
import type { Save } from '../../save';
import { addUp } from '../commander/addUp';
import type { MetaHub } from '../core/metaHub';
import type { Reward } from '../core/reward';
import { ACHS, haveOf, NEW_ACHS, OLD_ACHS, type Ach } from './achList';

export interface AchView {
  ach: Ach;
  state: 'ready' | 'wait' | 'taken';
  /** How far it is along; null for a feat of one match. */
  got: AchProgress | null;
}

export class AchBook {
  /** The old twelve's bits as last looked at: a match that adds one says so. */
  private known = 0;

  constructor(private readonly hub: MetaHub) {}

  /** A save is there, a new one maybe. */
  begin(): void {
    this.known = this.hub.save.ach;
    this.sweep();
  }

  /** Writes down what has been earned since the last look, and says it. */
  sweep(): void {
    const { hub } = this, { save } = hub;
    if (!hub.gate.open('tasks')) return;
    const { ach } = save.meta;
    const fresh = NEW_ACHS.filter((a) => !ach.got.includes(a.id) && haveOf(a, save) >= a.n).map((a) => a.id);
    if (fresh.length) {
      ach.got = [...ach.got, ...fresh].sort((a, b) => a - b);
      hub.persist();
    }
    const olds = OLD_ACHS.filter((_, i) => save.ach & ~this.known & (1 << i)).map((a) => a.id);
    this.known = save.ach;
    for (const id of [...olds, ...fresh]) hub.bus.emit('achieved', { id });
  }

  static earned(a: Ach, save: Save): boolean {
    return a.old !== null ? (save.ach & (1 << (a.id - 1))) !== 0 : save.meta.ach.got.includes(a.id) || haveOf(a, save) >= a.n;
  }

  /** Earned and not taken. */
  waiting(save: Save): Ach[] {
    return ACHS.filter((a) => AchBook.earned(a, save) && !save.meta.ach.paid.includes(a.id));
  }

  /** All of them, those that wait to be taken first, then those under way, then the taken. */
  list(save: Save = this.hub.save): AchView[] {
    // a lapsed streak counts nothing, as in the game's own list (pauseMenu.ts)
    const streak = save.streak > 0 && save.streakDay >= dayNumber(this.hub.clock.now()) - 1 ? save.streak : 0;
    const all = ACHS.map((ach): AchView => {
      const state = save.meta.ach.paid.includes(ach.id) ? 'taken' : AchBook.earned(ach, save) ? 'ready' : 'wait';
      const got = ach.old !== null ? achProgress(ach.old, { stages: save.stages, hard: save.hard, streak }) : { have: Math.min(ach.n, haveOf(ach, save)), need: ach.n };
      return { ach, state, got };
    });
    return (['ready', 'wait', 'taken'] as const).flatMap((s) => all.filter((v) => v.state === s));
  }

  /** Takes one reward, or all that wait: what really came. */
  claim(id?: number): Reward[] {
    const { hub } = this;
    if (!hub.gate.open('tasks')) return [];
    const list = this.waiting(hub.save).filter((a) => id === undefined || a.id === id);
    if (!list.length) return [];
    // written down first: what is paid for was earned
    this.sweep();
    const got = hub.wallet.grant(addUp(list.flatMap((a) => a.gift)), 'achieve', () => {
      const { ach } = hub.save.meta;
      ach.paid = [...new Set([...ach.paid, ...list.map((a) => a.id)])].sort((a, b) => a - b);
    });
    for (const a of list) hub.bus.emit('achieveClaim', { id: a.id });
    return got;
  }
}
