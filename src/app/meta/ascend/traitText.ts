// What a troop's trait is called and what it does, with the number each breakthrough gives it. The numbers
// are the match's own table (src/sim/traits.ts, docs/meta/engine-2.md): a text never carries one.

import type { UnitKey } from '../../../sim/rules';
import { i18n } from '../../i18n';
import { ASCEND_ECONOMY } from '../core/economy/ascend';
import { M } from '../ui/MetaLang';

type Table = Readonly<Record<UnitKey, readonly number[]>>;

/** The engine's table. Found by its file, so that these screens also stand on an engine without the
 *  traits (before v44): then they name none. */
const FOUND = Object.values(import.meta.glob<{ TRAITS: Table }>('../../../sim/traits.ts', { eager: true }))[0]?.TRAITS;

/** 12 as the player's language writes it: 12%, 12 %, %12; with its plus where something is added. */
export const percent = (n: number, plus = false): string =>
  new Intl.NumberFormat(i18n.lang, { style: 'percent', maximumFractionDigits: 1, signDisplay: plus ? 'always' : 'auto' }).format(n / 100);

const count = (n: number): string => String(n);
/** How a trait's number is written, by itself on a tier and inside the sentence. */
const WRITE: Record<UnitKey, { tier(n: number): string; says(n: number): string }> = {
  militia: { tier: (n) => `1/${n}`, says: count },
  slinger: { tier: (n) => percent(n), says: (n) => percent(n) },
  shield: { tier: count, says: count },
  bowman: { tier: (n) => `1/${n}`, says: count },
  healer: { tier: (n) => `+${n}`, says: count },
  ogre: { tier: (n) => percent(n), says: (n) => percent(n) },
  adept: { tier: (n) => percent(n, true), says: (n) => percent(n) },
  breaker: { tier: (n) => percent(n), says: (n) => percent(n) },
  colossus: { tier: count, says: count },
  drake: { tier: (n) => percent(n), says: (n) => percent(n) },
};

export class TraitText {
  constructor(private readonly key: UnitKey, private readonly table: Table | undefined = FOUND) {}

  /** The match knows a trait of this troop. */
  get known(): boolean {
    return !!this.table?.[this.key] && !(ASCEND_ECONOMY.plain as readonly string[]).includes(this.key);
  }

  /** What it is called; '' for a troop whose breakthroughs only add to its numbers. */
  name(): string {
    return this.known ? M(`ascend.n.${this.key}`) : '';
  }

  /** What breakthrough `tier` (1 to 3) gives, in a word: "30%", "1/6", "+2". */
  value(tier: number): string {
    if (this.known) return WRITE[this.key].tier(this.table![this.key][tier - 1]!);
    return (ASCEND_ECONOMY.plain as readonly string[]).includes(this.key) ? percent(tier * ASCEND_ECONOMY.worth, true) : '';
  }

  /** What the troop does with it after `tier` breakthroughs, in a sentence. */
  says(tier: number): string {
    if (this.known) return M(`ascend.s.${this.key}`, { n: WRITE[this.key].says(this.table![this.key][tier - 1]!) });
    const value = this.value(tier);
    return value && M('ascend.plain', { p: value });
  }
}
