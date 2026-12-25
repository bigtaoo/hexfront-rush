// What the sim's events mean to the player: banners, sounds, the card pop, and the end of the
// match. The renderer draws its own effects for them (Renderer.onEvent); this is the app's part.

import type { Engine } from '../sim/engine';
import { TICK_RATE } from '../sim/fixed';
import { PHASE_END, PHASE_PLAY, SIEGE, TEAM_NONE } from '../sim/rules';
import { clockCue } from '../view/hudFx';
import type { SimEvent } from '../sim/types';
import { $ } from './dom';
import { haptics } from './haptics';
import type { Game } from './game';
import { T } from '../shared/i18n';
import { wonMatch } from './outcome';
import { FLIP_EVENTS } from './funnel';
import { SLIP_LIFE } from '../view/alerts';
import { COL, teamCol } from '../view/viewConst';

/** full: sound, visuals and flow; visual: the menu's demo; none: a fast-forward, flow only. */
export type Fx = 'full' | 'visual' | 'none';

/** The app's side of the sim's events, one per Game (Game.matchEvents). */
export class MatchEvents {
  /** When (performance.now) a building last fell, -1 before any: a stall report says how long
   *  after one it came (stallWatch.ts, D188). */
  downAt = -1;

  constructor(private readonly g: Game) {}

  /** This tick's events: the banners, sounds and card pop, and the end of the match. */
  handle(eng: Engine, fx: Fx): void {
    const g = this.g;
    const R = g.renderer;
    const S = g.sound;
    const me = g.localTeam;
    const buzz = fx === 'full' && (g.mode === 'solo' || g.mode === 'online');
    if (fx === 'full' && eng.phase === PHASE_PLAY && g.mode !== 'demo') {
      const v = clockCue(eng.limitAt - eng.elapsed(), TICK_RATE);
      if (v > 0) S.play('beep', v);
    }
    for (const e of eng.events) {
      if (e.type === 'bldDown') this.downAt = performance.now();
      if (e.team === me && FLIP_EVENTS.has(e.type)) g.tele.flipped();
      if (buzz) haptics.onEvent(e, eng, me);
      if (e.type === 'end') {
        if (g.mode !== 'demo') this.matchEnd(eng, e, fx !== 'none');
        continue;
      }
      if (fx === 'none') continue;
      R.onEvent(e);
      // taken on every event, so a cue asked for in the demo or a fast-forward is not left to sound later
      const cue = R.takeCastleCue();
      if (fx !== 'full') continue;
      const mine = e.team === me;
      switch (e.type) {
        case 'count':
          R.banner(String(e.n), { size: 96, life: 'short', color: COL.coin });
          S.play('beep');
          break;
        case 'fight':
          // the band is wood like every other banner's (BannerOpts.bandEdge); the side's colour is
          // the rule along its edges. The words are the countdown's gold, so 3-2-1-开战！ reads as one
          // line, and the band is near opaque: at 0.62 the board's own colours came through it and the
          // white words over it were the weakest thing on screen at the one moment everyone looks
          R.banner(T('fight'), {
            size: 64, life: 'medium', color: COL.coin, band: 'rgba(46,26,10,0.82)', bandEdge: teamCol(me),
          });
          S.play('go');
          break;
        case 'siege':
          // the limit falls a whole number of steps past the siege, so the bell's tick is also a
          // step: it would pop over the end banner and beep over the result sound
          if (eng.elapsed() >= eng.limitAt) break;
          R.banner(T(e.n === 1 ? 'siege' : 'siegeMore', { n: (e.n ?? 1) * SIEGE.dmgStep }), { size: 40, life: 'long', color: '#fca5a5', y: 0.3 });
          S.play('beep');
          break;
        case 'needGold':
          // the slip on the gold pill (alerts.ts) and the pill's red rim last as long as each other;
          // a second tap inside the window shakes the pill lightly and says it again quietly
          if (!mine) break;
          if (g.timers.needGoldT <= 0) {
            g.timers.needGoldT = SLIP_LIFE;
            g.ui.goldFlash = SLIP_LIFE;
            R.needGold(false);
            S.play('error');
          } else {
            g.ui.goldFlash = Math.max(g.ui.goldFlash, SLIP_LIFE * 0.75);
            if (R.needGold(true)) S.play('error', 0.35);
          }
          break;
        case 'dmg':
          // the local castle hit while the camera is elsewhere: a short throttled cue with the edge glow
          if (cue) S.play('beep', 0.5);
          break;
        case 'built':
          if (mine) S.play('build');
          break;
        case 'barracks':
          if (mine && e.unit) {
            S.play('build');
            R.card = { unit: e.unit, rarity: e.rarity ?? 0, t: 0, life: 2.2 };
            if (e.rarity === 3) {
              R.banner(T('legendary'), { size: 58, life: 'medium', color: COL.coin, band: 'rgba(120,53,15,0.6)' });
              S.play('legend');
            }
          }
          break;
        case 'mysteryNothing':
          if (mine) S.play('nothing');
          break;
        case 'mysteryWin':
          // a squad that sets off now, or a barracks standing on the tile for good
          if (mine && e.unit) {
            const bar = e.kind === 'barracks';
            R.banner(T(e.rarity === 3 ? 'legendary' : 'lucky'), { size: e.rarity === 3 ? 58 : 48, life: 'medium', color: COL.coin, y: 0.32, band: e.rarity === 3 ? 'rgba(120,53,15,0.6)' : undefined });
            R.card = { unit: e.unit, rarity: e.rarity ?? 0, n: bar ? 0 : e.n, t: 0, life: 2.4 };
            if (bar) S.play('build');
            S.play(e.rarity === 3 ? 'legend' : 'quest');
          }
          break;
        case 'spawn':
          // the cue is not played here: a troop is alive on the tick it is trained, but the view keeps
          // it in the air for BIRTH_TOTAL, so Renderer.onLand sounds it when the piece actually lands
          break;
        case 'shoot':
          S.play('shoot');
          break;
        case 'hit':
          S.play('hit');
          break;
        case 'melee':
          S.play(e.unit === 'breaker' ? 'ram' : 'melee');
          break;
        case 'heal':
          S.play('heal');
          break;
        case 'unitDown':
          S.play('pop');
          break;
        case 'bldDown':
          S.play('destroy');
          // a castle down no longer ends the match (D343): say what is left to do, for either side.
          // The last building down ends it in the same tick, and the end banner says that instead
          if (e.kind === 'base' && eng.phase !== PHASE_END) {
            R.banner(T(mine ? 'castleLost' : 'castleRazed'), { size: 34, life: 'long', color: mine ? '#fca5a5' : COL.coin, y: 0.3, band: 'rgba(46,26,10,0.62)' });
          }
          break;
        case 'guardDown':
          S.play(mine ? 'destroy' : 'quest');
          break;
        case 'guardBack':
          if (mine) S.play('spawn');
          break;
        case 'mapEvent':
          if (!mine) S.play('destroy');
          else if (e.unit) {
            R.banner(T(e.kind === 'warband' ? 'ev_warband' : 'ev_camp'), { size: 44, life: 'medium', color: COL.coin, y: 0.32 });
            R.card = { unit: e.unit, rarity: e.rarity ?? 0, n: e.n, t: 0, life: 2.2 };
            S.play('quest');
          } else S.play('coin');
          break;
        case 'income':
          if (mine) S.play('income');
          break;
        case 'quest':
          if (mine) {
            R.banner(T('questDone', { g: e.reward ?? 0 }), { size: 30, life: 'medium', color: '#86efac', y: 0.72 });
            S.play('quest');
          }
          break;
        default:
          break;
      }
    }
  }

  /** The sim says the match is over: the end banner, the replay (kept, and a solo one sent), and
   *  the results after a beat (at once after a fast-forward). */
  private matchEnd(eng: Engine, e: SimEvent, loud: boolean): void {
    const g = this.g;
    const me = g.localTeam;
    g.platform.gameplayStop();
    $('pauseBtn').classList.add('hidden');
    if (loud) {
      // an even split at the time limit counts as a win (outcome.ts)
      const won = wonMatch(e.winner, me);
      g.sound.play(won ? 'win' : 'lose');
      // the same wood band as the fight banner, not a neutral black veil: this one hangs two seconds
      // in front of the carved-wood result panel, and black over a warm board greyed the whole screen
      // out just before the panel slid in warm
      const tint = won ? '#93c5fd' : '#fca5a5';
      g.renderer.banner(won ? T('victory') : T('defeat'), {
        size: 64,
        life: 'long',
        color: tint,
        band: 'rgba(46,26,10,0.62)',
        bandEdge: tint,
      });
      // the last building falling explains itself (the winner sweeps the board); the clock running out does
      // not -- play just stops, and the player may not have been watching the top bar -- so say why
      // under it, in the result panel's own words. Same height asked for as the title, so the banner
      // stack (overlays.ts) sets it just below it, band against band; bare, it was lost among the price tags
      if (e.reason === 'time') {
        g.renderer.banner(e.winner === TEAM_NONE ? T('timeTie') : T('timeUp'), {
          size: 26,
          life: 'long',
          color: '#fde68a',
          band: 'rgba(46,26,10,0.62)',
        });
      }
    }
    g.timers.pendingResult = loud ? 2.0 : 0.01;
    g.renderer.hint = null;
    g.renderer.guide = null;
    g.renderer.goal = null;
    if (g.tut) {
      // the tutorial match is over, however it went: it is not played a second time
      g.tele.tutorialDone('match_end');
      g.tut = null;
      g.save.tutorialDone = true;
      g.persist();
    }
    if (g.mode === 'watch') return;
    g.lastReplay = eng.makeReplay(g.source.log);
    g.recorder.end();
    if (g.mode === 'solo') g.uploads?.end();
    if (g.mode === 'online') g.online.matchOver(eng, e);
  }
}
