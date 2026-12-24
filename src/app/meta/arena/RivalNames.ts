// What a rival is called: a name from the list written by hand (nameList.ts), now and then one nobody
// chose ("Adventurer#a1b2c3"). No player's name off the platform's boards is ever one (D621), nor the
// player's own. The save keeps the one the next rival was shown under (arena.ts `rival`), and the last
// dozen names met are passed over (save.meta.arena.names).

import type { Prng } from '../../../sim/prng';
import { NAMES, UNNAMED } from './nameList';

/** Of a hundred rivals: how many are called by nobody's choice. */
const UNNAMED_PCT = 12;
/** Tries before the list is gone through in order. */
const TRIES = 20;

export class RivalNames {
  /** How many names the save remembers (metaState.ts). */
  static readonly KEPT = 12;
  /** What the platform calls the player, as `same` writes it; empty: it does not say. */
  private own = '';

  /** The player's own name on the boards: nobody meets themselves, whichever is known first. */
  notMe(name: string | null | undefined): void {
    this.own = RivalNames.same(name ?? '');
  }

  /** Whether a name out of the save can still be a rival's: one of the list, or of nobody's choice. */
  keeps(name: string): boolean {
    return (NAMES.includes(name) || UNNAMED.some((u) => RivalNames.unnamed(u, name))) && !this.mine(name);
  }

  pick(rng: Prng, met: readonly number[]): string {
    const free = (name: string): boolean => !met.includes(RivalNames.id(name)) && !this.mine(name);
    for (let i = 0; i < TRIES; i++) {
      const name = this.one(rng);
      if (free(name)) return name;
    }
    // the list is far longer than what is remembered: one is always free
    return NAMES.find(free)!;
  }

  /** What the save keeps of a name: a number (fields.ts keeps counts up to 1e9), never the name. */
  static id(name: string): number {
    let h = 0x811c9dc5;
    for (const c of name) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193) >>> 0;
    return h % 1e9;
  }

  private mine(name: string): boolean {
    return this.own !== '' && RivalNames.same(name) === this.own;
  }

  /** Two spellings of one name are the same here. */
  private static same(name: string): string {
    return name.normalize('NFKC').trim().toLowerCase();
  }

  /** Whether `name` is this word with a number behind it as `one` writes them. */
  private static unnamed({ word, hex }: (typeof UNNAMED)[number], name: string): boolean {
    return name.startsWith(word) && (hex ? /^[1-9a-f][0-9a-f]{5}$/ : /^[1-9]\d{3,4}$/).test(name.slice(word.length));
  }

  private one(rng: Prng): string {
    if (rng.int(100) >= UNNAMED_PCT) return NAMES[rng.int(NAMES.length)]!;
    const { word, hex } = UNNAMED[rng.int(UNNAMED.length)]!;
    return word + (hex ? (0x100000 + rng.int(0xf00000)).toString(16) : 1000 + rng.int(90000));
  }
}
