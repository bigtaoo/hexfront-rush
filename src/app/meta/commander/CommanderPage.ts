// The commander's panel: the level and the way to the next one, the power and where it comes from,
// and the road, level by level, open at the player's own. The road scrolls under the head, so both
// are in sight together; lying down it stands beside it.

import { COMMANDER_ECONOMY, COMMANDER_MAX, xpAt, xpStep } from '../core/economy/commander';
import { POWER } from '../core/economy/power';
import type { MetaDeps } from '../core/metaDeps';
import { el, fill, text } from '../ui/el';
import { Face } from '../ui/Face';
import { HeroHead } from '../ui/HeroHead';
import { MetaButton } from '../ui/MetaButton';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { ProgressBar } from '../ui/ProgressBar';
import { RewardTrack, type TrackSide } from '../ui/RewardTrack';
import './commander.css';

const LEVELS = Array.from({ length: COMMANDER_MAX - 1 }, (_, i) => i + 2).filter((lv) => COMMANDER_ECONOMY.road(lv).length > 0);
const LOOKS: Record<'done' | 'ready' | 'locked', TrackSide['state']> = { done: 'taken', ready: 'ready', locked: 'plain' };

export class CommanderPage implements MetaPanel {
  private off: Array<() => void> = [];
  private track: RewardTrack | null = null;

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  build(ctx: PanelCtx): void {
    const { hub } = this.deps, sys = hub.registry.get('commander');
    const face = new Face(), pick = el('button', 'm-tapOn m-commander-face', face.el, el('small', '', M('ui.good.frame')));
    pick.type = 'button';
    pick.addEventListener('click', () => ctx.open('commander.frames'));
    const hero = new HeroHead({ icon: 'avatar', art: pick, name: M('commander.name') });
    const xp = new ProgressBar(0, 1), parts = el('p', 'm-hint');
    const take = (to?: number): void => {
      const got = sys.claim(to);
      if (got.length) ctx.gain(got);
    };
    const track = (this.track = new RewardTrack([''], take));
    const all = new MetaButton({ label: M('ui.claimAll'), onTap: () => take() });

    const show = (): void => {
      const { save } = hub, lv = sys.level(), waits = sys.dots(save) > 0;
      hero.set({ lv, power: hub.power() });
      face.me(sys.frames.worn);
      if (lv < COMMANDER_MAX) xp.set(save.meta.xp - xpAt(lv), xpStep(lv));
      else xp.set(1, 1, M('ui.max'));
      const from = sys.powerParts();
      const sum = [`${M('commander.std')} ${POWER.STANDARD}`, ...from.map((p) => `${M(`ui.sys.${p.id}`)} ${p.n < 0 ? '−' : '+'}${Math.abs(p.n)}`)];
      if (from.length) fill(parts, ...sum.flatMap((s, i) => (i < sum.length - 1 ? [el('span', '', `${s} ·`), ' '] : [el('span', '', s)])));
      else text(parts, M('commander.grow'));
      track.set(lv, LEVELS.map((n) => ({ lv: n, sides: [{ rewards: sys.reward(n), state: LOOKS[sys.state(n)] }] })));
      all.set({ off: !waits, dot: waits });
    };
    show();

    ctx.body.classList.add('m-commander-body');
    ctx.body.append(
      el('div', 'm-commander-head', hero.el, xp.el, parts),
      el('div', 'm-commander-road scroll', track.el),
    );
    ctx.foot.append(new MetaButton({ label: M('ui.career'), kind: 'wood', onTap: () => ctx.open('home.career') }).el, all.el);
    // the levels and the power change under the panel: a gift taken here, a troop raised over it
    const { bus } = hub;
    this.off = [bus.on('open', show), bus.on('grant', show), bus.on('spend', show), bus.on('frameWorn', show)];
  }

  shown(): void {
    this.track?.reveal();
  }

  drop(): void {
    for (const stop of this.off.splice(0)) stop();
  }
}
