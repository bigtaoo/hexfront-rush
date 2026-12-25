// The three panels, on a small DOM (ui/test/fakeDom.ts) over a real hub.

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DAY, grownSave, metaRig, type RigOptions } from '../../../test/metaRig';
import { bigName } from '../arena/tierFace';
import { TASKS_ECONOMY } from '../core/economy/tasks';
import type { MetaDeps } from '../core/metaDeps';
import type { Reward } from '../core/reward';
import { metaLang, M } from '../ui/MetaLang';
import type { PanelCtx } from '../ui/panel';
import { PanelBook } from '../ui/PanelBook';
import type { PanelId } from '../ui/panelList';
import { fakeDom, node } from '../ui/test/fakeDom';
import type { FakeNode } from '../ui/test/fakeNode';
import { achWords } from './AchievementsPanel';
import { ACHS, NEW_ACHS } from './achList';
import en from './lang/en';
import { LateNote } from './LateNote';
import panels from './panels';
import { TaskDraw } from './TaskDraw';
import { LOGIN, MATCH, TASK_POOL } from './taskPool';
import { taskName } from './TasksPanel';

beforeAll(() => metaLang.load());
beforeEach(() => {
  vi.useFakeTimers();
  fakeDom();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const WON = { kind: { kind: 'quick' } as never, mode: 'quick' as const, won: true, secs: 9, goals: 0, flips: 999, units: { ogre: 99 }, builds: { mine: 99 }, events: { chest: 99 } };

function rig(o: RigOptions = {}) {
  const r = metaRig({ level: 2, ...o });
  r.hub.start();
  const deps = { hub: r.hub } as unknown as MetaDeps;
  const open = (id: PanelId) => {
    const body = node(document.createElement('div')), foot = node(document.createElement('div'));
    const gain = vi.fn((_: readonly Reward[]) => Promise.resolve());
    const ctx = { id, body, foot, head: node(document.createElement('div')), alive: true, close: vi.fn(), open: vi.fn(), toast: vi.fn(), info: vi.fn(), sound: vi.fn(), gain };
    const panel = (panels(deps)[id] as () => import('../ui/panel').MetaPanel)();
    panel.build(ctx as unknown as PanelCtx);
    return { body, foot, gain, ctx, panel, main: foot.querySelectorAll('button')[0]! };
  };
  return Object.assign(r, { deps, open, sys: r.hub.registry.get('tasks') });
}
const rows = (b: FakeNode): FakeNode[] => b.querySelectorAll('.m-row');
const off = (n: FakeNode): boolean => (n as unknown as HTMLButtonElement).disabled || n.classList.contains('off');
const hidden = (n: FakeNode | null): boolean => !n || n.classList.contains('hidden');

it('are found by the shell', () => {
  const book = PanelBook.found(rig().deps);
  for (const id of ['tasks', 'tasks.checkin', 'tasks.achievements'] as const) expect(book.has(id), id).toBe(true);
});

describe('the words', () => {
  it('are there for every task and achievement', () => {
    for (const t of [LOGIN, MATCH, ...TASK_POOL]) expect(taskName(t), t.key).not.toContain('tasks.');
    for (const a of ACHS) {
      const w = achWords(a);
      expect(`${w.name} ${w.asks}`, String(a.id)).not.toMatch(/tasks\.|ach_|\{/);
    }
    expect(new Set(ACHS.map((a) => achWords(a).name)).size).toBe(ACHS.length);
  });

  it('call a tier what the arena calls it, with no names of their own', () => {
    const tiers = NEW_ACHS.filter((a) => a.feat === 'tier');
    expect(tiers.length).toBeGreaterThan(0);
    for (const a of tiers) expect(achWords(a).asks).toBe(M('tasks.ach.tier_d', { name: bigName(a.n) }));
    expect(Object.keys(en).filter((k) => k.startsWith('tasks.tier.'))).toEqual([]);
  });
});

describe('the tasks', () => {
  it('has six rows, the first done, and leads to where one is done', () => {
    const r = rig(), p = r.open('tasks');
    expect(rows(p.body)).toHaveLength(6);
    expect(rows(p.body)[0]!.classList.contains('taken')).toBe(true);
    rows(p.body)[1]!.querySelector('.mbtn')!.click();
    expect(p.ctx.close).toHaveBeenCalledTimes(1); // it lies on the battle page already
    expect(off(p.main)).toBe(true);
  });

  it('moves on as things happen, and opens a chest by a tap on it', () => {
    const r = rig(), p = r.open('tasks');
    r.hub.bus.emit('match', WON);
    expect(p.body.querySelector('.m-tasks-have')!.textContent).toBe(String(r.save.meta.tasks.act));
    const chest = p.body.querySelectorAll('.m-stop')[0]!;
    expect(chest.classList.contains('ready')).toBe(true);
    chest.click();
    expect(p.gain).toHaveBeenCalledTimes(1);
    expect(p.body.querySelectorAll('.m-stop')[0]!.classList.contains('taken')).toBe(true);
    p.body.querySelectorAll('.m-stop')[0]!.click();
    expect(p.gain).toHaveBeenCalledTimes(1);
  });

  it('shows what is in the chest that is tapped before it is full', () => {
    const p = rig().open('tasks'), at = () => p.body.querySelector('.m-tasks-in')!.textContent;
    expect(at()).toContain('30');
    p.body.querySelectorAll('.m-stop')[2]!.click();
    expect(at()).toContain(String(TASKS_ECONOMY.day[2].at));
    expect(p.gain).not.toHaveBeenCalled();
  });

  it('opens all of them with one button', () => {
    const r = rig(), p = r.open('tasks');
    r.save.meta.week.act = 140;
    for (let i = 0; i < 3; i++) r.hub.bus.emit('match', WON);
    expect(off(p.main)).toBe(false);
    p.main.click();
    expect(p.gain).toHaveBeenCalledTimes(1);
    expect(off(p.main)).toBe(true);
    expect(r.sys.day.ready(r.save, r.hub.clock.moment())).toEqual([]);
  });

  it('swaps one task, and has the arrows gone after it', () => {
    const p = rig().open('tasks');
    expect(p.body.querySelectorAll('.m-tasks-swap')).toHaveLength(4);
    const was = rows(p.body)[2]!.textContent;
    p.body.querySelectorAll('.m-tasks-swap')[0]!.click();
    expect(rows(p.body)[2]!.textContent).not.toBe(was);
    expect(p.body.querySelectorAll('.m-tasks-swap')).toHaveLength(0);
    expect(p.ctx.toast).toHaveBeenCalledTimes(1);
  });

  it('has the arrows off, and says why, when nothing is left to swap for', () => {
    const none = vi.spyOn(TaskDraw.prototype, 'instead').mockReturnValue(null);
    const p = rig().open('tasks'), arrows = p.body.querySelectorAll('.m-tasks-swap'), hint = p.body.querySelector('.m-tasks-hint')!;
    expect(arrows).toHaveLength(4);
    expect(arrows.every(off)).toBe(true);
    expect(hidden(hint)).toBe(false);
    expect(hint.textContent).toBe(M('tasks.swapNone'));
    none.mockRestore();
    const q = rig().open('tasks');
    expect(q.body.querySelectorAll('.m-tasks-swap').some(off)).toBe(false);
    expect(q.body.querySelector('.m-tasks-hint')!.textContent).toBe(M('tasks.swapHint'));
  });

  it('goes over into the next day while it is open, and tells of the chests it opened', () => {
    const r = rig(), p = r.open('tasks');
    r.hub.bus.emit('match', WON);
    expect(hidden(p.body.querySelector('.m-tasks-late'))).toBe(true);
    r.at += DAY;
    vi.advanceTimersByTime(1000);
    expect(r.save.meta.tasks.act).toBe(10);
    expect(p.body.querySelector('.m-tasks-have')!.textContent).toBe('10');
    expect(hidden(p.body.querySelector('.m-tasks-late'))).toBe(false);
    p.panel.drop!();
    expect(new LateNote(r.save).read()).toBeNull();
    expect(hidden(r.open('tasks').body.querySelector('.m-tasks-late'))).toBe(true);
  });

  it('lets go of the hub when it goes', () => {
    const r = rig(), p = r.open('tasks');
    p.panel.drop!();
    const was = p.body.textContent;
    r.hub.bus.emit('match', WON);
    expect(p.body.textContent).toBe(was);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('the check-in', () => {
  it('gives the day\'s and closes', async () => {
    const r = rig(), p = r.open('tasks.checkin');
    expect(r.sys.greets(r.save, r.hub.clock.moment())).toBeNull(); // it has been seen
    expect(p.body.querySelectorAll('.m-tasks-day')).toHaveLength(7);
    p.main.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(p.gain).toHaveBeenCalledWith([{ k: 'crowns', n: 50 }]);
    expect(p.ctx.close).toHaveBeenCalledTimes(1);
    expect(r.save.meta.checkin.n).toBe(1);
    p.panel.drop!();
    expect(off(r.open('tasks.checkin').main)).toBe(true);
  });

  it('is there to take again when the day turns over it', () => {
    const r = rig();
    r.sys.check.claim();
    const p = r.open('tasks.checkin');
    expect(off(p.main)).toBe(true);
    r.at += DAY;
    vi.advanceTimersByTime(1000);
    expect(off(p.main)).toBe(false);
    p.panel.drop!();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('the achievements', () => {
  it('has a row for each, takes one or all', () => {
    const save = grownSave();
    save.ach = 7;
    const r = rig({ save }), p = r.open('tasks.achievements');
    expect(rows(p.body)).toHaveLength(34);
    expect(p.body.querySelector('.m-secTitle')!.textContent).toBe(M('tasks.earned', { n: 4, all: 34 }));
    rows(p.body)[0]!.querySelector('.mbtn')!.click();
    expect(r.save.meta.ach.paid).toEqual([1]);
    p.main.click();
    expect(r.save.meta.ach.paid).toEqual([1, 2, 3, 207]);
    expect(p.gain).toHaveBeenCalledTimes(2);
    expect(off(p.main)).toBe(true);
  });
});
