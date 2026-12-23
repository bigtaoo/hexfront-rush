// A real save of the last version without the meta game (0.7.4), played in its own page by
// scripts/lab/verify/upgrade.mjs (eleven matches, looks picked in its codex) and kept as a fixture,
// opened by this version with every system on: nothing of it is lost, its stars are paid once each,
// and the page after finds nothing more to pay.

import { describe, expect, it } from 'vitest';
import OLD from '../../../test/fixtures/save-0.7.4.json';
import { metaRig } from '../../../test/metaRig';
import { SafeStore } from '../../../platform/types';
import { GOAL_EVENTS, GOAL_PAR, GOAL_WIN, totalStars } from '../../campaign';
import { masteryTotal } from '../../mastery';
import { META_V } from '../../metaSave';
import { loadSave, SAVE_KEY, type Save } from '../../save';
import { REWARDS_ECONOMY } from '../core/economy/rewards';

function read(raw: string): Save {
  const store = new SafeStore(null);
  store.setItem(SAVE_KEY, raw);
  return loadSave(store);
}
function open(save: Save) {
  const r = metaRig({ save }), given = r.hear('grant');
  r.hub.start();
  return Object.assign(r, { given, cmd: r.hub.registry.get('commander') });
}
const { metaV: V, ...KEPT } = OLD;
const STARS = totalStars([...OLD.stages, ...OLD.hard]);
const met = (bit: number): number => [...OLD.stages, ...OLD.hard].filter((g) => g & bit).length;

describe('a save played in 0.7.4', () => {
  it('is what the fixture says it is', () => {
    expect([V, STARS, OLD.wins]).toEqual([2, 21, 11]);
    expect(OLD).not.toHaveProperty('meta');
  });

  it('keeps its stages, stars, mastery and looks', () => {
    const r = open(read(JSON.stringify(OLD)));
    expect(r.save).toMatchObject(KEPT);
    expect(r.save.metaV).toBe(META_V);
    expect(masteryTotal(r.save.codex).tiers).toBe(37); // as its own codex counted them
    expect([r.save.boardTheme, r.save.banner, r.save.title, r.save.paint]).toEqual(['snow', 1, 2, 3]);
  });

  it('is paid for every star, with a line for each reason', () => {
    const r = open(read(JSON.stringify(OLD))), { meta } = r.save;
    const lines = r.cmd.welcome()!;
    expect(lines.map((l) => [l.why, l.n])).toEqual([['win', met(GOAL_WIN)], ['events', met(GOAL_EVENTS)], ['par', met(GOAL_PAR)], ['tutorial', 1], ['star', STARS]]);
    const sum = (k: string): number => lines.flatMap((l) => l.rewards).filter((x) => x.k === k).reduce((a, x) => a + x.n, 0);
    // what the page showed, and what is in the purse is what the list says
    expect([sum('crowns'), sum('plans'), sum('gems'), sum('xp'), sum('card')]).toEqual([845, 30, 85, STARS * REWARDS_ECONOMY.welcomeXpPerStar, 4]);
    expect([meta.crowns, meta.plans, meta.gems, meta.xp, meta.cards.reduce((a, b) => a + b, 0)]).toEqual([845, 30, 85, 126, 4]);
    expect([meta.paid.normal, meta.paid.hard, meta.welcomed]).toEqual([OLD.stages, OLD.hard, true]);
    expect(r.hub.registry.greets(r.save, r.hub.clock.moment())).toBe('commander.welcome');
  });

  it('is paid once: the next page, and the one after the list was seen, add nothing', () => {
    const first = open(read(JSON.stringify(OLD)));
    const next = open(read(first.disk));
    expect(next.given).toEqual([]);
    expect(next.cmd.welcome()).toEqual(first.cmd.welcome());
    next.cmd.welcomeSeen();
    const last = open(read(next.disk));
    expect([last.given, last.cmd.welcome()]).toEqual([[], null]);
    for (const k of ['crowns', 'plans', 'gems', 'xp', 'cards', 'paid'] as const) expect(last.save.meta[k]).toEqual(first.save.meta[k]);
    expect(last.save).toMatchObject(KEPT);
  });
});
