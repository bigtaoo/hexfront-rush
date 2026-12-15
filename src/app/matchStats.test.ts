import { describe, expect, it } from 'vitest';
import { Engine } from '../sim/engine';
import { TEAM_BLUE, TEAM_RED } from '../sim/rules';
import type { SimEvent } from '../sim/types';
import { MatchStats } from './matchStats';

const engine = () => new Engine({ seed: 7, aiBlue: false, aiRed: false });
/** One tick's worth of events, as the engine leaves them for the view. */
function tick(st: MatchStats, eng: Engine, me: number, events: SimEvent[], units: [number, number] = [0, 0]): void {
  eng.events.length = 0;
  eng.events.push(...events);
  eng.team[TEAM_BLUE]!.units = units[0];
  eng.team[TEAM_RED]!.units = units[1];
  st.step(eng, me);
}

describe('match stats', () => {
  it('counts the map events the match starts with', () => {
    const eng = engine();
    const st = new MatchStats();
    st.reset(eng);
    expect(st.eventsTotal).toBe(eng.tiles.filter((t) => t.event).length);
    expect(st.eventsTotal).toBeGreaterThan(0);
  });

  it("counts each side's chests and camps, and nobody else's", () => {
    const eng = engine();
    const st = new MatchStats();
    st.reset(eng);
    tick(st, eng, TEAM_BLUE, [
      { type: 'mapEvent', team: TEAM_BLUE, kind: 'chest' },
      { type: 'mapEvent', team: TEAM_RED, kind: 'camp' },
      { type: 'mapEvent', kind: 'chest' }, // nobody claimed it (there is no such event, but it is not mine)
      { type: 'burst', team: TEAM_BLUE },
    ]);
    tick(st, eng, TEAM_BLUE, [{ type: 'mapEvent', team: TEAM_BLUE, kind: 'hoard' }]);
    expect(st.taken(TEAM_BLUE)).toBe(2);
    expect(st.taken(TEAM_RED)).toBe(1);
    expect(st.taken(0)).toBe(0);
    expect(st.taken(9)).toBe(0);
  });

  it('keeps the biggest army each side ever had, not the last', () => {
    const eng = engine();
    const st = new MatchStats();
    st.reset(eng);
    tick(st, eng, TEAM_BLUE, [], [4, 2]);
    tick(st, eng, TEAM_BLUE, [], [9, 1]);
    tick(st, eng, TEAM_BLUE, [], [0, 7]);
    expect(st.side(eng, TEAM_BLUE).peak).toBe(9);
    expect(st.side(eng, TEAM_RED).peak).toBe(7);
  });

  it('marks a legendary troop that joined me, from a barracks or a mystery', () => {
    const eng = engine();
    const st = new MatchStats();
    st.reset(eng);
    tick(st, eng, TEAM_BLUE, [{ type: 'barracks', team: TEAM_RED, rarity: 3 }]); // the rival's
    expect(st.legend).toBe(false);
    tick(st, eng, TEAM_BLUE, [{ type: 'barracks', team: TEAM_BLUE, rarity: 2 }]); // epic, not legendary
    expect(st.legend).toBe(false);
    tick(st, eng, TEAM_BLUE, [{ type: 'barracks', team: TEAM_BLUE, rarity: 3 }]);
    expect(st.legend).toBe(true);

    const other = new MatchStats();
    other.reset(eng);
    tick(other, eng, TEAM_RED, [{ type: 'mysteryWin', team: TEAM_RED, kind: 'barracks', rarity: 3 }]);
    expect(other.legend).toBe(true);
  });

  it('reads the most mines and barracks standing at once, not every rebuild, and starts afresh next match', () => {
    const eng = engine();
    const st = new MatchStats();
    st.reset(eng);
    const start = st.side(eng, TEAM_BLUE);
    const put = (type: 'mine' | 'barracks', team: number) => {
      const b = { ...eng.blds.find((x) => x.type === 'base' && x.team === team)!, type, id: 900 + eng.blds.length };
      eng.blds.push(b);
      return b;
    };
    const m1 = put('mine', TEAM_BLUE), m2 = put('mine', TEAM_BLUE);
    const b1 = put('barracks', TEAM_BLUE);
    tick(st, eng, TEAM_BLUE, [{ type: 'mapEvent', team: TEAM_BLUE, kind: 'chest' }, { type: 'barracks', team: TEAM_BLUE, rarity: 3 }], [5, 0]);
    // a ruin rebuilt over and over: the sim's own count keeps growing, the table's does not
    for (let i = 0; i < 5; i++) {
      b1.alive = 0;
      m1.alive = 0;
      tick(st, eng, TEAM_BLUE, []);
      b1.alive = 1;
      m1.alive = 1;
      eng.team[TEAM_BLUE]!.built.barracks++;
      tick(st, eng, TEAM_BLUE, []);
    }
    m2.alive = 0;
    expect(st.side(eng, TEAM_BLUE)).toEqual({
      mines: start.mines + 2, barracks: start.barracks + 1, minesAtStart: start.mines, barracksAtStart: start.barracks,
      events: 1, peak: 5, big: 1,
    });

    const next = engine();
    st.reset(next);
    expect(st.legend).toBe(false);
    expect(st.side(next, TEAM_BLUE)).toEqual({ ...start, events: 0, peak: 0, big: 0 });
  });

  it("counts the buildings a stage hands out as standing from the start", () => {
    const eng = new Engine({ seed: 7, aiBlue: false, aiRed: false, red: { barracks: 2 } });
    const st = new MatchStats();
    st.reset(eng);
    const red = st.side(eng, TEAM_RED);
    expect(red.barracksAtStart).toBe(eng.blds.filter((b) => b.alive && b.type === 'barracks' && b.team === TEAM_RED).length);
    expect(red.barracksAtStart).toBeGreaterThan(0);
    expect(red.barracks).toBe(red.barracksAtStart);
  });

  it('counts the epic and legendary barracks each side got in the match, built or won', () => {
    const eng = new Engine({ seed: 7, aiBlue: false, aiRed: false, red: { barracks: 2 } }); // the rival starts with an epic one
    const st = new MatchStats();
    st.reset(eng);
    expect(eng.blds.some((b) => b.type === 'barracks' && b.team === TEAM_RED && b.rarity === 2)).toBe(true);
    expect(st.side(eng, TEAM_RED).big).toBe(0); // the stage's own handicap is not a gap the player left
    tick(st, eng, TEAM_BLUE, [
      { type: 'barracks', team: TEAM_BLUE, rarity: 1 }, // rare: not big
      { type: 'barracks', team: TEAM_BLUE, rarity: 3 },
      { type: 'mysteryWin', team: TEAM_RED, kind: 'barracks', rarity: 2 },
      { type: 'mysteryWin', team: TEAM_RED, rarity: 3 }, // a squad, not a barracks
    ]);
    expect(st.side(eng, TEAM_BLUE).big).toBe(1);
    expect(st.side(eng, TEAM_RED).big).toBe(1);
  });
});
