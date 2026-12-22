// The breakthrough on a troop's panel, the panel that shows one made, and the class bonuses, on a small DOM
// (ui/test/fakeDom.ts) over a real hub.

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { UNIT_KEYS, type UnitKey } from '../../../sim/rules';
import { metaRig, type RigOptions } from '../../../test/metaRig';
import { freshSave } from '../../save';
import { ASCEND_ECONOMY as E } from '../core/economy/ascend';
import type { MetaDeps } from '../core/metaDeps';
import { metaLang } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { PanelBook } from '../ui/PanelBook';
import { fakeDom, node } from '../ui/test/fakeDom';
import type { FakeNode } from '../ui/test/fakeNode';
import units from '../units/panels';
import { ClassStrip } from './ClassStrip';
import { CLASS_IDS, membersOf } from './classes';
import panels from './panels';
import { TraitText } from './traitText';

const LANGS = import.meta.glob<{ default: Record<string, string> }>('./lang/*.ts', { eager: true });
const OGRE = UNIT_KEYS.indexOf('ogre');

beforeAll(() => metaLang.load());
beforeEach(() => void fakeDom());
afterEach(() => vi.unstubAllGlobals());

function rig(o: RigOptions = {}) {
  const r = metaRig(o), deps = { hub: r.hub } as unknown as MetaDeps;
  const ctx = () => {
    const said = { open: vi.fn(), toast: vi.fn(), info: vi.fn(), sound: vi.fn(), close: vi.fn() };
    const body = node(document.createElement('div')), foot = node(document.createElement('div')), head = node(document.createElement('div'));
    return { body, foot, head, ...said, ctx: { id: 'ascend', body, foot, head, alive: true, ...said } as unknown as PanelCtx };
  };
  /** The ogre's panel; its breakthrough block and button. */
  const troop = () => {
    const c = ctx();
    (units(deps)['units.page']!() as MetaPanel).build(c.ctx, OGRE);
    return { ...c, block: c.body.querySelector('.m-ascend')!, button: c.foot.querySelectorAll('button')[1]! };
  };
  return Object.assign(r, { deps, ctx, troop });
}
/** Whether the panel has it out of sight (a property the small DOM does not know of). */
const gone = (n: FakeNode | null): boolean => (n as unknown as { hidden?: boolean }).hidden === true;
const dotted = (n: FakeNode): boolean => n.querySelector('.m-dot:not(.off)') !== null;
const give = (r: ReturnType<typeof rig>, n = 0): void => {
  r.save.meta.unitLv[OGRE] = E.at[n]!;
  r.save.meta.breakcards[OGRE] = E.cards[n]!;
  r.save.meta.crowns = E.crowns[n]!;
};

describe('the breakthrough on a troop\'s panel', () => {
  it('is not there before it is open', () => {
    const r = rig({ level: 3 }), p = r.troop();
    expect([gone(p.block), gone(p.button)]).toEqual([true, true]);
    expect(p.body.querySelector('.m-stars')).toBeNull();
  });

  it('shows the cards held of those needed, and which tier comes next', () => {
    const r = rig();
    r.save.meta.ascend[OGRE] = 1;
    r.save.meta.breakcards[OGRE] = 1;
    const p = r.troop();
    expect(p.block.querySelector('.m-prog')!.textContent).toContain(`1/${E.cards[1]}`);
    expect(p.block.querySelectorAll('.m-ascend-tier').map((x) => [x.classList.contains('on'), x.classList.contains('next')])).toEqual([[true, false], [false, true], [false, false]]);
  });

  it('makes one at a tap, and opens the panel that shows it', () => {
    const r = rig();
    give(r);
    const p = r.troop(), power = r.hub.power();
    expect(dotted(p.button)).toBe(true);
    p.button.click();
    expect(r.save.meta.ascend[OGRE]).toBe(1);
    expect(p.open).toHaveBeenCalledWith('ascend', { u: OGRE, power });
    expect(dotted(p.button)).toBe(false);
    expect(p.block.querySelectorAll('.m-ascend-tier')[0]!.classList.contains('on')).toBe(true);
  });

  it('says what is missing: the level first, then cards, then crowns', () => {
    const r = rig(), p = r.troop(), said = (): string => {
      p.button.click();
      return p.toast.mock.calls.at(-1)![0] as string;
    };
    give(r);
    const first = [r.save.meta.unitLv, r.save.meta.breakcards].map((list) => {
      list[OGRE]!--;
      const text = said();
      list[OGRE]!++;
      return text;
    });
    r.save.meta.crowns--;
    expect(new Set([...first, said()]).size).toBe(3);
    expect(p.open).not.toHaveBeenCalled();
    expect(r.save.meta.ascend[OGRE]).toBe(0);
  });

  it('has no button and no cards after the third, but says what further cards are worth', () => {
    const r = rig();
    r.save.meta.ascend[OGRE] = 7;
    const p = r.troop();
    expect([gone(p.button), gone(p.block.querySelector('.m-ascend-cards'))]).toEqual([true, true]);
    expect(p.block.textContent).toContain(String(E.spare));
  });
});

describe('the panel of one made', () => {
  it('is found by the shell', () => expect(PanelBook.found(rig().deps).has('ascend')).toBe(true));

  it('stands whatever it is told', () => {
    for (const arg of [undefined, null, {}, { u: 99 }, { u: -1, power: 5 }, { u: OGRE, power: 1000 }]) {
      const r = rig(), c = r.ctx();
      r.save.meta.ascend[OGRE] = 3;
      (panels(r.deps).ascend!() as MetaPanel).build(c.ctx, arg);
      expect(c.body.textContent).not.toMatch(/NaN|undefined|ascend\./);
      c.foot.querySelector('button')!.click();
      expect(c.close).toHaveBeenCalledOnce();
    }
  });
});

describe('the class bonuses on the page', () => {
  it('are not there before they are open', () => {
    const r = rig({ level: 3 });
    expect(gone(node(new ClassStrip(r.hub, r.ctx().ctx).el))).toBe(true);
    expect(gone(node(new ClassStrip(rig({ save: freshSave() }).hub, r.ctx().ctx).el))).toBe(true);
  });

  it('count the troops at the level, follow the save, and tell more at a tap', () => {
    const r = rig(), c = r.ctx(), strip = new ClassStrip(r.hub, c.ctx), chips = node(strip.el).querySelectorAll('button');
    expect(chips).toHaveLength(CLASS_IDS.length);
    const heavy = chips[CLASS_IDS.indexOf('heavy')]!, all = membersOf('heavy');
    for (const u of all) r.save.meta.unitLv[u] = 5;
    r.save.meta.unitLv[all[0]!] = 1;
    strip.draw();
    expect(heavy.textContent).toContain(`${all.length - 1}/${all.length}`);
    r.save.meta.unitLv[all[0]!] = 5;
    strip.draw();
    expect(heavy.textContent).toContain('+4%');
    heavy.click();
    expect(c.info).toHaveBeenCalledWith(expect.objectContaining({ icon: 'cls_heavy' }));
    r.save.meta.unitLv.fill(15);
    strip.draw();
    for (const chip of chips) {
      expect(chip.textContent).toContain('+12%');
      chip.click();
      expect((c.info.mock.calls.at(-1)![0] as { text: string }).text).not.toMatch(/\{|undefined|NaN/);
    }
  });
});

describe('the words', () => {
  const table = Object.fromEntries(UNIT_KEYS.map((k) => [k, [2, 3, 4]])) as unknown as Record<UnitKey, number[]>;

  it('have a name and a sentence for every troop and a name for every class, in every language', () => {
    expect(Object.keys(LANGS)).toHaveLength(13);
    for (const { default: words } of Object.values(LANGS)) {
      for (const k of UNIT_KEYS) {
        expect(words[`ascend.n.${k}`]).toBeTruthy();
        expect(words[`ascend.s.${k}`]).toContain('{n}');
      }
      for (const c of CLASS_IDS) expect(words[`ascend.c.${c}`]).toBeTruthy();
    }
  });

  it('take their number from the table, and promise nothing without one', () => {
    for (const k of UNIT_KEYS) {
      const has = new TraitText(k, table), none = new TraitText(k, undefined as never);
      expect(has.says(3)).toContain('4');
      expect(has.value(1)).toContain('2');
      if (!none.known) expect([none.name(), none.value(1), none.says(1)]).toEqual(['', '', '']);
    }
  });
});
