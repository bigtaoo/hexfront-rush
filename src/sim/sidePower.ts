// What a side's loadout (setup.ts SideLoadout, D370) makes of the standard numbers: troop hp and
// damage, a healer's mending, the tower's and the guard's blows, damage to buildings. Every place
// that spawns or strikes asks here, so there is one list of what a loadout touches and one way of
// rounding.
//
// Rounding (D371). The numbers are small -- a slinger hits for 8 -- so cutting 8 x 106% back to a
// whole number each time would throw a whole level away. A blow keeps the hundredths it could not
// deal on whoever dealt it (`part`) and adds them to its next one: over a fight the damage is the
// exact percentage, and every blow is still a whole number. The order when several apply to one
// blow on a building is fixed: the striker's own percentage (with its carry), then the troop's
// building factor and the siege (cut, as ever), then `raze` (its carry on the building struck).
//
// At 100% nothing here writes a field or changes a number: a standard side's state is the very
// state it was before loadouts existed, which v42.test.ts holds it to.

import type { Engine } from './engine';
import { isqrt } from './fixed';
import { BUILD, GUARD, UNIT_KEYS, UNITS, type UnitKey } from './rules';
import type { SideConfig } from './setup';
import type { Building, Guard, Unit } from './types';

/** Where each troop stands in the loadout's lists. */
export const UNIT_INDEX = Object.fromEntries(UNIT_KEYS.map((k, i) => [k, i])) as Record<UnitKey, number>;

/** `pct` percent of a full hp, to the nearest whole: it is dealt out once, so there is nothing to
 *  carry the rest to. */
export const pctOf = (n: number, pct: number): number => Math.trunc((n * pct + 50) / 100);

/** Each side's numbers after its loadout (Engine.power). No state of its own: the carries are the
 *  entities', so they are hashed and snapshotted like the rest. The tables are read at each call,
 *  not kept, because the balance search (scripts/lab) rewrites them between matches. */
export class SidePower {
  private readonly e: Engine;

  constructor(e: Engine) {
    this.e = e;
  }

  private side(team: number): SideConfig {
    return this.e.setupOf(team);
  }

  unitHp(team: number, type: UnitKey): number {
    return pctOf(UNITS[type].hp, this.hpPct(team, type));
  }

  guardHp(team: number): number {
    return pctOf(GUARD.hp, this.side(team).guard ?? 100);
  }

  /** Tiles `team` may lead by before its rival counts as behind, past the slack (economy.behindBy). */
  lead(team: number): number {
    return this.side(team).lead ?? 0;
  }

  /** The damage of the blow (or missile) this troop deals now. */
  unitBlow(u: Unit): number {
    return this.blow(u, UNITS[u.type].dmg, this.atkPct(u.team, u.type));
  }

  /** The hp of the cast this healer makes now: mending is what it has for a blow (D372). */
  unitHeal(u: Unit): number {
    return this.blow(u, UNITS[u.type].heal, this.atkPct(u.team, u.type));
  }

  /** `base` damage from this troop that is not its blow (a colossus' fall), at its side's
   *  percentage. It is dealt once, so nothing is carried. */
  scaled(u: Unit, base: number): number {
    return pctOf(base, this.atkPct(u.team, u.type));
  }

  towerBlow(b: Building): number {
    return this.blow(b, BUILD[b.type].dmg ?? 0, this.side(b.team).tower ?? 100);
  }

  guardBlow(g: Guard): number {
    return this.blow(g, GUARD.dmg, this.side(g.team).guard ?? 100);
  }

  /** What `amount` of `srcTeam`'s damage to the building `b` comes to: the last step, after the
   *  troop's building factor and the siege. The carry is the building's, for a missile's troop may
   *  be dead by now; only the one enemy side ever strikes it, so the carry is never mixed. */
  razed(b: Building, amount: number, srcTeam: number): number {
    const pct = this.side(srcTeam).raze ?? 100;
    if (pct === 100) return amount;
    const n = amount * pct + (b.razePart ?? 0);
    b.razePart = n % 100;
    return Math.trunc(n / 100);
  }

  /** How much one troop of `team` weighs against a castle, percent of a standard one, for the AI's
   *  count of what threatens it: hp and damage each make a troop worth more in proportion, and an
   *  army's worth goes with the root of the two together. */
  weight(team: number, type: UnitKey): number {
    return isqrt(Math.trunc((this.hpPct(team, type) * this.atkPct(team, type) * (this.side(team).raze ?? 100)) / 100));
  }

  private hpPct(team: number, type: UnitKey): number {
    return this.side(team).unitHp?.[UNIT_INDEX[type]] ?? 100;
  }

  private atkPct(team: number, type: UnitKey): number {
    return this.side(team).unitAtk?.[UNIT_INDEX[type]] ?? 100;
  }

  /** `base` at `pct` percent, with the hundredths left over kept on `src` for its next blow. */
  private blow(src: Unit | Building | Guard, base: number, pct: number): number {
    if (pct === 100) return base;
    const n = base * pct + (src.part ?? 0);
    src.part = n % 100;
    return Math.trunc(n / 100);
  }
}
