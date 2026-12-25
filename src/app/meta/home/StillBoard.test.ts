// When the board behind the home may stop being drawn, by a clock the test holds.

import { describe, expect, it } from 'vitest';
import { SETTLE_MS, StillBoard, type Eye } from './StillBoard';

function rig() {
  const r = { at: 0, canvas: { width: 360, height: 640 }, eye: { cam: { x: 1, y: 2 }, scale: 30 } as Eye, board: null as unknown as StillBoard };
  r.board = new StillBoard(() => r.canvas, () => r.eye, () => r.at);
  r.board.settled; // its first look
  return r;
}

describe('the still board', () => {
  it('is drawn for a moment, then not any more', () => {
    const r = rig();
    expect(r.board.settled).toBe(false);
    r.at = SETTLE_MS;
    expect(r.board.settled).toBe(false);
    r.at = SETTLE_MS + 1;
    expect(r.board.settled).toBe(true);
    r.at = 1e9;
    expect(r.board.settled).toBe(true);
  });

  it('is drawn again after a touch', () => {
    const r = rig();
    r.at = 5000;
    r.board.touch();
    expect(r.board.settled).toBe(false);
    r.at += SETTLE_MS + 1;
    expect(r.board.settled).toBe(true);
  });

  it('is drawn while the camera or the canvas still changes, however slow the machine', () => {
    const r = rig();
    for (let i = 0; i < 10; i++) {
      r.at += SETTLE_MS * 2;
      r.eye = { cam: { x: i, y: 2 }, scale: 30 };
      expect(r.board.settled).toBe(false);
    }
    r.at += SETTLE_MS + 1;
    expect(r.board.settled).toBe(true);
  });

  it('looks at each number of the picture, to a hundredth: a glide that only closes in on its end is over', () => {
    const r = rig(), { eye } = r;
    const see = (what: string, drawn: boolean): void => {
      r.at += SETTLE_MS + 1;
      expect(!r.board.settled, what).toBe(drawn);
      r.at += SETTLE_MS + 1;
      expect(r.board.settled, what).toBe(true);
    };
    see('nothing', false);
    r.canvas.width = 361;
    see('width', true);
    r.canvas.height = 641;
    see('height', true);
    r.eye = { ...eye, cam: { x: 1.02, y: 2 } };
    see('x', true);
    r.eye = { ...eye, cam: { x: 1.021, y: 2 } };
    see('a hair', false);
    r.eye = { ...eye, cam: { x: 1.02, y: 3 } };
    see('y', true);
    r.eye = { ...eye, cam: null };
    see('no camera', true);
    r.eye = { cam: null, scale: 31 };
    see('scale', true);
  });

  it('hears of a context given back, a tab shown again and a window sized anew', () => {
    const r = rig(), canvas = new EventTarget(), page = new EventTarget(), win = new EventTarget();
    r.board.listen(canvas, page, win);
    for (const [on, what] of [[canvas, 'webglcontextrestored'], [page, 'visibilitychange'], [win, 'resize']] as const) {
      r.at += SETTLE_MS + 1;
      expect(r.board.settled, what).toBe(true);
      on.dispatchEvent(new Event(what));
      expect(r.board.settled, what).toBe(false);
    }
  });
});
