// The old codex beside the meta game's troops' page (D383): untouched while that is off; without the
// troops' tab, and the castle guard among the buildings, once it is on.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { metaRig } from '../test/metaRig';
import { CODEX_BUILDS, CODEX_UNITS } from './metaSave';
import { CodexPanel } from './codexPanel';
import type { Game } from './game';
import { T } from '../shared/i18n';
import { fakeDom, node, type FakePage } from './meta/ui/test/fakeDom';

let page: FakePage;
beforeEach(() => {
  page = fakeDom();
  for (const id of ['codexBtn', 'codexBack', 'codexSub', 'codexBanner', 'codexTabs', 'codexGrid']) {
    const e = document.createElement('div');
    e.id = id;
    page.body.append(node(e));
  }
  for (const tab of ['units', 'builds', 'events', 'rewards']) {
    const b = document.createElement('button');
    b.dataset.tab = tab;
    page.body.querySelector('#codexTabs')!.append(node(b));
  }
});
afterEach(() => vi.unstubAllGlobals());

function open(level: number, done = true) {
  const { hub, save } = metaRig({ level });
  save.tutorialDone = done;
  for (const k of CODEX_UNITS) save.codex.units[k] = 1;
  for (const k of CODEX_BUILDS) save.codex.builds[k] = 1;
  const g = { hub, save, sound: { unlock: vi.fn(), play: vi.fn() } } as unknown as Game;
  const panel = new CodexPanel(g, vi.fn());
  panel.wire();
  panel.show();
  const tabs = page.body.querySelectorAll('button');
  return {
    tabs,
    shown: () => tabs.filter((b) => !b.classList.contains('hidden')).map((b) => b.dataset.tab),
    on: () => tabs.filter((b) => b.classList.contains('on')).map((b) => b.dataset.tab),
    cards: () => (page.body.querySelector('#codexGrid')!.innerHTML.match(/class="cx /g) ?? []).length,
    html: () => page.body.querySelector('#codexGrid')!.innerHTML,
  };
}

describe('the codex and the troops\' page', () => {
  it('is as it always was while the meta game is off, or before the tutorial is done', () => {
    for (const [level, done] of [[0, true], [5, false]] as const) {
      const c = open(level, done);
      expect([c.shown(), c.on(), c.cards()]).toEqual([['units', 'builds', 'events', 'rewards'], ['units'], CODEX_UNITS.length]);
      c.tabs[1]!.click();
      expect(c.cards()).toBe(CODEX_BUILDS.length);
    }
  });

  it('leaves the troops to their page once that is open, and keeps the guard', () => {
    const c = open(1);
    expect([c.shown(), c.on(), c.cards()]).toEqual([['builds', 'events', 'rewards'], ['builds'], CODEX_BUILDS.length + 1]);
    expect(c.html()).toContain(T('cxr_guard'));
    c.tabs[2]!.click();
    expect(c.html()).not.toContain(T('cxr_guard'));
  });
});
