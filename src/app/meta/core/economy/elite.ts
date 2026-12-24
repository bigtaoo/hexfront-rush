// The elite campaign's numbers (owner: the `elite` session; META-PLAN.md 9.4, docs/meta/econ.md): the
// recommended power by stage and what a stage pays. The rival's own numbers are not here: they are
// tuned so that the recommended power means what it says (campaign.ts ELITE, docs/meta/elite.md).

import { g, gifts, type Gift } from '../gift';

export const ELITE_ECONOMY = {
  /** The recommended power: of the first and of the last of the 42 stages, in even steps between
   *  (a player of this power wins half the time). */
  from: 1250,
  to: 2050,
  /** What a rival wears by chapter, about what a player of the recommended power has then (docs/meta/elite.md 9):
   *  the grade (-1: none yet) and forged level of six pieces of gear, the grades of the mounts, the
   *  skins owned, one star each. */
  kit: [
    { grade: -1, lv: 0, mounts: [], skins: [] },
    { grade: 0, lv: 0, mounts: [], skins: [] },
    { grade: 0, lv: 1, mounts: [2], skins: [6] },
    { grade: 1, lv: 1, mounts: [3, 1], skins: [6, 7] },
    { grade: 1, lv: 2, mounts: [4, 2, 1], skins: [6, 7, 8] },
    { grade: 2, lv: 2, mounts: [5, 3, 2], skins: [0, 6, 7, 8] },
  ] satisfies { grade: number; lv: number; mounts: number[]; skins: number[] }[],
  /** One time only, by chapter (0 to 5): the clear, the events' star, the par's. */
  clear: (c: number, boss: boolean): Gift[] => gifts(g('crowns', 150 + 50 * c), g('breakcard', boss ? 2 : 1), g('shard', 2 + c), g('gems', boss ? 60 : 0)),
  events: (c: number): Gift[] => gifts(g('plans', 6 + 2 * c)),
  par: (c: number): Gift[] => gifts(g('shard', 2 + c), g('gems', 5)),
  /** Won again, once a day over all the stages: the one repeatable source of breakthrough cards. */
  daily: [g('breakcard', 1), g('shard', 2)],
} as const;
