// The battle page's note that the progress was not kept: there from the first write that failed,
// gone at a tap, back at the next one.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { faultReport } from '../../../shared/faultReport';
import { M } from '../ui/MetaLang';
import { ENTER_MS } from '../ui/PanelStack';
import { homeRig, played } from './test/homeRig';

vi.mock('../ui/MetaFit', () => ({ MetaFit: class { start = vi.fn(); stop = vi.fn(); } }));
beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the note on a save that failed', () => {
  it('is up from the failure on, goes at a tap and is back at the next', async () => {
    const r = await homeRig({ level: 5, save: played(1) });
    r.home.show();
    await r.wait(ENTER_MS);
    const up = (): string | null => {
      const n = r.q('.m-home-unsaved');
      return !n || n.classList.contains('hidden') ? null : n.textContent;
    };
    expect(up()).toBeNull();
    faultReport.report('save_fail', 'QuotaExceededError');
    r.hub.bus.emit('saveFail', {});
    expect(up()).toContain(M('home.unsaved'));
    r.q('.m-home-unsaved')!.click();
    expect(up()).toBeNull();
    await r.wait(6000);
    expect(up()).toBeNull();
    // the host that refuses, later in the same session: the bus says only the first
    faultReport.report('store_held', 'cloud');
    await r.wait(6000);
    expect(up()).toContain(M('home.unsaved'));
  });
});
