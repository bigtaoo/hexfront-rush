import { describe, expect, it } from 'vitest';
import { FaultGuard, RECOVER_GAP_MS, REPORT_GAP_MS, STRIKE_MS, STRIKES } from './faultGuard';
import { RestartMark } from './restartMark';

/** A guard on a clock the test sets; `canRestart` false: no restart can be marked (it rests). */
function guard(canRestart = true): { g: FaultGuard; at(ms: number): void } {
  let t = 0;
  return { g: new FaultGuard(() => {}, () => t, new RestartMark(() => (canRestart ? undefined : null))), at: (ms) => (t = ms) };
}

describe('FaultGuard', () => {
  it('recovers from the first fault and reports it', () => {
    const { g } = guard();
    expect(g.decide()).toEqual({ report: true, act: 'recover' });
  });

  it('waits while a recovery is fresh and reports at most once per gap', () => {
    const { g, at } = guard();
    g.decide();
    at(RECOVER_GAP_MS - 1);
    expect(g.decide()).toEqual({ report: false, act: 'wait' });
    at(RECOVER_GAP_MS);
    expect(g.decide()).toEqual({ report: false, act: 'recover' });
    at(REPORT_GAP_MS);
    expect(g.decide().report).toBe(true);
  });

  it('restarts once recoveries keep failing', () => {
    const { g, at } = guard();
    const acts: string[] = [];
    for (let i = 0; i < STRIKES; i++) {
      at(i * RECOVER_GAP_MS);
      acts.push(g.decide().act);
    }
    expect(acts).toEqual([...Array<string>(STRIKES - 1).fill('recover'), 'restart']);
  });

  it('rests and then recovers again where it cannot restart (it just restarted)', () => {
    const { g, at } = guard(false);
    for (let i = 0; i < STRIKES; i++) {
      at(i * RECOVER_GAP_MS);
      g.decide();
    }
    const rested = (STRIKES - 1) * RECOVER_GAP_MS;
    at(rested + STRIKE_MS - 1);
    expect(g.decide().act).toBe('wait');
    at(rested + STRIKE_MS);
    expect(g.decide().act).toBe('recover');
    at(rested + 10 * STRIKE_MS);
    expect(g.decide().act).toBe('recover');
  });

  it('forgets recoveries older than the strike window', () => {
    const { g, at } = guard();
    for (let i = 0; i < STRIKES * 3; i++) {
      at(i * STRIKE_MS);
      expect(g.decide().act).toBe('recover');
    }
  });
});
