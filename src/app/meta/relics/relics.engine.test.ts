// A relic's whole way (docs/meta/core.md 2): found, taken along, compiled into the loadout, launched by
// the game's own launcher, and there on the engine's board. The matches the build stays out of are
// exactly the ones they were.

import { describe, expect, it } from 'vitest';
import { Engine } from '../../../sim/engine';
import { ticks } from '../../../sim/fixed';
import { GUARD, TEAM_BLUE, TEAM_RED, UNITS } from '../../../sim/rules';
import { makeConfig } from '../../../sim/setup';
import { pctOf } from '../../../sim/sidePower';
import { BANNER_EVERY } from '../../../sim/traits';
import { DAY, metaRig } from '../../../test/metaRig';
import { matchConfig, type MatchKind } from '../../campaignUi';
import type { Game } from '../../game';
import { MatchLaunch } from '../../matchLaunch';
import { RELICS_ECONOMY as E } from '../core/economy/relics';
import { squad } from './effects';
import { RelicsSystem } from './relics';

const QUICK: MatchKind = { kind: 'quick' };

function rig(level?: number) {
  const r = metaRig({ level, makers: { relics: (h) => new RelicsSystem(h) } });
  const g = { save: r.save, hub: r.hub, match: QUICK, state: 'menu', beginMatch: () => {} };
  const launch = new MatchLaunch(g as unknown as Game);
  return Object.assign(r, { config: (m: MatchKind, tutorial = false) => launch.config(m, 77, tutorial) });
}
/** `id` found and taken up to the top, the way a player does it. */
function top(r: ReturnType<typeof rig>, id: number): void {
  const relics = r.hub.registry.get('relics');
  r.hub.wallet.grant({ k: 'relic', id, n: 1 }, 'test');
  expect(relics.wear(id)).toBe(true);
  for (let step = relics.next(id); step; step = relics.next(id)) {
    r.hub.wallet.grant([{ k: 'shard', n: step.shards }, { k: 'crowns', n: step.crowns }], 'test');
    expect(relics.upgrade(id)).toBe(true);
  }
}
const board = (id: number): Engine => {
  const r = rig();
  top(r, id);
  return new Engine(r.config(QUICK));
};
const plain = new Engine(rig().config(QUICK)), last = E.lvMax - 1;

describe('a relic at the top, in a match', () => {
  it('banner: the troops the page promises, with every full minute', () => {
    const e = board(1), { n, hp } = squad(E.lvMax);
    expect(BANNER_EVERY).toBe(ticks(60));
    const own = () => e.units.filter((u) => u.team === TEAM_BLUE);
    for (let i = 0; i < 2 * BANNER_EVERY && e.playT < BANNER_EVERY; i++) {
      expect(own()).toEqual([]);
      e.step([]);
    }
    expect(own().map((u) => u.maxhp)).toEqual(own().map((u) => pctOf(UNITS[u.type].hp, 100 + hp)));
    expect(own().length).toBe(n);
  });

  it('cup: the gold in hand and the income', () => {
    const e = board(2), { gold, income } = E.gives[2]!;
    expect([e.team[TEAM_BLUE]!.gold, e.config.blue.income]).toEqual([plain.team[TEAM_BLUE]!.gold + gold![last]!, 100 + income![last]!]);
  });

  it('stone: the guard, ours and not theirs', () => {
    const e = board(3);
    expect(e.guards[TEAM_BLUE]!.maxhp).toBe(pctOf(GUARD.hp, 100 + E.gives[3]!.guard![last]!));
    expect(e.guards[TEAM_RED]!.maxhp).toBe(plain.guards[TEAM_RED]!.maxhp);
  });

  it('horn: a barracks where the city gives none', () => {
    const own = (e: Engine) => e.blds.filter((b) => b.team === TEAM_BLUE && b.type === 'barracks').length;
    expect([own(plain), own(board(5))]).toEqual([0, 1]);
  });
});

describe('the matches the build stays out of', () => {
  const day: MatchKind = { kind: 'daily', day: Math.floor(Date.now() / DAY) };

  it.each([['the daily challenge', day, false], ['the tutorial', { kind: 'stage', id: 0 } as MatchKind, true]] as const)('%s is the one it was', (_, m, tutorial) => {
    const r = rig(), std = makeConfig(r.config(m, tutorial));
    top(r, 5);
    expect(makeConfig(r.config(m, tutorial))).toEqual(std);
  });

  it('an online match asks for no build', () => {
    const r = rig();
    top(r, 2);
    expect(r.hub.loadout.compile(r.save, 'online')).toEqual({});
  });

  it('with the system off a quick match is the one it was', () => {
    const r = rig(0);
    r.save.meta.relics = { lv: { 5: 10 }, worn: [5, 0] };
    expect(makeConfig(r.config(QUICK))).toEqual(makeConfig(matchConfig(QUICK, r.save, 77)));
  });
});
