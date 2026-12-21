// The pause's flags, and a press on the board ending a host's or an ad's pause that outlived what
// it was for (D185).
import { describe, expect, it } from 'vitest';
import { PauseState } from './pauseState';

/** A solo match being played, with a platform, an ad state and telemetry that write down what they get. */
function match() {
  const log: string[] = [];
  const ads = { paused: false, offScreen: () => void ((ads.paused = false), log.push('offScreen')) };
  let now = 0;
  const g = {
    state: 'match',
    mode: 'solo',
    eng: { phase: 1 },
    platform: {
      gameplayStart: () => void log.push('start'),
      gameplayStop: () => void log.push('stop'),
      dropHostPause: () => void log.push('dropHost'),
    },
    controls: { clear: () => void log.push('clear') },
    sound: { applyMute: () => {} },
    ads,
    tele: { stalePause: (source: string, sec: number) => void log.push(`stale ${source} ${sec}`) },
    show: () => {},
  };
  const p = new PauseState(g as unknown as ConstructorParameters<typeof PauseState>[0], () => now);
  return { p, log, ads, at: (ms: number) => void (now = ms) };
}

describe('the pause', () => {
  it('stops the match for the host and goes on when the host says so, the press doing nothing to it', () => {
    const { p, log } = match();
    p.setHostPaused(true);
    expect(p.paused).toBe(true);
    p.setHostPaused(false);
    expect(p.paused).toBe(false);
    p.wake();
    expect(log).toEqual(['stop', 'clear', 'start']);
  });

  it('ends a host pause a press on the board outlived, telling the platform and telemetry how long it held', () => {
    const { p, log, at } = match();
    at(2_000);
    p.setHostPaused(true);
    at(9_400);
    p.wake();
    expect(p.paused).toBe(false);
    expect(log).toEqual(['stop', 'clear', 'dropHost', 'stale host 7', 'start']);
    // and a host pause after it is one of its own
    at(20_000);
    p.setHostPaused(true);
    expect(p.paused).toBe(true);
    at(21_000);
    p.wake();
    expect(log.at(-2)).toBe('stale host 1');
  });

  it('ends an ad’s pause the same way, the ad taken off the screen', () => {
    const { p, log, ads } = match();
    ads.paused = true;
    p.refresh();
    p.wake();
    expect(p.paused).toBe(false);
    expect(log).toEqual(['stop', 'clear', 'offScreen', 'stale ad 0', 'start']);
  });

  it('leaves a hidden page and the player’s own pause alone', () => {
    const { p, log } = match();
    p.setHidden(true);
    p.wake();
    expect(p.paused).toBe(true);
    p.setHidden(false);
    p.setUserPause(true);
    p.wake();
    expect(p.paused).toBe(true);
    expect(log.filter((l) => l.startsWith('stale'))).toEqual([]);
  });

  it('a press under the player’s pause still ends a stale host pause beneath it, and the match stays paused', () => {
    const { p, log } = match();
    p.setHostPaused(true);
    p.setUserPause(true);
    p.wake();
    expect(p.paused).toBe(true);
    expect(log).toContain('dropHost');
    p.setUserPause(false);
    expect(p.paused).toBe(false);
  });

  it('says how long a host’s pause has held, not on a hidden page nor with none on (D347)', () => {
    const { p, at } = match();
    expect(p.heldMs()).toBe(-1);
    at(1_000);
    p.setHostPaused(true);
    at(3_500);
    expect(p.heldMs()).toBe(2_500);
    p.setHidden(true);
    expect(p.heldMs()).toBe(-1);
    p.setHidden(false);
    p.wake();
    expect(p.heldMs()).toBe(-1);
  });
});
