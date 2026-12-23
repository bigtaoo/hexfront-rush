import { describe, expect, it } from 'vitest';
import { SafeStore } from '../platform/types';
import { META_STATE } from './meta/core/metaState';
import { META_V } from './metaSave';
import { SAVE_KEY, freshSave, loadSave, persist } from './save';

const store = (raw?: string) => {
  const s = new SafeStore(null);
  if (raw !== undefined) s.setItem(SAVE_KEY, raw);
  return s;
};

describe('save', () => {
  it('starts fresh with nothing stored or a corrupt value', () => {
    expect(loadSave(store())).toEqual(freshSave());
    expect(loadSave(store('{nope'))).toEqual(freshSave());
    expect(loadSave(store('42'))).toEqual(freshSave());
  });

  it('round-trips', () => {
    const s = store();
    const save = {
      tutorialDone: true, wins: 3, losses: 2, draws: 1, muted: true, musicOff: false, musicHeld: true, shareReplays: false,
      stages: [7, 1, 3], best: [95, 0, 210], skirmish: 2, dailyDay: 20400, dailyGoals: 5, streak: 3, streakDay: 20400,
      dailyWins: 9, hints: 5, ach: 0x41, hard: [1, 7], hardBest: [140, 0], quality: 2, vibrate: false,
      sfxVol: 65, musicVol: 0, lossStage: 4, lossRun: 3, sessions: 12, firstDay: 20390, lang: 'de', calm: true, hudSeen: 5,
      slump: 3, winRun: 1, fastLoss: true, lastDay: 20399, rev: 41,
      metaV: META_V, codex: { units: { militia: 4, guard: 6 }, builds: { base: 6, mine: 2 }, events: { chest: 1 } }, starsSeen: 9, boardTheme: 'desert', banner: 1,
      title: 2, paint: 3, meta: { ...META_STATE.fresh(), crowns: 120, gems: 40 },
    };
    persist(s, save);
    expect(loadSave(s)).toEqual(save);
  });

  it('falls back field by field on foreign values', () => {
    const got = loadSave(
      store(JSON.stringify({ tutorialDone: 'yes', wins: -4, losses: 2.7, draws: 'x', muted: 1, shareReplays: 'no', stages: [9, 'a', 3], skirmish: 9, dailyDay: 'x', streak: -1 })),
    );
    // (an old save's castle and guard stood in its 2 matches: metaSave.ts)
    expect(got).toEqual({ ...freshSave(), losses: 2, stages: [0, 0, 3], codex: { units: { guard: 2 }, builds: { base: 2 }, events: {} } });
  });

  it('reads a save from before the music switch and the daily count', () => {
    const got = loadSave(store(JSON.stringify({ muted: true, streak: 4 })));
    expect(got.musicOff).toBe(true);
    expect(got.dailyWins).toBe(4);
    expect(loadSave(store(JSON.stringify({ muted: true, musicOff: false }))).musicOff).toBe(false);
  });

  it('reads a save from before the luck (D169) as a fresh slate', () => {
    const got = loadSave(store(JSON.stringify({ wins: 4, slump: 9, winRun: -1, fastLoss: 'yes', lastDay: 'x' })));
    expect([got.slump, got.winRun, got.fastLoss, got.lastDay]).toEqual([0, 0, false, -1]);
    expect(loadSave(store(JSON.stringify({ slump: 4 }))).slump).toBe(4);
  });

  it('reads a save from before Hard and the settings', () => {
    const got = loadSave(store(JSON.stringify({ stages: [7], quality: 9, vibrate: 'no' })));
    expect(got.hard).toEqual([]);
    expect(got.hardBest).toEqual([]);
    expect(got.quality).toBe(0);
    expect(got.vibrate).toBe(true);
    expect(got.sfxVol).toBe(100);
    expect(got.musicVol).toBe(100);
  });

  it('reads the volumes only within 0..100', () => {
    const got = loadSave(store(JSON.stringify({ sfxVol: 140, musicVol: -5 })));
    expect(got.sfxVol).toBe(100);
    expect(got.musicVol).toBe(100);
    expect(loadSave(store(JSON.stringify({ sfxVol: 0, musicVol: 35 }))).musicVol).toBe(35);
  });

  it('reads the loss run and the session facts only within their range', () => {
    for (const lossStage of [99, -5, 1.5, 'x']) expect(loadSave(store(JSON.stringify({ lossStage }))).lossStage).toBe(-1);
    expect(loadSave(store(JSON.stringify({ lossRun: -2 }))).lossRun).toBe(0);
    for (const firstDay of ['x', -3, 1e9]) expect(loadSave(store(JSON.stringify({ firstDay }))).firstDay).toBe(-1);
    // -2: a player from before the count (telemetry.ts BEFORE_COUNT) stays one
    expect(loadSave(store(JSON.stringify({ firstDay: -2 }))).firstDay).toBe(-2);
    expect(loadSave(store(JSON.stringify({ sessions: -4 }))).sessions).toBe(0);
  });

  it('reads the language, reduced motion and the HUD labels seen, else the defaults', () => {
    for (const lang of ['xx', 7, null, 'EN']) expect(loadSave(store(JSON.stringify({ lang }))).lang).toBe('');
    expect(loadSave(store(JSON.stringify({ lang: 'pl' }))).lang).toBe('pl');
    expect(loadSave(store(JSON.stringify({ calm: 'yes' }))).calm).toBe(false);
    expect(loadSave(store(JSON.stringify({ calm: true }))).calm).toBe(true);
    for (const hudSeen of [-1, 'x', 1.5]) expect(loadSave(store(JSON.stringify({ hudSeen }))).hudSeen).toBe(0);
    expect(loadSave(store(JSON.stringify({ hudSeen: 6 }))).hudSeen).toBe(6);
  });
});
