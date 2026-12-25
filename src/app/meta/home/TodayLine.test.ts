// The battle page's line on the day: only of what is open, the time it is all new again once it is
// done, and a midnight that passes with the page up.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DAY } from '../../../test/metaRig';
import { xpAt } from '../core/economy/commander';
import { IdleSystem } from '../idle/idle';
import { ExpedSystem, STEPS } from '../exped/exped';
import { RewardsSystem } from '../rewards/rewards';
import { i18n } from '../../../shared/i18n';
import { M } from '../ui/MetaLang';
import { ENTER_MS } from '../ui/PanelStack';
import { homeRig, played } from './test/homeRig';

vi.mock('../ui/MetaFit', () => ({ MetaFit: class { start = vi.fn(); stop = vi.fn(); } }));
beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function up(level: number) {
  const save = played(level > 1 ? 14 : 1);
  save.meta.xp = xpAt(level);
  const r = await homeRig({ level: 5, save, makers: { rewards: (h) => new RewardsSystem(h), exped: (h) => new ExpedSystem(h), idle: (h) => new IdleSystem(h) } });
  r.home.show();
  await r.wait(ENTER_MS);
  const line = (): string => r.q('.m-home-today')!.textContent;
  /** The day's all: the run, and a win in every mode. */
  const all = (): void => {
    const day = r.hub.clock.dayKey, { meta } = r.save;
    meta.exped = { ...meta.exped, day, step: STEPS };
    meta.firstWin = { day, modes: Object.fromEntries(['stage', 'quick', 'daily', 'arena', 'exped', 'elite'].map((m) => [m, true as const])) };
  };
  return Object.assign(r, { line, all });
}
const run = (n: number): string => `${M('ui.sys.exped')} ${n}/1`;

describe('the line on the day', () => {
  it('counts only what is open to the player', async () => {
    const young = await up(1);
    expect(young.line()).toContain(`${M('home.todayWins')} 0/`);
    expect(young.line()).not.toContain(M('ui.sys.exped'));
    const r = await up(20);
    expect(r.line()).toContain(run(0));
    const of = (s: string): number => Number(/0\/(\d)/.exec(s.split(M('home.todayWins'))[1]!)![1]);
    expect(of(r.line())).toBeGreaterThan(of(young.line()));
  });

  it('follows a win, and says when it is all new again once it is done', async () => {
    const r = await up(20);
    r.save.meta.firstWin = { day: r.hub.clock.dayKey, modes: { stage: true } };
    await r.wait(5000);
    expect(r.line()).toContain(`${M('home.todayWins')} 1/`);
    r.all();
    await r.wait(5000);
    const at = new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit' }).format(r.hub.clock.now() + r.hub.clock.left('day'));
    expect(r.line()).toContain(M('home.todayDone', { t: at }));
    expect(r.line()).not.toContain(run(1));
  });

  it('begins anew at a midnight that passes with the page up', async () => {
    const r = await up(20);
    r.all();
    await r.wait(5000);
    r.at += DAY;
    await r.wait(5000);
    expect(r.line()).toContain(run(0));
    expect(r.line()).toContain(`${M('home.todayWins')} 0/`);
  });

  it('does not write a Turkish hour as a second', async () => {
    const lang = i18n.lang;
    i18n.lang = 'tr';
    try {
      expect((await up(20)).line()).toMatch(/\d sa/);
    } finally {
      i18n.lang = lang;
    }
  });

  it('says when the cart is full, or that it is', async () => {
    const r = await up(20);
    expect(r.line()).toMatch(/cart full in \d+h/);
    r.at += DAY / 2 - 1;
    r.hub.save.meta.seen = {};
    await r.wait(5000);
    expect(r.line()).toContain(M('idle.full'));
  });
});

describe('the plate of the line', () => {
  it('has a rule stronger than the kit\'s own for a paragraph, which takes its padding', async () => {
    const { readFileSync } = await import('node:fs');
    expect(readFileSync('src/app/meta/home/home.css', 'utf8')).toMatch(/\.m-root \.m-home-today \{[^}]*padding: 3px 12px 4px/);
  });
});
