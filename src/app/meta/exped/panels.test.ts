// The expedition's three panels, on a small DOM (ui/test/fakeDom.ts) over a real hub.

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DAY, grownSave, metaRig, type RigOptions } from '../../../test/metaRig';
import type { MatchKind } from '../../campaignUi';
import { LANGS } from '../../../shared/i18n';
import { loadSave, SAVE_KEY } from '../../save';
import { EXPED_ECONOMY as E } from '../core/economy/exped';
import type { MatchDone } from '../core/metaBus';
import type { MetaDeps } from '../core/metaDeps';
import { metaLang } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { PanelBook } from '../ui/PanelBook';
import type { PanelId } from '../ui/panelList';
import { fakeDom, node } from '../ui/test/fakeDom';
import { FakeNode } from '../ui/test/fakeNode';
import { BUFFS } from './buffs';
import { ExpedSystem, IN_FIGHT, STEPS } from './exped';
import { buffIcon, buffName, buffWhat, foeIcon, foeName } from './expedText';
import { SHOP_ROWS } from './ExpedShop';
import panels from './panels';

const LANG = import.meta.glob<{ default: Record<string, string> }>('./lang/*.ts', { eager: true });

beforeAll(() => metaLang.load());
beforeEach(() => {
  vi.useFakeTimers();
  fakeDom();
  Object.assign(FakeNode.prototype, { scrollIntoView: () => undefined });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function rig(o: RigOptions = {}) {
  const r = metaRig({ level: 2, save: grownSave(), ...o, makers: { rewards: (() => ({ id: 'rewards' })) as never, exped: (h) => new ExpedSystem(h) } });
  r.hub.start();
  const played: MatchKind[] = [];
  const deps = { hub: r.hub, launch: { meta: (m: MatchKind) => void played.push(m) } } as unknown as MetaDeps;
  const end = (won: boolean, castle = 100): void => {
    const e: MatchDone & { castle: number } = { kind: played[played.length - 1]!, mode: 'exped', won, secs: 9, goals: 0, flips: 0, units: {}, builds: {}, events: {}, castle };
    r.hub.bus.emit('match', e);
  };
  const open = (id: PanelId, arg?: unknown) => {
    const body = node(document.createElement('div')), foot = node(document.createElement('div')), head = node(document.createElement('div'));
    const ctx = { id, body, foot, head, alive: true, close: vi.fn(), open: vi.fn(), toast: vi.fn(), sound: vi.fn() };
    const panel = panels(deps)[id]!() as MetaPanel;
    const build = (): void => panel.build(ctx as unknown as PanelCtx, arg);
    build();
    const buttons = foot.querySelectorAll('button');
    return { body, foot, head, ctx, panel, build, main: buttons[buttons.length - 1]!, buttons };
  };
  return Object.assign(r, { exped: r.hub.registry.get('exped'), deps, played, end, open });
}
const off = (n: FakeNode): boolean => (n as unknown as HTMLButtonElement).disabled || n.classList.contains('off');
const rows = (n: FakeNode): FakeNode[] => n.querySelectorAll('.m-row');
const stateOf = (n: FakeNode): string => ['taken', 'me', 'plain'].find((c) => n.classList.contains(c))!;

describe('the words', () => {
  it('has every name put together from a buff in all the languages', () => {
    const keys = BUFFS.flatMap((b) => [`exped.buff.${b}`, `exped.what.${b}`]);
    expect(Object.keys(LANG)).toHaveLength(LANGS.length);
    for (const [path, m] of Object.entries(LANG)) expect([path, keys.filter((k) => !m.default[k])]).toEqual([path, []]);
    for (let s = 0; s < 5; s++) expect([foeName(s), new Set([0, 1, 2, 3, 4].map(foeIcon)).size]).not.toContain('');
  });
});

describe('the expedition\'s panel', () => {
  it('all three are found by the shell', () => {
    const book = PanelBook.found(rig().deps);
    expect((['exped', 'exped.buffs', 'exped.shop'] as const).map((id) => book.has(id))).toEqual([true, true, true]);
  });

  it('a new day: five rivals, the first next, and the button goes into the fight', () => {
    const r = rig(), p = r.open('exped');
    expect(rows(p.body).map(stateOf)).toEqual(['me', 'plain', 'plain', 'plain', 'plain']);
    expect(p.body.textContent).toContain('Fights won: 0 of 5');
    expect([p.main.textContent, off(p.main)]).toEqual(['Fight 1', false]);
    p.panel.shown?.();
    expect(p.ctx.open).not.toHaveBeenCalled();
    p.main.click();
    expect(r.played).toEqual([{ kind: 'exped', step: 0 }]);
    // built again for another language while the board is coming up: the fight is not given up
    p.build();
    expect(r.hub.save.meta.seen[IN_FIGHT]).toBe(1);
  });

  it('after a win: the castle as it was left, and the cards before the next fight', () => {
    const r = rig();
    r.open('exped').main.click();
    r.end(true, 63);
    const p = r.open('exped');
    expect(p.body.textContent).toContain('63%');
    expect(rows(p.body).map(stateOf)).toEqual(['taken', 'me', 'plain', 'plain', 'plain']);
    expect(p.main.textContent).toBe('Draw a buff');
    p.panel.shown?.();
    p.panel.shown?.();
    expect(p.ctx.open.mock.calls).toEqual([['exped.buffs', expect.any(Function)]]);
    // the card turned over there is seen here
    r.exped.pick(0);
    (p.ctx.open.mock.calls[0]![1] as () => void)();
    expect(p.main.textContent).toBe('Fight 2');
    const got = BUFFS[r.hub.save.meta.exped.buffs[0]!]!;
    if (got !== 'heal') expect(p.body.querySelector('.m-cmp')!.textContent).toContain(buffName(got));
  });

  it('a fight that was left is a lost one: over for today, and tomorrow anew', () => {
    const r = rig();
    r.open('exped').main.click();
    const p = r.open('exped');
    expect(p.body.textContent).toContain('Expedition over. Fights won: 0 of 5');
    expect(off(p.main)).toBe(true);
    expect(rows(p.body).map(stateOf)).not.toContain('me');
    r.at += DAY;
    vi.advanceTimersByTime(1000); // the panel's own second finds the day over
    expect([p.main.textContent, off(p.main)]).toEqual(['Fight 1', false]);
  });

  it('all five won', () => {
    const r = rig();
    for (let i = 0; i < STEPS; i++) {
      r.open('exped').main.click();
      r.end(true);
      if (r.exped.hand()) r.exped.pick(0);
    }
    const p = r.open('exped');
    expect(p.body.textContent).toContain('All five rivals beaten!');
    expect([off(p.main), rows(p.body).map(stateOf)]).toEqual([true, Array(STEPS).fill('taken')]);
  });

  it('comes up with the next rival in sight, however far down it is (D557)', () => {
    const seen: string[] = [];
    Object.assign(FakeNode.prototype, { scrollIntoView(this: FakeNode) { seen.push(this.textContent); } });
    const r = rig(), at = (n: number): string => `${n}. ${foeName(r.exped.style(n - 1))}`;
    for (let won = 0; won < STEPS; won++) {
      const p = r.open('exped');
      seen.length = 0;
      p.panel.shown?.();
      expect(seen).toHaveLength(1);
      expect(seen[0]).toContain(at(won + 1));
      p.main.click();
      r.end(true);
      // with a card owed too: it is what lies under the cards when they are gone
      seen.length = 0;
      r.open('exped').panel.shown?.();
      if (won + 1 < STEPS) expect(seen[0]).toContain(at(won + 2));
      if (r.exped.hand()) r.exped.pick(0);
    }
    seen.length = 0;
    r.open('exped').panel.shown?.();
    expect(seen).toEqual([]); // nobody left: it opens at the top
  });

  it('brings the next rival back in sight once a card is taken: that is a line more above it', () => {
    let seen = 0;
    Object.assign(FakeNode.prototype, { scrollIntoView: () => void seen++ });
    const r = rig();
    r.open('exped').main.click();
    r.end(true);
    const p = r.open('exped');
    p.panel.shown?.();
    const [id, taken] = p.ctx.open.mock.calls[0]! as unknown as [PanelId, () => void];
    expect([id, seen]).toEqual(['exped.buffs', 1]);
    r.exped.pick(0);
    taken();
    expect(seen).toBe(2);
  });

  it('lets go of everything when it closes', () => {
    const r = rig(), p = r.open('exped');
    p.panel.drop!();
    const before = p.head.textContent;
    r.hub.wallet.grant([{ k: 'medal', n: 5 }], 'debug');
    expect([p.head.textContent, vi.getTimerCount()]).toEqual([before, 0]);
  });

  it('says nothing broken over a broken save', () => {
    const broken = loadSave({ getItem: (k) => (k === SAVE_KEY ? JSON.stringify({ meta: { exped: { day: 'x', step: 99, castle: null, buffs: [9, 'a'], bought: 4 } } }) : null), setItem: () => undefined });
    const r = rig({ save: broken });
    for (const id of ['exped', 'exped.buffs', 'exped.shop'] as const) expect(r.open(id).body.textContent).not.toMatch(/NaN|undefined|null/);
  });
});

describe('the three cards', () => {
  const won = () => {
    const r = rig();
    r.open('exped').main.click();
    r.end(true, 50);
    return r;
  };

  it('one is turned, it is in the save at once, and the others are shown', async () => {
    const r = won(), told = vi.fn(), hand = r.exped.hand()!, p = r.open('exped.buffs', told);
    expect(off(p.main)).toBe(true);
    const cards = p.body.querySelectorAll('.m-flip');
    expect(cards).toHaveLength(3);
    cards[1]!.click();
    expect(r.hub.save.meta.exped.buffs).toEqual([hand[1]]);
    await vi.advanceTimersByTimeAsync(5000);
    expect([told.mock.calls.length, off(p.main)]).toEqual([1, false]);
    for (const i of hand) expect(p.body.textContent).toContain(buffWhat(BUFFS[i]!));
    cards[0]!.click();
    expect(r.hub.save.meta.exped.buffs).toHaveLength(1);
    expect(buffIcon('gold')).toBe('buff_gold');
  });

  it('closed without a pick, the same three lie there the next time', () => {
    const r = won(), hand = r.exped.hand();
    r.open('exped.buffs').panel.drop?.();
    expect(r.exped.hand()).toEqual(hand);
  });

  it('nothing to turn: it says so', () => {
    expect(rig().open('exped.buffs').body.querySelectorAll('.m-flip')).toHaveLength(0);
  });
});

describe('the shop', () => {
  const buy = (p: { body: FakeNode }, i: number): FakeNode => rows(p.body)[i]!.querySelector('.mbtn')!;

  it('sells each row so many times, and says when it is sold out', () => {
    const r = rig();
    r.hub.save.meta.medals = 1000;
    const p = r.open('exped.shop'), was = r.hub.save.meta.plans;
    expect(rows(p.body)).toHaveLength(SHOP_ROWS.length - 1); // no relics yet, so no shards
    const i = SHOP_ROWS.indexOf('plans');
    for (let k = 0; k <= E.shop.plans.daily; k++) buy(p, i).click();
    expect(r.hub.save.meta.plans - was).toBe(E.shop.plans.daily * E.shop.plans.n);
    expect([off(buy(p, i)), buy(p, i).textContent]).toEqual([true, 'Sold out']);
    r.at += DAY;
    vi.advanceTimersByTime(1000);
    expect(off(buy(p, i))).toBe(false);
  });

  it('the cards are of the troop that was chosen', () => {
    const r = rig();
    r.hub.save.meta.medals = 1000;
    r.hub.save.meta.unitLv.fill(1);
    const p = r.open('exped.shop'), i = SHOP_ROWS.indexOf('epic'), cells = () => rows(p.body)[i]!.querySelectorAll('.m-cell');
    cells()[2]!.click();
    expect(cells().map((c) => c.classList.contains('on'))).toEqual([false, false, true]);
    const u = r.exped.shop.troops('epic')[2]!, had = r.hub.wallet.count('card', u);
    buy(p, i).click();
    expect(r.hub.wallet.count('card', u) - had).toBe(E.shop.epic.n);
  });

  it('too few medals: nothing is sold, and it says what is missing', () => {
    const r = rig();
    r.hub.save.meta.medals = 0;
    const p = r.open('exped.shop'), was = r.hub.save.meta.plans;
    buy(p, SHOP_ROWS.indexOf('plans')).click();
    expect(r.hub.save.meta.plans).toBe(was);
    expect(p.ctx.toast).toHaveBeenCalledTimes(1);
  });
});
