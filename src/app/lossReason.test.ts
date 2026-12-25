// lossReason.ts: the one gap that cost the match, read from the match's own numbers, and the
// general tip kept where no gap stands out.

import { describe, expect, it } from 'vitest';
import { lossReason } from './lossReason';
import type { SideStats } from './matchStats';
import en from '../shared/lang/en';

const side = (s: Partial<SideStats> = {}): SideStats => ({ mines: 3, barracks: 3, minesAtStart: 0, barracksAtStart: 0, events: 2, peak: 10, big: 0, ...s });

describe('the reason a match was lost', () => {
  it('names the gap that cost the most', () => {
    // two mines down (4) beats three barracks down (3)
    expect(lossReason(side({ mines: 1, barracks: 1 }), side({ mines: 3, barracks: 4 }))?.key).toBe('lr_mines');
    // one epic barracks (3) beats one mine (2)
    expect(lossReason(side({ mines: 2 }), side({ mines: 3, big: 1 }))?.key).toBe('lr_big');
    // but five barracks down (5) beats one epic (3)
    expect(lossReason(side({ barracks: 1 }), side({ barracks: 6, big: 1 }))?.key).toBe('lr_barracks');
  });

  it('gives the numbers as the line shows them: yours, the rival’s and the gap', () => {
    expect(lossReason(side({ mines: 1 }), side({ mines: 4 }))).toEqual({ key: 'lr_mines', vars: { y: 1, r: 4, d: 3 } });
    expect(lossReason(side({ big: 0 }), side({ big: 2 }))).toEqual({ key: 'lr_big', vars: { y: 0, r: 2, d: 2 } });
  });

  it('breaks a tie toward the rarer barracks, then mines', () => {
    // epic gap 1 (3) against barracks gap 3 (3): the epic one
    expect(lossReason(side({ barracks: 1 }), side({ barracks: 4, big: 1 }))?.key).toBe('lr_big');
    // mines gap 1 (2) against map events gap 2 (2): the mines
    expect(lossReason(side({ mines: 2, events: 0 }), side({ events: 2 }))?.key).toBe('lr_mines');
  });

  it('ignores gaps too small to be anything but noise', () => {
    // one barracks, one chest
    expect(lossReason(side({ barracks: 2, events: 1 }), side())).toBeNull();
    // the rival behind everywhere: no reason, the general tip stays
    expect(lossReason(side({ mines: 5, big: 1 }), side())).toBeNull();
    expect(lossReason(side(), side())).toBeNull();
  });

  it('names the army only when nothing upstream explains it, and only a much bigger one', () => {
    expect(lossReason(side({ peak: 8 }), side({ peak: 20 }))).toEqual({ key: 'lr_army', vars: { y: 8, r: 20, d: 12 } });
    // a mine gap explains the army
    expect(lossReason(side({ mines: 2, peak: 8 }), side({ peak: 20 }))?.key).toBe('lr_mines');
    // six more but not half again as many: not the reason
    expect(lossReason(side({ peak: 14 }), side({ peak: 20 }))).toBeNull();
    // half again as many but only five more: not the reason
    expect(lossReason(side({ peak: 4 }), side({ peak: 9 }))).toBeNull();
  });

  it("leaves a stage's free mines and barracks out of the gap, but shows the standing counts", () => {
    // the rival's one extra mine was the stage's gift: no reason
    expect(lossReason(side({ mines: 2 }), side({ mines: 3, minesAtStart: 1 }))).toBeNull();
    // two more built on top of it: named, with the numbers the table shows
    expect(lossReason(side({ mines: 2 }), side({ mines: 5, minesAtStart: 1 }))).toEqual({ key: 'lr_mines', vars: { y: 2, r: 5, d: 3 } });
    // the rival's free barracks does not count toward a barracks gap
    expect(lossReason(side({ barracks: 2 }), side({ barracks: 4, barracksAtStart: 1 }))).toBeNull();
    expect(lossReason(side({ barracks: 2 }), side({ barracks: 5, barracksAtStart: 1 }))?.key).toBe('lr_barracks');
  });

  it('only names lines every language has, never the tower', () => {
    const keys = ['lr_big', 'lr_mines', 'lr_barracks', 'lr_events', 'lr_army'] as const;
    for (const k of keys) {
      expect(en[k]).toBeTruthy();
      expect(en[k].toLowerCase()).not.toContain('tower');
    }
  });
});
