// Reduced motion: on when the OS asks for it (prefers-reduced-motion) or the player turned it on in
// Settings. Either change applies at once: the setting is pushed in, and the OS's answer is kept by
// the query's change event (reading MediaQueryList.matches evaluates the query again each time, and
// the views ask on every frame -- D198). With it on, screen shake, pops and slides are dropped or
// cut short; fades and colour changes stay, since they carry the meaning.
// One shared instance (`motion`): the setting is the page's, every view reads the same answer.

export class Motion {
  private mq: MediaQueryList | null = null;
  private pref = false;
  /** The OS's answer, kept fresh by the query's change event (null: not asked yet, or a query that
   *  cannot be listened to, which is then read on each call). */
  private os: boolean | null = null;

  /** The player's own setting (Settings → reduce motion), saved by the app and pushed in here. */
  setPref(on: boolean): void {
    this.pref = on;
    if (typeof document !== 'undefined' && document.documentElement) document.documentElement.classList.toggle('calm', this.reduce());
  }

  /** Whether motion is cut back now (the player's setting or the OS's). */
  reduce(): boolean {
    if (this.pref) return true;
    if (this.os !== null) return this.os;
    if (typeof matchMedia !== 'function') return false;
    this.mq ??= matchMedia('(prefers-reduced-motion: reduce)');
    if (typeof this.mq.addEventListener !== 'function') return this.mq.matches;
    this.mq.addEventListener('change', (e) => {
      this.os = e.matches;
    });
    this.os = this.mq.matches;
    return this.os;
  }
}

/** The page's one reduced-motion setting. */
export const motion = new Motion();
