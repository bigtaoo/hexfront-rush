// The late atlas pages sent to the GPU while nothing is being played (gpuWarm.ts, D179, D345).

import { describe, expect, it } from 'vitest';
import type { Renderer, TextureSource } from 'pixi.js';
import { GpuWarm } from './gpuWarm';

const fakeRenderer = (sent: TextureSource[]): Renderer => ({ texture: { initSource: (s: TextureSource) => void sent.push(s) } }) as unknown as Renderer;
const source = (destroyed = false): TextureSource => ({ destroyed }) as TextureSource;

/** The GPU's answer: through with a texture `frames` frames after it went up. */
class FakeSettle {
  private left = 0;
  begun = 0;
  constructor(private readonly frames = 0) {}
  begin(): void {
    this.begun++;
    this.left = this.frames;
  }
  done(): boolean {
    return this.left-- <= 0;
  }
}

describe('GpuWarm', () => {
  it('sends one texture a frame while nothing is played, in the order they came in', () => {
    const sent: TextureSource[] = [];
    const warm = new GpuWarm(fakeRenderer(sent), new FakeSettle());
    const a = source();
    const b = source();
    warm.add(1, a);
    warm.add(2, b);
    expect(warm.pending).toBe(2);
    warm.frame(true);
    expect(sent).toEqual([a]);
    warm.frame(true);
    expect(sent).toEqual([a, b]);
    expect(warm.pending).toBe(0);
    warm.frame(true);
    expect(sent).toEqual([a, b]);
  });

  it('skips a texture destroyed while it waited', () => {
    const sent: TextureSource[] = [];
    const warm = new GpuWarm(fakeRenderer(sent), new FakeSettle());
    warm.add(1, source(true));
    warm.frame(true);
    expect(sent).toEqual([]);
    expect(warm.pending).toBe(0);
  });

  it('sends nothing up during a match, and the page that waited once the match is over', () => {
    const sent: TextureSource[] = [];
    const warm = new GpuWarm(fakeRenderer(sent), new FakeSettle());
    const big = source();
    warm.add(2, big);
    for (let i = 0; i < 10; i++) warm.frame(false, () => [0, 1]);
    expect(sent).toEqual([]);
    expect(warm.ready([2])).toBe(false);
    warm.frame(true);
    expect(sent).toEqual([big]);
  });

  it('sends a page up during a match when a troop drawn from it is on the field', () => {
    const sent: TextureSource[] = [];
    const warm = new GpuWarm(fakeRenderer(sent), new FakeSettle());
    const small = source();
    const big = source();
    warm.add(1, small);
    warm.add(2, big);
    warm.frame(false, () => [0, 2]);
    expect(sent).toEqual([big]);
    expect(warm.pending).toBe(1);
  });

  it('does not send the next before the GPU is through with the one before', () => {
    const sent: TextureSource[] = [];
    const warm = new GpuWarm(fakeRenderer(sent), new FakeSettle(3));
    warm.add(1, source());
    warm.add(2, source());
    warm.frame(true);
    warm.frame(true);
    warm.frame(true);
    expect(sent.length).toBe(1);
    expect(warm.ready([1])).toBe(false);
    warm.frame(true);
    warm.frame(true);
    expect(sent.length).toBe(2);
    expect(warm.ready([1])).toBe(true);
    expect(warm.ready([2])).toBe(false);
  });

  it('settled() sends its pages up during a match and resolves once the GPU is through with them', async () => {
    const sent: TextureSource[] = [];
    const warm = new GpuWarm(fakeRenderer(sent), new FakeSettle(2));
    warm.add(1, source());
    let done = false;
    void warm.settled([0, 1]).then(() => (done = true));
    warm.frame(false);
    expect(sent.length).toBe(1);
    await Promise.resolve();
    expect(done).toBe(false);
    warm.frame(false);
    warm.frame(false);
    await Promise.resolve();
    expect(done).toBe(false);
    warm.frame(false);
    await Promise.resolve();
    expect(done).toBe(true);
  });

  it('while a match waits for its pages no other page goes up, not in the frame the wait ends either', async () => {
    const sent: TextureSource[] = [];
    const warm = new GpuWarm(fakeRenderer(sent), new FakeSettle(1));
    const small = source();
    const big = source();
    warm.add(2, big);
    warm.add(1, small);
    let done = false;
    void warm.settled([1]).then(() => (done = true));
    warm.frame(true);
    expect(sent).toEqual([small]);
    warm.frame(true);
    warm.frame(true);
    await Promise.resolve();
    expect(done).toBe(true);
    expect(sent).toEqual([small]);
    // the match is on: the big troops' page waits for it to end
    warm.frame(false, () => [1]);
    expect(sent).toEqual([small]);
    warm.frame(true);
    expect(sent).toEqual([small, big]);
  });

  it('settled() with frames resolves that many frames later; with nothing to wait for, on the next', async () => {
    const warm = new GpuWarm(fakeRenderer([]), new FakeSettle());
    let a = false;
    let b = false;
    void warm.settled([1]).then(() => (a = true));
    void warm.settled([], 2).then(() => (b = true));
    warm.frame(true);
    await Promise.resolve();
    expect([a, b]).toEqual([true, false]);
    warm.frame(true);
    await Promise.resolve();
    expect(b).toBe(false);
    warm.frame(true);
    await Promise.resolve();
    expect(b).toBe(true);
  });

  it('reports each page with the upload call and the wait for the GPU, and keeps when the last went up', () => {
    const got: number[][] = [];
    const now = { t: 100 };
    const renderer = { texture: { initSource: () => void (now.t += 30) } } as unknown as Renderer;
    const warm = new GpuWarm(renderer, new FakeSettle(1), (page, up, settle) => got.push([page, up, settle]), () => now.t);
    expect(warm.lastAt).toBe(-1);
    warm.add(2, source());
    warm.frame(true);
    expect([warm.lastAt, warm.lastPage]).toEqual([100, 2]);
    now.t = 400;
    warm.frame(true);
    expect(got).toEqual([]);
    now.t = 950;
    warm.frame(true);
    expect(got).toEqual([[2, 30, 850]]);
  });
});
