// Saves as the released versions wrote them (metaV none, 1 and 2), moved up through loadSave: the
// meta game comes in fresh and nothing the player had is lost.

import { describe, expect, it } from 'vitest';
import { SafeStore } from '../../../platform/types';
import { SAVE_KEY, loadSave, persist, type Save } from '../../save';
import { META_V } from '../../metaSave';
import { META_STATE } from './metaState';

const load = (raw: unknown): Save => {
  const s = new SafeStore(null);
  s.setItem(SAVE_KEY, typeof raw === 'string' ? raw : JSON.stringify(raw));
  return loadSave(s);
};
/** Written and read back; its count of the writes (save.ts rev) is not what is moved up. */
const again = (save: Save): Save => {
  const s = new SafeStore(null);
  persist(s, { ...save, rev: save.rev - 1 });
  return loadSave(s);
};

const COMMON = {
  tutorialDone: true, wins: 31, losses: 12, draws: 2, muted: false, musicOff: true, musicHeld: false, shareReplays: true,
  stages: [7, 7, 5, 3, 1], best: [91, 120, 133, 180, 240], skirmish: 2, dailyDay: 20700, dailyGoals: 3, streak: 4, streakDay: 20700,
  dailyWins: 6, hints: 3, ach: 0x23, hard: [1], hardBest: [150], quality: 1, vibrate: true, sfxVol: 70, musicVol: 40,
  lossStage: 5, lossRun: 1, sessions: 17, firstDay: 20660, lang: 'fr', calm: false, hudSeen: 3, slump: 0, winRun: 2, fastLoss: false, lastDay: 20700,
};
const CODEX = { units: { militia: 400, guard: 45 }, builds: { base: 45, mine: 80 }, events: { chest: 12 } };
const V1 = { ...COMMON, metaV: 1, codex: CODEX, starsSeen: 14, boardTheme: 'snow', banner: 2 };
const V2 = { ...COMMON, metaV: 2, codex: CODEX, starsSeen: 14, boardTheme: 'snow', banner: 2, title: 3, paint: 4 };

describe('a save from before the meta game', () => {
  for (const [name, old] of [['v0', COMMON], ['v1', V1], ['v2', V2]] as const) {
    it(`${name}: keeps every field and gets a fresh meta game`, () => {
      const got = load(old);
      const { metaV: _, ...kept } = old as Record<string, unknown>;
      expect(got).toMatchObject(kept);
      expect(got.metaV).toBe(META_V);
      expect(got.meta).toEqual(META_STATE.fresh());
    });

    it(`${name}: moving it up twice is moving it up once`, () => {
      const once = load(old);
      expect(again(once)).toEqual(once);
      expect(again(again(once))).toEqual(once);
    });

    it(`${name}: a stray meta field in it is not believed`, () => {
      expect(load({ ...old, meta: { gems: 1e6, crowns: 5 } }).meta).toEqual(META_STATE.fresh());
    });
  }

  it('v3: the meta game is read back as it was written', () => {
    const s = load(V2);
    Object.assign(s.meta, { crowns: 1200, gems: 35, xp: 900 });
    s.meta.cards[4] = 17;
    s.meta.arena.rank = 6;
    s.meta.pay.done = ['tok-1'];
    expect(again(s)).toEqual(s);
  });

  it('garbage in its place costs the meta game and not the save', () => {
    for (const meta of [null, 7, 'x', [], [1, 2], { unitLv: 'no', pay: [], gear: { items: [null, 3] } }]) {
      const got = load({ ...V2, metaV: 3, meta });
      expect(got.wins).toBe(31);
      expect(got.stages.slice(0, 5)).toEqual(COMMON.stages);
      expect(META_STATE.clean(got.meta)).toEqual(got.meta);
      expect(got.meta.unitLv).toEqual(META_STATE.fresh().unitLv);
    }
  });

  it('a version that is no version at all still gives a usable save', () => {
    for (const metaV of ['3', NaN, null, -1, 2.5, 99, {}]) {
      const got = load({ ...COMMON, metaV, meta: { crowns: 3 } });
      expect(got.metaV).toBe(META_V);
      expect(META_STATE.clean(got.meta)).toEqual(got.meta);
      expect(got.wins).toBe(31);
    }
  });
});
