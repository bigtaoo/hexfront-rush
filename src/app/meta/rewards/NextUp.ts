// What the next match is good for, under what this one brought: how far the next commander level is
// and what opens there, how much activity the day's next chest still asks for. The numbers come from
// the tables and the gate, none is written here.

import { commanderLevel, COMMANDER_MAX, xpAt } from '../core/economy/commander';
import type { MetaHub } from '../core/metaHub';
import { SYSTEM_IDS } from '../core/systems';
import { NextUnlock } from '../home/NextUnlock';
import { M } from '../ui/MetaLang';
import { listed } from '../ui/words';

export type NextHub = Pick<MetaHub, 'gate' | 'save' | 'registry'>;

export class NextUp {
  private readonly locks: NextUnlock;

  constructor(private readonly hub: NextHub) {
    this.locks = new NextUnlock(hub);
  }

  /** None, one or both of the lines. */
  lines(): string[] {
    return [this.level(), this.chest()].filter((s): s is string => !!s);
  }

  private level(): string | null {
    const { xp } = this.hub.save.meta, n = commanderLevel(xp) + 1;
    if (n > COMMANDER_MAX) return null;
    const left = xpAt(n) - xp, opens = this.locks.at(n, SYSTEM_IDS);
    return opens.length
      ? M('rewards.nextOpens', { xp: left, n, name: listed(opens.map((id) => M(`ui.sys.${id}`))) })
      : M('rewards.nextLevel', { xp: left, n });
  }

  private chest(): string | null {
    const { gate, registry } = this.hub;
    if (!gate.built('tasks') || !gate.open('tasks')) return null;
    const { day } = registry.get('tasks'), next = day.chests('day').find((c) => c.state === 'wait');
    return next ? M('rewards.nextChest', { n: next.at - day.act('day') }) : null;
  }
}
