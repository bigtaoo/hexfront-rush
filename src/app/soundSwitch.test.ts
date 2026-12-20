import { describe, expect, it } from 'vitest';
import { freshSave, type Save } from './save';
import { BACK_ON, SoundSwitch } from './soundSwitch';

const rig = (over: Partial<Save> = {}) => {
  const save = { ...freshSave(), ...over };
  return { save, sw: new SoundSwitch(() => save) };
};

describe('SoundSwitch (D346)', () => {
  it('the speaker silences the effects and the music together, and brings both back', () => {
    const { save, sw } = rig();
    sw.toggleAll();
    expect([save.muted, save.musicOff, SoundSwitch.silent(save)]).toEqual([true, true, true]);
    sw.toggleAll();
    expect([save.muted, save.musicOff, save.musicHeld]).toEqual([false, false, false]);
  });

  it('music the player had turned off stays off when the speaker comes back on', () => {
    const { save, sw } = rig({ musicOff: true });
    sw.toggleAll();
    expect(SoundSwitch.silent(save)).toBe(true);
    sw.toggleAll();
    expect([save.muted, save.musicOff]).toEqual([false, true]);
  });

  it('with the effects off and the music on it is not crossed out, and one tap silences the rest', () => {
    const { save, sw } = rig({ muted: true });
    expect(SoundSwitch.silent(save)).toBe(false);
    sw.toggleAll();
    expect(SoundSwitch.silent(save)).toBe(true);
    sw.toggleAll();
    expect([save.muted, save.musicOff]).toEqual([false, false]);
  });

  it('the note switches the music alone and takes it out of the speaker\'s hands', () => {
    const { save, sw } = rig();
    sw.toggleAll();
    sw.toggleMusic();
    expect([save.muted, save.musicOff, save.musicHeld]).toEqual([true, false, false]);
    sw.toggleMusic();
    sw.toggleAll();
    expect([save.muted, save.musicOff]).toEqual([false, true]);
  });

  it('a sound that comes back from a volume of 0 comes back audible', () => {
    const { save, sw } = rig({ muted: true, musicOff: true, musicHeld: true, sfxVol: 0, musicVol: 0 });
    sw.toggleAll();
    expect([save.sfxVol, save.musicVol]).toEqual([BACK_ON, BACK_ON]);
  });

  it('reads the save as it is at the tap, not the one it was built with', () => {
    const box = { save: freshSave() };
    const sw = new SoundSwitch(() => box.save);
    box.save = freshSave();
    sw.toggleAll();
    expect(box.save.muted).toBe(true);
  });
});
