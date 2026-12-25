// Everything the player owns goes in and out here and nowhere else: goods, experience, single
// pieces. So a price is never half paid, every grant and every spend reaches the telemetry and
// the tasks by itself, and the save is written once per change, with whatever the change was for
// already in it (`mark`): a level paid for but not raised cannot be saved.
//
// Written plainly: a reward that makes no sense (no such troop, a fraction, nothing) is dropped,
// a cost that makes none cannot be paid.

import type { TrackData } from '../../../platform/types';
import { faultReport } from '../../../shared/faultReport';
import type { Save } from '../../save';
import { drop } from './drop';
import { commanderLevel } from './economy/commander';
import { GEAR_ECONOMY } from './economy/gear';
import { RELICS_ECONOMY, RELIC_DUP_SHARDS } from './economy/relics';
import { COUNT_MAX } from './fields';
import { wornAfter } from './frames';
import type { MetaBus } from './metaBus';
import { GEAR_MAX, UNITS_N, type MetaState } from './metaState';
import { GEAR_N, gearGrade, GOODS, PIECES_N, SKINS_N, type Cost, type Good, type Reward } from './reward';
import { seedOf } from './seed';

export interface WalletDeps {
  save: () => Save;
  persist: () => void;
  track: (name: string, data: TrackData) => void;
  bus: MetaBus;
  /** What a reward comes as for this player (metaSystem.ts); itself when left out. */
  arrives?: (r: Reward) => Reward;
}

/** Where each counted good is kept: a field of the save, or a troop's place in a row of it. */
const PLAIN = { crowns: 'crowns', gems: 'gems', ticket: 'tickets', plans: 'plans', medal: 'medals', shard: 'shards', forge: 'forge', egg: 'eggs' } as const;
const ROWS = { card: 'cards', breakcard: 'breakcards' } as const;

const whole = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) > 0;
/** A frame: numbered from 1. */
const named = (id: number | undefined): id is number => whole(id);
/** One of `n` things numbered from 0. */
const among = (id: number | undefined, n: number): id is number => Number.isInteger(id) && id! >= 0 && id! < n;
/** A piece of gear, and not a number that stands for none (a save may hold anything). */
const isPiece = (it: { id: number }): boolean => among(it.id, GEAR_N);
const isGood = (k: string): k is Good => (GOODS as readonly string[]).includes(k);
const add = (a: number, n: number): number => Math.min(COUNT_MAX, a + n);

/** What a grant or a spend was, flat: per kind how much of it, whatever the ids. */
function sums(items: readonly { k: string; n: number }[]): TrackData {
  const out: Record<string, number> = {};
  for (const i of items) out[i.k] = (out[i.k] ?? 0) + i.n;
  return out;
}

export class Wallet {
  constructor(private readonly d: WalletDeps) {}

  private get meta(): MetaState {
    return this.d.save().meta;
  }

  /** How many of a good the player has (a card's `id`: its troop); 0 for one that does not exist.
   *  `save`: another save than the live one, which is what a system's `dots` is asked about. */
  count(k: Good, id?: number, save?: Save): number {
    const m = save?.meta ?? this.meta;
    if (k === 'card' || k === 'breakcard') return m[ROWS[k]][id ?? -1] ?? 0;
    return m[PLAIN[k]];
  }

  /** How many more pieces of gear the bag takes; at 0 the next one comes as forging stones. */
  gearRoom(): number {
    return Math.max(0, GEAR_MAX - this.meta.gear.items.filter(isPiece).length);
  }

  /** Whether all of it can be paid at once (out of `save`, when it is not the live one). */
  has(cost: Cost | readonly Cost[], save?: Save): boolean {
    return this.bill(cost, save) !== null;
  }

  /** Pays all of it or nothing, and says whether it did. `mark` changes what was paid for: it runs
   *  once the price is off and before the save is written. `to` names the purpose ('unit_up'). */
  spend(cost: Cost | readonly Cost[], to: string, mark?: () => void): boolean {
    const bill = this.bill(cost);
    if (!bill) return false;
    for (const c of bill) this.put(c.k, c.id, this.count(c.k, c.id) - c.n);
    this.marked('spend', () => mark?.());
    this.d.persist();
    if (bill.length) {
      this.d.track('spend', { to, ...sums(bill) });
      this.d.bus.emit('spend', { costs: bill, to });
    }
    return true;
  }

  /** Gives the rewards and returns what really arrived, for the reward row to show: a relic owned
   *  already comes as shards, a skin's second copy as a spare, a card of a troop at its top level as
   *  crowns. `mark` writes down that they were taken, in the same save. `from` names the source ('match', 'task', 'pass'). */
  grant(rewards: Reward | readonly Reward[], from: string, mark?: (got: readonly Reward[]) => void): Reward[] {
    const was = commanderLevel(this.meta.xp);
    const got: Reward[] = [];
    for (const r of 'k' in rewards ? [rewards] : rewards) {
      // sense is checked first: a price per card would make a whole number of one and a half
      const g = whole(r.n) ? this.take(this.d.arrives?.(r) ?? r) : null;
      if (g) got.push(g);
    }
    this.marked('grant', () => mark?.(got));
    this.d.persist();
    if (!got.length) return got;
    this.d.track('reward_grant', { from, ...sums(got) });
    this.d.bus.emit('grant', { items: got, from });
    const lv = commanderLevel(this.meta.xp);
    if (lv > was) this.d.bus.emit('level', { lv, was });
    return got;
  }

  /** Runs a caller's mark. One that throws has moved the goods already: they are written and said all
   *  the same, or the save would hold half of it and nobody know (D640). */
  private marked(what: string, mark: () => void): void {
    try {
      mark();
    } catch (err) {
      console.error('wallet', err);
      faultReport.report('wallet', `${what} mark ${err instanceof Error ? err.name : typeof err}`);
    }
  }

  /** The costs with the same good asked for twice added up; null if one is nonsense or too much. */
  private bill(cost: Cost | readonly Cost[], save?: Save): Cost[] | null {
    const out = new Map<string, Cost>();
    for (const c of 'k' in cost ? [cost] : cost) {
      if (c.n === 0) continue; // free: a price table's first step may be
      if (!whole(c.n) || !isGood(c.k)) return null;
      const key = `${c.k}:${c.id ?? ''}`;
      out.set(key, { ...c, n: c.n + (out.get(key)?.n ?? 0) });
    }
    const bill = [...out.values()];
    return bill.every((c) => this.count(c.k, c.id, save) >= c.n) ? bill : null;
  }

  private put(k: Good, id: number | undefined, n: number): void {
    const m = this.meta;
    if (k === 'card' || k === 'breakcard') m[ROWS[k]][id!] = n;
    else m[PLAIN[k]] = n;
  }

  /** One reward into the save: what it became, or null for one that does not exist. */
  private take(r: Reward): Reward | null {
    const m = this.meta;
    const { k, id, n } = r;
    switch (k) {
      case 'card': case 'breakcard':
        if (!among(id, UNITS_N)) return null;
        this.put(k, id, add(this.count(k, id), n));
        return { k, id, n };
      case 'xp':
        m.xp = add(m.xp, n);
        return { k, n };
      case 'relic': {
        if (!named(id) || id > RELICS_ECONOMY.n) return null; // numbered from 1 too
        const fresh = !m.relics.lv[id];
        if (fresh) m.relics.lv[id] = 1;
        const more = fresh ? n - 1 : n;
        if (more) m.shards = add(m.shards, more * RELIC_DUP_SHARDS);
        return fresh ? { k, id, n: 1 } : { k: 'shard', n: more * RELIC_DUP_SHARDS };
      }
      case 'skin': {
        if (!among(id, SKINS_N)) return null;
        const fresh = !m.skins.stars[id];
        if (fresh) m.skins.stars[id] = 1;
        const more = fresh ? n - 1 : n;
        if (more) m.skins.spare[id] = add(m.skins.spare[id] ?? 0, more);
        return { k, id, n };
      }
      case 'piece':
        if (!among(id, PIECES_N)) return null;
        m.pieces[id] = add(m.pieces[id] ?? 0, n);
        return { k, id, n };
      case 'frame':
        if (!named(id) || m.frames.includes(id)) return null;
        m.frames.push(id);
        m.frame = wornAfter(m.frame, id);
        return { k, id, n: 1 };
      case 'gear':
        return among(id, GEAR_N) ? this.gear(id, n) : null;
      default:
        if (!isGood(k)) return null;
        this.put(k, id, add(this.count(k), n));
        return { k, n };
    }
  }

  /** New pieces of gear, each with the seed its affixes are rolled from; with the bag full they come
   *  as the forging stones they would be taken apart for (all of them, so the row shows one thing). */
  private gear(id: number, n: number): Reward {
    const m = this.meta;
    if (n > this.gearRoom()) {
      const stones = n * GEAR_ECONOMY.salvage[gearGrade(id)]!;
      m.forge = add(m.forge, stones);
      return { k: 'forge', n: stones };
    }
    // the save keeps no more than GEAR_MAX entries: what is no piece makes way, or a new one were cut off
    if (m.gear.items.length + n > GEAR_MAX) drop(m.gear.items, (it) => !isPiece(it));
    for (let i = 0; i < n; i++) {
      const uid = ++m.gear.next;
      m.gear.items.push({ uid, id, lv: 0, seed: seedOf(m.salt, 'gear', uid), rolls: 0, aff: [], lock: false });
    }
    return { k: 'gear', id, n };
  }
}
