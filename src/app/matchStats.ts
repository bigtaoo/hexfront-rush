// What the results' table shows of a match, for both sides: the most gold mines and barracks that
// stood at once (D241: not TeamState.built, which counts a ruin rebuilt again and again and so read
// "Barracks 74 vs 77" after a long match), the map events (chests, camps) taken, the
// biggest army fielded, the epic and legendary barracks each side got (the loss reason weighs
// those most, lossReason.ts), and whether a legendary troop joined the player. Read from the
// engine's state and events after every tick; nothing here touches the sim.

import type { Engine } from '../sim/engine';
import { TEAMS } from '../sim/rules';
import { TroopTally } from './meta/rewards/TroopTally';

/** A barracks of this rarity or rarer (epic, legendary) is a "big" one. */
export const BIG_RARITY = 2;

export interface SideStats {
  /** The most gold mines / barracks standing at once in the match, the stage's free ones included. */
  mines: number;
  barracks: number;
  /** Of those, how many stood when the match began (a stage's free ones; the loss reason leaves
   *  them out of the gap, as it does with `big`). */
  minesAtStart: number;
  barracksAtStart: number;
  events: number;
  peak: number;
  /** Epic or legendary barracks the side got in the match: built, or won from a mystery. Like
   *  mines and barracks, not the ones a stage hands out at the start: a rival's free barracks
   *  is that stage's handicap, the same on every attempt, not something the player let slip. */
  big: number;
}

/** The results table's rows: the text key and the field it shows. */
export const STAT_ROWS: readonly (readonly [string, keyof SideStats])[] = [
  ['st_minesPeak', 'mines'], ['st_barracksPeak', 'barracks'], ['st_events', 'events'], ['st_peak', 'peak'],
];

export class MatchStats {
  /** The map events (chests, camps) on the map at the start. */
  eventsTotal = 0;
  /** Per team (index by team id), the map events taken and the most troops on the field at once. */
  private readonly events: number[] = [0, 0, 0];
  private readonly peak: number[] = [0, 0, 0];
  private readonly big: number[] = [0, 0, 0];
  /** Per team, the most mines / barracks standing at once, and how many stood at the start. */
  private readonly minesPeak: number[] = [0, 0, 0];
  private readonly barracksPeak: number[] = [0, 0, 0];
  private readonly minesStart: number[] = [0, 0, 0];
  private readonly barracksStart: number[] = [0, 0, 0];
  /** Scratch counts for one tick (kept, so a tick allocates nothing). */
  private readonly minesNow: number[] = [0, 0, 0];
  private readonly barracksNow: number[] = [0, 0, 0];
  /** A legendary troop joined the player's side (a barracks or a mystery). */
  legend = false;
  /** The player's mysteries that paid out with luck's hand on them (SimEvent.why, D169): the
   *  telemetry's luck_help. Never shown. */
  luckHelp = 0;
  /** What each of the player's troops did (the results' battle report). */
  readonly troops = new TroopTally();

  reset(eng: Engine): void {
    this.eventsTotal = eng.tiles.filter((t) => t.event).length;
    this.events.fill(0);
    this.peak.fill(0);
    this.big.fill(0);
    this.legend = false;
    this.luckHelp = 0;
    this.troops.reset();
    this.minesPeak.fill(0);
    this.barracksPeak.fill(0);
    this.standing(eng);
    for (const t of TEAMS) {
      this.minesStart[t] = this.minesPeak[t]!;
      this.barracksStart[t] = this.barracksPeak[t]!;
    }
  }

  /** Counts the mines and barracks standing now and raises the peaks. */
  private standing(eng: Engine): void {
    this.minesNow.fill(0);
    this.barracksNow.fill(0);
    const blds = eng.blds;
    for (let i = 0; i < blds.length; i++) {
      const b = blds[i]!;
      if (!b.alive) continue;
      if (b.type === 'mine') this.minesNow[b.team]!++;
      else if (b.type === 'barracks') this.barracksNow[b.team]!++;
    }
    for (const t of TEAMS) {
      if (this.minesNow[t]! > this.minesPeak[t]!) this.minesPeak[t] = this.minesNow[t]!;
      if (this.barracksNow[t]! > this.barracksPeak[t]!) this.barracksPeak[t] = this.barracksNow[t]!;
    }
  }

  /** After a tick: its events and the army sizes. */
  step(eng: Engine, me: number): void {
    this.troops.step(eng.events, me);
    for (const e of eng.events) {
      if (e.type === 'mapEvent' && e.team) this.events[e.team]!++;
      if ((e.type === 'barracks' || e.type === 'mysteryWin') && e.team === me && e.rarity === 3) this.legend = true;
      if (e.type === 'mysteryWin' && e.team === me && (e.why ?? 0) > 0) this.luckHelp++;
      if ((e.type === 'barracks' || (e.type === 'mysteryWin' && e.kind === 'barracks')) && e.team && (e.rarity ?? 0) >= BIG_RARITY) this.big[e.team]!++;
    }
    for (const t of TEAMS) this.peak[t] = Math.max(this.peak[t]!, eng.team[t]!.units);
    this.standing(eng);
  }

  taken(team: number): number {
    return this.events[team] ?? 0;
  }

  side(eng: Engine, team: number): SideStats {
    this.standing(eng);
    return {
      mines: this.minesPeak[team] ?? 0, barracks: this.barracksPeak[team] ?? 0,
      minesAtStart: this.minesStart[team] ?? 0, barracksAtStart: this.barracksStart[team] ?? 0,
      events: this.taken(team), peak: this.peak[team] ?? 0, big: this.big[team] ?? 0,
    };
  }
}
