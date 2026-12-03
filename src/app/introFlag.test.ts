import { describe, expect, it } from 'vitest';
import { IntroSeen } from '../view/introSeen';
import { HUD_SEEN_TOP, IntroFlag } from './introFlag';
import { freshSave } from './save';

// The first match's HUD labels (view/hudIntro.ts) show once ever. The view only keeps a flag in
// memory, so before this they came back after every page load; the save's hudSeen now carries it.

function wired(hudSeen: number) {
  const flag = new IntroSeen();
  const save = { ...freshSave(), hudSeen };
  let saved = 0;
  new IntroFlag(flag, save, () => saved++).wire();
  return { flag, save, saves: () => saved };
}

describe('the first match’s HUD labels, kept in the save', () => {
  it('shows them on a fresh save', () => {
    expect(wired(0).flag.seen).toBe(false);
  });

  it('does not show them again once the save says they were seen', () => {
    expect(wired(HUD_SEEN_TOP).flag.seen).toBe(true);
    // other bits of hudSeen are not this one
    expect(wired(6).flag.seen).toBe(false);
  });

  it('writes the bit back, and saves, when the labels have had their time', () => {
    const w = wired(4);
    w.flag.onSeen?.();
    expect(w.save.hudSeen).toBe(4 | HUD_SEEN_TOP);
    expect(w.saves()).toBe(1);
    // a second call (another match in the same load) does not save again
    w.flag.onSeen?.();
    expect(w.saves()).toBe(1);
  });

  it('reads a late host save again: one that says "seen" hides the labels', () => {
    // the boot begins on an empty save; the host's own comes after and is read in over it
    const flag = new IntroSeen();
    const save = { ...freshSave(), hudSeen: 0 };
    const intro = new IntroFlag(flag, save, () => {});
    intro.wire();
    expect(flag.seen).toBe(false);
    Object.assign(save, { hudSeen: HUD_SEEN_TOP });
    intro.wire();
    expect(flag.seen).toBe(true);
  });

  it('tells a late save the labels were seen already in this session', () => {
    const flag = new IntroSeen();
    const save = { ...freshSave(), hudSeen: 0 };
    let saved = 0;
    const intro = new IntroFlag(flag, save, () => saved++);
    intro.wire();
    flag.seen = true;
    flag.onSeen?.();
    // the host's save, from before they were seen, comes in over this one
    Object.assign(save, { hudSeen: 0 });
    intro.wire();
    expect(flag.seen).toBe(true);
    expect(save.hudSeen & HUD_SEEN_TOP).toBe(HUD_SEEN_TOP);
    expect(saved).toBe(2);
  });

  it('survives a reload: a save written back reads as seen', () => {
    const first = wired(0);
    first.flag.onSeen?.();
    expect(wired(first.save.hudSeen).flag.seen).toBe(true);
  });
});
