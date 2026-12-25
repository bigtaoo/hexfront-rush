// The new home over a real hub, on the kit's small DOM (ui/test/fakeDom.ts), with as much of a game as
// the home asks for. The window is a real EventTarget: who gets a key first, and who no more, is part
// of what is tested.

import { vi } from 'vitest';
import { metaRig, type RigOptions } from '../../../../test/metaRig';
import { freshSave, type Save } from '../../../save';
import type { Game } from '../../../game';
import { fakeDom, node } from '../../ui/test/fakeDom';
import { FakeNode } from '../../ui/test/fakeNode';
import type { PanelMaker } from '../../ui/panel';
import { PanelBook } from '../../ui/PanelBook';
import { PANEL_IDS, type PanelId } from '../../ui/panelList';
import { UnitsSystem } from '../../units/units';
import { HomeScreen } from '../HomeScreen';

/** The old lobby's buttons the home presses (HomeDoor.ts). */
const OLD = ['codexBtn', 'achBtn', 'menuBoardBtn', 'setBtn', 'howBtn', 'onlineBtn'];

/** A save with the tutorial played and the first `won` stages won; what those pay once has been paid. */
export function played(won = 1): Save {
  const s = freshSave();
  s.tutorialDone = true;
  for (let i = 0; i < won; i++) s.stages[i] = 1;
  s.meta.salt = 7;
  s.meta.welcomed = true;
  s.meta.paid.normal = [...s.stages];
  return s;
}

/** The page the home stands on: `#meta`, the old buttons, and a window that sends events as a browser does. */
export function homePage() {
  const { body } = fakeDom();
  const win = new EventTarget();
  vi.stubGlobal('window', win);
  const add = (id: string): FakeNode => {
    const e = new FakeNode('div');
    e.id = id;
    body.append(e);
    return e;
  };
  // the small DOM does not measure: everything is a thumb's width in the middle
  Object.assign(FakeNode.prototype, { getBoundingClientRect: () => ({ left: 100, top: 300, right: 150, bottom: 340, width: 50, height: 40 }) });
  const host = add('meta'), old = Object.fromEntries(OLD.map((id) => [id, add(id)]));
  const send = (type: string, at: unknown, more: object): { prevented: boolean; stopped: boolean } => {
    const e = new Event(type, { cancelable: true });
    let stopped = false;
    const stop = (): void => void (stopped = true);
    Object.defineProperty(e, 'target', { value: at });
    Object.assign(e, { stopPropagation: stop, repeat: false, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false }, more);
    win.dispatchEvent(e);
    return { prevented: e.defaultPrevented, stopped };
  };
  return {
    body, host, old, win,
    key: (code: string) => send('keydown', body.focused ?? body, { code, key: code }),
    /** A finger on `at`: down, and the click unless what it went down on is gone by then. */
    press(at: FakeNode) {
      send('pointerdown', at, {});
      if (at.isConnected) at.click();
    },
  };
}

export type HomeRig = Awaited<ReturnType<typeof homeRig>>;

/** The panels of the later phases that the home has a place for. */
const LATER: readonly PanelId[] = ['shop', 'shop.first', 'shop.offer', 'pass', 'tasks', 'tasks.checkin', 'arena', 'exped'];

/** In place of one of them: it says its id. */
const stand = (id: PanelId): PanelMaker => () => ({ title: () => id, build: (ctx) => ctx.body.append(id) });

/** The home, made and not shown yet. `panels`: which of LATER are in the book, each a stand-in;
 *  whether their systems are in the game yet makes no difference then. Left out: the game's own book. */
export async function homeRig({ panels, ...o }: RigOptions & { panels?: readonly PanelId[] } = {}) {
  const r = metaRig({ level: 1, save: played(), ...o, makers: { units: (h) => new UnitsSystem(h), ...o.makers } });
  // as in the game: the systems hear of everything before the home does
  r.hub.start();
  const page = homePage();
  const touch = vi.fn();
  const game = {
    hub: r.hub, save: r.save, chapter: 0, hardMode: false,
    sound: { play: vi.fn(), unlock: vi.fn() },
    tele: { menu: vi.fn() },
    screens: { brief: vi.fn(), campaign: vi.fn() },
    launch: { start: vi.fn() },
    ads: { offer: vi.fn(() => null), watch: vi.fn() },
    startMatch: vi.fn(), persist: vi.fn(),
    renderer: { cam: { demoHold: null } },
    meta: { home: { board: { touch } } },
  };
  const found = PanelBook.found.bind(PanelBook);
  let made!: PanelBook;
  const spy = vi.spyOn(PanelBook, 'found').mockImplementation((deps, sets) => {
    const all = found(deps, sets);
    if (!panels) return (made = all);
    const book = (made = new PanelBook());
    for (const id of panels) book.add({ [id]: stand(id) });
    for (const id of PANEL_IDS) if (!LATER.includes(id) && all.has(id)) book.add({ [id]: all.maker(id) });
    return book;
  });
  const home = await HomeScreen.make(game as unknown as Game, touch, page.host as unknown as HTMLElement);
  spy.mockRestore();
  // the chunks take real time to come, and the tests' clock is their own
  await Promise.all(made.parts.map((p) => p.warm()));
  const q = (sel: string): FakeNode => {
    const e = page.host.querySelector(sel);
    if (!e) throw new Error(`nothing there: ${sel}`);
    return e;
  };
  return Object.assign(r, page, {
    home, game, touch, q,
    shell: home.shell,
    /** The panels the home was given, its own pages among them. */
    book: made,
    all: (sel: string) => page.host.querySelectorAll(sel),
    /** The page bar's button. */
    tab: (id: string) => q(`.m-page[data-page="${id}"]`),
    /** The guide's words; empty when none is up. */
    guide: () => page.host.querySelector('.m-home-say')?.textContent ?? '',
    /** What the toasts say, without their icons. */
    toasts: () => page.host.querySelectorAll('.m-toast').map((t) => t.children.at(-1)!.textContent),
    /** Exactly what the first troop's next level costs. */
    feed(u = 0) {
      const step = r.hub.registry.get('units').next(u)!;
      r.hub.wallet.grant([{ k: 'card', id: u, n: step.cards }, { k: 'crowns', n: step.crowns }], 'test');
    },
    wait: (ms: number) => vi.advanceTimersByTimeAsync(ms),
    node,
  });
}
