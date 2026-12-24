// The menu's screens that wait for something from outside: the leaderboard (screens.ts `board`).

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Game } from './game';

const shown = vi.hoisted(() => [] as unknown[]);
vi.mock('./campaignUi', () => ({ showBoard: (rows: unknown) => shown.push(rows), updateMenu: () => undefined }));
vi.mock('./dom', () => ({ $: () => undefined, openPanel: () => 'board', refit: () => undefined, updateRecord: () => undefined }));

import { Screens } from './screens';

describe('Screens', () => {
  beforeEach(() => void (shown.length = 0));

  it('ends the wait for a board that could not be read: it is shown as one without rows (D656)', async () => {
    const g = { show: () => undefined, boardFromMenu: true, platform: { topScores: () => Promise.reject(new Error('down')) } };
    new Screens(g as unknown as Game).board('stars');
    expect(shown).toEqual([null]);
    await vi.waitFor(() => expect(shown).toEqual([null, []]));
  });
});
