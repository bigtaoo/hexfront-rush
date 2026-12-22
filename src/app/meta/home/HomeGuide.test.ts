// The one-time guides: each once ever, one to a visit, never in the player's way.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STAGES_PER_CHAPTER } from '../../campaign';
import { M } from '../ui/MetaLang';
import { ENTER_MS, EXIT_MS } from '../ui/PanelStack';
import { ARRIVE_MS, TURN_MS } from './HomeGuide';
import { GUIDE_STEPS } from './guideSteps';
import { homeRig, played, type HomeRig } from './test/homeRig';

vi.mock('../ui/MetaFit', () => ({ MetaFit: class { start = vi.fn(); stop = vi.fn(); } }));
beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const SETTLE = ENTER_MS + EXIT_MS;
/** Longer than any guide takes to come, shorter than the home's own clock. */
const SOON = ARRIVE_MS + TURN_MS + SETTLE;

/** Goes for a match and comes back. */
async function visit(r: HomeRig): Promise<void> {
  r.home.hide(null);
  await r.wait(SETTLE);
  r.home.show();
  await r.wait(SOON);
}
async function up(o: Parameters<typeof homeRig>[0] = {}) {
  const r = await homeRig(o);
  r.home.show();
  await r.wait(SOON);
  return r;
}
const seen = (r: HomeRig): string[] => Object.keys(r.save.meta.seen).filter((k) => k.startsWith('home.'));

describe('the guides', () => {
  it('come one to a visit, in their order, and never again', async () => {
    const r = await up({ save: played(3) });
    const lines: string[] = [r.guide()];
    for (let i = 0; i < 6; i++) {
      await visit(r);
      lines.push(r.guide());
    }
    expect(lines).toEqual(['home.guideUnits', 'home.guideCity', 'home.guideIdle', 'home.guideRecruit', 'home.guideAdventure'].map((k) => M(k)).concat('', ''));
    expect(r.writes).toBeGreaterThan(0);
    expect(JSON.parse(r.disk).meta.seen).toMatchObject({ 'home.city': 1 });
  });

  it('say nothing before the tutorial is played', async () => {
    const save = played(0);
    save.tutorialDone = false;
    const r = await up({ save });
    expect([r.guide(), seen(r)]).toEqual(['', []]);
  });

  it('do not queue up for a player who was far on before there was a home', async () => {
    const r = await up({ save: played(2 * STAGES_PER_CHAPTER) });
    expect(r.guide()).toBe(M('home.guideUnits'));
    for (let i = 0; i < 4; i++) {
      await visit(r);
      expect(r.guide()).toBe('');
    }
    expect(seen(r).sort()).toEqual(GUIDE_STEPS.filter((s) => s.on === 'home').map((s) => s.key).sort());
  });

  it('lead from the home to the troop to its button', async () => {
    const r = await homeRig();
    r.feed();
    expect(r.home.lesson).toBe(true);
    r.home.show();
    await r.wait(SOON);
    expect(r.guide()).toBe(M('home.guideUnits'));
    r.press(r.tab('units'));
    await r.wait(SOON);
    expect(r.guide()).toBe(M('home.guideRaise'));
    r.press(r.q('.m-stage .m-cell'));
    await r.wait(SOON);
    expect([r.shell.stack.top?.id, r.guide()]).toEqual(['units.page', M('home.guideRaiseNow')]);
    expect(r.home.lesson).toBe(false);
  });

  it('do not point at a troop that cannot be raised', async () => {
    const r = await up();
    r.press(r.tab('units'));
    await r.wait(SOON);
    expect(r.guide()).toBe('');
    expect(r.home.lesson).toBe(false);
  });
});

describe('a guide is never in the way', () => {
  it('the back key takes it alone', async () => {
    const r = await homeRig();
    r.feed();
    r.save.meta.seen['home.units'] = 1;
    r.home.show();
    r.press(r.tab('units'));
    await r.wait(SOON);
    expect(r.guide()).toBe(M('home.guideRaise'));
    r.key('Escape');
    await r.wait(SOON);
    expect([r.guide(), r.shell.current]).toEqual(['', 'units']);
    r.key('Escape');
    expect(r.shell.current).toBe('battle');
  });

  it('a tap beside it does what it always does', async () => {
    const r = await up();
    expect(r.guide()).not.toBe('');
    r.press(r.q('.m-home-play'));
    expect(r.game.screens.brief).toHaveBeenCalledTimes(1);
    expect(r.guide()).toBe('');
  });

  it('a tap on its words puts them away and presses nothing', async () => {
    const r = await up();
    r.press(r.q('.m-home-say'));
    expect(r.guide()).toBe('');
    expect(r.game.screens.brief).not.toHaveBeenCalled();
    expect(r.shell.current).toBe('battle');
  });

  it('Tab leaves it up', async () => {
    const r = await up();
    r.key('Tab');
    expect(r.guide()).not.toBe('');
  });

  it('Enter goes on with the game', async () => {
    const r = await up();
    r.key('Enter');
    expect(r.guide()).toBe('');
    expect(r.game.screens.brief).toHaveBeenCalledTimes(1);
  });

  it('goes with the pages, also when they go before it has come', async () => {
    const r = await up();
    r.home.hide(null);
    expect(r.guide()).toBe('');
    r.save.meta.seen = {};
    r.home.show();
    r.home.hide('brief');
    await r.wait(SOON);
    expect([r.guide(), seen(r)]).toEqual(['', []]);
  });

  it('does not come up under a panel', async () => {
    const r = await homeRig();
    r.home.show();
    r.shell.stack.open('home.career');
    await r.wait(SOON);
    expect([r.guide(), seen(r)]).toEqual(['', []]);
  });
});
