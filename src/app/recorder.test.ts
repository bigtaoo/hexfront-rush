// The game's own recordings (recorder.ts, replayStore.ts) and watching them (replayCursor.ts,
// sim/unitDebug.ts): a match recorded as it is played plays back tick for tick, the debug probe
// changes nothing, a seek lands on the very state a straight run does, and a drifting replay says so.

import { describe, expect, it, vi } from 'vitest';
import { Engine } from '../sim/engine';
import { LocalInput } from '../sim/localInput';
import { indexLog, type Replay } from '../sim/replay';
import { ENGINE_VERSION, PHASE_END, TEAM_BLUE, TEAM_RED } from '../sim/rules';
import { makeConfig } from '../sim/setup';
import { newProbe, UnitDebug } from '../sim/unitDebug';
import { DebugLayer } from '../view/debugLayer';
import type { Engine as EngineT } from '../sim/engine';
import { scriptedPlayer } from '../test/scriptedPlayer';
import { matchLabel, Recorder, recordId } from './recorder';
import { ReplayCursor } from './replayCursor';
import { recordOf, replayFromJson, versionNote } from './replayFile';
import { MemoryStore, type ReplayRecord } from './replayStore';
import { STAND_WIN, StandWatch } from '../sim/standWatch';
import { ReplayRun } from '../sim/replayRun';

/** A recorder whose saves land in `saved`, with a fixed clock and salt. */
function rig() {
  const saved: ReplayRecord[] = [];
  const rec = new Recorder('0.6.0', () => Date.UTC(2026, 10, 30, 14, 3, 9), () => 'beef');
  rec.sinks.push((r) => saved.push(JSON.parse(JSON.stringify(r)) as ReplayRecord));
  return { rec, saved };
}

/** Plays the replay from its start, the hash after every tick. */
function hashes(rep: Replay, probe = false): number[] {
  const out: number[] = [];
  new ReplayRun(rep, undefined, (e) => out.push(e.hash()), probe ? { beforeStep: (e) => void (e.probe ??= newProbe()) } : {});
  return out;
}

/** The first `ticks` of a scripted player against the AI, as a replay (a match left there). */
function partMatch(seed: number, ticks: number): Replay {
  const e = new Engine(makeConfig({ seed, aiBlue: false, aiRed: true }));
  const input = new LocalInput();
  const bot = scriptedPlayer(TEAM_BLUE, seed);
  while (e.phase !== PHASE_END && e.tick < ticks) {
    input.push(bot(e));
    e.step(input.take(e.tick));
    e.recordChecks();
  }
  return e.makeReplay(input.log);
}

/** Plays `rep` in an engine up to `tick`, from `e` (at or before it). */
function playTo(rep: Replay, e: Engine, tick: number, onTick?: (e: Engine) => void): Engine {
  const by = indexLog(rep.log);
  while (e.tick < tick) {
    e.step(by.get(e.tick) ?? null);
    e.recordChecks();
    onTick?.(e);
  }
  return e;
}

describe('recording every match', () => {
  it('a match recorded as it is played plays back the same, tick for tick', () => {
    const { rec, saved } = rig();
    const e = new Engine(makeConfig({ seed: 77, aiBlue: false, aiRed: true }));
    const input = new LocalInput();
    const bot = scriptedPlayer(TEAM_BLUE, 77);
    rec.start(e, input.log, { mode: 'solo', label: matchLabel({ kind: 'stage', id: 2 }), team: TEAM_BLUE });
    const live: number[] = [];
    while (e.phase !== PHASE_END) {
      input.push(bot(e));
      e.step(input.take(e.tick));
      e.recordChecks();
      live.push(e.hash());
    }
    rec.end();
    expect(saved).toHaveLength(1);
    const r = saved[0]!;
    expect(r).toMatchObject({ kind: 'hexfront-replay', build: '0.6.0', mode: 'solo', label: '1-3', team: TEAM_BLUE });
    expect(r.id).toMatch(/^2026113\d-\d{6}-solo-1-3-beef$/);
    expect(r.end).toBe(e.result!.winner === TEAM_BLUE ? 'won' : e.result!.winner === TEAM_RED ? 'lost' : 'drawn');
    expect(input.log.length).toBeGreaterThan(5);
    // through JSON, the way it lies in the store and on disk
    const back = replayFromJson(r)!;
    expect(back.v).toBe(ENGINE_VERSION);
    expect(back.endTick).toBe(e.tick);
    expect(hashes(back)).toEqual(live);
  }, 180_000);

  it('the debug probe changes nothing the hashes cover, and is filled', () => {
    const rep = partMatch(12, 3000);
    const probe = newProbe();
    let pushes = 0;
    new ReplayRun(rep, 1500, (e) => (pushes += e.probe === probe ? probe.push.size : 0), { beforeStep: (e) => void (e.probe = probe) });
    expect(pushes).toBeGreaterThan(0);
    expect(hashes(rep, true)).toEqual(hashes(rep));
  });

  it('a match left is saved as quit; one that ended as its result; nothing played is not saved', () => {
    const { rec, saved } = rig();
    const e = new Engine({ seed: 3, aiBlue: false, aiRed: true });
    rec.start(e, [], { mode: 'online', label: 'online', team: TEAM_RED });
    rec.end(); // tick 0: nothing to keep
    expect(saved).toHaveLength(0);
    rec.start(e, [], { mode: 'online', label: 'online', team: TEAM_RED });
    for (let i = 0; i < 90; i++) e.step(null);
    rec.start(new Engine({ seed: 4, aiBlue: false, aiRed: true }), [], { mode: 'solo', label: 'quick', team: TEAM_BLUE });
    expect(saved.map((s) => [s.mode, s.end, s.replay.endTick])).toEqual([['online', 'quit', 90]]);
    expect(saved[0]!.id).toMatch(/^\d{8}-\d{6}-online-beef$/);
    rec.end();
    expect(saved).toHaveLength(1); // the quick match never stepped
    expect(rec.last?.end).toBe('quit');
  });

  it('a hidden page saves the match so far, not again until it has gone on a while, under one id', () => {
    const { rec, saved } = rig();
    const e = new Engine({ seed: 8, aiBlue: false, aiRed: true });
    rec.start(e, [], { mode: 'solo', label: 'quick', team: TEAM_BLUE });
    for (let i = 0; i < 40; i++) e.step(null);
    rec.hidden();
    rec.hidden();
    for (let i = 0; i < 40; i++) e.step(null);
    rec.hidden();
    rec.end();
    expect(saved.map((s) => [s.end, s.replay.endTick])).toEqual([['hidden', 40], ['quit', 80]]);
    expect(new Set(saved.map((s) => s.id)).size).toBe(1);
  });

  it('a sink that fails does not stop the others or the game', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { rec, saved } = rig();
    rec.sinks.unshift(() => {
      throw new Error('disk full');
    });
    rec.sinks.unshift(() => Promise.reject(new Error('offline')));
    const e = new Engine({ seed: 8, aiBlue: false, aiRed: true });
    rec.start(e, [], { mode: 'solo', label: 'quick', team: TEAM_BLUE });
    e.step(null);
    expect(() => rec.end()).not.toThrow();
    expect(saved).toHaveLength(1);
    await Promise.resolve();
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it('labels and ids', () => {
    expect(matchLabel({ kind: 'stage', id: 0, hard: true })).toBe('1-1 hard');
    expect(matchLabel({ kind: 'daily', day: 812 })).toBe('daily 812');
    expect(matchLabel({ kind: 'quick' })).toBe('quick');
    expect(matchLabel({ kind: 'arena' })).toBe('arena');
    expect(matchLabel({ kind: 'exped', step: 2 })).toBe('exped 3');
    expect(matchLabel({ kind: 'elite', id: 6 })).toBe('elite 7');
    expect(recordId(new Date(2026, 0, 2, 3, 4, 5).getTime(), 'solo', '1-1 hard', 'a1b2')).toBe('20260102-030405-solo-1-1-hard-a1b2');
  });

  it('the store keeps the newest few', async () => {
    const s = new MemoryStore(3);
    const rep = new Engine({ seed: 1 }).makeReplay([]);
    for (let i = 0; i < 5; i++) await s.put({ kind: 'hexfront-replay', id: `r${i}`, at: 1000 + i, build: 'b', mode: 'solo', label: 'quick', team: 1, end: 'quit', replay: rep });
    expect((await s.list()).map((m) => m.id)).toEqual(['r4', 'r3', 'r2']);
    expect(await s.get('r0')).toBeNull();
    expect((await s.list())[0]).toMatchObject({ v: ENGINE_VERSION, ticks: 0 });
  });

  it('another engine version is refused with a note that says how to watch it', () => {
    const n = versionNote(ENGINE_VERSION - 3);
    expect(n).toContain(`v${ENGINE_VERSION - 3}`);
    expect(n).toContain(`v${ENGINE_VERSION}`);
    expect(n).toContain(`git log -S "ENGINE_VERSION = ${ENGINE_VERSION - 3}"`);
    expect(() => new ReplayRun({ ...partMatch(5, 30), v: ENGINE_VERSION - 3 })).toThrow(/engine v/);
  });
});

describe('watching a recording', () => {
  const rep = partMatch(21, 4000);

  it('a seek back or forth lands on the state a straight run does', () => {
    const straight = new Map<number, number>();
    new ReplayRun(rep, undefined, (e) => straight.set(e.tick, e.hash()));
    const cur = new ReplayCursor(rep, 200);
    let e = playTo(rep, new Engine(rep.config), rep.endTick, (x) => cur.note(x));
    expect(cur.diverged).toBe(-1);
    expect(cur.kept().length).toBe(Math.floor(rep.endTick / 200));
    for (const t of [1, 199, 200, 777, Math.floor(rep.endTick / 2), rep.endTick - 1, 450]) {
      const from = cur.from(e, t);
      expect(from.tick).toBeLessThanOrEqual(t);
      if (from !== e) expect(from.tick % 200).toBe(0);
      e = playTo(rep, from, t, (x) => cur.note(x));
      expect(e.hash()).toBe(straight.get(t));
    }
    // forward from where it stands, nearer than any kept state: no restore
    expect(cur.from(e, e.tick + 5)).toBe(e);
    expect(cur.diverged).toBe(-1);
  });

  it('a replay that drifts from its own hashes says where', () => {
    const bad: Replay = { ...rep, checks: rep.checks.map(([t, h], i) => [t, i === 2 ? h ^ 1 : h]) };
    const cur = new ReplayCursor(bad);
    playTo(bad, new Engine(bad.config), bad.endTick, (x) => cur.note(x));
    expect(cur.diverged).toBe(bad.checks[2]![0]);
  });

  it('a troop\'s plan: its route is a walk of neighbouring tiles from the one it steps to', () => {
    const e = playTo(rep, new Engine(rep.config), 1800);
    let seen = 0;
    for (const u of e.units) {
      if (!u.alive) continue;
      const p = e.unitDebug.unitPlan(u);
      expect(['fight', 'chase', 'march']).toContain(p.doing);
      if (p.step >= 0 && p.route.length) expect(p.route[0]).toBe(p.step);
      for (let i = 1; i < p.route.length; i++) expect(e.tiles[p.route[i - 1]!]!.nb).toContain(p.route[i]);
      if (p.tgt) expect(p.reach).toBeGreaterThan(0);
      seen++;
    }
    expect(seen).toBeGreaterThan(5);
  });

  it("the stuck watch's quick reading is the plan's: fighting or not", () => {
    const e = new Engine(rep.config);
    let seen = 0;
    for (const t of [600, 1200, 1800, 2400, 3000]) {
      playTo(rep, e, t);
      for (const u of e.units) {
        if (!u.alive) continue;
        const p = e.unitDebug.unitPlan(u);
        expect(e.unitDebug.standKind(u)).toBe(p.doing === 'fight' ? 'fight' : 'other');
        seen++;
      }
    }
    expect(seen).toBeGreaterThan(20);
  });

  it('ticks the stuck watch was not fed start it afresh, not a window across the gap', () => {
    const u = { id: 7, alive: true, x: 1000, y: 1000, tgt: 0 };
    const fake = { tick: 0, units: [u], live: () => undefined } as unknown as EngineT;
    Object.assign(fake, { unitDebug: new UnitDebug(fake) });
    const w = new StandWatch();
    for (let t = 0; t < 10; t++) w.see({ ...fake, tick: t } as EngineT);
    // a forward seek ran 490 ticks unfed; the troop walked off and back meanwhile, for all it knows
    w.see({ ...fake, tick: 500 } as EngineT);
    expect(w.stuckFor(7)).toBe(0);
    for (let t = 501; t <= 760; t++) w.see({ ...fake, tick: t } as EngineT);
    expect(w.stuckFor(7)).toBe(260); // stood still for real, fed every tick: stuck
  });

  it("the selected troop's trail has a point a tick, and starts afresh across a jump", () => {
    const d = new DebugLayer();
    d.sel = 7;
    const u = { id: 7, alive: true, x: 0, y: 0 };
    const at = (tick: number, x: number) => {
      u.x = x;
      d.noteTick({ tick, units: [u] } as unknown as EngineT);
    };
    for (let t = 1; t <= 20; t++) at(t, t * 10);
    const trail = (): { t: number }[] => (d as unknown as { trail: { t: number }[] }).trail;
    expect(trail().map((p) => p.t)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    at(320, 5000); // +10 s, run without the trail
    expect(trail().map((p) => p.t)).toEqual([320]);
    at(321, 5010);
    at(100, 0); // a seek back
    expect(trail().map((p) => p.t)).toEqual([100]);
  });

  it('a record watched keeps its label for the export; a bare replay has none', () => {
    const r = { kind: 'hexfront-replay', id: '20261130-141203-solo-1-3-a1b2', at: 1, build: 'b', mode: 'solo', label: '1-3', team: 1, end: 'won', replay: JSON.parse(JSON.stringify(rep)) as unknown };
    const back = replayFromJson(r)!;
    expect(recordOf(r, back)).toMatchObject({ id: r.id, label: '1-3', end: 'won', team: 1, replay: back });
    expect(recordOf(rep, back)).toBeUndefined();
    expect(recordOf({ replay: rep }, back)).toBeUndefined();
  });

  it('the stuck watch flags a troop held in place, not one that walks on', () => {
    const e = playTo(rep, new Engine(rep.config), 1200);
    const u = e.units.find((x) => x.alive && !x.tgt && e.unitDebug.unitPlan(x).doing === 'march')!;
    expect(u).toBeDefined();
    const w = new StandWatch();
    const pin = { x: u.x, y: u.y };
    let free = 0;
    // the window may start afresh on the tick it is nailed (the walk took it past STAND_MOVED), so
    // it runs a whole STAND_WIN after that tick, not 240 ticks counted from the start
    for (let i = 0; i < 20 + STAND_WIN + 20 && u.alive && !u.tgt; i++) {
      e.step(null);
      if (i < 20) free = Math.max(free, Math.abs(u.x - pin.x) + Math.abs(u.y - pin.y));
      // walked the first ticks; then nailed down after each tick, as a jam would
      if (i >= 20) Object.assign(u, pin);
      w.see(e);
      if (i === 19) expect(w.stuckFor(u.id)).toBe(0);
    }
    expect(free).toBeGreaterThan(0);
    if (u.alive && !u.tgt) expect(w.stuckFor(u.id)).toBeGreaterThan(0);
  });
});
