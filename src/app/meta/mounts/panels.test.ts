// The stable and the nests on a small DOM (ui/test/fakeDom.ts) over a real hub: taps, keys, dragging
// with a finger, and the nests from an egg to a mount.

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { metaRig } from '../../../test/metaRig';
import { MOUNTS_ECONOMY as E } from '../core/economy/mounts';
import type { MetaDeps } from '../core/metaDeps';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { M, metaLang } from '../ui/MetaLang';
import { PanelBook } from '../ui/PanelBook';
import { fakeDom, node } from '../ui/test/fakeDom';
import type { FakeNode } from '../ui/test/fakeNode';
import { eggName, mountName, mountTitle } from './mountText';
import { MountsEntry } from './MountsEntry';
import { MountsSystem } from './mounts';
import { FIRST_KEY, HOUR_MS } from './Nests';
import panels, { parts } from './panels';
import { SPECIES, Stable } from './Stable';

// the panels' chunk is here, as it is a moment after the home is up
beforeAll(() => Promise.all([metaLang.load(), ...parts.map((p) => p.warm())]));
beforeEach(() => {
  vi.useFakeTimers();
  fakeDom();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const BOAR = 1, RAM = 2, BEAR = 4;
const POST = 20;
type Laid = readonly (readonly [number, number] | 0)[];

function rig(grid: Laid = []) {
  const r = metaRig({ makers: { mounts: (h) => new MountsSystem(h) } });
  grid.forEach((x, i) => (r.save.meta.mounts.grid[i] = x ? Stable.pack({ id: x[0], grade: x[1] }) : 0));
  r.save.meta.seen[FIRST_KEY] = E.first + 1;
  const deps = { hub: r.hub, ads: { offer: () => null, watch: vi.fn() } } as unknown as MetaDeps;
  const open = (id: 'mounts' | 'mounts.eggs') => {
    const body = node(document.createElement('div')), foot = node(document.createElement('div')), head = node(document.createElement('div'));
    const said = { open: vi.fn(), toast: vi.fn(), info: vi.fn(), sound: vi.fn() };
    const panel = panels(deps)[id]!() as MetaPanel;
    panel.build({ id, body, foot, head, alive: true, close: vi.fn(), ...said } as unknown as PanelCtx);
    const spots = [...body.querySelectorAll('.m-mounts-grid .m-cell'), ...body.querySelectorAll('.m-mounts-team .m-cell')];
    return { body, foot, head, panel, spots, ...said };
  };
  return Object.assign(r, { open, mounts: r.hub.registry.get('mounts') });
}
const words = (p: { body: FakeNode }, cls: string): string => p.body.querySelector(cls)!.textContent;
const having = (spots: FakeNode[], cls: string): number[] => spots.flatMap((s, i) => (s.classList.contains(cls) ? [i] : []));

/** Lays the spots out in rows of five, 100 apart and 90 wide, and moves a finger over them. */
function finger(spots: FakeNode[]) {
  const root = spots[0]!.parentElement!.parentElement!;
  const place = (n: FakeNode, left: number, top: number, width: number, height: number) => Object.assign(n, { getBoundingClientRect: () => ({ left, top, width, height }) });
  place(root, 0, 0, 500, 700);
  const page = Object.assign(place(root.parentElement!, 0, 0, 500, 700), { scrollTop: 0 });
  spots.forEach((s, i) => place(s, (i % 5) * 100, Math.floor(i / 5) * 100, 90, 90));
  const at = (i: number) => ({ pointerId: 7, button: 0, clientX: (i % 5) * 100 + 45, clientY: Math.floor(i / 5) * 100 + 45 });
  return {
    page,
    press: (i: number) => spots[i]!.fire({ type: 'pointerdown', ...at(i) }),
    move: (from: number, to: number) => spots[from]!.fire({ type: 'pointermove', ...at(to) }),
    up: (from: number, to: number) => spots[from]!.fire({ type: 'pointerup', ...at(to) }),
    lose: (from: number) => spots[from]!.fire({ type: 'pointercancel', ...at(from) }),
    ghost: () => root.querySelector('.m-mounts-ghost'),
  };
}

describe('the stable', () => {
  it('is found by the shell, with the nests', () => {
    const book = PanelBook.found({ hub: rig().hub } as unknown as MetaDeps);
    expect([book.has('mounts'), book.has('mounts.eggs')]).toEqual([true, true]);
  });

  it('shows twenty places and three posts, and what the team gives', () => {
    const p = rig([[BOAR, 5], [BEAR, 3]]).open('mounts');
    expect(p.spots.length).toBe(23);
    expect(having(p.spots, 'held')).toEqual([0, 1, POST, POST + 1]);
    expect(words(p, '.m-mounts-title')).toBe(M('mounts.team'));
    expect(p.spots[0]!.getAttribute('aria-label')).toBe(`${mountTitle({ id: BOAR, grade: 5 })}, ${M('mounts.rides')}`);
    expect(p.spots[4]!.getAttribute('aria-label')).toBe(M('mounts.empty'));
  });

  it('two taps make two of a grade into one', () => {
    const r = rig([[BOAR, 2], [RAM, 2], [BEAR, 1]]), p = r.open('mounts');
    p.spots[0]!.click();
    expect([having(p.spots, 'on'), having(p.spots, 'mate')]).toEqual([[0, POST], [1]]);
    p.spots[1]!.click();
    expect(r.mounts.stable().at(1)).toEqual({ id: RAM, grade: 3 });
    expect(r.mounts.stable().at(0)).toBeNull();
    expect(p.sound).toHaveBeenLastCalledWith('build');
    expect(having(p.spots, 'on')).toEqual([]);
    expect(words(p, '.m-mounts-title')).toBe(mountTitle({ id: RAM, grade: 3 }));
  });

  it('a tap on another grade chooses that one, on the same one lets go, on an empty place moves', () => {
    const r = rig([[BOAR, 2], [RAM, 4]]), p = r.open('mounts');
    p.spots[0]!.click();
    p.spots[1]!.click();
    expect(having(p.spots, 'on')).toEqual([1, POST]);
    p.spots[1]!.click();
    expect(having(p.spots, 'on')).toEqual([]);
    p.spots[1]!.click();
    p.spots[9]!.click();
    expect([r.mounts.stable().at(1), r.mounts.stable().at(9)]).toEqual([null, { id: RAM, grade: 4 }]);
  });

  it('two of the top grade are refused, and it says so', () => {
    const r = rig([[BOAR, 9], [RAM, 9]]), p = r.open('mounts');
    p.spots[0]!.click();
    p.spots[1]!.click();
    expect(p.toast).toHaveBeenCalledWith(M('mounts.top', { n: 9 }), 'in_mounts');
    expect(p.sound).toHaveBeenCalledWith('error');
    expect(r.mounts.stable().taken).toEqual([0, 1]);
  });

  it('one is put at a post by two taps, and the best three by one', () => {
    const r = rig([[BOAR, 5], [RAM, 4], [BEAR, 3], [BOAR, 1]]), p = r.open('mounts'), best = p.foot.querySelectorAll('.mbtn')[1]!;
    expect((best as unknown as { disabled: boolean }).disabled).toBe(true);
    p.spots[3]!.click();
    p.spots[POST]!.click();
    expect(r.mounts.stable().team()[0]).toBe(3);
    expect(words(p, '.m-cmpRow dd b')).toBe(String(r.hub.power()));
    expect(p.body.querySelector('.m-cmp')!.classList.contains('down')).toBe(true);
    best.click();
    expect(r.mounts.stable().team()).toEqual([0, 1, 2]);
  });

  it('the arrows go from place to place and up to the posts; Tab stops once', () => {
    const p = rig([[BOAR, 1]]).open('mounts');
    const at = () => p.spots.findIndex((s) => (s as unknown as { tabIndex: number }).tabIndex === 0);
    const key = (code: string) => (window as unknown as FakeNode).fire({ type: 'keydown', code, target: p.spots[at()], preventDefault: () => undefined });
    expect(at()).toBe(0);
    for (const [code, to] of [['ArrowRight', 1], ['ArrowDown', 6], ['ArrowLeft', 5], ['ArrowLeft', 5], ['ArrowUp', 0], ['ArrowUp', POST], ['ArrowRight', POST + 1], ['ArrowDown', 1]] as const) {
      key(code);
      expect([code, at()]).toEqual([code, to]);
    }
    expect(p.spots.filter((s) => (s as unknown as { tabIndex: number }).tabIndex === 0).length).toBe(1);
    p.panel.drop!();
    key('ArrowRight');
    expect(at()).toBe(1);
  });

  it('says what to do with nothing, and with everything full', () => {
    expect(words(rig().open('mounts'), '.m-hint')).toBe(M('mounts.none'));
    expect(words(rig(Array.from({ length: 20 }, () => [BOAR, 1] as const)).open('mounts'), '.m-hint')).toBe(M('mounts.full'));
    // nothing left to merge: it does not ask for it (D713)
    expect(words(rig(Array.from({ length: 20 }, () => [BOAR, E.gradeMax] as const)).open('mounts'), '.m-hint')).toBe(M('mounts.top', { n: E.gradeMax }));
  });
});

describe('dragging', () => {
  it('foretells the merge with its power and makes it on letting go', () => {
    const r = rig([[BOAR, 2], [RAM, 2]]), p = r.open('mounts'), f = finger(p.spots), was = r.hub.power();
    f.press(0);
    f.move(0, 1);
    expect(f.ghost()).toBeTruthy();
    expect(having(p.spots, 'over')).toEqual([1]);
    expect(words(p, '.m-mounts-title')).toBe(mountTitle({ id: RAM, grade: 3 }));
    const then = Number(words(p, '.m-cmpRow dd b'));
    expect(then).toBeGreaterThan(was);
    expect(r.mounts.stable().at(0)).toBeTruthy(); // only foretold so far
    f.up(0, 1);
    expect(r.mounts.stable().at(1)).toEqual({ id: RAM, grade: 3 });
    expect(r.hub.power()).toBe(then);
    expect(f.ghost()).toBeNull();
    // the click the browser sends after it chooses nothing
    p.spots[0]!.click();
    expect(having(p.spots, 'on')).toEqual([]);
  });

  it('a press that hardly moves is a tap', () => {
    const p = rig([[BOAR, 2]]).open('mounts'), f = finger(p.spots);
    f.press(0);
    p.spots[0]!.fire({ type: 'pointermove', pointerId: 7, clientX: 48, clientY: 47 });
    f.up(0, 0);
    p.spots[0]!.click();
    expect([f.ghost(), having(p.spots, 'on')]).toEqual([null, [0, POST]]);
  });

  it('another grade changes places, an empty place takes it, outside nothing happens', () => {
    const r = rig([[BOAR, 2], [RAM, 4]]), p = r.open('mounts'), f = finger(p.spots), at = (i: number) => r.mounts.stable().at(i)?.id;
    const drag = (from: number, to: number) => (f.press(from), f.move(from, to), f.up(from, to));
    drag(0, 1);
    expect([at(0), at(1)]).toEqual([RAM, BOAR]);
    drag(0, 7);
    expect([at(0), at(7)]).toEqual([undefined, RAM]);
    f.press(7);
    p.spots[7]!.fire({ type: 'pointermove', pointerId: 7, clientX: 5000, clientY: 5000 });
    p.spots[7]!.fire({ type: 'pointerup', pointerId: 7, clientX: 5000, clientY: 5000 });
    expect(at(7)).toBe(RAM);
    expect(f.ghost()).toBeNull();
  });

  it('onto a post rides there, and from a post onto the grid has that one ride instead', () => {
    const r = rig([[BOAR, 5], [RAM, 4], [BEAR, 3], [BOAR, 1]]), p = r.open('mounts'), f = finger(p.spots), team = () => r.mounts.stable().team();
    const drag = (from: number, to: number) => (f.press(from), f.move(from, to), f.up(from, to));
    drag(3, POST + 2);
    expect(team()).toEqual([0, 1, 3]);
    drag(POST + 2, 2);
    expect(team()).toEqual([0, 1, 2]);
    drag(POST, POST + 1);
    expect(team()).toEqual([1, 0, 2]);
    drag(POST, 10); // nowhere to go
    expect(team()).toEqual([1, 0, 2]);
  });

  it('held at the bottom edge takes the page along, and drops on what came under it', () => {
    const r = rig([[BOAR, 2], ...new Array<0>(14).fill(0), [RAM, 2]]), p = r.open('mounts'), f = finger(p.spots);
    f.page.getBoundingClientRect = () => ({ left: 0, top: 0, width: 500, height: 280 });
    f.press(0);
    p.spots[0]!.fire({ type: 'pointermove', pointerId: 7, clientX: 45, clientY: 100 });
    vi.advanceTimersByTime(200);
    expect(f.page.scrollTop).toBe(0);
    p.spots[0]!.fire({ type: 'pointermove', pointerId: 7, clientX: 45, clientY: 275 });
    expect(having(p.spots, 'over')).toEqual([10]);
    vi.advanceTimersByTime(160);
    f.page.fire({ type: 'scroll' });
    expect(f.page.scrollTop).toBeGreaterThan(30);
    expect(having(p.spots, 'over')).toEqual([15]);
    p.spots[0]!.fire({ type: 'pointerup', pointerId: 7, clientX: 45, clientY: 275 });
    expect(r.mounts.stable().at(15)).toEqual({ id: RAM, grade: 3 });
    const at = f.page.scrollTop;
    vi.advanceTimersByTime(200);
    expect(f.page.scrollTop).toBe(at);
  });

  it('a lost finger, a closed panel and an empty place leave everything as it was', () => {
    const r = rig([[BOAR, 2], [RAM, 2]]), p = r.open('mounts'), f = finger(p.spots), was = [...r.save.meta.mounts.grid];
    f.press(0), f.move(0, 1), f.lose(0);
    expect([f.ghost(), having(p.spots, 'over')]).toEqual([null, []]);
    f.press(5), f.move(5, 1), f.up(5, 1);
    f.press(0), f.move(0, 1);
    p.panel.drop!();
    f.up(0, 1);
    expect([f.ghost(), r.save.meta.mounts.grid]).toEqual([null, was]);
  });
});

describe('the nests', () => {
  const rows = (p: { body: FakeNode }) => p.body.querySelectorAll('.m-mounts-nest');
  const button = (row: FakeNode) => row.querySelectorAll('.mbtn')[0]!;

  it('an egg is laid, waits, hatches and stands on top', () => {
    const r = rig(), p = r.open('mounts.eggs');
    r.save.meta.eggs = 1;
    button(rows(p)[0]!).click();
    expect(r.save.meta.eggs).toBe(0);
    expect(rows(p)[0]!.querySelector('.m-rowTitle')!.textContent).toBe(eggName(r.mounts.nests()[0]!.egg));
    r.at += 12 * HOUR_MS;
    vi.advanceTimersByTime(1000);
    expect(rows(p)[0]!.classList.contains('ready')).toBe(true);
    button(rows(p)[0]!).click();
    const m = r.mounts.stable().at(0)!;
    expect(words(p, '.m-heroName')).toBe(mountTitle(m));
    expect(rows(p)[0]!.querySelector('.m-rowTitle')!.textContent).toBe(M('mounts.nest', { n: 1 }));
  });

  it('with no egg it says where they come from, with no gems what is missing, with no room why', () => {
    const r = rig(Array.from({ length: 20 }, () => [BOAR, 1] as const)), p = r.open('mounts.eggs');
    button(rows(p)[0]!).click();
    expect(p.toast).toHaveBeenLastCalledWith(M('mounts.source'), 'rw_egg');
    r.save.meta.eggs = 1;
    r.save.meta.gems = 0;
    button(rows(p)[0]!).click();
    button(rows(p)[0]!).click();
    expect(p.toast).toHaveBeenLastCalledWith(M('ui.lacking', { name: M('ui.good.gems') }), 'rw_gems');
    r.at += 12 * HOUR_MS;
    vi.advanceTimersByTime(1000);
    button(rows(p)[0]!).click();
    expect(p.toast).toHaveBeenLastCalledWith(M('mounts.full'), 'in_mounts');
    expect(r.mounts.nests()[0]!.ready).toBe(true);
  });

  it('has no ad button where no ad can play, and lets go of the clock when closed', () => {
    const r = rig(), p = r.open('mounts.eggs');
    r.save.meta.eggs = 1;
    button(rows(p)[0]!).click();
    for (const row of rows(p)) expect(row.querySelectorAll('.mbtn')[1]!.classList.contains('hidden')).toBe(true);
    p.panel.drop!();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('every mount and egg has a name', () => {
    const names = [...Array.from({ length: SPECIES }, (_, i) => mountName(i)), ...E.eggs.map((_, i) => eggName(i))];
    expect(names.every((n) => n && !n.includes('mounts.'))).toBe(true);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe('the way in from the city\'s page', () => {
  const entry = (r: ReturnType<typeof rig>) => {
    const tap = vi.fn(), card = new MountsEntry(r.hub, tap), at = node(card.el);
    return { card, at, tap, dot: () => at.querySelector('.m-dot') !== null };
  };

  it('names who leads the team, with a dot when two can be made one, and leads to the panel', () => {
    const r = rig([[BOAR, 2], [RAM, 1]]), e = entry(r);
    expect([e.at.textContent.includes(mountTitle({ id: BOAR, grade: 2 })), e.dot()]).toEqual([true, false]);
    r.save.meta.mounts.grid[3] = r.save.meta.mounts.grid[4] = Stable.pack({ id: BEAR, grade: 1 });
    e.card.draw();
    expect(e.dot()).toBe(true);
    e.at.click();
    expect(e.tap).toHaveBeenCalledTimes(1);
  });

  it('with no mount says how to get one, and is not there before the mounts are open', () => {
    const r = rig(), e = entry(r);
    expect([e.at.textContent.includes(M('mounts.none')), e.at.classList.contains('hidden')]).toEqual([true, false]);
    vi.spyOn(r.hub.gate, 'open').mockReturnValue(false);
    e.card.draw();
    expect(e.at.classList.contains('hidden')).toBe(true);
  });
});
