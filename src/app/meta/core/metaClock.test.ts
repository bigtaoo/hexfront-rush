import { describe, expect, it } from 'vitest';
import { DAY, NOON, grownSave } from '../../../test/metaRig';
import { dayNumber } from '../../campaign';
import { MetaClock } from './metaClock';
import { SEEN_CARD, SEEN_CART, SEEN_LOST } from './seenTimes';

function rig(at = NOON) {
  const r = { save: grownSave(), at };
  return Object.assign(r, { clock: new MetaClock(() => r.save, () => r.at) });
}
const HOUR = 3600000;

describe('the meta game\'s clock', () => {
  it('counts the days as the daily challenge does, weeks from Monday, seasons by the month', () => {
    const r = rig(Date.UTC(2026, 10, 15, 23, 59)); // a Sunday
    const sun = r.clock.moment();
    expect(sun.day).toBe(dayNumber(r.at));
    r.at += 2 * 60000;
    const mon = r.clock.moment();
    expect([mon.day - sun.day, mon.week - sun.week, mon.season - sun.season]).toEqual([1, 1, 0]);
    r.at = Date.UTC(2026, 11, 1);
    expect(r.clock.season).toBe(sun.season + 1);
    r.at = Date.UTC(2027, 0, 1);
    expect(r.clock.season).toBe(sun.season + 2);
  });

  it('says how long is left of the day, the week and the season', () => {
    const r = rig(NOON); // Wednesday the 18th, noon
    expect(r.clock.left('day')).toBe(12 * HOUR);
    expect(r.clock.left('week')).toBe(12 * HOUR + 4 * DAY);
    expect(r.clock.left('season')).toBe(12 * HOUR + 12 * DAY);
  });

  it('put back a little: today stays today, so nothing of today comes a second time', () => {
    const r = rig();
    const { day } = r.clock.moment();
    r.save.meta.checkin.day = day;
    r.save.meta.idle.at = r.at;
    r.at -= 30 * HOUR;
    expect(r.clock.dayKey).toBe(day);
    expect(r.save.meta.checkin.day).toBe(day);
    // the mine cart starts from the present: nothing piled up, and nothing to wait out
    expect(r.save.meta.idle.at).toBe(r.at);
    // right again: the same day, and the next one comes when it comes
    r.at = NOON;
    expect(r.clock.dayKey).toBe(day);
    r.at = NOON + DAY;
    expect(r.clock.dayKey).toBe(day + 1);
  });

  it('put back a long way: today is used up all the same, and tomorrow is tomorrow', () => {
    const r = rig();
    const { day } = r.clock.moment();
    const m = r.save.meta;
    m.checkin.day = m.tasks.day = m.ads.day = day;
    m.crowns = 900;
    m.unitLv[2] = 6;
    r.at -= 40 * DAY;
    const back = r.clock.moment();
    expect(back.day).toBe(day - 40);
    const now = r.save.meta;
    expect([now.checkin.day, now.tasks.day, now.ads.day]).toEqual([back.day, back.day, back.day]);
    expect([now.crowns, now.unitLv[2]]).toEqual([900, 6]);
    r.at += DAY;
    expect(r.clock.dayKey).toBe(back.day + 1);
  });

  it('going to and fro never opens a day already used', () => {
    const r = rig();
    let given = 0;
    const claim = (): void => {
      const day = r.clock.dayKey;
      if (r.save.meta.checkin.day === day) return;
      r.save.meta.checkin.day = day;
      given++;
    };
    claim();
    for (const hours of [-30, 30, -47, 47, -5, 5, -24 * 9, -3]) {
      r.at += hours * HOUR;
      claim();
    }
    expect(given).toBe(1);
  });

  it('put back: whoever took hold of a part of the save before reading the day still writes into the save', () => {
    const r = rig();
    const { day } = r.clock.moment(), m = r.save.meta;
    m.tasks.day = day;
    m.mounts.nests = [{ egg: 1, at: r.at, n: 0 }];
    m.offers.shown = { week: day };
    r.at -= 40 * DAY;
    // as a claim does it: the objects first, the date after, then the changes
    const { tasks, checkin, mounts, offers, talent } = m, nest = mounts.nests[0]!, { shown } = offers;
    const now = r.clock.dayKey;
    tasks.done |= 1;
    checkin.day = now;
    nest.egg = 2;
    shown.pack = now;
    talent[3] = 1;
    expect(r.save.meta).toBe(m);
    expect([m.tasks.day, m.tasks.done, m.checkin.day, m.talent[3]]).toEqual([now, 1, now, 1]);
    expect([m.mounts.nests, m.offers.shown]).toEqual([[{ egg: 2, at: r.at, n: 0 }], { week: now, pack: now }]);
  });

  it('a clock put forward is believed', () => {
    const r = rig();
    const { day } = r.clock.moment();
    r.at += 3 * DAY;
    expect(r.clock.dayKey).toBe(day + 3);
  });

  it('a month card outlives a clock put back, and no longer than one can last', () => {
    const r = rig();
    const { day } = r.clock.moment();
    r.save.meta.pay.card = day + 30;
    r.at -= 10 * DAY;
    r.clock.moment();
    expect(r.save.meta.pay.card).toBe(day + 30);
    r.at -= 35 * DAY;
    r.clock.moment();
    expect(r.save.meta.pay.card).toBe(day - 45 + 59); // sixty days, today counted in
  });

  it('an impossible present is not believed: the day stands still and nothing is written', () => {
    for (const at of [-5, Date.UTC(2020, 0, 1), NOON - 41 * DAY]) {
      const r = rig(), { day } = r.clock.moment(), was = { ...r.clock.moment() };
      r.save.meta.pay.card = day + 24; // 25 days, today counted in
      r.save.meta.checkin.day = day;
      r.save.meta.idle.at = NOON - HOUR;
      const saved = JSON.stringify(r.save);
      r.at = at;
      expect(r.clock.moment()).toEqual(was);
      const { [SEEN_LOST]: _since, ...seen } = r.save.meta.seen; // since when, no more (D630)
      expect(JSON.stringify({ ...r.save, meta: { ...r.save.meta, seen } })).toBe(saved);
      r.at = NOON + HOUR;
      expect([r.clock.dayKey, r.save.meta.pay.card]).toEqual([day, day + 24]);
      r.at = NOON + DAY;
      expect(r.clock.dayKey).toBe(day + 1);
    }
  });

  it('a save from a clock that ran a year ahead is given up after three days of the right date (D630)', () => {
    const r = rig(NOON + 365 * DAY), { day, season } = r.clock.moment(), m = r.save.meta;
    m.checkin.day = day;
    m.pass.season = m.arena.season = season;
    m.seen[SEEN_CART] = Math.floor(r.at / 60000);
    m.seen[SEEN_CARD] = day;
    for (r.at = NOON; r.at < NOON + 2.5 * DAY; r.at += DAY / 4) expect(r.clock.dayKey).toBe(day);
    r.at = NOON + 3 * DAY;
    expect(m.checkin.day).toBe(day);
    const now = r.clock.moment();
    expect([now.day, now.ms]).toEqual([day - 362, r.at]);
    expect([m.checkin.day, m.pass.season, m.arena.season, m.clock.day]).toEqual([now.day, now.season, now.season, now.day]);
    expect(m.seen).toEqual({ [SEEN_CART]: Math.floor(r.at / 60000), [SEEN_CARD]: now.day });
    r.at += DAY;
    expect(r.clock.dayKey).toBe(now.day + 1);
  });

  it('a date from before this build never makes a save give up its own, nor do three days in pieces', () => {
    const r = rig(), { day } = r.clock.moment();
    for (let i = 0; i < 9; i++) {
      r.at = Date.UTC(2020, 0, 1 + i);
      expect(r.clock.dayKey).toBe(day);
    }
    for (const back of [48, 46, 0, 45, 43]) { // the right date in between begins the count again
      r.at = NOON - back * DAY;
      expect(r.clock.dayKey).toBe(day);
    }
  });

  it('a player back after a long time away has the day it is, from the first reading on', () => {
    for (const days of [31, 45, 400, 4000]) {
      const r = rig(), { day } = r.clock.moment();
      r.save.meta.checkin.day = day;
      r.at += days * DAY;
      expect(r.clock.moment()).toMatchObject({ ms: r.at, day: day + days });
      expect(r.save.meta.checkin.day).toBe(day);
      r.at += DAY;
      expect(r.clock.dayKey).toBe(day + days + 1);
    }
  });

  it('a device that never had the right date goes on by its own days, and is put right at once', () => {
    const r = rig(Date.UTC(2020, 0, 1)), { day } = r.clock.moment();
    r.at += DAY;
    expect(r.clock.dayKey).toBe(day + 1);
    r.at = NOON;
    expect(r.clock.dayKey).toBe(NOON / DAY - 0.5);
  });

  it('a season does not go back with the rest', () => {
    const r = rig(Date.UTC(2026, 11, 3)), { season } = r.clock.moment(), m = r.save.meta;
    m.pass.season = m.arena.season = season;
    r.at -= 10 * DAY;
    expect(r.clock.season).toBe(season - 1);
    expect([m.pass.season, m.arena.season]).toEqual([season, season]);
  });

  it('a device without a clock (1970) breaks nothing', () => {
    const r = rig(-5);
    expect(r.clock.moment()).toEqual({ ms: 0, day: 0, week: 0, season: 0 });
  });
});
