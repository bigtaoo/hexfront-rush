// The talents' panel, on a small DOM (ui/test/fakeDom.ts) over a real hub.

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeDom, node } from '../ui/test/fakeDom';
import type { FakeNode } from '../ui/test/fakeNode';
import { metaRig, type RigOptions } from '../../../test/metaRig';
import { TALENT_ECONOMY as E } from '../core/economy/talent';
import type { MetaDeps } from '../core/metaDeps';
import { TALENT_NODES } from '../core/metaState';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { M, metaLang } from '../ui/MetaLang';
import { PanelBook } from '../ui/PanelBook';
import { lineName, nodeFaces, nodeName, nodeValue, nodeWhose } from './nodeWords';
import panels from './panels';
import { TalentEntry } from './TalentEntry';
import { TalentSystem } from './talent';
import { SPOTS } from './talentTree';

beforeAll(() => metaLang.load());
beforeEach(() => void fakeDom());
afterEach(() => vi.unstubAllGlobals());

/** An open panel over a commander with `points` to spend. */
function rig(points = 59, o: RigOptions = {}) {
  const r = metaRig({ ...o, makers: { talent: (h) => new TalentSystem(h) } });
  const talent = r.hub.registry.get('talent');
  vi.spyOn(talent, 'budget').mockReturnValue(points);
  let yes = true;
  const said = { confirm: vi.fn(async () => yes), sound: vi.fn(), toast: vi.fn() };
  const show = (arg?: unknown) => {
    const body = node(document.createElement('div')), foot = node(document.createElement('div')), head = node(document.createElement('div'));
    const panel = panels({ hub: r.hub } as unknown as MetaDeps).talent!() as MetaPanel;
    panel.build({ id: 'talent', body, foot, head, alive: true, close: vi.fn(), ...said } as unknown as PanelCtx, arg);
    return { body, foot, head, panel };
  };
  return Object.assign(r, { talent, show, ...said, answer: (v: boolean) => void (yes = v) });
}
const tiles = (body: FakeNode): FakeNode[] => body.querySelectorAll('.m-talent-node');
const having = (body: FakeNode, cls: string): number[] => tiles(body).flatMap((t, i) => (t.classList.contains(cls) ? [i] : []));
const buttons = (body: FakeNode) => {
  const [back, many, one] = body.querySelectorAll('.mbtn') as unknown as Array<FakeNode & { disabled: boolean }>;
  return { back: back!, many: many!, one: one! };
};
const rows = (body: FakeNode): string[] => body.querySelectorAll('.m-cmpRow').map((x) => x.textContent);
/** What is under the node, the clock in it as a mark. */
const late = (): string => M('talent.later', { t: '#' }), clocked = (s: string): string => s.replace(/\d+(:\d\d)+/, '#');
const hint = (body: FakeNode): string => clocked(body.querySelector('.m-talent-hint')!.textContent);

describe('the talents\' panel', () => {
  it('is found by the shell', () => {
    expect(PanelBook.found({ hub: rig().hub } as unknown as MetaDeps).has('talent')).toBe(true);
  });

  it('shows thirty nodes, the open ones apart from the locked', () => {
    const { body } = rig().show();
    expect(tiles(body)).toHaveLength(TALENT_NODES);
    expect(having(body, 'ready')).toEqual([0, 1, 10, 11, 20, 21]);
    expect(having(body, 'shut')).toHaveLength(TALENT_NODES - 6);
    expect(having(body, 'on')).toEqual([0]);
    expect(body.querySelectorAll('.m-talent-gate').map((g) => g.textContent).slice(0, 4)).toEqual(E.gates.slice(1).map(String));
  });

  it('a tap chooses and spends nothing; the button spends, and what it says comes true', () => {
    const r = rig(), { body } = r.show();
    tiles(body)[10]!.click();
    expect(having(body, 'on')).toEqual([10]);
    expect(r.talent.free()).toBe(59);
    const said = r.talent.powerWith(10, 1);
    expect(rows(body)[0]).toContain(nodeValue(SPOTS[10]!, 1));
    expect(rows(body)[1]).toContain(String(said));
    buttons(body).one.click();
    expect(r.talent.points()[10]).toBe(1);
    expect(r.hub.power()).toBe(said);
    expect(having(body, 'has')).toEqual([10]);
  });

  it('the second button fills the node, and goes when it would do no more than the first', () => {
    const r = rig(4), { body } = r.show(0);
    expect(buttons(body).many.textContent).toContain('+4');
    buttons(body).one.click();
    expect(buttons(body).many.textContent).toContain('+3');
    buttons(body).many.click();
    expect(r.talent.points()[0]).toBe(4);
    expect(buttons(body).many.classList.contains('gone')).toBe(true);
    expect(buttons(body).one.disabled).toBe(true);
    expect(hint(body)).toBe(M('talent.none'));
  });

  it('opens the next tier when the line has the points for it', () => {
    const r = rig(), { body } = r.show(0);
    r.talent.raise(0, 3);
    tiles(body)[2]!.click();
    expect(hint(body)).toBe(M('talent.shut', { n: 2 }));
    expect(buttons(body).one.disabled).toBe(true);
    expect(rows(body)[1]).toContain(String(r.talent.powerWith(2, 1)));
    r.talent.raise(1, 2);
    expect(having(body, 'ready')).toEqual(expect.arrayContaining([2, 3]));
    expect(hint(body)).toBe('');
    expect(buttons(body).one.disabled).toBe(false);
  });

  it('says of a node that pays outside the matches that new points wait for the next day', () => {
    const r = rig(), { body } = r.show(20);
    expect(hint(body)).toBe(late());
    buttons(body).many.click(); // full, and none of it counts yet
    expect(hint(body)).toBe(late());
    tiles(body)[21]!.click(); // gold at the start goes into the match: at once
    expect(hint(body)).toBe('');
    r.at += 86400000;
    tiles(body)[20]!.click();
    expect(hint(body)).toBe('');
  });

  it('says it of points put back where they were this morning as well', () => {
    const r = rig();
    r.save.meta.talent[20] = 2;
    const { body } = r.show(20);
    expect(hint(body)).toBe(late()); // a third would be a new one
    r.talent.reset();
    expect(hint(body)).toBe(late());
    buttons(body).one.click();
    expect(hint(body)).toBe(late());
  });

  it('a full node says so and compares nothing', () => {
    const r = rig(), { body } = r.show(0);
    r.talent.raise(0, 5);
    expect(having(body, 'max')).toEqual([0]);
    expect(buttons(body).one.textContent).toBe(M('ui.max'));
    expect(body.querySelectorAll('.m-arrow')).toHaveLength(0);
  });

  it('asks before it takes the points back', async () => {
    const r = rig(), { body } = r.show(0);
    expect(buttons(body).back.disabled).toBe(true);
    r.talent.raise(0, 5);
    r.answer(false);
    buttons(body).back.click();
    await vi.waitFor(() => expect(r.confirm).toHaveBeenCalledTimes(1));
    await Promise.resolve();
    expect(r.talent.free()).toBe(54);
    // only points that pay outside the matches are missed until tomorrow
    const asked = (): string => (r.confirm.mock.calls.at(-1) as unknown as [{ text: string }])[0].text;
    expect(asked()).not.toContain(M('talent.askLate'));
    r.save.meta.talent[20] = 1;
    buttons(body).back.click();
    await vi.waitFor(() => expect(asked()).toContain(M('talent.askLate')));
    r.answer(true);
    await vi.waitFor(() => {
      buttons(body).back.click();
      expect(r.talent.free()).toBe(59);
    });
    expect(having(body, 'has')).toEqual([]);
  });

  it('opens at the deepest node that takes a point, in the line that holds the most', () => {
    const r = rig();
    r.talent.raise(10, 5);
    r.talent.raise(12, 1);
    expect(having(r.show().body, 'on')).toEqual([12]);
    expect(having(r.show(25).body, 'on')).toEqual([25]);
    expect(having(r.show('nonsense').body, 'on')).toEqual([12]);
  });

  it('keeps the chosen node when it is built anew, and stops following when it goes', () => {
    const r = rig(), { panel, body, foot, head } = r.show();
    tiles(body)[21]!.click();
    panel.drop!();
    r.talent.raise(21);
    expect(having(body, 'has')).toEqual([]);
    const again = node(document.createElement('div'));
    panel.build({ id: 'talent', body: again, foot, head, alive: true } as unknown as PanelCtx);
    expect(having(again, 'on')).toEqual([21]);
  });

  it('takes nothing while the system is off', () => {
    const { body } = rig(59, { level: 0 }).show();
    expect(having(body, 'ready')).toEqual([]);
    expect(buttons(body).one.disabled).toBe(true);
  });
});

describe('the way in from the city\'s page', () => {
  const entry = (r: ReturnType<typeof rig>) => {
    const tap = vi.fn(), card = new TalentEntry(r.hub, tap), at = node(card.el);
    return { card, at, tap, dot: () => at.querySelector('.m-dot') !== null };
  };

  it('says how many points wait, with a dot, and leads to the panel', () => {
    const e = entry(rig(4));
    expect([e.at.textContent.includes(M('talent.free')), e.at.querySelector('.m-right')!.textContent, e.dot()]).toEqual([true, '4', true]);
    e.at.click();
    expect(e.tap).toHaveBeenCalledTimes(1);
  });

  it('all spent, says where they went, without a dot', () => {
    const r = rig(4), e = entry(r);
    r.talent.raise(0, 3);
    r.talent.raise(20, 1);
    e.card.draw();
    expect([e.at.textContent.includes(`${lineName(0)} 3\u00a0· ${lineName(2)} 1`), e.at.querySelector('.m-right'), e.dot()]).toEqual([true, null, false]);
  });

  it('is not there before the talents are open', () => {
    const r = rig();
    vi.spyOn(r.hub.gate, 'open').mockReturnValue(false);
    expect(entry(r).at.classList.contains('hidden')).toBe(true);
  });
});

describe('the words of a node', () => {
  it('every node has a name, a value and a picture in the words that are there', () => {
    for (const s of SPOTS) {
      for (const said of [nodeName(s), nodeWhose(s), nodeValue(s, 5)]) expect(said, `node ${s.at}`).not.toMatch(/talent\.|undefined|\{/);
      expect(nodeName(s)).not.toBe('');
      expect(nodeFaces(s).length).toBeGreaterThan(0);
    }
  });

  it('no two nodes of a line read alike but where one is the other again, further down', () => {
    const line = (l: number) => SPOTS.filter((s) => s.line === l).map((s) => `${nodeName(s)}|${nodeWhose(s)}`);
    expect(new Set(line(0)).size).toBe(10);
    expect(new Set(line(1)).size).toBe(9); // the watchtowers twice
  });
});
