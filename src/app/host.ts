// Which page the game runs on, for the few things Playgama's rules decide differently from the
// plain web build (game requirements, wiki.playgama.com/playgama/game-requirements):
//   - 3.2.1: nothing but the Bridge's storage is written, so no IndexedDB recordings
//     (replayBar.ts) and no sessionStorage restart mark (faultGuard.ts);
//   - 1.5.2: Esc belongs to the browser (it leaves full screen), so no key binds it (controls.ts,
//     panelKeys.ts);
//   - 1.4.7 / 1.5.4: the hints name the controls the device has (touch or keys and mouse), and the
//     scheme follows the Bridge's `device.type`, not the screen's width.
// Told by the build, not the Bridge's platform id: the Playgama build's index.html carries the SDK
// <script> (vite.playgama.config.js) and the SDK defines `bridge`; the QA tool and the local mock
// count as Playgama here, since moderation plays the game in the QA tool.

interface HostGlobal {
  bridge?: { device?: { type?: unknown } };
  document?: Pick<Document, 'querySelector'>;
  matchMedia?: (q: string) => { matches: boolean };
}

const SDK_SCRIPT = 'script[src*="bridge.playgama.com"]';

/** True on the Playgama build (the QA tool and the local Playgama page included). */
export function playgamaBuild(g: HostGlobal = globalThis as HostGlobal): boolean {
  if (g.bridge && typeof g.bridge === 'object') return true;
  try {
    return !!g.document?.querySelector(SDK_SCRIPT);
  } catch {
    return false;
  }
}

/** The device is driven by touch: the Bridge's device.type where it says one (mobile or tablet
 *  touch, desktop or tv keys and mouse), else a primary pointer that is coarse and cannot hover. */
export function touchDevice(g: HostGlobal = globalThis as HostGlobal): boolean {
  let type: unknown;
  try {
    type = g.bridge?.device?.type;
  } catch {
    type = undefined;
  }
  if (type === 'mobile' || type === 'tablet') return true;
  if (type === 'desktop' || type === 'tv') return false;
  try {
    return !!g.matchMedia?.('(hover: none) and (pointer: coarse)').matches;
  } catch {
    return false;
  }
}

/** The how-to line on looking around: keys and the wheel on a desktop, the fingers on a touch device. */
export function lookHowKey(touch: boolean): 'how3' | 'how3Touch' {
  return touch ? 'how3Touch' : 'how3';
}

/** Points the how-to's looking-around line at the device's wording (applyTexts fills it in). */
export function markHowto(touch: boolean, doc: Pick<Document, 'querySelector'> = document): void {
  doc.querySelector('[data-t="how3"], [data-t="how3Touch"]')?.setAttribute('data-t', lookHowKey(touch));
}
