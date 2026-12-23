// Gold (economy.ts), the parts the golden hashes pin but do not describe: what a card costs as
// its kind piles up, the income handicap that keeps its halves instead of dropping them (D13),
// and what flipping a card does — paying, refusing, and claiming the map event under it.

import { describe, expect, it } from 'vitest';
import { cardCost } from './economy';
import { Engine } from './engine';
import { baseTile } from './map';
import {
  BEHIND_SLACK, BUILD, COMEBACK_END, comebackPct, EVENT_LIST, OFFER_LIST, OF_BAR1, OF_MINE, OF_MYST, OF_TOWER,
  SURGE_MAX, SURGE_PER_TILE, TEAM_BLUE, TEAM_RED,
} from './rules';

const fresh = (income = 100) => new Engine({ seed: 31, aiBlue: false, aiRed: false, blue: { income }, red: { income } });

/** A free tile of the team's half, nowhere near the castle, with no map event on it. */
function freeTile(e: Engine, from = 0): number {
  for (let i = from; i < e.tiles.length; i++) {
    const t = e.tiles[i]!;
    if (!t.obst && !t.bld && !t.event) return i;
  }
  throw new Error('no free tile');
}

/** Offers team `ti`'s tile the card `oi` with gold to spare, the way a flipped neighbour would. */
function offer(e: Engine, team: number, ti: number, oi: number, gold = 5000): void {
  e.team[team]!.offers[ti] = oi;
  e.team[team]!.gold = gold;
}

describe('what a card costs', () => {
  // D81: the price is a property of the land. Nothing a team owns, and nothing that happens in
  // the match, may move it -- that is the whole point of the three grades.
  it('stays put, however much of that kind the team already has', () => {
    const e = fresh();
    const mine = OFFER_LIST[OF_MINE]!;
    for (let n = 0; n <= 5; n++) {
      expect(cardCost(OF_MINE)).toBe(mine.cost);
      e.addBuilding(TEAM_BLUE, 'mine', freeTile(e, (n + 1) * 3), null);
    }
  });

  it('asks both sides the same, all match long', () => {
    const e = fresh();
    e.addBuilding(TEAM_BLUE, 'mine', freeTile(e), null);
    behind(e, BEHIND_SLACK + 20);
    for (const oi of [OF_MINE, OF_TOWER, OF_BAR1, OF_MYST]) expect(cardCost(oi)).toBe(OFFER_LIST[oi]!.cost);
    // the mystery above all: a gamble is only a gamble at a price the player knows by heart
    expect(cardCost(OF_MYST)).toBe(35);
  });

  it('leaves the castle out: standing is what the team bought', () => {
    // every team starts with a base, and a base must not make the first mine dearer
    const e = fresh();
    expect(e.economy.standingOf(TEAM_BLUE)).toEqual({ mine: 0, tower: 0, barracks: 0, mystery: 0 });
  });
});

describe('the income handicap', () => {
  /** Runs the economy until the team has been paid `n` times, and gives what it earned. */
  function earn(e: Engine, team: number, n: number): number {
    const every = BUILD.base.incomeEvery!;
    const start = e.team[team]!.gold;
    for (let k = 0; k < n * every; k++) e.economy.update();
    return e.team[team]!.gold - start;
  }

  it('pays nothing until the building is due, then its payout', () => {
    const e = fresh();
    expect(earn(e, TEAM_BLUE, 0)).toBe(0);
    expect(earn(e, TEAM_BLUE, 1)).toBe(BUILD.base.income);
  });

  it('keeps the halves instead of dropping them: 95% of 10 is 9 now and the rest carried', () => {
    const e = fresh(95);
    // each payout is 9 with 50 hundredths left over, so every other one is 10
    expect(earn(e, TEAM_BLUE, 1)).toBe(9);
    expect(earn(e, TEAM_BLUE, 1)).toBe(10);
  });

  it('never drifts: over many payouts the total is the exact percentage, truncated once', () => {
    for (const pct of [37, 95, 112, 250]) {
      const e = fresh(pct);
      const n = 40;
      expect(earn(e, TEAM_BLUE, n)).toBe(Math.trunc((n * BUILD.base.income! * pct) / 100));
    }
  });
});

describe('flipping a card', () => {
  it('pays for it, stands the building, and counts it for the quests', () => {
    const e = fresh();
    const ti = freeTile(e);
    offer(e, TEAM_BLUE, ti, OF_MINE, 100);
    expect(e.economy.tryBuy(TEAM_BLUE, ti)).toBe(true);
    expect(e.team[TEAM_BLUE]!.gold).toBe(100 - OFFER_LIST[OF_MINE]!.cost);
    expect(e.ents.get(e.tiles[ti]!.bld)?.team).toBe(TEAM_BLUE);
    expect(e.team[TEAM_BLUE]!.built.mine).toBe(1);
  });

  it('refuses when the gold is short, and takes nothing', () => {
    const e = fresh();
    const ti = freeTile(e);
    offer(e, TEAM_BLUE, ti, OF_MINE, OFFER_LIST[OF_MINE]!.cost - 1);
    e.events = [];
    expect(e.economy.tryBuy(TEAM_BLUE, ti)).toBe(false);
    expect(e.team[TEAM_BLUE]!.gold).toBe(OFFER_LIST[OF_MINE]!.cost - 1);
    expect(e.tiles[ti]!.bld).toBeFalsy();
    expect(e.events.map((ev) => ev.type)).toContain('needGold');
  });

  it('refuses a tile with no card on it, and one that is already built on', () => {
    const e = fresh();
    const ti = freeTile(e);
    e.team[TEAM_BLUE]!.gold = 5000;
    e.team[TEAM_BLUE]!.offers[ti] = -1;
    expect(e.economy.tryBuy(TEAM_BLUE, ti)).toBe(false);
    offer(e, TEAM_BLUE, ti, OF_MINE);
    expect(e.economy.tryBuy(TEAM_BLUE, ti)).toBe(true);
    offer(e, TEAM_BLUE, ti, OF_MINE);
    expect(e.economy.tryBuy(TEAM_BLUE, ti)).toBe(false);
  });

  it('hands the map event under the card to whoever flips it, once', () => {
    const e = fresh();
    const ev = EVENT_LIST.findIndex((d) => d.gold > 0);
    const ti = freeTile(e);
    e.tiles[ti]!.event = ev;
    offer(e, TEAM_BLUE, ti, OF_MYST, 1000);
    const before = e.team[TEAM_BLUE]!.gold;
    expect(e.economy.tryBuy(TEAM_BLUE, ti)).toBe(true);
    // the card was paid for and the chest paid back (a mystery roll itself never gives gold)
    expect(e.team[TEAM_BLUE]!.gold).toBe(before - OFFER_LIST[OF_MYST]!.cost + EVENT_LIST[ev]!.gold);
    expect(e.tiles[ti]!.event).toBe(0);
  });

  it('a mystery that gives a barracks counts as a barracks for the price of the next one', () => {
    // the roll is the loot stream's, so take whichever tile rolls one: the rule under test is
    // that the building it leaves behind is a barracks like any other
    const e = fresh();
    let ti = freeTile(e);
    for (let k = 0; k < 60 && e.team[TEAM_BLUE]!.built.barracks === 0; k++) {
      ti = freeTile(e, ti + 1);
      offer(e, TEAM_BLUE, ti, OF_MYST);
      e.economy.tryBuy(TEAM_BLUE, ti);
    }
    expect(e.team[TEAM_BLUE]!.built.barracks).toBeGreaterThan(0);
    expect(e.blds.find((b) => b.tile === ti)?.type).toBe('barracks');
    expect(e.economy.standingOf(TEAM_BLUE).barracks).toBeGreaterThan(0);
  });

  it('the castle tile is never on offer', () => {
    const e = fresh();
    expect(e.team[TEAM_BLUE]!.offers[baseTile(TEAM_BLUE)]).toBe(-1);
  });
});

// --- the trailing side's two outlets (P1.5) ---------------------------------------------------
/** Puts blue `d` tiles behind red, as countTiles() would have left them. */
function behind(e: Engine, d: number): void {
  e.team[TEAM_BLUE]!.tiles = 10;
  e.team[TEAM_RED]!.tiles = 10 + d;
}

describe('being behind on ground', () => {
  it('counts for nothing until the gap is past the slack', () => {
    const e = fresh();
    for (const d of [-5, 0, BEHIND_SLACK]) {
      behind(e, d);
      expect(e.economy.behindBy(TEAM_BLUE)).toBe(0);
      expect(e.economy.surgePct(TEAM_BLUE)).toBe(0);
    }
    behind(e, BEHIND_SLACK + 4);
    expect(e.economy.behindBy(TEAM_BLUE)).toBe(4);
  });

  it('never pays the side that is ahead', () => {
    const e = fresh();
    behind(e, 12);
    expect(e.economy.behindBy(TEAM_RED)).toBe(0);
    expect(e.economy.surgePct(TEAM_RED)).toBe(0);
  });

  it('does not count the tiles the leading side may lead by (SideLoadout.lead), nor its own', () => {
    const lead = (blue: number, red: number) => new Engine({ seed: 31, aiBlue: false, aiRed: false, blue: { lead: blue }, red: { lead: red } });
    const e = lead(0, 4);
    for (const [d, n] of [[BEHIND_SLACK, 0], [BEHIND_SLACK + 4, 0], [BEHIND_SLACK + 5, 1], [BEHIND_SLACK + 7, 3]] as const) {
      behind(e, d);
      expect([e.economy.behindBy(TEAM_BLUE), e.economy.surgePct(TEAM_BLUE)]).toEqual([n, n * SURGE_PER_TILE]);
    }
    const own = lead(4, 0); // what the trailing side brings changes nothing for it
    behind(own, BEHIND_SLACK + 5);
    expect(own.economy.behindBy(TEAM_BLUE)).toBe(5);
  });

  it('opens the outlet by the tile, up to its ceiling', () => {
    const e = fresh();
    behind(e, BEHIND_SLACK + 2);
    expect(e.economy.surgePct(TEAM_BLUE)).toBe(2 * SURGE_PER_TILE);
    behind(e, BEHIND_SLACK + 500);
    expect(e.economy.surgePct(TEAM_BLUE)).toBe(SURGE_MAX);
  });

  it('closes the window as the match runs on, and shuts it for good at the end of it', () => {
    const e = fresh();
    behind(e, BEHIND_SLACK + 500);
    expect(comebackPct(0)).toBe(100);
    const full = e.economy.surgePct(TEAM_BLUE);
    e.playT = Math.trunc(COMEBACK_END / 2);
    expect(e.economy.surgePct(TEAM_BLUE)).toBeLessThan(full);
    expect(e.economy.surgePct(TEAM_BLUE)).toBeGreaterThan(0);
    e.playT = COMEBACK_END;
    expect(comebackPct(e.playT)).toBe(0);
    expect(e.economy.surgePct(TEAM_BLUE)).toBe(0);
  });

  it('pays the mines and the castle over the odds (D225)', () => {
    const e = fresh();
    const mine = e.addBuilding(TEAM_BLUE, 'mine', freeTile(e), null);
    behind(e, BEHIND_SLACK + 20);
    const surge = e.economy.surgePct(TEAM_BLUE);
    expect(surge).toBe(SURGE_MAX);
    const n = 20;
    for (let k = 0; k < n * BUILD.mine.incomeEvery!; k++) e.economy.update();
    let paid = 0, base = 0;
    for (const ev of e.events) {
      if (ev.type !== 'income' || ev.team !== TEAM_BLUE) continue;
      if (ev.kind === 'mine') { paid += ev.amount!; expect(ev.surge).toBe(surge); }
      else { base += ev.amount!; expect(ev.surge).toBe(surge); }
    }
    expect(mine.type).toBe('mine');
    expect(paid).toBe(Math.trunc((n * BUILD.mine.income! * (100 + surge)) / 100));
    // the castle pays every incomeEvery ticks with the same surge on top
    const castlePays = Math.trunc((n * BUILD.mine.incomeEvery!) / BUILD.base.incomeEvery!);
    expect(base).toBe(Math.trunc((castlePays * BUILD.base.income! * (100 + surge)) / 100));
  });

});
