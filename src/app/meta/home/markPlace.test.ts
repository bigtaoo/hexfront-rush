// Where a guide's words go, over every place a thing can be on the two smallest screens.

import { describe, expect, it } from 'vitest';
import { EDGE, GAP, markPlace } from './markPlace';

const SCREENS = [[360, 640], [640, 360]] as const;

describe('a guide\'s words beside its thing', () => {
  it('go away from the edge the thing sits on', () => {
    const say = { w: 200, h: 60 };
    expect(markPlace({ x: 80, y: 580, w: 60, h: 60 }, say, 360, 640).side).toBe('above');
    expect(markPlace({ x: 0, y: 150, w: 60, h: 60 }, say, 640, 360).side).toBe('right');
    expect(markPlace({ x: 580, y: 150, w: 60, h: 60 }, say, 640, 360).side).toBe('left');
    expect(markPlace({ x: 150, y: 10, w: 60, h: 40 }, say, 360, 640).side).toBe('below');
  });

  it('are whole on the screen, clear of the thing and with the arrow on them, wherever it is', () => {
    const bad: string[] = [];
    for (const [W, H] of SCREENS) {
      for (const say of [{ w: 120, h: 44 }, { w: 240, h: 84 }]) {
        for (let x = 0; x <= W - 56; x += 19) {
          for (let y = 0; y <= H - 56; y += 19) {
            const p = markPlace({ x, y, w: 56, h: 56 }, say, W, H), flat = p.side === 'above' || p.side === 'below';
            const inside = p.x >= EDGE && p.y >= EDGE && p.x + say.w <= W - EDGE && p.y + say.h <= H - EDGE;
            const clear = p.x + say.w <= x - GAP || p.x >= x + 56 + GAP || p.y + say.h <= y - GAP || p.y >= y + 56 + GAP;
            const tip = p.tip > 0 && p.tip < (flat ? say.w : say.h);
            if (!inside || !clear || !tip) bad.push(`${W}x${H} ${say.w}x${say.h} at ${x},${y}: ${JSON.stringify(p)}`);
          }
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('stand over the main button, not on it, with the arrow still at the thing (D596)', () => {
    const say = { w: 200, h: 60 }, thing = { x: 80, y: 580, w: 60, h: 60 }, main = { x: 60, y: 500, w: 240, h: 64 };
    const near = markPlace(thing, say, 360, 640), p = markPlace(thing, say, 360, 640, [main]);
    expect([p.y + say.h, p.x, p.tip, p.far]).toEqual([main.y - EDGE, near.x, near.tip, near.y - p.y]);
    // out of their way already, or no room above it: as without one
    expect(markPlace(thing, say, 360, 640, [{ ...main, x: 320, w: 40 }])).toEqual(near);
    expect(markPlace(thing, say, 360, 640, [{ ...main, y: 40, h: 520 }])).toEqual(near);
  });

  it('stand over the line above the main button as well, or on it where there is no room (D713)', () => {
    const say = { w: 200, h: 60 }, thing = { x: 80, y: 580, w: 60, h: 60 }, main = { x: 60, y: 500, w: 240, h: 64 };
    const line = { x: 40, y: 450, w: 280, h: 40 }, over = (s: typeof line) => markPlace(thing, say, 360, 640, [s, main]);
    expect(over(line).y + say.h).toBe(line.y - EDGE);
    expect(over({ ...line, y: 60, h: 430 })).toEqual(markPlace(thing, say, 360, 640, [main]));
  });

  it('stay on the screen even where no side has the room', () => {
    const p = markPlace({ x: 20, y: 20, w: 320, h: 600 }, { w: 240, h: 84 }, 360, 640);
    expect(p.x).toBeGreaterThanOrEqual(EDGE);
    expect(p.y).toBeGreaterThanOrEqual(EDGE);
    expect(p.x + 240).toBeLessThanOrEqual(360 - EDGE);
    expect(p.y + 84).toBeLessThanOrEqual(640 - EDGE);
  });
});
