// The elite stages on the campaign's own screens, on a small DOM (ui/test/fakeDom.ts) over a real hub.

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { grownSave, metaRig } from '../../../test/metaRig';
import { GOAL_ALL, GOAL_WIN, STAGE_COUNT, STAGES_PER_CHAPTER } from '../../campaign';
import { showBrief, showChapter } from '../../campaignUi';
import { metaLang } from '../ui/MetaLang';
import { fakeDom, node, type FakePage } from '../ui/test/fakeDom';
import type { FakeNode } from '../ui/test/fakeNode';
import { elitePower } from './eliteRival';

let page: FakePage;
beforeAll(async () => {
  await metaLang.load();
  await import('./EliteParts');
});
beforeEach(() => {
  page = fakeDom();
  for (const id of ['modeTabs', 'modeNormal', 'modeHard', 'modeElite', 'chName', 'chStars', 'chPrev', 'chNext', 'stageGrid', 'briefTitle', 'briefSub', 'briefRival', 'briefTwists', 'briefGoals', 'briefTip', 'briefBest', 'resTip']) {
    const n = node(document.createElement('div'));
    n.id = id;
    Object.assign(n, { dataset: {}, appendChild: (b: FakeNode) => n.append(b) });
    if (id === 'briefRival') n.append(...['canvas', 'b', 'span', 'i'].map((t) => node(document.createElement(t))));
    // the goals are written as markup, which the small DOM does not read
    if (id === 'briefGoals') {
      Object.defineProperty(n, 'innerHTML', { set: (html: string) => n.replaceChildren(...Array.from({ length: html.split('<li').length - 1 }, () => node(document.createElement('li')))) });
    }
    page.body.append(n);
  }
});
afterEach(() => vi.unstubAllGlobals());

function rig(level?: number) {
  const save = grownSave();
  save.hard = [1, 1, 1];
  save.meta.elite.goals = [GOAL_ALL, GOAL_WIN];
  save.meta.paid.elite = [GOAL_ALL, GOAL_WIN];
  const r = metaRig({ save, level });
  r.hub.start();
  return Object.assign(r, { elite: r.hub.registry.get('elite').screens });
}
const $ = (id: string): FakeNode => page.body.querySelector(`#${id}`)!;
const all = (sel: string): FakeNode[] => page.body.querySelectorAll(sel);
/** The parts are a chunk that comes later. */
const drawn = () => new Promise((r) => setTimeout(r, 20));

describe('the third tab', () => {
  it('is not there for a player it is not open to, and the map is the one before', async () => {
    const { elite, save } = rig(0);
    elite.on = true;
    const pick = vi.fn();
    showChapter(save, 0, false, pick, 0, elite);
    await drawn();
    expect($('modeElite').classList.contains('hidden')).toBe(true);
    expect($('modeNormal').classList.contains('on')).toBe(true);
    expect(all('.m-elite-corner')).toEqual([]);
    expect($('stageGrid').children.every((b) => !b.classList.contains('locked'))).toBe(true);
  });

  it('shows on the map each stage\'s power and card, what is open, and the day\'s repeat', async () => {
    const { elite, save } = rig();
    showChapter(save, 0, false, vi.fn(), 1300, elite);
    await drawn();
    expect($('modeElite').classList.contains('hidden')).toBe(false);
    expect(all('.m-elite-corner')).toEqual([]);
    elite.on = true;
    showChapter(save, 0, true, vi.fn(), 1300, elite);
    await drawn();
    expect(['modeNormal', 'modeHard', 'modeElite'].map((id) => $(id).classList.contains('on'))).toEqual([false, false, true]);
    const want = Array.from({ length: STAGES_PER_CHAPTER }, (_, id) => elitePower(id));
    expect(all('.m-commander-pw').map((n) => n.textContent)).toEqual(want.map(String));
    expect(all('.m-commander-pw').map((n) => n.classList.contains('met'))).toEqual(want.map((n) => n <= 1300));
    expect(all('.m-elite-corner')).toHaveLength(STAGES_PER_CHAPTER);
    expect(all('.m-elite-day')).toHaveLength(1);
    // several open at once: Enter is for the first not won yet
    const won = save.meta.elite.goals, first = want.findIndex((_, id) => !((won[id] ?? 0) & 1));
    expect(all('.stage').findIndex((n) => n.id === 'stageLast')).toBe(first);
    // back on Normal nothing of it stays
    elite.on = false;
    showChapter(save, 0, false, vi.fn(), 1300, elite);
    expect([all('.m-elite-corner'), all('.m-elite-day')]).toEqual([[], []]);
  });

  it('says how its stages are opened where none is', async () => {
    const { elite, save } = rig();
    elite.on = true;
    showChapter(save, 5, false, vi.fn(), 1300, elite);
    await drawn();
    expect(all('.m-elite-day').map((n) => n.textContent)).toEqual([metaText('elite.locked')]);
  });
});

describe('an elite stage\'s brief', () => {
  it('tells both powers, what each goal pays, and the way on where the player is the weaker', async () => {
    const { elite, save } = rig();
    elite.onGrow = vi.fn();
    showBrief(save, { kind: 'elite', id: 2 }, elitePower(2) - 1, elite);
    await drawn();
    expect(all('.m-commander-line')).toHaveLength(1);
    expect(all('.m-commander-line')[0]!.textContent).toContain(String(elitePower(2)));
    expect($('briefGoals').querySelectorAll('.m-elite-goods')).toHaveLength(3);
    expect(all('.m-elite-again')).toEqual([]);
    all('.m-elite-grow')[0]!.querySelector('button')!.click();
    expect(elite.onGrow).toHaveBeenCalledTimes(1);
    // strong enough, and won before: no way on, the day's repeat instead; and the powers once
    showBrief(save, { kind: 'elite', id: 1 }, elitePower(1), elite);
    expect([all('.m-elite-grow').length, all('.m-elite-again').length, all('.m-commander-line').length]).toEqual([0, 1, 1]);
    // and a brief of the first two has none of it
    showBrief(save, { kind: 'stage', id: 1 }, 1300, elite);
    expect([all('.m-elite-goods').length, all('.m-elite-again').length, all('.m-commander-line').length]).toEqual([0, 0, 1]);
  });

  it('is not written over by parts that come after another screen was drawn', async () => {
    const { elite, save } = rig();
    showBrief(save, { kind: 'elite', id: STAGE_COUNT - 1 }, 1300, elite);
    elite.on = true;
    showChapter(save, 0, false, vi.fn(), 1300, elite);
    await drawn();
    expect(all('.m-elite-goods')).toEqual([]);
    expect(all('.m-elite-corner')).toHaveLength(STAGES_PER_CHAPTER);
  });
});

it('after a loss it tells how far the player is, and the way on', async () => {
  const { elite } = rig();
  elite.onGrow = vi.fn();
  elite.lost($('resTip') as unknown as HTMLElement, 5, elitePower(5) - 100);
  await drawn();
  expect(all('.m-elite-short')[0]!.textContent).toContain(String(elitePower(5) - 100));
  expect(all('.m-elite-grow')).toHaveLength(1);
});

function metaText(key: string): string {
  return metaLang.t(key);
}
