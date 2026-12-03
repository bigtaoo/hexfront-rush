import { afterEach, describe, expect, it } from 'vitest';
import { fxAmbient, fxMul, fxShake, setFxLevel } from './fx';
import { fxLevel } from './fxLevel';

// The effects budget by quality level (fxLevel.ts), and fx.ts's readers of it.

afterEach(() => setFxLevel('high'));

describe('fx level', () => {
  it('starts at high and steps down with the quality level', () => {
    expect([fxLevel.mul, fxLevel.ambient, fxLevel.shake]).toEqual([1, 1, 1]);
    setFxLevel('low');
    expect(fxLevel.cap).toBeLessThan(450);
    expect([fxMul(), fxAmbient(), fxShake()]).toEqual([0.6, 0.5, 0.5]);
    setFxLevel('saver');
    expect(fxAmbient()).toBe(0); // the battery saver keeps nothing that only decorates
    expect(fxLevel.minor).toBeLessThan(fxLevel.cap);
  });

  it('reads an unknown level as high', () => {
    setFxLevel('saver');
    fxLevel.set('ultra');
    expect([fxLevel.cap, fxLevel.mul, fxLevel.minor]).toEqual([450, 1, 280]);
  });
});
