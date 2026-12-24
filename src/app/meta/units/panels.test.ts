// The troops' page and one troop's panel, on a small DOM (ui/test/fakeDom.ts) over a real hub.

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeDom, node } from '../ui/test/fakeDom';
import type { FakeNode } from '../ui/test/fakeNode';
import { UNIT_KEYS, UNITS } from '../../../sim/rules';
import { metaRig, type RigOptions } from '../../../test/metaRig';
import { masteryAt } from '../../mastery';
import { SAVE_KEY, freshSave, loadSave } from '../../save';
import { UNITS_ECONOMY } from '../core/economy/units';
import type { MetaDeps } from '../core/metaDeps';
import { UNIT_LV_MAX } from '../core/metaState';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { M, metaLang } from '../ui/MetaLang';
import { PanelBook } from '../ui/PanelBook';
import panels from './panels';
import { unitOf } from './UnitPanel';
import { unitNumbers } from './unitNumbers';
import { UnitsSystem } from './units';

beforeAll(() => metaLang.load());
beforeEach(() => void fakeDom());
afterEach(() => vi.unstubAllGlobals());

const MILITIA = 0, HEALER = 4, OGRE = 5;

function rig(o: RigOptions = {}) {
  const r = metaRig({ ...o, makers: { units: (h) => new UnitsSystem(h) } });
  const deps = { hub: r.hub } as unknown as MetaDeps;
  const open = (id: 'units' | 'units.page', arg?: unknown) => {
    const body = node(document.createElement('div')), foot = node(document.createElement('div')), head = node(document.createElement('div'));
    const said = { open: vi.fn(), toast: vi.fn(), info: vi.fn(), sound: vi.fn() };
    const panel = panels(deps)[id]!() as MetaPanel;
    panel.build({ id, body, foot, head, alive: true, close: vi.fn(), ...said } as unknown as PanelCtx, arg);
    return { body, foot, head, panel, ...said };
  };
  return Object.assign(r, { deps, open });
}
/** Exactly what troop `u`'s next level costs. */
function give(r: ReturnType<typeof rig>, u: number, crowns = Infinity): void {
  const step = r.hub.registry.get('units').next(u)!;
  r.hub.wallet.grant([{ k: 'card', id: u, n: step.cards }, { k: 'crowns', n: Math.min(crowns, step.crowns) }], 'test');
}
/** A save as it is read back from a device. */
const stored = (raw: unknown) => loadSave({ getItem: (k: string) => (k === SAVE_KEY ? JSON.stringify(raw) : null), setItem: vi.fn() });
const cells = (body: FakeNode): FakeNode[] => body.querySelectorAll('.m-cell');
const dots = (body: FakeNode): number[] => cells(body).flatMap((c, i) => (c.querySelector('.m-dot') ? [i] : []));
const rows = (body: FakeNode): string[] => body.querySelectorAll('.m-cmpRow').map((x) => x.textContent);

describe('the troops\' page', () => {
  it('is found by the shell, with the troop\'s panel', () => {
    const book = PanelBook.found(rig().deps);
    expect([book.has('units'), book.has('units.page')]).toEqual([true, true]);
  });

  it('shows the ten with level and cards, and opens the one tapped', () => {
    const r = rig();
    r.save.meta.unitLv[OGRE] = 3;
    r.save.meta.cards[OGRE] = 7;
    const p = r.open('units');
    expect(cells(p.body)).toHaveLength(UNIT_KEYS.length);
    const ogre = cells(p.body)[OGRE]!;
    expect(ogre.textContent).toContain('3');
    expect(ogre.textContent).toContain(`7/${UNITS_ECONOMY.cards[UNITS.ogre.rarity]![2]}`);
    ogre.click();
    expect(p.open).toHaveBeenCalledWith('units.page', OGRE);
  });

  it('has no bar at the top level', () => {
    const r = rig();
    r.save.meta.unitLv[MILITIA] = UNIT_LV_MAX;
    r.save.meta.cards[MILITIA] = 50;
    const top = cells(r.open('units').body)[MILITIA]!;
    expect([top.querySelector('.m-prog'), top.querySelector('.m-dot')]).toEqual([null, null]);
  });

  it('follows the save while another panel is over it, and stops when it goes', () => {
    const r = rig(), p = r.open('units');
    expect(dots(p.body)).toEqual([]);
    give(r, OGRE);
    expect(dots(p.body)).toEqual([OGRE]);
    r.hub.registry.get('units').upgrade(OGRE);
    expect(dots(p.body)).toEqual([]);
    p.panel.drop!();
    give(r, OGRE);
    expect(dots(p.body)).toEqual([]);
  });

  it('never points at a troop while the system is off', () => {
    const r = rig({ level: 0 });
    give(r, OGRE);
    expect(dots(r.open('units').body)).toEqual([]);
    expect(r.open('units.page', OGRE).foot.querySelector('button')!.disabled).toBe(true);
  });
});

describe('one troop\'s panel', () => {
  it('takes a place, a written place or a key, and the first troop for nonsense', () => {
    expect([5, '5', 'ogre'].map(unitOf)).toEqual([OGRE, OGRE, OGRE]);
    expect([undefined, null, -1, 10, 1.5, 'x', {}, NaN].map(unitOf)).toEqual(Array(8).fill(MILITIA));
  });

  it('says now and after as the match will have them, power included', () => {
    const r = rig(), p = r.open('units.page', HEALER), { hp, dmg, heal } = UNITS.healer;
    const loadout = (lv: number) => unitNumbers(HEALER, { unitHp: Array(10).fill(100 + UNITS_ECONOMY.hp * (lv - 1)), unitAtk: Array(10).fill(100 + UNITS_ECONOMY.atk * (lv - 1)) });
    const after = loadout(2);
    expect(rows(p.body)).toHaveLength(4);
    expect(rows(p.body)[0]).toContain(String(r.hub.power(r.hub.trial((m) => void m.unitLv[HEALER]!++))));
    [[hp, after.hp], [dmg, after.dmg], [heal, after.heal]].forEach(([now, then], i) => {
      expect(rows(p.body)[i + 1]).toContain(String(now));
      expect(rows(p.body)[i + 1]!.endsWith(String(then))).toBe(true);
    });
    expect(r.save.meta.unitLv[HEALER]).toBe(1);
  });

  it('goes up on a tap: paid, written, and the same button for the next level', () => {
    const r = rig(), p = r.open('units.page', OGRE), button = p.foot.querySelector('button')!;
    give(r, OGRE);
    expect(button.querySelector('.m-dot')).not.toBeNull();
    button.click();
    expect([r.save.meta.unitLv[OGRE], r.save.meta.cards[OGRE], r.save.meta.crowns]).toEqual([2, 0, 0]);
    expect(p.sound).toHaveBeenCalledWith('build');
    expect(p.foot.querySelector('button')).toBe(button);
    expect(rows(p.body)[1]).toContain(String(unitNumbers(OGRE, r.hub.loadout.compile(r.save, 'quick')).hp));
  });

  it('says what is missing: the cards first, then the crowns', () => {
    const r = rig(), p = r.open('units.page', OGRE), button = p.foot.querySelector('button')!;
    button.click();
    expect(p.toast).toHaveBeenLastCalledWith(expect.stringContaining(String(UNITS_ECONOMY.cards[UNITS.ogre.rarity]![0])), `rw_card_${OGRE}`);
    give(r, OGRE, 1);
    button.click();
    expect(p.toast).toHaveBeenLastCalledWith(expect.any(String), 'rw_crowns');
    expect([r.save.meta.unitLv[OGRE], r.save.meta.crowns]).toEqual([1, 1]);
    expect(p.sound).toHaveBeenLastCalledWith('error');
  });

  it('is done at the top: no price, nothing to compare', () => {
    const r = rig();
    r.save.meta.unitLv[OGRE] = UNIT_LV_MAX;
    const p = r.open('units.page', OGRE), button = p.foot.querySelector('button')!;
    expect([button.disabled, button.querySelector('.m-price'), p.body.querySelector('.m-arrow')]).toEqual([true, null, null]);
  });

  it('says at the top, and only there, what a further card is worth', () => {
    const r = rig(), line = (body: FakeNode) => body.querySelector('.m-units-nums .m-units-hint')!.textContent;
    r.save.meta.unitLv[OGRE] = UNIT_LV_MAX - 1;
    const p = r.open('units.page', OGRE);
    expect(line(p.body)).toBe('');
    give(r, OGRE);
    p.foot.querySelector('button')!.click();
    expect(line(p.body)).toContain(String(UNITS_ECONOMY.spare[UNITS.ogre.rarity]));
  });

  it('keeps the mastery, and all the numbers from its second tier on', () => {
    const r = rig(), few = r.open('units.page', OGRE);
    expect(few.body.querySelector('.m-stats')!.children).toHaveLength(0);
    expect(few.body.querySelectorAll('.m-units-pips .on')).toHaveLength(0);
    r.save.codex.units.ogre = masteryAt('units', 'ogre')[1];
    const known = r.open('units.page', OGRE);
    expect(known.body.querySelectorAll('.m-units-pips .on')).toHaveLength(2);
    expect(known.body.querySelector('.m-stats')!.children.length).toBeGreaterThan(2);
  });

  it('leads to recruiting only when there is any', () => {
    for (const level of [0, 1]) {
      const r = rig({ level }), p = r.open('units.page', OGRE);
      p.body.querySelector('.m-units-cards button')!.click();
      const { onSource } = p.info.mock.calls[0]![0] as { onSource?: () => void };
      expect(!!onSource).toBe(r.hub.gate.open('recruit'));
      onSource?.();
      expect(p.open).toHaveBeenCalledTimes(onSource ? 1 : 0);
    }
  });

  it('opens on an empty save, an old one and a broken one', () => {
    const broken = stored({ tutorialDone: true, meta: { unitLv: [99, 'x', -3, null], cards: [-5, 1e30, NaN, {}], crowns: 'many' } });
    for (const save of [freshSave(), stored({ tutorialDone: true, wins: 40 }), broken]) {
      const r = rig({ save, level: 1 });
      expect(cells(r.open('units').body)).toHaveLength(10);
      UNIT_KEYS.forEach((_, u) => expect(rows(r.open('units.page', u).body).join()).not.toMatch(/NaN|undefined/));
    }
  });
});

describe('what the troops get next', () => {
  const next = (body: FakeNode) => body.querySelectorAll('.m-lockNext').filter((x) => !x.classList.contains('hidden'));
  it('is one grey card, and none once all is open', () => {
    const save = freshSave();
    save.tutorialDone = true;
    const { body } = rig({ save }).open('units');
    expect(next(body).map((c) => c.querySelector('b')!.textContent)).toEqual([M('ui.sys.relics')]);
    expect(next(rig().open('units').body)).toEqual([]);
  });
});
