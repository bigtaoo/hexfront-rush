import { describe, expect, it } from 'vitest';
import type { Game } from './game';
import { simPace } from './tickLoop';

// One pace for the sim and the view (tickLoop.ts): game.ts hands the renderer the wall dt times
// simPace, so a 4x replay's damage numbers live as many ticks as at 1x instead of piling up.

const game = (o: { mode?: string; watchSpeed?: number; speed?: number; backlog?: number }): Game =>
  ({
    mode: o.mode ?? 'solo',
    watchSpeed: o.watchSpeed ?? 1,
    dev: { speed: o.speed ?? 1 },
    backlog: () => o.backlog ?? 0,
  }) as unknown as Game;

describe('sim pace', () => {
  it('is real time in a plain match', () => {
    expect(simPace(game({}))).toBe(1);
  });

  it('follows the replay speed, and only in a replay', () => {
    expect(simPace(game({ mode: 'watch', watchSpeed: 4 }))).toBe(4);
    expect(simPace(game({ mode: 'watch', watchSpeed: 0 }))).toBe(0);
    expect(simPace(game({ mode: 'solo', watchSpeed: 4 }))).toBe(1);
  });

  it('follows the dev speed and the online catch-up together', () => {
    expect(simPace(game({ speed: 2 }))).toBe(2);
    expect(simPace(game({ mode: 'online', backlog: 100 }))).toBe(2);
    expect(simPace(game({ mode: 'watch', watchSpeed: 2, speed: 3 }))).toBe(6);
  });
});
