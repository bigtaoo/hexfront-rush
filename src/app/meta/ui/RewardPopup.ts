// What was just given, one tile after the other. A tap anywhere on it goes on.

import { motion } from '../../../view/motion';
import { play, popFrames } from '../../anim';
import type { Reward } from '../core/reward';
import { el, tap } from './el';
import { M } from './MetaLang';
import type { MetaPanel, PanelCtx } from './panel';
import { RewardTile } from './RewardTile';
import { rewardName, rewardRarity } from './words';

const POP_MS = 260;
const STEP_MS = 70;
/** All of a long row is in after this, however many there are. */
const ALL_IN_MS = 900;
const LEGENDARY = 3;

export class RewardPopup implements MetaPanel {
  constructor(private readonly rewards: readonly Reward[], private readonly heading = '') {}

  title(): string {
    return this.heading || M('ui.got');
  }

  build(ctx: PanelCtx): void {
    const step = Math.min(STEP_MS, ALL_IN_MS / Math.max(1, this.rewards.length));
    const items = this.rewards.map((r, i) => {
      const it = el('span', 'm-gain', new RewardTile(r, { size: 'l', still: true }).el, el('small', '', rewardName(r)));
      play(it, popFrames(motion.reduce()), POP_MS, i * step);
      return it;
    });
    ctx.body.append(el('div', 'm-gains', ...items));
    ctx.foot.append(tap('m-tapOn', () => ctx.close(), '', M('ui.tapOn')));
    ctx.sound(this.rewards.some((r) => rewardRarity(r) === LEGENDARY) ? 'legend' : 'quest');
  }
}
