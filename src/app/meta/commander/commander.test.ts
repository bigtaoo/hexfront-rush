// The commander: the road's rewards in order and once, the campaign's one-time rewards once each, the
// welcome of a player from before, the rival that keeps up, and nothing at all with the meta game off.

import { describe, expect, it } from 'vitest';
import { DAY, grownSave, metaRig } from '../../../test/metaRig';
import { GOAL_ALL, GOAL_PAR, GOAL_WIN, SKIRMISH, STAGE_COUNT, STAGES_PER_CHAPTER, totalStars } from '../../campaign';
import type { MatchKind } from '../../campaignUi';
import { freshSave, loadSave, SAVE_KEY, type Save } from '../../save';
import { COMMANDER_ECONOMY, COMMANDER_MAX, FRAME_LV, xpAt } from '../core/economy/commander';
import { FRAME } from '../core/frames';
import { REWARDS_ECONOMY as R } from '../core/economy/rewards';
import type { Gift } from '../core/gift';
import type { MatchDone } from '../core/metaBus';
import { UNIT_LV_MAX } from '../core/metaState';
import { Power } from '../core/power';
import { RIVAL_STYLES } from '../core/rivalLoadout';
import type { Reward } from '../core/reward';
import { CommanderSystem } from './commander';
import { stagePower } from './stagePower';
import { topPower } from './topRival';

/** A player with the road before them and nothing of the welcome left to do. */
function settled(lv = 1): Save {
  const s = freshSave();
  s.tutorialDone = true;
  Object.assign(s.meta, { salt: 7, welcomed: true, xp: xpAt(lv) });
  return s;
}

/** A player from before the meta game: a campaign won, and nothing of it paid. */
function unpaid(): Save {
  const s = grownSave();
  Object.assign(s.meta, { welcomed: false, paid: freshSave().meta.paid });
  return s;
}

function rig(o: Parameters<typeof metaRig>[0] = {}) {
  // what is counted here is the commander's own: no match pay among it
  const rewards = () => ({ id: 'rewards' }) as never;
  const r = metaRig({ level: 1, save: settled(), ...o, makers: { rewards, commander: (h) => new CommanderSystem(h) } });
  return Object.assign(r, { cmd: r.hub.registry.get('commander') });
}

const done = (kind: MatchKind, goals: number, more: Partial<MatchDone> = {}): MatchDone =>
  ({ kind, mode: kind.kind as MatchDone['mode'], won: goals > 0, secs: 200, goals, flips: 0, units: {}, builds: {}, events: {}, ...more });
const stage = (id: number, goals: number, hard = false): MatchDone => done(hard ? { kind: 'stage', id, hard } : { kind: 'stage', id }, goals);
/** How much of each kind, whatever the troop. */
function sums(list: readonly (Reward | Gift)[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const x of list) out[x.k] = (out[x.k] ?? 0) + x.n;
  return out;
}
const wealth = ({ meta }: Save) => ({ crowns: meta.crowns, plans: meta.plans, gems: meta.gems, ticket: meta.tickets, card: meta.cards.reduce((a, b) => a + b, 0) });
const allOf = (hard: boolean): Gift[] => Array.from({ length: STAGE_COUNT }, (_, id) => {
  const t = R.campaign[hard ? 'hard' : 'normal'], c = Math.floor(id / STAGES_PER_CHAPTER);
  return [...t.clear(c, id % STAGES_PER_CHAPTER === 6), ...t.events(c), ...t.par(c)];
}).flat();

describe('the road', () => {
  it('pays every level something, 2 to the last', () => {
    let all: Gift[] = [];
    for (let lv = 2; lv <= COMMANDER_MAX; lv++) {
      const gifts = COMMANDER_ECONOMY.road(lv);
      expect(gifts.length).toBeGreaterThan(0);
      for (const x of gifts) expect(Number.isInteger(x.n) && x.n > 0).toBe(true);
      all = [...all, ...gifts];
    }
    expect(sums(all)).toEqual({ crowns: 8122, plans: 222, gems: 600, ticket: 18, card: 54, frame: 1 });
    expect(COMMANDER_ECONOMY.road(FRAME_LV).find((x) => x.k === 'frame')?.id).toBe(FRAME.commander);
  });

  it('takes all that waits, lowest first, once, in one write', () => {
    const r = rig({ save: settled(12) }), said = r.hear('roadClaim'), given = r.hear('grant');
    const want = Array.from({ length: 11 }, (_, i) => r.cmd.reward(i + 2)).flat();
    expect(r.cmd.dots(r.save)).toBe(11);
    const got = r.cmd.claim();
    expect(sums(got)).toEqual(sums(want));
    expect(new Set(got.map((x) => `${x.k}:${x.id}`)).size).toBe(got.length); // the same thing is one tile
    expect(said.map((e) => e.lv)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(given.map((e) => e.from)).toEqual(['road']);
    expect([r.writes, (JSON.parse(r.disk) as Save).meta.road, (JSON.parse(r.disk) as Save).meta.crowns]).toEqual([1, 12, r.save.meta.crowns]);
    expect(wealth(r.save)).toMatchObject(sums(want));
    expect([r.cmd.claim(), r.cmd.dots(r.save), r.writes]).toEqual([[], 0, 1]);
  });

  it('taken up to a level takes the ones below too, and no further', () => {
    const r = rig({ save: settled(9) });
    r.cmd.claim(5);
    expect(r.save.meta.road).toBe(5);
    expect([4, 5, 6, 9, 10].map((lv) => r.cmd.state(lv))).toEqual(['done', 'done', 'ready', 'ready', 'locked']);
    expect(r.cmd.claim(5)).toEqual([]);
    r.cmd.claim(50);
    expect(r.save.meta.road).toBe(9);
  });

  it('shows what it will give, however often it is asked', () => {
    const r = rig({ save: settled(10) });
    r.save.meta.road = 9;
    const shown = r.cmd.reward(10);
    expect(r.cmd.reward(10)).toEqual(shown);
    expect(r.cmd.claim()).toEqual(shown);
  });

  it('shows a card of a troop at its top level as the crowns it comes as', () => {
    const r = rig({ save: settled(5) });
    r.save.meta.road = 4;
    r.save.meta.unitLv.fill(UNIT_LV_MAX);
    const got = r.cmd.claim();
    expect(got.some((x) => x.k === 'card')).toBe(r.save.meta.cards.some((n) => n > 0));
  });

  it('gives nothing for nonsense, and stops at the last level', () => {
    const r = rig({ save: settled(3) });
    for (const to of [NaN, -1, 0, 1]) expect(r.cmd.claim(to)).toEqual([]);
    r.save.meta.xp = 1e9;
    r.cmd.claim();
    expect([r.save.meta.road, r.cmd.dots(r.save)]).toEqual([COMMANDER_MAX, 0]);
  });

  it('does not depend on the day', () => {
    const r = rig({ save: settled(4) });
    r.hub.start();
    r.cmd.claim();
    r.at += 3 * DAY;
    r.hub.look();
    expect([r.cmd.dots(r.save), r.cmd.claim()]).toEqual([0, []]);
  });
});

describe('the campaign, once per goal', () => {
  it('pays each goal the first time and never again', () => {
    const r = rig(), given = r.hear('grant');
    r.hub.start();
    r.hub.bus.emit('match', stage(8, GOAL_WIN));
    expect(sums(given[0]!.items)).toEqual(sums(R.campaign.normal.clear(1, false)));
    r.hub.bus.emit('match', stage(8, GOAL_WIN));
    expect(given.length).toBe(1);
    // both stars in one run
    r.hub.bus.emit('match', stage(8, GOAL_ALL));
    expect(sums(given[1]!.items)).toEqual(sums([...R.campaign.normal.events(1), ...R.campaign.normal.par(1)]));
    r.hub.bus.emit('match', stage(8, GOAL_ALL));
    expect(given.map((e) => e.from)).toEqual(['campaign', 'campaign']);
    expect(r.save.meta.paid.normal[8]).toBe(GOAL_ALL);
  });

  it('keeps Normal and Hard apart, whichever is played first', () => {
    const r = rig(), given = r.hear('grant');
    r.hub.start();
    r.hub.bus.emit('match', stage(6, GOAL_WIN | GOAL_PAR, true));
    r.hub.bus.emit('match', stage(6, GOAL_WIN | GOAL_PAR));
    expect(given.map((e) => sums(e.items))).toEqual([
      sums([...R.campaign.hard.clear(0, true), ...R.campaign.hard.par(0)]), sums([...R.campaign.normal.clear(0, true), ...R.campaign.normal.par(0)]),
    ]);
    expect([r.save.meta.paid.hard[6], r.save.meta.paid.normal[6]]).toEqual([5, 5]);
  });

  it('writes the reward and its note together', () => {
    const r = rig();
    r.hub.start();
    const n = r.writes;
    r.hub.bus.emit('match', stage(3, GOAL_WIN));
    const { meta } = JSON.parse(r.disk) as Save;
    expect([r.writes - n, meta.crowns, meta.paid.normal[3]]).toEqual([1, 40, GOAL_WIN]);
  });

  it('pays the tutorial\'s reward with the first win of the first stage, and once', () => {
    const r = rig(), given = r.hear('grant');
    r.hub.start();
    r.hub.bus.emit('match', { ...stage(0, GOAL_WIN), mode: 'tutorial' });
    expect(sums(given[0]!.items)).toEqual(sums([...R.campaign.normal.clear(0, false), ...R.tutorial]));
    r.hub.bus.emit('match', stage(0, GOAL_WIN));
    r.hub.bus.emit('match', stage(0, GOAL_WIN, true));
    expect(given.map((e) => sums(e.items).card ?? 0)).toEqual([4, 0]);
  });

  it('pays nothing for a loss, another mode or a stage there is not', () => {
    const r = rig(), given = r.hear('grant');
    r.hub.start();
    for (const e of [stage(2, 0), stage(2, GOAL_ALL, false), done({ kind: 'quick' }, 1), done({ kind: 'daily', day: 1 }, GOAL_ALL), stage(-1, 1), stage(STAGE_COUNT, 1)])
      r.hub.bus.emit('match', e.kind.kind === 'stage' && e.kind.id === 2 ? { ...e, won: false } : e);
    expect(given).toEqual([]);
    expect(r.save.meta.paid.normal.every((g) => g === 0)).toBe(true);
  });

  it('adds up to the table over the whole campaign', () => {
    const r = rig(), before = wealth(r.save);
    r.hub.start();
    for (const hard of [true, false]) for (let id = 0; id < STAGE_COUNT; id++) for (const g of [GOAL_WIN, GOAL_ALL, GOAL_ALL]) r.hub.bus.emit('match', stage(id, g, hard));
    const want = sums([...allOf(true), ...allOf(false), ...R.tutorial]);
    const now = wealth(r.save);
    expect({ crowns: now.crowns - before.crowns, plans: now.plans, gems: now.gems, card: now.card }).toEqual(want);
  });
});

describe('the welcome', () => {
  function old(): Save {
    const s = unpaid();
    s.meta.xp = 0;
    s.stages = [7, 3, 5, 1];
    s.hard = [1];
    return s;
  }

  it('pays the goals held and experience per star, notes both, and keeps what it gave for the panel', () => {
    const r = rig({ save: old() }), given = r.hear('grant');
    r.hub.start();
    expect(given.map((e) => e.from)).toEqual(['welcome']);
    const t = R.campaign.normal;
    const want = sums([...t.clear(0, false), ...t.clear(0, false), ...t.clear(0, false), ...t.clear(0, false), ...t.events(0), ...t.events(0), ...t.par(0), ...t.par(0), ...R.campaign.hard.clear(0, false), ...R.tutorial, { k: 'xp', n: 9 * 6 }]);
    expect(sums(given[0]!.items)).toEqual(want);
    const { meta } = JSON.parse(r.disk) as Save;
    expect([meta.paid.normal, meta.paid.hard, meta.welcomed, meta.xp]).toEqual([[7, 3, 5, 1], [1], true, 54]);
    const lines = r.cmd.welcome()!;
    expect(lines.map((l) => [l.why, l.n])).toEqual([['win', 5], ['events', 2], ['par', 2], ['tutorial', 1], ['star', 9]]);
    expect(sums(lines.flatMap((l) => l.rewards))).toEqual(want);
  });

  it('comes once: not on the next page, not for the same goals played again', () => {
    const r = rig({ save: old() });
    r.hub.start();
    const { crowns } = r.save.meta;
    r.hub.reopen();
    r.hub.bus.emit('match', stage(0, GOAL_ALL));
    r.hub.bus.emit('match', stage(0, GOAL_WIN, true));
    expect(r.save.meta.crowns).toBe(crowns);
    r.hub.bus.emit('match', stage(1, GOAL_ALL)); // the one star still missing there
    expect(r.save.meta.crowns).toBe(crowns + 20);
  });

  it('waits for the panel over a closed page, unchanged by what is won meanwhile, and goes once seen', () => {
    const r = rig({ save: old() });
    r.hub.start();
    const lines = r.cmd.welcome();
    const next = rig({ save: loadSave({ getItem: (k: string) => (k === SAVE_KEY ? r.disk : null) } as Storage) }), given = next.hear('grant');
    next.hub.start();
    next.hub.bus.emit('match', stage(1, GOAL_ALL));
    expect(next.cmd.welcome()).toEqual(lines);
    expect(next.hub.registry.greets(next.save, next.hub.clock.moment())).toBe('commander.welcome');
    expect(given.map((e) => e.from)).toEqual(['campaign']);
    next.cmd.welcomeSeen();
    expect(next.cmd.welcome()).toBeNull();
    expect(next.hub.registry.greets(next.save, next.hub.clock.moment())).toBeNull();
    expect(Object.keys((JSON.parse(next.disk) as Save).meta.seen)).toEqual([]);
  });

  it('says nothing to a new player, and is over for them', () => {
    const r = rig({ save: freshSave() }), given = r.hear('grant');
    r.hub.start();
    expect([r.save.meta.welcomed, r.cmd.welcome(), given]).toEqual([true, null, []]);
    r.hub.bus.emit('match', stage(0, GOAL_WIN));
    expect(r.save.meta.xp).toBe(0);
  });

  it('looks again at the host\'s save when it arrives late', () => {
    const r = rig({ save: freshSave() });
    r.hub.start();
    r.save = old();
    r.hub.reopen();
    expect([r.save.meta.xp, r.cmd.welcome()?.length]).toEqual([54, 5]);
    // one that was welcomed on another device is left alone
    r.save = settled();
    r.save.stages = [7];
    r.hub.reopen();
    expect([r.save.meta.crowns, r.cmd.welcome()]).toEqual([0, null]);
  });

  it('pays a full campaign what playing it would have', () => {
    const s = settled();
    s.meta.welcomed = false;
    s.stages = new Array<number>(STAGE_COUNT).fill(GOAL_ALL);
    s.hard = [...s.stages];
    const r = rig({ save: s });
    r.hub.start();
    const { crowns, plans, gems, card } = wealth(r.save);
    expect({ crowns, plans, gems, card }).toEqual(sums([...allOf(true), ...allOf(false), ...R.tutorial]));
    expect(r.save.meta.xp).toBe(6 * totalStars([...s.stages, ...s.hard]));
  });
});

describe('the last difficulty\'s rival', () => {
  const quick: MatchKind = { kind: 'quick' };
  function strong(lv: number) {
    const r = rig();
    r.save.skirmish = SKIRMISH.length - 1;
    r.save.meta.unitLv.fill(lv);
    return r;
  }

  it('is the difficulty\'s own up to its strength, then one of the player\'s power', () => {
    const weak = strong(1);
    expect(topPower()).toBe(Power.of(SKIRMISH[SKIRMISH.length - 1]!));
    expect(weak.hub.power()).toBeLessThanOrEqual(topPower());
    expect(weak.cmd.quickRival(quick, 5)).toBeNull();
    const r = strong(15), power = r.hub.power();
    expect(power).toBeGreaterThan(topPower());
    const styles = new Set<number>();
    for (let seed = 1; seed <= 10; seed++) {
      const rival = r.cmd.quickRival(quick, seed)!;
      expect(Math.abs(Power.of(rival as never) - power)).toBeLessThanOrEqual(3); // forPower is good to a point or two
      expect(rival.skill).toBe(SKIRMISH[SKIRMISH.length - 1]!.skill);
      expect(r.cmd.quickRival(quick, seed)).toEqual(rival);
      styles.add(rival.style!);
    }
    expect(styles.size).toBe(RIVAL_STYLES);
  });

  it('is nobody else\'s: the other difficulties and modes keep theirs', () => {
    const r = strong(15);
    for (const m of [{ kind: 'stage', id: 3 }, { kind: 'daily', day: 9 }, { kind: 'arena' }] as MatchKind[]) expect(r.cmd.quickRival(m, 5)).toBeNull();
    for (let d = 0; d < SKIRMISH.length - 1; d++) {
      r.save.skirmish = d;
      expect(r.cmd.quickRival(quick, 5)).toBeNull();
    }
  });
});

describe('a stage\'s recommended power', () => {
  const all = (hard: boolean) => Array.from({ length: STAGE_COUNT }, (_, id) => stagePower(id, hard));

  it('never tells a new player that the early chapters are beyond them', () => {
    expect(Math.max(...all(false).slice(0, 4 * STAGES_PER_CHAPTER))).toBeLessThanOrEqual(Power.STANDARD);
  });

  it('grows through a chapter and from chapter to chapter, Hard above Normal, in tens', () => {
    const [normal, hard] = [all(false), all(true)];
    normal.forEach((p, id) => {
      expect(p % 10).toBe(0);
      expect(hard[id]).toBeGreaterThan(p);
      if (id % STAGES_PER_CHAPTER) expect(p).toBeGreaterThanOrEqual(normal[id - 1]!);
      if (id >= STAGES_PER_CHAPTER) expect(p).toBeGreaterThan(normal[id - STAGES_PER_CHAPTER]!);
    });
  });
});

describe('a save full of nonsense', () => {
  it('neither throws nor pays', () => {
    for (const bad of [{ road: 1e6, xp: -5 }, { road: 'x', paid: 3, xp: null }, { road: -3, paid: { normal: ['a', 99], hard: null }, seen: { 'commander.gift.win': 'x', 'commander.gift.win.junk': 4 } }]) {
      const raw = JSON.stringify({ ...freshSave(), tutorialDone: true, meta: { ...bad, welcomed: true, salt: 3 } });
      const r = rig({ save: loadSave({ getItem: (k: string) => (k === SAVE_KEY ? raw : null) } as Storage) });
      r.hub.start();
      expect([r.cmd.claim(), r.cmd.dots(r.save), r.cmd.welcome()]).toEqual([[], 0, null]);
      r.hub.bus.emit('match', stage(1, GOAL_WIN));
      expect(r.save.meta.crowns).toBeLessThanOrEqual(40);
    }
  });
});

describe('with the meta game off', () => {
  it('does nothing and says nothing', () => {
    const s = unpaid();
    s.meta.unitLv.fill(15);
    s.skirmish = SKIRMISH.length - 1;
    const was = JSON.stringify(s), r = rig({ level: 0, save: s });
    r.hub.start();
    r.hub.bus.emit('match', stage(0, GOAL_ALL));
    r.cmd.welcomeSeen();
    expect([r.cmd.claim(), r.cmd.quickRival({ kind: 'quick' }, 5), r.cmd.welcome(), r.cmd.shownPower(), r.hub.dots('commander')]).toEqual([[], null, null, 0, 0]);
    expect([JSON.stringify(r.save), r.writes, r.sent]).toEqual([was, 0, []]);
  });
});
