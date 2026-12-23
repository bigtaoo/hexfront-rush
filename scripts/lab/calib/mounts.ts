// The mounts at their top grade (core/economy/mounts.ts, docs/meta/mounts.md): three of a kind riding, which
// is as much of one kind as a side can have, against the standard side and against a side as strong in
// the plain way (`units`). By the acceptance lines the first wins what its power says and the second
// comes out even; how the kinds differ shows between the lines.

import { Power } from '../../../src/app/meta/core/power';
import { LoadoutDraft, type MetaSide } from '../../../src/app/meta/core/loadoutDraft';
import { MOUNTS_ECONOMY as E } from '../../../src/app/meta/core/economy/mounts';
import { bonusOf } from '../../../src/app/meta/mounts/bonus';
import { units } from '../loadoutArg';
import { versus, type Case } from './calibCase';

const NAMES = ['goat', 'boar', 'ram', 'stag', 'bear', 'lizard', 'griffin', 'turtle'];

/** These kinds riding at `grade`, the main one first, on troops this many percent up. */
function riding(ids: readonly number[], grade: number, on = 0): MetaSide {
  const d = new LoadoutDraft();
  ids.forEach((id, post) => {
    const b = bonusOf({ id, grade }, post);
    d.all(b.hp / 10, b.atk / 10);
    for (const s of ['income', 'tower', 'guard', 'raze', 'castle'] as const) d.more(s, b[s] / 10);
  });
  d.all(on);
  return d.side();
}

/** The plain side of about this power. */
function plain(power: number): MetaSide {
  let p = 100;
  while (Power.of(units(p + 1) as MetaSide) <= power) p++;
  return units(p) as MetaSide;
}

const says = (a: MetaSide, b: MetaSide = {}): string => `power ×${(Power.of(a) / Power.of(b)).toFixed(3)}`;

export const mounts = (): Case[] => {
  const kinds = E.kinds.map((_, i) => ({ name: NAMES[i]!, side: riding([i, i, i], E.gradeMax) }));
  const mixed = [3, 0, 5], top = riding(mixed, E.gradeMax);
  return [
    ...kinds.map((k) => versus(`${k.name} v standard, ${says(k.side)}`, k.side)),
    ...kinds.map((k) => ({ ...k, b: plain(Power.of(k.side)) })).map((k) => versus(`${k.name} v units ${k.b.unitHp![0]}, ${says(k.side, k.b)}`, k.side, k.b)),
    versus(`mixed v standard, ${says(top)}`, top),
    ...[7, 5].map((g) => versus(`mixed grade ${g} v standard, ${says(riding(mixed, g))}`, riding(mixed, g))),
    versus(`mixed on troops +60% v the same without, ${says(riding(mixed, E.gradeMax, 60), riding([], 1, 60))}`, riding(mixed, E.gradeMax, 60), riding([], 1, 60)),
  ];
};
