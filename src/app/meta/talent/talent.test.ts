// The talents: the tree's rules, what a damaged save comes to, putting points in and taking them
// back, what each node gives; and that nothing of it is there while the system is not open.

import { describe, expect, it } from 'vitest';
import { UNIT_KEYS } from '../../../sim/rules';
import { DAY, grownSave, metaRig } from '../../../test/metaRig';
import { freshSave, loadSave, SAVE_KEY, type Save } from '../../save';
import { COMMANDER_MAX, xpAt } from '../core/economy/commander';
import { POWER } from '../core/economy/power';
import { TALENT_ECONOMY as E, type TalentDoes, type TalentNode } from '../core/economy/talent';
import { LoadoutDraft } from '../core/loadoutDraft';
import { TALENT_NODES } from '../core/metaState';
import { freshPerks } from '../core/perks';
import { Power } from '../core/power';
import { SYSTEM_LEVEL } from '../core/systems';
import { TalentSystem } from './talent';
import { LINES, SPOTS, TalentTree, TIERS } from './talentTree';

const total = (a: readonly number[]) => a.reduce((x, y) => x + y, 0);
const none = () => new Array<number>(TALENT_NODES).fill(0);

function rig(o: Parameters<typeof metaRig>[0] & { lv?: number } = {}) {
  const save = o.save ?? grownSave();
  if (o.lv) save.meta.xp = xpAt(o.lv);
  const r = metaRig({ ...o, save, makers: { talent: (h) => new TalentSystem(h) } });
  return Object.assign(r, { talent: r.hub.registry.get('talent') as TalentSystem });
}

/** Points put into line `l` from the top down until they run out. */
function down(l: number, points: number): number[] {
  const out = none();
  for (const s of SPOTS) {
    if (s.line !== l) continue;
    out[s.at] = Math.min(E.points, points);
    points -= out[s.at]!;
  }
  return out;
}

/** A generator of its own, so a failing case can be found again. */
function dice(seed: number) {
  let s = seed;
  return (n: number) => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    return Math.floor((s / 2 ** 32) * n);
  };
}

describe('the tree', () => {
  it('has thirty nodes, ten on each line, in the places the save keeps them', () => {
    expect([E.tree.length, SPOTS.length]).toEqual([LINES.length, TALENT_NODES]);
    for (const line of E.tree) expect(line.length).toBe(E.nodes);
    SPOTS.forEach((s, i) => expect([s.at, s.line]).toEqual([i, Math.floor(i / E.nodes)]));
  });

  it('can always be walked to its end: every gate is held by the tiers before it', () => {
    expect(E.gates[0]).toBe(0);
    E.gates.forEach((gate, tier) => {
      if (tier) expect(gate).toBeGreaterThan(E.gates[tier - 1]!);
      expect(gate).toBeLessThanOrEqual(tier * (E.nodes / TIERS) * E.points);
    });
  });

  it('lets a player to the end of one line and never of two', () => {
    const all = (COMMANDER_MAX - 1) * E.perLevel, end = E.gates[TIERS - 1]!;
    expect(all).toBeGreaterThanOrEqual(E.nodes * E.points);
    expect(all).toBeLessThan(2 * (end + 1));
  });

  it('gives whole percent for every point, so none of them is lost in the rounding of a setup', () => {
    for (const s of SPOTS) expect(Number.isInteger(s.each) && s.each > 0).toBe(true);
  });

  it('says of a point on average what the nodes say (the long simulation reads the averages)', () => {
    const say = (of?: TalentNode['of']) => (of ? total(of.map((k) => POWER.say[UNIT_KEYS.indexOf(k)]!)) / total(POWER.say) : 1);
    const mean = (l: number, does: TalentDoes, lines: number) =>
      (total(SPOTS.filter((s) => s.line === l && s.does === does).map((s) => s.each * say(s.of))) / E.nodes) * lines;
    const said = { attack: { raze: mean(0, 'raze', 2), unitAtk: mean(0, 'atk', 2) } };
    expect(E.attack.raze).toBeCloseTo(said.attack.raze, 2);
    expect(E.attack.unitAtk).toBeCloseTo(said.attack.unitAtk, 2);
    for (const [k, does] of [['castle', 'castle'], ['guard', 'guard'], ['tower', 'tower'], ['unitHp', 'hp']] as const)
      expect(E.defence[k], k).toBeCloseTo(mean(1, does, 3), 2);
    for (const k of ['gold', 'crowns', 'idle', 'income'] as const) expect(E.economy[k], k).toBeCloseTo(mean(2, k, 3), 2);
  });
});

describe('what counts of a save\'s points', () => {
  it('is all of them, where they were put in by the rules', () => {
    for (let l = 0; l < LINES.length; l++)
      for (let n = 0; n <= 50; n++) expect(TalentTree.settle(down(l, n), 59)).toEqual(down(l, n));
  });

  it('is within the budget and the gates whatever the save holds, and settling it again changes nothing', () => {
    const roll = dice(7);
    for (let i = 0; i < 4000; i++) {
      const raw = none().map(() => roll(9) - 2), budget = roll(70) - 3, got = TalentTree.settle(raw, budget);
      expect(total(got)).toBeLessThanOrEqual(Math.max(0, budget));
      got.forEach((lv, at) => {
        expect(lv >= 0 && lv <= E.points && lv <= Math.max(0, raw[at]!)).toBe(true);
        if (lv) expect(TalentTree.missing(got, at)).toBe(0);
      });
      expect(TalentTree.settle(got, budget)).toEqual(got);
    }
  });

  it('takes the points a level does not cover from the deepest tier first', () => {
    const full = down(0, 40); // four tiers of the attack
    expect(TalentTree.settle(full, 33)).toEqual(down(0, 33));
  });

  it('empties a node whose tier is not open, and leaves its points to be spent', () => {
    const save = grownSave();
    save.meta.talent[8] = 5;
    save.meta.talent[0] = 3;
    const { talent } = rig({ save, lv: 20 });
    expect(talent.points()).toEqual([3, ...none().slice(1)]);
    expect(talent.free()).toBe(16);
  });

  it('survives nonsense in the stored save', () => {
    for (const junk of ['x', null, 7, [], [9, -4, 2.5, 'a', null, 1e9], new Array(99).fill(5), { 0: 5 }]) {
      const stored = JSON.parse(JSON.stringify(grownSave())) as { meta: { talent: unknown } };
      stored.meta.talent = junk;
      const save = loadSave({ getItem: (k: string) => (k === SAVE_KEY ? JSON.stringify(stored) : null) } as Storage);
      const { talent, hub } = rig({ save });
      const points = talent.points();
      expect(points.length).toBe(TALENT_NODES);
      expect(total(points) + talent.free()).toBe(talent.budget());
      expect(talent.free()).toBeGreaterThanOrEqual(0);
      expect(hub.power()).toBeGreaterThan(0);
      if (talent.free()) expect(SPOTS.some((s) => talent.raise(s.at))).toBe(true);
      expect(total(talent.points())).toBeLessThanOrEqual(talent.budget());
    }
  });
});

describe('points', () => {
  it('come from the commander\'s level, one each after the first', () => {
    for (const lv of [10, 20, COMMANDER_MAX]) expect(rig({ lv }).talent.free()).toBe(lv - 1);
  });

  it('go into a node in one write, are said and told', () => {
    const r = rig({ lv: 10 }), said = r.hear('talentUp');
    expect(r.talent.raise(0)).toBe(true);
    expect([r.save.meta.talent[0], r.talent.free(), r.writes]).toEqual([1, 8, 1]);
    expect((JSON.parse(r.disk) as Save).meta.talent[0]).toBe(1);
    expect(said).toEqual([{ node: 0, lv: 1 }]);
    expect(r.sent).toEqual([['talent_up', { node: 0, lv: 1, left: 8 }]]);
  });

  it('fill a node at once, and no further than it holds or the player has', () => {
    const r = rig({ lv: 10 });
    expect(r.talent.raise(0, 99)).toBe(true);
    expect(r.talent.raise(1, 99)).toBe(true);
    expect([r.save.meta.talent[0], r.save.meta.talent[1], r.talent.free(), r.writes]).toEqual([5, 4, 0, 2]);
    expect(r.talent.raise(1)).toBe(false);
    expect(r.writes).toBe(2);
  });

  it.each([['a tier that is not open', 2, 1], ['a node there is none of', 30, 1], ['none', 0, 0], ['less than none', 0, -2], ['not a number', 0, NaN]])('do not go in: %s', (_, at, n) => {
    const r = rig({ lv: 10 }), was = JSON.stringify(r.save);
    expect(r.talent.raise(at, n)).toBe(false);
    expect([JSON.stringify(r.save), r.writes, r.sent]).toEqual([was, 0, []]);
  });

  it('open the next tier once the line holds enough of them, and only on that line', () => {
    const r = rig({ lv: 10 });
    r.talent.raise(0, 4);
    expect([r.talent.room(2), TalentTree.missing(r.talent.points(), 2)]).toEqual([0, 1]);
    r.talent.raise(1);
    expect(r.talent.room(2)).toBe(4);
    expect(r.talent.room(12)).toBe(0);
  });

  it('put a damaged row right as they are written', () => {
    const save = grownSave();
    save.meta.talent[29] = 5;
    const r = rig({ save, lv: 10 });
    r.talent.raise(0);
    expect(r.save.meta.talent).toEqual([1, ...none().slice(1)]);
  });
});

describe('starting over', () => {
  it('brings every point back for nothing, in one write', () => {
    const r = rig({ lv: 20 }), said = r.hear('talentReset');
    r.save.meta.talent = down(1, 17);
    const { crowns, gems } = r.save.meta;
    expect(r.talent.reset()).toBe(true);
    expect([r.save.meta.talent, r.talent.free(), r.writes]).toEqual([none(), 19, 1]);
    expect([r.save.meta.crowns, r.save.meta.gems]).toEqual([crowns, gems]);
    expect(said).toEqual([{ points: 17 }]);
    expect(r.sent).toEqual([['talent_reset', { points: 17 }]]);
  });

  it('is nothing with nothing spent', () => {
    const r = rig({ lv: 20 });
    expect([r.talent.reset(), r.writes, r.sent]).toEqual([false, 0, []]);
  });
});

describe('what pays outside a match counts from the next day on', () => {
  /** An economy line of 25 points: 3% x 5 crowns, 2% x 5 and an hour x 5 for the cart, 3% x 5 crowns. */
  const paid = (r: ReturnType<typeof rig>) => r.hub.perks();
  const rich = (at?: number) => {
    const r = rig({ lv: 26, at });
    r.save.meta.talent = down(2, 25);
    return r;
  };

  it('an old save, and any at the first look of a day, has all it stands with', () => {
    const r = rich();
    expect(r.save.meta.talentDay.day).toBe(-1);
    const full = paid(r);
    expect(full).toMatchObject({ crowns: 30, idle: 10, idleHours: 5 });
    r.at += DAY;
    r.hub.clock.moment();
    expect(paid(r)).toEqual(full);
    expect(r.writes).toBe(0);
  });

  it('points moved into it pay nothing today and all of it tomorrow, with no timer', () => {
    const r = rig({ lv: 26 });
    r.save.meta.talent = down(0, 25);
    r.hub.clock.moment();
    expect(r.talent.reset()).toBe(true);
    for (const at of [20, 21, 22, 23, 24]) expect(r.talent.raise(at, 5)).toBe(true);
    expect(paid(r)).toEqual(freshPerks());
    r.at += DAY / 2 - 1; // noon to the last moment of the day
    r.hub.clock.moment();
    expect(paid(r)).toEqual(freshPerks());
    r.at += 1;
    r.hub.clock.moment();
    expect(paid(r)).toMatchObject({ crowns: 30, idle: 10, idleHours: 5 });
  });

  it('points taken out stop paying at once, and pay again from the next day when they come back', () => {
    const r = rich(), full = paid(r);
    r.talent.reset();
    expect(paid(r)).toEqual(freshPerks());
    r.talent.raise(20, 3);
    expect([paid(r).crowns, r.talent.late(20), r.talent.waits(20)]).toEqual([0, 3, true]);
    for (const at of [20, 21, 22, 23, 24]) r.talent.raise(at, 5);
    expect(paid(r)).toEqual(freshPerks());
    r.at += DAY;
    r.hub.clock.moment();
    expect(paid(r)).toEqual(full);
  });

  it('a day pays by the least each node held in it, however often the points are moved', () => {
    const r = rich();
    r.talent.reset();
    r.talent.raise(0, 5); // the attack, for a fight
    r.talent.reset();
    for (const at of [20, 21, 22, 23, 24]) r.talent.raise(at, 5);
    expect(paid(r)).toEqual(freshPerks());
    // points put in on top take nothing from what stood there in the morning
    const s = rig({ lv: 26 });
    s.save.meta.talent[20] = 2;
    s.talent.raise(20, 3);
    expect([paid(s).crowns, s.talent.late(20)]).toEqual([6, 3]);
  });

  it('a new player\'s first points wait for the next day too', () => {
    const r = rig({ lv: 10 });
    r.talent.raise(20, 2);
    expect([paid(r).crowns, r.talent.late(20)]).toEqual([0, 2]);
    r.at += DAY;
    r.hub.clock.moment();
    expect([paid(r).crowns, r.talent.late(20)]).toEqual([6, 0]);
    r.talent.raise(20, 1); // the next day's own points wait again, the ones of yesterday do not
    expect([paid(r).crowns, r.talent.late(20)]).toEqual([6, 1]);
  });

  it('what goes into a match counts at once', () => {
    const r = rig({ lv: 10 });
    r.talent.raise(21, 5); // gold at the start
    const draft = new LoadoutDraft();
    r.talent.contribute(r.save, draft);
    expect(draft.side().gold).toBeGreaterThan(0);
    expect(r.talent.late(21)).toBe(0);
  });

  it('is asked of another save without a word written into it', () => {
    const r = rich(), other = rich(r.at).save;
    other.meta.clock.day = other.meta.talentDay.day = 20000;
    const was = JSON.stringify(other), perks = freshPerks();
    r.talent.perks(other, perks);
    expect([perks.crowns, JSON.stringify(other)]).toEqual([0, was]);
    other.meta.clock.day = 20001;
    r.talent.perks(other, perks);
    expect(perks.crowns).toBe(30);
  });

  it('a clock put back far neither locks the points out for long nor pays them a day early', () => {
    const r = rig({ lv: 26 });
    for (const at of [20, 21]) r.talent.raise(at, 5);
    r.at -= 30 * DAY;
    r.hub.clock.moment();
    expect(paid(r).crowns).toBe(0);
    r.at += DAY;
    r.hub.clock.moment();
    expect(paid(r).crowns).toBe(15);
  });
});

describe('what the nodes give', () => {
  it('every one of them something, and each point as much as the last', () => {
    const { talent } = rig({ lv: COMMANDER_MAX });
    for (const s of SPOTS) {
      const of = (lv: number) => {
        const row = down(s.line, 50), perks = freshPerks();
        // The tiers before it full, itself at `lv`, nothing after it.
        for (const t of SPOTS) if (t.line === s.line && t.at !== s.at && t.tier >= s.tier) row[t.at] = 0;
        row[s.at] = lv;
        const save = grownSave(), draft = new LoadoutDraft();
        save.meta.xp = xpAt(COMMANDER_MAX);
        save.meta.talent = row;
        talent.contribute(save, draft);
        talent.perks(save, perks);
        return JSON.stringify([draft.side(), perks]);
      };
      expect(new Set([0, 1, 2, 3, 4, 5].map(of)).size, `node ${s.at}`).toBe(6);
    }
  });

  it('the attack hits, the defence lasts, the economy pays', () => {
    const { talent } = rig({ lv: COMMANDER_MAX });
    const of = (l: number) => {
      const save = grownSave(), draft = new LoadoutDraft(), perks = freshPerks();
      save.meta.xp = xpAt(COMMANDER_MAX);
      save.meta.talent = down(l, 50);
      talent.contribute(save, draft);
      talent.perks(save, perks);
      return { side: draft.side(), perks };
    };
    const [attack, defence, economy] = [of(0), of(1), of(2)] as const;
    expect(Object.keys(attack!.side).sort()).toEqual(['raze', 'unitAtk']);
    expect(Object.keys(defence!.side).sort()).toEqual(['castle', 'guard', 'tower', 'unitHp']);
    expect(Object.keys(economy!.side).sort()).toEqual(['gold', 'income', 'lead']);
    expect([attack!.perks, defence!.perks]).toEqual([freshPerks(), freshPerks()]);
    expect(Math.min(...Object.values(economy!.perks))).toBeGreaterThan(0);
    // The two fighting lines are worth the same to the versus screen, the economy half of it.
    const [a, d, e] = [attack!, defence!, economy!].map((x) => Power.of(x.side) - Power.STANDARD);
    expect(Math.abs(a! - d!)).toBeLessThan(15);
    expect(e! / a!).toBeGreaterThan(0.4);
    expect(e! / a!).toBeLessThan(0.75);
  });

  it('is read before it is had: the power with a point more is the power after it', () => {
    const r = rig({ lv: COMMANDER_MAX });
    r.save.meta.talent = down(0, 40);
    for (const at of [8, 9, 10, 11, 20, 21]) {
      const was = JSON.stringify(r.save), n = r.talent.room(at), says = r.talent.powerWith(at, n);
      expect(JSON.stringify(r.save)).toBe(was);
      expect(says).toBe(r.hub.power(r.hub.trial((m) => void (m.talent[at] = m.talent[at]! + n))));
      expect(r.talent.raise(at, n)).toBe(true);
      expect(r.hub.power()).toBe(says);
      r.save.meta.talent = down(0, 40);
      r.hub.persist();
    }
    // A node that is not open yet is worth something all the same.
    expect(r.talent.powerWith(18, 5)).toBeGreaterThan(r.hub.power());
  });

  it('is asked of the save that is handed in, not of the player\'s', () => {
    const r = rig({ lv: 20 }), other = freshSave();
    other.meta.xp = xpAt(30);
    other.meta.talent = down(2, 25);
    const perks = freshPerks();
    r.talent.perks(other, perks);
    expect(perks.crowns).toBeGreaterThan(0);
    expect([r.talent.dots(other), r.talent.dots(r.save)]).toEqual([4, 19]);
  });
});

describe('the red dot', () => {
  it('counts the points to spend, and is out when they are', () => {
    const r = rig({ lv: 12 });
    expect(r.hub.dots('talent')).toBe(11);
    r.talent.raise(0, 5);
    r.talent.raise(1, 5);
    r.talent.raise(2, 1);
    expect(r.hub.dots('talent')).toBe(0);
  });
});

describe('where it is not open', () => {
  const closed: [string, () => ReturnType<typeof rig>][] = [
    ['a build before its phase', () => rig({ lv: 30, level: SYSTEM_LEVEL.talent - 1 })],
    ['no meta game', () => rig({ lv: 30, level: 0 })],
    ['a commander below level 10', () => rig({ lv: 9 })],
  ];
  it.each(closed)('%s: it gives, takes and says nothing', (_, make) => {
    const r = make();
    r.save.meta.talent = down(0, 6);
    const was = JSON.stringify(r.save), heard = [r.hear('talentUp'), r.hear('talentReset')], bare = r.hub.trial((m) => void (m.talent = none()));
    expect(r.hub.loadout.compile(r.save, 'quick')).toEqual(r.hub.loadout.compile(bare, 'quick'));
    expect([r.hub.power(), r.hub.perks(), r.hub.dots('talent')]).toEqual([r.hub.power(bare), freshPerks(), 0]);
    expect([r.talent.raise(0), r.talent.reset()]).toEqual([false, false]);
    expect([JSON.stringify(r.save), r.writes, r.sent, heard]).toEqual([was, 0, [], [[], []]]);
  });
});
