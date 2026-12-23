// Whom the arena puts against the player: near them in power, the same one until the match is played, and
// called by a name that a reload keeps and that is never the player's own (D551).

import { describe, expect, it } from 'vitest';
import { Prng } from '../../../sim/prng';
import { grownSave, metaRig } from '../../../test/metaRig';
import { tierOf } from '../core/tierTable';
import { done, rig, stored } from './arenaRig';
import { NAMES, UNNAMED } from './nameList';
import { RatingBoard } from './RatingBoard';
import { RivalNames } from './RivalNames';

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
