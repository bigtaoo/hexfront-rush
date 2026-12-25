// The components that decide something, on a small DOM (test/fakeDom.ts). How they look is measured in a
// real browser instead: showcase/measure.mjs.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BannerCard } from './BannerCard';
import { Countdown } from './Countdown';
import { fill } from './el';
import { FlipBoard, STAGGER_MS } from './FlipBoard';
import { FlipCard, type CardFace } from './FlipCard';
import { IconGrid } from './IconGrid';
import { ICONS, type IconSpec } from './iconList';
import { KeyedList } from './KeyedList';
import { MetaButton } from './MetaButton';
import { MilestoneBar } from './MilestoneBar';
import { ProgressBar } from './ProgressBar';
import { RedDot } from './RedDot';
import { RewardTile } from './RewardTile';
import { RewardTrack } from './RewardTrack';
import { RowList } from './RowList';
import { TabBar } from './TabBar';
import { fakeDom, node, type FakePage } from './test/fakeDom';
import { ToastQueue, TOAST_MS } from './ToastQueue';

let page: FakePage;
beforeEach(() => {
  vi.useFakeTimers();
  page = fakeDom();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const put = (c: { el: unknown }): ReturnType<typeof node> => {
  page.body.append(node(c.el));
  return node(c.el);
};

describe('Countdown', () => {
  it('counts to its moment on the clock it is given, says so once and stops', () => {
    let now = 1000;
    const onEnd = vi.fn();
    const c = new Countdown({ until: 3500, now: () => now, onEnd, words: (s) => `in ${s}` });
    const e = put(c);
    expect(e.textContent).toBe('in 0:03');
    now = 2000;
    vi.advanceTimersByTime(1000);
    expect([e.textContent, onEnd.mock.calls.length]).toEqual(['in 0:02', 0]);
    now = 9000;
    vi.advanceTimersByTime(5000);
    expect([e.textContent, onEnd.mock.calls.length, vi.getTimerCount()]).toEqual(['in 0:00', 1, 0]);
  });

  it('stops by itself once its panel is gone, and not before it was put in', () => {
    const c = new Countdown({ until: 1e9, now: () => 0 });
    vi.advanceTimersByTime(3000);
    expect(vi.getTimerCount()).toBe(1);
    const e = put(c);
    vi.advanceTimersByTime(1000);
    e.remove();
    vi.advanceTimersByTime(1000);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('goes by one timer, however many there are', () => {
    const all = [1, 2, 3].map((n) => new Countdown({ until: n * 1000, now: () => 0 }));
    expect(vi.getTimerCount()).toBe(1);
    all.slice(1).forEach((c) => c.stop());
    expect(vi.getTimerCount()).toBe(1);
    all[0]!.stop();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('never ends a time that was over when it was made: the panel was drawn knowing that', () => {
    const onEnd = vi.fn();
    const c = new Countdown({ until: 0, now: () => 5, onEnd });
    vi.advanceTimersByTime(5000);
    expect([c.left, onEnd.mock.calls.length, vi.getTimerCount()]).toEqual([0, 0, 0]);
    c.set({ until: 5000 });
    expect(vi.getTimerCount()).toBe(1);
  });
});

describe('ProgressBar', () => {
  const at = (b: ProgressBar): string => node(b.el).querySelector('.m-fill')!.style.transform!;

  it('slides its fill, from empty to full and never past either', () => {
    const b = new ProgressBar(3, 12);
    expect([at(b), node(b.el).textContent, node(b.el).className]).toEqual(['translateX(-75.00%)', '3/12', 'm-prog']);
    b.set(15, 12);
    expect([at(b), node(b.el).textContent, node(b.el).getAttribute('aria-valuenow')]).toEqual(['translateX(0.00%)', '15/12', '12']);
    expect(node(b.el).classList.contains('full')).toBe(true);
    b.set(-1, 0, '');
    expect([at(b), node(b.el).classList.contains('bare')]).toEqual(['translateX(-100.00%)', true]);
  });
});

describe('MilestoneBar', () => {
  it('sets each chest where its number is, open once taken, and tells which was tapped', () => {
    const onTap = vi.fn();
    const m = new MilestoneBar(40, [{ at: 20, state: 'taken' }, { at: 40, state: 'ready', chest: 'chest_silver' }, { at: 80, state: 'wait' }], onTap);
    const stops = node(m.el).querySelectorAll('.m-stop');
    expect(stops.map((s) => s.style.left)).toEqual(['25.00%', '50.00%', '100.00%']);
    expect(stops.map((s) => !!s.querySelector('.m-dot'))).toEqual([false, true, false]);
    stops[1]!.click();
    stops[2]!.click();
    expect(onTap.mock.calls).toEqual([[1], [2]]);
  });
});

describe('KeyedList', () => {
  const made: string[] = [];
  const list = () => {
    made.length = 0;
    const host = document.createElement('div');
    page.body.append(node(host));
    const l = new KeyedList<{ key: string; n: number }>(host, (it) => {
      made.push(it.key);
      const el = document.createElement('button');
      const set = (t: { n: number }): void => fill(el, String(t.n));
      set(it);
      return { el, set };
    });
    return { host: node(host), l };
  };
  const items = (s: string, n = 0) => [...s].map((key) => ({ key, n }));

  it('changes the rows it has and makes only the new ones', () => {
    const { host, l } = list();
    l.sync(items('abc'));
    const [a, b] = host.children;
    l.sync(items('bad', 7));
    expect(host.children.slice(0, 2)).toEqual([b, a]);
    expect([host.textContent, made.join(''), l.size]).toEqual(['777', 'abcd', 3]);
    l.sync([]);
    expect(host.children.length).toBe(0);
  });

  it('leaves the focus on a row that stays in its place', () => {
    const { host, l } = list();
    l.sync(items('abc'));
    host.children[1]!.focus();
    l.sync(items('xbc'));
    expect(page.active).toBe(host.children[1]);
  });
});

describe('MetaButton', () => {
  it('runs an action that takes time once, however often it is tapped', async () => {
    let done = (): void => undefined;
    const onTap = vi.fn(() => new Promise<void>((r) => (done = r)));
    const b = new MetaButton({ label: 'Buy', onTap });
    const e = node(b.el);
    e.click();
    e.click();
    b.set({ label: 'Buy again' });
    expect([onTap.mock.calls.length, e.classList.contains('busy')]).toEqual([1, true]);
    done();
    await vi.advanceTimersByTimeAsync(0);
    expect(e.classList.contains('busy')).toBe(false);
    e.click();
    expect(onTap).toHaveBeenCalledTimes(2);
  });

  it('lets go of an action that failed', async () => {
    const b = new MetaButton({ label: 'Buy', onTap: () => Promise.reject(new Error('no')) });
    await b.press(); // and says so: pageToast.test.ts
    expect(node(b.el).classList.contains('busy')).toBe(false);
  });

  it('does nothing switched off, and still answers when the price is not there to be paid', () => {
    const onTap = vi.fn();
    const b = new MetaButton({ label: 'Up', onTap, off: true, price: { icon: 'rw_crowns', n: 12_300, lacking: true } });
    const e = node(b.el);
    void b.press();
    e.click();
    expect(onTap).not.toHaveBeenCalled();
    b.set({ off: false });
    e.click();
    expect([onTap.mock.calls.length, e.querySelector('.m-price.lacking')!.textContent.endsWith('12.3K')]).toEqual([1, true]);
    b.set({ price: { icon: 'rw_crowns', n: 0 } });
    expect(e.querySelector('.m-price')!.textContent).toContain('ui.free');
  });
});

describe('TabBar', () => {
  const tabs = [{ id: 'day', label: 'Day' }, { id: 'week', label: 'Week', dot: true }];

  it('turns to another tab once and keeps a keyboard player on it', () => {
    const onPick = vi.fn();
    const t = new TabBar(tabs, 'day', onPick);
    const e = put(t);
    e.querySelector('[data-tab="day"]')!.focus();
    t.pick('week');
    t.pick('week');
    t.pick('year');
    expect([onPick.mock.calls, t.current]).toEqual([[['week']], 'week']);
    expect(page.active.dataset.tab).toBe('week');
    expect(e.querySelectorAll('.tab').map((b) => [b.getAttribute('aria-selected'), b.tabIndex])).toEqual([['false', -1], ['true', 0]]);
  });

  it('takes the focus from nobody', () => {
    const t = new TabBar(tabs, 'day', () => undefined);
    put(t);
    t.pick('week');
    expect(page.active).toBe(page.body);
  });
});

describe('FlipBoard', () => {
  const face = (i: number, nth: number): CardFace => ({ icon: 'rw_crowns', name: `${i}.${nth}` });
  const turnAll = () => vi.advanceTimersByTimeAsync(2000);

  it('lets no more cards be turned than are allowed, until one more is', async () => {
    const onTurn = vi.fn(), onDone = vi.fn();
    const b = new FlipBoard({ cards: 3, picks: 1, face, onTurn, onDone });
    const cards = node(b.el).querySelectorAll('.m-flip');
    cards[2]!.click();
    cards[0]!.click();
    await turnAll();
    expect([onTurn.mock.calls, onDone.mock.calls.length, b.left]).toEqual([[[2, 0]], 1, 0]);
    expect(cards.map((c) => c.disabled)).toEqual([true, true, true]);
    b.allow();
    cards[0]!.click();
    await turnAll();
    expect([onTurn.mock.calls[1], onDone.mock.calls.length]).toEqual([[0, 1], 2]);
    b.allow(9);
    expect(b.left).toBe(1); // three cards are three turns
  });

  it('asks for a card\'s face once, as it is turned', async () => {
    const asked = vi.fn(face);
    const b = new FlipBoard({ cards: 3, picks: 3, face: asked });
    void b.pick(1);
    void b.pick(1);
    await turnAll();
    expect(asked.mock.calls).toEqual([[1, 0]]);
  });

  it('turns the rest one after the other, past the ones that are up', async () => {
    const asked = vi.fn(face);
    const b = new FlipBoard({ cards: 10, picks: 10, face: asked });
    expect(node(b.el).classList.contains('many')).toBe(true);
    await b.pick(3);
    void b.pickAll();
    expect(asked).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(STAGGER_MS);
    expect(asked).toHaveBeenCalledTimes(3);
    await turnAll();
    expect(asked.mock.calls.map(([i]) => i)).toEqual([3, 0, 1, 2, 4, 5, 6, 7, 8, 9]);
  });

  it('shows what was left lying without counting it', async () => {
    const onTurn = vi.fn();
    const b = new FlipBoard({ cards: 3, picks: 1, face, onTurn });
    await b.pick(0);
    await b.showRest((i) => ({ icon: 'rw_gems', name: `left ${i}` }));
    expect(node(b.el).querySelectorAll('.m-flip.dim').length).toBe(2);
    expect([onTurn.mock.calls.length, b.left]).toEqual([1, 0]);
  });

  it('forgets a turn that a new deal overtook', async () => {
    const onTurn = vi.fn();
    const b = new FlipBoard({ cards: 3, picks: 1, face, onTurn });
    void b.pick(0);
    b.deal();
    await turnAll();
    expect([onTurn.mock.calls.length, b.left, node(b.el).querySelectorAll('.up').length]).toEqual([0, 1, 0]);
  });
});

describe('ToastQueue', () => {
  const said = (q: ToastQueue): string => node(q.el).querySelector('.m-toast')?.textContent ?? '';

  it('says one thing at a time, in order, and the same thing once', () => {
    const q = new ToastQueue();
    for (const s of ['one', 'one', 'two', 'two']) q.show(s);
    expect(said(q)).toBe('one');
    vi.advanceTimersByTime(TOAST_MS + 200);
    expect(said(q)).toBe('two');
    vi.advanceTimersByTime(TOAST_MS + 200);
    expect([said(q), vi.getTimerCount()]).toEqual(['', 0]);
  });

  it('drops the oldest of a long queue, and all of it when the shell goes', () => {
    const q = new ToastQueue();
    for (const s of ['1', '2', '3', '4', '5']) q.show(s);
    vi.advanceTimersByTime(TOAST_MS + 200);
    expect(said(q)).toBe('3');
    q.clear();
    vi.advanceTimersByTime(60_000);
    expect([said(q), vi.getTimerCount()]).toEqual(['', 0]);
    q.show('6');
    expect(said(q)).toBe('6');
  });
});

describe('a picture of a whole card', () => {
  const list = ICONS as Record<string, IconSpec>, kept = { ...list };
  // a name of its own: the real ones get their pictures one day
  const ART = 'bn_test' as 'bn_arena';
  const draw = (...names: string[]): void => names.forEach((n) => (list[n] = { ...list[n]!, stand: `ui/${n}.webp` }));
  beforeEach(() => void (list[ART] = { use: 'banner' }));
  afterEach(() => {
    delete list[ART];
    Object.assign(list, kept);
  });
  const pictures = (c: { el: unknown }): string[] => node(c.el).querySelectorAll('.m-ico').map((e) => e.className);

  it('fills a banner once it is drawn, and is an ordinary icon until then', () => {
    const b = new BannerCard({ key: 'a', icon: ART, title: 'Arena' }, () => undefined);
    expect([node(b.el).className, pictures(b)]).toEqual(['m-banner', ['m-ico hole']]);
    draw(ART);
    b.set({ key: 'a', icon: ART, title: 'Arena' });
    expect([node(b.el).className, pictures(b)]).toEqual(['m-banner whole', ['m-ico m-ico-whole']]);
    // a square picture is never stretched across it
    b.set({ key: 'a', icon: 'nav_battle', title: 'Arena' });
    expect([node(b.el).className, pictures(b).length]).toEqual(['m-banner', 1]);
  });

  it('is a card\'s back, the front of its rarity, or all of its face', async () => {
    draw('card_back', 'card_epic', 'buff_gold');
    const whole = 'm-ico m-ico-whole';
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => undefined }));
    const card = new FlipCard(() => undefined);
    expect(pictures(card)).toEqual([whole]);
    const show = async (face: CardFace): Promise<string[]> => {
      card.reset();
      await Promise.all([card.turn(face), vi.runAllTimersAsync()]);
      return pictures(card);
    };
    expect(await show({ icon: 'rw_gems', name: 'Gems', rarity: 2 })).toEqual([whole, expect.not.stringContaining('whole')]);
    expect(await show({ icon: 'rw_gems', name: 'Gems' })).toEqual([expect.not.stringContaining('whole')]); // of no rarity
    expect(await show({ icon: 'buff_gold', name: 'Gold', rarity: 2 })).toEqual([whole]);
    expect(node(card.el).className).toBe('m-flip up q2 whole');
  });
});

describe('tiles, cells and rows', () => {
  it('makes a button of a tile, but for one that lies within another', () => {
    const onTap = vi.fn();
    const r = { k: 'crowns', n: 5 } as const;
    expect([node(new RewardTile(r).el).tagName, node(new RewardTile(r, { still: true }).el).tagName]).toEqual(['button', 'span']);
    const t = new RewardTile(r, { onTap, state: 'ready' });
    node(t.el).click();
    expect(onTap).toHaveBeenCalledWith(r);
    t.set(r, { state: 'taken' });
    expect([node(t.el).classList.contains('taken'), !!node(t.el).querySelector('.m-mark.taken')]).toEqual([true, true]);
  });

  it('counts a red dot to nine, and says that there are more', () => {
    const d = new RedDot(9);
    expect(node(d.el).textContent).toBe('9');
    d.set(10);
    expect([node(d.el).textContent, node(d.el).classList.contains('off')]).toEqual(['9+', false]);
    d.set(0);
    expect(node(d.el).classList.contains('off')).toBe(true);
  });

  it('says which cell of a grid was tapped after the grid was sorted anew', () => {
    const onTap = vi.fn();
    const cell = (key: string) => ({ key, icon: 'rw_crowns' as const, name: key });
    const g = new IconGrid([cell('a'), cell('b')], onTap);
    g.set([cell('b'), cell('a')]);
    node(g.el).children[0]!.click();
    expect(onTap).toHaveBeenCalledWith('b');
  });

  it('says so where a list is empty', () => {
    const l = new RowList([], 'Nothing yet');
    expect(node(l.el).textContent).toContain('Nothing yet');
    l.set([{ key: 'a', title: 'First' }]);
    expect([node(l.el).textContent.includes('Nothing yet'), node(l.el).textContent.includes('First')]).toEqual([false, true]);
  });

  it('draws only the side of a track that is other than before, and lights the levels reached', () => {
    const level = (lv: number, state: 'ready' | 'taken') => ({ lv, sides: [{ rewards: [{ k: 'gems', n: lv } as const], state }, { rewards: [{ k: 'crowns', n: lv } as const], state: 'locked' as const }] });
    const t = new RewardTrack(['Free', 'Pass'], vi.fn());
    const sides = (): unknown[] => node(t.el).querySelectorAll('.m-tside').map((s) => s.children[0]);
    t.set(1, [level(1, 'ready'), level(2, 'ready')]);
    const was = sides(), rows = node(t.el).querySelectorAll('li');
    t.set(2, [level(1, 'taken'), level(2, 'ready')]);
    expect(sides().map((e, i) => e === was[i])).toEqual([false, true, true, true]);
    expect(node(t.el).querySelectorAll('li').map((e, i) => e === rows[i])).toEqual([true, true]);
    expect(rows.map((e) => [e.classList.contains('past'), e.classList.contains('here')])).toEqual([[true, false], [true, true]]);
    t.set(2, [level(2, 'ready')]);
    expect(node(t.el).querySelectorAll('li').length).toBe(1);
  });

  it('opens a track at the player\'s level, and at its end once past it', () => {
    const levels = [1, 2, 3].map((lv) => ({ lv, sides: [{ rewards: [{ k: 'gems', n: lv } as const], state: lv === 2 ? 'ready' as const : 'plain' as const }, null] }));
    const onTake = vi.fn();
    const t = new RewardTrack(['Free', 'Pass'], onTake);
    const seen: string[] = [];
    const look = (lv: number): void => {
      t.set(lv, levels);
      for (const li of node(t.el).querySelectorAll('li')) Object.assign(li, { scrollIntoView: () => seen.push(li.querySelector('.m-node')!.textContent) });
      t.reveal();
    };
    [0, 2, 9].forEach(look);
    expect(seen).toEqual(['1', '2', '3']);
    node(t.el).querySelector('.m-tile.ready')!.click();
    expect(onTake).toHaveBeenCalledWith(2, 0);
  });
});
