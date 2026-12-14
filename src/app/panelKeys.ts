// The keyboard on the HTML panels. Esc goes back (Backspace on Playgama, whose rule 1.5.2 leaves Esc
// to the browser for leaving full screen: host.ts), Enter / Space take the panel's main button (on
// the campaign map the newest open stage), and ← / → turn the campaign's chapters and the
// leaderboard's tabs. A key clicks the button, so it does exactly what a tap does. When a panel
// opens after a key, focus lands on its main button so Tab goes on from there; after a tap nothing
// keeps focus (no stale ring, no stray Enter).

import type { Panel } from './dom';
import { playgamaBuild } from './host';

type Keys = { back?: readonly string[]; go?: readonly string[]; prev?: string; next?: string };

/** Button ids per panel; the first usable one (shown, enabled) of a list wins. */
export const PANEL_KEYS: Readonly<Record<Panel, Keys>> = {
  menu: { go: ['playBtn'] },
  howto: { back: ['howtoOk'], go: ['howtoOk'] },
  campaign: { back: ['campBack'], go: ['stageLast'], prev: 'chPrev', next: 'chNext' },
  board: { back: ['boardBack'], prev: 'boardStars', next: 'boardDaily' },
  brief: { back: ['briefBack'], go: ['briefGo'] },
  online: { back: ['onlineBack'] },
  result: { back: ['menuBtn'], go: ['nextBtn', 'againBtn'] },
  pause: { back: ['pResume'], go: ['pResume'] },
  ach: { back: ['achBack'] },
  settings: { back: ['setBack'] },
  codex: { back: ['codexBack'] },
};

const GO = new Set(['Enter', 'NumpadEnter', 'Space']);

/** Whether Esc may be bound: on the web build yes, on Playgama never (rule 1.5.2). */
export function escAllowed(): boolean {
  return !playgamaBuild();
}

/** The key that takes a panel's way back: Esc, or Backspace where Esc is the browser's. */
export function backKey(esc = escAllowed()): 'Escape' | 'Backspace' {
  return esc ? 'Escape' : 'Backspace';
}

/** The button a key presses on this panel, or null when the key means nothing there. */
export function panelButton(panel: Panel | null, code: string, usable: (id: string) => boolean, back: string = backKey()): string | null {
  if (!panel) return null;
  const k = PANEL_KEYS[panel];
  const list =
    code === back ? k.back
    : GO.has(code) ? k.go
    : code === 'ArrowLeft' && k.prev ? [k.prev]
    : code === 'ArrowRight' && k.next ? [k.next]
    : undefined;
  return list?.find(usable) ?? null;
}

/** The button a freshly opened panel focuses after a key: its main one, else its way back. */
export function focusTarget(panel: Panel, usable: (id: string) => boolean): string | null {
  const k = PANEL_KEYS[panel];
  return [...(k.go ?? []), ...(k.back ?? [])].find(usable) ?? null;
}

/** Shown, enabled and settled: a key may press it. Not a button on a panel still coming in (the
 *  results' reveal, result.ts: data-revealing) or already going (dom.ts: .leaving). */
export function usableButton(id: string): boolean {
  const el = document.getElementById(id);
  return !!el && el.offsetParent !== null && !(el as HTMLButtonElement).disabled && !el.closest(UNSETTLED);
}

/** A panel whose buttons look like buttons but take nothing yet, or any longer. */
export const UNSETTLED = '[data-revealing], .leaving';

/** A control the player reached with Tab: Enter / Space press it natively, not the panel's main button. */
export function keyboardFocused(t: EventTarget | null): t is HTMLElement {
  if (!(t instanceof HTMLElement) || t === document.body || t.offsetParent === null) return false;
  try {
    return t.matches(':focus-visible');
  } catch {
    return false;
  }
}

/** Tab on a panel that covers the game (every one but the menu, which sits over its own demo
 *  board and is no dialog: the others are index.html role="dialog" aria-modal="true", the online
 *  lobby among them) goes round that panel's own controls and the corner buttons on the screen,
 *  never out to the board under it or the browser's address bar: a keyboard player who tabbed off
 *  the results' last button landed on nothing they could see. */
const TABBABLE = 'button, input, select, textarea, a[href], [tabindex]';
const CORNERS = ['muteBtn', 'musicBtn', 'pauseBtn', 'leaveBtn', 'speedBtn'];

/** The next stop of `n` in a ring, from `at` (-1: focus is outside the ring) forward or back. */
export function ringStep(n: number, at: number, back: boolean): number {
  if (n <= 0) return -1;
  if (at < 0) return back ? n - 1 : 0;
  return (at + (back ? n - 1 : 1)) % n;
}

/** What Tab may reach on this panel now: shown, enabled, settled (not on the results mid-reveal,
 *  where Enter on a button reached with Tab pressed it before the hold was over), and not taken out
 *  of the order. */
function tabStops(panel: HTMLElement): HTMLElement[] {
  const corners = CORNERS.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => !!el);
  return [...panel.querySelectorAll<HTMLElement>(TABBABLE), ...corners].filter(
    (el) =>
      el.tabIndex >= 0 &&
      !(el as HTMLButtonElement).disabled &&
      el.getClientRects().length > 0 &&
      !el.closest(`.hidden, [aria-hidden="true"], ${UNSETTLED}`),
  );
}

/** Where focus goes as panels change: after a key, on the new panel's main button and kept inside
 *  it (one shared instance, `panelFocus`). */
export class PanelFocus {
  /** The last thing the player did was a key (true) or a tap / click (false). */
  private byKey = false;

  note(key: boolean): void {
    this.byKey = key;
  }

  /** On a panel change: drop the focus left behind, and after a key put it on the new panel's main button. */
  settle(panel: Panel | null): void {
    const a = document.activeElement;
    const host = panel ? document.getElementById(panel) : null;
    if (a instanceof HTMLElement && a !== document.body && !(host && host.contains(a))) a.blur();
    if (!panel || !this.byKey || (host && host.contains(document.activeElement))) return;
    const id = focusTarget(panel, usableButton);
    if (id) document.getElementById(id)?.focus();
  }

  /** Keeps Tab inside the panel up now (boot.ts installs it with dom.ts openPanel). */
  trap(open: () => Panel | null): void {
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab' || e.altKey || e.ctrlKey || e.metaKey) return;
      const id = open();
      const panel = id && id !== 'menu' ? document.getElementById(id) : null;
      if (!panel || panel.getAttribute('aria-modal') !== 'true') return;
      const stops = tabStops(panel);
      const next = stops[ringStep(stops.length, stops.indexOf(document.activeElement as HTMLElement), e.shiftKey)];
      e.preventDefault();
      next?.focus();
    });
  }
}

export const panelFocus = new PanelFocus();
/** The last input was a key (true) or a tap (false): PanelFocus.note. */
export const noteInput = panelFocus.note.bind(panelFocus);
/** PanelFocus.settle. */
export const settleFocus = panelFocus.settle.bind(panelFocus);
