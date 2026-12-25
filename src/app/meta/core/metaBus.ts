// What happens in the meta game, told to whoever counts it: tasks, achievements, guides and red
// dots subscribe here, and the systems only say what they did. Every event any of the five phases
// needs is listed once (MetaEvents), so a later session adds none to a shared file.
//
// An event is said after the save has been written: a listener reads the new state. Goods given
// or spent, bought things, a new day and the commander's level are said by the core itself
// (wallet.ts, till.ts, metaHub.ts); the rest by the system it is about.

import { faultReport } from '../../../shared/faultReport';
import type { MatchKind } from '../../campaignUi';
import type { MetaMode } from './metaMode';
import type { Cost, Reward } from './reward';
import type { Building } from './metaState';

/** A finished match that counts (solo or online; a match left halfway says nothing). */
export interface MatchDone {
  kind: MatchKind;
  mode: MetaMode;
  /** As the player is told it: an even split is a win (outcome.ts). */
  won: boolean;
  secs: number;
  /** Percent of its hp the player's own castle ended with; 0 once it has fallen, won or not. */
  castle?: number;
  /** The goals met this time (campaign.ts GOAL_* bits), 0 for a loss. */
  goals: number;
  /** Cards the player flipped on the board. */
  flips: number;
  /** What the player's side fielded, built and took, by the rules' own keys (as the codex counts
   *  them): units by UNIT_KEYS, builds by building kind ('mine', 'barracks', 'mystery' ...). */
  units: Readonly<Record<string, number>>;
  builds: Readonly<Record<string, number>>;
  events: Readonly<Record<string, number>>;
}

export interface MetaEvents {
  // ---- said by the core ----
  /** The page came up with the meta game on; again if the host's save arrived late and took the
   *  place of the one the page began on. */
  open: { day: number };
  /** The first look at a new UTC day; `away` is how many days since the last (0: the first ever). */
  day: { day: number; away: number };
  match: MatchDone;
  /** Goods given: what was really given (a second copy of a relic arrives as shards). */
  grant: { items: readonly Reward[]; from: string };
  spend: { costs: readonly Cost[]; to: string };
  /** The commander went up, from level `was` to `lv`. */
  level: { lv: number; was: number };
  /** A rewarded ad of the meta game's was watched through (or was free, with the month card). */
  ad: { placement: string; free: boolean };
  /** Something was paid for and given. */
  purchase: { id: string; cents: number; first: boolean };
  /** The till can sell from now on: it was shut when the page came up, the save being in doubt. */
  till: Record<string, never>;
  /** Something paid for earlier arrived only now (till.ts restore), with what it brought; the note
   *  of it is in the save (pay.late). */
  late: { id: string; items: readonly Reward[] };
  /** A system that was shut is open now, by its gate's name (metaGate.ts): said on the way back to
   *  the home page, against the set of open ones last seen there. */
  unlock: { id: string };
  /** The save could not be written: said once a session, the writing goes on being tried. */
  saveFail: Record<string, never>;

  // ---- phase 1 ----
  unitUp: { unit: number; lv: number };
  buildUp: { building: Building; lv: number };
  /** Cards pulled: how many, and how many of them were of the top rarity. */
  pull: { pool: 'units' | 'relics'; n: number; top: number };
  idleClaim: { hours: number };
  idleRush: { free: boolean };
  /** The reward cards turned over after a match. */
  cardFlip: { n: number; paid: 'free' | 'ad' | 'gems' };
  roadClaim: { lv: number };
  /** Another avatar frame was picked; 0: the plain one. */
  frameWorn: { frame: number };

  // ---- phase 2 ----
  /** After the arena's own books are done: the small tier now, the points won or lost. */
  arena: { won: boolean; rank: number; points: number; streak: number };
  /** A small tier reached for the first time this season; `big`: it opened a new big tier. */
  promoted: { rank: number; big: boolean };
  season: { season: number; peak: number };
  expedStart: { n: number };
  expedStep: { step: number; won: boolean };
  expedClear: { n: number };
  /** The days checked in, ever. */
  checkin: { n: number };
  taskDone: { id: number };
  chest: { span: 'day' | 'week'; i: number };
  /** Activity won: the pass counts it. */
  activity: { n: number };
  achieved: { id: number };
  achieveClaim: { id: number };

  // ---- phase 3 ----
  offer: { id: string; act: 'show' | 'close' };
  passUp: { lv: number };
  passClaim: { lv: number; track: 'free' | 'paid' | 'top' };

  // ---- phase 4 ----
  relicUp: { id: number; lv: number };
  relicWorn: { slot: number; id: number };
  talentUp: { node: number; lv: number };
  talentReset: { points: number };
  ascended: { unit: number; tier: number };
  eliteClear: { id: number; goals: number; first: boolean };

  // ---- phase 5 ----
  gearWorn: { slot: number; id: number };
  forged: { id: number; lv: number };
  rerolled: { id: number };
  salvaged: { n: number };
  mountMerged: { id: number; grade: number };
  hatched: { id: number };
  skinUp: { id: number; stars: number };
  setDone: { id: number };
}

export type MetaEventName = keyof MetaEvents;
type Listener<K extends MetaEventName> = (e: MetaEvents[K]) => void;

export class MetaBus {
  private readonly heard = new Map<MetaEventName, Set<(e: never) => void>>();

  /** Calls `f` on every `name` from now on; the returned function stops it. */
  on<K extends MetaEventName>(name: K, f: Listener<K>): () => void {
    const set = this.heard.get(name) ?? new Set();
    this.heard.set(name, set);
    set.add(f);
    return () => void set.delete(f);
  }

  /** One system's fault must not cost another its count, nor the match its results: a listener
   *  that throws is reported and the rest still hear it. */
  emit<K extends MetaEventName>(name: K, e: MetaEvents[K]): void {
    for (const f of [...(this.heard.get(name) ?? [])]) {
      try {
        (f as Listener<K>)(e);
      } catch (err) {
        console.error(`meta: ${name}`, err);
        faultReport.report('bus', `${name}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }
}
