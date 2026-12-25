// The commander's two panels and the recommended power on the campaign's screens, on a small DOM
// (ui/test/fakeDom.ts) over a real hub.

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { grownSave, metaRig, type RigOptions } from '../../../test/metaRig';
import { STAGES_PER_CHAPTER } from '../../campaign';
import { showBrief, showChapter } from '../../campaignUi';
import { freshSave, type Save } from '../../save';
import { COMMANDER_MAX, xpAt } from '../core/economy/commander';
import { FRAME } from '../core/frames';
import type { MetaDeps } from '../core/metaDeps';
import { Power } from '../core/power';
import { metaLang } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { PanelBook } from '../ui/PanelBook';
import { fakeDom, node, type FakePage } from '../ui/test/fakeDom';
import type { FakeNode } from '../ui/test/fakeNode';
import panels from './panels';
import { stagePower } from './stagePower';

let page: FakePage;
beforeAll(() => metaLang.load());
beforeEach(() => void (page = fakeDom()));
afterEach(() => vi.unstubAllGlobals());

/** A new player the welcome is over for. */
function settled(): Save {
  const s = freshSave();
  s.tutorialDone = s.meta.welcomed = true;
  return s;
}
function rig(o: RigOptions = {}) {
  const r = metaRig({ save: settled(), ...o });
  const deps = { hub: r.hub } as unknown as MetaDeps;
  const open = (id: 'commander' | 'commander.frames' | 'commander.welcome') => {
    const [body, foot, head] = [0, 1, 2].map(() => node(document.createElement('div'))) as [FakeNode, FakeNode, FakeNode];
    const said = { open: vi.fn(), gain: vi.fn(), close: vi.fn(), sound: vi.fn() };
    const panel = panels(deps)[id]!() as MetaPanel;
    const build = (): void => panel.build({ id, body, foot, head, alive: true, ...said } as unknown as PanelCtx, undefined);
    build();
    return { body, foot, head, panel, build, ...said };
  };
  return Object.assign(r, { deps, open });
}
const buttons = (n: FakeNode): FakeNode[] => n.querySelectorAll('button');
const dot = (n: FakeNode): boolean => !n.querySelector('.m-dot')!.classList.contains('off');
const portrait = (n: FakeNode): string | undefined => n.querySelector('.m-portrait')!.dataset.frame;
const last = (n: FakeNode): FakeNode => buttons(n).at(-1)!;

describe('the commander\'s panel', () => {
  it('is found by the shell, with the welcome', () => {
    const book = PanelBook.found(rig().deps);
    expect([book.has('commander'), book.has('commander.welcome')]).toEqual([true, true]);
  });

  it('takes everything that waits with one button, says what came, and has none left', () => {
    const r = rig();
    r.hub.start();
    r.hub.wallet.grant([{ k: 'xp', n: xpAt(5) }], 'test');
    const p = r.open('commander'), all = last(p.foot);
    expect(dot(all)).toBe(true);
    const before = r.save.meta.crowns;
    all.click();
    expect(p.gain).toHaveBeenCalledTimes(1);
    expect(r.save.meta.crowns).toBeGreaterThan(before);
    expect(r.save.meta.road).toBe(5);
    expect(dot(all)).toBe(false);
    all.click();
    expect(p.gain).toHaveBeenCalledTimes(1);
  });

  it('follows a level won while it is open, and lets go when it closes', () => {
    const r = rig();
    r.hub.start();
    const p = r.open('commander'), all = last(p.foot);
    expect(dot(all)).toBe(false);
    r.hub.wallet.grant([{ k: 'xp', n: xpAt(3) }], 'test');
    expect(dot(all)).toBe(true);
    p.panel.drop!();
    const was = p.body.textContent;
    r.hub.wallet.grant([{ k: 'xp', n: xpAt(9) }], 'test');
    expect(p.body.textContent).toBe(was);
  });

  it('opens the profile', () => {
    const p = rig().open('commander');
    buttons(p.foot)[0]!.click();
    expect(p.open).toHaveBeenCalledWith('home.career');
  });

  it('says where the power comes from, and shows the frame worn', () => {
    const r = rig();
    expect(portrait(r.open('commander').body)).toBe('0');
    r.save.meta.unitLv.fill(10);
    Object.assign(r.save.meta, { frames: [2], frame: 2 });
    r.hub.persist();
    const { body } = r.open('commander'), parts = r.hub.registry.get('commander').powerParts();
    expect(parts.length).toBeGreaterThan(0);
    expect(Power.STANDARD + parts.reduce((a, p) => a + p.n, 0)).toBe(r.hub.power());
    for (const p of parts) expect(body.textContent).toContain(`+${p.n}`);
    expect(portrait(body)).toBe('2');
  });

  it('stands at the last level', () => {
    const r = rig();
    r.save.meta.xp = xpAt(COMMANDER_MAX) + 500;
    expect(() => r.open('commander')).not.toThrow();
  });
});

describe('the avatar frames', () => {
  const cells = (n: FakeNode): FakeNode[] => n.querySelectorAll('.m-cell');
  const state = (n: FakeNode): string[] => cells(n).map((c) => ['on', 'locked'].find((x) => c.classList.contains(x)) ?? '');

  it('opens from the portrait', () => {
    const p = rig().open('commander');
    p.body.querySelector('.m-commander-face')!.click();
    expect(p.open).toHaveBeenCalledWith('commander.frames');
  });

  it('a tap puts on one of the player\'s own, and the commander\'s panel behind follows', () => {
    const r = rig();
    Object.assign(r.save.meta, { frames: [FRAME.silver, FRAME.gold], frame: FRAME.gold });
    const under = r.open('commander'), p = r.open('commander.frames');
    expect(state(p.body).slice(0, 4)).toEqual(['', '', 'on', 'locked']);
    cells(p.body)[1]!.click();
    expect([r.save.meta.frame, portrait(p.body), portrait(under.body)]).toEqual([FRAME.silver, '1', '1']);
    expect(p.sound).toHaveBeenLastCalledWith('build');
    cells(p.body)[0]!.click();
    expect([r.save.meta.frame, portrait(under.body)]).toEqual([0, '0']);
  });

  it('a tap on another shows it and how to come by it, and puts nothing on', () => {
    const r = rig(), p = r.open('commander.frames'), was = r.writes;
    cells(p.body)[3]!.click();
    expect([r.save.meta.frame, r.writes, portrait(p.body)]).toEqual([0, was, '3']);
    expect(p.body.querySelector('.m-hint')!.textContent).toContain('Platinum');
  });
});

describe('the welcome', () => {
  it('has a row for each reason, still there after a change of language, and is seen once closed', () => {
    const old = grownSave();
    Object.assign(old.meta, { welcomed: false, paid: freshSave().meta.paid });
    const r = rig({ save: old });
    r.hub.start();
    const sys = r.hub.registry.get('commander'), lines = sys.welcome()!;
    const p = r.open('commander.welcome');
    expect(p.body.querySelectorAll('.m-row')).toHaveLength(lines.length);
    p.panel.drop!(); // PanelLayer.rebuild
    p.body.replaceChildren();
    p.build();
    expect(p.body.querySelectorAll('.m-row')).toHaveLength(lines.length);
    p.panel.drop!();
    expect(sys.welcome()).toBeNull();
  });
});

describe('the recommended power on the campaign\'s screens', () => {
  /** The nodes the two screens write into. */
  function screens(): void {
    for (const id of ['modeTabs', 'modeNormal', 'modeHard', 'chName', 'chStars', 'chPrev', 'chNext', 'stageGrid', 'briefTitle', 'briefSub', 'briefRival', 'briefTwists', 'briefGoals', 'briefTip', 'briefBest']) {
      const n = node(document.createElement('div'));
      n.id = id;
      Object.assign(n, { dataset: {}, appendChild: (b: FakeNode) => n.append(b) });
      if (id === 'briefRival') n.append(...['canvas', 'b', 'span', 'i'].map((t) => node(document.createElement(t))));
      page.body.append(n);
    }
  }
  const lines = (): string[] => page.body.querySelectorAll('.m-commander-line').map((n) => n.textContent);
  const marks = (): FakeNode[] => page.body.querySelectorAll('.m-commander-pw');
  const names = (): string[] => page.body.querySelector('#stageGrid')!.children.map((b) => b.getAttribute('aria-label')!);

  it('stands under every stage, dimmed where the player is there, and once over them', () => {
    screens();
    showChapter(freshSave(), 5, false, vi.fn(), Power.STANDARD);
    showChapter(freshSave(), 5, false, vi.fn(), Power.STANDARD);
    const want = Array.from({ length: STAGES_PER_CHAPTER }, (_, s) => stagePower(5 * STAGES_PER_CHAPTER + s, false));
    expect(marks().map((n) => n.textContent)).toEqual(want.map(String));
    expect(marks().map((n) => n.classList.contains('met'))).toEqual(want.map((n) => n <= Power.STANDARD));
    expect(names().every((n, s) => n.includes(String(want[s])))).toBe(true);
    expect(lines()).toHaveLength(1);
  });

  it('stands in a stage\'s brief beside the player\'s, not in the daily one\'s', () => {
    screens();
    showBrief(freshSave(), { kind: 'stage', id: 41, hard: true }, 1234);
    expect(lines()).toHaveLength(1);
    expect(lines()[0]).toContain(String(stagePower(41, true)));
    expect(lines()[0]).toContain('1234');
    showBrief(freshSave(), { kind: 'daily', day: 42 }, 1234);
    expect(lines()).toEqual([]);
  });

  it('leaves both screens as they were with the meta game off', () => {
    screens();
    const mine = rig({ level: 0 }).hub.registry.get('commander').shownPower();
    expect(mine).toBe(0);
    showChapter(freshSave(), 0, false, vi.fn());
    const was = names();
    showChapter(freshSave(), 0, false, vi.fn(), Power.STANDARD);
    expect(names()).not.toEqual(was);
    showChapter(freshSave(), 0, false, vi.fn(), mine);
    showBrief(freshSave(), { kind: 'stage', id: 3 }, mine);
    expect([names(), marks(), lines()]).toEqual([was, [], []]);
  });
});
