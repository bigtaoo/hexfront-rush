import { describe, expect, it } from 'vitest';
import { hex, playMatch } from '../test/scriptedPlayer';
import { Engine } from './engine';
import golden from './golden.json';
import { makeCmd, type Cmd } from './input';
import type { Replay } from './replay';
import { ENGINE_VERSION, OLDEST_PLAYED, OFFER_LIST, PHASE_PLAY } from './rules';
import { ReplayRun } from './replayRun';

// Determinism suite for the lockstep sim. golden.json pins the final hash of six whole matches;
// change it only together with an ENGINE_VERSION bump after an intended rules change
// (UPDATE_GOLDEN=1 npx vitest run src/sim/golden.test.ts prints the new values). The version is part
// of the hashed state, so a bump changes all six even when play does not: v42.test.ts is what shows
// that 43's and 44's are 42's matches.

const SEEDS = [1, 42, 9001] as const;

describe('golden hashes', () => {
  it('golden.json is for this engine version', () => {
    expect(golden.v).toBe(ENGINE_VERSION);
  });
  for (const seed of SEEDS) {
    // Two whole matches per seed, and since D134 a whole match is a much longer thing than it was:
    // the rule that keeps a card off the enemy's ground made the endgame slower, so a match that
    // used to end at minute six now often runs to the 25-minute valve -- seed 42 went from under a
    // second to 23 s here, which the 30 s default timed out on CI. It is the work the test is for,
    // so it gets the same room as the replay tests below rather than waiting to go red.
    it(`seed ${seed}: AI vs AI and scripted vs AI end on the pinned state`, () => {
      const ai = hex(playMatch(seed, { aiBlue: true }).engine.hash());
      const human = hex(playMatch(seed).engine.hash());
      if (process.env.UPDATE_GOLDEN) console.log(`golden v${ENGINE_VERSION} seed ${seed}: ai ${ai} human ${human}`);
      expect(ai).toBe(golden.ai[String(seed) as keyof typeof golden.ai]);
      expect(human).toBe(golden.human[String(seed) as keyof typeof golden.human]);
    }, 180_000);
  }
});

describe('determinism', () => {
  it('two runs agree at every 30-tick checkpoint', () => {
    const a = playMatch(77, { hashEvery: 30 });
    const b = playMatch(77, { hashEvery: 30 });
    expect(a.hashes.length).toBeGreaterThan(50);
    expect(b.hashes).toEqual(a.hashes);
  });

  // three whole matches, one of them hashing all of its state every single tick: seconds of work
  // on a quiet machine and minutes of it on a CI runner whose two cores are shared with the rest
  // of the suite, where the 30 s default timed it out. The work is the point, so it gets the room.
  it('hashing every tick and restoring snapshots change nothing', () => {
    const plain = playMatch(5150).engine.hash();
    expect(playMatch(5150, { hashEvery: 1 }).engine.hash()).toBe(plain);
    expect(hex(playMatch(5150, { restoreEvery: 457 }).engine.hash())).toBe(hex(plain));
  }, 180_000);

  it('a snapshot is plain JSON', () => {
    const e = new Engine({ seed: 5150, aiBlue: true, aiRed: true });
    while (e.tick < 2000) e.step(null);
    const text = JSON.stringify(e.snapshot());
    expect(text.length).toBeGreaterThan(1000);
    expect(Engine.restore(JSON.parse(text)).hash()).toBe(e.hash());
  });
});

describe('replays', () => {
  const m = playMatch(31337);
  const text = JSON.stringify(m.engine.makeReplay(m.log));

  // the whole match played a second time from its log, which since D134 is a long match: 19 s
  // here and 32 s on a CI runner, where the 30 s default timed it out. The forfeit test below
  // stops at the first bad tick and stays cheap, so it keeps the default.
  it('reproduce the match from JSON', () => {
    const back = new ReplayRun(JSON.parse(text) as Replay);
    expect(back.ok).toBe(true);
    expect(back.engine.hash()).toBe(m.engine.hash());
  }, 180_000);

  it('notice a forfeit slipped in halfway', () => {
    const bad = JSON.parse(text) as Replay;
    const mid = Math.floor(bad.log.length / 2);
    bad.log.splice(mid, 0, [bad.log[mid]![0]!, 1, -1, 0, 0, 1]);
    const res = new ReplayRun(bad);
    expect(res.ok).toBe(false);
    expect(res.firstBad).toBeGreaterThan(0);
  });

  it('refuse a replay from another engine version', () => {
    const old = JSON.parse(text) as Replay;
    old.v = OLDEST_PLAYED - 1;
    expect(() => new ReplayRun(old)).toThrow();
  });
});

describe('commands', () => {
  it('junk commands are ignored and the state stays integer', () => {
    const e = new Engine({ seed: 3, aiRed: true });
    const junk = [
      { owner: 9, flip: 5, ff: 0 },
      { owner: 1, flip: 99999, ff: 0 },
      { owner: 1, flip: -5, ff: 0 },
      { owner: 1, flip: 2.5, ff: 0 },
      { owner: 1, flip: e.blds.find((b) => b.team === 2)!.tile, ff: 0 },
    ];
    // and blue tapping every tile that is only a red offer
    e.team[2]!.offers.forEach((o, i) => {
      if (o >= 0 && e.team[1]!.offers[i]! < 0) junk.push({ owner: 1, flip: i, ff: 0 });
    });
    const cmds = junk as unknown as Cmd[];
    expect(() => {
      for (let i = 0; i < 600; i++) {
        e.step(cmds);
        e.hash();
      }
    }).not.toThrow();
    expect(e.blds.filter((b) => b.team === 1).length).toBe(1);
    expect(Number.isInteger(e.team[1]!.gold)).toBe(true);
  });

  it('flipping an own card builds it on that tick', () => {
    const e = new Engine({ seed: 5 });
    while (e.phase !== PHASE_PLAY) e.step([]);
    const T = e.team[1]!;
    const ti = T.offers.findIndex((o) => o >= 0 && OFFER_LIST[o]!.cost <= T.gold && OFFER_LIST[o]!.kind !== 'mystery');
    expect(ti).toBeGreaterThanOrEqual(0);
    const g0 = T.gold;
    const n0 = e.blds.length;
    e.step([makeCmd(1, ti, 0)]);
    expect(e.blds.length).toBe(n0 + 1);
    expect(e.tiles[ti]!.bld).toBeTruthy();
    expect(e.tiles[ti]!.owner).toBe(1);
    expect(g0 - T.gold).toBeGreaterThan(0);
  });
});
