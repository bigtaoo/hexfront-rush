import { describe, expect, it } from 'vitest';
import { FaultGuard, RECOVER_GAP_MS } from './faultGuard';
import { RESTART_GAP_MS, RESTART_KEY, RestartMark } from './restartMark';

describe('RestartMark', () => {
  it('remembers a restart for RESTART_GAP_MS', () => {
    const m = new Map<string, string>();
    const store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    const r = new RestartMark(() => store);
    expect(r.lately(1000)).toBe(false);
    r.mark(1000);
    expect(r.lately(1000 + RESTART_GAP_MS - 1)).toBe(true);
    expect(r.lately(1000 + RESTART_GAP_MS)).toBe(false);
  });

  it('says no where storage is missing or throws', () => {
    const fail = (): never => {
      throw new Error('denied');
    };
    expect(new RestartMark(() => undefined).lately()).toBe(false);
    const failing = new RestartMark(() => ({ getItem: fail, setItem: fail }));
    expect(() => failing.mark()).not.toThrow();
    expect(failing.lately()).toBe(false);
  });

  it('counts as restarted where no restart can be marked (Playgama, null), so the guard never reloads there', () => {
    const none = new RestartMark(() => null);
    expect(none.lately()).toBe(true);
    expect(() => none.mark()).not.toThrow();
    let t = 0;
    const g = new FaultGuard(() => {}, () => t, none);
    const acts = new Set<string>();
    for (let i = 0; i < 50; i++) {
      t = i * RECOVER_GAP_MS;
      acts.add(g.decide().act);
    }
    expect(acts.has('restart')).toBe(false);
    expect(acts.has('recover')).toBe(true);
  });

  it('on Playgama keeps the mark in the history entry, next to the state already there', () => {
    let state: unknown = { replay: 'x' };
    const h = { get state() { return state; }, replaceState: (s: unknown) => void (state = s) };
    const store = RestartMark.inHistory(h as unknown as History)!;
    const r = new RestartMark(() => store);
    expect(r.lately(1000)).toBe(false);
    r.mark(1000);
    expect(state).toEqual({ replay: 'x', [RESTART_KEY]: '1000' });
    expect(r.lately(1000 + RESTART_GAP_MS - 1)).toBe(true);
    expect(r.lately(1000 + RESTART_GAP_MS)).toBe(false);
    state = null; // a page without state of its own
    r.mark(5);
    expect(state).toEqual({ [RESTART_KEY]: '5' });
    expect(RestartMark.inHistory(undefined)).toBeNull();
  });
});
