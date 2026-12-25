// What each of the player's troops did in a match (D403), from the engine's events alone: how many
// went out, how many rival troops they brought down, what they took off buildings and the castle, the
// buildings they pulled down, what the healer mended. Damage to troops is not in the events, so it is
// not here either.
//
// The events do not say who struck. The order does: every blow of the sim is dealt first and named
// after (troops.ts, projectiles.ts): `dmg`, `unitDown` and `bldDown` come out of the blow itself, and
// the next `melee` (with the troop) or `hit` (with what was thrown) closes it. What was thrown names
// the thrower, one troop each; the guard's bolt and the tower's shot are nobody's.

import { UNIT_KEYS, type UnitKey } from '../../../sim/rules';
import type { SimEvent } from '../../../sim/types';

const at = (k: UnitKey): number => UNIT_KEYS.indexOf(k);
const PLACE = new Map<string, number>(UNIT_KEYS.map((k, i) => [k, i]));
/** Whose shot a `hit` was, by its kind. */
const THROWN = new Map<string, number>([['stone', at('slinger')], ['arrow', at('bowman')], ['orb', at('adept')], ['fire', at('drake')], ['zap', at('healer')]]);
const HEALER = at('healer');

export interface TroopLine {
  /** Its place in UNIT_KEYS. */
  unit: number;
  out: number;
  downs: number;
  /** Damage to buildings, the castle and its guard. */
  wreck: number;
  razed: number;
  heal: number;
}

const zeros = (): number[] => new Array<number>(UNIT_KEYS.length).fill(0);

export class TroopTally {
  private readonly out = zeros();
  private readonly downs = zeros();
  private readonly wreck = zeros();
  private readonly razed = zeros();
  private readonly heal = zeros();
  /** Of the blow being told, until its last event says whose it was. */
  private hurt = 0;
  private fell = 0;
  private broke = 0;

  reset(): void {
    for (const row of [this.out, this.downs, this.wreck, this.razed, this.heal]) row.fill(0);
    this.drop();
  }

  /** After a tick: its events, in order. Allocates nothing. */
  step(events: readonly SimEvent[], me: number): void {
    for (let i = 0; i < events.length; i++) {
      const e = events[i]!;
      switch (e.type) {
        case 'spawn':
          if (e.team === me) this.add(this.out, PLACE.get(e.unit ?? ''), 1);
          break;
        case 'heal':
          if (e.team === me) this.heal[HEALER]! += e.amount ?? 0;
          break;
        case 'dmg':
          this.hurt += e.amount ?? 0;
          break;
        case 'unitDown':
          this.fell++;
          break;
        case 'bldDown':
          this.broke++;
          break;
        case 'melee':
          this.close(e.team === me ? PLACE.get(e.unit ?? '') : undefined);
          break;
        case 'hit':
          this.close(e.team === me ? THROWN.get(e.kind ?? '') : undefined);
          break;
        default: // the rest hurts nobody
          break;
      }
    }
    this.drop();
  }

  /** The troops that were in the match, as they stand now. */
  lines(): TroopLine[] {
    return UNIT_KEYS.map((_, unit) => ({
      unit, out: this.out[unit]!, downs: this.downs[unit]!, wreck: Math.round(this.wreck[unit]!), razed: this.razed[unit]!, heal: Math.round(this.heal[unit]!),
    })).filter((l) => l.out || l.downs || l.wreck || l.razed || l.heal);
  }

  private close(unit: number | undefined): void {
    this.add(this.wreck, unit, this.hurt);
    this.add(this.downs, unit, this.fell);
    this.add(this.razed, unit, this.broke);
    this.drop();
  }

  private add(row: number[], unit: number | undefined, n: number): void {
    if (unit !== undefined) row[unit]! += n;
  }

  private drop(): void {
    this.hurt = this.fell = this.broke = 0;
  }
}
