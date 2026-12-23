// The season's page: which month it is and how long it runs, where the player stands in the pass and
// the arena, what its end does; and, the first time a new one is met, how the last one ended and what
// was paid for it. It comes by itself then (pass.ts greets); having been shown is having been seen.

import type { MetaDeps } from '../core/metaDeps';
import { Countdown } from '../ui/Countdown';
import { el } from '../ui/el';
import { HeroHead } from '../ui/HeroHead';
import type { RowItem } from '../ui/ListRow';
import { MetaButton } from '../ui/MetaButton';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { RewardRow } from '../ui/RewardRow';
import { RowList } from '../ui/RowList';
import { PASS_ECONOMY as P } from '../core/economy/pass';
import type { PassSystem } from './pass';
import { tierIcon, tierName } from '../arena/tierFace';
import { passName, seasonName } from './passWords';
import './pass.css';

export class SeasonPage implements MetaPanel {
  private clock: Countdown | null = null;
  /** Kept over a change of the language: by then it has been seen, and is still on the screen. */
  private last: ReturnType<PassSystem['ended']> | undefined;

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  title(): string {
    return M('pass.season');
  }

  build(ctx: PanelCtx): void {
    const { hub } = this.deps, sys = hub.registry.get('pass');
    sys.look();
    const { last = (this.last = sys.ended()) } = this, book = sys.book();
    this.clock = new Countdown({ until: hub.clock.now() + hub.clock.left('season'), now: () => hub.clock.now(), words: (left) => M('pass.ends', { t: left }) });
    const hero = new HeroHead({ icon: 'in_season', name: seasonName(hub.save.meta.pass.season) });
    hero.el.querySelector('.m-heroText')!.append(this.clock.el);

    const rows: RowItem[] = [{ key: 'pass', icon: 'in_pass', title: passName(book.tier), right: M('ui.lv', { n: book.level }) }];
    if (hub.gate.open('arena')) {
      const { rank, peak } = hub.save.meta.arena;
      rows.push({ key: 'tier', icon: tierIcon(rank), title: tierName(rank), sub: M('pass.peak', { name: tierName(peak) }) });
    }
    ctx.body.classList.add('m-pass-season');
    ctx.body.append(el('div', 'm-split', hero.el, el('div', 'm-sec', ...(last ? this.ended(last) : []), new RowList(rows).el, el('p', 'm-hint', M('pass.turn')))));
    ctx.foot.append(new MetaButton({ label: M('pass.toPass'), onTap: () => ctx.open('pass') }).el);
  }

  private ended(last: NonNullable<ReturnType<PassSystem['ended']>>): HTMLElement[] {
    const lv = Math.floor(last.xp / P.activity);
    return [el(
      'section', 'm-pass-last',
      el('h3', '', M('pass.over', { name: seasonName(last.season) })),
      el('p', '', `${passName(last.tier)} · ${M('ui.lv', { n: lv })}`),
      el('p', 'm-hint', M(last.gifts.length ? 'pass.paidOut' : 'pass.allTaken')),
      ...(last.gifts.length ? [new RewardRow(last.gifts).el] : []),
    )];
  }

  shown(): void {
    this.deps.hub.registry.get('pass').seasonSeen();
  }

  drop(): void {
    this.clock?.stop();
  }
}
