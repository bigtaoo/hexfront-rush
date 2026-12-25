// The home's pages in the real shell: where the player stands after every way back, the keys, the
// locks and what they say, the dots, the words changed in place, and the ways out of it.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GOAL_WIN, STAGES_PER_CHAPTER } from '../../campaign';
import { i18n, loadLang, setLang } from '../../../shared/i18n';
import { META_LEVEL } from '../core/metaGate';
import { EliteSystem } from '../elite/elite';
import { iconUrl } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import { ENTER_MS, EXIT_MS } from '../ui/PanelStack';
import { DAY, NOON, grownSave } from '../../../test/metaRig';
import { PANEL_IDS, type PanelId } from '../ui/panelList';
import { homeRig, played } from './test/homeRig';

vi.mock('../ui/MetaFit', () => ({ MetaFit: class { start = vi.fn(); stop = vi.fn(); } }));
beforeEach(() => void vi.useFakeTimers());
afterEach(async () => {
  setLang('en');
  await loadLang();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const SETTLE = ENTER_MS + EXIT_MS;

async function up(o: Parameters<typeof homeRig>[0] = {}) {
  const r = await homeRig(o);
  r.home.show();
  await r.wait(SETTLE);
  return r;
}

// a button may name any id there is: it must not lead to the sign for a missing panel (ui/ComingSoon.ts)
it('has a panel behind every id', async () => {
  const { book } = await up();
  expect(PANEL_IDS.filter((id) => !book.has(id))).toEqual([]);
});

describe('where the player stands', () => {
  it('opens on the battle page, with the board showing through it only', async () => {
    const r = await up();
    expect(r.shell.current).toBe('battle');
    expect(r.host.classList.contains('m-homeBoard')).toBe(true);
    r.press(r.tab('adventure'));
    await r.wait(SETTLE);
    expect(r.host.classList.contains('m-homeBoard')).toBe(false);
  });

  it('is on the page they left it from, after a match, a brief and the map', async () => {
    const r = await up();
    for (const page of ['adventure', 'units', 'shop', 'battle'] as const) {
      if (page !== r.shell.current) r.press(r.tab(page));
      for (const to of [null, 'brief', 'campaign', 'online', 'result'] as const) {
        r.home.hide(to);
        expect(r.shell.shown).toBe(false);
        r.home.show();
        await r.wait(SETTLE);
        expect([to, r.shell.current, r.shell.stack.depth]).toEqual([to, page, 0]);
      }
    }
  });

  it('is in the career panel again after what it opened, and only then', async () => {
    const r = await up();
    for (const [to, back] of [['settings', 1], ['codex', 1], ['ach', 1], ['board', 1], ['howto', 1], [null, 0]] as const) {
      if (!r.shell.stack.depth) r.shell.stack.open('home.career');
      await r.wait(SETTLE);
      r.home.hide(to);
      await r.wait(SETTLE);
      r.home.show();
      await r.wait(SETTLE);
      expect([to, r.shell.stack.depth]).toEqual([to, back]);
    }
    // once: the next visit is a plain one
    r.home.hide('settings');
    r.home.show();
    expect(r.shell.stack.depth).toBe(0);
  });
});

describe('the keys', () => {
  it('the back key closes the panel, then goes to the battle page, and does nothing there', async () => {
    const r = await up();
    r.save.meta.seen['home.units'] = 1;
    r.press(r.tab('adventure'));
    r.shell.stack.open('home.career');
    await r.wait(SETTLE);
    expect(r.key('Escape')).toEqual({ prevented: true, stopped: true });
    await r.wait(SETTLE);
    expect([r.shell.stack.depth, r.shell.current]).toEqual([0, 'adventure']);
    r.key('Escape');
    await r.wait(SETTLE);
    expect(r.shell.current).toBe('battle');
    r.key('Escape');
    await r.wait(SETTLE);
    expect([r.shell.current, r.shell.shown]).toEqual(['battle', true]);
  });

  it('Enter takes the main button, the arrows pass the locked page', async () => {
    const r = await up();
    r.key('Enter');
    expect(r.game.screens.brief).toHaveBeenCalledWith({ kind: 'stage', id: 1 });
    r.key('ArrowRight');
    expect(r.shell.current).toBe('adventure');
    r.key('ArrowLeft');
    r.key('ArrowLeft');
    expect(r.shell.current).toBe('units');
  });

  it('are the game\'s again when the home is away', async () => {
    const r = await up();
    r.home.hide(null);
    await r.wait(SETTLE);
    expect(r.key('Escape')).toEqual({ prevented: false, stopped: false });
  });
});

describe('what is open', () => {
  it('a first visitor: every page but the battle says it waits for the tutorial', async () => {
    const save = played(0);
    save.tutorialDone = false;
    const r = await up({ save });
    for (const id of ['shop', 'units', 'adventure']) {
      r.press(r.tab(id));
      expect([id, r.shell.current, r.toasts().at(-1)]).toEqual([id, 'battle', M('home.lockTutorial')]);
      await r.wait(5000);
    }
    r.key('Enter');
    expect(r.game.startMatch).toHaveBeenCalled();
  });

  it('the city says which stage opens it, and opens with it', async () => {
    const r = await up();
    r.press(r.tab('city'));
    expect(r.toasts()).toEqual([M('home.lockStage', { s: '1-3' })]);
    expect(r.all('.m-entry').map((e) => e.dataset.entry)).toEqual(['recruit']);
    r.home.hide(null);
    r.save.stages[1] = r.save.stages[2] = 1;
    r.home.show();
    await r.wait(SETTLE);
    expect(r.all('.m-entry').map((e) => e.dataset.entry)).toEqual(['idle', 'recruit']);
    r.press(r.tab('city'));
    await r.wait(SETTLE);
    expect(r.shell.current).toBe('city');
  });

  it('phase 1 shows nothing of the later phases, however far the player is', async () => {
    const save = played(4 * STAGES_PER_CHAPTER);
    save.meta.xp = 1e9;
    const r = await up({ save });
    expect(r.all('.m-entry').map((e) => e.dataset.entry)).toEqual(['idle', 'recruit']);
    expect(r.all('.m-home-tier')).toEqual([]);
    expect(r.all('.m-home-chapter')).toHaveLength(1);
  });

  it('phase 2: the arena is the middle from the day it opens, the campaign beside it', async () => {
    const r = await up({ level: 2, save: played(STAGES_PER_CHAPTER - 1) });
    expect(r.all('.m-home-tier')).toHaveLength(0);
    r.save.stages[STAGES_PER_CHAPTER - 1] = 1;
    await r.wait(5000);
    expect(r.all('.m-home-tier')).toHaveLength(1);
    expect(r.all('.m-foot .btn')).toHaveLength(2);
  });

  it('an entry opens the panel of its system', async () => {
    const r = await up();
    r.press(r.q('.m-entry[data-entry="recruit"]'));
    await r.wait(SETTLE);
    expect(r.shell.stack.top?.id).toBe('recruit');
    r.key('Escape');
    await r.wait(SETTLE);
    expect(r.shell.stack.depth).toBe(0);
  });
});

describe('the dots', () => {
  it('are the systems\' own, on the page that leads to them', async () => {
    const save = played();
    save.meta.pull.freeDay = Math.floor(NOON / DAY);
    const r = await up({ save });
    const dotted = () => r.all('.m-page').filter((b) => b.querySelector('.m-dot')?.classList.contains('off') === false).map((b) => b.dataset.page);
    expect(dotted()).toEqual([]);
    r.feed();
    expect(r.hub.dots('units')).toBeGreaterThan(0);
    await Promise.resolve(); // drawn once what happens at one go is over
    expect(dotted()).toEqual(['units']);
  });
});

describe('a page\'s dot', () => {
  it('counts the systems with something to do, not what there is to take in them', async () => {
    const of = { tasks: 7, pass: 5 };
    const makers = Object.fromEntries((['tasks', 'pass'] as const).map((id) => [id, () => ({ id, dots: () => of[id] })]));
    const r = await up({ level: 3, save: grownSave(), makers });
    const other = r.hub.dots('idle') > 0 ? 1 : 0;
    const said = () => r.tab('battle').querySelector('.m-dot')!.textContent;
    expect(said()).toBe(String(2 + other));
    of.pass = 0;
    r.shell.refresh();
    await r.wait(5000);
    expect(said()).toBe(String(1 + (r.hub.dots('idle') > 0 ? 1 : 0)));
  });
});

describe('what the systems have to say on the pages', () => {
  it('the cart is drawn by its load, and looked at again while the page is up', async () => {
    const r = await up({ save: played(3) });
    const cart = () => r.q('.m-entry[data-entry="idle"]').querySelector('img')!.src;
    expect(cart()).toBe(iconUrl('cart_empty'));
    const { cap } = r.hub.registry.get('idle').load();
    r.at += cap / 2;
    await r.wait(5000);
    expect(cart()).toBe(iconUrl('cart_half'));
    r.at += cap;
    await r.wait(5000);
    expect([cart(), r.hub.dots('idle')]).toEqual([iconUrl('cart_full'), 1]);
  });

  it('page and bars go by one timer, a panel over them or not, and it ends with the home', async () => {
    const made = vi.spyOn(globalThis, 'setInterval');
    const r = await up(), page = vi.spyOn(r.shell, 'tick');
    expect(made.mock.calls.filter(([, ms]) => ms === 5000)).toHaveLength(1);
    r.shell.stack.open('home.career');
    await r.wait(5000);
    expect(page).toHaveBeenCalledTimes(1);
    r.home.hide(null);
    await r.wait(10_000);
    expect(page).toHaveBeenCalledTimes(1);
    made.mockRestore();
  });

  it('the shop tells the free pull, the tickets and the sure legendary as recruiting does', async () => {
    const r = await up();
    r.press(r.tab('shop'));
    await r.wait(SETTLE);
    const { pull } = r.save.meta, recruit = r.hub.registry.get('recruit'), pool = recruit.pools()[0]!;
    const words = () => r.host.textContent;
    expect(words()).toContain(M('home.freePull'));
    expect(words()).toContain(M('recruit.sure', { n: recruit.left(pool) }));
    pull.freeDay = r.hub.clock.dayKey;
    pull.pity += recruit.left(pool) - 1;
    r.hub.wallet.grant([{ k: 'ticket', n: 3 }], 'test');
    expect(words()).toContain(M('home.noFree'));
    expect(words()).toContain(M('home.tickets', { n: 3 }));
    expect(words()).toContain(M('recruit.sureNext'));
  });
});

describe('a player from before the meta game', () => {
  const old = () => {
    const save = played(3);
    save.meta.welcomed = false;
    save.meta.paid.normal = [];
    return save;
  };

  it('is told once what their stars brought, and shown round after that', async () => {
    const r = await homeRig({ save: old() });
    r.home.show();
    await r.wait(SETTLE + 2000);
    expect([r.shell.stack.top?.id, r.guide()]).toEqual(['commander.welcome', '']);
    r.key('Escape');
    await r.wait(SETTLE + 2000);
    expect([r.shell.stack.depth, r.guide()]).toEqual([0, M('home.guideUnits')]);
    r.home.hide(null);
    r.home.show();
    await r.wait(SETTLE);
    expect(r.shell.stack.depth).toBe(0);
  });

  it('also when the host brings their save with the home up already', async () => {
    const r = await up();
    expect(r.shell.stack.depth).toBe(0);
    r.save = old();
    r.hub.reopen();
    await r.wait(SETTLE);
    expect(r.shell.stack.top?.id).toBe('commander.welcome');
  });
});

describe('a panel that comes up by itself', () => {
  const greeting = (panel: PanelId) => {
    const save = grownSave();
    save.meta.welcomed = true;
    return { level: 2, save, makers: { tasks: () => ({ id: 'tasks' as const, greets: () => panel }) } };
  };

  it('is one each time the home comes up, whatever else is waiting', async () => {
    const r = await homeRig(greeting('home.career'));
    r.home.show();
    await r.wait(SETTLE);
    expect(r.shell.stack.top?.id).toBe('home.career');
    r.key('Escape');
    r.hub.reopen();
    await r.wait(SETTLE);
    expect(r.shell.stack.depth).toBe(0);
    r.home.hide(null);
    r.home.show();
    await r.wait(SETTLE);
    expect(r.shell.stack.top?.id).toBe('home.career');
  });

  it('is left out while there is no such panel yet', async () => {
    const r = await homeRig(greeting('no.such' as PanelId));
    r.home.show();
    await r.wait(SETTLE);
    expect(r.shell.stack.depth).toBe(0);
  });
});

describe('the ways out', () => {
  it('each card of the adventure page starts its own', async () => {
    const r = await up();
    r.press(r.tab('adventure'));
    await r.wait(SETTLE);
    const cards = r.all('.m-home-card').map((c) => c.firstElementChild!);
    expect(cards).toHaveLength(4);
    cards[0]!.click();
    expect(r.game.screens.campaign).toHaveBeenCalledWith(0);
    cards[1]!.click();
    expect(r.game.screens.brief).toHaveBeenCalledWith(expect.objectContaining({ kind: 'daily' }));
    cards[2]!.click();
    expect(r.game.launch.start).not.toHaveBeenCalled();
    r.all('.m-home-level')[2]!.click();
    expect(r.save.skirmish).toBe(2);
    expect(r.game.launch.start).toHaveBeenCalledWith({ kind: 'quick' });
    const online = vi.fn();
    r.old.onlineBtn!.addEventListener('click', online);
    cards[3]!.click();
    expect(online).toHaveBeenCalledTimes(1);
    // under the names the old menu counts them by
    expect(r.game.tele.menu.mock.calls.map((c) => c[0])).toEqual(['campaign', 'daily', 'quick']);
  });

  it('no relay, no card for a match against a friend', async () => {
    const r = await homeRig();
    r.old.onlineBtn!.classList.add('hidden');
    r.home.show();
    r.press(r.tab('adventure'));
    await r.wait(SETTLE);
    expect(r.all('.m-home-card')).toHaveLength(3);
  });

  it('the elite card is locked and says what opens it until a stage is won on Hard (D713)', async () => {
    const r = await homeRig({ level: META_LEVEL, save: played(2 * STAGES_PER_CHAPTER), makers: { elite: (h) => new EliteSystem(h) } });
    r.home.show();
    r.press(r.tab('adventure'));
    await r.wait(SETTLE);
    const card = () => r.all('.m-banner').find((c) => c.textContent.includes(M('ui.sys.elite')))!;
    expect([card().classList.contains('locked'), card().textContent.includes(M('elite.locked'))]).toEqual([true, true]);
    r.save.hard[0] = GOAL_WIN;
    r.shell.refresh();
    await r.wait(SETTLE);
    expect([card().classList.contains('locked'), card().textContent.includes(M('elite.locked'))]).toEqual([false, false]);
  });

  it('a first win of the day shows what it pays until it is paid', async () => {
    const r = await up();
    r.press(r.tab('adventure'));
    await r.wait(SETTLE);
    // none on the match against somebody: it pays no first win
    expect(r.all('.m-home-first')).toHaveLength(3);
    r.save.meta.firstWin = { day: r.hub.clock.dayKey, modes: { ...r.save.meta.firstWin.modes, daily: true } };
    r.shell.refresh();
    await r.wait(SETTLE);
    expect(r.all('.m-home-first')).toHaveLength(2);
  });

  it('the career panel presses the old buttons that are there', async () => {
    const r = await homeRig();
    r.old.menuBoardBtn!.classList.add('hidden');
    r.home.show();
    r.shell.stack.open('home.career');
    await r.wait(SETTLE);
    const doors = r.all('.m-home-door');
    expect(doors).toHaveLength(4);
    const pressed: string[] = [];
    for (const [id, b] of Object.entries(r.old)) b.addEventListener('click', () => void pressed.push(id));
    doors.forEach((d) => d.click());
    expect(pressed).toEqual(['codexBtn', 'achBtn', 'setBtn', 'howBtn']);
  });
});

describe('another language', () => {
  it('changes the bars, the page and the panel over it where they are', async () => {
    const r = await up();
    r.press(r.tab('adventure'));
    r.shell.stack.open('home.career');
    await r.wait(SETTLE);
    const words = () => ['.m-bar', '.m-home-ways', '.m-home-doors'].map((s) => r.q(s).textContent);
    const en = words();
    setLang('de');
    await loadLang();
    await r.wait(SETTLE);
    expect(i18n.lang).toBe('de');
    words().forEach((w, i) => expect(w).not.toBe(en[i]));
    expect([r.shell.current, r.shell.stack.top?.id]).toEqual(['adventure', 'home.career']);
    r.key('Escape');
    await r.wait(SETTLE);
    r.press(r.tab('battle'));
    await r.wait(SETTLE);
    expect(r.q('.m-home-play').textContent).toBe(M('home.continue', { s: '1-2' }));
  });
});
