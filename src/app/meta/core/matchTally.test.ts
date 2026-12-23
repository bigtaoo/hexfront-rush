import { describe, expect, it } from 'vitest';
import type { Engine } from '../../../sim/engine';
import { TICK_RATE } from '../../../sim/fixed';
import { metaRig } from '../../../test/metaRig';
import type { MatchView } from './matchTally';

type Ev = { type: string; team: number; [k: string]: unknown };
function view(o: Partial<Record<keyof MatchView, unknown>> = {}, castle: { hp: number; maxhp: number } | null = { hp: 301, maxhp: 1000 }) {
  const eng = { events: [] as Ev[], elapsed: () => 75 * TICK_RATE, remnants: { castleOf: () => castle } };
  const g = { eng: eng as unknown as Engine, mode: 'solo', match: { kind: 'quick' }, localTeam: 0, tut: null, stats: { taken: () => 4, eventsTotal: 6 }, ...o } as MatchView;
  return { g, tick: (...evs: Ev[]) => (((g.eng as unknown as typeof eng).events = evs), g) };
}
const built: Ev = { type: 'built', team: 0, building: 'mine' };
const WIN = { winner: 0, reason: 'castle' } as never, LOSS = { winner: 1, reason: 'castle' } as never;

describe('a match as the meta game hears of it', () => {
  it('is said once, with the player\'s own part in it', () => {
    const r = metaRig(), said = r.hear('match'), { tally } = r.hub, v = view();
    tally.step(v.tick(built, { ...built, team: 1 }));
    tally.step(v.tick());
    tally.step(v.tick({ type: 'mysteryNothing', team: 0 }));
    tally.over(v.g, WIN);
    tally.over(v.g, WIN);
    expect(said).toHaveLength(1);
    expect(said[0]).toMatchObject({ mode: 'quick', won: true, secs: 75, castle: 31, goals: 0, flips: 2 });
  });

  it('a castle that fell is none left, won or not', () => {
    const r = metaRig(), said = r.hear('match'), v = view({}, null);
    r.hub.tally.step(v.tick(built));
    r.hub.tally.over(v.g, WIN);
    expect(said[0]).toMatchObject({ won: true, castle: 0 });
  });

  it('a new match starts from nothing', () => {
    const r = metaRig(), said = r.hear('match'), { tally } = r.hub;
    for (const res of [WIN, LOSS]) {
      const v = view();
      tally.step(v.tick(built));
      tally.over(v.g, res);
    }
    expect(said.map((m) => [m.won, m.flips])).toEqual([[true, 1], [false, 1]]);
  });

  it('knows the tutorial though it is over by the end, a stage\'s goals, and online', () => {
    const r = metaRig(), said = r.hear('match'), { tally } = r.hub;
    const tut = view({ match: { kind: 'stage', id: 0 }, tut: {} });
    tally.step(tut.tick());
    tally.over({ ...tut.g, tut: null } as MatchView, WIN);
    const online = view({ mode: 'online' });
    tally.step(online.tick());
    tally.over(online.g, LOSS);
    expect(said.map((m) => m.mode)).toEqual(['tutorial', 'online']);
    expect(said[0]!.goals & 1).toBe(1);
  });

  it('the demo, a replay, a match left halfway and the meta game off say nothing', () => {
    for (const [level, o, res] of [[5, { mode: 'demo' }, WIN], [5, { mode: 'watch' }, WIN], [5, {}, null], [0, {}, WIN]] as const) {
      const r = metaRig({ level }), said = r.hear('match'), v = view(o);
      r.hub.tally.step(v.tick(built));
      r.hub.tally.over(v.g, res);
      expect(said).toEqual([]);
    }
  });
});
