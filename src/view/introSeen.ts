// Whether the first match's labels (hudIntro.ts) have been seen. The save keeps it (app side): it
// sets `hudIntro.seen` before the match and `hudIntro.onSeen` to write it back.

export class IntroSeen {
  seen = false;
  /** Called once, when the labels have had their time. */
  onSeen: (() => void) | null = null;
}

/** The one flag the HUD reads and the save writes. */
export const hudIntro = new IntroSeen();
