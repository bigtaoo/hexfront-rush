// The wardrobe, one skin's panel and the cabinet, on a small DOM (ui/test/fakeDom.ts) over a real hub.

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeDom, node } from '../ui/test/fakeDom';
import type { FakeNode } from '../ui/test/fakeNode';
import { metaRig } from '../../../test/metaRig';
import { SKINS_ECONOMY as E } from '../core/economy/skins';
import type { MetaDeps } from '../core/metaDeps';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { M, metaLang } from '../ui/MetaLang';
import { PanelBook } from '../ui/PanelBook';
import panels, { parts } from './panels';
import { CASTLES, FLAGS, passSkin, PIECE_IDS, SKIN_IDS } from './skinBook';
import { SkinsEntry } from './SkinsEntry';
import { SkinsSystem } from './skins';
import { pieceName, plainName, skinName, whence } from './skinText';

// the panels' chunk is here, as it is a moment after the home is up
beforeAll(() => Promise.all([metaLang.load(), ...parts.map((p) => p.warm())]));
beforeEach(() => void fakeDom());
afterEach(() => vi.unstubAllGlobals());

const AUTUMN = 0, HARVEST = 2, DRAGON = 3, OAK = 6;

function rig(stars: Record<number, number> = {}, pieces: Record<number, number> = {}) {
  const r = metaRig({ makers: { skins: (h) => new SkinsSystem(h) } });
  r.save.meta.skins = { stars, spare: {}, castle: 0, flag: 0 };
  r.save.meta.pieces = pieces;
  const deps = { hub: r.hub } as unknown as MetaDeps;
  const open = (id: 'skins' | 'skins.page' | 'skins.sets', arg?: unknown) => {
    const body = node(document.createElement('div')), foot = node(document.createElement('div')), head = node(document.createElement('div'));
    const said = { open: vi.fn(), toast: vi.fn(), info: vi.fn(), sound: vi.fn(), gain: vi.fn(), confirm: vi.fn(() => Promise.resolve(true)) };
    const panel = panels(deps)[id]!() as MetaPanel;
    panel.build({ id, body, foot, head, alive: true, close: vi.fn(), ...said } as unknown as PanelCtx, arg);
    return { body, foot, head, panel, buttons: foot.querySelectorAll('.mbtn'), ...said };
  };
  return Object.assign(r, { deps, open, skins: r.hub.registry.get('skins') });
}
const cells = (body: FakeNode): FakeNode[] => body.querySelectorAll('.m-cell');
const dotted = (body: FakeNode): number[] => cells(body).flatMap((c, i) => (c.querySelector('.m-dot') ? [i] : []));
const heading = (body: FakeNode): string => body.querySelector('.m-heroName')!.textContent;
const seen = (n: FakeNode): boolean => !n.classList.contains('hidden');
const gems = (r: ReturnType<typeof rig>, n: number): void => void r.hub.wallet.grant([{ k: 'gems', n }], 'test');

describe('the wardrobe', () => {
  it('is found by the shell, with a skin\'s own panel and the cabinet', () => {
    const book = PanelBook.found(rig().deps);
    expect((['skins', 'skins.page', 'skins.sets'] as const).map((id) => book.has(id))).toEqual([true, true, true]);
  });

  it('shows the plain castle and every skin, those not owned under a lock with where they come from', () => {
    const p = rig({ [AUTUMN]: 1 }).open('skins');
    expect(cells(p.body)).toHaveLength(1 + CASTLES.length);
    expect(cells(p.body).map((c) => c.classList.contains('locked'))).toEqual([false, false, ...CASTLES.slice(1).map(() => true)]);
    expect(heading(p.body)).toBe(plainName('castle'));
    expect(p.open).not.toHaveBeenCalled();
  });

  it('tries one on in the large picture, and puts it on by the button alone', () => {
    const r = rig({ [AUTUMN]: 1 }), p = r.open('skins'), [wear, more] = p.buttons as [FakeNode, FakeNode];
    expect([seen(wear), seen(more)]).toEqual([true, false]);
    cells(p.body)[AUTUMN + 1]!.click();
    expect([heading(p.body), r.skins.worn('castle'), seen(more)]).toEqual([skinName(AUTUMN), -1, true]);
    wear.click();
    expect(r.skins.worn('castle')).toBe(AUTUMN);
    expect(cells(p.body)[AUTUMN + 1]!.textContent).toContain(M('skins.worn'));
    cells(p.body)[0]!.click();
    wear.click();
    expect(r.skins.worn('castle')).toBe(-1);
  });

  it('leads from a skin not owned to its panel, and offers no wearing', () => {
    const p = rig().open('skins'), [wear, more] = p.buttons as [FakeNode, FakeNode];
    cells(p.body)[DRAGON + 1]!.click();
    expect(seen(wear)).toBe(false);
    more.click();
    expect(p.open).toHaveBeenCalledWith('skins.page', DRAGON);
  });

  it('has the flags on a tab of their own, and says they are not the record\'s', () => {
    const p = rig().open('skins', 'flag');
    expect(cells(p.body)).toHaveLength(1 + FLAGS.length);
    expect(p.body.textContent).toContain(M('skins.flagNote'));
  });

  it('follows what happens on top of it, and lets go when closed', () => {
    const r = rig({ [AUTUMN]: 1 }), p = r.open('skins');
    r.save.meta.skins.spare[AUTUMN] = 1;
    r.skins.wear(AUTUMN);
    expect(dotted(p.body)).toEqual([AUTUMN + 1]);
    r.skins.starUp(AUTUMN);
    expect(dotted(p.body)).toEqual([]);
    p.panel.drop!();
    r.skins.bare('castle');
    expect(cells(p.body)[AUTUMN + 1]!.textContent).toContain(M('skins.worn'));
  });
});

describe('one skin', () => {
  it('tells of every one where it comes from', () => {
    for (let season = 0; season < 3; season++) for (const id of SKIN_IDS) {
      expect(whence(id, season)).not.toMatch(/skins\.|\{|undefined/);
    }
    const now = passSkin(0);
    expect(whence(now, 0)).toBe(M('skins.from.passNow'));
    expect(whence(now, 1)).not.toBe(M('skins.from.passNow'));
    // where nothing is sold it is on everybody's side of the pass (D695)
    expect([whence(now, 0, true), whence(now, 0, true) === whence(now, 0)]).toEqual([M('skins.from.freeNow'), false]);
    expect(M('skins.from.freeNow')).not.toContain('skins.');
  });

  it('sells the one for gems, and says what is short', () => {
    const r = rig(), p = r.open('skins.page', OAK), [wear, up] = p.buttons as [FakeNode, FakeNode], from = E.list[OAK]!.from;
    const cost = from.by === 'gems' ? from.gems : 0;
    expect([seen(wear), seen(up)]).toEqual([false, true]);
    gems(r, cost - 1);
    up.click();
    expect([r.save.meta.skins.stars[OAK] ?? 0, p.toast.mock.calls.length]).toEqual([0, 1]);
    gems(r, 1);
    up.click();
    expect([r.save.meta.skins.stars[OAK], seen(wear), r.hub.wallet.count('gems')]).toEqual([1, true, 0]);
  });

  it('has nothing to buy for one the arena gives', () => {
    const p = rig().open('skins.page', DRAGON), [wear, up] = p.buttons as [FakeNode, FakeNode];
    expect([seen(wear), seen(up)]).toEqual([false, false]);
    expect(p.body.textContent).toContain(whence(DRAGON, 0));
  });

  it('says what a star brings, and nothing more to come at the last', () => {
    const r = rig({ [HARVEST]: E.starMax - 1 }), p = r.open('skins.page', HARVEST), [, up] = p.buttons as [FakeNode, FakeNode];
    expect(p.body.querySelectorAll('.m-arrow').length).toBe(2);
    r.save.meta.skins.spare[HARVEST] = 1;
    up.click();
    expect(r.save.meta.skins.stars[HARVEST]).toBe(E.starMax);
    expect(p.body.querySelectorAll('.m-arrow').length).toBe(0);
    expect(up.textContent).toContain(M('skins.full'));
  });
});

describe('the cabinet', () => {
  it('shows four sets, the whole one as active', () => {
    const p = rig({}, { 0: 1, 1: 1, 2: 1, 3: 1 }).open('skins.sets'), sets = p.body.querySelectorAll('.m-skins-set');
    expect(sets.map((s) => s.classList.contains('whole'))).toEqual([true, false, false, false]);
    expect(cells(p.body)).toHaveLength(PIECE_IDS.length);
    expect(sets[1]!.textContent).toContain(`1/${E.setSize}`);
    expect(seen(p.buttons[0]!)).toBe(false);
  });

  it('trades spare pieces for a missing one once asked, and only tells of the others', async () => {
    const r = rig({}, { 0: 1 + E.sparesPerPiece }), p = r.open('skins.sets');
    cells(p.body)[0]!.click();
    expect(p.info).toHaveBeenCalledWith(expect.objectContaining({ name: pieceName(0) }));
    expect(p.confirm).not.toHaveBeenCalled();
    cells(p.body)[5]!.click();
    await vi.waitFor(() => expect(p.gain).toHaveBeenCalled());
    expect([r.save.meta.pieces[5], r.save.meta.pieces[0]]).toEqual([1, 1]);
  });

  it('buys the spares back once nothing is missing', () => {
    const r = rig({}, Object.fromEntries(PIECE_IDS.map((id) => [id, id === 4 ? 3 : 1]))), p = r.open('skins.sets');
    expect(seen(p.buttons[0]!)).toBe(true);
    p.buttons[0]!.click();
    expect([r.hub.wallet.count('crowns'), r.save.meta.pieces[4], seen(p.buttons[0]!)]).toEqual([2 * E.spareCrowns, 1, false]);
  });
});

describe('the way in', () => {
  it('names what is worn', () => {
    const r = rig({ [AUTUMN]: 1, [OAK]: 1 }), entry = new SkinsEntry(r.hub, vi.fn()), root = entry.el as unknown as FakeNode;
    expect(root.textContent).toContain(M('skins.none'));
    r.skins.wear(AUTUMN);
    r.skins.wear(OAK);
    entry.draw();
    expect(root.textContent).toContain(`${skinName(AUTUMN)}\u00a0· ${skinName(OAK)}`);
  });
});
