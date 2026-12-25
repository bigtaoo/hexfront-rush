import { describe, expect, it, vi } from 'vitest';
import { FaultReport } from './faultReport';
import { Lazy } from './lazy';

// A chunk that does not come is asked for once more, and only a second failure is said.

const rig = (): { lazy: Lazy; said: string[]; waits: number[] } => {
  const report = new FaultReport();
  const said: string[] = [];
  const waits: number[] = [];
  report.onReport((f) => said.push(`${f.kind}:${f.detail ?? ''}`));
  return { lazy: new Lazy(report, async (ms) => void waits.push(ms)), said, waits };
};

describe('a chunk fetched when it is needed', () => {
  it('is handed over as it came, asked for once', async () => {
    const { lazy, said, waits } = rig();
    const load = vi.fn(async () => 'part');
    await expect(lazy.load(load, 'home')).resolves.toBe('part');
    expect(load).toHaveBeenCalledTimes(1);
    expect(said).toEqual([]);
    expect(waits).toEqual([]);
  });

  it('is asked for a second time after a failure, and nothing is said when that one works', async () => {
    const { lazy, said, waits } = rig();
    const load = vi.fn<() => Promise<string>>().mockRejectedValueOnce(new Error('offline')).mockResolvedValue('part');
    await expect(lazy.load(load, 'home')).resolves.toBe('part');
    expect(load).toHaveBeenCalledTimes(2);
    expect(waits).toHaveLength(1);
    expect(said).toEqual([]);
  });

  it('is said to be missing after two failures, and the caller gets the error', async () => {
    const { lazy, said } = rig();
    const load = vi.fn<() => Promise<string>>().mockRejectedValue(new Error('offline'));
    await expect(lazy.load(load, 'home')).rejects.toThrow('offline');
    expect(load).toHaveBeenCalledTimes(2);
    expect(said).toEqual(['chunk:home']);
  });
});
