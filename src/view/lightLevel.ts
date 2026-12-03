// Whether the light layers (light.ts) are drawn. The battery saver (quality.ts LEVELS 'saver',
// picked or stepped down to) goes without both of them: each is a multiply pass over the whole
// board or the whole screen, the two biggest fills of a frame after the ground itself, for a shading
// most players never see is there. One shared instance (lightLevel): qualityRuntime.ts sets it each
// frame, and every LightLayer registers with it when it is made.

/** What the level turns on and off: a LightLayer. */
interface Lit {
  setLit(on: boolean): void;
}

export class LightLevel {
  private readonly layers = new Set<Lit>();
  private lit = true;

  /** The quality level's name: the layers are drawn above 'saver'. */
  set(name: string): void {
    const on = name !== 'saver';
    if (on === this.lit) return;
    this.lit = on;
    for (const l of this.layers) l.setLit(on);
  }

  /** A layer to turn on and off with the level; it is set to the level as it stands. */
  add(layer: Lit): void {
    this.layers.add(layer);
    layer.setLit(this.lit);
  }
}

/** The one the game's light layers follow. */
export const lightLevel = new LightLevel();
