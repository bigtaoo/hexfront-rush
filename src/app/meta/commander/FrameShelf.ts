// The avatar frames the player has and can have: which one is worn, and where each comes from. One that
// arrives is put on by the wallet's rule (core/frames.ts wornAfter); here the player picks.

import { FRAME, isTierFrame } from '../core/frames';
import type { MetaHub } from '../core/metaHub';

/** Where a frame comes from: everybody's, an arena tier, the first purchase, the supreme pass, the
 *  commander's road. */
export type FrameFrom = 'plain' | 'arena' | 'first' | 'pass' | 'road';

export interface FramePlace {
  frame: number;
  from: FrameFrom;
  owned: boolean;
}

/** In the order they stand in: the plain one, the tiers, the road's, those that are paid for. */
const ORDER = [0, FRAME.silver, FRAME.gold, FRAME.platinum, FRAME.diamond, FRAME.king, FRAME.commander, FRAME.first, FRAME.pass];

export class FrameShelf {
  constructor(private readonly hub: MetaHub) {}

  /** Every frame the player has or could get here: one that is only for money is left out where
   *  nothing is sold, unless it is theirs already. */
  places(): FramePlace[] {
    return ORDER.map((frame) => ({ frame, from: this.from(frame), owned: this.owns(frame) })).filter((p) => p.owned || this.toBeHad(p.from));
  }

  /** The frame worn; 0: the plain one. */
  get worn(): number {
    const { frame } = this.hub.save.meta;
    return this.owns(frame) ? frame : 0;
  }

  /** Puts `frame` on; false for one not owned, or worn already. */
  wear(frame: number): boolean {
    const { hub } = this, { meta } = hub.save;
    if (!hub.gate.open('commander') || !this.owns(frame) || meta.frame === frame) return false;
    meta.frame = frame;
    hub.persist();
    hub.track('frame_worn', { frame });
    hub.bus.emit('frameWorn', { frame });
    return true;
  }

  private owns(frame: number): boolean {
    return frame === 0 || this.hub.save.meta.frames.includes(frame);
  }

  private from(frame: number): FrameFrom {
    if (!frame) return 'plain';
    if (isTierFrame(frame)) return 'arena';
    return frame === FRAME.first ? 'first' : frame === FRAME.pass ? 'pass' : 'road';
  }

  private toBeHad(from: FrameFrom): boolean {
    const { gate, till } = this.hub;
    if (from === 'arena') return gate.built('arena');
    if (from === 'first') return till.open;
    return from !== 'pass' || (till.open && gate.built('pass'));
  }
}
