// The one-time guides: each once ever, one to a visit, never in the player's way.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STAGES_PER_CHAPTER } from '../../campaign';
import { grownSave } from '../../../test/metaRig';
import { xpAt } from '../core/economy/commander';
import type { SystemId } from '../core/systems';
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
    const r = await homeRig({ save: played(3) });
    r.feed();
    r.home.show();
    await r.wait(SOON);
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
    const r = await homeRig({ save: played(2 * STAGES_PER_CHAPTER) });
    r.feed();
    r.home.show();
    await r.wait(SOON);
    expect(r.guide()).toBe(M('home.guideUnits'));
    for (let i = 0; i < 4; i++) {
      await visit(r);
      expect(r.guide()).toBe('');
    }
    expect(seen(r).sort()).toEqual(GUIDE_STEPS.filter((s) => s.on === 'home' && !s.sys).map((s) => s.key).sort());
  });

  it('are told as they come, and how each went: by the thing it meant, past it, or covered', async () => {
    const told = (r: HomeRig) => r.sent.filter(([n]) => n.startsWith('guide_')).map(([n, d]) => [n, d.key, d.how ?? '']);
    const r = await homeRig();
    r.feed();
    r.home.show();
    await r.wait(SOON);
    expect(told(r)).toEqual([['guide_show', 'home.units', '']]);
    await r.wait(1000);
    r.press(r.tab('units'));
    await r.wait(SOON);
    const [, end] = r.sent.find(([n]) => n === 'guide_end')!;
    expect(end).toMatchObject({ key: 'home.units', how: 'target' });
    expect(end.ms).toBeGreaterThanOrEqual(1000);
    // the next one on the way: put away with the back key
    const shown = told(r).filter(([n]) => n === 'guide_show').at(-1)!;
    r.key('Escape');
    expect(told(r).at(-1)).toEqual(['guide_end', shown[1], 'elsewhere']);
    expect(told(r)).toHaveLength(4);
  });

  it('say so when something came over them by itself', async () => {
    const r = await homeRig();
    r.feed();
    r.home.show();
    await r.wait(SOON);
    r.shell.stack.open('recruit');
    await r.wait(SETTLE);
    expect(r.sent.find(([n]) => n === 'guide_end')?.[1]).toMatchObject({ key: 'home.units', how: 'covered' });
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

  it('do not lead to the troops until there is one to raise, and then once', async () => {
    const r = await up();
    expect([r.guide(), seen(r)]).toEqual([M('home.guideRecruit'), ['home.recruit']]);
    r.feed();
    await visit(r);
    expect(r.guide()).toBe(M('home.guideUnits'));
    await visit(r);
    expect(r.guide()).toBe(M('home.guideAdventure'));
  });

  it('do not point at a troop that cannot be raised', async () => {
    const r = await up();
    r.press(r.tab('units'));
    await r.wait(SOON);
    expect(r.guide()).toBe('');
    expect(r.home.lesson).toBe(false);
  });
});

describe('what has just opened', () => {
  /** Every plain guide seen already. */
  const old = (r: HomeRig) => GUIDE_STEPS.filter((s) => !s.sys).forEach((s) => (r.save.meta.seen[s.key] = 1));
  /** Far enough for all of them; the day's check-in is done, or its panel comes up first. */
  const grow = (r: HomeRig): void => {
    r.save.meta.xp = xpAt(20);
    r.save.meta.checkin.day = r.hub.clock.dayKey;
  };
  const says = (sys: SystemId) => M('home.unlocked', { name: M(`ui.sys.${sys}`), what: M(`ui.what.${sys}`) });

  it('is pointed at once with what it is for, two of them on two visits', async () => {
    const r = await up({ level: 5, save: played(3) });
    old(r);
    r.home.hide(null);
    grow(r);
    r.home.show();
    r.hub.bus.emit('unlock', { id: 'pass' });
    r.hub.bus.emit('unlock', { id: 'exped' });
    await r.wait(SOON);
    const lines = [r.guide()];
    for (let i = 0; i < 2; i++) {
      await visit(r);
      lines.push(r.guide());
    }
    expect(lines).toEqual([says('exped'), says('pass'), '']);
    expect(r.sent.filter(([n]) => n === 'guide_show').map(([, d]) => d.key)).toEqual(expect.arrayContaining(['home.pass', 'home.exped']));
  });

  it('comes before the older hints, and does not count towards a queue of them', async () => {
    const r = await homeRig({ level: 5, save: played(STAGES_PER_CHAPTER) });
    grow(r);
    r.home.show();
    for (const id of ['arena', 'tasks', 'pass'] as const) r.hub.bus.emit('unlock', { id });
    await r.wait(SOON);
    expect(r.guide()).toBe(M('home.unlockedArena', { what: M('ui.what.arena') }));
    expect(seen(r)).toEqual(['home.arena']);
  });

  it('is said of nothing that was open all along', async () => {
    const r = await up({ level: 5, save: grownSave() });
    old(r);
    await visit(r);
    expect(r.guide()).toBe('');
  });

  it('each of them has its thing to point at', async () => {
    const r = await homeRig({ level: 5, save: grownSave(), panels: ['tasks', 'pass', 'arena', 'exped'] });
    r.home.show();
    await r.wait(SETTLE);
    const facts = { hub: r.hub, unit: -1, fresh: new Set<SystemId>() };
    for (const s of GUIDE_STEPS.filter((x) => x.sys)) expect([s.key, !!s.find(r.host as unknown as HTMLElement, facts)]).toEqual([s.key, true]);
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

  it('gives way to a panel that comes up by itself, and is there again after it', async () => {
    const r = await up();
    const said = r.guide();
    expect(said).not.toBe('');
    r.shell.stack.open('home.career');
    expect([r.guide(), seen(r)]).toEqual(['', []]);
    await r.wait(SOON);
    expect(r.guide()).toBe('');
    r.shell.stack.close();
    await r.wait(SOON);
    expect(r.guide()).toBe(said);
    expect(seen(r)).toHaveLength(1);
  });

  it('one in a panel gives way to what comes over that, too', async () => {
    const r = await homeRig();
    r.feed();
    r.save.meta.seen['home.units'] = 1;
    r.home.show();
    r.shell.stack.open('units.page', 0);
    await r.wait(SOON);
    expect(r.guide()).toBe(M('home.guideRaiseNow'));
    void r.shell.stack.gain([{ k: 'gems', n: 5 }]);
    expect(r.guide()).toBe('');
    r.shell.stack.close();
    await r.wait(SOON);
    expect(r.guide()).toBe(M('home.guideRaiseNow'));
  });

  it('put away by the player it does not come again', async () => {
    const r = await up();
    r.key('Escape');
    r.shell.stack.open('home.career');
    await r.wait(SOON);
    r.shell.stack.close();
    await r.wait(SOON);
    expect(r.guide()).toBe('');
  });

  it('does not come up under a panel', async () => {
    const r = await homeRig();
    r.home.show();
    r.shell.stack.open('home.career');
    await r.wait(SOON);
    expect([r.guide(), seen(r)]).toEqual(['', []]);
  });
});
