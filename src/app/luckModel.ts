// The player's luck (D169): how much the next solo match tilts the player's own cards and flips
// their way (sim/rules.ts LUCK, SideSetup.luck), read off how their last matches went. A player
// who keeps losing gets a kinder deal, one who is winning the deal as printed; nothing on screen
// says so, and it never weakens the rival (that is the relief's, campaignUi.ts, and it is told).
//
//   slump   one more for each solo loss (at most SLUMP_MAX), two fewer for a win, back to 0 after
//           two wins in a row; the tier is slump - 1, so one loss is noise and the second counts
//   fast    a loss where the last building fell before FAST_SHARE of the limit: one tier more for
//           the next match (a rout says more than a close one)
//   floors  a new player (fewer than NEWBIE matches) and one back after RETURN_DAYS away get
//           tier 1 at least: the safety nets and a light tilt while they find their feet again
//   caps    the Hard campaign HARD_CAP at most (it is chosen for its difficulty); the daily
//           challenge, the tutorial and online play none at all (-1: the same odds for everyone),
//           and a match played without luck does not feed it either (a hard daily seed says
//           nothing about how the campaign is going)
//   quit    a solo match left from the pause menu (Menu, Restart) after QUIT_MIN seconds counts as
//           a loss: the player most likely to walk out of a match is the one being beaten in it

import { LUCK_MAX } from '../sim/rules';
import type { MatchKind } from './campaignUi';
import type { Save } from './save';

export const SLUMP_MAX = 4;
export const NEWBIE = 3;
export const RETURN_DAYS = 3;
export const HARD_CAP = 1;
export const FAST_SHARE = 0.6;
export const QUIT_MIN = 30;

export class LuckModel {
  /** The tier a solo match `m` is played at, on day `today` (campaign.ts dayNumber). */
  static tier(save: Save, m: MatchKind, today: number): number {
    if (m.kind === 'daily') return -1;
    if (m.kind === 'stage' && !m.hard && m.id === 0 && !save.tutorialDone) return -1;
    let t = Math.min(Math.max(save.slump - 1, 0), LUCK_MAX);
    if (save.fastLoss) t++;
    if (save.wins + save.losses + save.draws < NEWBIE) t = Math.max(t, 1);
    if (save.lastDay >= 0 && today - save.lastDay >= RETURN_DAYS) t = Math.max(t, 1);
    if (m.kind === 'stage' && m.hard) t = Math.min(t, HARD_CAP);
    return Math.min(t, LUCK_MAX);
  }

  /** A solo match ended: `fast` when it was lost by the last building falling before FAST_SHARE of its limit. */
  static note(save: Save, outcome: 'won' | 'lost' | 'draw', fast: boolean, today: number): void {
    if (outcome === 'won') {
      save.winRun++;
      save.slump = save.winRun >= 2 ? 0 : Math.max(0, save.slump - 2);
    } else {
      save.winRun = 0;
      if (outcome === 'lost') save.slump = Math.min(SLUMP_MAX, save.slump + 1);
    }
    save.fastLoss = outcome === 'lost' && fast;
    save.lastDay = today;
  }

  /** A solo match played at `luck` was left `secs` in, before its end: a loss when it ran with luck
   *  and long enough not to be a misplaced tap or a reroll of the map. True when it was noted. */
  static quit(save: Save, luck: number, secs: number, today: number): boolean {
    if (luck < 0 || secs < QUIT_MIN) return false;
    LuckModel.note(save, 'lost', false, today);
    return true;
  }
}
