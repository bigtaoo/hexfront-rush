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

  /** Reads the flag from the save and has the view write it back when the labels are done. Run
   *  again when a late save is read in over the session's (game.ts takeLateSave): read once, a host
   *  save that came after the boot and said "seen" still had the labels show. Seen already in this
   *  session, the save is told so instead. */
  wire(): void {
    if (this.flag.seen) this.mark();
    else this.flag.seen = (this.save.hudSeen & HUD_SEEN_TOP) !== 0;
    this.flag.onSeen = () => this.mark();
  }

  private mark(): void {
    if (this.save.hudSeen & HUD_SEEN_TOP) return;
    this.save.hudSeen |= HUD_SEEN_TOP;
    this.persist();
  }
}
