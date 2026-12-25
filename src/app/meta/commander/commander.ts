// The commander (META-PLAN.md 6.5, 7): the level's road and its rewards, the campaign's one-time
// rewards, what a player from before the meta game is given for the stars they hold, and the last
// quick match difficulty, whose rival keeps up with the player. The numbers are in
// core/economy/commander.ts and core/economy/rewards.ts; the avatar
// frames are FrameShelf.ts.

import type { SideSetup } from '../../../sim/setup';
import type { MatchKind } from '../../campaignUi';
import type { Save } from '../../save';
import { COMMANDER_ECONOMY, commanderLevel } from '../core/economy/commander';
import { GiftDraw } from '../core/giftDraw';
import type { PanelId } from '../ui/panelList';
import type { MatchDone } from '../core/metaBus';
import type { MetaHub } from '../core/metaHub';
import type { MetaSystem } from '../core/metaSystem';
import { LoadoutDraft } from '../core/loadoutDraft';
import { Power } from '../core/power';
import type { Reward } from '../core/reward';
import { seedOf } from '../core/seed';
import { SYSTEM_IDS, type SystemId } from '../core/systems';
import { addUp } from '../core/addUp';
import { FrameShelf } from './FrameShelf';
import { GoalPay, type GiftLine } from './GoalPay';
import { topRival } from './topRival';
import { WelcomeNote } from './WelcomeNote';

/** Where a level of the road stands: taken, to be taken now, or not reached. */
export type RoadState = 'done' | 'ready' | 'locked';

/** What one system adds to the player's power. */
export interface PowerPart {
  id: SystemId;
  n: number;
}

export class CommanderSystem implements MetaSystem {
  readonly id = 'commander';
  readonly frames: FrameShelf;

  constructor(readonly hub: MetaHub) {
    this.frames = new FrameShelf(hub);
  }

  start(): void {
    const { bus } = this.hub;
    bus.on('match', (e) => this.payGoals(e));
    bus.on('open', () => this.welcomeOld());
  }

  // ---------------- the road ----------------
  level(save: Save = this.hub.save): number {
    return commanderLevel(save.meta.xp);
  }

  /** The last level whose reward was taken (1: none; level 1 has none). A save that claims more than
   *  the player's level is read as all of it taken: nothing is paid again if the curve moves. */
  taken(save: Save = this.hub.save): number {
    return Math.max(1, save.meta.road);
  }

  state(lv: number, save: Save = this.hub.save): RoadState {
    if (lv <= this.taken(save)) return 'done';
    return lv <= this.level(save) ? 'ready' : 'locked';
  }

  /** What level `lv` pays, its cards' troops drawn: the same for the same save however often asked,
   *  so the road shows what the button gives. */
  reward(lv: number, save: Save = this.hub.save): Reward[] {
    return new GiftDraw(seedOf(save.meta.salt, 'road', lv)).out(COMMANDER_ECONOMY.road(lv));
  }

  /** Takes the rewards up to level `to` (the player's level at most), lowest first and none left
   *  out, in one write; returns what arrived, empty when nothing waited. */
  claim(to = Infinity): Reward[] {
    const { hub } = this, { save } = hub;
    if (!hub.gate.open(this.id)) return [];
    const from = this.taken() + 1, last = Math.min(to, this.level());
    if (!(last >= from)) return [];
    const levels = Array.from({ length: last - from + 1 }, (_, i) => from + i);
    const got = hub.wallet.grant(addUp(levels.flatMap((lv) => this.reward(lv))), 'road', () => void (save.meta.road = last));
    for (const lv of levels) hub.bus.emit('roadClaim', { lv });
    return got;
  }

  /** The levels whose reward waits. */
  dots(save: Save): number {
    return Math.max(0, this.level(save) - this.taken(save));
  }

  // ---------------- one-time rewards ----------------
  /** A finished campaign match pays the goals it met for the first time. What is owed is read from
   *  the match and the notes of what was paid, not from the stars the save holds: those of a player
   *  the welcome has not reached yet are the welcome's. */
  private payGoals(e: MatchDone): void {
    if (e.kind.kind !== 'stage' || !e.won) return;
    const { hub } = this;
    const pay = new GoalPay(hub.save).stage(e.kind.id, !!e.kind.hard, e.goals), rewards = pay.lines().flatMap((l) => l.rewards);
    if (rewards.length) hub.wallet.grant(addUp(rewards), 'campaign', () => pay.mark());
  }

  /** Once per player, on the first page with the meta game on: the goals held already are paid from
   *  the same table and noted in the same place as a match's, and each star is experience besides.
   *  A new player holds none and is only noted down. The host's save arriving late says `open`
   *  again and is looked at for itself. */
  private welcomeOld(): void {
    const { hub } = this, { save } = hub;
    if (save.meta.welcomed) return;
    const pay = new GoalPay(save).held();
    // as they will arrive: the note is written in the same save, before the wallet can tell
    const lines = [...pay.lines(), ...pay.starXp()].map((l) => ({ ...l, rewards: l.rewards.map((r) => hub.registry.arrives(save, r)) }));
    hub.wallet.grant(addUp(lines.flatMap((l) => l.rewards)), 'welcome', () => {
      pay.mark();
      save.meta.welcomed = true;
      new WelcomeNote(save).write(lines);
    });
  }

  /** What the welcome gave and for what, until the player has seen it; null when there is nothing to
   *  show. */
  welcome(): GiftLine[] | null {
    const lines = this.hub.gate.open(this.id) ? new WelcomeNote(this.hub.save).read() : [];
    return lines.length ? lines : null;
  }

  greets(save: Save): PanelId | null {
    return new WelcomeNote(save).read().length ? 'commander.welcome' : null;
  }

  /** The welcome was seen: it does not come again. */
  welcomeSeen(): void {
    if (!this.welcome()) return;
    new WelcomeNote(this.hub.save).clear();
    this.hub.persist();
  }

  // ---------------- the matches ----------------
  /** The rival of a quick match on the last difficulty, once the player is stronger than that one is;
   *  null: the rival stays the difficulty's own (always, with the meta game off). */
  quickRival(m: MatchKind, seed: number, save: Save = this.hub.save): (Partial<SideSetup> & { skill: number }) | null {
    if (m.kind !== 'quick' || !this.hub.gate.on) return null;
    return topRival(save.skirmish, this.hub.loadout.compile(save, 'quick'), seed);
  }

  /** The player's power as the campaign's screens show it beside a stage's; 0: nothing is shown. */
  shownPower(): number {
    return this.hub.gate.on ? this.hub.power() : 0;
  }

  /** Where the power above the standard side's comes from, a system each, those that add nothing
   *  left out. Each is counted on top of the ones before it, so they add up to the power shown. */
  powerParts(save: Save = this.hub.save): PowerPart[] {
    const { gate, registry } = this.hub, draft = new LoadoutDraft(), out: PowerPart[] = [];
    let at = Power.of(draft.side());
    for (const id of SYSTEM_IDS) {
      if (!gate.open(id, save)) continue;
      (registry.get(id) as MetaSystem).contribute?.(save, draft, 'arena');
      const now = Power.of(draft.side());
      if (now !== at) out.push({ id, n: now - at });
      at = now;
    }
    return out;
  }
}
