// When the board behind the home may stop being drawn, by a clock the test holds.

import { describe, expect, it } from 'vitest';
import { SETTLE_MS, StillBoard } from './StillBoard';

function rig() {
  const r = { at: 0, view: 'a', board: null as unknown as StillBoard };
  r.board = new StillBoard(() => r.view, () => r.at);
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
      r.view = `frame ${i}`;
      expect(r.board.settled).toBe(false);
    }
    r.at += SETTLE_MS + 1;
    expect(r.board.settled).toBe(true);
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
