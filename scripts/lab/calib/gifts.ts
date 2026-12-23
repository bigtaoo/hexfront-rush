// What a player has from the start of a match, put together as the game does it (LoadoutDraft, so with its
// `lead`): the cup and the horn alone, the city at its steps, and the two together. A gift that is
// worth less than nothing shows here (docs/meta/relics.md 2).

import { gainOf } from '../../../src/app/meta/city/gains';
import { BUILDINGS } from '../../../src/app/meta/core/metaState';
import { RELICS_ECONOMY } from '../../../src/app/meta/core/economy/relics';
import { LoadoutDraft, type MetaSide } from '../../../src/app/meta/core/loadoutDraft';
import { versus, type Case } from './calibCase';

type Worn = readonly ['cup' | 'horn', number];

/** All four buildings at level `city` (0: no city), and a relic. */
export function gift(city: number, worn?: Worn): MetaSide {
  const d = new LoadoutDraft();
  let camp = -1;
  if (city) {
    const [castle, mine, tower, barracks] = BUILDINGS.map((b) => gainOf(b, city));
    d.more('castle', castle!.level).more('guard', castle!.step).more('income', mine!.level).gold(mine!.step);
    d.more('tower', tower!.level).towers(tower!.step).all(barracks!.level, 0);
    camp = barracks!.step;
  }
  if (worn) {
    const [id, lv] = worn, g = RELICS_ECONOMY.gives[id === 'cup' ? 2 : 5]!, at = (k: 'gold' | 'income' | 'hp' | 'camp'): number => g[k]?.[lv - 1] ?? 0;
    d.gold(at('gold')).more('income', at('income')).all(at('hp'), 0);
    camp += at('camp');
  }
  return d.barracks(camp).side();
}

/** The city's percentages without what its steps put on the board. */
function bare(city: number): MetaSide {
  const { gold: _g, towers: _t, barracks: _b, lead: _l, ...rest } = gift(city);
  return rest;
}

const name = ([id, lv]: Worn): string => `${id} ${lv}`;

/** Against the standard side the top city wins nine in ten, and nothing on top of that shows: so the city's gifts
 *  meet the same city without them, and a relic worn in a top city meets that city without it. */
export const gifts = (): Case[] => {
  const cups: Worn[] = [['cup', 1], ['cup', 5], ['cup', 10]], horns: Worn[] = [['horn', 1], ['horn', 10]];
  return [
    ...[...cups, ...horns].map((w) => versus(name(w), gift(0, w))),
    ...[10, 20, 30].map((lv) => versus(`city ${lv}: what its steps give`, gift(lv), bare(lv))),
    ...[cups[0]!, cups[2]!, ...horns].map((w) => versus(`${name(w)} in city 30`, gift(30, w), gift(30))),
  ];
};
