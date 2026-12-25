// What is known of the troops' frames before their pages' tables are in (atlasPages.ts): which troop is
// on which page, how large its canvas is and where its still stands in it. tools/art/pack.py writes it
// beside the pages (assets/lateFrames.json). Every troop has the same set of frames in both teams'
// colours, on one canvas size, so a kilobyte says what the two tables take 110 to say, and a view made
// before the picture is there is laid out for good (atlasPages.test.ts holds the two to each other).

import json from '../assets/lateFrames.json';

export interface LateTroop {
  /** The pages its frames are on, the one with its still first. */
  pages: number[];
  /** Its canvas, the same for every frame. */
  size: [number, number];
  /** The opaque box of its still in that canvas: x, y, width, height. */
  still: [number, number, number, number];
}

const LATE = json as unknown as {
  /** The late pages. */
  pages: number[];
  /** What follows `<troop>_<team>` in a frame's name; '' is the still. */
  tags: string[];
  troops: Record<string, LateTroop>;
};

export const LATE_PAGES: readonly number[] = LATE.pages;
const TEAMS = ['blue', 'red'] as const;

/** A late frame by its name; undefined for a name that no late page has. */
export function lateFrame(name: string): { troop: LateTroop; tag: string } | undefined {
  const m = /^([a-z]+)_(?:blue|red)(|_\w+)$/.exec(name);
  const troop = m && Object.prototype.hasOwnProperty.call(LATE.troops, m[1]!) ? LATE.troops[m[1]!] : undefined;
  return troop && LATE.tags.includes(m![2]!) ? { troop, tag: m![2]! } : undefined;
}

/** The size a late frame is shown at outside the board: its still's opaque box, or its canvas. */
export function lateBox(name: string): { w: number; h: number } | undefined {
  const f = lateFrame(name);
  if (!f) return undefined;
  const [, , w, h] = f.troop.still;
  return f.tag ? { w: f.troop.size[0], h: f.troop.size[1] } : { w, h };
}

/** The pages of the troop whose frames begin with `base` (`ogre_blue`); undefined for one that is not late. */
export const latePages = (base: string): readonly number[] | undefined => lateFrame(base)?.troop.pages;

/** Every late frame's name. */
export function lateNames(): string[] {
  return Object.keys(LATE.troops).flatMap((k) => TEAMS.flatMap((team) => LATE.tags.map((tag) => `${k}_${team}${tag}`)));
}
