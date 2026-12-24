// The expedition's panel: what the player goes into the next fight with (the castle's hp, their power,
// the buffs taken) beside the five rivals and what each pays. The one button does what comes next: it
// turns a card when one is owed and starts the fight otherwise.

import type { MetaDeps } from '../core/metaDeps';
import { Power } from '../core/power';
import { CompareBlock, type CompareRow } from '../ui/CompareBlock';
import { Countdown } from '../ui/Countdown';
import { CurrencyPill } from '../ui/CurrencyPill';
import { el, text } from '../ui/el';
import { MetaButton } from '../ui/MetaButton';
import { icon, MetaIcon } from '../ui/MetaIcon';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { ProgressBar } from '../ui/ProgressBar';
import { RowList } from '../ui/RowList';
import type { RowItem } from '../ui/ListRow';
import { BUFFS } from './buffs';
import { buffIcon, buffName, buffValue, foeIcon, foeName, foeWay } from './expedText';
import { STEPS, type ExpedRun } from './exped';
import './exped.css';

const FULL = 100;

export class ExpedPanel implements MetaPanel {
  private off: Array<() => void> = [];
  /** Writes everything over as the save now has it; the last build's. */
  private draw: () => void = () => undefined;
  private ctx: PanelCtx | null = null;
  private list: RowList | null = null;
  /** The first build only: the panel stays up while a fight it started is on its way to the board. */
  private settled = false;
  private dealt = false;

  constructor(private readonly deps: Pick<MetaDeps, 'hub' | 'launch'>) {}

  build(ctx: PanelCtx): void {
    const { hub } = this.deps, exped = hub.registry.get('exped');
    if (!this.settled) exped.abandon();
    this.settled = true;
    this.ctx = ctx;
    const pill = new CurrencyPill('rw_medal', 0, M('ui.good.medal'), () => ctx.open('exped.shop'));
    const state = el('p', 'm-exped-state'), hp = new ProgressBar(0, FULL);
    hp.el.setAttribute('aria-label', M('exped.castle'));
    const castle = el('div', 'm-exped-castle', new MetaIcon('st_castle', 'm').el, el('div', 'm-exped-hp', el('span', 'm-exped-word', M('exped.castle')), hp.el));
    const side = new CompareBlock([]);
    const time = new Countdown({ until: hub.clock.now() + hub.clock.left('day'), now: () => hub.clock.now(), onEnd: () => this.draw() });
    const rows = (this.list = new RowList([]));
    const go = new MetaButton({ label: '', onTap: () => this.go() });
    const shop = new MetaButton({ label: M('ui.sys.shop'), kind: 'wood', icon: 'rw_medal', onTap: () => ctx.open('exped.shop') });
    this.draw = () => {
      const run = exped.run(), hand = exped.hand(run), live = !run.over && run.step < STEPS;
      pill.set(hub.wallet.count('medal'));
      text(state, this.state(run));
      hp.set(run.castle, FULL, M('exped.share', { n: run.castle }));
      castle.classList.toggle('hidden', !live); // what it last went in with says nothing once it is over
      side.set(this.side(run));
      rows.set(this.rows(run));
      time.set({ until: hub.clock.now() + hub.clock.left('day'), words: (t) => M(live ? 'exped.until' : 'exped.next', { t }) });
      go.set({
        label: hand ? M('exped.draw') : live ? M('exped.fight', { n: run.step + 1 }) : M('exped.fightNone'),
        kind: hand ? 'gold' : 'go',
        off: !live || !hub.gate.open('exped'),
      });
    };
    this.draw();
    ctx.head.append(pill.el);
    ctx.body.append(el(
      'div', 'm-split m-exped',
      el(
        'div', 'm-sec',
        state,
        castle,
        side.el,
        el('p', 'm-hint m-exped-hint', M('exped.rules')),
        time.el,
      ),
      rows.el,
    ));
    ctx.foot.append(shop.el, go.el);
    go.el.dataset.main = '';
    const again = (): void => this.draw();
    this.off = [() => time.stop(), hub.bus.on('open', again), hub.bus.on('grant', again), hub.bus.on('spend', again)];
  }

  /** The next rival is brought in sight: on a phone held upright the later ones are below the edge
   *  (D557). Back from a fight won the cards are laid out without being asked for, once. */
  shown(): void {
    this.sight();
    if (this.dealt || !this.deps.hub.registry.get('exped').hand()) return;
    this.dealt = true;
    this.cards();
  }

  private sight(): void {
    this.list?.el.querySelector('.m-row.me')?.scrollIntoView({ block: 'nearest' });
  }

  drop(): void {
    for (const stop of this.off.splice(0)) stop();
  }

  private go(): void {
    const exped = this.deps.hub.registry.get('exped');
    if (exped.hand()) this.cards();
    else if (!exped.fight(this.deps.launch, foeName)) this.draw(); // the day went over while it was up
  }

  private cards(): void {
    this.ctx?.open('exped.buffs', () => {
      this.draw();
      this.sight(); // the card taken is a line more above the list
    });
  }

  private state(run: ExpedRun): string {
    if (run.step >= STEPS) return M('exped.clear');
    return M(run.over ? 'exped.over' : 'exped.won', { n: run.step, max: STEPS });
  }

  /** What the next fight is gone into with. The repair is left out: it is in the castle's hp. */
  private side(run: ExpedRun): CompareRow[] {
    const taken = BUFFS.flatMap((b, i) => {
      const times = b === 'heal' ? 0 : run.buffs.filter((x) => x === i).length;
      return times ? [{ label: buffName(b), icon: buffIcon(b), now: buffValue(b, times) }] : [];
    });
    const power = Power.of(this.deps.hub.registry.get('exped').side(run));
    return [{ label: M('exped.mine'), icon: 'st_power', now: String(power) }, ...taken];
  }

  private rows(run: ExpedRun): RowItem[] {
    const exped = this.deps.hub.registry.get('exped');
    return Array.from({ length: STEPS }, (_, i) => {
      const style = exped.style(i, run), power = el('span', 'm-exped-power', icon('st_power'), String(exped.foe(i, '', run).power));
      power.setAttribute('aria-label', `${M('ui.power')} ${power.textContent}`);
      return {
        key: String(i),
        icon: foeIcon(style),
        title: `${i + 1}. ${foeName(style)}`,
        sub: foeWay(style),
        right: power,
        rewards: exped.reward(i),
        state: i < run.step ? 'taken' as const : i === run.step && !run.over ? 'me' as const : 'plain' as const,
      };
    });
  }
}
