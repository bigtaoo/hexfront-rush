// The card behind a reward's picture: every kind says what it is for and where it is from, and a tile
// brings it up wherever it stands.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REWARD_KINDS, type Reward } from '../core/reward';
import { ENTER_MS } from '../ui/PanelStack';
import { RewardTile } from '../ui/RewardTile';
import { node } from '../ui/test/fakeDom';
import { GoodsInfo } from './GoodsInfo';
import { homeRig, played } from './test/homeRig';

vi.mock('../ui/MetaFit', () => ({ MetaFit: class { start = vi.fn(); stop = vi.fn(); } }));
beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const rig = () => homeRig({ level: 5, save: played(1) });

describe('what a reward is for', () => {
  it('is said for each of the kinds, with where it comes from', async () => {
    const info = new GoodsInfo((await rig()).hub);
    const said = REWARD_KINDS.map((k) => info.of({ k, id: 1, n: 1 }));
    for (const { text } of said) expect(text!.match(/\./g)!.length, text).toBeGreaterThanOrEqual(2);
    for (const { text } of said) expect(text).not.toMatch(/(home|ui|skins)\.\w|\{/);
    expect(new Set(said.map((s) => s.text)).size).toBe(REWARD_KINDS.length);
  });

  it('counts what the player holds', async () => {
    const r = await rig(), info = new GoodsInfo(r.hub), owned = (x: Omit<Reward, 'n'>) => info.of({ ...x, n: 1 }).owned;
    Object.assign(r.save.meta, { gems: 70, pieces: { 4: 2 }, frames: [2] });
    r.save.meta.cards[3] = 9;
    expect([owned({ k: 'gems' }), owned({ k: 'card', id: 3 }), owned({ k: 'piece', id: 4 }), owned({ k: 'piece', id: 5 }), owned({ k: 'frame', id: 2 }), owned({ k: 'relic', id: 1 })]).toEqual([70, 9, 2, 0, 1, 0]);
    expect(owned({ k: 'xp' })).toBeUndefined();
  });

  it('comes up over the page at a tap on a tile that does nothing else', async () => {
    const r = await rig();
    r.home.show();
    await r.wait(ENTER_MS);
    node(new RewardTile({ k: 'forge', n: 3 }).el).click();
    await r.wait(ENTER_MS);
    expect(r.home.shell.stack.top?.id).toBe('info');
    expect(r.q('.m-prose')!.textContent).toContain('gear');
    r.home.shell.stack.close();
    await r.wait(ENTER_MS);
    const still = node(new RewardTile({ k: 'forge', n: 3 }, { still: true }).el);
    still.click();
    expect([still.tagName.toLowerCase(), r.home.shell.stack.depth]).toEqual(['span', 0]);
  });
});
