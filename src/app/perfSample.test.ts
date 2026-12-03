import { describe, expect, it } from 'vitest';
import type { TrackData } from '../platform/types';
import { MIN_PARTIAL_MS, PerfSampler, WINDOW_MS } from './perfSample';

function sampler() {
  const out: TrackData[] = [];
  const p = new PerfSampler((d) => void out.push(d), () => 60, '0.5.2');
  return { p, out };
}

/** Frames `dt` ms apart from `t0`, `n` of them, all active; the time after the last. */
function run(p: PerfSampler, t0: number, dt: number, n: number): number {
  let t = t0;
  for (let i = 0; i < n; i++, t += dt) p.frame(t, true);
  return t - dt;
}

describe('PerfSampler', () => {
  it('sends one sample per 30 s of active play, with the contract fields', () => {
    const { p, out } = sampler();
    run(p, 1000, 20, 1501); // 1500 gaps of 20 ms = 30 000 ms
    expect(out).toHaveLength(1);
    const s = out[0]!;
    expect(s).toMatchObject({
      target_fps: 60, window_ms: WINDOW_MS, active_ms: WINDOW_MS, frame_count: 1500, fps_avg: 50, fps_p10: 50,
      frame_time_p50_ms: 20, frame_time_p95_ms: 20, frame_time_p99_ms: 20, frame_time_max_ms: 20,
      frames_over_50ms: 0, frames_over_1000ms: 0, game_version: '0.5.2', js_error_count: 0,
    });
  });

  it('counts the slow frames and reads the tail from them', () => {
    const { p, out } = sampler();
    let t = run(p, 0, 16, 1000);
    for (const slow of [60, 120, 300, 600, 1200]) p.frame((t += slow), true);
    run(p, t + 16, 16, 2000);
    const s = out[0]!;
    expect(s).toMatchObject({ frames_over_50ms: 5, frames_over_100ms: 4, frames_over_250ms: 3, frames_over_500ms: 2, frames_over_1000ms: 1, frame_time_max_ms: 1200 });
    expect(s.frame_time_p50_ms).toBe(16);
  });

  it('leaves out inactive frames and the gap a hidden page spent', () => {
    const { p, out } = sampler();
    const t = run(p, 0, 20, 500); // 10 s
    p.frame(t + 100, false); // the menu: no frame counts, the clock starts over
    p.gap();
    run(p, t + 60_000, 20, 1002); // a minute later: 20 s more, no 60 s frame
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ active_ms: WINDOW_MS, frame_count: 1500, frame_time_max_ms: 20 });
  });

  it('keeps a window too short to send for the next one, without the time the page spent away', () => {
    const { p, out } = sampler();
    const t = run(p, 0, 20, 251); // 5 s
    p.flush(t);
    run(p, t + 60_000, 20, 1251); // back a minute later: 25 s more
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ active_ms: WINDOW_MS, window_ms: WINDOW_MS }); // not 90 s
  });

  it('sends a window cut short only when it holds enough, and counts the faults per window', () => {
    const { p, out } = sampler();
    let t = run(p, 0, 20, 250); // 5 s
    p.fault('js_error');
    p.flush(t);
    expect(out).toHaveLength(0);
    t = run(p, t + 5000, 20, MIN_PARTIAL_MS / 20 + 1);
    p.fault('webgl_context_loss');
    p.flush(t);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ js_error_count: 1, webgl_context_loss_count: 1, unhandled_rejection_count: 0 });
    run(p, t + 1000, 20, 1501);
    expect(out[1]).toMatchObject({ js_error_count: 0, webgl_context_loss_count: 0, window_ms: WINDOW_MS });
  });
});
