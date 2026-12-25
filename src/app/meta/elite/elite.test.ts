// What an elite stage pays and when, who it is played against, and when its dot is lit.

import { describe, expect, it } from 'vitest';
import { DAY, NOON, grownSave, metaRig } from '../../../test/metaRig';
import { GOAL_ALL, GOAL_EVENTS, GOAL_PAR, GOAL_WIN, STAGE_COUNT, STAGES_PER_CHAPTER, eliteStage } from '../../campaign';
import { ELITE_ECONOMY as E } from '../core/economy/elite';
import type { MetaEvents } from '../core/metaBus';
import { elitePays, eliteDaily, eliteTroop } from './ElitePay';
import { elitePower } from './eliteRival';

const ids = Array.from({ length: STAGE_COUNT }, (_, id) => id);
const UNPAID = ids.map(() => 0);

/** A player with every stage won on Hard. */
function rig(level?: number) {
  const save = grownSave();
  save.hard = ids.map(() => 1);
  const r = metaRig({ save, level });
  r.hub.start();
  const grants: MetaEvents['grant'][] = [], clears = r.hear('eliteClear');
  // what the match itself pays (rewards) is not looked at
  r.hub.bus.on('grant', (e) => void (e.from.startsWith('elite') && grants.push(e)));
  return Object.assign(r, {
    grants, clears,
    /** The end of a match, the stars written first as the campaign does. */
    over(id: number, goals: number, won = goals > 0, kind: 'elite' | 'stage' = 'elite') {
      grants.length = clears.length = 0;
      if (kind === 'elite') {
        const g = save.meta.elite.goals;
        while (g.length <= id) g.push(0);
        g[id]! |= goals;
      }
      r.hub.bus.emit('match', { kind: { kind, id }, mode: kind, won, secs: 200, goals, flips: 0, units: {}, builds: {}, events: {} });
      return grants.map((g) => g.from);
    },
  });
}

describe('what an elite stage pays', () => {
  it('pays each goal once, the first win and later stars alike', () => {
    const r = rig(), m = r.save.meta, had = m.crowns;
    expect(r.over(4, GOAL_WIN)).toEqual(['elite']);
    expect(r.grants[0]!.items).toEqual(elitePays(4, GOAL_WIN));
    expect(r.clears).toEqual([{ id: 4, goals: GOAL_WIN, first: true }]);
    expect(m.breakcards[eliteTroop(4)]).toBeGreaterThan(0);
    expect(m.crowns).toBeGreaterThan(had);
    expect(r.over(4, GOAL_WIN | GOAL_PAR)).toEqual(['elite', 'elite_daily']);
    expect(r.grants[0]!.items).toEqual(elitePays(4, GOAL_PAR));
    expect(r.clears[0]!.first).toBe(false);
    expect(r.over(4, GOAL_WIN | GOAL_EVENTS)).toEqual(['elite']);
    expect(m.paid.elite[4]).toBe(GOAL_ALL);
    expect(r.over(4, GOAL_ALL)).toEqual([]);
    expect(r.clears).toHaveLength(1);
  });

  it('pays all of it at once where all three are met, in one write', () => {
    const r = rig();
    expect(r.over(6, GOAL_ALL)).toEqual(['elite']);
    const sum = (k: string) => [GOAL_WIN, GOAL_EVENTS, GOAL_PAR].flatMap((b) => elitePays(6, b)).filter((x) => x.k === k).reduce((n, x) => n + x.n, 0);
    for (const x of r.grants[0]!.items) expect(x.n).toBe(sum(x.k));
    expect(JSON.parse(r.disk).meta.paid.elite[6]).toBe(GOAL_ALL);
  });

  it('pays the repeat once a day, on one stage, and never on the day\'s first win of it alone', () => {
    const r = rig(), m = r.save.meta;
    expect(r.over(0, GOAL_WIN)).toEqual(['elite']);
    expect(r.over(1, GOAL_WIN)).toEqual(['elite']);
    expect(r.over(0, GOAL_WIN)).toEqual(['elite_daily']);
    expect(r.grants[0]!.items).toEqual(eliteDaily(0));
    expect(r.over(1, GOAL_WIN)).toEqual([]);
    r.at = NOON + DAY;
    expect(r.over(1, GOAL_WIN)).toEqual(['elite_daily']);
    expect(m.breakcards.reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
    expect(m.shards).toBeGreaterThan(0);
  });

  it('keeps the day of the repeat as a day: written with it, and carried along by a clock put back', () => {
    const r = rig(), m = r.save.meta, today = r.hub.clock.dayKey;
    m.paid.elite = ids.map(() => GOAL_WIN);
    expect(r.over(0, GOAL_WIN)).toEqual(['elite_daily']);
    expect([m.elite.day, JSON.parse(r.disk).meta.elite.day, m.seen['elite.day']]).toEqual([today, today, undefined]);
    r.at = NOON - 40 * DAY; // far back: today's stays used, tomorrow's comes
    expect(r.over(0, GOAL_WIN)).toEqual([]);
    r.at += DAY;
    expect(r.over(0, GOAL_WIN)).toEqual(['elite_daily']);
  });

  it('is not paid twice on the day of the update, to who was paid under the old note', () => {
    const r = rig(), m = r.save.meta;
    m.paid.elite = ids.map(() => GOAL_WIN);
    m.seen['elite.day'] = r.hub.clock.dayKey;
    expect(r.over(0, GOAL_WIN)).toEqual([]);
    r.at += DAY;
    expect(r.over(0, GOAL_WIN)).toEqual(['elite_daily']);
    expect(m.seen['elite.day']).toBeUndefined();
  });

  it('pays nothing before the elite stages are open, and keeps no note of it', () => {
    const r = rig(), m = r.save.meta;
    m.paid.elite = [GOAL_WIN];
    r.save.stages = [1];
    expect(r.hub.gate.open('elite')).toBe(false);
    expect([r.over(0, GOAL_ALL), r.clears, m.paid.elite, m.elite.day]).toEqual([[], [], [GOAL_WIN], -1]);
    r.save.stages = ids.map(() => 1);
    expect(r.over(0, GOAL_ALL)).toEqual(['elite', 'elite_daily']);
  });

  it('pays nothing for a loss, for another campaign\'s stage, or while the phase is off', () => {
    const r = rig();
    r.over(0, GOAL_WIN);
    expect(r.over(0, 0, false)).toEqual([]);
    expect(r.clears).toEqual([]);
    expect(r.over(0, GOAL_ALL, true, 'stage')).toEqual([]);
    const off = rig(0);
    expect(off.over(0, GOAL_ALL)).toEqual([]);
    expect(off.save.meta.paid.elite).toEqual([]);
  });

  it('gives a stage\'s own troop\'s cards, every troop\'s within any ten stages', () => {
    for (const id of ids) {
      const t = [...[GOAL_WIN, GOAL_EVENTS, GOAL_PAR].flatMap((b) => elitePays(id, b)), ...eliteDaily(id)].filter((x) => x.k === 'breakcard').map((x) => x.id);
      expect(t.length).toBeGreaterThan(0);
      expect(new Set(t)).toEqual(new Set([eliteTroop(id)]));
    }
    expect(new Set(ids.slice(0, 10).map(eliteTroop)).size).toBe(10);
  });
});

describe('the elite rival', () => {
  it('grows with every stage, from the plan\'s lower power to its upper', () => {
    const p = ids.map(elitePower);
    expect(p.every((n, id) => !id || n > p[id - 1]!)).toBe(true);
    expect([p[0], p.at(-1)]).toEqual([E.from, E.to]);
  });

  it('is the same each time, with the stage\'s conditions and its own loadout', () => {
    const { hub } = rig(), sys = hub.registry.get('elite');
    for (const id of [0, 6, 20, 41]) {
      const a = sys.rival(id);
      expect(sys.rival(id)).toEqual(a);
      expect(a.power).toBe(elitePower(id));
      expect(a.skill).toBe(3);
      expect(a.style).toBe(eliteStage(id).rival.style ?? 0);
    }
  });
});

describe('where the player stands', () => {
  it('goes on to the first open stage not won, and stays at the last one open', () => {
    const r = rig(), sys = r.hub.registry.get('elite');
    expect([sys.next(), sys.chapter()]).toEqual([0, 0]);
    r.save.meta.elite.goals = ids.map((id) => (id < 9 ? 1 : 0));
    expect([sys.next(), sys.chapter()]).toEqual([9, Math.floor(9 / STAGES_PER_CHAPTER)]);
    r.save.hard = [1, 1, 1];
    expect(sys.next()).toBe(2);
    r.save.hard = [];
    expect(sys.next()).toBe(0);
  });

  it('lights the dot for the day\'s repeat and for a stage the player is strong enough for', () => {
    const r = rig(), dots = () => r.hub.registry.get('elite').dots(r.save, r.hub.clock.moment());
    expect(r.hub.power()).toBeLessThan(elitePower(0));
    expect(dots()).toBe(0);
    r.save.meta.unitLv = r.save.meta.unitLv.map(() => 40);
    r.save.meta.build = r.save.meta.build.map(() => 20);
    r.hub.persist();
    expect(r.hub.power()).toBeGreaterThan(elitePower(0));
    expect(dots()).toBe(1);
    r.save.hard = [];
    expect(dots()).toBe(0);
    r.save.hard = ids.map(() => 1);
    r.save.meta.elite.goals = ids.map(() => GOAL_WIN);
    r.save.meta.paid.elite = ids.map(() => GOAL_WIN);
    expect(dots()).toBe(1);
    r.over(0, GOAL_WIN);
    expect(dots()).toBe(0);
    r.at = NOON + DAY;
    expect(dots()).toBe(1);
    r.save.meta.paid.elite = UNPAID;
    expect(dots()).toBe(0);
  });
});
