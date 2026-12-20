// The corner speaker (index.html #muteBtn) and the music note beside it on the menu (#musicBtn),
// as what they do to the save (D346). The speaker is the one sound switch a match shows, so it is
// the switch for everything: a tap while anything can be heard silences the effects and the music
// together, a tap on the silence brings them back. Before, it turned off the effects alone and the
// music played on under a crossed-out speaker -- to anyone who had not found the two sliders in the
// pause menu, a mute button that does not mute. The note still switches the music alone.
//
// What the speaker silenced it remembers (save.musicHeld): music that was already off by the
// player's own choice stays off when the speaker comes back on, music the speaker took comes back
// with it. Any switch of the music by hand (the note, the settings' switch, its slider) is the
// player's choice again and drops the memory.

import type { Save } from './save';

/** A volume a sound switched back on comes back at when it was left at 0 (percent). */
export const BACK_ON = 60;

export class SoundSwitch {
  /** `save`: the save as it is now (the game swaps the object when a cloud save arrives). */
  constructor(private readonly save: () => Save) {}

  /** Nothing can be heard: what the speaker shows crossed out. */
  static silent(s: Save): boolean {
    return s.muted && s.musicOff;
  }

  /** The speaker's tap. */
  toggleAll(): void {
    const s = this.save();
    if (!SoundSwitch.silent(s)) {
      // the music it takes now is the music it owes back
      s.musicHeld = !s.musicOff;
      s.muted = true;
      s.musicOff = true;
      return;
    }
    s.muted = false;
    if (!s.sfxVol) s.sfxVol = BACK_ON;
    if (s.musicHeld) {
      s.musicOff = false;
      if (!s.musicVol) s.musicVol = BACK_ON;
    }
    s.musicHeld = false;
  }

  /** The note's tap: the music alone. */
  toggleMusic(): void {
    this.setMusic(this.save().musicOff);
  }

  /** The music switched by hand, from any of its controls. */
  setMusic(on: boolean): void {
    const s = this.save();
    s.musicOff = !on;
    s.musicHeld = false;
    if (on && !s.musicVol) s.musicVol = BACK_ON;
  }
}
