// The lobby's parts handed to the backdrop camera (ui-fix B): what is on screen, with air round it.

import { describe, expect, it } from 'vitest';
import { avoidRects } from './menuBoard';

describe('the lobby parts the backdrop keeps the castles clear of', () => {
  it('drops a hidden part and pads the rest', () => {
    const got = avoidRects([
      { x: 100, y: 200, w: 300, h: 80 },
      { x: 0, y: 0, w: 0, h: 0 }, // display: none measures nothing
      { x: 50, y: 50, w: 40, h: 0 },
    ]);
    expect(got).toEqual([{ x: 92, y: 192, w: 316, h: 96 }]);
    expect(avoidRects([{ x: 10, y: 10, w: 10, h: 10 }], 0)).toEqual([{ x: 10, y: 10, w: 10, h: 10 }]);
  });
});
