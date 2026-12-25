// Panels in chunks of their own (D678): what is on the screen while one comes, what happens when it
// does not, and what the home fetches ahead.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { faultReport } from '../../../shared/faultReport';
import { RETRY_MS } from '../../../shared/lazy';
import { LazyPanels } from './LazyPanels';
import { M } from './MetaLang';
import { MetaShell } from './MetaShell';
import type { MetaPanel } from './panel';
import { PanelBook } from './PanelBook';
import { CHUNK_WAIT_MS } from './PanelLayer';
import { PAGE_PANEL } from './panelList';
import { ENTER_MS, EXIT_MS, PanelStack } from './PanelStack';
import { PanelWarmer } from './PanelWarmer';
import { fakeDom, node, type FakePage } from './test/fakeDom';

vi.mock('./MetaFit', () => ({ MetaFit: class { start = vi.fn(); stop = vi.fn(); } }));

let page: FakePage;
let faults: string[] = [];
beforeEach(() => {
  vi.useFakeTimers();
  page = fakeDom();
  faultReport.onReport((f) => void faults.push(`${f.kind} ${f.detail ?? ''}`));
  faults = [];
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const settle = () => vi.advanceTimersByTimeAsync(ENTER_MS + EXIT_MS);
const says = (s: string): MetaPanel => ({ build: (ctx) => ctx.body.append(s) });
type Chunk = { Gear: () => MetaPanel };
const CHUNK: Chunk = { Gear: () => says('gear') };

/** A chunk that comes, or fails, when it is told to. */
function slow() {
  const asked: Array<{ come: () => void; fail: () => void }> = [];
  const fetch = vi.fn(() => new Promise<Chunk>((come, fail) => asked.push({ come: () => come(CHUNK), fail: () => fail(new Error('no line')) })));
  return { asked, fetch, chunk: new LazyPanels(fetch, 'gear') };
}

describe('a chunk of panels', () => {
  it('is fetched once, and every panel after that is made on the spot', async () => {
    const { asked, fetch, chunk } = slow(), first = chunk.panel((m) => m.Gear());
    expect(first).toBeInstanceOf(Promise);
    asked[0]!.come();
    await first;
    expect([chunk.panel((m) => m.Gear()) instanceof Promise, fetch.mock.calls.length]).toEqual([false, 1]);
  });

  it('fetched ahead, it says nothing of a failure; the panel itself does', async () => {
    const chunk = new LazyPanels<Chunk>(() => Promise.reject(new Error('no line')), 'gear');
    await expect(chunk.warm()).rejects.toThrow();
    expect(faults).toEqual([]);
    const got = expect(chunk.panel((m) => m.Gear())).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(RETRY_MS);
    await got;
    expect(faults).toEqual(['chunk gear']);
  });
});

describe('a panel on its way', () => {
  const up = () => {
    const at = slow(), book = new PanelBook();
    book.add({ gear: () => at.chunk.panel((m) => m.Gear()), tasks: () => says('tasks') });
    const s = new PanelStack({ book });
    page.body.append(node(s.el));
    const frame = () => node(s.el).querySelector('.m-layer:not(.leaving)');
    return { ...at, s, frame, waits: () => frame()!.classList.contains('m-wait') };
  };

  it('has the waiting mark on its frame until it is in, and one at hand never has', async () => {
    const { s, asked, waits, frame } = up();
    s.open('gear');
    expect([waits(), frame()!.querySelector('.m-body')!.getAttribute('aria-busy')]).toEqual([true, 'true']);
    await settle();
    expect(waits()).toBe(true);
    asked[0]!.come();
    await settle();
    expect([waits(), frame()!.querySelector('.m-body')!.getAttribute('aria-busy'), frame()!.textContent]).toEqual([false, null, expect.stringContaining('gear')]);
    s.open('tasks');
    expect(waits()).toBe(false);
  });

  it('can be put away while it comes', async () => {
    const { s, asked, frame } = up();
    s.open('gear');
    await settle();
    frame()!.querySelector('[data-back]')!.click();
    asked[0]!.come();
    await settle();
    expect([s.depth, node(s.el).textContent]).toEqual([0, '']);
  });

  it('goes with a word when the line is down', async () => {
    const { s, asked } = up();
    s.open('gear');
    asked[0]!.fail();
    await vi.advanceTimersByTimeAsync(RETRY_MS);
    asked[1]!.fail();
    await settle();
    expect([s.depth, node(s.el).querySelector('.m-toast')?.textContent]).toEqual([0, 'ui.failed']);
  });

  it('is not waited for longer than its time, and is there for the next try if it came after all', async () => {
    const { s, asked, frame, waits } = up();
    s.open('gear');
    await vi.advanceTimersByTimeAsync(CHUNK_WAIT_MS - 1);
    expect(s.depth).toBe(1);
    await vi.advanceTimersByTimeAsync(1 + EXIT_MS);
    expect([s.depth, node(s.el).querySelector('.m-toast')?.textContent]).toEqual([0, 'ui.failed']);
    asked[0]!.come();
    await settle();
    s.open('gear');
    expect([waits(), frame()!.textContent]).toEqual([false, expect.stringContaining('gear')]);
  });
});

describe('a page that does not come', () => {
  const shell = async (broken: Partial<Record<string, () => MetaPanel | Promise<MetaPanel>>>) => {
    const book = new PanelBook();
    book.add({ ...Object.fromEntries(Object.values(PAGE_PANEL).map((id) => [id, () => says(id)])), ...broken });
    const host = document.createElement('div');
    page.body.append(node(host));
    const onPage = vi.fn(), at = await MetaShell.mount(host, { book, onPage });
    at.show();
    return { at, onPage, host: node(host) };
  };

  it('gives way to the battle page instead of standing there empty', async () => {
    const { at, onPage, host } = await shell({ shop: () => Promise.reject(new Error('no line')) });
    at.go('shop');
    await settle();
    expect([at.current, onPage.mock.calls, host.querySelector('.m-stage')!.textContent, host.querySelector('.m-toast')?.textContent]).toEqual(['battle', [['shop'], ['battle']], 'home', M('ui.failed')]);
  });

  it('is left alone when the player has turned on, and the battle page has nowhere to give way to', async () => {
    let fail!: () => void;
    const { at, host } = await shell({ shop: () => new Promise((_, no) => (fail = () => no(new Error('no line')))) });
    at.go('shop');
    at.go('units');
    fail();
    await settle();
    expect([at.current, host.querySelector('.m-toast')]).toEqual(['units', null]);
    const none = await shell({ home: () => Promise.reject(new Error('broken')) });
    await settle();
    expect([none.at.current, none.host.querySelectorAll('.m-toast').length]).toEqual(['battle', 1]);
  });
});

describe('what the home fetches ahead', () => {
  const parts = (n: number) => Array.from({ length: n }, () => ({ warm: vi.fn(async () => undefined) }));
  const calls = (list: ReturnType<typeof parts>) => list.map((p) => p.warm.mock.calls.length);
  /** The page's idle moments, one by one. */
  const idles = () => {
    const due: Array<() => void> = [];
    return { idle: (go: () => void) => void due.push(go), due, rest: async () => (due.shift()?.(), vi.advanceTimersByTimeAsync(0)) };
  };

  it('is one chunk for each idle moment, and none once the home has gone', async () => {
    const list = parts(3), { idle, due, rest } = idles(), w = new PanelWarmer(list, idle);
    w.start();
    w.start();
    expect([due.length, calls(list)]).toEqual([1, [0, 0, 0]]);
    await rest();
    expect(calls(list)).toEqual([1, 0, 0]);
    w.stop();
    await rest();
    expect([due.length, calls(list)]).toEqual([0, [1, 0, 0]]);
    w.start();
    await rest();
    await rest();
    await rest();
    expect([due.length, calls(list)]).toEqual([0, [1, 1, 1]]);
  });

  it('ends its round at one that fails, and goes on from it the next time', async () => {
    const list = parts(2), { idle, due, rest } = idles(), w = new PanelWarmer(list, idle);
    list[0]!.warm.mockRejectedValueOnce(new Error('no line'));
    w.start();
    await rest();
    expect([due.length, calls(list)]).toEqual([0, [1, 0]]);
    w.start();
    await rest();
    await rest();
    expect(calls(list)).toEqual([2, 1]);
  });

  it('is nothing for a player who saves data, without a line, or with the page hidden', async () => {
    for (const [nav, hidden] of [[{ connection: { saveData: true } }, false], [{ onLine: false }, false], [{}, true]] as const) {
      vi.stubGlobal('navigator', nav);
      Object.assign(document, { hidden });
      const list = parts(1), { idle, rest } = idles();
      new PanelWarmer(list, idle).start();
      await rest();
      expect(calls(list), JSON.stringify([nav, hidden])).toEqual([0]);
    }
  });

  it('is every chunk the systems keep', () => {
    const [a, b] = parts(2), set = () => ({});
    expect(PanelBook.found({} as never, { '../a/panels.ts': { default: set, parts: [a!] }, '../b/panels.ts': { default: set }, '../c/panels.ts': { default: set, parts: [b!] } }).parts).toEqual([a, b]);
  });
});
