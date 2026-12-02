import { describe, expect, it } from 'vitest';
import { Rectangle, Sprite, Texture } from 'pixi.js';
import { patchSpriteDestroy } from './spriteDestroy';

const lateFrame = () =>
  new Texture({ source: Texture.EMPTY.source, frame: new Rectangle(0, 0, 1, 1), orig: new Rectangle(0, 0, 4, 4), dynamic: true });

describe('patchSpriteDestroy', () => {
  it('lets go of a destroyed sprite on a dynamic texture (a late atlas frame, a glyph)', () => {
    patchSpriteDestroy();
    const t = lateFrame();
    const sprites = Array.from({ length: 5 }, () => new Sprite(t));
    expect(t.listenerCount('update')).toBe(5);
    for (const s of sprites) s.destroy();
    expect(t.listenerCount('update')).toBe(0);
  });

  it('keeps a live sprite following its texture, and still destroys the texture when asked', () => {
    patchSpriteDestroy();
    patchSpriteDestroy();
    const t = lateFrame();
    const kept = new Sprite(t);
    new Sprite(t).destroy();
    expect(t.listenerCount('update')).toBe(1);
    expect(kept.texture).toBe(t);
    const own = lateFrame();
    new Sprite(own).destroy({ texture: true });
    expect(own.destroyed).toBe(true);
  });
});
