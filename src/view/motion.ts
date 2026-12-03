// Reduced motion: on when the OS asks for it (prefers-reduced-motion) or the player turned it on in
// Settings. Read on each call so either change applies at once. With it on, screen shake, pops and
// slides are dropped or cut short; fades and colour changes stay, since they carry the meaning.

let mq: MediaQueryList | null = null;
let pref = false;

/** The player's own setting (Settings → reduce motion), saved by the app and pushed in here. */
export function setMotionPref(on: boolean): void {
  pref = on;
  if (typeof document !== 'undefined') document.documentElement.classList.toggle('calm', reduceMotion());
}

export function reduceMotion(): boolean {
  if (pref) return true;
  if (typeof matchMedia !== 'function') return false;
  mq ??= matchMedia('(prefers-reduced-motion: reduce)');
  return mq.matches;
}
