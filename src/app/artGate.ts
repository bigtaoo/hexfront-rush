// What waits for the art that comes in behind the menu (art.ts: the troops' atlas pages; digits.ts:
// the number glyphs): a match or the online lobby asked for before it is in waits under the loading
// screen. Taken out of boot.ts, which only builds it.
//
// A solo match waits only for the pages of the troops it fields first (D179): every match can turn
// up a big troop (each side's opening holds a mystery, and a mystery can roll an epic or legendary
// squad), so no match can be told in advance that it will never need the big troops' page; instead
// the match is held, under the loading screen, the moment a troop whose page is not in yet stands
// on the field or a barracks trains one (holds(), every frame before the game's). Almost always
// the page is in long before that, and nothing waits.

import { UNITS_BY_RARITY, type UnitKey } from '../sim/rules';
import type { Engine } from '../sim/engine';
import { atlas } from '../view/art';
import { PAGES } from '../view/atlasPages';
import { digitsReady, loadDigits } from '../view/digits';
import type { GpuWarm } from '../view/gpuWarm';
import type { Game } from './game';
import type { Loading } from './loading';

/** The number glyphs' share of the loading bar while both wait under it (their sheet is small). */
const DIGITS_SHARE = 0.06;
/** Frames the loading screen stays over a match after it has begun: its first frames build and draw
 *  the whole board (133 ms on a desktop, far more on a weak GPU), under the screen, not as a freeze. */
const FIRST_FRAMES = 2;
/** What the gate asks of the pages' way to the GPU (gpuWarm.ts). */
export type Warmth = Pick<GpuWarm, 'ready' | 'settled'>;
/** No GPU to wait for (the tests). */
const NO_WARM: Warmth = { ready: () => true, settled: () => Promise.resolve() };
/** Every atlas page. */
const ALL_PAGES: readonly number[] = PAGES.map((_, n) => n);

/** What comes in behind the menu, one after another: the number glyphs (digits.ts, small, and the
 *  menu's board already shows prices), then the troops' atlas pages, `pages` of them (the late ones
 *  after those keep coming in behind); `progress` is 0..1 of both. */
export const lateArt = (progress?: (f: number) => void, pages: readonly number[] = ALL_PAGES): Promise<void> => {
  progress?.(digitsReady() ? DIGITS_SHARE : 0);
  return loadDigits().then(() => atlas.whenPages(pages, progress && ((f) => progress(DIGITS_SHARE + (1 - DIGITS_SHARE) * f))));
};
/** Whether the number glyphs and `pages` are in (one given up is not: the next ask tries it again). */
export const lateReady = (pages: readonly number[] = ALL_PAGES): boolean => digitsReady() && pages.every((n) => atlas.pageIn(n));

/** The pages a solo match starts on: those of the troops of the two lower rarities, the ones its
 *  first barracks and cards train. A troop of the two higher ones holds the match if its page is
 *  still out (ArtGate.holds). */
export const startPages = (): number[] => [...new Set(UNITS_BY_RARITY.slice(0, 2).flatMap((list) => list.flatMap((t) => atlas.unitPages(t))))].sort((a, b) => a - b);

/** No solo match before the number glyphs and the small troops' pages are in, no online match or
 *  lobby before every page is (art.ts: the troops' pages come in behind the menu). They wait for it
 *  under the loading screen, its bar on the bytes still to come; almost always it is in long before
 *  a player gets that far, and nothing waits. A solo match that comes to field a troop whose page is
 *  still out is held under the same screen until it is in (holds). A replay starts at once (its
 *  controls - replayBar.ts - drive it the moment watch() answers) and is only covered until all of
 *  its art is in. One loading screen, however many wait under it.
 *
 *  "In" is not enough to begin on (D345): the pages a match starts on are also sent up to the GPU
 *  and waited for there, under the same screen (gpuWarm.ts), where before their upload fell in the
 *  match's first frame. */
export class ArtGate {
  /** The way into a match asked for last while its art was still coming: the one taken. */
  private waiting: { go: () => void; pages: readonly number[] } | null = null;
  /** Why the loading screen is up, and how many times for each reason. */
  private readonly covers = new Map<string, number>();
  /** The wait the bar shows (the one started last). */
  private bar = 0;
  /** The pages a solo match is held for; null: not held. */
  private held: readonly number[] | null = null;
  /** Ends wait()'s current round early: a later ask replaced the one it waits for. */
  private wake: (() => void) | null = null;
  private readonly solo: readonly number[] = [...startPages()];

  /** The pages still on their way (not in, not given up) of the troops `eng` has on the field or in
   *  training: a page given up holds nothing, as it did not hold the match back before (D157). */
  static missingPages(eng: Engine): number[] {
    return ArtGate.fieldPages(eng).filter((n) => !atlas.pageReady(n));
  }

  /** The pages of the troops `eng` has on the field or in training, in order. */
  static fieldPages(eng: Engine): number[] {
    const types = new Set<UnitKey>();
    for (const u of eng.units) types.add(u.type);
    for (const b of eng.blds) if (b.unit) types.add(b.unit);
    const out = new Set<number>();
    for (const t of types) for (const n of atlas.unitPages(t)) out.add(n);
    return [...out].sort((a, b) => a - b);
  }

  constructor(
    private readonly g: Game,
    private readonly loading: Loading,
    private readonly warm: Warmth = NO_WARM,
  ) {
    const begin = g.beginMatch.bind(g);
    g.beginMatch = this.gate(begin, this.solo);
    const watch = g.watch.bind(g);
    g.watch = (rep) => {
      const ok = watch(rep);
      if (ok && !lateReady()) void this.untilArt();
      return ok;
    };
    const online = g.online.open.bind(g.online);
    g.online.open = this.gate(online, ALL_PAGES);
  }

  /** The loading screen until every page and the number glyphs are in (or given up). */
  untilArt(): Promise<void> {
    this.show('all');
    return this.fetch(ALL_PAGES).then(() => this.hide('all'));
  }

  /** Every frame, before the game's (boot.ts): true while a solo match is held because a troop it
   *  fields is drawn from a page still on its way; the game's frame is skipped then (no tick, no
   *  draw of it, no tutorial, no clock) under the loading screen, and the troop appears drawn. */
  holds(): boolean {
    // every page in or given up (a page given up holds nothing): nothing to look for, every frame
    if (!this.held && ALL_PAGES.every((n) => atlas.pageReady(n))) return false;
    const g = this.g;
    const want = g.state === 'match' && g.mode === 'solo' ? ArtGate.missingPages(g.eng) : [];
    if (want.length === 0) {
      if (this.held) {
        // in, and on its way up (gpuWarm.ts sends a page a troop on the field is drawn from at
        // once): the screen stays until the GPU is through with it
        if (!this.warm.ready(this.held)) return true;
        this.held = null;
        this.hide('hold');
      }
      return false;
    }
    if (!this.held) {
      this.held = want;
      this.show('hold');
      void this.fetch(want);
    }
    return true;
  }

  /** `pages` and the number glyphs fetched, the bar on them; never throws. */
  private fetch(pages: readonly number[]): Promise<void> {
    const token = ++this.bar;
    return (
      lateArt((f) => {
        if (this.bar === token) this.loading.waitAt(f);
      }, pages)
        // a throw on the way (none is expected: a page or the glyphs that fail are given up, not
        // thrown) must not leave the cover up and every match waiting on it for good
        .catch((err: unknown) => console.warn('[hexfront] late art failed', err))
    );
  }

  private show(why: string): void {
    if (this.covers.size === 0) this.loading.cover();
    this.covers.set(why, (this.covers.get(why) ?? 0) + 1);
  }
  private hide(why: string): void {
    const n = (this.covers.get(why) ?? 0) - 1;
    if (n > 0) this.covers.set(why, n);
    else this.covers.delete(why);
    if (this.covers.size === 0) this.loading.uncover();
  }

  /** `fn` at once when `pages` and the number glyphs are in, else once they are (the last one asked
   *  for wins, and its pages are the ones waited for). */
  private gate<A extends unknown[]>(fn: (...a: A) => unknown, pages: readonly number[]): (...a: A) => void {
    return (...a: A): void => {
      if (lateReady(pages) && this.warm.ready(pages)) return void fn(...a);
      const first = !this.waiting;
      this.waiting = { go: () => fn(...a), pages };
      if (first) void this.wait();
      else this.wake?.();
    };
  }

  private async wait(): Promise<void> {
    this.show('gate');
    try {
      // a page given up is waited for once (it is tried again on the next ask). A later ask may want
      // more pages than the one that started the wait (the online lobby after a solo match), or fewer
      // (a solo match after the lobby): it wakes the round, which then ends as soon as its pages are in
      for (;;) {
        const woke = await Promise.race([this.fetch(this.waiting!.pages).then(() => false), new Promise<boolean>((r) => (this.wake = () => r(true)))]);
        const pages = this.waiting!.pages;
        if (woke ? lateReady(pages) : pages.every((n) => atlas.pageReady(n))) break;
      }
      // up on the GPU before the match begins, not in its first frame (a page given up is not waited for)
      await this.warm.settled(this.waiting!.pages);
      const go = this.waiting!.go;
      this.waiting = null;
      go();
      await this.warm.settled([], FIRST_FRAMES);
      // a troop the match fields at once (a stage's first barracks of a higher rarity) whose page is
      // still out keeps the screen up from here, without a frame of the board in between
      this.holds();
    } finally {
      // a way in that throws must not leave the screen up, and every later ask waiting behind it
      this.wake = null;
      this.waiting = null;
      this.hide('gate');
    }
  }
}
