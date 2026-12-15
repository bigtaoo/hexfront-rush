import { describe, expect, it, vi } from 'vitest';
import { installCanvas } from '../test/canvasFakes';
import type { Engine } from '../sim/engine';
import { hexDist } from '../sim/hex';
import { baseTile, generateMap, type Tile } from '../sim/map';
import { TEAM_BLUE, TEAM_RED, TEAMS } from '../sim/rules';
import { GroundLook } from './groundLook';
import { Pen } from './pen';
import { rgbOf } from './color';

/** The largest channel difference between two colours. */
const apart = (a: string, b: string) => Math.max(...rgbOf(a).map((v, i) => Math.abs(v - rgbOf(b)[i]!)));

// What each tile on the ground looks like (groundLook.ts), pinned by the Pen cache key it draws
// under: `tile|side|top|obstacle|grid|water|flat|edge`. The key is the whole look -- two tiles with the same
// key share one drawing -- so these strings are the board's colours. They were taken from the code
// that D176 proved pixel-identical to the ground before the split (12 skins, ground layer only); a
// change here is a change to the picture and wants the same look in the browser.
//
// The board is a bare generated map with every tile unowned, not an Engine: the look depends only on
// the map, the seed and each tile's owner, so a change to the rules cannot move these.

installCanvas();

function board(seed: number) {
  const m = generateMap(seed);
  for (const t of m.tiles) t.owner = 0;
  const eng = { themeKey: m.themeKey, config: { seed }, tiles: m.tiles } as unknown as Engine;
  const look = new GroundLook();
  look.build(eng);
  const homes = TEAMS.map((tm) => m.tiles[baseTile(tm)]!);
  const dist = (t: Tile) => Math.min(...homes.map((h) => hexDist(t.c, t.r, h.c, h.r)));
  const first = (ok: (t: Tile) => boolean) => m.tiles.find(ok)!;
  const wetObst = (t: Tile) => t.obst === 'rock' || t.obst === 'ice';
  const probes = {
    home: first((t) => !t.obst && dist(t) <= 4 && !homes.includes(t)),
    field: first((t) => !t.obst && dist(t) > 4 && dist(t) <= 8),
    middle: first((t) => !t.obst && dist(t) > 8),
    dry: first((t) => !!t.obst && !wetObst(t)),
    rock: first(wetObst),
  };
  return { look, probes, tiles: m.tiles };
}

/** The Pen cache key a tile's look draws under. */
function keyOf(look: GroundLook, t: Tile): string {
  const spy = vi.spyOn(Pen, 'shared');
  try {
    look.ctxOf(t);
    return spy.mock.calls[0]![0];
  } finally {
    spy.mockRestore();
  }
}

/** Every probe's key, then the middle tile's key under each team. */
function keys(seed: number): Record<string, string> {
  const { look, probes } = board(seed);
  const out: Record<string, string> = {};
  for (const [n, t] of Object.entries(probes)) out[n] = keyOf(look, t);
  probes.middle.owner = TEAM_BLUE;
  out.blue = keyOf(look, probes.middle);
  probes.middle.owner = TEAM_RED;
  out.red = keyOf(look, probes.middle);
  probes.middle.owner = 0;
  return out;
}

describe('GroundLook', () => {
  it('desert-oasis (seed 6): bands by distance, a rock becomes a pond, territories off the field', () => {
    expect(keys(6)).toEqual({
      home: 'tile|#897336|#dab962|0|#b99943|0|0|-',
      field: 'tile|#897336|#ceae59|0|#ad8e3b|0|0|-',
      middle: 'tile|#897336|#c1a451|0|#a08434|0|0|-',
      dry: 'tile|#897336|#ccac58|1|#ab8d3a|0|0|-',
      rock: 'tile|#357164|#5aab9a|1|-|1|0|-',
      blue: 'tile|#897336|#b0a366|0|#739aaa|0|0|#79a3b4',
      red: 'tile|#897336|#c8964d|0|#dc6641|0|0|#e96b44',
    });
  });

  it('meadow-summer (seed 2): no water, so a rock stays a rock', () => {
    expect(keys(2)).toEqual({
      home: 'tile|#1e4c45|#37796f|0|#285a52|0|0|-',
      field: 'tile|#1e4c45|#316d63|0|#224e47|0|0|-',
      middle: 'tile|#1e4c45|#2c6159|0|#1d423d|0|0|-',
      dry: 'tile|#1e4c45|#326e65|1|#234f48|0|0|-',
      rock: 'tile|#1e4c45|#326f66|1|#235049|0|0|-',
      blue: 'tile|#1e4c45|#2d676d|0|#307faf|0|0|#3386ba',
      red: 'tile|#1e4c45|#445b54|0|#994946|0|0|#a34e4a',
    });
  });

  it('snow-field (seed 5): no water, ice stays ice', () => {
    expect(keys(5)).toEqual({
      home: 'tile|#8b9595|#e2f0f1|0|#c2d2d3|0|0|-',
      field: 'tile|#8b9595|#d9e9ea|0|#b8cbcc|0|0|-',
      middle: 'tile|#8b9595|#c9d9da|0|#a8bbbc|0|0|-',
      dry: 'tile|#8b9595|#d6e4e5|1|#b6c7c7|0|0|-',
      rock: 'tile|#8b9595|#d6e4e5|1|#b6c7c7|0|0|-',
      blue: 'tile|#8b9595|#b7d1de|0|#75b0e5|0|0|#7cbaf3',
      red: 'tile|#8b9595|#cfc5c6|0|#df7b7c|0|0|#ec8283',
    });
  });

  it('a territory keeps its ground showing and wears the team round its edge (D213)', () => {
    const { look, tiles } = board(6);
    const field = keys(6);
    // owned, the tile is its own zone washed a little toward the team, not the team colour flat
    for (const team of ['blue', 'red'] as const) {
      const [, , top, , , , , edge] = field[team]!.split('|');
      const [, , bare] = field.middle!.split('|');
      expect(edge).not.toBe('-');
      expect(apart(top!, bare!)).toBeLessThan(apart(edge!, bare!) / 2);
    }
    // so zones and patches show through a territory: more than one look per team and shade
    for (const team of [TEAM_BLUE, TEAM_RED]) {
      const seen = new Set<string>(), edges = new Set<string>();
      for (const t of tiles) {
        if (t.obst || t.shade) continue;
        t.owner = team;
        const k = keyOf(look, t);
        seen.add(k);
        edges.add(k.split('|')[7]!);
        t.owner = 0;
      }
      expect(seen.size).toBeGreaterThan(1);
      // while the edge band is one colour end to end: it is what says whose land this is
      expect(edges.size).toBe(1);
    }
  });

  it('shares one context per look, and swaps it when the tile changes hands', () => {
    const { look, probes } = board(6);
    const t = probes.middle;
    const bare = look.ctxOf(t);
    expect(look.ctxOf(t)).toBe(bare);
    t.owner = TEAM_BLUE;
    const blue = look.ctxOf(t);
    expect(blue).not.toBe(bare);
    t.owner = 0;
    expect(look.ctxOf(t)).toBe(bare);
  });

  it("the leash's ink goes against the board: pale on a dark meadow, dark on sand and snow", () => {
    expect(board(2).look.leashInk()).toBe('rgba(226,236,230,0.17)');
    expect(board(6).look.leashInk()).toBe('rgba(36,24,10,0.15)');
    expect(board(5).look.leashInk()).toBe('rgba(36,24,10,0.15)');
  });
});
