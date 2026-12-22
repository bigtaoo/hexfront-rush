// The breakthroughs: what they ask for and in which order, that paying and having are one write, what the
// cards left over become, and what classes and breakthroughs put into the loadout.

import { describe, expect, it } from 'vitest';
import { UNIT_KEYS } from '../../../sim/rules';
import { grownSave, metaRig } from '../../../test/metaRig';
import { SAVE_KEY, freshSave, loadSave } from '../../save';
import { ASCEND_ECONOMY as E } from '../core/economy/ascend';
import { COUNT_MAX } from '../core/fields';
import { AscendSystem, TIERS } from './ascend';
import { CLASS_IDS, classOf, membersOf } from './classes';

const OGRE = UNIT_KEYS.indexOf('ogre'), HEALER = UNIT_KEYS.indexOf('healer');

function rig(o: Parameters<typeof metaRig>[0] = {}) {
  const r = metaRig({ ...o, makers: { ascend: (h) => new AscendSystem(h) } });
  return Object.assign(r, { ascend: r.hub.registry.get('ascend') });
}
/** A rig whose player has made `n` breakthroughs with the ogre and holds just what the next asks for. */
function paidUp(n = 0) {
  const r = rig(), { meta } = r.save;
  meta.ascend[OGRE] = AscendSystem.bits(n);
  meta.unitLv[OGRE] = E.at[n] ?? 15;
  meta.breakcards[OGRE] = E.cards[n] ?? 0;
  meta.crowns = E.crowns[n] ?? 0;
  return r;
}
/** A save as it is read back from a device. */
const stored = (raw: unknown) => loadSave({ getItem: (k: string) => (k === SAVE_KEY ? JSON.stringify(raw) : null), setItem: () => undefined });

describe('the tables', () => {
  it('have a row for every breakthrough, each dearer and later than the one before', () => {
    for (const row of [E.at, E.pct, E.cards, E.crowns]) {
      expect(row).toHaveLength(TIERS);
      row.forEach((n, i) => expect(n).toBeGreaterThan(i ? row[i - 1]! : 0));
    }
  });

  it('put every troop into exactly one class', () => {
    expect(CLASS_IDS.flatMap(membersOf).sort((a, b) => a - b)).toEqual(UNIT_KEYS.map((_, u) => u));
    UNIT_KEYS.forEach((_, u) => expect(membersOf(classOf(u))).toContain(u));
  });
});

describe('a breakthrough', () => {
  it('takes the cards and the crowns and opens the tier, in one write', () => {
    for (let n = 0; n < TIERS; n++) {
      const r = paidUp(n), said = r.hear('ascended'), { meta } = r.save;
      meta.crowns += 7;
      expect(r.ascend.ascend(OGRE)).toBe(true);
      expect([meta.ascend[OGRE], meta.breakcards[OGRE], meta.crowns, r.writes]).toEqual([2 ** (n + 1) - 1, 0, 7, 1]);
      const disk = (JSON.parse(r.disk) as typeof r.save).meta;
      expect([disk.ascend[OGRE], disk.breakcards[OGRE], disk.crowns]).toEqual([2 ** (n + 1) - 1, 0, 7]);
      expect(said).toEqual([{ unit: OGRE, tier: n + 1 }]);
      expect(r.sent.at(-1)).toEqual(['ascend', { unit: OGRE, tier: n + 1 }]);
    }
  });

  it('cannot be had without the level, a card or a crown, and then changes nothing', () => {
    const lacks = [
      (r: ReturnType<typeof rig>) => void r.save.meta.unitLv[OGRE]!--,
      (r: ReturnType<typeof rig>) => void r.save.meta.breakcards[OGRE]!--,
      (r: ReturnType<typeof rig>) => void r.save.meta.crowns--,
    ];
    for (let n = 0; n < TIERS; n++) {
      for (const lack of lacks) {
        const r = paidUp(n);
        lack(r);
        const was = JSON.stringify(r.save.meta);
        expect([r.ascend.ready(OGRE), r.ascend.ascend(OGRE), r.writes, r.sent]).toEqual([false, false, 0, []]);
        expect(JSON.stringify(r.save.meta)).toBe(was);
      }
    }
  });

  it('goes tier by tier, whatever the level, and ends after the third', () => {
    const r = rig(), { meta } = r.save;
    meta.unitLv[OGRE] = 20;
    meta.breakcards[OGRE] = 7;
    meta.crowns = E.crowns.reduce((a, b) => a + b, 0);
    expect([1, 2, 3, 4].map(() => [r.ascend.ascend(OGRE), meta.ascend[OGRE]])).toEqual([[true, 1], [true, 3], [true, 7], [false, 7]]);
    expect([meta.breakcards[OGRE], meta.crowns]).toEqual([0, 0]);
    expect(r.ascend.next(OGRE)).toBeNull();
  });

  it('takes the troop\'s own cards only', () => {
    const r = paidUp();
    r.save.meta.breakcards[OGRE] = 0;
    r.save.meta.breakcards[HEALER] = 9;
    expect(r.ascend.ascend(OGRE)).toBe(false);
  });

  it('is nothing for a troop there is not', () => {
    const r = rig();
    for (const u of [-1, 10, 1.5, NaN]) expect([r.ascend.next(u), r.ascend.ready(u), r.ascend.spare(u), r.ascend.ascend(u)]).toEqual([null, false, 0, false]);
  });

  it('is not to be had before phase 4 or below its commander level', () => {
    for (const r of [rig({ level: 3, save: grownSave() }), rig({ save: freshSave() })]) {
      if (r.hub.gate.open('ascend')) continue;
      r.save.meta.unitLv[OGRE] = 5;
      r.save.meta.breakcards[OGRE] = 1;
      r.save.meta.crowns = 9999;
      expect([r.ascend.ascend(OGRE), r.save.meta.ascend[OGRE], r.writes]).toEqual([false, 0, 0]);
    }
    expect(rig({ level: 3, save: grownSave() }).hub.gate.open('ascend')).toBe(false);
  });
});

describe('a save from elsewhere', () => {
  it('counts a tier only with those under it', () => {
    const r = rig();
    for (const [bits, n] of [[0, 0], [1, 1], [2, 0], [3, 2], [4, 0], [5, 1], [6, 0], [7, 3]] as const) {
      r.save.meta.ascend[OGRE] = bits;
      expect(r.ascend.done(OGRE)).toBe(n);
    }
  });

  it('is read whatever stands in it', () => {
    for (const ascend of [null, 'x', [], [NaN, -1, 1e9, '7', {}], { 0: 7 }, Array(30).fill(255)]) {
      const save = stored({ ...grownSave(), meta: { ...grownSave().meta, ascend, breakcards: ascend, unitLv: ascend } }), r = rig({ save });
      UNIT_KEYS.forEach((_, u) => {
        const n = r.ascend.done(u);
        expect(Number.isInteger(n) && n >= 0 && n <= TIERS).toBe(true);
      });
      expect(r.ascend.dots(r.save)).toBeGreaterThanOrEqual(0);
      expect(Object.values(r.hub.loadout.compile(r.save, 'quick')).flat().every((x) => Number.isFinite(x))).toBe(true);
    }
  });
});

describe('cards nobody needs any more', () => {
  it('turn into crowns with the last breakthrough: no written save has the one without the other', () => {
    const r = paidUp(2), disks: string[] = [];
    Object.defineProperty(r, 'disk', { set: (text: string) => void disks.push(text) });
    r.save.meta.breakcards[OGRE]! += 3;
    expect(r.ascend.ascend(OGRE)).toBe(true);
    expect(disks.length).toBeGreaterThan(0);
    for (const text of disks) {
      const { meta } = JSON.parse(text) as typeof r.save;
      expect([meta.ascend[OGRE], meta.breakcards[OGRE], meta.crowns]).toEqual([7, 0, 3 * E.spare]);
    }
  });

  it('arrive as crowns from then on, and as cards until then', () => {
    const r = paidUp(2), card = { k: 'breakcard' as const, id: OGRE, n: 2 };
    expect(r.ascend.arrives(r.save, card)).toEqual(card);
    r.save.meta.ascend[OGRE] = 7;
    expect(r.ascend.arrives(r.save, card)).toEqual({ k: 'crowns', n: 2 * E.spare });
    expect(r.ascend.arrives(r.save, { ...card, id: HEALER })).toEqual({ ...card, id: HEALER });
    expect(r.ascend.arrives(r.save, { ...card, n: COUNT_MAX })).toEqual({ k: 'crowns', n: COUNT_MAX });
    expect(r.ascend.arrives(r.save, { k: 'card', id: OGRE, n: 2 })).toEqual({ k: 'card', id: OGRE, n: 2 });
  });

  it('do so through the wallet too', () => {
    const r = paidUp(3), was = r.save.meta.crowns;
    r.hub.wallet.grant({ k: 'breakcard', id: OGRE, n: 2 }, 'test');
    expect([r.save.meta.breakcards[OGRE], r.save.meta.crowns - was]).toEqual([0, 2 * E.spare]);
  });
});

describe('the class bonus', () => {
  it('comes when the last of a class is there, and takes the highest step', () => {
    const r = rig(), { unitLv } = r.save.meta;
    for (const c of CLASS_IDS) {
      const all = membersOf(c);
      E.at.forEach((at, i) => {
        for (const u of all) unitLv[u] = at;
        unitLv[all[0]!] = at - 1;
        expect(r.ascend.classState(c)).toEqual({ pct: E.pct[i - 1] ?? 0, next: { at, pct: E.pct[i], have: all.length - 1 }, of: all.length });
        unitLv[all[0]!] = at;
        expect(r.ascend.classState(c).pct).toBe(E.pct[i]);
      });
      expect(r.ascend.classState(c).next).toBeNull();
    }
  });

  it('goes to its own class, hp and damage alike, on top of the other percentages', () => {
    const r = rig({ save: grownSave() }), { unitLv } = r.save.meta;
    const alone = metaRig({ save: r.save, makers: { ascend: () => ({ id: 'ascend' }) } });
    for (const u of membersOf('heavy')) unitLv[u] = 5;
    const own = alone.hub.loadout.compile(r.save, 'quick'), all = r.hub.loadout.compile(r.save, 'quick');
    UNIT_KEYS.forEach((_, u) => {
      const add = classOf(u) === 'heavy' ? E.pct[0] : 0;
      expect([all.unitHp![u]! - own.unitHp![u]!, all.unitAtk![u]! - own.unitAtk![u]!]).toEqual([add, add]);
    });
  });

  it('is nothing where the troops\' levels are nothing yet', () => {
    const r = rig({ save: grownSave() });
    r.save.meta.unitLv.fill(15);
    r.save.tutorialDone = false;
    expect(r.hub.loadout.compile(r.save, 'quick')).toEqual({});
  });
});

describe('the red dot', () => {
  it('counts the troops that can break through, and is gone after', () => {
    const r = paidUp();
    expect(r.ascend.dots(r.save)).toBe(1);
    r.ascend.ascend(OGRE);
    expect(r.ascend.dots(r.save)).toBe(0);
  });

  it('reads the save it is given', () => {
    const r = rig(), other = paidUp().save;
    expect([r.ascend.dots(other), r.ascend.dots(r.save)]).toEqual([1, 0]);
  });
});
