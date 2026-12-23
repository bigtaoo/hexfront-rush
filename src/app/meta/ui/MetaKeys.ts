// The keyboard while the meta screens are up, by the rules of the game's own panels (panelKeys.ts):
// the back key goes back, Enter and Space take the main button, the arrows turn the tabs or the pages,
// Tab goes round the panel on top. The game's listeners know nothing of these screens (dom.ts knows its
// eleven panels by id) and would press the menu's button under them, so the keys are taken first, on
// the window and on the way down, and go no further.

import { covered } from '../../dom';
import { backKey, keyboardFocused, noteInput, ringStep, UNSETTLED } from '../../panelKeys';

export interface KeyRoom {
  /** What the keys are for now: the top panel, or the shell; null when none is up. */
  root(): HTMLElement | null;
  back(): void;
  /** The page beside this one, where the root has no tabs of its own. */
  turn(step: 1 | -1): void;
}

const GO = new Set(['Enter', 'NumpadEnter', 'Space']);
const TABBABLE = 'button, input, select, textarea, a[href], [tabindex]';
/** The button Enter takes: one marked so, else the one in the part that stays in sight. */
const MAIN = ['[data-main]:not(:disabled)', '.m-foot .btn:not(.wood):not(:disabled)', '.m-foot .m-tapOn'];
/** Controls the arrows belong to. */
const OWN_ARROWS = 'input, select, textarea';

export class MetaKeys {
  /** The last thing the player did was a key. */
  byKey = false;

  constructor(private readonly room: KeyRoom) {}

  start(): void {
    window.addEventListener('keydown', this.down, true);
    window.addEventListener('pointerdown', this.tapped, true);
  }

  stop(): void {
    window.removeEventListener('keydown', this.down, true);
    window.removeEventListener('pointerdown', this.tapped, true);
  }

  private readonly tapped = (): void => {
    this.byKey = false;
  };

  private readonly down = (e: KeyboardEvent): void => {
    const root = this.room.root();
    // the loading screen takes no keys (controls.ts); a browser's own shortcut is not ours
    if (!root || covered() || e.altKey || e.ctrlKey || e.metaKey) return;
    this.byKey = true;
    noteInput(true);
    e.stopPropagation();
    if (this.take(root, e)) e.preventDefault();
  };

  /** Does what the key means here; true when the browser is to do nothing more with it. */
  private take(root: HTMLElement, e: KeyboardEvent): boolean {
    const t = e.target;
    if (e.key === 'Tab') return this.ring(root, e.shiftKey);
    const typing = t instanceof HTMLElement && t.matches(OWN_ARROWS);
    if (e.code === backKey()) {
      // Backspace in a text field takes a letter back, not the panel
      if (typing && e.code === 'Backspace') return false;
      if (!e.repeat) this.room.back();
      return true;
    }
    if (typing) return false;
    if (GO.has(e.code)) {
      if (keyboardFocused(t) && root.contains(t)) return e.repeat;
      const main = MAIN.map((s) => root.querySelector<HTMLElement>(s)).find((b) => b && !b.closest(UNSETTLED));
      if (!e.repeat) main?.click();
      return true;
    }
    const step = e.code === 'ArrowRight' ? 1 : e.code === 'ArrowLeft' ? -1 : 0;
    if (!step) return false;
    const tabs = [...root.querySelectorAll<HTMLElement>('.m-tabs .tab')];
    if (!tabs.length) this.room.turn(step);
    else tabs[tabs.findIndex((b) => b.classList.contains('on')) + step]?.click();
    return true;
  }

  private ring(root: HTMLElement, back: boolean): boolean {
    const stops = [...root.querySelectorAll<HTMLElement>(TABBABLE)].filter(
      (b) =>
        b.tabIndex >= 0 && !(b as HTMLButtonElement).disabled && b.getClientRects().length > 0 &&
        !b.closest(`.hidden, [aria-hidden="true"], [inert], ${UNSETTLED}`),
    );
    stops[ringStep(stops.length, stops.indexOf(document.activeElement as HTMLElement), back)]?.focus();
    return true;
  }
}
