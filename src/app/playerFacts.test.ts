import { describe, expect, it } from 'vitest';
import type { TrackData } from '../platform/types';
import { AdTelemetry } from './adTelemetry';
import { playerFacts } from './playerFacts';
import { freshSave } from './save';
import { GAME_VERSION, Telemetry } from './telemetry';

const DAY = 86_400_000;
const FACTS = { session: 3, days: 2, commander: 4, payer: false };

const tele = () => {
  const sent: [string, TrackData][] = [];
  return { t: new Telemetry((n, d) => void sent.push([n, d]), () => 0), sent };
};

describe('what every event of the meta game and the ads says of the player', () => {
  it('is the session, the days since the first, the commander level and whether they paid', () => {
    const save = freshSave();
    save.sessions = 3;
    save.firstDay = 100;
    expect(playerFacts(save, 102 * DAY + 5)).toEqual({ session: 3, days: 2, commander: 1, payer: false });
    save.meta.pay.n = 1;
    expect(playerFacts(save, 102 * DAY).payer).toBe(true);
  });

  it('goes with every meta event, whose own fields stand', () => {
    const { t, sent } = tele();
    t.who = () => FACTS;
    t.metaEvent('unit_up', { unit: 'militia', lv: 2 });
    expect(sent).toEqual([['unit_up', { ...FACTS, unit: 'militia', lv: 2, game_version: GAME_VERSION }]]);
  });

  it('is waited for: what the meta game says while the page still starts goes out once it is known', () => {
    const { t, sent } = tele();
    t.metaEvent('purchase', { id: 'starter', cents: 99, first: true });
    expect(sent).toEqual([]);
    t.who = () => FACTS;
    expect(sent).toEqual([['purchase', { ...FACTS, id: 'starter', cents: 99, first: true, game_version: GAME_VERSION }]]);
  });

  it('goes with every ad event too', () => {
    const sent: [string, TrackData][] = [];
    const ads = new AdTelemetry((n, d) => void sent.push([n, d]));
    ads.offer('brief');
    ads.who = () => FACTS;
    ads.click('idle_rush');
    ads.free('idle_rush');
    ads.interRequest({ world: 'campaign', level: '1-2' });
    expect(sent).toEqual([
      ['ad_rewarded_offer', { placement: 'brief' }],
      ['ad_rewarded_click', { ...FACTS, placement: 'idle_rush' }],
      ['ad_rewarded_free', { ...FACTS, placement: 'idle_rush' }],
      ['ad_inter_request', { ...FACTS, world: 'campaign', level: '1-2' }],
    ]);
  });
});
