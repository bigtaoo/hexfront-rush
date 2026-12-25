import { afterEach, describe, expect, it, vi } from 'vitest';
import { Engine } from '../sim/engine';
import type { Cmd } from '../sim/input';
import type { Replay } from '../sim/replay';
import { ENGINE_VERSION, OLDEST_PLAYED, TEAM_BLUE } from '../sim/rules';
import { makeConfig } from '../sim/setup';
import { V42 } from '../test/v42';
import type { Game, LoggedSource } from './game';
import { Recordings } from './replayBar';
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

/** A Game with a real engine behind `watch` and its replay's commands fed to it as MatchLoop.simStep
 *  does, and no screen. */
function playingGame() {
  const g = {
    ...fakeGame(),
    recorder: { end: vi.fn(), listen: vi.fn(), sinks: [] },
    eng: null as unknown as Engine,
    source: null as unknown as LoggedSource,
    localTeam: 0,
    onTick: null as ((e: Engine) => void) | null,
    loop: {
      standOnTick: vi.fn(),
      simStep(cmds: Cmd[]) {
        g.eng.step(cmds);
        g.eng.recordChecks();
        g.onTick?.(g.eng);
      },
    },
    renderer: { debug: { sel: 0, clearTrail: vi.fn(), noteTick: vi.fn() } },
    setupEngine(c: Replay['config'], team: number, source: LoggedSource) {
      g.eng = new Engine(c);
      g.localTeam = team;
      g.source = source;
    },
    watchMode: null as unknown as WatchMode,
    watch: (rep: Replay) => g.watchMode.start(rep),
  };
  g.watchMode = new WatchMode(g as unknown as Game);
  return g;
}

describe("engine v42's own recordings", () => {
  afterEach(() => vi.unstubAllGlobals());

  // the way in every recording takes (the list, a dropped file, ?replay=, the console): the JSON
  // through Recordings.watchJson, then played as the watch bar plays it
  it.each(['human 1', 'stage 77', 'online 2468'])('%s plays to its end, to the result it holds', (name) => {
    vi.stubGlobal('document', { getElementById: () => ({ textContent: '' }) });
    vi.stubGlobal('window', {});
    const kept = V42[name].replay;
    expect(kept.v).toBe(42);
    const g = playingGame();
    const rec = new Recordings(g as unknown as Game, false, false, true);
    expect(rec.watchJson(JSON.parse(JSON.stringify(kept)), name)).toBe(true);
    rec.ctl.seek(kept.endTick);
    expect(g.eng.tick).toBe(kept.endTick);
    expect(g.eng.result).toEqual(kept.result);
    expect(g.eng.hash(42)).toBe(kept.hash);
    // every checkpoint on the way agreed too
    expect(kept.checks.length).toBeGreaterThan(5);
    expect(rec.ctl.cursor!.diverged).toBe(-1);
  });

  it('is refused there too once it says it is older', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('document', {});
    vi.stubGlobal('window', {});
    const g = playingGame();
    const rec = new Recordings(g as unknown as Game, false, false, true);
    expect(rec.watchJson({ ...V42['human 1'].replay, v: 41 }, 'old')).toBe(false);
    expect(g.eng).toBeNull();
  });
});
