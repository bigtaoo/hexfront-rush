// The first match's tutorial: a hint line and a pointing hand. Step 0 asks for any card, step 1
// for a barracks (or moves on after a while), step 2 marks the nearest map event (a chest or a
// camp: first to flip it takes it) and points at the card that starts the way there, step 3 says
// how to win and then it is done for good.
// It is always played on TUTORIAL_SEED: the same map and the same cards (cardLayout.ts), with a
// mine, a barracks and a mystery among the six cards around the castle, as on every map.

import { cardCost } from '../sim/economy';
import type { Engine } from '../sim/engine';
import { NTILES } from '../sim/hex';
import { baseTile, type Tile } from '../sim/map';
import { OFFER_LIST, PHASE_PLAY } from '../sim/rules';
import type { Game } from './game';
import { T } from './i18n';

/** The tutorial's map: a meadow. */
export const TUTORIAL_SEED = 2;
/** A step's lesson stays up at least this long, even when the player has already done what the
 *  next step asks. Without it the barracks lesson could not be read: the hand in step 0 points at
 *  the nearest card the player can pay for, which on the tutorial's own map is the barracks, so
 *  building it met step 1 on the frame it opened and its line showed for one frame (16 ms). */
const MIN_READ = 3;

export interface Tutorial {
  step: number;
  /** Seconds in this step. */
  t: number;
}

/** The map event step 2 is about: the one nearest the own castle, or null when none is left. */
export function guideGoal(eng: Engine, me: number, step: number): Tile | null {
  if (step !== 2) return null;
  const home = eng.tiles[baseTile(me)]!;
  let best: Tile | null = null;
  let bd = Infinity;
  for (const t of eng.tiles) {
    if (!t.event) continue;
    const d = (t.x - home.x) ** 2 + (t.y - home.y) ** 2;
    if (d < bd) {
      bd = d;
      best = t;
    }
  }
  return best;
}

/** Where the hand points: a card the player can flip right now, or nowhere.
 *
 *  The hand TAPS, so it may only ever tap something a tap would do: a card on the player's own
 *  frontier that their gold pays for. It used to point at the nearest card even when the player
 *  could not pay for any (a tap on it does nothing), and in step 2 at the map event itself, which
 *  sits out in the open, several tiles from anything the player can flip -- the player was shown a
 *  tap that could not work. Now step 0 takes any card and step 1 a barracks, nearest the own castle
 *  (where the camera opens); step 2 takes the card nearest the event, the first paving stone of the
 *  way there, and the event itself is marked by `guideGoal` without a hand on it. With no gold for
 *  any of them the hand goes, and the hint line goes on teaching. */
export function guideTarget(eng: Engine, me: number, step: number): Tile | null {
  const tm = eng.team[me]!;
  const to = step === 2 ? guideGoal(eng, me, step) : step < 2 ? eng.tiles[baseTile(me)]! : null;
  if (!to) return null;
  let best: Tile | null = null;
  let bd = Infinity;
  for (let i = 0; i < NTILES; i++) {
    const oi = tm.offers[i]!;
    if (oi < 0 || cardCost(oi) > tm.gold) continue;
    const t = eng.tiles[i]!;
    if (t.bld || (step === 1 && OFFER_LIST[oi]!.kind !== 'barracks')) continue;
    const d = (t.x - to.x) ** 2 + (t.y - to.y) ** 2;
    if (d < bd) {
      bd = d;
      best = t;
    }
  }
  return best;
}

export function updateTutorial(g: Game, dt: number): void {
  const tut = g.tut;
  const eng = g.eng;
  if (!tut || eng.phase !== PHASE_PLAY) return;
  g.tele.tutorial(tut.step);
  tut.t += dt;
  const b = eng.team[g.localTeam]!.built;
  const total = b.mine + b.tower + b.barracks + b.mystery;
  const R = g.renderer;
  R.guide = guideTarget(eng, g.localTeam, tut.step);
  R.goal = guideGoal(eng, g.localTeam, tut.step);
  switch (tut.step) {
    case 0:
      R.hint = T('tip_build');
      if (total >= 1) Object.assign(tut, { step: 1, t: 0 });
      break;
    case 1:
      R.hint = T('tip_barracks');
      if (tut.t > MIN_READ && (b.barracks >= 1 || tut.t > 18)) Object.assign(tut, { step: 2, t: 0 });
      break;
    case 2:
      R.hint = T('tip_event');
      if (tut.t > 8) Object.assign(tut, { step: 3, t: 0 });
      break;
    case 3:
      R.hint = T('tip_win');
      if (tut.t > 6) {
        R.hint = null;
        R.guide = null;
        R.goal = null;
        g.save.tutorialDone = true;
        g.persist();
        g.tut = null;
        g.tele.tutorialDone('steps');
      }
      break;
  }
}
