// Whether the GPU is through with a texture sent up (gpuSettle.ts, D345).

import { describe, expect, it } from 'vitest';
import type { Renderer, TextureSource } from 'pixi.js';
import { GpuSettle } from './gpuSettle';

const TIMEOUT = 0x911b;
const SIGNALED = 0x911a;
const FAILED = 0x911d;

/** A WebGL 2 context's fences: `answers` are clientWaitSync's, one a call (the last one repeats). */
const fakeGl = (answers: number[]) => {
  const gl = {
    SYNC_GPU_COMMANDS_COMPLETE: 0x9117,
    TIMEOUT_EXPIRED: TIMEOUT,
    fences: 0,
    deleted: 0,
    flushed: 0,
    asked: 0,
    fenceSync: () => ({ n: ++gl.fences }),
    flush: () => void gl.flushed++,
    deleteSync: () => void gl.deleted++,
    clientWaitSync: () => answers[Math.min(gl.asked++, answers.length - 1)]!,
  };
  return gl;
};
const fakeRenderer = (gl: unknown, drawn: unknown[] = []): Renderer => ({ gl, render: (o: unknown) => void drawn.push(o) }) as unknown as Renderer;
const source = (): TextureSource => ({ on: () => {}, off: () => {}, pixelWidth: 4, pixelHeight: 4, width: 4, height: 4, resolution: 1, destroyed: false }) as unknown as TextureSource;

describe('GpuSettle', () => {
  it('draws once from the texture, leaves a fence and is done when the GPU has passed it', () => {
    const gl = fakeGl([TIMEOUT, TIMEOUT, SIGNALED]);
    const drawn: unknown[] = [];
    const s = new GpuSettle(fakeRenderer(gl, drawn));
    s.begin(source());
    expect(drawn.length).toBe(1);
    expect([gl.fences, gl.flushed]).toEqual([1, 1]);
    expect(s.done()).toBe(false);
    expect(s.done()).toBe(false);
    expect(s.done()).toBe(true);
    expect(gl.deleted).toBe(1);
    // nothing more is asked of a fence that is gone
    expect(s.done()).toBe(true);
    expect(gl.asked).toBe(3);
  });

  it('a lost context ends the wait', () => {
    const gl = fakeGl([FAILED]);
    const s = new GpuSettle(fakeRenderer(gl));
    s.begin(source());
    expect(s.done()).toBe(true);
  });

  it('gives up on a GPU that never answers', () => {
    const gl = fakeGl([TIMEOUT]);
    const s = new GpuSettle(fakeRenderer(gl));
    s.begin(source());
    let n = 0;
    while (!s.done()) n++;
    expect(n).toBe(599);
    expect(gl.deleted).toBe(1);
  });

  it('without fences (WebGL 1) counts two frames', () => {
    const s = new GpuSettle(fakeRenderer({}));
    s.begin(source());
    expect(s.done()).toBe(false);
    expect(s.done()).toBe(true);
  });

  it('is done before anything went up', () => {
    expect(new GpuSettle(fakeRenderer(fakeGl([TIMEOUT]))).done()).toBe(true);
  });
});
