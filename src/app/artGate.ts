// What waits for the art that comes in behind the menu (art.ts: the troops' atlas pages; digits.ts:
// the number glyphs): a match or the online lobby asked for before it is in waits under the loading
// screen. Taken out of boot.ts, which only builds it.

import { atlas } from '../view/art';
import { digitsReady, loadDigits } from '../view/digits';
import type { Game } from './game';
import type { Loading } from './loading';

/** The number glyphs' share of the loading bar while both wait under it (their sheet is small). */
const DIGITS_SHARE = 0.06;

/** What comes in behind the menu, one after another: the number glyphs (digits.ts, small, and the
 *  menu's board already shows prices), then the troops' atlas pages; `progress` is 0..1 of both. */
export const lateArt = (progress?: (f: number) => void): Promise<void> => {
  progress?.(digitsReady() ? DIGITS_SHARE : 0);
  return loadDigits().then(() => atlas.whenArt(progress && ((f) => progress(DIGITS_SHARE + (1 - DIGITS_SHARE) * f))));
};
export const lateReady = (): boolean => digitsReady() && atlas.artReady();

/** No match before every atlas page and the number glyphs are in (art.ts: the troops' pages come in
 *  behind the menu). A solo match (every button and the results' "again" end in beginMatch) and the
 *  online lobby wait for it under the loading screen, its bar on the bytes still to come; almost
 *  always it is in long before a player gets that far, and nothing waits. A replay starts at once
 *  (its controls - replayBar.ts - drive it the moment watch() answers) and is only covered.
 *  `untilArt` is the cover itself: one loading screen until the art is in, however many ask for it. */
export class ArtGate {
  private cover: Promise<void> | null = null;
  /** The way into a match asked for last while the art was still coming: the one taken. */
  private waiting: (() => void) | null = null;

  constructor(g: Game, private readonly loading: Loading) {
    const begin = g.beginMatch.bind(g);
    g.beginMatch = this.gate(begin);
    const watch = g.watch.bind(g);
    g.watch = (rep) => {
      const ok = watch(rep);
      if (ok && !lateReady()) void this.untilArt();
      return ok;
    };
    const online = g.online.open.bind(g.online);
    g.online.open = this.gate(online);
  }

  untilArt(): Promise<void> {
    const loading = this.loading;
    return (this.cover ??= (loading.cover(),
    lateArt((f) => loading.set(f))
      // a throw on the way (none is expected: a page or the glyphs that fail are given up, not
      // thrown) must not leave the cover up and every match waiting on it for good
      .catch((err: unknown) => console.warn('[hexfront] late art failed', err))
      .then(() => {
        loading.uncover();
        // a page or the glyphs given up are tried again on the next ask, under a cover of its own
        this.cover = null;
      })));
  }

  /** `fn` at once when the art is in, else once it is (the last one asked for wins). */
  private gate<A extends unknown[]>(fn: (...a: A) => unknown): (...a: A) => void {
    return (...a: A): void => {
      if (lateReady()) return void fn(...a);
      const first = !this.waiting;
      // the last way asked for is the one taken
      this.waiting = () => fn(...a);
      if (!first) return;
      void this.untilArt().then(() => {
        const go = this.waiting;
        this.waiting = null;
        go?.();
      });
    };
  }
}
