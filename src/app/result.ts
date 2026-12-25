// The results panel (index.html #result, a cream board): the title and the reason, the tiles
// held by each side, the stars, the time against the stage's best, both sides' match stats
// (matchStats.ts), the achievements just earned, and the buttons. What the match earns is
// recorded here too: the record, the goals, the best time, the daily count, the achievements and
// the leaderboards. A replay's result counts for nothing.

import { TICK_RATE } from '../sim/fixed';
import { TEAM_BLUE, TEAM_NONE, TEAM_RED, enemyOf } from '../sim/rules';
import type { MatchResult } from '../sim/types';
import { achievementsMet, newOnes } from './achievements';
import { timesOf, fmtTime, playedOnce, recordGoals, showStars } from './campaignUi';
import { motion } from '../view/motion';
import { play, popFrames } from './anim';
import { BoardScores } from './boardScores';
import { Confetti } from './confetti';
import { $, countUp, updateRecord } from './dom';
import type { Game } from './game';
import { T } from '../shared/i18n';
import { lossReason } from './lossReason';
import { FAST_SHARE, LuckModel } from './luckModel';
import { dayNumber } from './campaign';
import { STAT_ROWS, type SideStats } from './matchStats';
import { ResultRewards, STRIP_AT } from './meta/rewards/ResultRewards';
import { wonMatch } from './outcome';
import { settleFocus } from './panelKeys';

/** The results panel, kept by the game (`game.result`). */
export class ResultPanel {
  /** Which reveal is the latest: an older one's timer leaves the panel to it. */
  private revealing = 0;
  /** The paper thrown over the board on a win. */
  private readonly confetti = new Confetti();
  /** Till when (performance.now ms) the board behind holds its last frame (holdsBoard). */
  private boardTill = 0;
  /** What the match brought: the strip under the stats and the three cards. */
  private readonly rewards: ResultRewards;

  constructor(private readonly g: Game) {
    this.rewards = new ResultRewards(g);
  }

  /** The results are being left: the confetti still in the air comes down with them. */
  leave(): void {
    this.confetti.stop();
    this.rewards.leave();
  }

  /** The board behind keeps its last frame while the results come in (boot.ts hands this to
   *  QualityRuntime): the reveal's pieces and the board redrawn under them, both at once, were more
   *  than a phone's GPU could draw, and the Galaxy A16 showed a second of 100-190 ms frames (D195). */
  holdsBoard(now: number): boolean {
    return this.g.state === 'result' && (now < this.boardTill || this.rewards.holds(now));
  }

  /** The panel for `res` (null: a replay cut short, the page was hidden or left). */
  show(res: MatchResult | null): void {
    const g = this.g;
    g.state = 'result';
    const me = g.localTeam, foe = enemyOf(me), save = g.save, m = g.match, st = g.stats;
    // an even split at the time limit is a win for both sides (outcome.ts)
    const won = !!res && wonMatch(res.winner, me);
    const lost = !!res && res.winner === foe;
    const solo = g.mode === 'solo' && !!res;
    const counted = g.mode === 'solo' || g.mode === 'online';
    // whole seconds as the clock showed them (hud.ts floors): rounding put the card a second past
    // the clock, and a par could fail with the clock still on it
    const secs = Math.floor(g.eng.elapsed() / TICK_RATE);
    let got: ReturnType<typeof recordGoals> = null;
    let best: { had: number; now: number } | null = null;
    let fresh: string[] = [];
    if (counted) {
      if (won) save.wins++;
      else if (lost) save.losses++;
      else save.draws++;
      const daily = save.dailyWins;
      if (solo) got = recordGoals(m, save, won, st.taken(me), st.eventsTotal, secs);
      // a match played without luck (the daily, the tutorial) does not feed it
      if (solo && g.eng.fortune.luckOf(me) >= 0) LuckModel.note(save, won ? 'won' : lost ? 'lost' : 'draw', lost && res.reason === 'razed' && secs < g.eng.config.limit * FAST_SHARE, dayNumber(Date.now()));
      const times = solo ? timesOf(save, m) : null;
      if (times && 'id' in m) {
        while (times.length <= m.id) times.push(0);
        const had = times[m.id]!;
        if (won && (!had || secs < had)) times[m.id] = secs;
        best = { had, now: times[m.id]! };
      }
      if (solo) {
        const mine = st.side(g.eng, me), feats = g.meta.feats();
        const a = achievementsMet({
          match: m, won, skirmish: save.skirmish, taken: mine.events, total: st.eventsTotal, secs, peak: mine.peak, legend: st.legend,
          stages: save.stages, hard: save.hard, streak: save.streak, healed: feats.healed, razed: feats.razed,
        });
        fresh = newOnes(a, save.ach);
        save.ach |= a;
      }
      g.meta.bank();
      g.persist();
      const scores = new BoardScores(save);
      if (got && m.kind === 'stage' && got.now & ~got.before) g.platform.submitScore('stars', scores.stars);
      if (save.dailyWins > daily) g.platform.submitScore('daily', scores.daily);
    }
    showStars(m, got, won && solo, lost && solo, save, st.taken(me));
    // a loss says what lost it, from this match's numbers; the general tip stays where none stands out
    const why = lost && solo ? lossReason(st.side(g.eng, me), st.side(g.eng, foe)) : null;
    if (why) $('resTip').textContent = T(why.key, why.vars);
    if (m.kind === 'elite' && lost && solo) g.screens.elite.lost($('resTip'), m.id, g.hub.power());
    g.ads.showRetry(lost && solo, true);
    $('againBtn').textContent = T(playedOnce(m) && g.mode !== 'online' ? 'resume' : got && !won ? 'retry' : 'playAgain');
    const title = $('resultTitle');
    title.textContent = !res ? T('replayOver') : won ? T('victory') : lost ? T('defeat') : T('draw');
    title.className = won ? 'win' : lost ? 'lose' : 'draw';
    // the crest over the title: a crown in a laurel for a win, a cracked shield for a loss, none for
    // a draw or a replay; the panel's data-out lights the rays behind the board (index.html, D164)
    const out = !res ? 'none' : won ? 'win' : lost ? 'lose' : 'draw';
    const crest = $('resCrest') as HTMLImageElement;
    crest.classList.toggle('hidden', out !== 'win' && out !== 'lose');
    if (out === 'win' || out === 'lose') crest.src = out === 'win' ? 'ui/crown.webp' : 'ui/shield.webp';
    const reason = !res ? null : res.reason;
    $('resultReason').textContent =
      reason === null ? '' : reason === 'razed' ? T(won ? 'razedWon' : lost ? 'razedLost' : 'razedAll') : reason === 'forfeit' ? (won ? T('rivalLeft') : T('youLeft')) : res!.winner === TEAM_NONE ? T('timeTie') : T('timeUp');
    $('watchBtn').classList.toggle('hidden', !g.watchMode.toWatch());
    // the team's colour by class: an inline background took the chip's gloss (--gloss) with it
    $('chipMe').className = `chip ${me === TEAM_BLUE ? 'b' : 'r'}`;
    $('chipFoe').className = `chip ${me === TEAM_BLUE ? 'r' : 'b'}`;

    const time = $('resTime');
    const parts = res ? [T('resTime', { t: fmtTime(secs) })] : [];
    if (best && won && best.now === secs && best.had !== secs) parts.push(T('newBest'));
    else if (best?.now) parts.push(T('bestTime', { t: fmtTime(best.now) }));
    time.textContent = parts.join(' · ');
    time.classList.toggle('hidden', !res);
    statsTable(st.side(g.eng, me), st.side(g.eng, foe), me);
    const ach = $('resAch');
    ach.innerHTML = fresh.map(() => `<div>${MEDAL}<span><i>${T('achNew')}: </i><b></b></span></div>`).join('');
    ach.querySelectorAll('b').forEach((b, i) => (b.textContent = T(`ach_${fresh[i]}`)));
    ach.classList.toggle('hidden', !fresh.length);
    g.meta.notice(ach);

    // one main button: "Next stage" after a stage won (then "Play again" is plain wood), otherwise
    // "Retry" / "Play again"; two green buttons side by side left the eye nowhere to go
    $('againBtn').classList.toggle('wood', !$('nextBtn').classList.contains('hidden'));
    updateRecord(save);
    // Game.showResult says next that the match is over, and what it pays comes in then
    this.rewards.show($('result'), counted);
    // the buttons are held before the panel is shown: show() settles a key's focus, and with them
    // usable then it went straight to "Play again", where a held Enter pressed it natively
    const panel = $('result');
    panel.dataset.revealing = '';
    panel.dataset.out = out;
    this.boardTill = performance.now() + BOARD_HOLD_MS;
    g.show('result');
    const still = () => g.state === 'result';
    this.reveal(panel, motion.reduce(), still);
    if (won) this.confetti.throw(panel.querySelector<HTMLElement>('.confetti')!, motion.reduce(), CONFETTI_AT);
    else this.confetti.stop();
    const blue = res ? res.blue : g.eng.team[TEAM_BLUE]!.tiles;
    const red = res ? res.red : g.eng.team[TEAM_RED]!.tiles;
    countUp($('resMe'), me === TEAM_BLUE ? blue : red, chipAt('#chipMe'), still);
    countUp($('resFoe'), me === TEAM_BLUE ? red : blue, chipAt('#chipFoe'), still);
    if (counted) g.tele.note({ luck_help: st.luckHelp });
    const tag = counted ? g.tele.end(won ? 'won' : lost ? 'lost' : 'draw', res?.reason ?? 'none') : undefined;
    if (counted) g.platform.level(won ? 'level_completed' : 'level_failed', tag);
    // the break after this match is tagged as this match was (the tutorial as the tutorial)
    g.ads.matchOver(tag);
  }

  /** The results' entrance (anim.ts popFrames). With reduced motion the card only fades in, and the
   *  buttons still wait out HOLD_MS. Once it is over a key's focus goes to the main button. */
  private reveal(panel: HTMLElement, calm: boolean, still: () => boolean): void {
    if (calm) play(panel.querySelector('.card')!, popFrames(true), 200);
    else {
      for (const [sel, at] of REVEAL) {
        for (const el of panel.querySelectorAll<HTMLElement>(sel)) if (el.getClientRects().length) play(el, popFrames(false, sel === '.card' ? 6 : 18), POP_MS, at);
      }
      for (const b of panel.querySelectorAll('.stars .new b')) play(b, popFrames(false), NEW_STAR[1], NEW_STAR[0]);
    }
    const mine = ++this.revealing;
    setTimeout(() => {
      if (mine !== this.revealing) return;
      delete panel.dataset.revealing;
      if (still()) settleFocus('result');
    }, revealEnd(calm));
  }
}

/** The results come in a piece at a time, top to bottom: [selector, start ms]. The whole card is
 *  in sight within half a second (the buttons and the stats used to wait 0.75 to 1.05 s, the
 *  bottom half of the card an empty cream board till then). The rewards' strip is made a moment after
 *  show(), when the match's pay is in: ResultRewards.ts plays its piece, at the time that stands here. */
export const REVEAL: readonly (readonly [string, number])[] = [
  ['.card', 0], ['#resCrest', 30], ['#resultReason', 40], ['#resultTitle', 80], ['#chipMe', 130], ['#chipFoe', 190], ['#resTime', 230],
  ['#resStars', 260], ['#resStats', 290], ['#resTip', 320], ['.m-rewards-bar', STRIP_AT], ['#retryBoost', 340], ['.row', 360], ['#watchBtn', 380], ['#resAch', 400],
];
/** How long the board holds still under the results coming in (holdsBoard): the last piece is in
 *  at 0.68 s, and the GPU is still drawing the new layers for half a second after. */
export const BOARD_HOLD_MS = 1200;
/** The confetti leaves the board's top as the crown lands. */
const CONFETTI_AT = 200;
/** How long one piece takes to pop in, and a star won just now after its row is in. */
export const POP_MS = 280;
export const NEW_STAR: readonly [number, number] = [420, 380];
/** The buttons take no tap and no key for this long at least (index.html #result[data-revealing],
 *  panelKeys.ts usableButton): Space or Enter still held from the match's last moment pressed
 *  "Play again" before the player had read a word of the result. */
export const HOLD_MS = 600;

const chipAt = (sel: string): number => REVEAL.find(([s]) => s === sel)?.[1] ?? 0;

/** When the reveal is over and the buttons are live: the last piece in, and never before HOLD_MS. */
export function revealEnd(calm: boolean): number {
  if (calm) return HOLD_MS;
  const last = Math.max(...REVEAL.map(([, at]) => at + POP_MS), NEW_STAR[0] + NEW_STAR[1]);
  return Math.max(HOLD_MS, last);
}


/** A medal (a painted wooden toy, public/ui/icons/; no emoji: Playgama 4.3.2): a ribbon and a gold disc with a star. */
export const MEDAL =
  '<img class="medal" src="ui/icons/medal.webp" alt="">';

/** Both sides' stats, one row each; the better side's number is marked. */
function statsTable(you: SideStats, rival: SideStats, me: number): void {
  const rows = STAT_ROWS;
  const yc = me === TEAM_BLUE ? 'b' : 'r', rc = me === TEAM_BLUE ? 'r' : 'b';
  const cell = (v: number, o: number, c: string) => `<td class="${c}${v > o ? ' up' : ''}">${v}</td>`;
  $('resStats').innerHTML =
    `<tr><th></th><th class="${yc}">${T('you')}</th><th class="${rc}">${T('rival')}</th></tr>` +
    rows.map(([key, f]) => `<tr><th>${T(key)}</th>${cell(you[f], rival[f], yc)}${cell(rival[f], you[f], rc)}</tr>`).join('');
}
