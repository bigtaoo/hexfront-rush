// The gear's page, a piece's page and the rolling, on a small DOM (ui/test/fakeDom.ts) over a real hub.

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeDom, node } from '../ui/test/fakeDom';
import type { FakeNode } from '../ui/test/fakeNode';
import { metaRig } from '../../../test/metaRig';
import { LANGS } from '../../../shared/i18n';
import { GEAR_ECONOMY as E } from '../core/economy/gear';
import type { MetaDeps } from '../core/metaDeps';
import { GEAR_MAX, UNITS_N, type GearItem } from '../core/metaState';
import { gearId } from '../core/reward';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { M, metaLang } from '../ui/MetaLang';
import { PanelBook } from '../ui/PanelBook';
import { allAffixes, codesOf, waiting } from './affixes';
import { GearSystem } from './gear';
import { GearEntry } from './GearEntry';
import { gainRow, slotName } from './gearText';
import panels, { parts } from './panels';

// the panels' chunk is here, as it is a moment after the home is up
beforeAll(() => Promise.all([metaLang.load(), ...parts.map((p) => p.warm())]));
beforeEach(() => void fakeDom());
afterEach(() => vi.unstubAllGlobals());

const HELMET = 0, ARMOR = 1, WEAPON = 4;
type Id = 'gear' | 'gear.forge' | 'gear.reroll';

function rig(level?: number) {
  const r = metaRig({ ...(level ? { level } : {}), makers: { gear: (h) => new GearSystem(h) } });
  const deps = { hub: r.hub } as unknown as MetaDeps, gear = r.hub.registry.get('gear');
  const add = (slot: number, grade: number, more: Partial<GearItem> = {}): GearItem => {
    const uid = ++r.save.meta.gear.next, it = { uid, id: gearId(slot, grade), lv: 0, seed: 50 + uid, rolls: 0, aff: [], lock: false, ...more };
    r.save.meta.gear.items.push(it);
    return it;
  };
  const open = (id: Id, arg?: unknown, yes = true) => {
    const body = node(document.createElement('div')), foot = node(document.createElement('div')), head = node(document.createElement('div'));
    const said = { open: vi.fn(), toast: vi.fn(), sound: vi.fn(), close: vi.fn(), gain: vi.fn(async () => {}), confirm: vi.fn(async () => yes) };
    const panel = panels(deps)[id]!() as MetaPanel;
    panel.build({ id, body, foot, head, alive: true, ...said } as unknown as PanelCtx, arg);
    return { body, foot, head, panel, ...said };
  };
  return Object.assign(r, { deps, gear, add, open });
}
const seen = (n: FakeNode): boolean => !n.classList.contains('hidden');
const cells = (body: FakeNode, at: 'worn' | 'bag'): FakeNode[] => body.querySelectorAll('.m-cell').filter((c) => c.parentElement === body.querySelector(`.m-gear-${at}`));
const button = (n: FakeNode, label: string): FakeNode => n.querySelectorAll('.mbtn').find((b) => b.textContent.includes(label))!;
const tick = () => new Promise((f) => setTimeout(f));

describe('words', () => {
  it('there is a name for every slot and every affix, in every language', async () => {
    for (const lang of LANGS) {
      const words = (await import(`./lang/${lang}.ts`)).default as Record<string, string>;
      for (let s = 0; s < E.slots; s++) expect(words[`gear.slot.${s}`]).toBeTruthy();
      for (const id of ['best', 'fresh', 'slot']) expect(words[`gear.sort.${id}`]).toBeTruthy();
    }
    for (const a of allAffixes()) {
      const { label, value } = gainRow(a);
      expect(label).not.toMatch(/gear\.|city\.|relics\.|undefined/);
      expect(value).toContain(String(a.pct));
    }
  });
});

describe('the gear page', () => {
  it('is found by the shell with the other two', () => {
    const book = PanelBook.found(rig().deps);
    expect((['gear', 'gear.forge', 'gear.reroll'] as const).map((id) => book.has(id))).toEqual([true, true, true]);
  });

  it('without gear: six empty places, where it comes from, nothing to press', () => {
    const p = rig().open('gear');
    expect(cells(p.body, 'worn').map((c) => c.classList.contains('none'))).toEqual(Array(6).fill(true));
    expect(seen(p.body.querySelector('.m-gear-hint')!)).toBe(true);
    expect(seen(p.body.querySelector('.m-gear-salvage')!)).toBe(false);
    cells(p.body, 'worn')[2]!.click();
    expect(p.toast).toHaveBeenCalledWith(M('gear.source'), 'in_gear');
  });

  it('puts the best on with one press, and shows what that comes to beforehand', async () => {
    const r = rig();
    r.add(ARMOR, 0);
    const good = r.add(ARMOR, 3), arm = r.add(WEAPON, 1), p = r.open('gear');
    const nums = () => p.body.querySelector('.m-gear-me .m-cmpRow')!.textContent;
    const now = r.hub.power();
    expect(nums()).toContain(String(now));
    button(p.body, M('gear.wearBest')).click();
    expect([r.gear.bag.worn(ARMOR), r.gear.bag.worn(WEAPON)]).toEqual([good, arm]);
    await tick();
    expect(r.hub.power()).toBeGreaterThan(now);
    expect(nums()).toContain(String(r.hub.power()));
    expect(cells(p.body, 'bag').length).toBe(1);
    expect(p.body.querySelectorAll('.m-gear-up').length).toBe(0);
  });

  it('opens a piece, and an empty place opens what would go there', () => {
    const r = rig(), it = r.add(ARMOR, 2), p = r.open('gear');
    cells(p.body, 'bag')[0]!.click();
    cells(p.body, 'worn')[ARMOR]!.click();
    expect(p.open.mock.calls).toEqual([['gear.forge', it.uid], ['gear.forge', it.uid]]);
  });

  it('draws a lock set on top of it, and hears nothing once closed', async () => {
    const r = rig(), it = r.add(ARMOR, 1), p = r.open('gear'), locked = () => !!cells(p.body, 'bag')[0]!.querySelector('.m-mark');
    expect(locked()).toBe(false);
    r.gear.bag.lock(it.uid, true);
    await tick();
    expect(locked()).toBe(true);
    r.gear.bag.lock(it.uid, false);
    p.panel.drop!(); // closed before what it heard was drawn
    await tick();
    expect(locked()).toBe(true);
  });

  it('counts no pieces over a bag that is empty because all of them are worn (D713)', () => {
    const r = rig();
    for (let slot = 0; slot < 6; slot++) r.add(slot, 1);
    r.gear.bag.wearBest();
    const title = () => r.open('gear').body.querySelector('.m-gear-top .m-secTitle')!.textContent;
    expect(title()).toBe(M('gear.bag'));
    r.add(0, 0);
    expect(title()).toBe(`${M('gear.bag')} 7/${GEAR_MAX}`);
  });

  it('with two hundred pieces keeps the cells it has and touches only what changed', async () => {
    const r = rig();
    for (let i = 0; i < GEAR_MAX; i++) r.add(i % 6, i % 4);
    r.gear.bag.wearBest();
    const p = r.open('gear'), was = cells(p.body, 'bag'), pics = was.map((c) => c.children[0]);
    expect(was.length).toBe(GEAR_MAX - 6);
    expect(p.body.querySelector('.m-gear-warn')!.textContent).toBe(M('gear.full', { n: '2–50' }));
    const [gone] = r.gear.salvage.spare(0);
    r.gear.salvage.take([gone!.uid]);
    await tick();
    const now = cells(p.body, 'bag');
    expect(now.length).toBe(was.length - 1);
    expect(now.every((c) => pics.includes(c.children[0]))).toBe(true);
    expect(p.body.querySelector('.m-gear-warn')!.textContent).toBe(M('gear.near', { n: 1 }));
  });

  it('clears out the grades picked, but asks first', async () => {
    const r = rig();
    for (let i = 0; i < 18; i++) r.add(i % 6, i < 12 ? 0 : 1);
    r.gear.bag.wearBest();
    for (const yes of [false, true]) {
      const p = r.open('gear', undefined, yes);
      button(p.body.querySelector('.m-gear-top')!, M('gear.salvage')).click();
      const go = () => button(p.body.querySelector('.m-gear-salvage')!, M('gear.salvage'));
      expect(go().textContent).toContain('(12)');
      p.body.querySelectorAll('.m-gear-pick')[0]!.click();
      expect(go().textContent).toContain('(0)');
      p.body.querySelectorAll('.m-gear-pick')[0]!.click();
      go().click();
      await tick();
      expect(p.confirm).toHaveBeenCalledTimes(1);
      expect([r.gear.bag.used, r.save.meta.forge]).toEqual(yes ? [6, 12 * E.salvage[0]!] : [18, 0]);
      p.panel.drop!();
    }
  });
});

describe('a piece\'s page', () => {
  it('out of the bag stands beside the one worn and can be put on', () => {
    const r = rig(), worn = r.add(ARMOR, 1, { lv: 3 }), it = r.add(ARMOR, 3);
    r.gear.bag.wear(worn.uid);
    const p = r.open('gear.forge', it.uid);
    expect(p.body.querySelectorAll('.m-gear-card').filter(seen).length).toBe(2);
    expect(p.body.textContent).toContain(M('gear.moves', { n: 3 }));
    button(p.foot, M('gear.wear')).click();
    expect([r.gear.bag.worn(ARMOR), it.lv]).toEqual([it, 3]);
    expect(p.body.querySelectorAll('.m-gear-card').filter(seen).length).toBe(1);
    expect(seen(button(p.foot, M('gear.forge')))).toBe(true);
  });

  it('forges what is worn, and says what is missing', () => {
    const r = rig(), it = r.add(ARMOR, 0);
    r.gear.bag.wear(it.uid);
    const p = r.open('gear.forge', it.uid), up = () => button(p.foot, M('gear.forge')), { stones, crowns } = r.gear.forge.next(ARMOR)!;
    up().click();
    expect(p.toast).toHaveBeenLastCalledWith(M('city.short', { name: M('ui.good.forge'), n: stones }), 'rw_forge');
    r.hub.wallet.grant([{ k: 'forge', n: stones }], 'test');
    up().click();
    expect(p.toast).toHaveBeenLastCalledWith(M('ui.lacking', { name: M('ui.good.crowns') }), 'rw_crowns');
    r.hub.wallet.grant([{ k: 'crowns', n: crowns }], 'test');
    up().click();
    expect([it.lv, p.sound.mock.lastCall]).toEqual([1, ['build']]);
  });

  it('takes a piece apart after a yes and closes; a worn one has no such button', async () => {
    const r = rig(), it = r.add(ARMOR, 1), p = r.open('gear.forge', it.uid);
    button(p.body, M('gear.salvage')).click();
    await tick();
    expect([r.gear.bag.used, p.close.mock.calls.length, p.gain.mock.calls.length]).toEqual([0, 1, 1]);
    const worn = r.add(ARMOR, 1);
    r.gear.bag.wear(worn.uid);
    expect(seen(button(r.open('gear.forge', worn.uid).body, M('gear.salvage')))).toBe(false);
  });

  it('opens on anything at all', () => {
    const r = rig();
    for (const arg of [undefined, 'x', -1, 999]) expect(r.open('gear.forge', arg).body.textContent).toContain(M('gear.source'));
    const it = r.add(HELMET, 1);
    r.gear.bag.wear(it.uid);
    expect(r.open('gear.forge').body.textContent).toContain(slotName(HELMET));
  });
});

describe('rolling again', () => {
  it('holds what is tapped, rolls, shows both and keeps the old if asked to', () => {
    const r = rig(), it = r.add(WEAPON, 3), was = codesOf(it);
    Object.assign(r.save.meta, { forge: 1000, gems: 100 });
    const p = r.open('gear.reroll', it.uid), rows = () => p.body.querySelectorAll('button.m-gear-affix');
    rows()[1]!.click();
    rows()[0]!.click();
    rows()[2]!.click(); // one has to be let go
    expect(rows().map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'true', 'false']);
    rows()[0]!.click();
    button(p.foot, M('gear.reroll')).click();
    expect([r.save.meta.gems, waiting(it)![1]!.code]).toEqual([100 - E.hold, was[1]]);
    expect(p.body.querySelectorAll('.m-gear-card').filter(seen).length).toBe(2);
    expect(rows().length).toBe(0);
    button(p.foot, M('gear.keepOld')).click();
    expect([codesOf(it), waiting(it), rows().length]).toEqual([was, null, 3]);
  });

  it('puts the green button on the stronger row', () => {
    const r = rig(), it = r.add(WEAPON, 3);
    r.save.meta.gear.worn[WEAPON] = it.uid;
    const row = [0, 1, 2].map((i) => 10 * (UNITS_N + i + 1)), one = row.map((c) => c + 1), two = row.map((c) => c + 2);
    for (const [aff, green] of [[[...one, ...two], 'gear.takeNew'], [[...two, ...one], 'gear.keepOld']] as const) {
      it.aff = [...aff];
      const { foot } = r.open('gear.reroll', it.uid);
      expect(foot.querySelectorAll('.mbtn').filter((b) => seen(b) && !b.classList.contains('wood')).map((b) => b.textContent)).toEqual([M(green)]);
    }
  });

  it('says what is missing, and has nothing for a piece without affixes', () => {
    const r = rig(), it = r.add(WEAPON, 1), p = r.open('gear.reroll', it.uid);
    button(p.foot, M('gear.reroll')).click();
    expect(p.toast).toHaveBeenCalledWith(M('city.short', { name: M('ui.good.forge'), n: E.reroll[1]! }), 'rw_forge');
    expect(r.open('gear.reroll', r.add(WEAPON, 0).uid).body.textContent).toBe(M('gear.plain'));
  });
});

describe('the way in', () => {
  it('shows how many places are filled and a dot; is not there where the gear is not open', () => {
    const r = rig(), onTap = vi.fn(), card = new GearEntry(r.hub, onTap), at = () => node(card.el);
    expect([seen(at()), at().textContent.includes('0/6'), !!at().querySelector('.m-dot')]).toEqual([true, true, false]);
    r.add(ARMOR, 1);
    card.draw();
    expect(!!at().querySelector('.m-dot')).toBe(true);
    r.gear.bag.wearBest();
    card.draw();
    expect(at().textContent).toContain('1/6');
    at().click();
    expect(onTap).toHaveBeenCalled();
    for (let i = 0; i < GEAR_MAX - 11; i++) r.add(ARMOR, 0);
    card.draw();
    expect(at().textContent).toContain(M('gear.entry')); // ten places
    r.add(ARMOR, 0);
    card.draw();
    expect(at().textContent).toContain(M('gear.near', { n: 9 }));
    for (let i = 0; i < 9; i++) r.add(ARMOR, 0);
    card.draw();
    expect(at().textContent).toContain(M('gear.bagFull'));
    expect(seen(node(new GearEntry(rig(4).hub, onTap).el))).toBe(false);
  });
});
