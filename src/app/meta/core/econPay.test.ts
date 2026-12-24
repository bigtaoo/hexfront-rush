import { describe, expect, it } from 'vitest';
import { againPay } from '../../../../scripts/lab/econPay';
import { GOAL_WIN, STAGE_COUNT } from '../../campaign';
import { freshSave } from '../../save';
import { MatchPay } from '../rewards/MatchPay';
import { REWARDS_ECONOMY } from './economy/rewards';
import type { MatchDone } from './metaBus';
import type { MetaHub } from './metaHub';

describe('the simulation’s pay for a stage won before', () => {
  it('is the game’s own, for every stage at every power', () => {
    const save = freshSave();
    let power = 0;
    const pay = new MatchPay({ save, power: () => power } as unknown as MetaHub);
    for (let id = 0; id < STAGE_COUNT; id++) {
      save.meta.paid.normal[id] = save.meta.paid.hard[id] = GOAL_WIN;
      for (power = 400; power <= 4000; power += 73) {
        for (const hard of [false, true]) {
          for (const won of [false, true]) {
            const less = pay.less({ mode: 'stage', won, secs: 300, kind: { kind: 'stage', id, hard } } as unknown as MatchDone, 0);
            const whole = { pct: 100, cards: (won ? REWARDS_ECONOMY.win : REWARDS_ECONOMY.lose).cards };
            const { pct, cards } = less?.why === 'stage' ? less : whole;
            expect(againPay({ id, hard }, won, power), `${id} ${hard} ${won} at ${power}`).toEqual({ pct, cards });
          }
        }
      }
    }
  });
});
