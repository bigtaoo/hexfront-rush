import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Replay } from '../sim/replay';
import { ENGINE_VERSION, OLDEST_PLAYED, TEAM_BLUE } from '../sim/rules';
import { makeConfig } from '../sim/setup';
import type { Game } from './game';
import { WatchMode } from './watchMode';

/** The little of a Game that starting a replay reaches. */
function fakeGame() {
  return {
    tele: { quit: vi.fn() },
    recorder: { end: vi.fn() },
    platform: { gameplayStop: vi.fn() },
    online: { stop: vi.fn() },
    sound: { music: vi.fn() },
    show: vi.fn(),
    setupEngine: vi.fn(),
    mode: 'demo',
    state: 'menu',
  };
}

const config = makeConfig({ seed: 5 });
const replay = (v: number): Replay => ({
  v, config, endTick: 10, hash: 0, checks: [], result: null, log: [],
});

describe('which replays can be watched', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('starts one of every engine version this one plays, on the config it was played on', () => {
    vi.stubGlobal('document', { getElementById: () => ({ textContent: '' }) });
    for (let v = OLDEST_PLAYED; v <= ENGINE_VERSION; v++) {
      const g = fakeGame();
      expect(new WatchMode(g as unknown as Game).start(replay(v)), `v${v}`).toBe(true);
      expect(g.setupEngine).toHaveBeenCalledWith(config, TEAM_BLUE, expect.anything());
      expect(g.mode).toBe('watch');
    }
  });

  it('refuses the versions it would play wrong, and leaves the game where it was', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    for (const v of [OLDEST_PLAYED - 1, ENGINE_VERSION + 1]) {
      const g = fakeGame();
      expect(new WatchMode(g as unknown as Game).start(replay(v)), `v${v}`).toBe(false);
      expect(g.setupEngine).not.toHaveBeenCalled();
      expect(g.mode).toBe('demo');
    }
  });
});
