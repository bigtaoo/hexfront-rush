// The elite rival's loadout: as strong as the table says with its gear, mounts and skins counted in.

import { describe, expect, it } from 'vitest';
import { ELITE, STAGE_COUNT, STAGES_PER_CHAPTER } from '../../campaign';
import { ELITE_ECONOMY as E } from '../core/economy/elite';
import { Power } from '../core/power';
import { RivalLoadout } from '../core/rivalLoadout';
import { wearKit } from './eliteKit';
import { eliteLoadout } from './eliteRival';

const ids = Array.from({ length: STAGE_COUNT }, (_, id) => id);

describe('the elite rival\'s loadout', () => {
  it('comes to the table\'s power on every stage, in every style', () => {
    for (const id of ids) for (let style = 0; style < 5; style++) {
      expect(Math.abs(Power.of(eliteLoadout(id, ELITE[id]!.loadout, style)) - ELITE[id]!.loadout)).toBeLessThanOrEqual(5);
    }
  });

  it('has the income the table holds it at, whatever its power', () => {
    const held = ids.filter((id) => ELITE[id]!.income !== undefined);
    expect(held).toHaveLength(1);
    for (const id of held) for (const power of [ELITE[id]!.loadout, 1500]) expect(eliteLoadout(id, power, 4).income).toBe(ELITE[id]!.income);
    expect(eliteLoadout(held[0]!, 1500, 4, 100).income).toBe(100);
  });

  it('wears more in every chapter, and nothing in the first', () => {
    const grown = RivalLoadout.forPower(1500, 0, 1), worth = E.kit.map((_, c) => Power.of(wearKit(grown, c, 0, 1)));
    expect(worth[0]).toBe(Power.of(grown));
    for (let c = 1; c < STAGE_COUNT / STAGES_PER_CHAPTER; c++) expect(worth[c]).toBeGreaterThan(worth[c - 1]!);
  });

  it('adds the kit to a weak side too, and leaves nothing stale', () => {
    expect(wearKit({ income: 99, style: 1 }, 5, 1, 1).income ?? 100).toBeGreaterThanOrEqual(100);
    expect(wearKit({ style: 3 }, 0, 3, 1)).toEqual({ style: 3 });
  });
});
