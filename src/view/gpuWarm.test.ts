// The late atlas pages sent to the GPU one a frame (gpuWarm.ts, D179).

import { describe, expect, it } from 'vitest';
import type { Renderer, TextureSource } from 'pixi.js';
import { GpuWarm } from './gpuWarm';

const fakeRenderer = (sent: TextureSource[]): Renderer => ({ texture: { initSource: (s: TextureSource) => void sent.push(s) } }) as unknown as Renderer;
const source = (destroyed = false): TextureSource => ({ destroyed }) as TextureSource;

describe('GpuWarm', () => {
  it('sends one texture a frame, in the order they came in', () => {
    const sent: TextureSource[] = [];
    const warm = new GpuWarm(fakeRenderer(sent));
    const a = source();
    const b = source();
    warm.add(a);
    warm.add(b);
    expect(warm.pending).toBe(2);
    warm.frame();
    expect(sent).toEqual([a]);
    warm.frame();
    expect(sent).toEqual([a, b]);
    expect(warm.pending).toBe(0);
    warm.frame();
    expect(sent).toEqual([a, b]);
  });

  it('skips a texture destroyed while it waited', () => {
    const sent: TextureSource[] = [];
    const warm = new GpuWarm(fakeRenderer(sent));
    warm.add(source(true));
    warm.frame();
    expect(sent).toEqual([]);
    expect(warm.pending).toBe(0);
  });
});
