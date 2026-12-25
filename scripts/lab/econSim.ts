// The simulated days: when the player comes in, what they collect, which matches they play and what
// those pay. One EconSim is one player's run; the same options give the same run (a seeded Prng).

import { GOAL_ALL, STAGE_COUNT, STAGES_PER_CHAPTER, hardOpen } from '../../src/app/campaign';
import { META_ADS } from '../../src/app/meta/core/economy/ads';
import { nextBig, rivalPower, tierOf } from '../../src/app/meta/core/tierTable';
import { Ladder } from '../../src/app/meta/arena/Ladder';
import { REWARDS_ECONOMY } from '../../src/app/meta/core/economy/rewards';
import { Prng } from '../../src/sim/prng';
import { seedOf } from '../../src/app/meta/core/seed';
import { QUICK_POWER, quickPower, STAR_CHASED, STAR_EVENTS, STAR_PAR, stagePower, UNSOLD, winChance } from './econFacts';
import { ExpedRun, LEFT } from './econExped';
import { g } from './econGift';
import type { Ledger } from './econLedger';
import { againPay, type StageRef } from './econPay';
import { Player, mean } from './econPlayer';
import type { SimOptions } from './econProfiles';
import { Purse } from './econPurse';
import { T } from './econTables';

export interface DayRow {
  day: number;
  units: number; build: number; power: number;
  /** The small tier at the day's end, and the season's highest so far (without seasons: ever). */
  rank: number; peak: number;
  commander: number; stages: number;
  crowns: number; gems: number; plans: number;
  /** The four legendaries' and epics' and so on: the mean level per rarity. */
  byRar: number[];
  matches: number; wins: number;
}
export interface Run {
  opt: SimOptions;
  rows: DayRow[];
  books: Ledger;
  cents: number;
}
/** The days played (from, to) over which each group of achievements comes in: an assumption. */
const ACHIEVED_OVER: readonly (readonly [number, number])[] = [[1, 45], [1, 10], [8, 40], [50, 130]];

/** Over how many matches the day's tasks are done: the drawn ones ask for a few of several modes. */
const TASKS_OVER = 8;

type Mode = 'campaign' | 'quick' | 'arena' | 'exped';
/** `again`: the campaign stage, when it was won before and may pay less. */
interface Target { chance: number; power: number; again?: StageRef; play(won: boolean): void }
type Offer = (power: number, play: (won: boolean) => void, worth?: number, again?: StageRef) => void;

export class EconSim {
  private readonly p: Player;
  private readonly purse: Purse;
  private readonly opt: SimOptions;
  private readonly rng: Prng;
  /** The day of the month the game was started on (0 to 29): when its seasons turn. */
  private readonly offset: number;
  private lastIdle = 0;
  private started = false;
  private ads = 0;
  /** Campaign matches started today. */
  private stagesToday = 0;
  private flips = 0;
  private rushes = 0;
  private readonly firsts = new Set<Mode>();
  private activity = 0;
  private weekAct = 0;
  private weekDone = 0;
  private passXp = 0;
  private passDone = 0;
  private checkins = 0;
  private readonly achieved = [0, 0, 0, 0];
  private playedDays = 0;
  private matches = 0;
  private wins = 0;

  constructor(opt: SimOptions) {
    this.opt = opt;
    this.rng = new Prng(seedOf(opt.seed, `econ:${opt.activity.key}:${opt.spender.key}`, 0));
    this.offset = this.rng.int(30);
    this.p = new Player(opt, this.rng);
    this.purse = new Purse(this.p, opt.spender);
  }

  run(): Run {
    const rows: DayRow[] = [];
    const { activity: a, away, days } = this.opt;
    for (let day = 1; day <= days; day++) {
      this.p.day = day;
      this.matches = this.wins = 0;
      this.turnOver(day);
      const gone = away[0] > 0 && day >= away[0] && day <= away[1];
      const here = day === 1 || !(this.rng.chance(a.skip, 100) || gone);
      if (here) this.playDay(day);
      const p = this.p;
      rows.push({
        day, units: mean(p.unitLv), build: mean(p.build), power: p.power, rank: p.rank, peak: p.arena.peak, commander: p.commander, stages: p.stagesWon,
        crowns: p.crowns, gems: p.gems, plans: p.plans, matches: this.matches, wins: this.wins,
        byRar: [0, 1, 2, 3].map((r) => mean(p.unitLv.filter((_, i) => p.rarity(i) === r))),
      });
    }
    return { opt: this.opt, rows, books: this.p.books, cents: this.purse.cents };
  }

  /** What starts over: the day's counts, the week's activity, the season. */
  private turnOver(day: number): void {
    this.ads = this.opt.activity.ads;
    this.flips = this.rushes = 0;
    this.firsts.clear();
    this.activity = this.stagesToday = 0;
    if ((day + this.offset) % 7 === 0) {
      this.weekAct = this.weekDone = 0;
      this.p.depth.week();
    }
    if ((day + this.offset) % 30 !== 0 || this.opt.release < 3) return;
    this.passXp = this.passDone = 0;
    if (!this.p.open('arena')) return;
    this.p.gain('season', T.arena.season[Math.floor(this.p.arena.peak / 3)]!);
    Ladder.season(this.p.arena);
  }

  private playDay(day: number): void {
    const { p, opt: { activity: a } } = this;
    this.playedDays++;
    this.purse.morning(day);
    this.tasksIn();
    const want = Math.max(1, (day === 1 ? a.first : a.daily) + this.rng.range(-a.stray, a.stray));
    const perLogin = Math.ceil(want / a.logins.length);
    a.logins.forEach((hour, i) => {
      const now = day * 24 + hour;
      if (i === 0) this.daily();
      this.cart(now);
      p.spend();
      const n = Math.min(perLogin, want - perLogin * i);
      this.session(n, i === a.logins.length - 1);
      if (!this.started && p.open('idle')) {
        this.started = true;
        this.lastIdle = now;
      }
      p.spend();
    });
    this.online(a.online);
    p.depth.dayEnd(p);
  }

  /** The day's free pull, the one for an ad, the rushes, the shops. */
  private daily(): void {
    const { p } = this;
    if (p.open('recruit')) {
      for (let i = 0; i < T.recruit.freeDaily + (this.purse.hasCard ? T.shop.card.pulls : 0); i++) p.pull('freePull');
      if (this.ad(META_ADS.free_pull, 0)) p.pull('adPull');
    }
  }

  /** One rewarded ad, when there is one left of the player's own patience and of the placement. */
  private ad(cap: number, used: number): boolean {
    if (used >= cap || this.ads <= 0) return false;
    this.ads--;
    return true;
  }

  private tasksIn(): void {
    const { p } = this;
    if (!p.open('tasks')) return;
    p.gain('checkin', T.tasks.checkin[this.checkins++ % T.tasks.checkin.length]!);
    this.act(T.tasks.activity.login);
  }

  private act(n: number): void {
    const t = T.tasks, before = this.activity;
    this.activity += n;
    for (const c of t.day) if (before < c.at && this.activity >= c.at) this.p.gain('tasks', c.gift);
    this.weekAct += n;
    while (this.weekDone < t.week.length && this.weekAct >= t.week[this.weekDone]!.at) this.p.gain('tasks', t.week[this.weekDone++]!.gift);
    if (!this.p.open('pass')) return;
    this.passXp += n;
    for (; this.passDone < Math.min(T.pass.levels, Math.floor(this.passXp / T.pass.activity)); this.passDone++) {
      this.p.gain('pass', T.pass.free(this.passDone + 1, this.p.open('mounts'), UNSOLD));
      this.purse.passLevel(this.passDone + 1);
    }
  }

  /** The mine cart emptied at hour `now`, and the rushes. */
  private cart(now: number): void {
    const { p } = this;
    if (!p.open('idle') || !this.started) return;
    const t = T.idle, perk = p.depth.perks(p);
    const card = this.purse.hasCard;
    const hours = Math.min(t.capHours + (card ? T.shop.card.idleHours : 0), now - this.lastIdle);
    this.lastIdle = now;
    this.haul('idle', hours, perk.idle);
    // the ads go to the pull first, then the cards after a win; what is left speeds up the cart
    const spare = Math.max(0, this.ads - META_ADS.flip_all);
    const n = card ? META_ADS.idle_rush : Math.min(META_ADS.idle_rush, spare);
    for (; this.rushes < n; this.rushes++) {
      if (!card) this.ads--;
      this.haul('rush', t.rushHours, perk.idle);
    }
  }

  private haul(src: string, hours: number, pct: number): void {
    const { p } = this, t = T.idle;
    const perHour = t.base + p.build[1]! * t.perMine + Math.floor(p.best / 3) * t.perTier;
    p.gain(src, [g('crowns', Math.floor(perHour * hours))], 100 + pct);
    const whole = (x: number): number => Math.floor(x) + (this.p.roll(x % 1) ? 1 : 0);
    p.gain(src, [g('plans', whole(hours / t.planHours))]);
    for (let i = whole(hours / t.cardHours); i > 0; i--) p.card(src, p.troopOf(p.pick(t.cardOdds)), 1);
  }

  // ---------------- the matches ----------------

  private session(n: number, last: boolean): void {
    const { p, opt: { activity: a } } = this;
    if (a.only !== undefined) {
      for (let i = 0; i < n; i++) this.grind({ id: a.only, hard: false });
      return;
    }
    let left = n;
    if (last && left >= 2 && p.open('exped') && this.rng.chance(a.exped, 100)) left -= this.expedition(left);
    for (let i = 0; i < left; i++) {
      const t = this.campaignTarget();
      const try_ = t && (p.stagesWon < STAGES_PER_CHAPTER ? t.chance >= 0.3 : this.stagesToday < a.campaign && t.chance >= 0.35);
      if (t && try_) {
        this.stagesToday++;
        t.play(this.fight('campaign', t.power, 100, t.again));
      } else if (p.open('arena')) this.arena();
      else this.quick();
      p.spend();
    }
  }

  /** The same stage once more, whatever else there is to play. */
  private grind(stage: StageRef): void {
    const { normal } = this.p, had = normal[stage.id]! & 1;
    this.goals(normal, stage.id, 'normal', this.fight('campaign', stagePower(stage.id, stage.hard), 100, had ? stage : undefined));
    this.p.spend();
  }

  /** `n` matches against another player on top of the day's own, given up by one of the two after a
   *  minute: each pays the losing row, and past the day's limit experience alone (D560). */
  private online(n: number): void {
    const { p } = this, { lose, onlineDaily } = REWARDS_ECONOMY;
    for (let i = 0; i < n; i++) {
      p.gain('online', [g('xp', lose.xp)]);
      if (i < onlineDaily) {
        p.gain('online', [g('crowns', lose.crowns)], 100 + p.depth.perks(p).crowns);
        p.matchCards(lose.cards, 'online');
      }
      this.roadUp();
    }
    if (n) p.spend();
  }

  /** Plays one match against `theirs`: what every match pays, win or lose. `again`: the campaign
   *  stage it was, when it had been won before. `mine`: the player's power in it, if not their own. */
  private fight(mode: Mode, theirs: number, pct: number, again?: StageRef, mine = this.p.power): boolean {
    const { p } = this, r = T.rewards;
    const won = p.roll(winChance(mine * this.opt.skill, theirs));
    this.matches++;
    const w = won ? r.win : r.lose;
    const crowns = 100 + p.depth.perks(p).crowns;
    const cut = again ? againPay(again, won, p.power) : { pct, cards: w.cards };
    p.gain('match', [g('crowns', w.crowns)], (cut.pct * crowns) / 100);
    p.gain('match', [g('xp', w.xp)]);
    p.matchCards(cut.cards);
    this.purse.matched(won);
    if (won) {
      this.wins++;
      p.depth.win(p);
      if (!this.firsts.has(mode)) {
        this.firsts.add(mode);
        p.gain('firstWin', r.firstWin);
      }
      this.flip();
    }
    this.roadUp();
    const act = T.tasks.activity;
    if (p.open('tasks') && this.matches <= TASKS_OVER) this.act((act.match + act.drawn * act.drawnN) / TASKS_OVER);
    this.achieve();
    return won;
  }

  private flip(): void {
    const { p } = this, f = T.rewards.flip;
    const order = [0, 1, 2].map(() => f[p.pick(f.map((x) => x.w))]!.gift);
    p.gain('flip', [order[0]!]);
    const free = this.purse.hasCard;
    if (this.flips >= META_ADS.flip_all) return;
    if (!free && !this.ad(META_ADS.flip_all, this.flips)) return;
    this.flips++;
    p.gain('flipAll', order.slice(1));
  }

  /** The commander's road, taken as it comes, and the growth fund's steps with it. */
  private roadUp(): void {
    const { p } = this;
    for (let lv = Math.max(2, p.road + 1); lv <= p.commander; lv++) {
      p.gain('road', T.commander.road(lv));
      p.road = lv;
    }
    this.purse.funds();
  }

  /** The achievements come in over the days played: the first ones fast, the last after months. */
  private achieve(): void {
    if (!this.p.open('tasks')) return;
    const days = this.playedDays;
    T.tasks.achievements.forEach((a, k) => {
      const [from, to] = ACHIEVED_OVER[k] ?? [1, 60];
      const due = Math.min(a.n, Math.floor(((days - from + 1) / (to - from + 1)) * a.n));
      for (; this.achieved[k]! < due; this.achieved[k]!++) this.p.gain('achieve', a.gift);
    });
  }

  // ---------------- the campaign ----------------

  /** The stage most worth a try: the next normal one, the next hard one, a star still missing, the
   *  next elite one: whichever is likeliest to be won. */
  private campaignTarget(): Target | null {
    const { p } = this;
    const me = p.power * this.opt.skill;
    let best: Target | null = null;
    const offer: Offer = (power, play, worth = 1, again) => {
      const chance = winChance(me, power);
      if (!best || chance * worth > best.chance) best = { chance: chance * worth, power, play, again };
    };
    const goal = (list: number[], id: number, hard: boolean) => (won: boolean): void => this.goals(list, id, hard ? 'hard' : 'normal', won);
    const next = p.normal.findIndex((x) => !(x & 1));
    if (next >= 0) offer(stagePower(next, false), goal(p.normal, next, false), 1.2);
    const hard = p.hard.findIndex((x) => !(x & 1));
    if (hard >= 0 && next !== 0 && hardOpen(p.normal, p.hard, hard)) offer(stagePower(hard, true), goal(p.hard, hard, true));
    const star = p.normal.findIndex((x) => x & 1 && x !== GOAL_ALL);
    if (star >= 0) offer(stagePower(star, false), goal(p.normal, star, false), 0.8, { id: star, hard: false });
    const hardStar = p.hard.findIndex((x) => x & 1 && x !== GOAL_ALL);
    if (hardStar >= 0) offer(stagePower(hardStar, true), goal(p.hard, hardStar, true), 0.8, { id: hardStar, hard: true });
    if (p.open('elite')) this.offerElite(offer);
    return best;
  }

  private offerElite(offer: Offer): void {
    const { p } = this, e = T.elite;
    const power = (id: number): number => e.from + ((e.to - e.from) * id) / (STAGE_COUNT - 1);
    const next = p.elite.findIndex((x) => !(x & 1));
    if (next >= 0) offer(power(next), (won) => this.goals(p.elite, next, 'elite', won), 1.3);
    // the day's repeat of the last one won
    const again = next < 0 ? STAGE_COUNT - 1 : next - 1;
    if (again >= 0 && this.eliteDay !== p.day) {
      offer(power(again), (won) => {
        if (!won) return;
        this.eliteDay = p.day;
        p.gain('elite', e.daily);
      }, 1.4);
    }
  }
  /** The day the elite repeat was last won. */
  private eliteDay = 0;

  /** A stage played: each goal met for the first time pays, once. */
  private goals(list: number[], id: number, kind: 'normal' | 'hard' | 'elite', won: boolean): void {
    if (!won) return;
    const { p } = this;
    const had = list[id]!, c = Math.floor(id / STAGES_PER_CHAPTER), boss = id % STAGES_PER_CHAPTER === STAGES_PER_CHAPTER - 1;
    const chased = (had & 1) !== 0;
    const met = 1 | (p.roll(chased && !(had & 2) ? STAR_CHASED : STAR_EVENTS) ? 2 : 0) | (p.roll(chased && !(had & 4) ? STAR_CHASED : STAR_PAR) ? 4 : 0);
    const fresh = met & ~had;
    list[id] = had | met;
    const t = kind === 'elite' ? T.elite : T.rewards.campaign[kind];
    if (fresh & 1) p.gain(kind, t.clear(c, boss));
    if (fresh & 2) p.gain(kind, t.events(c));
    if (fresh & 4) p.gain(kind, t.par(c));
    if (kind === 'normal' && id === 0 && fresh & 1) p.gain('tutorial', T.rewards.tutorial);
  }

  // ---------------- the other modes ----------------

  /** The hardest difficulty the player still wins about half of. */
  private quick(): void {
    const own = this.p.power;
    let d = 0;
    QUICK_POWER.forEach((_, i) => {
      if (winChance(own * this.opt.skill, quickPower(i, own)) >= 0.5) d = i;
    });
    this.fight('quick', quickPower(d, own), T.rewards.quickPct[d]!);
  }

  /** One match of the climb, a promotion match when it is due; the game's own rules count it. */
  private arena(): void {
    const { p } = this, a = p.arena, big = Math.floor(a.rank / 3), { promo } = a;
    const theirs = promo ? nextBig(a.rank).base : rivalPower(a.rank, this.rng.int(1000) / 1000);
    const won = this.fight('arena', theirs, T.rewards.arenaPct[big]!);
    if (!promo && won && p.open('gear') && this.rng.chance(T.gear.arenaDrop, 100)) p.depth.drop();
    Ladder.count(a, won);
    if (a.road >= a.best) return;
    while (a.road < a.best) p.gain('tierRoad', T.arena.road(++a.road));
    this.purse.climbed(Math.floor(a.best / 3));
    this.purse.funds();
  }

  /** The day's expedition: up to five matches, over with the first one lost. How many were played. */
  private expedition(max: number): number {
    const { p } = this, e = T.exped;
    let n = 0;
    const run = new ExpedRun(), base = tierOf(p.rank).base;
    for (; n < Math.min(max, e.steps.length); ) {
      const won = this.fight('exped', run.foe(n, base, p.power), 100, undefined, run.power(p.side));
      n++;
      if (!won) break;
      run.won(LEFT[p.pick(LEFT.map((x) => x[1]))]![0], n === e.steps.length, (w) => p.pick(w));
      p.gain('exped', e.steps[n - 1]!);
      if (p.open('gear') && this.rng.chance(T.gear.expedDrop, 100)) p.depth.drop();
      if (n === T.mounts.expedAt && p.open('mounts')) p.gain('exped', [g('egg', T.mounts.expedEggs)]);
    }
    this.purse.medalShop();
    return n;
  }
}
