// The meta game's one clock: nothing else in it calls Date.now(). Days are UTC days, the same as
// the daily challenge's (campaign.ts dayNumber), weeks start on Monday, a season is a calendar month.
//
// What it is there for besides being swappable in tests is a device clock put back. Every daily
// thing starts over when the day stored with it is not today, so a clock simply believed would
// hand out a second "today" each time it is turned back. So:
//  - moments (the mine cart's) later than the present come down to the present: nothing piled up,
//    and nothing is waited out twice;
//  - a day up to HOLD_DAYS ahead of the clock stays the day it is until the clock has caught up:
//    a wrong clock put right, or a small cheat, finds everything as it left it;
//  - a clock further back than that would lock the player out of their dailies for as long as the
//    jump was wide, so there the save moves back with it: every stored day comes down to today,
//    which leaves today's things used (nothing given again) and tomorrow's as they should be. What
//    was paid for a month at a time does not come down with it (fields.ts seasonStamp);
//  - a clock that cannot be right (more than LOST_DAYS back, or before this build was made: a flat
//    battery says 2020) is not believed at all (D624). Moving a save there would cost a month card
//    its days, for good. The last good reading stands, and nothing is written, until the clock is
//    credible again. A save that never saw a credible day knows no better and goes by the device;
//  - unless it is the save that is wrong: the clock had run more than LOST_DAYS ahead and was put
//    right. A date this build can have, gone on for GIVE_UP days by itself, is taken for the true one,
//    and everything comes down to it, the seasons and the moments of seenTimes.ts too (D630).
// A clock put forward is believed (META-PLAN.md 6.4): it cannot be told from a player coming back.

import type { Save } from '../../save';
import type { Rewind } from './fields';
import { META_STATE, type MetaState } from './metaState';
import { SEEN_CARD, SEEN_CART, SEEN_LOST } from './seenTimes';

const DAY_MS = 86400000;
const HOLD_DAYS = 2;
/** The furthest back a clock is still followed: past a month, which a wrong date is easily off by. */
const LOST_DAYS = 40;
/** The days a date that far back must have gone on before it is the save that is thought wrong. */
const GIVE_UP = 3;
/** 1 October 2026: no copy of this build ran before it. */
const BUILD_DAY = Date.UTC(2026, 9, 1) / DAY_MS;

/** The week a day is in; weeks start on Monday. */
export const weekOf = (day: number): number => Math.floor((day + 3) / 7);
const weekStart = (week: number): number => week * 7 - 3;
const seasonOf = (day: number): number => {
  const d = new Date(day * DAY_MS);
  return (d.getUTCFullYear() - 1970) * 12 + d.getUTCMonth();
};
const seasonStart = (season: number): number => Date.UTC(1970 + Math.floor(season / 12), season % 12, 1) / DAY_MS;

/** One reading of the clock. */
export type Moment = Rewind;

export class MetaClock {
  /** Moved by the dev tools only (metaDev.ts). */
  private offset = 0;

  /** `save` is asked for every time: a cloud save arriving late replaces its parts. */
  constructor(private readonly save: () => Save, private readonly source: () => number = () => Date.now()) {}

  /** The whole reading: use this one where more than one of them matters. */
  moment(): Moment {
    const ms = Math.max(0, Math.floor(this.source() + this.offset)), { meta } = this.save(); // one reading (D629)
    const gaveUp = MetaClock.weigh(meta, ms), now = MetaClock.read(ms, meta.clock);
    if (now.ms < meta.clock.at) META_STATE.rewind!(meta, now); // in place: the caller may hold parts of the save already
    if (gaveUp) MetaClock.lower(meta, now);
    meta.clock.at = now.ms;
    meta.clock.day = now.day;
    return now;
  }

  /** Notes since when the clock has stood too far back; true once that has gone on long enough for the
   *  save's date to be given up. */
  private static weigh({ clock, seen }: MetaState, ms: number): boolean {
    const real = Math.floor(ms / DAY_MS), since = seen[SEEN_LOST];
    if (!MetaClock.lost(real, clock.day)) {
      if (since !== undefined) delete seen[SEEN_LOST];
      return false;
    }
    if (real < BUILD_DAY) return false; // no date at all: it says nothing about the save's
    if (since === undefined || real < since) seen[SEEN_LOST] = real;
    else if (real - since >= GIVE_UP) {
      delete seen[SEEN_LOST];
      clock.day = real;
      return true;
    }
    return false;
  }

  /** Brings down what a clock put back leaves where it is. */
  private static lower({ pass, arena, seen }: MetaState, now: Moment): void {
    pass.season = Math.min(pass.season, now.season);
    arena.season = Math.min(arena.season, now.season);
    if (seen[SEEN_CART] !== undefined) seen[SEEN_CART] = Math.min(seen[SEEN_CART], Math.floor(now.ms / 60000));
    if (seen[SEEN_CARD] !== undefined) seen[SEEN_CARD] = Math.min(seen[SEEN_CARD], now.day);
  }

  private static read(ms: number, { at, day: seen }: MetaState['clock']): Moment {
    const real = Math.floor(ms / DAY_MS);
    if (MetaClock.lost(real, seen)) return MetaClock.on(at, seen);
    return MetaClock.on(ms, real < seen && seen - real <= HOLD_DAYS ? seen : real);
  }

  /** The device says `real`, which cannot be the day it is for a save last open on `seen`. */
  private static lost(real: number, seen: number): boolean {
    return seen >= BUILD_DAY && (real < BUILD_DAY || seen - real > LOST_DAYS);
  }

  private static on(ms: number, day: number): Moment {
    return { ms, day, week: weekOf(day), season: seasonOf(day) };
  }

  /** The present, in ms. */
  now(): number {
    return this.moment().ms;
  }

  get dayKey(): number {
    return this.moment().day;
  }

  get weekKey(): number {
    return this.moment().week;
  }

  get season(): number {
    return this.moment().season;
  }

  /** How long until the day, the week or the season is over, in ms (the panels' countdowns). */
  left(until: 'day' | 'week' | 'season'): number {
    const m = this.moment();
    const next = until === 'day' ? m.day + 1 : until === 'week' ? weekStart(m.week + 1) : seasonStart(m.season + 1);
    return Math.max(0, next * DAY_MS - m.ms);
  }

  /** The dev tools: puts the clock on by this much, or back with a negative number. */
  shift(ms: number): void {
    this.offset += ms;
  }
}
