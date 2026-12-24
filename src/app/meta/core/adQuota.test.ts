import { describe, expect, it } from 'vitest';
// the build's own config, plain JavaScript without types of its own
// @ts-expect-error no declaration file
import { BRIDGE_CONFIG } from '../../../../vite.playgama.config.js';
import { DAY, metaRig } from '../../../test/metaRig';
import { midnight } from '../../../test/midnight';
import { META_AD_IDS, META_ADS } from './economy/ads';

describe('the meta game\'s rewarded placements', () => {
  it('are known to the platform by the same names', () => {
    const { placements } = (BRIDGE_CONFIG as { advertisement: { rewarded: { placements: { id: string }[] } } }).advertisement.rewarded;
    expect(placements.map((p) => p.id).sort()).toEqual(['head_start', ...META_AD_IDS].sort());
  });

  it('have so many uses a day, and all of them again the next', () => {
    const r = metaRig(), q = r.hub.quota;
    for (let i = META_ADS.flip_all; i > 0; i--) {
      expect(q.left('flip_all')).toBe(i);
      expect(q.use('flip_all')).toBe(true);
    }
    expect([q.left('flip_all'), q.use('flip_all'), q.left('idle_rush')]).toEqual([0, false, META_ADS.idle_rush]);
    r.at += DAY;
    expect(q.left('flip_all')).toBe(META_ADS.flip_all);
  });

  it('a clock put back gives none of them again', () => {
    const r = metaRig(), q = r.hub.quota;
    while (q.use('free_pull'));
    for (const days of [1, 5, 300]) {
      r.at -= days * DAY;
      expect(q.left('free_pull')).toBe(0);
    }
  });

  it('counts a use on the day it found it left on, also when midnight falls in between', () => {
    const r = metaRig(), q = r.hub.quota, { day } = r.hub.clock.moment();
    q.use('free_pull');
    r.save.meta.ads.used.free_pull = META_ADS.free_pull - 1;
    midnight(r);
    expect(q.use('free_pull')).toBe(true);
    expect(r.save.meta.ads).toEqual({ day, used: { free_pull: META_ADS.free_pull } });
  });

  it('the month card spares the ad while it lasts', () => {
    const r = metaRig(), q = r.hub.quota;
    expect(q.free('flip_all')).toBe(false);
    r.save.meta.pay.card = r.hub.clock.dayKey;
    expect([q.free('flip_all'), q.free('idle_rush'), q.free('free_pull')]).toEqual([true, true, false]);
    r.at += DAY;
    expect(q.free('flip_all')).toBe(false);
  });

  it('there are none with the meta game off', () => {
    const q = metaRig({ level: 0 }).hub.quota;
    expect(META_AD_IDS.map((p) => [q.left(p), q.free(p), q.use(p)])).toEqual(META_AD_IDS.map(() => [0, false, false]));
  });
});
