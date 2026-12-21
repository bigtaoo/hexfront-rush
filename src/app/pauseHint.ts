// "Tap to continue" over a match a host's or an ad's pause holds (D347). Such a pause shows
// nothing of ours: the board stands still and silent, and when the host's "resume" never comes
// (D185) a press on the board ends it, which a player has no way to know. So once the pause has
// held HINT_AFTER_MS on a visible page the page says so, and a press anywhere on it ends the pause
// (PauseState.wake). An ad on screen is drawn over the page and takes the presses itself: the
// words under it are not seen and nothing reaches them. pause_hint says the words came up, so the
// pause_stale events after it can be counted against it.

import type { TrackData } from '../platform/types';
import type { Game } from './game';

/** A host's or an ad's pause this long (ms) gets the words. */
export const HINT_AFTER_MS = 1500;
/** pause_hint events per page at most. */
export const MAX_HINTS = 3;

/** The part of the element this uses. */
export interface HintEl {
  classList: { toggle(name: string, force?: boolean): unknown };
  addEventListener(type: 'pointerdown', fn: () => void): void;
}

export class PauseHint {
  private up = false;
  private sent = 0;

  constructor(
    private readonly g: Pick<Game, 'state' | 'pause'>,
    private readonly el: HintEl,
    private readonly emit: (name: string, data: TrackData) => void,
  ) {
    el.addEventListener('pointerdown', () => {
      this.g.pause.wake();
      this.frame();
    });
  }

  /** Each frame: the words are up exactly while such a pause has held long enough in a match. */
  frame(): void {
    const g = this.g;
    const held = g.state === 'match' && !g.pause.userPause ? g.pause.heldMs() : -1;
    const on = held >= HINT_AFTER_MS;
    if (on === this.up) return;
    this.up = on;
    this.el.classList.toggle('hidden', !on);
    if (on && this.sent < MAX_HINTS) {
      this.sent++;
      this.emit('pause_hint', { held_ms: Math.round(held) });
    }
  }
}
