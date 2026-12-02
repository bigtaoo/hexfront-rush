import { Sprite, type DestroyOptions, type Texture } from 'pixi.js';

// Pixi 8.22's Sprite listens to a `dynamic` texture's 'update' (the texture setter subscribes it)
// but Sprite.destroy never stops listening, so the texture keeps every sprite ever drawn from it,
// and all it held, for good. The atlas's late pages and the number glyphs are dynamic textures for
// the whole session (art.ts, digits.ts: a frame made before its picture is in follows the swap), so
// each unit's body, flash and cast and every damage number stayed behind after its match: ~1 KB a
// sprite, several MB a match. This stops the listening on destroy.

type Patched = { destroy(options?: DestroyOptions): void; _texture: Texture | null; onViewUpdate: () => void };

let patched = false;

/** Makes Sprite.destroy stop listening to its texture. Idempotent; call once at boot. */
export function patchSpriteDestroy(): void {
  if (patched) return;
  patched = true;
  const proto = Sprite.prototype as unknown as Patched;
  const destroy = proto.destroy;
  proto.destroy = function (this: Patched, options?: DestroyOptions) {
    const t = this._texture;
    if (t && !t.destroyed) t.off('update', this.onViewUpdate, this);
    destroy.call(this, options);
  };
}
