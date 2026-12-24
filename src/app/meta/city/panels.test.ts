// The city's page and one building's panel, on a small DOM (ui/test/fakeDom.ts) over a real hub.

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { metaRig, type RigOptions } from '../../../test/metaRig';
import { SAVE_KEY, freshSave, loadSave } from '../../save';
import { CITY_ECONOMY as E } from '../core/economy/city';
import type { MetaDeps } from '../core/metaDeps';
import { BUILD_LV_MAX, BUILDINGS, type Building } from '../core/metaState';
import { M, metaLang } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { PanelBook } from '../ui/PanelBook';
import { fakeDom, node } from '../ui/test/fakeDom';
import type { FakeNode } from '../ui/test/fakeNode';
import { rarityName, short, type Rarity } from '../ui/words';
import { buildingOf } from './BuildingPanel';
import { frameOf } from './BuildingPic';
import { percent, stepText, WORDS } from './buildingText';
import { CitySystem } from './city';
import { each, gainOf, milestones, nextMilestone } from './gains';
import panels from './panels';

beforeAll(() => metaLang.load());
beforeEach(() => void fakeDom());
afterEach(() => vi.unstubAllGlobals());

const at = (b: Building) => BUILDINGS.indexOf(b);

function rig(o: RigOptions = {}) {
  const r = metaRig({ ...o, makers: { city: (h) => new CitySystem(h) } });
  const deps = { hub: r.hub } as unknown as MetaDeps;
  const open = (id: 'city' | 'city.building', arg?: unknown) => {
    const body = node(document.createElement('div')), foot = node(document.createElement('div')), head = node(document.createElement('div'));
    const said = { open: vi.fn(), toast: vi.fn(), info: vi.fn(), sound: vi.fn() };
    const panel = panels(deps)[id]!() as MetaPanel;
    panel.build({ id, body, foot, head, alive: true, close: vi.fn(), ...said } as unknown as PanelCtx, arg);
    return { body, foot, head, panel, ...said };
  };
  return Object.assign(r, { deps, open, city: r.hub.registry.get('city') });
}
/** Exactly what the next level of `b` costs, less `off` of each. */
function give(r: ReturnType<typeof rig>, b: Building, off: { plans?: number; crowns?: number } = {}): void {
  const step = r.city.next(b)!;
  r.save.meta.plans = 0;
  r.save.meta.crowns = 0;
  r.hub.wallet.grant([{ k: 'plans', n: step.plans - (off.plans ?? 0) }, { k: 'crowns', n: step.crowns - (off.crowns ?? 0) }], 'test');
}
const stored = (raw: unknown) => loadSave({ getItem: (k: string) => (k === SAVE_KEY ? JSON.stringify(raw) : null), setItem: vi.fn() });
const cards = (body: FakeNode): FakeNode[] => body.querySelectorAll('.m-city-card');
const lit = (body: FakeNode): Building[] => BUILDINGS.filter((_, i) => cards(body)[i]!.querySelector('.m-dot:not(.off)'));
const rows = (body: FakeNode): string[] => body.querySelectorAll('.m-cmpRow').map((x) => x.textContent);

describe('the city\'s page', () => {
  it('is found by the shell, with the building\'s panel', () => {
    const book = PanelBook.found(rig().deps);
    expect([book.has('city'), book.has('city.building')]).toEqual([true, true]);
  });

  it('says of each its level, its next price and its next milestone, and opens the one tapped', () => {
    const r = rig();
    r.save.meta.build = [3, 12, 20, 9];
    r.save.meta.plans = 8;
    const p = r.open('city');
    expect(cards(p.body)).toHaveLength(BUILDINGS.length);
    BUILDINGS.forEach((b, i) => {
      const said = cards(p.body)[i]!.textContent, lv = r.save.meta.build[i]!, mile = nextMilestone(b, lv)!;
      for (const s of [WORDS[b].name(), `8/${E.plans[lv - 1]}`, short(E.crowns[lv - 1]!), M('ui.lv', { n: mile.at }), WORDS[b].step(), stepText(b, mile.value)]) expect([b, said]).toEqual([b, expect.stringContaining(s)]);
    });
    cards(p.body)[at('tower')]!.click();
    expect(p.open).toHaveBeenCalledWith('city.building', 'tower');
  });

  it('marks what is lacking, each good for itself', () => {
    const r = rig(), p = r.open('city'), lacking = () => cards(p.body)[0]!.querySelectorAll('.lacking').length;
    expect(lacking()).toBe(2);
    give(r, 'castle', { plans: 1 });
    expect(lacking()).toBe(1);
    give(r, 'castle');
    expect(lacking()).toBe(0);
  });

  it('at the top asks for nothing and promises nothing', () => {
    const r = rig();
    r.save.meta.build = BUILDINGS.map(() => BUILD_LV_MAX);
    r.save.meta.plans = r.save.meta.crowns = 1e6;
    const p = r.open('city');
    expect(lit(p.body)).toEqual([]);
    for (const c of cards(p.body)) {
      expect(c.querySelector('.m-city-price')!.classList.contains('hidden')).toBe(true);
      expect([c.querySelector('.m-city-top')!.textContent, c.querySelector('.m-city-next')!.classList.contains('hidden')]).toEqual([M('ui.max'), true]);
    }
  });

  it('follows the save while a building is over it, and stops when it goes', () => {
    const r = rig(), p = r.open('city');
    expect(lit(p.body)).toEqual([]);
    give(r, 'mine');
    expect(lit(p.body)).toEqual([...BUILDINGS]);
    r.city.upgrade('mine');
    expect(lit(p.body)).toEqual([]);
    p.panel.drop!();
    give(r, 'castle');
    expect(lit(p.body)).toEqual([]);
  });

  it('never points at a building while the system is off', () => {
    const r = rig({ level: 0 });
    give(r, 'castle');
    expect(lit(r.open('city').body)).toEqual([]);
    expect(r.open('city.building', 'castle').foot.querySelector('button')!.disabled).toBe(true);
  });
});

describe('one building\'s panel', () => {
  it('takes a name, a place or a written place, and the first for nonsense', () => {
    expect(['tower', 2, '2'].map(buildingOf)).toEqual(['tower', 'tower', 'tower']);
    expect([undefined, null, -1, 4, 1.5, 'x', {}, NaN].map(buildingOf)).toEqual(Array(8).fill('castle'));
  });

  it.each(BUILDINGS)('%s: now and after, power included, as a match has them', (b) => {
    const r = rig(), last = milestones(b).at(-1)!.at;
    r.save.meta.build[at(b)] = last - 1;
    const p = r.open('city.building', b), [now, then] = [gainOf(b, last - 1), gainOf(b, last)];
    const want: Array<[string, string, string]> = [
      [M('ui.power'), String(r.hub.power()), String(r.hub.power(r.city.raised(b)))],
      [WORDS[b].level(), percent(Math.round(now.level)), percent(Math.round(then.level))],
      [WORDS[b].step(), stepText(b, now.step), stepText(b, then.step)],
    ];
    expect(rows(p.body)).toHaveLength(3);
    want.forEach(([label, was, will], i) => {
      expect(rows(p.body)[i]).toContain(label);
      expect(rows(p.body)[i]).toContain(was);
      expect(rows(p.body)[i]!.endsWith(will)).toBe(true);
    });
    expect(r.save.meta.build[at(b)]).toBe(last - 1);
  });

  it.each(BUILDINGS)('%s: no level promises a share that no match plays', (b) => {
    const r = rig(), p = r.open('city.building', b), line = () => p.body.querySelector('.m-city-note')!.textContent;
    for (let lv = 1; lv <= BUILD_LV_MAX; lv++) {
      r.save.meta.build[at(b)] = lv;
      r.hub.wallet.grant([{ k: 'plans', n: 1 }], 'test');
      const next = r.city.nextPlayed(b), raises = next?.at === lv + 1;
      // nothing after a dot but the "Lv." of the line itself
      expect(rows(p.body)[1]).not.toMatch(/\d[.,]\d/);
      expect([lv, p.body.querySelectorAll('.m-cmpRow')[1]!.querySelector('.m-arrow') !== null]).toEqual([lv, raises]);
      if (Number.isInteger(each(b))) expect(line()).toContain(percent(each(b)));
      else if (next) expect(line()).toBe(M('city.then', { lv: M('ui.lv', { n: next.at }), what: WORDS[b].level(), n: percent(next.percent) }));
      else expect(line()).toBe('');
    }
  });

  it('lists the milestones: those reached ticked, the next one marked', () => {
    const r = rig(), miles = milestones('mine');
    r.save.meta.build[at('mine')] = miles[1]!.at;
    const list = r.open('city.building', 'mine').body.querySelectorAll('.m-city-mile');
    expect(list.map((x) => !x.querySelector('.m-mark')!.classList.contains('off'))).toEqual([true, true, false]);
    expect(list.map((x) => x.classList.contains('next'))).toEqual([false, false, true]);
    miles.forEach((m, i) => expect(list[i]!.textContent).toContain(stepText('mine', m.value)));
  });

  it('goes up on a tap: paid, written, and the same button for the next level', () => {
    const r = rig(), p = r.open('city.building', 'barracks'), button = p.foot.querySelector('button')!;
    give(r, 'barracks');
    expect(button.querySelector('.m-dot:not(.off)')).not.toBeNull();
    button.click();
    expect([r.save.meta.build[at('barracks')], r.save.meta.plans, r.save.meta.crowns, r.writes]).toEqual([2, 0, 0, 2]);
    expect(p.sound).toHaveBeenCalledWith('build');
    expect(p.foot.querySelector('button')).toBe(button);
    expect(button.querySelector('.m-dot:not(.off)')).toBeNull();
    expect(rows(p.body)[1]).toContain(percent(r.city.played('barracks')));
    expect(p.body.querySelector('.m-prog')!.textContent).toContain(`0/${E.plans[1]}`);
  });

  it('says how much of what is missing, both when both are', () => {
    const r = rig(), p = r.open('city.building', 'castle'), button = p.foot.querySelector('button')!;
    const said = () => p.toast.mock.calls.splice(0).map(([text, icon]) => [icon, text]);
    const plans = (n: number) => ['rw_plans', M('city.short', { name: M('ui.good.plans'), n })], crowns = (n: number) => ['rw_crowns', M('city.short', { name: M('ui.good.crowns'), n })];
    button.click();
    expect(said()).toEqual([plans(E.plans[0]), crowns(E.crowns[0])]);
    give(r, 'castle', { plans: 2 });
    button.click();
    expect(said()).toEqual([plans(2)]);
    give(r, 'castle', { crowns: 7 });
    button.click();
    expect(said()).toEqual([crowns(7)]);
    expect(r.save.meta.build[at('castle')]).toBe(1);
    expect(p.sound).toHaveBeenLastCalledWith('error');
  });

  it.each(BUILDINGS)('%s is done at the top: no price, nothing to compare, every milestone there', (b) => {
    const r = rig();
    r.save.meta.build[at(b)] = BUILD_LV_MAX;
    const p = r.open('city.building', b), button = p.foot.querySelector('button')!;
    expect(p.body.querySelector('.m-city-plans')!.classList.contains('hidden')).toBe(true);
    expect([button.disabled, button.querySelector('.m-price'), p.body.querySelector('.m-arrow')]).toEqual([true, null, null]);
    expect(p.body.querySelectorAll('.m-city-mile .m-mark').some((x) => x.classList.contains('off'))).toBe(false);
  });

  it('says of the mine alone that it works while the player is away, and only when it does', () => {
    const away = (level: number, b: Building) => rig({ level }).open('city.building', b).body.querySelectorAll('.m-city-note')[1]!.textContent;
    expect([away(1, 'mine'), away(0, 'mine'), away(1, 'castle')]).toEqual([M('city.away'), '', '']);
  });

  it('tells where the plans come from', () => {
    const r = rig(), p = r.open('city.building', 'castle');
    r.save.meta.plans = 6;
    p.body.querySelector('.m-city-plans button')!.click();
    expect(p.info).toHaveBeenCalledWith(expect.objectContaining({ icon: 'rw_plans', text: M('city.source'), owned: 6 }));
  });

  it('opens on an empty save, an old one and a broken one', () => {
    const broken = stored({ tutorialDone: true, meta: { build: [99, 'x', -3, null], plans: NaN, crowns: 'many' } });
    for (const save of [freshSave(), stored({ tutorialDone: true, wins: 40 }), broken]) {
      const r = rig({ save, level: 1 });
      expect(cards(r.open('city').body).map((c) => c.textContent).join()).not.toMatch(/NaN|undefined/);
      for (const b of BUILDINGS) expect(r.open('city.building', b).body.textContent).not.toMatch(/NaN|undefined/);
    }
  });
});

describe('the building in the picture', () => {
  it('is the board\'s own; the barracks is the one the player starts with', () => {
    expect((['castle', 'mine', 'tower'] as const).map((b) => frameOf(b, 1))).toEqual(['base_blue', 'mine_blue', 'tower_blue']);
    for (let lv = 1; lv <= BUILD_LV_MAX; lv++) expect(frameOf('barracks', lv)).toBe(`barracks${Math.max(0, gainOf('barracks', lv).step) + 1}_blue`);
  });

  it('a barracks milestone is named by its rarity', () => {
    for (const { value } of milestones('barracks')) expect(stepText('barracks', value)).toBe(rarityName(value as Rarity));
  });
});

describe('what the city gets next', () => {
  const next = (body: FakeNode) => body.querySelectorAll('.m-lockNext').filter((x) => !x.classList.contains('hidden'));
  it('is one grey card with its level, below what is open, and a tap says what it is for', () => {
    const save = freshSave();
    save.tutorialDone = true;
    save.stages = [1, 1, 1];
    const { body, info } = rig({ save }).open('city'), [card, ...more] = next(body);
    expect(more).toEqual([]);
    expect(card!.classList.contains('locked')).toBe(true);
    expect(card!.textContent).toMatch(new RegExp(`${M('ui.sys.talent')}|${M('ui.sys.skins')}`));
    expect(body.querySelector('.m-city-more')!.children.at(-1)).toBe(card);
    card!.click();
    expect(info).toHaveBeenCalledWith(expect.objectContaining({ text: expect.stringMatching(/\w+/), source: expect.stringMatching(/\d/) }));
  });

  it('is gone once everything is open', () => {
    expect(next(rig().open('city').body)).toEqual([]);
  });
});
