// The built-in opponent (drives a team when the config says so; deterministic, own Prng stream).
// It plays by the same rule as a person: every half second or so it may flip one card. It values
// each offer (x10 integers) by what it has, saves up when the best card on the board is not
// affordable yet, and plans where things go: mines toward the back where they are safe, barracks
// and towers toward the front (later in the match, the further forward the better). Once its army
// is at the troop cap, more common barracks are little use: it saves for the better barracks and
// gambles on mysteries, whose troops come on top of the cap. Map events pull it: a card on an
// event's tile or next to it is worth the event too, and the cards on the way there a share of it.
//
// Its skill (the side's setup, setup.ts) sets how well it does all that: a beginner taps slowly,
// half at random, never saves up and walks past the chests; the standard AI (AI_SKILL_STD, the
// best) is the one above (AI_SKILLS). Its style leans its taste toward one kind of card
// (AI_STYLES): a rival with a character, for the campaign.

import { cardCost } from './economy';
import type { Engine } from './engine';
import { ticks } from './fixed';
import { hexDist, idx, inMap, NTILES, ROWS } from './hex';
import { enemyOf, EVENT_LIST, OF_BAR1, OF_BAR2, OF_BAR3, OF_MINE, OF_TOWER, OFFER_LIST, TEAM_RED, unitCap, UNITS } from './rules';

/** One skill level.
 *    think, span  ticks between taps: think plus up to span more
 *    noise        a random amount up to this is added to each card's score (scores run ~2000-30000)
 *    save         saves up for the best card on the board
 *    lure         percent of a map event's worth it sees
 *    place        plans where things go (mines back, the rest forward)
 *    cap          knows the troop cap (saves for better barracks and mysteries once at it)
 *    guard        builds towers when its castle is threatened
 * Trials (scripts/lab/aiLab.ts) found nothing that beats the standard level by more than chance
 * before the healer and the siege ram (D265, D272): quicker taps, less noise, valuing new cards
 * seen or Barracks III higher all came out even, and weighting a kind of card wrong only loses
 * (mines at 30% won 10%). A harder rival comes from the setup's handicaps instead. The skilled
 * level still beat the expert 52% on v39; slower taps, more noise and half the lure bring it to
 * ~40% (D331). Against the expert the steps are now beginner ~12%, easy ~25%, skilled ~40%
 * (960 games each, D332). Keeping the expert's barracks off tiles an enemy tower or ram reaches
 * also closed the gap, but sent 13-23% of expert mirrors to the time limit. */
export interface AiSkill {
  think: number;
  span: number;
  noise: number;
  save: boolean;
  lure: number;
  place: boolean;
  cap: boolean;
  guard: boolean;
}
export const AI_SKILLS: readonly AiSkill[] = [
  { think: 145, span: 90, noise: 30000, save: false, lure: 0, place: false, cap: false, guard: false },
  { think: 75, span: 45, noise: 20000, save: false, lure: 50, place: false, cap: false, guard: true },
  { think: 60, span: 40, noise: 8000, save: true, lure: 50, place: true, cap: false, guard: true },
  { think: 15, span: 16, noise: 400, save: true, lure: 100, place: true, cap: true, guard: true },
];

/** Buildings left, its castle down, at which the AI takes any card it can afford (D343). */
const LAST_STAND = 3;

/** Percent weights on what each kind of card is worth: mines, towers, barracks, mysteries.
 *  0 balanced, 1 builder (economy first), 2 warlord (barracks), 3 turtle (towers), 4 gambler
 *  (mysteries). Each wins about half against the balanced one (the builder a little more,
 *  55-58%; `npm run ladder -- styles`): a style changes how the rival plays, not how hard it is.
 *
 *  The balanced weights are the peak, not a round number picked for looks: a sweep of the tower
 *  weight alone against the balanced AI, 120 matches a point with the colours swapped, won 46% at
 *  0, 48% at 50, 50% at 100, 38% at 200 and 25% at 400. So a tower is worth about what it costs,
 *  and the balance report's line that the side with more towers wins 2% of matches is the other
 *  way round: a side builds towers because its castle is already in trouble. */
export const AI_STYLES: readonly (readonly number[])[] = [
  [100, 100, 100, 100],
  [150, 60, 90, 120],
  [100, 40, 125, 110],
  [110, 200, 90, 90],
  [90, 60, 90, 250],
];
const KIND_IX = { mine: 0, tower: 1, barracks: 2, mystery: 3 } as const;

/** What a map event is worth to the AI, on valueOf's scale. */
const TROOP_WORTH = [8, 15, 30, 50];
export const eventWorth = (ev: number): number => {
  const d = EVENT_LIST[ev];
  return ((d.gold / 2) | 0) + d.troops * TROOP_WORTH[d.rarity];
};

/** The built-in opponent at work (Engine.aiPlayer): one think for one team. When it thinks next is
 *  the engine's state (Engine.ai); this keeps none of its own. */
export class AiPlayer {
  private readonly e: Engine;

  constructor(e: Engine) {
    this.e = e;
  }

  update(team: number): void {
    const e = this.e;
    const ai = e.ai[team];
    if (--ai.decideT > 0) return;
    const rng = e.rngAi(team);
    const setup = e.setupOf(team);
    const k = AI_SKILLS[setup.skill]!;
    const style = AI_STYLES[setup.style]!;
    ai.decideT = k.think + rng.int(k.span + 1);
    const T = e.team[team];
    /** How far forward row r is, from 0 (own back edge) to ROWS-1 (the enemy's). */
    const fwd = (r: number) => (team === TEAM_RED ? r : ROWS - 1 - r);
    const s = e.economy.standingOf(team);
    const el = e.elapsed();
    const capped = k.cap && T.units >= unitCap(el, e.siegeAt) - 2;
    // threats are read off the way to its castle, or once that is rubble to the nearest building it
    // has left (D343); with only a few left each one is a life, so it builds whatever it can afford
    // and builds it at the back, where the enemy reaches it last
    const flow = e.remnants.goalField(team);
    const lastStand = !e.remnants.castleOf(team) && e.remnants.standing(team) <= LAST_STAND;
    let threat = 0;
    // a ram (D264) is read from further off and counts three: it walks past the field to the
    // buildings, and a tower is the one thing that stops it before it gets there. Each troop counts
    // for what it is with its side's loadout (SidePower.weight, 100 for a standard one), summed in
    // hundredths and cut to whole troops at the end
    if (k.guard) for (const u of e.units) {
      if (!u.alive || u.team === team || u.tile < 0) continue;
      const ram = UNITS[u.type].prefer === 'bld';
      if (flow[u.tile] <= (ram ? 7 : 5)) threat += (ram ? 3 : 1) * e.power.weight(u.team, u.type);
    }
    threat = Math.trunc(threat / 100);

    const valueOf = (oi: number): number => ((baseValue(oi) * style[KIND_IX[OFFER_LIST[oi].kind]]!) / 100 + (lastStand ? 40 : 0)) | 0;
    const baseValue = (oi: number): number => {
      switch (oi) {
        case OF_MINE: return s.mine < 3 ? 95 : s.mine < 6 ? (el < ticks(120) ? 80 : 55) : s.mine < 9 ? 35 : 15;
        case OF_TOWER: return s.tower >= 5 ? 15 : 20 + 25 * threat;
        case OF_BAR1: return capped ? 20 : s.barracks < 4 ? 75 : 50;
        case OF_BAR2: return capped ? 70 : 85;
        case OF_BAR3: return 140;
        // the mystery: a gamble (troops, or now and then a barracks; the ground around it only
        // when it gives something, D223); best when gold piles up
        default: return capped || T.gold >= 200 ? 55 : 30;
      }
    };
    // the map events still waiting pull the cards near them: a card on an event or next to it takes
    // it (D166), so it is worth the event too, a card up to 2 tiles short of that a share of it. The worth is spread outwards from each
    // event, not searched for from each card: a few events reach 37 tiles each, while every card on
    // the board asking every event cost a few thousand hex distances twice a second, and that was
    // most of what a match against the built-in opponent spent its time on.
    const lureAt = new Int32Array(NTILES);
    const foe = enemyOf(team);
    if (k.lure) {
      for (const b of e.tiles) {
        // an event on the other side's ground cannot be taken, from its tile or from beside it
        if (!b.event || b.owner === foe) continue;
        const worth = eventWorth(b.event);
        // every step between two tiles moves a row and a column by at most one, so three hexes out
        // cannot leave this box
        for (let c = b.c - 3; c <= b.c + 3; c++) {
          for (let r = b.r - 3; r <= b.r + 3; r++) {
            if (!inMap(c, r)) continue;
            const d = hexDist(c, r, b.c, b.r);
            if (d <= 3) lureAt[idx(c, r)] += d <= 1 ? worth : ((worth * (5 - d)) / 6) | 0;
          }
        }
      }
    }
    const lure = (ti: number): number => ((lureAt[ti]! * k.lure) / 100) | 0;
    // the price of each card: fixed, so this is the same list every think
    const cost = OFFER_LIST.map((_, oi) => cardCost(oi));
    // the best card that is affordable within a few seconds (a jackpot card: within half a
    // minute or so) is worth saving for, unless the castle is under attack
    let top = 0;
    if (k.save) {
      for (let ti = 0; ti < NTILES; ti++) {
        const oi = T.offers[ti];
        if (oi < 0) continue;
        const v = valueOf(oi) + lure(ti);
        if (cost[oi]! <= T.gold + (v >= 120 && !threat && !lastStand ? 200 : 40)) top = Math.max(top, v);
      }
    }
    let best = -1, bestScore = 0;
    for (let ti = 0; ti < NTILES; ti++) {
      const oi = T.offers[ti];
      if (oi < 0 || cost[oi]! > T.gold) continue;
      const v = valueOf(oi) + lure(ti);
      // not worth it (unless the gold piles up with nothing better), or save for the better card
      if ((v < 25 && T.gold < 150) || v * 10 < top * 7) continue;
      const r = fwd(e.tiles[ti].r);
      // where: mines at the back, the rest toward the front
      const place = !k.place ? 0 : OFFER_LIST[oi].kind === 'mine' || lastStand ? 3 * (ROWS - 1 - r) : el > ticks(60) ? 4 * r : r;
      const score = v * (100 + place) + rng.int(k.noise);
      if (score > bestScore) {
        bestScore = score;
        best = ti;
      }
    }
    if (best >= 0) e.economy.tryBuy(team, best);
  }
}
