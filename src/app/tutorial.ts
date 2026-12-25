// The first match's tutorial: a hint line and a pointing hand, in the order the first chapter's
// tip gives (chtip_greenfield: mines first, then barracks). Step 0 asks for the gold mine, step 1
// for a barracks, step 2 marks the nearest map event (a chest or a camp: first to flip it takes it)
// and points at the card that starts the way there, step 3 says how to win and then it is done for
// good. Each step moves on when the player has done what it asks (stepDone), never on a clock
// alone; a step the player does not take up still gives way after STEP_GIVE_UP, so a player who
// plays their own way is not held by a line they have chosen to ignore.
// It is always played on TUTORIAL_SEED: the same map and the same cards (cardLayout.ts), with a
// mine, a barracks and a mystery among the six cards around the castle, as on every map.
// Game holds one (Game.tut) while the tutorial runs, and steps it each frame (update); it lets go of
// it when the last step is over.
// Its first line waits for the fight banner (FIGHT_WAIT): the line and the hand came up on the very
// frame "FIGHT!" did, under it, and the one thing a new player reads first was hidden by the other.
// The match it runs in opens with the opening hold (TUTORIAL_HOLD, engine.ts holding): the rival
// stands still while the player is still learning the first two cards.

import { cardCost } from '../sim/economy';
import { NTILES } from '../sim/hex';
import { baseTile, type Tile } from '../sim/map';
import { OFFER_LIST, PHASE_PLAY } from '../sim/rules';
import type { Game } from './game';
import { HINT_MINE } from './hints';
import { BANNER_LIFE } from '../view/banners';
import { T } from '../shared/i18n';

/** The tutorial's map: a meadow. */
export const TUTORIAL_SEED = 2;
/** A step's lesson stays up at least this long, even when the player has already done what the
 *  step asks. Without it a lesson the player had run ahead of could not be read: a barracks built
 *  before step 1 opened met it on that frame and its line showed for one frame (16 ms). */
export const MIN_READ = 3;
/** Seconds after which a step gives way although its own action was not taken, as long as the
 *  player has flipped some card since it opened (step 0, 1: they are playing, just not as told) --
 *  or, for the last two, which ask for no particular card, at all. The first two wait for a card
 *  of the step's own: a player who has flipped none in it has not taken it up yet (for step 1 the
 *  mine step 0 asked for does not count), and the line is all they have to go on. */
export const STEP_GIVE_UP = [25, 25, 20, 12] as const;

/** Seconds the first step waits after the fight starts: the "FIGHT!" banner's life (events.ts
 *  shows it with life 'medium'), so the first line and the hand come up as it goes. */
export const FIGHT_WAIT = BANNER_LIFE.medium;
/** The tutorial match's opening hold, seconds (EngineConfig.hold, DECISIONS.md "开局让步"): the
 *  rival stands still and the clock does not run until the player has a barracks, for at most this
 *  long. Long enough for a slow first mine and barracks (steps 0 and 1 give way at 25 s each only to
 *  a player who flips something), short enough that a player who does nothing still meets a rival. */
export const TUTORIAL_HOLD = 45;

/** Each step's line. */
const STEP_KEYS = ['tip_mine', 'tip_barracks', 'tip_event', 'tip_win'] as const;

/** The kind of card a step asks for (its hand looks for one), or null: any card. */
const STEP_KIND: readonly (string | null)[] = ['mine', 'barracks', null, null];

/** Whether the player has done what `step` asks: the mine, the barracks, a card flipped since the
 *  step opened (the way to the event, and after it the next move of their own). */
export function stepDone(step: number, built: { mine: number; barracks: number }, flipped: number, base: number): boolean {
  if (step === 0) return built.mine >= 1;
  if (step === 1) return built.barracks >= 1;
  return flipped > base;
}

export class Tutorial {
  /** Seconds in this step. */
  t = 0;
  /** Cards the player had flipped when this step opened (built.* summed): step 2 and 3 move on
   *  with the next one. Absent: none counted yet (a step that opens counts them). */
  base?: number;

  constructor(
    private readonly g: Game,
    public step = 0,
    /** Seconds of play still to wait before the first line (FIGHT_WAIT for a tutorial that starts
     *  at its beginning; none for one picked up at a later step). */
    public wait = step === 0 ? FIGHT_WAIT : 0,
  ) {}

  /** The map event step 2 is about: the one nearest the own castle, or null when none is left. */
  goal(): Tile | null {
    if (this.step !== 2) return null;
    const eng = this.g.eng;
    const home = eng.tiles[baseTile(this.g.localTeam)]!;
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
   *  tap that could not work. Now step 0 takes a gold mine and step 1 a barracks, nearest the own
   *  castle (where the camera opens); step 2 takes the card nearest the event, the first paving stone of the
   *  way there, and the event itself is marked by `goal` without a hand on it. With no gold for
   *  any of them the hand goes, and the hint line goes on teaching. */
  target(): Tile | null {
    const { eng, localTeam: me } = this.g;
    const step = this.step;
    const tm = eng.team[me]!;
    const to = step === 2 ? this.goal() : step < 2 ? eng.tiles[baseTile(me)]! : null;
    if (!to) return null;
    let best: Tile | null = null;
    let bd = Infinity;
    for (let i = 0; i < NTILES; i++) {
      const oi = tm.offers[i]!;
      if (oi < 0 || cardCost(oi) > tm.gold) continue;
      const t = eng.tiles[i]!;
      const kind = STEP_KIND[step];
      if (t.bld || (kind && OFFER_LIST[oi]!.kind !== kind)) continue;
      const d = (t.x - to.x) ** 2 + (t.y - to.y) ** 2;
      if (d < bd) {
        bd = d;
        best = t;
      }
    }
    return best;
  }

  /** One frame: the line, the hand and the mark for this step, and the next step when it is due.
   *  pace: the sim's (matchLoop.ts frame), which the banners' clock runs at too (renderer.ts draw). */
  update(dt: number, pace = 1): void {
    const g = this.g;
    const eng = g.eng;
    if (eng.phase !== PHASE_PLAY) return;
    if (this.wait > 0) {
      // the fight banner is still up: no line, no hand, and the step has not opened yet (its
      // telemetry and its clocks start when it shows)
      this.wait -= dt * pace;
      return;
    }
    g.tele.tutorial(this.step);
    const b = eng.team[g.localTeam]!.built;
    const total = b.mine + b.tower + b.barracks + b.mystery;
    this.base ??= total;
    this.t += dt;
    const R = g.renderer;
    R.guide = this.target();
    R.goal = this.goal();
    // step 2 with no event left on the map has nothing to show: it is done
    const nothing = this.step === 2 && !R.goal;
    R.hint = nothing ? null : T(STEP_KEYS[this.step]!);
    const done = nothing || stepDone(this.step, b, total, this.base);
    // steps 0 and 1 give way only to a player who has flipped a card in them; 2 and 3 to anyone
    const gaveUp = this.t > STEP_GIVE_UP[this.step]! && (this.step >= 2 || total > this.base);
    if (!(this.t > MIN_READ && done) && !gaveUp && !nothing) return;
    // a step with nothing to show was neither done nor given way: the funnel says it was skipped
    g.tele.stepEnd(nothing ? 'skipped' : done);
    if (this.step === 0 && b.mine > 0) {
      // the mine has been taught: the first-time hint that would say it again is not needed
      g.save.hints |= HINT_MINE;
    }
    if (this.step < STEP_KEYS.length - 1) {
      this.step++;
      this.t = 0;
      this.base = total;
      return;
    }
    R.hint = null;
    R.guide = null;
    R.goal = null;
    g.save.tutorialDone = true;
    g.persist();
    g.tut = null;
    g.tele.tutorialDone('steps');
  }
}
