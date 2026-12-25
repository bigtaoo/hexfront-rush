// The arena itself: the tier and the points in it, what a promotion match is about, the ground the
// matches are on, the ways to the tier road, the season and the board, and the button to the next match.

import type { MetaDeps } from '../core/metaDeps';
import { bigOf, KING, nextBig } from '../core/tierTable';
import { ARENA_ECONOMY } from '../core/economy/arena';
import { Countdown } from '../ui/Countdown';
import { el, fill } from '../ui/el';
import { HeroHead } from '../ui/HeroHead';
import type { RowItem } from '../ui/ListRow';
import { MetaButton } from '../ui/MetaButton';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { ProgressBar } from '../ui/ProgressBar';
import { RowList } from '../ui/RowList';
import type { ArenaSystem } from './arena';
import { GroundTile } from './GroundTile';
import { roomOf, streakMore } from './Ladder';
import { groundName, signed, tierIcon, tierName } from '../ui/tierFace';
import type { SeasonArg } from './SeasonPanel';
import './arena.css';

export class ArenaPage implements MetaPanel {
  private off: Array<() => void> = [];
  private ctx: PanelCtx | null = null;

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  build(ctx: PanelCtx): void {
    this.ctx = ctx;
    const { hub } = this.deps, arena = hub.registry.get('arena'), a = hub.save.meta.arena;
    // a match left in a way nobody told the arena of is counted here at the latest
    arena.leave();
    const hero = new HeroHead({ icon: tierIcon(a.rank), name: '' });
    const bar = new ProgressBar(0, 1, 'count', 'gold');
    const streak = el('p', 'm-arena-streak'), promo = el('div', 'm-arena-promo'), land = el('div', 'm-arena-ground');
    const list = new RowList([]);
    const clock = arena.seasons ? new Countdown({ until: hub.clock.now() + hub.clock.left('season'), now: () => hub.clock.now() }) : null;
    let shown = -1;
    const draw = (): void => {
      const s = hub.save.meta.arena, king = s.rank >= KING;
      hero.set({ icon: tierIcon(s.rank), name: tierName(s.rank), power: hub.power(), sub: M('arena.record', { w: s.wins, l: s.losses }) });
      bar.set(king ? 1 : s.pts, king ? 1 : roomOf(s.rank), king ? M('arena.points', { n: s.pts }) : 'count');
      const more = streakMore(s.streak);
      streak.textContent = s.streak > 1 ? M('arena.streak', { n: s.streak }) + (more ? ` · ${M('arena.streakMore', { n: signed(more) })}` : '') : '';
      fill(promo, ...(s.promo ? [
        el('b', '', M('arena.promo')), el('p', '', M('arena.promoHint', { s: tierName(nextBig(s.rank).rank), n: ARENA_ECONOMY.promoKeep })),
      ] : []));
      if (shown !== bigOf(s.rank)) {
        shown = bigOf(s.rank);
        fill(land, new GroundTile(shown).el, el(
          'div', '', el('b', '', groundName(s.rank)),
          !king && el('small', '', M('arena.groundNext', { t: tierName(nextBig(s.rank).rank), s: groundName(nextBig(s.rank).rank) })),
        ));
      }
      list.set(this.rows(ctx, arena, clock));
    };
    draw();
    ctx.body.append(el('div', 'm-split', el('div', 'm-sec', hero.el, bar.el, streak, el('p', 'm-arena-rule', M('arena.rule')), promo), el('div', 'm-sec', land, list.el)));
    ctx.foot.append(new MetaButton({ label: M('ui.page.battle'), icon: 'nav_battle', onTap: () => ctx.open('arena.match') }).el);
    this.off = [...(['open', 'grant', 'spend', 'arena', 'season'] as const).map((e) => hub.bus.on(e, draw)), () => clock?.stop()];
    if (arena.left) {
      const n = arena.left.points;
      arena.left = null;
      ctx.toast(n ? M('arena.leftLost', { n: signed(n) }) : M('arena.leaveLoses'), 'in_arena');
    }
  }

  /** A season's reward given while the player was away is told of here, once (D552). */
  shown(): void {
    if (this.deps.hub.save.meta.arena.told >= 0) this.ctx?.open('arena.season', { told: true } satisfies SeasonArg);
  }

  drop(): void {
    for (const f of this.off.splice(0)) f();
  }

  private rows(ctx: PanelCtx, arena: ArenaSystem, clock: Countdown | null): RowItem[] {
    const { hub } = this.deps, s = hub.save.meta.arena, waits = s.best - s.road, next = s.road + 1;
    const rows: RowItem[] = [{
      key: 'road', icon: 'in_road', title: M('arena.road'),
      sub: next > KING ? M('arena.roadDone') : waits > 0 ? M('arena.roadWait', { n: waits }) : tierName(next),
      ...(next > KING ? {} : { rewards: arena.road(next) }),
      button: { label: waits > 0 ? M('ui.claim') : M('ui.go'), kind: waits > 0 ? 'gold' : 'wood', dot: waits > 0, onTap: () => ctx.open('arena.road') },
    }];
    if (s.owed >= 0) {
      rows.push({
        key: 'owed', icon: 'in_season', title: M('arena.seasonEnd'), sub: tierName(s.owed), rewards: arena.owed(),
        button: { label: M('ui.claim'), kind: 'gold', dot: true, onTap: () => ctx.open('arena.season') },
      });
    }
    if (clock) rows.push({ key: 'season', icon: 'in_season', title: M('arena.season'), sub: M('arena.seasonBest', { s: tierName(s.peak) }), right: clock.el });
    if (arena.board?.ready) {
      rows.push({
        key: 'board', icon: 'in_board', title: M('arena.board'), sub: M('arena.boardSub'),
        button: { label: M('ui.go'), kind: 'wood', onTap: () => ctx.open('arena.board') },
      });
    }
    return rows;
  }
}
