// The castle a player wears on the board (castleSkins.ts, castleSheet.ts): the plain one until its
// picture is in and for good when it never comes, the same texture all along, nobody else's castle
// touched, and off the GPU when the match is over.

import { Rectangle, Texture, TextureSource } from 'pixi.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CASTLES } from '../app/meta/skins/skinBook';
import { TEAM_BLUE, TEAM_RED } from '../sim/rules';
import { CastleSheet } from './castleSheet';
import { CASTLE_URLS, CastleSkins } from './castleSkins';

const page = new TextureSource({ width: 1024, height: 1024, label: 'page' });
const plainOf = (label: string, x: number): Texture =>
  new Texture({ source: page, label, frame: new Rectangle(x, 4, 210, 303), orig: new Rectangle(0, 0, 210, 303) });
const BLUE = plainOf('base_blue', 4), RED = plainOf('base_red', 222);

/** Skins whose picture is answered by hand. */
function rig() {
  const asks: Array<{ url: string; ok(): Promise<void>; fail(): Promise<void> }> = [];
  const flush = async (): Promise<void> => void (await vi.advanceTimersByTimeAsync(0));
  const fetch = (url: string): Promise<ImageBitmap> =>
    new Promise((yes, no) =>
      asks.push({
        url,
        ok: () => (yes({ width: 424, height: 303 } as ImageBitmap), flush()),
        fail: () => (no(new Error('offline')), flush()),
      }),
    );
  return { asks, skins: new CastleSkins((name) => (name === 'none' ? null : new CastleSheet(name, fetch))) };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('the castle worn on the board', () => {
  it('has a picture for every castle of the tables, at an address of its own', () => {
    expect(Object.keys(CASTLE_URLS).sort()).toEqual([...CASTLES].sort());
    for (const url of Object.values(CASTLE_URLS)) expect(url).not.toMatch(/^data:/);
  });

  it('asks for nothing while nobody wears anything', () => {
    const { asks, skins } = rig();
    void skins.prepare(null);
    skins.dress(null, TEAM_BLUE);
    expect(skins.tex(TEAM_BLUE, BLUE)).toBe(BLUE);
    skins.dress('none', TEAM_BLUE);
    expect(skins.tex(TEAM_BLUE, BLUE)).toBe(BLUE);
    expect(asks).toHaveLength(0);
  });

  it('is the plain one until the picture is in, then the worn one in the very same texture', async () => {
    const { asks, skins } = rig();
    skins.dress('dragon', TEAM_RED);
    const t = skins.tex(TEAM_RED, RED);
    expect(t).not.toBe(RED);
    expect(t.source).toBe(page);
    expect([t.frame.x, t.width, t.height, t.label]).toEqual([222, 210, 303, 'base_red']);
    let told = 0;
    t.on('update', () => told++);
    await asks[0]!.ok();
    expect(told).toBeGreaterThan(0);
    expect(t.source).not.toBe(page);
    expect([t.frame.x, t.width, t.height, t.label]).toEqual([214, 210, 303, 'base_red']);
    expect(t.uvs.x0).toBeCloseTo(214 / 424);
    expect(skins.tex(TEAM_RED, RED)).toBe(t);
    // the atlas' own is as it was
    expect([RED.source, RED.frame.x]).toEqual([page, 222]);
  });

  it('leaves the rival plain, and both when nothing is worn again', async () => {
    const { asks, skins } = rig();
    void skins.prepare('winter');
    await asks[0]!.ok();
    skins.dress('winter', TEAM_BLUE);
    expect(skins.tex(TEAM_BLUE, BLUE).frame.x).toBe(0);
    expect(skins.tex(TEAM_BLUE, BLUE).source).not.toBe(page);
    expect(skins.tex(TEAM_RED, RED)).toBe(RED);
    skins.dress(null, TEAM_BLUE);
    expect(skins.tex(TEAM_BLUE, BLUE)).toBe(BLUE);
    expect(asks).toHaveLength(1);
  });

  it('is tried twice, stays plain when it never comes, and is asked for again next match', async () => {
    const { asks, skins } = rig();
    skins.dress('royal', TEAM_BLUE);
    const t = skins.tex(TEAM_BLUE, BLUE);
    await asks[0]!.fail();
    await vi.advanceTimersByTimeAsync(2_000);
    await asks[1]!.fail();
    expect(asks).toHaveLength(2);
    expect(t.source).toBe(page);
    skins.dress('royal', TEAM_BLUE);
    await asks[2]!.ok();
    expect(t.source).not.toBe(page);
  });

  it('leaves the GPU when the match is over, and stays there for the next', async () => {
    const { asks, skins } = rig();
    skins.dress('ruins', TEAM_BLUE);
    await asks[0]!.ok();
    const unload = vi.spyOn(skins.tex(TEAM_BLUE, BLUE).source, 'unload');
    skins.dress('ruins', TEAM_BLUE);
    expect(unload).not.toHaveBeenCalled();
    skins.dress(null, TEAM_BLUE);
    expect(unload).toHaveBeenCalledTimes(1);
    expect(asks).toHaveLength(1);
  });
});
