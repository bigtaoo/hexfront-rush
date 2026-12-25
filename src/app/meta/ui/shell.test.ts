// The panels one over the other, the pages under them and the keys on both, on a small DOM
// (test/fakeDom.ts).

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MetaShell } from './MetaShell';
import type { Game } from '../../game';
import type { MetaDeps } from '../core/metaDeps';
import type { MetaPanel, PanelCtx } from './panel';
import { PanelBook } from './PanelBook';
import { PAGE_PANEL, PAGES, PANEL_IDS, PANELS, panelSystem } from './panelList';
import { ENTER_MS, EXIT_MS, PanelStack } from './PanelStack';
import { wantsKit } from './kitFlag';
import { SYSTEM_IDS } from '../core/systems';
import { faultReport } from '../../../shared/faultReport';
import { fakeDom, node, type FakePage } from './test/fakeDom';

// it measures, and there is nothing here to measure
vi.mock('./MetaFit', () => ({ MetaFit: class { start = vi.fn(); stop = vi.fn(); } }));

let page: FakePage;
beforeEach(() => {
  vi.useFakeTimers();
  page = fakeDom();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const settle = () => vi.advanceTimersByTimeAsync(ENTER_MS + EXIT_MS);

/** A panel that notes what is done to it. */
const noted = (log: string[], name: string, over: Partial<MetaPanel> = {}): MetaPanel => ({
  build: (ctx, arg) => {
    log.push(`${name} built${arg === undefined ? '' : ` ${String(arg)}`}`);
    ctx.body.append(name);
  },
  shown: () => void log.push(`${name} shown`),
  drop: () => void log.push(`${name} dropped`),
  ...over,
});

describe('the panels\' list and book', () => {
  it('gives each panel to a system there is, and each page a panel that is a page', () => {
    expect(PANEL_IDS.filter((id) => !SYSTEM_IDS.includes(panelSystem(id)))).toEqual([]);
    expect(PAGES.map((p) => PANELS[PAGE_PANEL[p]])).toEqual(PAGES.map(() => 'page'));
    expect(PANEL_IDS.filter((id) => PANELS[id] === 'page').sort()).toEqual(Object.values(PAGE_PANEL).sort());
  });

  it('the game is what the panels are given, as it stands', () => {
    const asDeps = (g: Game): MetaDeps => g; // the typecheck is the test
    expect(asDeps).toBeTypeOf('function');
  });

  it('finds the systems\' panels and hands each what it needs', () => {
    const made = noted([], 'arena');
    const set = vi.fn(() => ({ arena: () => made }));
    const deps = {} as MetaDeps;
    const book = PanelBook.found(deps, { '../arena/panels.ts': { default: set } });
    expect([set.mock.calls, book.has('arena'), book.has('exped')]).toEqual([[[deps]], true, false]);
    expect(book.maker('arena')()).toBe(made);
  });

  it('refuses a second panel under one id', () => {
    const book = new PanelBook();
    book.add({ arena: () => noted([], 'a') });
    expect(() => book.add({ arena: () => noted([], 'b') })).toThrow('arena');
  });

  it('has something to show for a panel nobody has written', () => {
    const ctx = { body: document.createElement('div') } as unknown as PanelCtx;
    void (new PanelBook().maker('relics')() as MetaPanel).build(ctx);
    expect(node(ctx.body).textContent).not.toBe('');
  });
});

describe('PanelStack', () => {
  const up = (more: Partial<ConstructorParameters<typeof PanelStack>[0]> = {}) => {
    const log: string[] = [];
    const book = new PanelBook();
    book.add({
      units: () => noted(log, 'units'),
      'units.page': () => noted(log, 'page'),
      recruit: () => noted(log, 'recruit'),
      'recruit.odds': () => noted(log, 'odds'),
      skins: () => {
        throw new Error('broken');
      },
    });
    const s = new PanelStack({ book, ...more });
    page.body.append(node(s.el));
    const layers = () => node(s.el).querySelectorAll('.m-layer:not(.leaving)');
    return { log, book, s, layers };
  };

  it('builds a panel, shows it, and lets it go', async () => {
    const { s, log } = up();
    s.open('units.page', 4);
    expect(log).toEqual(['page built 4']); // no empty frame is ever drawn
    await settle();
    expect([s.depth, s.close(), s.depth, s.close()]).toEqual([1, true, 0, false]);
    expect(log).toEqual(['page built 4', 'page shown', 'page dropped']);
    await settle();
    expect(node(s.el).querySelectorAll('.m-layer')).toEqual([]);
  });

  it('says which panel was opened, from where and what its build took; its own questions are not told', async () => {
    const { s } = up(), told: unknown[] = [];
    s.opened = (o) => void told.push([o.id, o.from, typeof o.ms]);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    s.open('units');
    s.open('recruit');
    void s.confirm({ title: 'a', text: 'b', yes: 'c' } as never);
    s.open('skins');
    await settle();
    expect(told).toEqual([['units', '', 'number'], ['recruit', 'units', 'number']]);
  });

  it('reports a panel that cannot be made, with where it broke', async () => {
    const { s } = up(), heard: string[][] = [];
    faultReport.onReport((f) => void heard.push([f.kind, f.detail ?? '']));
    heard.length = 0; // what was said before, by other tests
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    s.open('skins');
    await settle();
    expect([heard.length, heard[0]![0]]).toEqual([1, 'panel']);
    expect(heard[0]![1]).toMatch(/^skins: Error: broken @shell\.test\.ts:\d+/);
  });

  it('gives the taps to the top one, and draws nothing under a full one at rest', async () => {
    const { s, layers } = up();
    s.open('units.page');
    s.open('recruit');
    s.open('recruit.odds');
    expect(layers().map((l) => [l.hasAttribute('inert'), l.classList.contains('hidden')])).toEqual([[true, false], [true, false], [false, false]]);
    await settle();
    expect(layers().map((l) => l.classList.contains('hidden'))).toEqual([true, false, false]);
    s.close();
    s.close();
    expect(layers().map((l) => [l.hasAttribute('inert'), l.classList.contains('hidden')])).toEqual([[false, false]]);
  });

  it('brings a panel that is up already back to the top, without what was over it', async () => {
    const { s, log } = up();
    s.open('units.page', 1);
    s.open('recruit');
    await settle();
    log.length = 0;
    s.open('units.page', 2);
    expect([s.depth, log]).toEqual([1, ['recruit dropped', 'page dropped', 'page built 2']]);
  });

  it('closes with a panel the question it asked, and the question\'s answer is no', async () => {
    const { s, book } = up();
    let ctx!: PanelCtx;
    book.add({ arena: () => ({ build: (c) => void (ctx = c) }) });
    s.open('arena');
    const answer = ctx.confirm({ title: 'Sure?', text: 'Really' });
    await settle();
    expect(s.depth).toBe(2);
    ctx.close();
    expect([await answer, s.depth, ctx.alive]).toEqual([false, 0, false]);
    ctx.close(); // a second one, from a button tapped twice, finds nothing to close
    expect(s.depth).toBe(0);
  });

  it('answers yes by the button, no by the way back or a tap beside the card', async () => {
    const { s, layers } = up();
    const ask = () => s.confirm({ title: 'Sure?', text: 'Really' });
    const yes = ask();
    layers()[0]!.querySelector('.btn:not(.wood)')!.click();
    expect(await yes).toBe(true);
    const back = ask();
    layers()[0]!.querySelector('[data-back]')!.click();
    expect(await back).toBe(false);
    const beside = ask();
    const layer = layers()[0]!;
    layer.querySelector('.m-prose')!.fire({ type: 'pointerdown' });
    layer.click(); // began on the text: a finger that slid off the card
    expect(s.depth).toBe(1);
    layer.fire({ type: 'pointerdown' });
    layer.click();
    expect(await beside).toBe(false);
  });

  it('waits until the player has seen what was given', async () => {
    const { s, layers } = up({ sound: vi.fn() });
    await s.gain([]);
    const seen = vi.fn();
    void s.gain([{ k: 'crowns', n: 5 }, { k: 'gems', n: 1 }]).then(seen);
    await settle();
    expect([layers()[0]!.querySelectorAll('.m-tile').length, seen.mock.calls.length]).toEqual([2, 0]);
    layers()[0]!.querySelector('.m-tapOn')!.click();
    await settle();
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it('takes down a panel that breaks and says so; the others stay', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { s } = up();
    s.open('units.page');
    s.open('skins');
    await settle();
    expect([s.depth, s.top?.id, node(s.el).querySelector('.m-toast')?.textContent]).toEqual([1, 'units.page', 'ui.failed']);
  });

  it('lets a panel come late, and forgets it when its frame went first', async () => {
    const { s, book, log } = up();
    let come = (_: MetaPanel): void => undefined;
    book.add({ gear: () => new Promise<MetaPanel>((r) => (come = r)) });
    s.open('gear');
    await settle();
    come(noted(log, 'gear'));
    await settle();
    expect(log).toEqual(['gear built', 'gear shown']);
    s.close();
    log.length = 0;
    s.open('gear');
    s.close();
    come(noted(log, 'gear'));
    await settle();
    expect(log).toEqual([]);
  });

  it('builds what is up again on a clean frame when the language changes', async () => {
    const { s, log, layers } = up();
    s.open('units.page', 7);
    await settle();
    s.rebuild();
    expect(log.slice(2)).toEqual(['page dropped', 'page built 7', 'page shown']);
    expect(layers()[0]!.querySelector('.m-body')!.textContent).toBe('page');
  });

  it('gives a keyboard player the panel, and their place back after it', async () => {
    const { s } = up({ byKey: () => true });
    const b = document.createElement('button');
    page.body.append(node(b));
    b.focus();
    s.open('units.page');
    await settle();
    expect(page.active.dataset.back).toBe('');
    s.close();
    expect(page.active).toBe(b);
  });
});

describe('MetaShell', () => {
  const up = async (over: Partial<Record<string, () => MetaPanel>> = {}) => {
    const log: string[] = [];
    const book = new PanelBook();
    book.add(Object.fromEntries([...Object.values(PAGE_PANEL), 'recruit'].map((id) => [id, () => noted(log, id)])));
    book.add(over);
    const host = document.createElement('div');
    host.className = 'hidden'; // as index.html has it
    page.body.append(node(host));
    const onPage = vi.fn();
    const shell = await MetaShell.mount(host, { book, onPage });
    return { log, shell, onPage, host: node(host) };
  };

  it('is nothing on the screen until it is shown, and again after it is hidden', async () => {
    const { shell, host, log } = await up();
    expect([host.classList.contains('hidden'), log]).toEqual([true, []]);
    shell.show();
    expect([host.classList.contains('hidden'), log]).toEqual([false, ['home built']]);
    shell.openPanel('recruit');
    shell.hide();
    expect([host.hasAttribute('inert'), log.slice(-2)]).toEqual([true, ['recruit dropped', 'home dropped']]);
    await settle();
    expect(host.classList.contains('hidden')).toBe(true);
  });

  it('says which page the player turned to; coming to the home is not turning a page', async () => {
    const { shell } = await up(), told: unknown[] = [];
    shell.turned = (page, ms) => void told.push([page, typeof ms]);
    shell.show();
    shell.go('units');
    await settle();
    shell.go('units');
    shell.openPanel('shop');
    await settle();
    expect(told).toEqual([['units', 'number'], ['shop', 'number']]);
  });

  it('puts a panel up over the results, with no page under it', async () => {
    const { shell, host } = await up();
    shell.openPanel('recruit');
    expect([host.classList.contains('hidden'), node(host).querySelector('.m-shell')!.classList.contains('hidden')]).toEqual([false, true]);
    shell.stack.close();
    await settle();
    expect(host.classList.contains('hidden')).toBe(true);
  });

  it('turns the pages, and says why one is not open yet', async () => {
    const { shell, onPage, host } = await up();
    shell.show();
    shell.setPages({ city: { locked: 'Commander level 3' }, units: { dot: 2 } });
    host.querySelector('[data-page="city"]')!.click();
    expect([shell.current, host.querySelector('.m-toast')?.textContent.includes('Commander level 3')]).toEqual(['battle', true]);
    host.querySelector('[data-page="units"]')!.click();
    expect([shell.current, onPage.mock.calls, host.querySelector('[data-page="units"]')!.getAttribute('aria-current')]).toEqual(['units', [['units']], 'page']);
    // a panel that is a page is turned to, not laid over the one that is up
    shell.openPanel('shop');
    expect([shell.current, shell.stack.depth]).toEqual(['shop', 0]);
  });

  it('turns to a page from a panel over another one too, and takes that panel away', async () => {
    const { shell, onPage } = await up({ tasks: () => ({ build: (ctx) => ctx.open('units') }) });
    shell.show();
    shell.openPanel('tasks');
    await settle();
    expect([shell.current, shell.stack.depth, onPage.mock.calls]).toEqual(['units', 0, [['units']]]);
  });

  it('answers the keys: arrows turn pages past the locked ones, the back key goes back, Enter takes the main button', async () => {
    const main = vi.fn();
    const { shell } = await up({
      arena: () => ({
        build: (ctx) => {
          const b = document.createElement('button');
          b.className = 'btn';
          b.addEventListener('click', main);
          ctx.foot.append(b);
        },
      }),
    });
    expect(page.key('ArrowLeft')).toEqual({ prevented: false, stopped: false }); // hidden: the game's own keys
    shell.show();
    shell.setPages({ units: { locked: 'x' } });
    expect(page.key('ArrowLeft')).toEqual({ prevented: true, stopped: true });
    expect(shell.current).toBe('shop');
    page.key('ArrowLeft');
    expect(shell.current).toBe('shop');
    page.key('Escape');
    expect(shell.current).toBe('battle');
    shell.openPanel('arena');
    page.key('ArrowRight');
    expect(shell.current).toBe('battle'); // the page under a panel stays
    page.key('Enter');
    page.key('Enter', { repeat: true });
    expect(main).toHaveBeenCalledTimes(1);
    page.key('Escape', { repeat: true });
    expect(shell.stack.depth).toBe(1);
    page.key('Escape');
    expect(shell.stack.depth).toBe(0);
    expect(page.key('KeyR', { ctrlKey: true })).toEqual({ prevented: false, stopped: false });
    shell.hide();
    expect(page.key('Escape')).toEqual({ prevented: false, stopped: false });
  });

  it('steps through a panel\'s tabs with the arrows and stops at their ends', async () => {
    const tapped = vi.fn();
    const { shell } = await up({
      tasks: () => ({
        build: (ctx) => {
          const row = document.createElement('div');
          row.className = 'm-tabs';
          for (const [i, on] of [false, true].entries()) {
            const b = document.createElement('button');
            b.className = `tab${on ? ' on' : ''}`;
            b.addEventListener('click', () => tapped(i));
            row.append(b);
          }
          ctx.body.append(row);
        },
      }),
    });
    shell.show();
    shell.openPanel('tasks');
    page.key('ArrowRight');
    page.key('ArrowLeft');
    expect(tapped.mock.calls).toEqual([[0]]);
  });

  it('is taken away for good without a listener left behind', async () => {
    const { shell, host } = await up();
    shell.show();
    shell.destroy();
    expect([host.children.length, page.key('Escape').stopped]).toEqual([0, false]);
  });
});

describe('the showcase\'s address', () => {
  it('is asked for by ?kit=1 on the developer\'s own machine and nowhere else', () => {
    const at = (hostname: string, search: string): boolean => wantsKit({ hostname, search });
    expect([at('localhost', '?kit=1'), at('127.0.0.1', '?a=2&kit=1'), at('[::1]', '?kit=1')]).toEqual([true, true, true]);
    expect([at('localhost', ''), at('localhost', '?kit=0'), at('192.168.0.4', '?kit=1'), at('hexfront.example', '?kit=1'), at('localhost.example', '?kit=1')])
      .toEqual([false, false, false, false, false]);
  });
});
