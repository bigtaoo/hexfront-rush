// long_frame (stallWatch.ts, D188): a frame of over a second in a played match goes out once, with
// the match's context and the long animation frame that covers it.

import { describe, expect, it } from 'vitest';
import type { TrackData } from '../platform/types';
import { MAX_STALLS, scriptPlace, StallWatch, type LoafEntry } from './stallWatch';

const make = () => {
  const sent: TrackData[] = [];
  let feed: (e: LoafEntry[]) => void = () => {};
  const w = new StallWatch((d) => sent.push(d), () => ({ match_sec: 42, quality: 'high' }), '9.9.9', (cb) => (feed = cb));
  return { w, sent, loaf: (e: LoafEntry[]) => feed(e) };
};

/** `n` frames of `dt` ms from `t`; returns the time after them. */
const run = (w: StallWatch, t: number, n: number, dt = 1000 / 60, active = true): number => {
  for (let i = 0; i < n; i++) w.frame((t += dt), active);
  return t;
};

describe('the stall watch', () => {
  it('says nothing of smooth play, nor of a frame just under a second', () => {
    const { w, sent } = make();
    let t = run(w, 0, 600);
    w.frame((t += 990), true);
    run(w, t, 30);
    expect(sent).toEqual([]);
  });

  it('sends a stall a few frames later, with the match it came in and the script that held it', () => {
    const { w, sent, loaf } = make();
    let t = run(w, 0, 60);
    const from = t;
    w.frame((t += 4300), true);
    // the browser's entry for the long frame comes after it
    loaf([
      { startTime: from - 400, duration: 30, scripts: [] },
      {
        startTime: from + 5, duration: 4280, renderStart: from + 4200, styleAndLayoutStart: from + 4250,
        scripts: [
          { duration: 120, sourceURL: 'https://x.example/assets/index-ab.js?v=1', sourceFunctionName: 'tick', sourceCharPosition: 77, invoker: 'FrameRequestCallback' },
          { duration: 4000, sourceURL: 'https://x.example/assets/index-ab.js?v=1', sourceFunctionName: 'collapse', sourceCharPosition: 9001, invoker: 'https://x.example/assets/index-ab.js?v=1' },
        ],
      },
    ]);
    expect(sent).toEqual([]);
    run(w, t, 5);
    expect(sent.length).toBe(1);
    expect(sent[0]).toMatchObject({
      frame_ms: 4300, match_sec: 42, quality: 'high', game_version: '9.9.9', loaf: true,
      loaf_ms: 4280, script_ms: 4120, render_ms: 85, style_ms: 35,
      top_script: 'index-ab.js:collapse:9001', top_script_ms: 4000, top_invoker: 'index-ab.js',
    });
  });

  it('still sends a stall the browser gave no entry for', () => {
    const { w, sent } = make();
    let t = run(w, 0, 10);
    w.frame((t += 2000), true);
    run(w, t, 10);
    expect(sent).toEqual([expect.objectContaining({ frame_ms: 2000, loaf: false })]);
  });

  it('leaves out the time between inactive frames: a pause, the menus, a hidden page', () => {
    const { w, sent } = make();
    let t = run(w, 0, 10);
    // the frame that pauses is an ordinary one; the long ones come after it
    t = run(w, t, 1, 1000 / 60, false);
    t = run(w, t, 3, 5000, false);
    t = run(w, t, 10);
    w.gap();
    w.frame((t += 9000), true);
    run(w, t, 10);
    expect(sent).toEqual([]);
  });

  it('sends a stall in the frame that ended the match, measured from the last one played (D190)', () => {
    const { w, sent } = make();
    let t = run(w, 0, 10);
    w.frame((t += 6000), false);
    run(w, t, 10, 1000 / 60, false);
    expect(sent).toEqual([expect.objectContaining({ frame_ms: 6000 })]);
  });

  it('sends a few at most', () => {
    const { w, sent } = make();
    let t = 0;
    for (let k = 0; k < MAX_STALLS + 4; k++) {
      t = run(w, t, 10);
      w.frame((t += 1500), true);
    }
    run(w, t, 10);
    expect(sent.length).toBe(MAX_STALLS);
  });

  it('names a script by its file, never its address or query', () => {
    expect(scriptPlace({ duration: 1, sourceURL: 'https://h.example/a/b/c.js?token=x#y', sourceFunctionName: 'f', sourceCharPosition: 3 })).toBe('c.js:f:3');
    expect(scriptPlace({ duration: 1 })).toBe('::-1');
  });
});
