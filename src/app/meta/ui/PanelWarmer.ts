// Fetches the panels' chunks while the player looks at the home (D678), one after another and each only
// when the page has nothing to do, so that a panel opened later is there at once. Not for a player who
// saves data, not without a line, not while the page is hidden; one that fails ends the round, and the
// home's next coming up goes on from it.

import type { PanelPart } from './LazyPanels';

type Line = Navigator & { connection?: { saveData?: boolean } };

/** A busy page is waited for no longer than this (ms). */
const LATEST_MS = 4000;
/** Where the browser cannot say that it is idle (Safari): this long after the last one (ms). */
const PAUSE_MS = 1200;

export class PanelWarmer {
  private at = 0;
  private up = false;
  private busy = false;

  constructor(private readonly parts: readonly PanelPart[], private readonly idle: (go: () => void) => void = PanelWarmer.whenIdle) {}

  /** The home is up. */
  start(): void {
    this.up = true;
    this.next();
  }

  /** It has gone: what is on its way still comes, nothing more is asked for. */
  stop(): void {
    this.up = false;
  }

  private next(): void {
    if (!this.up || this.busy || this.at >= this.parts.length) return;
    this.busy = true;
    this.idle(() => void this.fetch());
  }

  private async fetch(): Promise<void> {
    const go = this.up && this.free;
    const came = go && (await this.parts[this.at]!.warm().then(() => true, () => false));
    this.busy = false;
    if (!came) return;
    this.at++;
    this.next();
  }

  private get free(): boolean {
    const line = navigator as Line;
    return !document.hidden && line.onLine !== false && !line.connection?.saveData;
  }

  private static whenIdle(this: void, go: () => void): void {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(go, { timeout: LATEST_MS });
    else setTimeout(go, PAUSE_MS);
  }
}
