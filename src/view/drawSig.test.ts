import { describe, expect, it } from 'vitest';
import { DrawSig } from './drawSig';

describe('DrawSig: a live Graphics is redrawn only when what it is drawn from changes', () => {
  it('the first reading counts as changed, the same one again does not', () => {
    const s = new DrawSig();
    expect(s.start().add(1).add(2.5).add(true).changed()).toBe(true);
    expect(s.start().add(1).add(2.5).add(true).changed()).toBe(false);
  });

  it('any number differing, or a reading of another length, is a change', () => {
    const s = new DrawSig();
    s.start().add(1).add(2).changed();
    expect(s.start().add(1).add(3).changed()).toBe(true);
    expect(s.start().add(1).add(3).changed()).toBe(false);
    expect(s.start().add(1).changed()).toBe(true);
    expect(s.start().add(1).changed()).toBe(false);
    expect(s.start().add(1).add(3).changed()).toBe(true);
  });

  it('NaN and infinities read the same as themselves', () => {
    const s = new DrawSig();
    s.start().add(NaN).add(-Infinity).changed();
    expect(s.start().add(NaN).add(-Infinity).changed()).toBe(false);
  });

  it('reset makes the next reading a change', () => {
    const s = new DrawSig();
    s.start().add(4).changed();
    s.reset();
    expect(s.start().add(4).changed()).toBe(true);
  });
});
