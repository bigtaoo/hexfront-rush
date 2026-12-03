import { afterEach, describe, expect, it } from 'vitest';
import { POP_S } from './hudFx';
import { motion } from './motion';
import { Pop } from './pop';

describe('Pop: a badge grows when its count rises and dips when it falls', () => {
  afterEach(() => motion.setPref(false));

  it('the first value it sees sets nothing off', () => {
    const p = new Pop();
    p.see(5, 0.2, -0.1);
    expect(p.tick(0.05)).toBe(1);
  });

  it('a rise grows it, a fall dips it, and either is over after POP_S', () => {
    const up = new Pop();
    up.see(5, 0.2, -0.1);
    up.see(6, 0.2, -0.1);
    expect(up.tick(POP_S / 3)).toBeGreaterThan(1);
    expect(up.tick(POP_S)).toBe(1);

    const down = new Pop();
    down.see(5, 0.2, -0.1);
    down.see(4, 0.2, -0.1);
    expect(down.tick(POP_S / 3)).toBeLessThan(1);
  });

  it('the same value again sets nothing off, and a paused frame (dt 0) holds it', () => {
    const p = new Pop();
    p.see(5, 0.2, -0.1);
    p.see(6, 0.2, -0.1);
    const s = p.tick(POP_S / 4);
    p.see(6, 0.2, -0.1);
    expect(p.tick(0)).toBe(s);
  });

  it('holds still with reduced motion on', () => {
    motion.setPref(true);
    const p = new Pop();
    p.see(5, 0.2, -0.1);
    p.see(9, 0.2, -0.1);
    expect(p.tick(POP_S / 3)).toBe(1);
  });
});
