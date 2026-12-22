// With the meta game off (META_LEVEL 0) the new home is not there: the game asks it on every panel and
// every frame (game.ts, boot.ts, qualityRuntime.ts), and each answer has to be the one that leaves
// the old way as it was. No page is set up here, so a touch of the document would throw.

import { describe, expect, it, vi } from 'vitest';
import type { Panel } from '../dom';
import type { Game } from '../game';
import { freshSave } from '../save';
import { HomeLink } from './home/HomeLink';

describe('the new home with the meta game off', () => {
  it('fetches nothing, hides nothing, stops nothing', async () => {
    const chunk = vi.fn(() => Promise.reject(new Error('asked for')));
    const save = { ...freshSave(), tutorialDone: true };
    const home = new HomeLink({ hub: { gate: { on: false } }, save, mode: 'demo', app: {} } as unknown as Game, chunk);
    home.wire();
    await home.ready();
    for (const p of ['menu', 'brief', 'menu', null, 'result', 'menu'] as (Panel | null)[]) {
      home.shown(p);
      expect([home.on, home.live, home.still, home.asleep, home.briefed]).toEqual([false, false, false, false, false]);
      expect(home.scene()).toBeNull();
    }
    expect(await home.open('home.career')).toBe(false);
    expect(chunk).not.toHaveBeenCalled();
  });
});
