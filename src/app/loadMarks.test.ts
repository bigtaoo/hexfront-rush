// load_stage: each stretch of the start once, with its ms (D349).
import { describe, expect, it } from 'vitest';
import type { TrackData } from '../platform/types';
import { LoadMarks } from './loadMarks';

describe('the start’s stretches', () => {
  it('can be asked when it was over', () => {
    performance.clearMarks();
    const m = new LoadMarks(() => {}, '0.7.4');
    m.mark('art');
    expect(LoadMarks.readyAt()).toBeNull();
    const from = performance.now();
    m.mark('ready');
    expect(LoadMarks.readyAt()).toBeGreaterThanOrEqual(from);
  });

  it('are told once each as they end', () => {
    const sent: TrackData[] = [];
    const s = { now: 812.6 };
    const m = new LoadMarks((_, d) => void sent.push(d), '0.7.4', () => s.now, () => '4g');
    m.mark('bridge');
    s.now = 2400;
    m.mark('code');
    m.mark('bridge');
    expect(sent).toEqual([
      { stage: 'bridge', ms: 813, net: '4g', game_version: '0.7.4' },
      { stage: 'code', ms: 2400, net: '4g', game_version: '0.7.4' },
    ]);
  });
});
