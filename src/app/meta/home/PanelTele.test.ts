// Which panels and pages a player opened: each once a session, a slow one every time (D647).
import { expect, it } from 'vitest';
import type { TrackData } from '../../../platform/types';
import { MAX_SLOW, PanelTele } from './PanelTele';

function rig() {
  const sent: [string, TrackData][] = [];
  return { sent, tele: new PanelTele((n, d) => void sent.push([n, d]), () => 'battle') };
}

it('tells of each panel once, with where it was opened from', () => {
  const { sent, tele } = rig();
  tele.opened({ id: 'units.page', from: 'units', ms: 12.4 });
  tele.opened({ id: 'units.page', from: '', ms: 9 });
  tele.opened({ id: 'recruit', from: '', ms: 3 });
  tele.turned('city', 20.6);
  tele.turned('city', 20);
  // a page and a panel of one name are two things
  tele.turned('shop', 1);
  tele.opened({ id: 'shop', from: '', ms: 1 });
  expect(sent).toEqual([
    ['panel_open', { id: 'units.page', via: 'units', ms: 12 }],
    ['panel_open', { id: 'recruit', via: 'battle', ms: 3 }],
    ['page_turn', { page: 'city', ms: 21 }],
    ['page_turn', { page: 'shop', ms: 1 }],
    ['panel_open', { id: 'shop', via: 'battle', ms: 1 }],
  ]);
});

it('tells of a slow one again, and not for ever', () => {
  const { sent, tele } = rig();
  tele.opened({ id: 'recruit', from: '', ms: 100 });
  tele.opened({ id: 'recruit', from: '', ms: 100 });
  expect(sent).toHaveLength(1);
  for (let i = 0; i < 50; i++) tele.opened({ id: 'recruit', from: '', ms: 100.1 });
  expect(sent).toHaveLength(1 + MAX_SLOW);
});
