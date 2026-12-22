// The relics' page and one relic's panel, on a small DOM (ui/test/fakeDom.ts) over a real hub.

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeDom, node } from '../ui/test/fakeDom';
import type { FakeNode } from '../ui/test/fakeNode';
import { metaRig } from '../../../test/metaRig';
import { RELICS_ECONOMY as E } from '../core/economy/relics';
import type { MetaDeps } from '../core/metaDeps';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { M, metaLang } from '../ui/MetaLang';
import { PanelBook } from '../ui/PanelBook';
import { RELIC_IDS } from './effects';
import panels from './panels';
import { RelicEntry } from './RelicEntry';
import { RelicsSystem } from './relics';
import { relicName } from './relicText';

beforeAll(() => metaLang.load());
beforeEach(() => void fakeDom());
afterEach(() => vi.unstubAllGlobals());

const CUP = 2, RAM = 4, HORN = 5;

function rig(lv: Record<number, number> = {}, worn = 0) {
  const r = metaRig({ makers: { relics: (h) => new RelicsSystem(h) } });
  r.save.meta.relics = { lv, worn: [worn, 0] };
  const deps = { hub: r.hub } as unknown as MetaDeps;
  const open = (id: 'relics' | 'relics.page', arg?: unknown) => {
    const body = node(document.createElement('div')), foot = node(document.createElement('div')), head = node(document.createElement('div'));
    const said = { open: vi.fn(), toast: vi.fn(), info: vi.fn(), sound: vi.fn() };
    const panel = panels(deps)[id]!() as MetaPanel;
    panel.build({ id, body, foot, head, alive: true, close: vi.fn(), ...said } as unknown as PanelCtx, arg);
    const [wear, up, find] = foot.querySelectorAll('.mbtn') as [FakeNode, FakeNode, FakeNode];
    return { body, foot, head, panel, wear, up, find, ...said };
  };
  return Object.assign(r, { deps, open, relics: r.hub.registry.get('relics') });
}
/** Exactly what the next level of `id` costs. */
function give(r: ReturnType<typeof rig>, id: number, less = { shards: 0, crowns: 0 }): void {
  const step = r.relics.next(id)!;
  r.hub.wallet.grant([{ k: 'shard', n: step.shards - less.shards }, { k: 'crowns', n: step.crowns - less.crowns }], 'test');
}
const cells = (body: FakeNode): FakeNode[] => body.querySelectorAll('.m-cell');
const dots = (body: FakeNode): number[] => cells(body).flatMap((c, i) => (c.querySelector('.m-dot') ? [i + 1] : []));
const rows = (body: FakeNode): string[] => body.querySelectorAll('.m-cmpRow').map((x) => x.textContent);
const seen = (n: FakeNode): boolean => !n.classList.contains('hidden');

describe('the relics\' page', () => {
  it('is found by the shell, with the relic\'s panel', () => {
    const book = PanelBook.found(rig().deps);
    expect([book.has('relics'), book.has('relics.page')]).toEqual([true, true]);
  });

  it('shows them all, those not found under a lock, and opens any', () => {
    const r = rig({ [CUP]: 3 }, CUP), p = r.open('relics');
    expect(cells(p.body).map((c) => c.classList.contains('locked'))).toEqual(RELIC_IDS.map((id) => id !== CUP));
    expect(cells(p.body)[CUP - 1]!.textContent).toContain(`0/${E.up[2]}`);
    expect(cells(p.body)[CUP - 1]!.classList.contains('on')).toBe(true);
    cells(p.body)[RAM - 1]!.click();
    expect(p.open).toHaveBeenCalledWith('relics.page', RAM);
  });

  it('says which goes along, follows a change made on top of it, and lets go when closed', () => {
    const r = rig({ [CUP]: 3, [RAM]: 1 }), p = r.open('relics'), name = () => p.body.querySelector('.m-heroName')!.textContent;
    expect([name(), dots(p.body)]).toEqual([M('relics.none'), [CUP, RAM]]);
    r.relics.wear(RAM);
    expect([name(), dots(p.body)]).toEqual([relicName(RAM), []]);
    give(r, RAM);
    expect(dots(p.body)).toEqual([RAM]);
    p.panel.drop!();
    r.relics.wear(CUP);
    expect(name()).toBe(relicName(RAM));
  });

  it('leads to the relics\' pool', () => {
    const p = rig().open('relics');
    p.foot.querySelector('.mbtn')!.click();
    expect(p.open).toHaveBeenCalledWith('recruit', 'relics');
  });
});

describe('one relic', () => {
  it('goes up in place, level after level', () => {
    const r = rig({ [CUP]: 1 }, CUP), p = r.open('relics.page', CUP);
    for (const lv of [2, 3]) {
      give(r, CUP);
      expect(p.up.querySelector('.m-dot')).not.toBeNull();
      p.up.click();
      expect([r.relics.level(CUP), p.sound.mock.lastCall]).toEqual([lv, ['build']]);
      expect(rows(p.body).join()).toContain(`+${E.gives[CUP]!.gold![lv]}`);
    }
  });

  it('says what is short, shards first', () => {
    const r = rig({ [CUP]: 1 }, CUP), p = r.open('relics.page', CUP);
    p.up.click();
    expect(p.toast.mock.lastCall![1]).toBe('rw_shard');
    give(r, CUP, { shards: 0, crowns: 1 });
    p.up.click();
    expect([p.toast.mock.lastCall![1], r.relics.level(CUP)]).toEqual(['rw_crowns', 1]);
  });

  it('left in the chest: says what changing over brings, and changes over', () => {
    const r = rig({ [CUP]: 1, [RAM]: 1 }, CUP), p = r.open('relics.page', RAM), swap = () => p.body.querySelector('.m-relics-swap')!;
    expect([seen(swap()), rows(swap()).length]).toEqual([true, 1]);
    expect(swap().textContent).toContain(String(r.hub.power()));
    p.wear.click();
    expect([r.relics.worn(), seen(swap()), p.wear.textContent]).toEqual([RAM, false, M('relics.worn')]);
  });

  it('not found yet: what it gives at first, and the way to the pool instead of a price', () => {
    const r = rig({}, 0), p = r.open('relics.page', RAM);
    expect([seen(p.wear), seen(p.up), seen(p.find)]).toEqual([false, false, true]);
    expect(rows(p.body).join()).toContain(String(E.gives[RAM]!.raze![0]));
    p.find.click();
    expect(p.open).toHaveBeenCalledWith('recruit', 'relics');
    r.hub.wallet.grant({ k: 'relic', id: RAM, n: 1 }, 'test');
    expect([seen(p.wear), seen(p.up), seen(p.find)]).toEqual([true, true, false]);
  });

  it('at the top: no price, no arrow', () => {
    const r = rig({ [HORN]: E.lvMax }, HORN), p = r.open('relics.page', HORN);
    expect([p.body.querySelectorAll('.m-arrow').length, p.up.querySelector('.m-price'), p.up.textContent]).toEqual([0, null, M('ui.max')]);
  });

  it('opens with anything for an argument', () => {
    for (const arg of [undefined, null, 'x', 99, -1, '2']) expect(() => rig({ [CUP]: 1 }).open('relics.page', arg)).not.toThrow();
  });
});

describe('the way in from the troops\' page', () => {
  const entry = (r: ReturnType<typeof rig>) => {
    const tap = vi.fn(), card = new RelicEntry(r.hub, tap), at = node(card.el);
    return { card, at, tap, dot: () => at.querySelector('.m-dot') !== null };
  };

  it('says which relic goes along, at what level, and leads to the page', () => {
    const r = rig({ [CUP]: 3 }, CUP), e = entry(r);
    expect(seen(e.at)).toBe(true);
    for (const words of [relicName(CUP), M('ui.lv', { n: 3 })]) expect(e.at.textContent).toContain(words);
    e.at.click();
    expect(e.tap).toHaveBeenCalledTimes(1);
  });

  it('has a dot while there is something to do, and follows when it is drawn again', () => {
    const r = rig({ [HORN]: 1 }), e = entry(r);
    expect([e.at.textContent.includes(M('relics.none')), e.dot()]).toEqual([true, true]);
    r.relics.wear(HORN);
    e.card.draw();
    expect([e.at.textContent.includes(relicName(HORN)), e.dot()]).toEqual([true, false]);
  });

  it('is not there before the relics are open', () => {
    const r = rig();
    vi.spyOn(r.hub.gate, 'open').mockReturnValue(false);
    expect(seen(entry(r).at)).toBe(false);
  });
});
