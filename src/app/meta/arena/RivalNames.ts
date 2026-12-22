// What a rival is called: a name from the list written by hand (nameList.ts), now and then one nobody
// chose ("Adventurer#a1b2c3"), and, where the game draws the platform's leaderboard itself, one read
// off it. Of a board's row the name alone is taken, never the score or the place, and it is kept for
// the visit only. The last dozen names met are passed over (save.meta.arena.names).

import type { Prng } from '../../../sim/prng';
import { NAMES, UNNAMED } from './nameList';

/** Of a hundred rivals: how many are called by nobody's choice, and by a name off the boards. */
const UNNAMED_PCT = 12, READ_PCT = 35;
const LONGEST = 14;
/** What a board calls somebody without a name, or the player. */
const PLAIN = /^(you|player|guest|anonymous|unknown)?[\s_#-]*\d*$/i;
/** Tries before a name met lately is taken after all. */
const TRIES = 20;

export class RivalNames {
  /** How many names the save remembers (metaState.ts). */
  static readonly KEPT = 12;
  /** Names read off the platform's boards this visit. */
  private readonly read: string[] = [];

  /** The names of a board that has been read: what is too long, empty, twice there or stands for no
   *  name is left out. */
  learn(names: readonly string[]): void {
    for (const raw of names) {
      const name = String(raw ?? '').trim();
      if (name && [...name].length <= LONGEST && !PLAIN.test(name) && !this.read.includes(name)) this.read.push(name);
    }
  }

  get learned(): number {
    return this.read.length;
  }

  pick(rng: Prng, met: readonly number[]): string {
    let name = '';
    for (let i = 0; i < TRIES; i++) {
      name = this.one(rng);
      if (!met.includes(RivalNames.id(name))) break;
    }
    return name;
  }

  /** What the save keeps of a name: a number (fields.ts keeps counts up to 1e9), never the name. */
  static id(name: string): number {
    let h = 0x811c9dc5;
    for (const c of name) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193) >>> 0;
    return h % 1e9;
  }

  private one(rng: Prng): string {
    const roll = rng.int(100);
    if (roll < UNNAMED_PCT) {
      const { word, hex } = UNNAMED[rng.int(UNNAMED.length)]!;
      return word + (hex ? (0x100000 + rng.int(0xf00000)).toString(16) : 1000 + rng.int(90000));
    }
    const from = this.read.length && roll < UNNAMED_PCT + READ_PCT ? this.read : NAMES;
    return from[rng.int(from.length)]!;
  }
}
