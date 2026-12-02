import { describe, expect, it } from 'vitest';
import { Num, digitsReady } from './digits';

describe('picture numbers before the glyph sheet is in', () => {
  it('are laid out at their glyphs\' real sizes, so they need no second layout when it arrives', () => {
    expect(digitsReady()).toBe(false);
    const one = new Num('8', { h: 20, screen: 1 });
    const three = new Num('888', { h: 20, screen: 1 });
    // a stand-in of 1x1 would make every number a sliver
    expect(one.numW).toBeGreaterThan(8);
    expect(three.numW).toBeGreaterThan(one.numW * 2);
    for (const g of three.children) expect((g as unknown as { texture: { width: number; dynamic: boolean } }).texture.dynamic).toBe(true);
  });
});
