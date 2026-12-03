// How much the particle layer (fx.ts) may carry at the current quality level, set through
// qualityRuntime.ts. One shared instance: the level is the page's, every layer and view reads it.

interface Budget {
  cap: number;
  mul: number;
  ambient: number;
  minor: number;
  shake: number;
}

/** How much the layer may carry, by quality level (quality.ts LEVELS names). The cap counts live
 *  particles; `mul` scales every emit's count; `ambient` scales how often the decorations breathe
 *  (0: never -- the battery saver keeps only what tells the player something happened). `minor` is
 *  where the fight's effects (fxPresets MINOR) stop: a hit happens thousands of times a match, and
 *  the rest of the cap is kept for what happens a few times a minute (D138). `shake` scales the
 *  screen shake (shake.ts): halved below high, where a phone is already working hard to draw. */
const LEVEL: Record<string, Budget> = {
  high: { cap: 450, mul: 1, ambient: 1, minor: 280, shake: 1 },
  low: { cap: 220, mul: 0.6, ambient: 0.5, minor: 120, shake: 0.5 },
  saver: { cap: 90, mul: 0.35, ambient: 0, minor: 40, shake: 0.5 },
};

export class FxLevel {
  private cur: Budget = LEVEL.high!;

  /** Sets the level by its quality.ts name (an unknown name is high). */
  set(name: string): void {
    this.cur = LEVEL[name] ?? LEVEL.high!;
  }

  /** The most live particles. */
  get cap(): number {
    return this.cur.cap;
  }
  /** Where the fight's effects (fxPresets MINOR) stop. */
  get minor(): number {
    return this.cur.minor;
  }
  /** Every emit's count multiplier. */
  get mul(): number {
    return this.cur.mul;
  }
  /** How often the decorations breathe (0: never). */
  get ambient(): number {
    return this.cur.ambient;
  }
  /** The screen shake's share. */
  get shake(): number {
    return this.cur.shake;
  }
}

/** The page's one effects budget. */
export const fxLevel = new FxLevel();
