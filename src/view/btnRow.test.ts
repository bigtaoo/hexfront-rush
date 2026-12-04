import { afterEach, describe, expect, it } from 'vitest';
import { BOTTOM_BTNS_RISE, BOTTOM_BTNS_W, BtnRow } from './btnRow';

// The round buttons are DOM (index.html); the test has no page, so it stands one in: a
// getElementById that hands back boxes by id.
type Box = { left: number; top: number; width: number; height: number };
const G = globalThis as unknown as Record<string, unknown>;
const real = G['document'];
function page(boxes: Record<string, Box | null>): void {
  G['document'] = {
    getElementById: (id: string) => {
      const b = boxes[id];
      if (b === undefined) return null;
      const r = b ?? { left: 0, top: 0, width: 0, height: 0 };
      return { getBoundingClientRect: () => ({ ...r, right: r.left + r.width, bottom: r.top + r.height }) };
    },
  };
}
/** A button 50 px across, `right` px in from the right of a 360 x 640 screen, 12 px off the bottom. */
const btn = (right: number): Box => ({ left: 360 - right - 50, top: 640 - 12 - 50, width: 50, height: 50 });

describe('BtnRow: how far in the bottom bar the round buttons reach', () => {
  afterEach(() => {
    G['document'] = real;
  });

  it('falls back to the match layout where there is no page to measure', () => {
    G['document'] = undefined;
    expect(new BtnRow().reserve(0, 360, 640)).toBe(BOTTOM_BTNS_W);
  });

  it('reaches to the leftmost button showing: mute and pause in a match, the speed button too in a replay', () => {
    page({ muteBtn: btn(10), pauseBtn: btn(68), leaveBtn: null, speedBtn: null });
    expect(new BtnRow().reserve(0, 360, 640)).toBe(118);
    page({ muteBtn: btn(10), pauseBtn: null, leaveBtn: btn(68), speedBtn: btn(126) });
    expect(new BtnRow().reserve(0, 360, 640)).toBe(176);
  });

  it('counts a notched phone\'s inset, and nothing that is not in the bottom bar', () => {
    // safe-area-inset-right 30 px: the whole row 30 px further in
    page({ muteBtn: btn(40), pauseBtn: btn(98) });
    expect(new BtnRow().reserve(0, 360, 640)).toBe(148);
    // the lobby's sound buttons sit at the top; no button at all leaves the bar free
    page({ muteBtn: { left: 10, top: 10, width: 50, height: 50 } });
    expect(new BtnRow().reserve(0, 360, 640)).toBe(0);
  });

  it('measures a few times a second, and at once when the screen changes width', () => {
    page({ muteBtn: btn(10), pauseBtn: btn(68) });
    const row = new BtnRow();
    expect(row.reserve(1 / 60, 360, 640)).toBe(118);
    page({ muteBtn: btn(10), pauseBtn: btn(68), speedBtn: btn(126) });
    expect(row.reserve(1 / 60, 360, 640)).toBe(118);
    expect(row.reserve(0.3, 360, 640)).toBe(176);
    page({ muteBtn: btn(10) });
    expect(row.reserve(0, 361, 640)).toBe(61);
  });

  it('says how high the buttons reach, so the status line can stand clear of them', () => {
    G['document'] = undefined;
    const row = new BtnRow();
    row.reserve(0, 568, 320);
    expect(row.top).toBe(320 - BOTTOM_BTNS_RISE);
    // a taller button (the replay's speed button lifted 4 px) sets the top; none leaves it open
    page({ muteBtn: btn(10), pauseBtn: btn(68), speedBtn: { ...btn(126), top: btn(126).top - 4 } });
    const r2 = new BtnRow();
    r2.reserve(0, 360, 640);
    expect(r2.top).toBe(640 - 62 - 4);
    page({});
    r2.reserve(0, 361, 640);
    expect(r2.top).toBe(Infinity);
  });

  it("measures from the canvas's corner, not the page's", () => {
    // the canvas 40 px down and 20 px in (a scrolled page, a frame round it): the buttons' page
    // boxes are that much further down and in, and the row is where it is on the canvas
    const at = (b: Box): Box => ({ ...b, left: b.left + 20, top: b.top + 40 });
    page({ game: { left: 20, top: 40, width: 360, height: 640 }, muteBtn: at(btn(10)), pauseBtn: at(btn(68)) });
    const row = new BtnRow();
    expect(row.reserve(0, 360, 640)).toBe(118);
    expect(row.top).toBe(640 - BOTTOM_BTNS_RISE);
  });
});
