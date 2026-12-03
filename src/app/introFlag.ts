// The save's side of the first match's HUD labels (view/hudIntro.ts, ui-fix B): they hang under the
// top bar for a few seconds of the first match ever played, and never again. The view keeps only the
// flag (view/introSeen.ts hudIntro); whether they have been seen is a bit in the save's hudSeen, set
// here from the save before any match and written back the moment the labels have had their time.
// Without it the flag lived in memory and the labels came back after every page load.

import type { IntroSeen } from '../view/introSeen';
import type { Save } from './save';

/** hudSeen's bit for the top bar's first-match labels (the one B's handover asks for). */
export const HUD_SEEN_TOP = 1;

/** Ties the view's intro flag to the save, once, for a game (game.ts). */
export class IntroFlag {
  constructor(
    private readonly flag: IntroSeen,
    private readonly save: Save,
    private readonly persist: () => void,
  ) {}

  /** Reads the flag from the save and has the view write it back when the labels are done. */
  wire(): void {
    this.flag.seen = (this.save.hudSeen & HUD_SEEN_TOP) !== 0;
    this.flag.onSeen = () => {
      if (this.save.hudSeen & HUD_SEEN_TOP) return;
      this.save.hudSeen |= HUD_SEEN_TOP;
      this.persist();
    };
  }
}
