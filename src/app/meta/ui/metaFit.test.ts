// What a fit costs, and that it finds what has to be fitted all the same (D679). The browser lays the
// page out when a width is asked for after a style was written: that is what is counted here.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MetaFit } from './MetaFit';
import { fakeDom, node, type FakePage } from './test/fakeDom';
import { FakeNode } from './test/fakeNode';

const EM = 0.6;
/** Set to the layouts done, the widths asked for and by whom. */
const cost = { layouts: 0, asked: new Set<unknown>() };
let stale = true, page: FakePage, told: (all: Array<{ target: unknown }>) => void, frames: Array<() => void>;
const rooms = new WeakMap<object, number>();

/** A width is asked for: laid out first if anything was written since. */
function ask(e: unknown): void {
  if (stale) cost.layouts++;
  stale = false;
  cost.asked.add(e);
}
const size = (e: FakeNode): number => parseFloat(e.style.fontSize ?? '20');
const words = (e: FakeNode): number => e.textContent.length * EM * size(e);

beforeEach(() => {
  page = fakeDom();
  frames = [];
  const get = (name: string, f: (e: FakeNode) => unknown): void => void Object.defineProperty(FakeNode.prototype, name, { configurable: true, get(this: FakeNode) { return (ask(this), f(this)); } });
  get('clientWidth', (e) => rooms.get(e) ?? 1000);
  get('offsetWidth', (e) => rooms.get(e) ?? 1000);
  get('scrollWidth', words);
  Object.defineProperty(FakeNode.prototype, 'childElementCount', { configurable: true, get(this: FakeNode) { return this.children.length; } });
  Object.assign(FakeNode.prototype, { getBoundingClientRect(this: FakeNode) { return (ask(this), { width: rooms.get(this) ?? 1000 }); } });
  vi.stubGlobal('getComputedStyle', (e: FakeNode, pseudo?: string) => (pseudo ? { content: 'none' } : { fontSize: `${size(e)}px`, paddingLeft: '0', paddingRight: '0' }));
  vi.stubGlobal('MutationObserver', class {
    constructor(f: typeof told) {
      told = f;
    }
    observe(): void {}
    disconnect(): void {}
  });
  vi.stubGlobal('requestAnimationFrame', (f: () => void) => frames.push(f));
  Object.assign(document, {
    createRange: () => {
      let of: FakeNode;
      return { selectNodeContents: (e: FakeNode) => void (of = e), getBoundingClientRect: () => (ask(of), { width: words(of) }) };
    },
  });
});
afterEach(() => {
  for (const k of ['clientWidth', 'offsetWidth', 'scrollWidth', 'childElementCount', 'getBoundingClientRect']) delete (FakeNode.prototype as unknown as Record<string, unknown>)[k];
  vi.unstubAllGlobals();
});

/** An element in `room` px whose style, once written, makes the next width a new layout. */
function word(cls: string, says: string, room: number): FakeNode {
  const e = new FakeNode('b');
  e.className = cls;
  e.textContent = says;
  rooms.set(e, room);
  const style = new Proxy({} as Record<string, unknown>, {
    set: (s, k, v) => ((stale = true), Reflect.set(s, k, v)),
    get: (s, k) => (k === 'removeProperty' ? (name: string) => {
      if (name === 'font-size' ? 'fontSize' in s : 'whiteSpace' in s) stale = true;
      delete s[name === 'font-size' ? 'fontSize' : 'whiteSpace'];
    } : Reflect.get(s, k)),
  });
  Object.defineProperty(e, 'style', { value: style });
  return e;
}
function layer(...kids: FakeNode[]): FakeNode {
  const l = new FakeNode('section');
  l.className = 'm-layer';
  l.append(...kids as never[]);
  page.body.append(l as never);
  return l;
}
/** What is told of a change, up to the end of the frame it is fitted in. */
function change(at: FakeNode): void {
  cost.layouts = 0;
  cost.asked.clear();
  stale = true;
  told([{ target: at }]);
  for (const f of frames.splice(0)) f();
}
const fit = (): MetaFit => {
  const f = new MetaFit(page.body as unknown as HTMLElement);
  f.start();
  return f;
};
const shown = (e: FakeNode): number => size(e);

describe('a fit', () => {
  it('makes what is too wide smaller, a pixel a step, and leaves the rest as it is', () => {
    // 10 letters: 120 px at 20, 96 at 16; 84 at the smallest, 14
    const wide = word('fit1', 'abcdefghij', 96), far = word('m-fitWord', 'abcdefghij', 50), good = word('fit1', 'abc', 96), btn = word('btn', 'abcdefghij', 100);
    layer(wide, far, good, btn);
    fit();
    expect([shown(wide), shown(far), good.style.fontSize, shown(btn)]).toEqual([16, 14, undefined, 16]);
    expect([wide, far].map((e) => e.classList.contains('m-cut'))).toEqual([false, true]);
    expect([btn.style.whiteSpace, node(page.body).classList.contains('m-fitting')]).toEqual([undefined, false]);
  });

  it('lays the page out once a step, however many words there are', () => {
    const l = layer(...Array.from({ length: 30 }, () => word('btn', 'abcdefghij', 100)), ...Array.from({ length: 30 }, () => word('fit1', 'abcdefghij', 96)));
    fit();
    for (const e of l.children) e.textContent = 'jihgfedcba';
    change(l);
    expect(l.children.every((e) => shown(e) === 16)).toBe(true);
    // four steps for each of the two kinds, and a look before each
    expect(cost.layouts).toBeLessThanOrEqual(14);
  });

  it('measures nothing in a panel that did not change', () => {
    const under = word('fit1', 'abcdefghij', 96), over = word('fit1', 'abc', 96);
    layer(under);
    const top = layer(over);
    fit();
    over.textContent = 'abcdefghij';
    change(top);
    expect([shown(over), cost.asked.has(under)]).toEqual([16, false]);
  });

  it('writes nothing where the words and the room are the same', () => {
    const same = Array.from({ length: 10 }, () => word('btn', 'abc', 96)), other = word('btn', 'abc', 96);
    const l = layer(...same, other);
    fit();
    other.textContent = 'abcdefghi';
    const wrote = vi.fn();
    for (const e of same) Object.defineProperty(e, 'style', { get: () => (wrote(), {}) });
    change(l);
    expect([shown(other), wrote.mock.calls.length]).toEqual([17, 0]);
  });

  it('gives a word its size back when the room comes, and takes it when the room goes', () => {
    const a = word('fit1', 'abcdefghij', 96), b = word('fit1', 'abcdefghij', 200);
    const l = layer(a, b);
    fit();
    rooms.set(a, 200);
    rooms.set(b, 96);
    change(l);
    expect([a.style.fontSize, shown(b)]).toEqual([undefined, 16]);
  });

  it('fits a page that was hidden when it changed once it is back', () => {
    const e = word('fit1', 'abc', 96), l = layer(e);
    fit();
    l.classList.add('hidden');
    e.textContent = 'abcdefghij';
    change(l);
    expect(e.style.fontSize).toBeUndefined();
    l.classList.remove('hidden');
    change(node(page.body));
    expect(shown(e)).toBe(16);
  });

  it('is not asked for by a clock', () => {
    const clock = word('m-clock', '0:01', 96);
    layer(word('fit1', 'abcdefghij', 96), clock);
    fit();
    change(clock);
    expect(cost.asked.size).toBe(0);
  });

  it('measures all again when the letters are others', () => {
    const e = word('fit1', 'abcdefgh', 97);
    layer(e);
    const heard: Record<string, () => void> = {};
    Object.assign(document, { fonts: { addEventListener: (n: string, f: () => void) => void (heard[n] = f), removeEventListener: () => undefined } });
    fit();
    e.style.fontSize = '30px';
    heard.loadingdone!();
    for (const f of frames.splice(0)) f();
    expect(e.style.fontSize).toBeUndefined();
  });
});
