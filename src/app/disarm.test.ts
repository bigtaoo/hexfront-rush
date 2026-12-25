import { afterEach, describe, expect, it, vi } from 'vitest';
import { disarm } from './dom';
import { T } from '../shared/i18n';

// The pause card's Restart and Menu each act on a second tap: the first arms the button (class
// "armed", its text asks for the second tap). Tapping Restart and then Menu once left both armed,
// both saying "Tap again to confirm", so the card no longer said which tap would do what. Arming
// one now disarms the others (pauseMenu.ts calls disarm with itself), and a panel change disarms
// them all (dom.ts show). What this guards is that a disarmed button gets its own word back and
// the one being armed is left alone.

/** A button as disarm sees it: its classes, its text and its data-t key. */
function fakeButton(key: string, armed: boolean) {
  const classes = new Set(armed ? ['btn', 'armed'] : ['btn']);
  return {
    textContent: armed ? T('sureTap') : T(key),
    classList: { remove: (c: string) => classes.delete(c), has: (c: string) => classes.has(c) },
    getAttribute: (a: string) => (a === 'data-t' ? key : null),
  };
}

function stubDocument(buttons: ReturnType<typeof fakeButton>[]) {
  vi.stubGlobal('document', {
    querySelectorAll: (sel: string) => (sel === '.armed' ? buttons.filter((b) => b.classList.has('armed')) : []),
  });
}

describe('disarming the pause card’s second-tap buttons', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('puts every armed button’s own word back on a panel change', () => {
    const restart = fakeButton('restart', true), menu = fakeButton('menu', true);
    stubDocument([restart, menu]);
    disarm();
    expect(restart.classList.has('armed')).toBe(false);
    expect(menu.classList.has('armed')).toBe(false);
    expect(restart.textContent).toBe(T('restart'));
    expect(menu.textContent).toBe(T('menu'));
  });

  it('leaves the button being armed as it is, and disarms the other', () => {
    // Restart armed first, then Menu tapped: Menu is about to be armed, Restart says Restart again
    const restart = fakeButton('restart', true), menu = fakeButton('menu', true);
    stubDocument([restart, menu]);
    disarm(menu as unknown as HTMLElement);
    expect(restart.classList.has('armed')).toBe(false);
    expect(restart.textContent).toBe(T('restart'));
    expect(menu.classList.has('armed')).toBe(true);
    expect(menu.textContent).toBe(T('sureTap'));
  });

  it('touches nothing when no button is armed', () => {
    const restart = fakeButton('restart', false);
    stubDocument([restart]);
    disarm();
    expect(restart.textContent).toBe(T('restart'));
  });
});
