// Relics in matches as the game sets them up: the stone and the ram, which work through what the power
// weighs least, at their first level and their last; and a relic with the talent line that goes the
// same way, all of its 50 points, on a player of 1600. `v same without`: what the two are worth.
// `v equal power`: against one as strong whose strength is all in the troops, which should come out even.

import { RELICS_ECONOMY, type RelicStat } from '../../../src/app/meta/core/economy/relics';
import { LoadoutDraft, type MetaSide } from '../../../src/app/meta/core/loadoutDraft';
import { Power } from '../../../src/app/meta/core/power';
import { TalentTree } from '../../../src/app/meta/talent/talentTree';
import { checked, type Side } from '../loadoutArg';
import { BUILDS, sideOf } from './builds';
import { versus, type Case } from './calibCase';
import { side, upTo, type Gives } from './stack';
import { down } from './talentPoints';

const CUP = 2, STONE = 3, RAM = 4;

/** Relic `id` at level `lv`: everything but the banner and the horn's barracks. */
const relic = (id: number, lv: number): Gives => (d) => {
  const at = (k: RelicStat): number => RELICS_ECONOMY.gives[id]?.[k]?.[lv - 1] ?? 0;
  d.gold(at('gold')).all(at('hp'), at('atk'));
  for (const k of ['income', 'guard', 'tower', 'raze'] as const) d.more(k, at(k));
};
const line = (l: number): Gives => (d) => down(l, 50).forEach((n, i) => TalentTree.give(i, n, d));

const pit = (name: string, a: MetaSide, b: MetaSide): Case =>
  versus(`${name}, power x${(Power.of(a) / Power.of(b)).toFixed(3)}`, checked(a as Side), checked(b as Side));

export const relicStack = (): Case[] => {
  const alone = [[STONE, 1], [RAM, 1], [STONE, 10], [RAM, 10]].map(([id, lv]) => {
    const d = new LoadoutDraft();
    relic(id!, lv!)(d);
    return pit(`${id === STONE ? 'stone' : 'ram'} ${lv} v standard`, d.side(), {});
  });
  const base = sideOf(Power.of, BUILDS.player!, 1600);
  const both = ([['ram + attack', RAM, 0], ['stone + defence', STONE, 1], ['cup + economy', CUP, 2]] as const).flatMap(([name, id, l]) => {
    const a = side(base, (d) => {
      relic(id, RELICS_ECONOMY.lvMax)(d);
      line(l)(d);
    });
    return [pit(`${name} at 1600 v same without`, a, side(base)), pit(`${name} at 1600 v equal power`, a, upTo(base, Power.of(a)))];
  });
  return [...alone, ...both];
};
