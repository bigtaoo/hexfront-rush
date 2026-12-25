// The player's career: what the old lobby kept in its corner. The codex, the achievements, the
// leaderboard, the settings and the how-to are the game's own screens still; the record stands here.

import { STAGE_COUNT, totalStars } from '../../campaign';
import { masteryTotal } from '../../mastery';
import { shownTitle } from '../../masteryRewards';
import { T } from '../../../shared/i18n';
import type { MetaHub } from '../core/metaHub';
import { el, tap } from '../ui/el';
import type { IconName } from '../ui/iconList';
import { M } from '../ui/MetaLang';
import { icon } from '../ui/MetaIcon';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { StatTable } from '../ui/StatTable';
import type { HomeDoor, OldButton } from './HomeDoor';

const DOORS: ReadonlyArray<{ readonly id: OldButton; readonly icon: IconName; readonly name: () => string }> = [
  { id: 'codexBtn', icon: 'in_codex', name: () => T('aCodex') },
  { id: 'achBtn', icon: 'in_achievements', name: () => T('achievements') },
  { id: 'menuBoardBtn', icon: 'in_board', name: () => T('leaderboard') },
  { id: 'setBtn', icon: 'in_settings', name: () => T('settings') },
  { id: 'howBtn', icon: 'in_record', name: () => T('howto') },
];

export class CareerPanel implements MetaPanel {
  constructor(private readonly hub: MetaHub, private readonly door: HomeDoor) {}

  title(): string {
    return M('home.career');
  }

  build(ctx: PanelCtx): void {
    const { save } = this.hub, { door } = this;
    const title = shownTitle(save.title, masteryTotal(save.codex).tiers);
    ctx.body.append(
      el('div', 'm-sec m-home-doors', ...DOORS.filter((d) => door.has(d.id)).map((d) =>
        tap('m-tapOn m-home-door', () => door.press(d.id), '', icon(d.icon, 'm'), el('span', 'm-fitWord', d.name())))),
      el('div', 'm-sec', title >= 0 && el('p', 'm-home-title', T(`ttl_${title}`)), new StatTable([
        { label: M('home.wins'), value: String(save.wins) },
        { label: M('home.losses'), value: String(save.losses) },
        { label: T('boardSub'), value: `${totalStars(save.stages)}/${STAGE_COUNT * 3}` },
        { label: M('home.dailyWins'), value: String(save.dailyWins) },
      ]).el),
    );
  }
}
