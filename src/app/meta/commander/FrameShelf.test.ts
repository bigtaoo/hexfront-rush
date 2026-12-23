import { describe, expect, it } from 'vitest';
import { metaRig, type RigOptions } from '../../../test/metaRig';
import { freshSave } from '../../save';
import { FRAME, wornAfter } from '../core/frames';

const rig = (o: RigOptions = {}) => {
  const save = freshSave();
  save.tutorialDone = save.meta.welcomed = true;
  const r = metaRig({ save, ...o });
  return Object.assign(r, { shelf: r.hub.registry.get('commander').frames });
};

describe('a frame that arrives', () => {
  it('is worn when it is the first, a higher tier\'s, or the supreme pass\'s', () => {
    expect(wornAfter(0, FRAME.first)).toBe(FRAME.first);
    expect(wornAfter(FRAME.silver, FRAME.gold)).toBe(FRAME.gold);
    expect(wornAfter(FRAME.king, FRAME.pass)).toBe(FRAME.pass);
  });

  it('and leaves what the player wears alone otherwise', () => {
    expect(wornAfter(FRAME.gold, FRAME.silver)).toBe(FRAME.gold);
    expect(wornAfter(FRAME.king, FRAME.first)).toBe(FRAME.king);
    expect(wornAfter(FRAME.pass, FRAME.king)).toBe(FRAME.pass);
    expect(wornAfter(FRAME.silver, FRAME.commander)).toBe(FRAME.silver);
  });

  it('the wallet does it, in the same write', () => {
    const r = rig(), was = r.writes;
    r.hub.wallet.grant([1, 2, 6].map((id) => ({ k: 'frame' as const, id, n: 1 })), 't');
    expect([r.save.meta.frame, r.save.meta.frames, r.writes - was]).toEqual([2, [1, 2, 6], 1]);
  });
});

describe('the shelf', () => {
  it('puts on what the player has, the plain one too, once and in one write', () => {
    const r = rig(), said = r.hear('frameWorn');
    r.save.meta.frames = [FRAME.silver];
    const was = r.writes;
    expect(r.shelf.wear(FRAME.gold)).toBe(false);
    expect(r.shelf.wear(FRAME.silver)).toBe(true);
    expect(r.shelf.wear(FRAME.silver)).toBe(false);
    expect(r.shelf.wear(0)).toBe(true);
    expect([said, r.writes - was, r.shelf.worn]).toEqual([[{ frame: 1 }, { frame: 0 }], 2, 0]);
  });

  it('leaves out what only money buys where nothing is sold, unless it is the player\'s', () => {
    const r = rig(), has = (id: number): boolean => r.shelf.places().some((p) => p.frame === id);
    expect(r.hub.till.open).toBe(false);
    expect([has(FRAME.first), has(FRAME.pass), has(FRAME.commander), has(FRAME.king)]).toEqual([false, false, true, true]);
    r.save.meta.frames = [FRAME.pass];
    expect([has(FRAME.first), has(FRAME.pass)]).toEqual([false, true]);
  });
});
