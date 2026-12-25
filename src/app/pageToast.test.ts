// The page's own word (pageToast.ts, D657), and the two that say it: an ad that did not play, and a
// button of the meta screens whose action failed.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PageToast, PAGE_TOAST_MS } from './pageToast';
import { fakeDom, node, type FakePage } from './meta/ui/test/fakeDom';
import { M } from './meta/ui/MetaLang';
import { MetaButton } from './meta/ui/MetaButton';
import { faultReport } from '../shared/faultReport';

let page: FakePage;
beforeEach(() => {
  vi.useFakeTimers();
  page = fakeDom();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const said = (): string[] => page.body.querySelectorAll('.pageToast').map((e) => node(e).textContent);

describe('PageToast', () => {
  it('stands on the page itself and goes by itself', () => {
    const t = new PageToast();
    t.show('one');
    expect(said()).toEqual(['one']);
    vi.advanceTimersByTime(PAGE_TOAST_MS + 1000);
    expect([said(), vi.getTimerCount()]).toEqual([[], 0]);
  });

  it('shows one line: a newer one takes its place and has its whole time', () => {
    const t = new PageToast();
    t.show('one');
    vi.advanceTimersByTime(PAGE_TOAST_MS - 1);
    t.show('two');
    expect(said()).toEqual(['two']);
    vi.advanceTimersByTime(PAGE_TOAST_MS - 1);
    expect(said()).toEqual(['two']);
  });
});

describe('a button of the meta screens whose action fails', () => {
  it('says so, reports it, and can be tapped again', async () => {
    for (const onTap of [() => Promise.reject(new Error('no')), () => { throw new Error('no'); }]) {
      const b = new MetaButton({ label: 'Buy', onTap }), e = node(b.el), had = faultReport.count('button');
      page.body.replaceChildren(e);
      await b.press(); // nothing is thrown past it
      expect(said()).toEqual([M('ui.failed')]);
      expect([faultReport.count('button') - had, e.classList.contains('busy')]).toEqual([1, false]);
    }
  });
});
