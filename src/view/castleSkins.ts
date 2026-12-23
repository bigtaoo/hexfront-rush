// The castles players wear, on the board. Looks only: nothing here is known to the sim, a replay or
// the other side of an online match. A castle keeps its side's colour whatever it wears (the pictures
// are painted so), and only the player's own ever wears anything: the rival's is always the plain one.

import type { Texture } from 'pixi.js';
import { CastleSheet } from './castleSheet';

const URLS = import.meta.glob<string>('../assets/castles/*.webp', { eager: true, query: '?url&no-inline', import: 'default' });
/** Skin name -> its picture's address. */
export const CASTLE_URLS: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(URLS).map(([path, url]) => [path.replace(/^.*\/(.*)\.webp$/, '$1'), url]),
);

export class CastleSkins {
  /** The one skin kept: that of the castle worn last. */
  private kept: { name: string; sheet: CastleSheet } | null = null;
  /** Whose castle wears it in the match being drawn; -1: nobody's. */
  private team = -1;

  constructor(private readonly make: (name: string) => CastleSheet | null = (name) => (CASTLE_URLS[name] ? new CastleSheet(CASTLE_URLS[name]) : null)) {}

  /** Fetches the skin worn ahead of its match; null: there is none. */
  prepare(name: string | null): Promise<void> {
    return (name === null ? null : this.sheet(name))?.load() ?? Promise.resolve();
  }

  /** A match is set up: `team` is the player's own side, `name` what its castle wears; null (nothing
   *  worn, a replay, the board behind the menu): both stand in the plain one. Before the views of the
   *  match are made. */
  dress(name: string | null, team: number): void {
    const sheet = name === null ? null : this.sheet(name);
    this.team = sheet ? team : -1;
    if (sheet) void sheet.load();
    else this.kept?.sheet.rest();
  }

  /** The castle of `team` in this match. */
  tex(team: number, plain: Texture): Texture {
    return team === this.team && this.kept ? this.kept.sheet.tex(team, plain) : plain;
  }

  private sheet(name: string): CastleSheet | null {
    if (this.kept?.name !== name) {
      const sheet = this.make(name);
      if (!sheet) return null;
      this.kept?.sheet.rest();
      this.kept = { name, sheet };
    }
    return this.kept.sheet;
  }
}

/** The page's one. */
export const castles = new CastleSkins();
