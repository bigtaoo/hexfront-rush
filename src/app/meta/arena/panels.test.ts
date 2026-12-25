// The arena's six panels on a small DOM (ui/test/fakeDom.ts) over a real hub: from the page through
// the search and the versus screen to a match, the road and the season taken once, the board only
// where there is one.

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeDom, node } from '../ui/test/fakeDom';
import { FakeNode } from '../ui/test/fakeNode';
import { grownSave, metaRig, type RigOptions } from '../../../test/metaRig';
import { T } from '../../../shared/i18n';
import type { MetaDeps } from '../core/metaDeps';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import type { PanelId } from '../ui/panelList';
import { M, metaLang } from '../ui/MetaLang';
import { PanelBook } from '../ui/PanelBook';
import panels, { parts } from './panels';
import { RatingBoard, type ArenaScores } from './RatingBoard';

// the panels' chunk is here, as it is a moment after the home is up
beforeAll(() => Promise.all([metaLang.load(), ...parts.map((p) => p.warm())]));
beforeEach(() => {
  vi.useFakeTimers();
  fakeDom();
  Object.assign(FakeNode.prototype, { scrollIntoView: vi.fn() });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function rig(o: RigOptions = {}) {
  const r = metaRig({ level: 2, save: grownSave(), ...o }), arena = r.hub.registry.get('arena');
  r.hub.start();
  const launch = { start: vi.fn(), meta: vi.fn() }, deps = { hub: r.hub, launch } as unknown as MetaDeps;
  const open = (id: PanelId, arg?: unknown) => {
    const body = node(document.createElement('div')), foot = node(document.createElement('div')), head = node(document.createElement('div'));
    document.body.append(body as unknown as Node, foot as unknown as Node);
    const said = { open: vi.fn(), toast: vi.fn(), info: vi.fn(), sound: vi.fn(), close: vi.fn(), gain: vi.fn(async () => undefined) };
    const panel = panels(deps)[id]!() as MetaPanel;
    panel.build({ id, body, foot, head, alive: true, ...said } as unknown as PanelCtx, arg);
    panel.shown?.();
    return { body, foot, head, panel, ...said };
  };
  return Object.assign(r, { arena, a: () => r.save.meta.arena, launch, deps, open });
}
const button = (at: FakeNode, i = 0): FakeNode => at.querySelectorAll('button')[i]!;
const press = async (b: FakeNode): Promise<void> => {
  b.click();
  await vi.advanceTimersByTimeAsync(0);
};
const listed = (rows: Array<[string, number]>) => rows.map(([name, score], i) => ({ rank: i + 1, name, score }));
/** A platform's boards: read by the month, only for ever, or not at all. */
const scores = (how: 'month' | 'ever' | null, rows: Array<[string, number]> = []) => {
  const at = {
    leaderboardReady: () => how !== null, submitScore: vi.fn(),
    topScores: vi.fn(async (_: string) => listed(rows)),
    monthScores: vi.fn(async () => (how === 'month' ? listed(rows) : null)),
  };
  return at satisfies ArenaScores;
};

describe('from the page into a match', () => {
  it('all six are found by the shell', () => {
    const book = PanelBook.found(rig().deps);
    for (const id of ['arena', 'arena.match', 'arena.vs', 'arena.road', 'arena.board', 'arena.season'] as const) expect(book.has(id), id).toBe(true);
  });

  it('the page says where one stands and leads to the search', async () => {
    const r = rig();
    Object.assign(r.a(), { rank: 4, best: 4, pts: 30, wins: 9, losses: 5, streak: 3 });
    const p = r.open('arena'), says = p.body.textContent;
    for (const s of [`${M('arena.silver')} II`, M('arena.record', { w: 9, l: 5 }), M('arena.streak', { n: 3 }), M('arena.ground1'), M('arena.roadWait', { n: 4 })]) expect(says).toContain(s);
    expect(says).not.toContain(M('arena.board'));
    expect(says).not.toContain(M('arena.promo'));
    await press(button(p.foot));
    expect(p.open).toHaveBeenCalledWith('arena.match');
  });

  it('a promotion match is announced with what it leads to', () => {
    const r = rig();
    Object.assign(r.a(), { rank: 2, best: 2, pts: 60, promo: 1 });
    expect(r.open('arena').body.textContent).toContain(M('arena.promoHint', { s: `${M('arena.silver')} III`, n: 80 }));
  });

  it('the search ends within four seconds at the rival the match is against', async () => {
    const r = rig(), p = r.open('arena.match');
    await vi.advanceTimersByTimeAsync(1400);
    expect(p.open).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(4000);
    const rival = r.arena.rival();
    expect(p.open.mock.calls).toEqual([['arena.vs', rival]]);
    expect(p.close).toHaveBeenCalledTimes(1);
    expect(p.body.textContent).toContain(rival.name);
  });

  it('called off, or closed, the search opens nothing', async () => {
    const r = rig(), p = r.open('arena.match');
    await press(button(p.foot));
    expect(p.close).toHaveBeenCalledTimes(1);
    p.panel.drop!();
    await vi.advanceTimersByTimeAsync(9000);
    expect(p.open).not.toHaveBeenCalled();
  });

  it('the page keeps the rule of the climb in sight, on every tier', () => {
    for (const rank of [0, 7, 15]) {
      const r = rig();
      Object.assign(r.a(), { rank, best: rank });
      expect(r.open('arena').body.querySelector('.m-arena-rule')!.textContent, String(rank)).toBe(M('arena.rule'));
    }
  });

  it('the versus screen says under the two powers who has the edge', () => {
    const r = rig(), mine = r.hub.power();
    const odds = (x: number) => r.open('arena.vs', { ...r.arena.rival(), power: Math.round(mine * x) }).body.querySelector('.m-arena-odds')!.textContent;
    expect([0.8, 0.97, 1, 1.03, 1.2].map(odds)).toEqual([M('arena.oddsUp'), M('arena.oddsEven'), M('arena.oddsEven'), M('arena.oddsEven'), M('arena.oddsDown')]);
  });

  it('the versus screen shows both and starts against this one', async () => {
    const r = rig(), rival = r.arena.rival(), p = r.open('arena.vs', rival);
    expect(p.body.textContent).toContain(rival.name);
    expect(p.body.querySelectorAll('.m-arena-side')).toHaveLength(2);
    await press(button(p.foot));
    expect(r.launch.meta).toHaveBeenCalledWith({ kind: 'arena' }, rival);
  });

  it('a match left is told of once', () => {
    const r = rig();
    Object.assign(r.a(), { pts: 30 });
    r.arena.begin(r.arena.rival());
    const p = r.open('arena');
    expect(p.toast.mock.calls).toEqual([[M('arena.leftLost', { n: '−6' }), 'in_arena']]);
    expect(r.a().losses).toBe(1);
    expect(r.open('arena').toast).not.toHaveBeenCalled();
  });
});

describe('the rewards', () => {
  it('the road gives a tier\'s and those before it, says what came, and no more after', async () => {
    const r = rig();
    Object.assign(r.a(), { rank: 3, best: 3 });
    const p = r.open('arena.road'), rows = () => p.body.querySelectorAll('.m-row');
    expect(rows()).toHaveLength(15);
    await press(rows()[2]!.querySelector('.mbtn')!);
    expect(p.gain).toHaveBeenCalledTimes(1);
    expect([r.a().road, r.save.meta.frames.length, r.arena.dots(r.save)]).toEqual([3, 1, 0]);
    expect(rows()[2]!.querySelectorAll('.mbtn')).toHaveLength(0);
    await press(button(p.foot));
    expect(p.gain).toHaveBeenCalledTimes(1);
  });

  it('the season\'s end greets once, pays once', async () => {
    const r = rig({ level: 3 });
    Object.assign(r.a(), { rank: 5, best: 7, peak: 7, owed: 7 });
    expect(r.hub.registry.get('arena').greets(r.save, r.hub.clock.moment())).toBe('arena.season');
    const p = r.open('arena.season');
    expect(p.body.textContent).toContain(`${M('arena.gold')} II`);
    expect(r.hub.registry.get('arena').greets(r.save, r.hub.clock.moment())).toBeNull();
    await press(button(p.foot));
    await press(button(p.foot));
    expect(p.gain).toHaveBeenCalledTimes(1);
    expect(r.a().owed).toBe(-1);
  });
});

describe('a season\'s reward given unasked', () => {
  it('is shown on the way into the arena, once, with what it was and nothing to take', async () => {
    const r = rig({ level: 5 });
    Object.assign(r.a(), { rank: 5, best: 13, told: 13, owed: 7 });
    const page = r.open('arena');
    expect(page.open.mock.calls).toEqual([['arena.season', { told: true }]]);
    const gems = r.save.meta.gems, p = r.open('arena.season', { told: true });
    expect(p.body.textContent).toContain(`${M('arena.diamond')} II`);
    expect(p.body.textContent).toContain(M('arena.seasonPaid'));
    expect(p.body.querySelectorAll('.m-tile')).toHaveLength(r.arena.seasonPay(13).length);
    expect(button(p.foot).textContent).toBe(M('ui.ok'));
    await press(button(p.foot));
    expect(p.close).toHaveBeenCalledTimes(1);
    expect(p.gain).not.toHaveBeenCalled();
    // the one that still waits is not touched, and has the page's row
    expect([r.save.meta.gems - gems, r.a().told, r.a().owed]).toEqual([0, -1, 7]);
    const again = r.open('arena');
    expect(again.open).not.toHaveBeenCalled();
    expect(again.body.textContent).toContain(`${M('arena.gold')} II`);
  });

  it('stays the same through a change of language', () => {
    const r = rig({ level: 3 });
    Object.assign(r.a(), { told: 7 });
    const p = r.open('arena.season', { told: true });
    const body = node(document.createElement('div')), foot = node(document.createElement('div'));
    p.panel.build({ id: 'arena.season', body, foot, alive: true } as unknown as PanelCtx, { told: true });
    expect(body.textContent).toBe(p.body.textContent);
  });
});

it('a name read off a board is text wherever it stands, never markup', async () => {
  const bad = '<img src=x>', r = rig();
  r.arena.board = new RatingBoard(scores('month', [[bad, 900]]), r.hub);
  const p = r.open('arena.board');
  await vi.advanceTimersByTimeAsync(0);
  const vs = r.open('arena.vs', { ...r.arena.rival(), name: bad });
  for (const body of [p.body, vs.body]) {
    expect(body.textContent).toContain(bad);
    expect(body.querySelectorAll('img').filter((i) => i.getAttribute?.('src') === 'x')).toHaveLength(0);
  }
});

describe('the board', () => {
  it('is spoken of only where the platform has one', () => {
    const r = rig();
    for (const [how, there] of [[null, false], ['month', true], ['ever', true]] as const) {
      r.arena.board = new RatingBoard(scores(how), r.hub);
      expect(r.open('arena').body.textContent.includes(M('arena.board'))).toBe(there);
    }
  });

  it('takes the season in front of the rating, and a month\'s list shows the rating alone', async () => {
    const r = rig(), now = r.hub.clock.season * 100000, at = scores('month', [['Ada', now + 900], ['Bo', now + 40]]);
    r.arena.board = new RatingBoard(at, r.hub);
    r.arena.begin(r.arena.rival());
    r.hub.bus.emit('match', { kind: { kind: 'arena' }, mode: 'arena', won: true, secs: 90, goals: 0, flips: 0, units: {}, builds: {}, events: {} });
    expect(at.submitScore.mock.calls).toEqual([['arena', now + 15]]);
    const p = r.open('arena.board');
    await vi.advanceTimersByTimeAsync(0);
    expect(p.body.textContent).toContain('Ada');
    expect(p.body.textContent).toContain(M('arena.points', { n: 900 }));
    expect(p.body.textContent).not.toContain(String(now + 900));
    expect(at.topScores).not.toHaveBeenCalledWith('arena');
  });

  it('of one for ever only this season\'s rows are shown', async () => {
    const r = rig(), now = r.hub.clock.season * 100000, at = scores('ever', [['Ada', now + 700], ['Old', now - 100000 + 1900]]);
    const board = new RatingBoard(at, r.hub);
    Object.assign(r.a(), { rank: 1, pts: 5 });
    board.submit();
    expect(at.submitScore.mock.calls[0]![1]).toBe(now + r.arena.rating);
    expect(await board.rows()).toEqual([{ rank: 1, name: 'Ada', points: 700 }]);
  });

  it('one that cannot be read says so', async () => {
    const r = rig(), at = scores('month');
    r.arena.board = new RatingBoard(at, r.hub);
    at.monthScores.mockRejectedValue(new Error('offline'));
    const p = r.open('arena.board');
    await vi.advanceTimersByTimeAsync(0);
    expect(p.body.textContent).toContain(M('ui.failed'));
  });

  it('a row without a name, or whose name was not fit to show, says "player"; no board is read for the page', async () => {
    const r = rig(), now = r.hub.clock.season * 100000, at = scores('month', [['', now + 900]]);
    r.arena.board = new RatingBoard(at, r.hub);
    r.open('arena');
    await vi.advanceTimersByTimeAsync(0);
    expect(at.monthScores).not.toHaveBeenCalled();
    expect(at.topScores).not.toHaveBeenCalled();
    const p = r.open('arena.board');
    await vi.advanceTimersByTimeAsync(0);
    expect(p.body.textContent).toContain(T('boardAnon'));
  });
});
