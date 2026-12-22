// The breakthroughs on their way into the match, and the texts' numbers out of the match's table. Needs the
// engine that knows the traits (v44, docs/meta/engine-2.md); on an older one it is skipped.

import { beforeAll, describe, expect, it } from 'vitest';
import { ENGINE_VERSION, UNIT_KEYS } from '../../../sim/rules';
import { grownSave, metaRig } from '../../../test/metaRig';
import { metaLang } from '../ui/MetaLang';
import { AscendSystem, TIERS } from './ascend';
import { TraitText } from './traitText';

beforeAll(() => metaLang.load());

const rig = () => metaRig({ save: grownSave(), makers: { ascend: (h) => new AscendSystem(h) } });
/** A side without any trait does not carry the field at all. */
const traits = (side: object): number[] => (side as { trait?: number[] }).trait ?? UNIT_KEYS.map(() => 0);

describe.skipIf(ENGINE_VERSION < 44)('the traits in the loadout', () => {
  it('are the breakthroughs made, troop by troop', () => {
    const r = rig(), want = UNIT_KEYS.map((_, u) => u % (TIERS + 1));
    want.forEach((n, u) => (r.save.meta.ascend[u] = AscendSystem.bits(n)));
    expect(traits(r.hub.loadout.compile(r.save, 'quick'))).toEqual(want);
  });

  it('are not there for one who made none, nor for a tier with a gap under it', () => {
    const r = rig();
    r.save.meta.ascend.fill(4);
    expect(traits(r.hub.loadout.compile(r.save, 'quick'))).toEqual(UNIT_KEYS.map(() => 0));
  });

  it('each make the player stronger', () => {
    UNIT_KEYS.forEach((_, u) => {
      const r = rig();
      let was = r.hub.power();
      for (let n = 1; n <= TIERS; n++) {
        const power = r.hub.power(r.hub.trial((meta) => void (meta.ascend[u] = AscendSystem.bits(n))));
        expect(power).toBeGreaterThan(was);
        was = power;
      }
    });
  });

  it('have a name and three numbers on the panel', () => {
    for (const key of UNIT_KEYS) {
      const t = new TraitText(key), tiers = [1, 2, 3].map((n) => t.value(n));
      expect([t.known, new Set(tiers).size, tiers.includes('')]).toEqual([true, TIERS, false]);
      expect(t.says(2)).not.toMatch(/ascend\.|\{|undefined|NaN/);
    }
  });
});
