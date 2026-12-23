// The climb's rules and its books: points, streaks, the promotion match, one result a match however
// it ended, the road's and the season's rewards once, rivals nobody can shop for.

import { describe, expect, it } from 'vitest';
import { Prng } from '../../../sim/prng';
import { loadSave } from '../../save';
import { DAY, grownSave, metaRig } from '../../../test/metaRig';
import { ARENA_ECONOMY as T } from '../core/economy/arena';
import { FRAME } from '../core/frames';
import type { MatchDone } from '../core/metaBus';
import { KING, tierOf } from '../core/tierTable';
import { ON } from './arena';
import { Ladder, ratingOf, roomOf } from './Ladder';
import { NAMES, UNNAMED } from './nameList';
import { RatingBoard } from './RatingBoard';
import { RivalNames } from './RivalNames';

const done = (won: boolean): MatchDone => ({ kind: { kind: 'arena' }, mode: 'arena', won, secs: 90, goals: 0, flips: 3, units: {}, builds: {}, events: {} });

function rig(level = 2, save = grownSave()) {
  const r = metaRig({ level, save });
  const arena = r.hub.registry.get('arena');
  r.hub.start();
  const play = (won: boolean): void => {
    arena.begin(arena.rival());
    r.hub.bus.emit('match', done(won));
  };
  return { r, save, arena, a: () => r.save.meta.arena, play };
}

/** As the browser's storage hands it back. */
const stored = (save: unknown) => {
  const raw = JSON.stringify(save);
  return loadSave({ getItem: () => raw, setItem: () => undefined, removeItem: () => undefined } as unknown as Storage);
};

describe('the climb', () => {
  it('a win gives points, a loss takes fewer, and three in a row more', () => {
    const { a, play } = rig();
    a().rank = 6;
    for (let i = 0; i < 2; i++) play(true);
    expect(a()).toMatchObject({ pts: 2 * T.win[2]!, streak: 2 });
    play(true);
    expect(a().pts).toBe(3 * T.win[2]! + T.streak[0]!.more);
    play(false);
    expect(a()).toMatchObject({ pts: 3 * T.win[2]! + T.streak[0]!.more - T.lose[2]!, streak: 0, bestStreak: 3, wins: 3, losses: 1 });
  });

  it('a small tier can be lost, a big one never', () => {
    const { a, arena, play } = rig();
    Object.assign(a(), { rank: 4, pts: 2 });
    play(false);
    expect(a()).toMatchObject({ rank: 3, pts: roomOf(3) + 2 - T.lose[1]! });
    a().pts = 2;
    play(false);
    expect(a()).toMatchObject({ rank: 3, pts: 0 });
    // the player is told what was really lost
    expect(arena.last!.points).toBe(-2);
    play(false);
    expect(Object.is(arena.last!.points, -0)).toBe(false);
  });

  it('the top of a big tier asks for a promotion match: won it opens the next, lost it leaves 80%', () => {
    const { r, a, arena, play } = rig();
    Object.assign(a(), { rank: 2, pts: roomOf(2) - 1, peak: 2, best: 2 });
    const up = r.hear('promoted');
    play(true);
    expect(a()).toMatchObject({ rank: 2, pts: roomOf(2), promo: true });
    expect(arena.last!.due).toBe(true);
    expect(Ladder.facing(a())).toBe(3);
    expect(arena.rival().tier).toBe(3);
    play(false);
    expect(a()).toMatchObject({ rank: 2, pts: (roomOf(2) * T.promoKeep) / 100, promo: false });
    a().promo = true;
    play(true);
    expect(a()).toMatchObject({ rank: 3, pts: 0, promo: false, peak: 3, best: 3 });
    expect(up).toEqual([{ rank: 3, big: true }]);
  });

  it('points over the end of a small tier go into the next one, and the player is told them all', () => {
    const { a, arena, play } = rig();
    Object.assign(a(), { rank: 0, pts: 55, streak: 4 });
    const was = arena.rating;
    play(true);
    expect(a()).toMatchObject({ rank: 1, pts: 55 + 25 - roomOf(0) });
    expect(arena.last).toMatchObject({ points: 25, more: 10, to: { rank: 1, pts: 20 } });
    expect(arena.rating - was).toBe(25);
  });

  it('at the promotion match\'s door the points stop at full, and only those that went in are told', () => {
    const { r, a, arena, play } = rig();
    const said = r.hear('arena');
    Object.assign(a(), { rank: 2, pts: 55, streak: 4, peak: 2, best: 2 });
    const was = arena.rating;
    play(true);
    expect(a()).toMatchObject({ rank: 2, pts: roomOf(2), promo: true });
    // 25 were won and 5 had room: the streak's went over first
    expect(arena.last).toMatchObject({ points: 5, more: 0, due: true });
    expect(arena.rating - was).toBe(5);
    expect(said).toMatchObject([{ points: 5 }]);
  });

  it('enough points for two small tiers climb both, and never past the door', () => {
    const win = T.win as unknown as number[], was = win[0]!;
    try {
      win[0] = 130;
      const { r, a, arena, play } = rig();
      const up = r.hear('promoted');
      Object.assign(a(), { rank: 0, pts: 5 });
      play(true);
      expect(a()).toMatchObject({ rank: 2, pts: 135 - roomOf(0) - roomOf(1), promo: false, peak: 2, best: 2 });
      expect(arena.last!.points).toBe(130);
      expect(up).toEqual([{ rank: 2, big: false }]);
      Object.assign(a(), { rank: 1, pts: 40, streak: 0 });
      play(true);
      expect(a()).toMatchObject({ rank: 2, pts: roomOf(2), promo: true });
      expect(arena.last!.points).toBe(roomOf(1) - 40 + roomOf(2));
    } finally {
      win[0] = was;
    }
  });

  it('what is told is what the climb moved by, wherever it stands and however it ends', () => {
    for (let rank = 0; rank <= KING; rank++) {
      for (const pts of [0, 3, 30, roomOf(rank) - 1]) {
        for (const streak of [0, 2, 4]) {
          for (const won of [true, false]) {
            const { a } = rig();
            Object.assign(a(), { rank, pts, streak, peak: rank, best: rank });
            const was = ratingOf(a()), c = Ladder.count(a(), won);
            expect([rank, pts, won, ratingOf(a()) - was]).toEqual([rank, pts, won, c.points]);
            expect(c.more).toBeLessThanOrEqual(Math.max(0, c.points));
          }
        }
      }
    }
  });

  it('the king only counts points, and the rating grows all the way', () => {
    const { a, play } = rig();
    Object.assign(a(), { rank: KING, pts: 500, peak: KING, best: KING });
    play(true);
    expect(a()).toMatchObject({ rank: KING, pts: 515, promo: false });
    for (let rank = 1; rank <= KING; rank++) expect(ratingOf({ rank, pts: 0 })).toBe(ratingOf({ rank: rank - 1, pts: roomOf(rank - 1) }));
  });
});

describe('a match begun is a match counted, once', () => {
  it('played to its end: one result, one write, the bus and the telemetry told', () => {
    const { r, a, arena } = rig();
    const said = r.hear('arena');
    arena.begin(arena.rival());
    const writes = r.writes;
    r.hub.bus.emit('match', done(true));
    expect(said).toEqual([{ won: true, rank: 0, points: 15, streak: 1 }]);
    expect(r.sent.filter(([n]) => n === 'arena_end')).toEqual([['arena_end', said[0]]]);
    expect(r.save.meta.seen[ON]).toBeUndefined();
    expect(JSON.parse(r.disk).meta.arena.wins).toBe(1);
    arena.leave();
    expect(a()).toMatchObject({ wins: 1, losses: 0 });
    // the match's own write; the rewards' are theirs
    expect(r.writes - writes).toBeGreaterThan(0);
  });

  it('left by the menu it is lost at once, and leaving twice loses once', () => {
    const { a, arena } = rig();
    Object.assign(a(), { rank: 1, pts: 30 });
    arena.begin(arena.rival());
    arena.leave();
    arena.leave();
    expect(a()).toMatchObject({ pts: 30 - T.lose[0]!, losses: 1 });
    expect(arena.left!.points).toBe(-T.lose[0]!);
  });

  it('a closed page is a loss at the next start, never two', () => {
    const { r, a, arena } = rig();
    Object.assign(a(), { rank: 1, pts: 30 });
    arena.begin(arena.rival());
    const next = rig(2, stored(JSON.parse(r.disk)));
    expect(next.a()).toMatchObject({ pts: 30 - T.lose[0]!, losses: 1 });
    const again = rig(2, stored(JSON.parse(next.r.disk)));
    expect(again.a()).toMatchObject({ pts: 30 - T.lose[0]!, losses: 1 });
  });

  it('a restart is a loss and another rival; a save arriving in the match does not end it', () => {
    const { r, a, arena } = rig();
    const first = arena.rival();
    expect(arena.rival()).toEqual(first);
    arena.begin(first);
    r.hub.reopen();
    expect(a().losses).toBe(0);
    arena.begin(arena.rival());
    expect(a().losses).toBe(1);
    expect(arena.rival().name).not.toBe(first.name);
  });

  it('a fault of the game\'s costs nothing', () => {
    const { r, a, arena } = rig();
    arena.begin(arena.rival());
    arena.void();
    arena.leave();
    expect(a().losses).toBe(0);
    expect(JSON.parse(r.disk).meta.seen[ON]).toBeUndefined();
  });

  it('other modes\' matches change nothing', () => {
    const { r, a } = rig();
    r.hub.bus.emit('match', { ...done(true), kind: { kind: 'quick' }, mode: 'quick' });
    expect(a().wins).toBe(0);
  });
});

describe('the tier road', () => {
  it('gives each small tier once, those before with it, and the dot goes out', () => {
    const { r, a, arena } = rig();
    Object.assign(a(), { rank: 3, best: 4 });
    expect(arena.dots(r.save)).toBe(4);
    const got = arena.takeRoad(3);
    expect(got.find((x) => x.k === 'crowns')!.n).toBe(90 + 120 + 150);
    expect(r.save.meta.frames).toEqual([1]);
    expect(arena.takeRoad(3)).toEqual([]);
    expect(arena.dots(r.save)).toBe(1);
    expect(arena.takeRoad().length).toBeGreaterThan(0);
    expect(arena.dots(r.save)).toBe(0);
    // falling back and climbing again does not pay again
    Object.assign(a(), { rank: 1 });
    expect(arena.takeRoad()).toEqual([]);
  });

  it('puts all five frames in the player\'s hands, the plain one among none of them', () => {
    const { r, a, arena } = rig();
    Object.assign(a(), { rank: KING, best: KING, peak: KING });
    arena.takeRoad();
    expect([...r.save.meta.frames].sort()).toEqual([FRAME.silver, FRAME.gold, FRAME.platinum, FRAME.diamond, FRAME.king]);
    expect(r.save.meta.frames).not.toContain(0);
  });

  it('pays before the skins what it paid before there were any, to the last crown', () => {
    const { arena } = rig(4);
    for (let rank = 1; rank <= KING; rank++) {
      const big = rank % 3 ? [] : [{ k: 'ticket', n: 2 }, { k: 'gems', n: 60 + 15 * rank }, { k: 'frame', id: rank / 3, n: 1 }];
      expect(arena.road(rank)).toEqual([{ k: 'crowns', n: 60 + 30 * rank }, { k: 'plans', n: 3 + rank }, ...big]);
      expect(rig(5).arena.road(rank).filter((x) => x.k !== 'skin')).toEqual(arena.road(rank));
    }
  });

  it('walked to its end before the skins, it owes them the day they come, once', () => {
    const { r, a, arena } = rig(4), given = (x: ReturnType<typeof rig>): unknown => x.r.save.meta.skins;
    Object.assign(a(), { rank: KING, best: KING, peak: KING });
    arena.takeRoad();
    expect(a().road).toBe(KING);
    expect(r.save.meta.skins).toMatchObject({ stars: {}, spare: {} });
    const after = rig(5, stored(r.save));
    expect(given(after)).toMatchObject({ stars: { 7: 1, 3: 1, 9: 1 }, spare: {} });
    expect(given(rig(5, stored(after.r.save)))).toMatchObject({ stars: { 7: 1, 3: 1, 9: 1 }, spare: {} });
  });

  it('gives a frame at each big tier and at no other', () => {
    for (let rank = 1; rank <= KING; rank++) expect(T.road(rank).filter((x) => x.k === 'frame').map((x) => x.id)).toEqual(rank % 3 ? [] : [rank / 3]);
  });
});

describe('the season', () => {
  const over = (level = 3) => {
    const x = rig(level);
    Object.assign(x.a(), { rank: 7, pts: 40, peak: 8, best: 8, promo: false });
    return x;
  };
  const nextMonth = (r: ReturnType<typeof rig>['r'], months = 1): void => {
    r.at += 31 * months * DAY;
    r.hub.look();
  };

  it('turns with the month: a big tier back, the highest tier owed, taken once', () => {
    const { r, a, arena } = over();
    const said = r.hear('season'), was = r.hub.clock.season;
    expect(a().season).toBe(was);
    nextMonth(r);
    expect(a()).toMatchObject({ season: was + 1, rank: 4, pts: 0, peak: 4, best: 8, owed: 8 });
    expect(said).toEqual([{ season: was, peak: 8 }]);
    const now = r.hub.clock.moment();
    expect(arena.greets(r.save, now)).toBe('arena.season');
    arena.seasonSeen();
    expect(arena.greets(r.save, now)).toBeNull();
    const gems = r.save.meta.gems;
    expect(arena.takeSeason().map((x) => x.k)).toEqual(T.season[2]!.map((x) => x.k).filter((k) => k !== 'skin'));
    expect(r.save.meta.gems - gems).toBe(120);
    expect(arena.takeSeason()).toEqual([]);
    r.hub.look();
    expect(said.length).toBe(1);
  });

  it('leaves the skin out of the version before the skins, and only there', () => {
    const at = (level: number): (number | undefined)[] => {
      const { r, arena } = over(level);
      nextMonth(r);
      return arena.takeSeason().filter((x) => x.k === 'skin').map((x) => x.id);
    };
    const inTable = T.season[2]!.filter((x) => x.k === 'skin').map((x) => x.id);
    expect(inTable.length).toBe(1);
    expect(at(4)).toEqual([]);
    expect(at(5)).toEqual(inTable);
  });

  it('several months away are one season\'s end; one never taken is given when the next ends', () => {
    const { r, a } = over();
    nextMonth(r, 4);
    expect(a()).toMatchObject({ rank: 4, owed: 8 });
    const gems = r.save.meta.gems;
    nextMonth(r);
    expect(r.save.meta.gems - gems).toBe(120);
    expect(a()).toMatchObject({ rank: 1, owed: 4 });
  });

  it('one given unasked is noted for the player in the write that gives it, and told once', () => {
    const { r, a, arena } = over();
    nextMonth(r);
    expect(a()).toMatchObject({ owed: 8, told: -1 });
    r.hub.persist();
    const notes: Array<[number, number]> = [];
    r.hub.bus.on('grant', () => void notes.push([JSON.parse(r.disk).meta.arena.told, JSON.parse(r.disk).meta.arena.owed]));
    const gems = r.save.meta.gems, says = arena.seasonPay(8);
    nextMonth(r);
    expect(notes[0]).toEqual([8, -1]);
    expect(a()).toMatchObject({ told: 8, owed: 4 });
    expect(r.save.meta.gems - gems).toBe(says.find((x) => x.k === 'gems')!.n);
    arena.toldSeen();
    expect(JSON.parse(r.disk).meta.arena).toMatchObject({ told: -1, owed: 4 });
    // one the player took is nothing to tell of
    arena.takeSeason();
    nextMonth(r);
    expect(a().told).toBe(-1);
  });

  it('waits for the version that has seasons, and then counts what was climbed before', () => {
    const { r, a } = over(2);
    nextMonth(r, 3);
    expect(a()).toMatchObject({ season: -1, rank: 7, peak: 8, owed: -1 });
    const later = metaRig({ level: 3, save: r.save, at: r.at });
    later.hub.start();
    expect(later.save.meta.arena).toMatchObject({ season: later.hub.clock.season, rank: 7, peak: 8, owed: -1 });
  });

  it('of somebody who never played here ends without a word; one match lost is enough for it', () => {
    const { r, a, arena, play } = rig(3);
    nextMonth(r);
    expect(a()).toMatchObject({ season: r.hub.clock.season, owed: -1 });
    expect(arena.greets(r.save, r.hub.clock.moment())).toBeNull();
    expect(arena.dots(r.save)).toBe(0);
    play(false);
    nextMonth(r);
    expect(a().owed).toBe(0);
    expect(arena.greets(r.save, r.hub.clock.moment())).toBe('arena.season');
  });

  it('does not turn under a match being played: its result counts first', () => {
    const { r, a, arena } = over();
    Object.assign(a(), { rank: 5, pts: roomOf(5), promo: true, peak: 5 });
    arena.begin(arena.rival());
    nextMonth(r);
    expect(a().promo).toBe(true);
    r.hub.bus.emit('match', done(true));
    expect(a()).toMatchObject({ owed: 6, rank: 3 });
  });
});

describe('a month that ends under a match', () => {
  /** The last second of November 2026 (UTC): as the match begins there is one second of it left. */
  const LAST = Date.UTC(2026, 10, 30, 23, 59, 59);
  const month = (level: number, how: 'match' | 'leave' | 'reload' | 'none') => {
    const r = metaRig({ level, save: grownSave(), at: LAST }), arena = r.hub.registry.get('arena');
    const sent: number[] = [];
    const at = {
      leaderboardReady: () => true, submitScore: (_: string, n: number) => void sent.push(n),
      topScores: async () => [], monthScores: async () => [],
    };
    arena.board = new RatingBoard(at, r.hub);
    r.hub.start();
    const was = r.hub.clock.season;
    Object.assign(r.save.meta.arena, { rank: 7, pts: 40, peak: 7, best: 7, wins: 9 });
    arena.begin(arena.rival());
    r.at += 5 * 60 * 1000;
    if (how === 'match') r.hub.bus.emit('match', done(true));
    if (how === 'leave') arena.leave();
    if (how !== 'reload') return { r, arena, sent, was, a: r.save.meta.arena };
    const next = metaRig({ level, save: stored(JSON.parse(r.disk)), at: r.at }), again = next.hub.registry.get('arena');
    again.board = new RatingBoard(at, next.hub);
    next.hub.start();
    return { r: next, arena: again, sent, was, a: next.save.meta.arena };
  };

  it('its result is the old season\'s, and the new one\'s board gets the rating after the step back', () => {
    for (const how of ['match', 'leave', 'reload'] as const) {
      const { r, a, arena, sent, was } = month(3, how);
      expect(r.hub.clock.season, how).toBe(was + 1);
      expect(a, how).toMatchObject({ season: was + 1, rank: 4, pts: 0, owed: 7, wins: how === 'match' ? 10 : 9, losses: how === 'match' ? 0 : 1 });
      expect(sent, how).toEqual([(was + 1) * 100000 + ratingOf({ rank: 4, pts: 0 })]);
      expect(arena.rating, how).toBe(ratingOf({ rank: 4, pts: 0 }));
    }
  });

  it('and never was turns the season all the same, and nobody is told a rating', () => {
    const { arena, r, sent, a, was } = month(3, 'none');
    arena.void();
    expect(a).toMatchObject({ season: was + 1, rank: 4, owed: 7, wins: 9, losses: 0 });
    expect(r.hub.save.meta.seen['arena.on']).toBeUndefined();
    expect(sent).toEqual([]);
  });

  it('that lifts the peak lifts what the old season pays', () => {
    const r = metaRig({ level: 3, save: grownSave(), at: LAST }), arena = r.hub.registry.get('arena');
    r.hub.start();
    Object.assign(r.save.meta.arena, { rank: 7, pts: roomOf(7) - 1, peak: 7, best: 7, wins: 9 });
    arena.begin(arena.rival());
    r.at += 5 * 60 * 1000;
    r.hub.bus.emit('match', done(true));
    expect(r.save.meta.arena).toMatchObject({ owed: 8, rank: 5, peak: 5 });
  });

  it('before there are seasons the board is told as ever', () => {
    const { sent, was, a } = month(2, 'match');
    expect(a).toMatchObject({ season: -1, rank: 7, pts: 55 });
    expect(sent).toEqual([(was + 1) * 100000 + ratingOf({ rank: 7, pts: 55 })]);
  });
});

describe('rivals', () => {
  it('stand near the player\'s tier, with a power of it, and play every way', () => {
    const { a, arena, play } = rig();
    const styles = new Set<number>(), names: string[] = [];
    for (let i = 0; i < 200; i++) {
      Object.assign(a(), { rank: i % 16, pts: 0, promo: false });
      const rival = arena.rival();
      expect(Math.abs(rival.tier - a().rank)).toBeLessThanOrEqual(1);
      expect(rival.power / tierOf(a().rank).base).toBeGreaterThan(0.93);
      expect(rival.power / tierOf(a().rank).base).toBeLessThan(1.07);
      expect(rival.frame).toBeLessThanOrEqual(5);
      styles.add(rival.style!);
      expect(names.slice(-12)).not.toContain(rival.name);
      names.push(rival.name);
      play(i % 2 === 0);
    }
    expect(styles.size).toBe(5);
    expect(a().names.length).toBe(12);
  });

  it('are called by three hundred names, none twice or too long, and by what the boards say', () => {
    expect(NAMES.length).toBeGreaterThanOrEqual(300);
    expect(new Set(NAMES).size).toBe(NAMES.length);
    expect(NAMES.filter((n) => !n || [...n].length > 14)).toEqual([]);
    const names = new RivalNames();
    names.learn(['Player 3', 'You', '', '  ', 'A name far too long to show', 'Mirabel', 'Mirabel', null as unknown as string]);
    expect(names.learned).toBe(1);
  });
});

describe('a rival\'s name', () => {
  const READ = Array.from({ length: 400 }, (_, i) => `Board_${i}`);
  /** Plays until the next rival is called by a name read off a board. */
  const fromBoard = () => {
    const x = rig();
    x.arena.names.learn(READ);
    for (let i = 0; i < 60 && !READ.includes(x.arena.rival().name); i++) x.play(i % 2 === 0);
    expect(READ).toContain(x.arena.rival().name);
    return x;
  };

  it('is the same after a reload that has read no board, and so is the rest of the rival', () => {
    const { r, arena } = fromBoard(), was = arena.rival();
    expect(rig(2, stored(JSON.parse(r.disk))).arena.rival()).toEqual(was);
  });

  it('stays through a match that never was, though it is among those met', () => {
    const { r, arena } = rig(), was = arena.rival();
    arena.begin(was);
    arena.void();
    expect(rig(2, stored(JSON.parse(r.disk))).arena.rival()).toEqual(was);
  });

  it('is not the player\'s own off the list written by hand either', () => {
    const names = new RivalNames(), rng = new Prng(7);
    names.notMe(NAMES[0]);
    for (let i = 0; i < 6000; i++) expect(names.pick(rng, [])).not.toBe(NAMES[0]);
  });

  it('goes with its match: the next one is called something else, and one write keeps each', () => {
    const { r, arena, play } = rig(), first = arena.rival().name, writes = r.writes;
    for (let i = 0; i < 5; i++) arena.rival();
    expect(r.writes).toBe(writes);
    play(true);
    const next = arena.rival().name;
    expect(next).not.toBe(first);
    expect(JSON.parse(r.disk).meta.arena.foe[1]).toBe(next);
  });

  it('of nobody\'s choice fits too, and one no name could be is made anew', () => {
    const names = new RivalNames();
    for (const { word, hex } of UNNAMED) expect(names.keeps(word + (hex ? 'a1b2c3' : '91000')), word).toBe(true);
    const { r, arena } = rig(), was = arena.rival().name;
    for (const bad of [[], ['x'], [r.save.meta.arena.foe[0]!, 'x'.repeat(150)], ['another key', 'Mirabel']]) {
      const save = JSON.parse(r.disk);
      save.meta.arena.foe = bad;
      expect(rig(2, stored(save)).arena.rival().name).toBe(was);
    }
  });

  it('is never the player\'s own on the boards, however late that is known', async () => {
    const r = metaRig({ level: 2, save: grownSave() }), arena = r.hub.registry.get('arena');
    let me: string | null = null;
    const rows = [' mirabel ', 'Ada'].map((name, i) => ({ rank: i + 1, name, score: 9 - i }));
    const board = (arena.board = new RatingBoard({
      leaderboardReady: () => true, submitScore: () => undefined, topScores: async () => rows, monthScores: async () => rows, playerName: () => me,
    }, r.hub));
    r.hub.start();
    await board.learn();
    me = 'Mirabel';
    await board.rows();
    const met = new Set<string>();
    for (let i = 0; i < 120; i++) {
      met.add(arena.rival().name.trim().toLowerCase());
      arena.begin(arena.rival());
      r.hub.bus.emit('match', done(i % 2 === 0));
    }
    expect(met).toContain('ada');
    expect(met).not.toContain('mirabel');
  });
});

describe('a save that is not as it should be', () => {
  it('nonsense in it breaks nothing', () => {
    const save = JSON.parse(JSON.stringify(grownSave()));
    save.meta.arena = { season: 'x', rank: 99, pts: -4, peak: null, best: 3, promo: 1, streak: {}, road: 40, owed: 'a', names: 'no' };
    save.meta.seen = { [ON]: 'yes' };
    const { arena, r, play } = rig(3, stored(save));
    arena.takeRoad();
    arena.takeSeason();
    play(true);
    play(false);
    expect(arena.dots(r.save)).toBeGreaterThanOrEqual(0);
    expect(arena.rival().power).toBeGreaterThan(0);
  });

  it('below its version nothing happens', () => {
    for (const level of [0, 1]) {
      const { r, a } = rig(level);
      r.at += 40 * DAY;
      r.hub.look();
      expect(a()).toEqual(grownSave().meta.arena);
      expect(r.sent.filter(([n]) => n === 'arena_end')).toEqual([]);
    }
  });
});
