import { describe, expect, it, vi } from 'vitest';
import { FaultReport, PER_KIND, type Fault } from './faultReport';

describe('one place to say a fault', () => {
  it('passes each kind on a few times and keeps counting', () => {
    const r = new FaultReport();
    const got: Fault[] = [];
    r.onReport((f) => got.push(f));
    for (let i = 0; i < PER_KIND + 3; i++) r.report('till', `n${i}`);
    r.report('save_fail');
    expect(got.filter((f) => f.kind === 'till')).toHaveLength(PER_KIND);
    expect(got.at(-1)).toEqual({ kind: 'save_fail' });
    expect(r.count('till')).toBe(PER_KIND + 3);
    expect(r.count('bus')).toBe(0);
  });

  it('keeps what was said before anybody listened, and says it once', () => {
    const r = new FaultReport();
    r.report('save_reset', 'bad json');
    const first: Fault[] = [];
    r.onReport((f) => first.push(f));
    expect(first).toEqual([{ kind: 'save_reset', detail: 'bad json' }]);
    const second: Fault[] = [];
    r.onReport((f) => second.push(f));
    expect(second).toEqual([]);
  });

  it('never throws back at the one reporting', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = new FaultReport();
    r.onReport(() => {
      throw new Error('no');
    });
    expect(() => r.report('panel')).not.toThrow();
    quiet.mockRestore();
  });
});
