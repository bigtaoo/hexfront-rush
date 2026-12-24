import { describe, expect, it, vi } from 'vitest';
import type { Game } from '../../game';
import { HomeDoor } from './HomeDoor';

const rig = () => {
  const elite = { screens: { on: false }, chapter: () => 2 };
  const g = {
    sound: { unlock: vi.fn(), play: vi.fn() },
    tele: { menu: vi.fn() },
    save: { sessions: 4, stages: [] },
    hub: { registry: { get: () => elite } },
    screens: { campaign: vi.fn() },
  };
  return { g, elite, door: new HomeDoor(g as unknown as Game) };
};

describe('the ways out of the home, as the telemetry counts them', () => {
  it('counts the elite map under a name of its own, not as the campaign', () => {
    const r = rig();
    r.door.elite();
    expect(r.g.tele.menu).toHaveBeenCalledWith('elite', 'menu', 4);
    expect(r.elite.screens.on).toBe(true);
    expect(r.g.screens.campaign).toHaveBeenCalledWith(2);
  });
});
