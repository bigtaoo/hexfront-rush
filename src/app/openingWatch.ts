// What a new page's first seconds looked like from the player's side (D348): the funnel's events
// (telemetry.ts) say what the game did, not whether anyone saw it. match_start goes out when the
// match is made, before a frame of it is drawn, and first_tap needs a press; between them nothing
// told a player who watched and left from a page that never showed a picture.
//
//   first_frame    the first frame drawn without the loading screen over it, and when (ms since
//                  the page opened)
//   seen_3s/10s    that many seconds of picture really drawn: only the time between frames that
//                  followed each other counts (a gap is not a picture), on a page not hidden
//   first_pointer  the mouse first moved over the game (a touch has no such moment: first_tap)
//
// Each goes out once a page, with the screen, the canvas's share in view (canvasView.ts) and the
// game's version.

import type { TrackData } from '../platform/types';

/** Two frames further apart than this (ms) are not a picture seen in between. */
export const SEEN_GAP_MS = 250;
/** The marks of picture seen, in ms, and their events. */
export const SEEN_MARKS = [[3000, 'seen_3s'], [10000, 'seen_10s']] as const;

export class OpeningWatch {
  private first = -1;
  private last = -1;
  private seen = 0;
  private frames = 0;
  private mark = 0;
  private pointed = false;

  constructor(
    private readonly emit: (name: string, data: TrackData) => void,
    /** The screen, the canvas in view and the version (boot.ts). */
    private readonly context: () => TrackData,
    doc: Pick<Document, 'addEventListener' | 'removeEventListener'> = document,
  ) {
    const move = (e: Event): void => {
      if ((e as PointerEvent).pointerType !== 'mouse') return;
      doc.removeEventListener('pointermove', move);
      this.pointer(performance.now());
    };
    doc.addEventListener('pointermove', move, { passive: true });
  }

  /** A frame drawn at `now` (ms since the page opened); `shown`: nothing covers it and the page is
   *  not hidden. */
  frame(now: number, shown: boolean): void {
    if (!shown) return void (this.last = -1);
    if (this.first < 0) {
      this.first = now;
      this.emit('first_frame', { ms: Math.round(now), ...this.context() });
    }
    if (this.mark >= SEEN_MARKS.length) return;
    if (this.last >= 0 && now - this.last <= SEEN_GAP_MS) {
      this.seen += now - this.last;
      this.frames++;
    }
    this.last = now;
    const m = SEEN_MARKS[this.mark]!;
    if (this.seen < m[0]) return;
    this.mark++;
    this.emit(m[1], { ms: Math.round(now), frames: this.frames, fps: Math.round((this.frames * 1000) / this.seen), ...this.context() });
  }

  /** The mouse first moved over the page, at `now`. */
  pointer(now: number): void {
    if (this.pointed) return;
    this.pointed = true;
    this.emit('first_pointer', { ms: Math.round(now), drawn: this.first >= 0, seen_ms: Math.round(this.seen), ...this.context() });
  }
}
