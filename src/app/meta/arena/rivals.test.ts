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

  it('are called by three hundred names, none twice or too long', () => {
    expect(NAMES.length).toBeGreaterThanOrEqual(300);
    expect(new Set(NAMES).size).toBe(NAMES.length);
    expect(NAMES.filter((n) => !n || [...n].length > 14)).toEqual([]);
  });
});

describe('a rival\'s name', () => {
  it('is the same after a reload, and so is the rest of the rival', () => {
    const x = rig();
    for (let i = 0; i < 20; i++) {
      x.play(i % 2 === 0);
      expect(rig(2, stored(JSON.parse(x.r.disk))).arena.rival()).toEqual(x.arena.rival());
    }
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

  it('is one of the list or of nobody\'s choice, and what an older save took off a board goes', () => {
    const names = new RivalNames(), rng = new Prng(3);
    for (let i = 0; i < 3000; i++) {
      const name = names.pick(rng, []);
      expect(names.keeps(name), name).toBe(true);
    }
    for (const { word } of UNNAMED) for (const end of ['', 'x', '1', 'a1b2c3d4', ' 91000']) expect(names.keeps(word + end), word + end).toBe(false);
    const { r, arena } = rig(), was = arena.rival().name, [key] = r.save.meta.arena.foe;
    for (const bad of [[], ['x'], [key!, 'x'.repeat(150)], [key!, 'Board_17'], ['another key', 'Mirabel']]) {
      const save = JSON.parse(r.disk);
      save.meta.arena.foe = bad;
      expect(rig(2, stored(save)).arena.rival().name).toBe(was);
    }
  });

  it('is never one met lately, however unlucky the draw', () => {
    const names = new RivalNames(), met = NAMES.slice(0, 12).map((n) => RivalNames.id(n));
    // a draw that says the same thing every time
    const stuck = { int: (n: number) => (n === 100 ? 99 : 0) } as unknown as Prng;
    expect(names.pick(stuck, met)).toBe(NAMES[12]);
    names.notMe(NAMES[12]);
    expect(names.pick(stuck, met)).toBe(NAMES[13]);
  });

  it('is never the player\'s own, however late that is known and where no board can be read', () => {
    const r = metaRig({ level: 2, save: grownSave() }), arena = r.hub.registry.get('arena');
    let me: string | null = null;
    arena.board = new RatingBoard({
      leaderboardReady: () => false, submitScore: () => undefined, topScores: async () => [], monthScores: async () => null, playerName: () => me,
    }, r.hub);
    r.hub.start();
    for (let i = 0; i < 40; i++) {
      me = null;
      const was = arena.rival();
      me = ` ${was.name.toUpperCase()} `;
      const now = arena.rival();
      expect(now.name).not.toBe(was.name);
      expect(now).toEqual({ ...was, name: now.name });
      expect(arena.rival()).toBe(now);
      expect(r.save.meta.arena.foe[1]).toBe(now.name);
      arena.begin(now);
      r.hub.bus.emit('match', done(i % 2 === 0));
    }
  });
});
