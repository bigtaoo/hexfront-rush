import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AppState, Game } from './game';
import { LateSave } from './lateSave';
import { freshSave, type Save } from './save';

vi.mock('./dom', () => ({ updateMuteIcon: vi.fn() }));
afterEach(() => void vi.unstubAllGlobals());

/** The little of a Game a late save reaches; the platform's storage holds `stored`. */
function rig(stored: Partial<Save>) {
  const save = freshSave();
  const g = {
    save, state: 'menu' as AppState, mode: 'demo', tut: null as object | null,
    platform: {
      storage: { getItem: () => JSON.stringify({ ...freshSave(), ...stored }), setItem: vi.fn() },
      adoptLateSave: vi.fn(() => true), submitScore: vi.fn(),
    },
    hub: { reopen: vi.fn() }, introFlag: { wire: vi.fn() },
    toMenu: vi.fn(() => g.late.settle()),
    late: null as unknown as LateSave,
  };
  g.late = new LateSave(g as unknown as Game);
  return g;
}

describe('a host save that comes after the session has begun', () => {
  it('takes the place of the one on the menu at once, in the same object, and only once', () => {
    const g = rig({ tutorialDone: true }), held = g.save;
    g.late.came();
    expect([held.tutorialDone, g.hub.reopen.mock.calls.length, g.introFlag.wire.mock.calls.length]).toEqual([true, 1, 1]);
    expect(g.platform.submitScore).toHaveBeenCalledWith('stars', 0);
    g.toMenu();
    expect(g.platform.adoptLateSave).toHaveBeenCalledTimes(1);
  });

  it.each(['match', 'result', 'online', 'boot'] as const)('waits while the game is at "%s", until the way back', (state) => {
    const g = rig({ tutorialDone: true });
    g.state = state;
    g.late.came();
    expect([g.toMenu.mock.calls.length, g.save.tutorialDone]).toEqual([0, false]);
    g.toMenu();
    expect(g.save.tutorialDone).toBe(true);
  });

  it('ends the tutorial that the empty save had started by itself', () => {
    const g = rig({ tutorialDone: true });
    Object.assign(g, { state: 'match', mode: 'solo', tut: {} });
    g.late.came();
    expect(g.toMenu).toHaveBeenCalledTimes(1);
  });

  it('changes nothing when the platform has none to give after all', () => {
    const g = rig({ tutorialDone: true });
    g.platform.adoptLateSave.mockReturnValue(false);
    g.late.came();
    expect([g.save.tutorialDone, g.hub.reopen.mock.calls.length]).toEqual([false, 0]);
  });
});
