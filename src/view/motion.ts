// Reduced motion: on when the OS asks for it (prefers-reduced-motion) or the player turned it on in
// Settings. Read on each call so either change applies at once. With it on, screen shake, pops and
// slides are dropped or cut short; fades and colour changes stay, since they carry the meaning.
// One shared instance (`motion`): the setting is the page's, every view reads the same answer.

export class Motion {
  private mq: MediaQueryList | null = null;
  private pref = false;

  /** The player's own setting (Settings → reduce motion), saved by the app and pushed in here. */
  setPref(on: boolean): void {
    this.pref = on;
    if (typeof document !== 'undefined' && document.documentElement) document.documentElement.classList.toggle('calm', this.reduce());
  }

  /** Whether motion is cut back now (the player's setting or the OS's). */
  reduce(): boolean {
    if (this.pref) return true;
    if (typeof matchMedia !== 'function') return false;
    this.mq ??= matchMedia('(prefers-reduced-motion: reduce)');
    return this.mq.matches;
  }
}

/** The page's one reduced-motion setting. */
export const motion = new Motion();
