// The two lines on what the next match is good for: against the gate and the tables, never numbers.

import { beforeAll, beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { metaRig } from '../../../test/metaRig';
import { COMMANDER_MAX, xpAt } from '../core/economy/commander';
import { TASKS_ECONOMY } from '../core/economy/tasks';
import { SYSTEM_IDS } from '../core/systems';
import { NextUnlock } from '../home/NextUnlock';
import { TasksSystem } from '../tasks/tasks';
import { M, metaLang } from '../ui/MetaLang';
import { fakeDom } from '../ui/test/fakeDom';
import { NextUp } from './NextUp';

beforeAll(() => metaLang.load());
beforeEach(() => void fakeDom());
afterEach(() => vi.unstubAllGlobals());

const rig = (level: number, over = 0) => {
  const r = metaRig({ level, makers: { tasks: (h) => new TasksSystem(h) } });
  r.hub.start();
  r.save.meta.xp = xpAt(level) + over;
  return Object.assign(r, { lines: () => new NextUp(r.hub).lines() });
};

describe('what the next match is good for', () => {
  it('says how far the next level is, and what opens there', () => {
    const at = (lv: number) => new NextUnlock(rig(lv).hub).at(lv + 1, SYSTEM_IDS);
    const levels = Array.from({ length: 20 }, (_, i) => i + 1);
    const opens = levels.find((lv) => at(lv).length)!, plain = levels.find((lv) => !at(lv).length)!;
    const names = at(opens).map((id) => M(`ui.sys.${id}`)).join(', ');
    expect(rig(opens, 3).lines()[0]).toBe(M('rewards.nextOpens', { xp: xpAt(opens + 1) - xpAt(opens) - 3, n: opens + 1, name: names }));
    expect(rig(plain, 3).lines()[0]).toBe(M('rewards.nextLevel', { xp: xpAt(plain + 1) - xpAt(plain) - 3, n: plain + 1 }));
  });

  it('says how much activity the next chest asks for, once there are tasks', () => {
    expect(rig(1).lines()).toHaveLength(1);
    const r = rig(20), { day } = TASKS_ECONOMY, m = r.save.meta;
    r.hub.registry.get('tasks').day.today();
    m.tasks.act = day[0].at - 5;
    expect(r.lines()[1]).toBe(M('rewards.nextChest', { n: 5 }));
    m.tasks.act = day[0].at;
    expect(r.lines()[1]).toBe(M('rewards.nextChest', { n: day[1].at - day[0].at }));
    m.tasks.act = day[2].at;
    expect(r.lines()).toHaveLength(1);
  });

  it('has nothing left to say of levels at the last one', () => {
    expect(rig(COMMANDER_MAX).lines().join()).not.toContain('XP');
  });
});
