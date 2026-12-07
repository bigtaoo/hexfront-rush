// NumPool and Num.destroy (D191): damage numbers are used again, and a number destroyed takes its
// glyph sprites with it but never the shared glyph textures.

import { describe, expect, it } from 'vitest';
import { Container, Sprite, Texture } from 'pixi.js';
import { Num } from './digits';
import { NumPool } from './numPool';

describe('number pool', () => {
  it('hands out a number given back instead of making a new one', () => {
    const parent = new Container();
    const pool = new NumPool(parent);
    const a = pool.take();
    expect(a.parent).toBe(parent);
    pool.give(a);
    expect(a.visible).toBe(false);
    expect(pool.spare).toBe(1);
    const b = pool.take();
    expect(b).toBe(a);
    expect(b.visible).toBe(true);
    expect(parent.children.length).toBe(1);
    expect(pool.spare).toBe(0);
  });

  it('destroys what comes back past the cap, glyphs and all', () => {
    const parent = new Container();
    const pool = new NumPool(parent, 2);
    const ns = [pool.take(), pool.take(), pool.take()];
    const glyph = new Sprite(Texture.WHITE);
    ns[2]!.addChild(glyph);
    for (const n of ns) pool.give(n);
    expect(pool.spare).toBe(2);
    expect(ns[2]!.destroyed).toBe(true);
    expect(glyph.destroyed).toBe(true);
    expect(parent.children.length).toBe(2);
  });
});

describe('Num.destroy', () => {
  it('takes its glyphs with it and leaves the shared texture, whatever it is asked', () => {
    const tex = new Texture({ source: Texture.WHITE.source });
    for (const opt of [undefined, true, { children: false, texture: true }] as const) {
      const n = new Num();
      const g = n.addChild(new Sprite(tex));
      n.destroy(opt);
      expect(g.destroyed).toBe(true);
      expect(tex.destroyed).toBe(false);
    }
  });
});
