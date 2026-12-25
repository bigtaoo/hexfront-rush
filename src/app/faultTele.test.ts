import { describe, expect, it, vi } from 'vitest';
import type { TrackData } from '../platform/types';
import { FaultReport } from '../shared/faultReport';
import { FaultTele, MAX_RAW, MAX_SAID } from './faultTele';
import { GAME_VERSION } from '../shared/version';

const rig = () => {
  const sent: TrackData[] = [];
  const win = new EventTarget();
  const report = new FaultReport();
  const f = new FaultTele((name, d) => void (name === 'js_error' && sent.push(d)), () => 'menu');
  const raw = vi.fn();
  f.listen(win as unknown as Window, report, raw);
  const error = (message: string, more: object = {}): void =>
    void win.dispatchEvent(Object.assign(new Event('error'), { message, filename: 'https://h.example/assets/boot-1.js?x=1', lineno: 3, colno: 77, ...more }));
  const reject = (reason: unknown): void => void win.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason }));
  return { sent, win, report, raw, error, reject };
};

describe('js_error', () => {
  it('says what was thrown, where in the code and on which screen', () => {
    const r = rig();
    r.error('Uncaught TypeError: x is undefined');
    expect(r.sent).toEqual([{ kind: 'error', message: 'TypeError: x is undefined', at: 'boot-1.js:3:77', screen: 'menu', game_version: GAME_VERSION }]);
    expect(r.raw).toHaveBeenCalledWith('js_error');
  });

  it('says a promise nobody caught', () => {
    const r = rig();
    r.reject(Object.assign(new Error('till closed'), { stack: 'at f (http://h/assets/b.js:1:2)' }));
    expect(r.sent[0]).toMatchObject({ kind: 'rejection', message: 'Error: till closed', at: 'b.js:1:2' });
    expect(r.raw).toHaveBeenCalledWith('unhandled_rejection');
  });

  it('says a fault the game survived, those from before it listened too', () => {
    const report = new FaultReport();
    report.report('save_reset', 'SyntaxError: "Berta"');
    const sent: TrackData[] = [];
    const f = new FaultTele((_n, d) => void sent.push(d), () => 'none');
    f.listen(new EventTarget() as unknown as Window, report, () => {});
    report.report('frame', 'TypeError: x @boot-1.js:3:41877');
    expect(sent.map((d) => [d.kind, d.message, d.at])).toEqual([
      ['save_reset', 'SyntaxError: <text>', ''],
      ['frame', 'TypeError: x', 'boot-1.js:3:41877'],
    ]);
  });

  it('says the same fault once, and only so many of either kind a session', () => {
    const r = rig();
    for (let i = 0; i < 3; i++) r.error('Uncaught Error: same');
    expect(r.sent).toHaveLength(1);
    for (let i = 0; i < 20; i++) r.error(`Uncaught Error: number ${String.fromCharCode(97 + i)}`);
    for (let i = 0; i < 20; i++) r.reject(new Error(`also ${String.fromCharCode(97 + i)}`));
    expect(r.sent).toHaveLength(MAX_RAW);
    // the page's own noise leaves the survived faults their room
    for (let i = 0; i < 40; i++) r.report.report(`kind${i}`, 'x');
    expect(r.sent).toHaveLength(MAX_RAW + MAX_SAID);
    // the count that goes with performance_sample is not cut
    expect(r.raw).toHaveBeenCalledTimes(43);
  });

  it('a channel that throws costs nothing', () => {
    const win = new EventTarget();
    const f = new FaultTele(() => { throw new Error('no bridge'); }, () => 'menu');
    f.listen(win as unknown as Window, new FaultReport(), () => {});
    expect(() => win.dispatchEvent(Object.assign(new Event('error'), { message: 'x' }))).not.toThrow();
  });
});
