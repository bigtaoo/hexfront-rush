// The camera turns a screen of pixels into a view of the board: where the two HUD rails sit, how
// much of the map a play zoom shows, and which world point a tap landed on. It is the one piece of
// the view with real arithmetic in it, and the arithmetic is reversible — a tap goes screen to
// world and the sprites come back world to screen — so a sign or a factor wrong here does not
// throw, it just puts the board somewhere else and sends every tap to the wrong hex.

import { describe, expect, it } from 'vitest';
import { Engine } from '../sim/engine';
import { FP } from '../sim/fixed';
import { NTILES } from '../sim/hex';
import { baseTile } from '../sim/map';
import { PHASE_PLAY, TEAM_BLUE, TEAM_RED } from '../sim/rules';
import { besideSide, castleBox, castleFrame, type Rect } from './backdropFrame';
import { Camera, MAX_CELL_PX, railHeights } from './camera';
import { LOOK_B, LOOKB_VIEW } from './lookB';
import { MAP_X0, MAP_X1, MAP_Y0, MAP_Y1, SQRT3, SQUASH, VIEW_FLIP_Y, VIEW_HEXES, VIEW_ROWS } from './viewConst';

const MAP_W = MAP_X1 - MAP_X0, MAP_H = MAP_Y1 - MAP_Y0;
const VIEW = LOOK_B ? LOOKB_VIEW : { hexes: VIEW_HEXES, rows: VIEW_ROWS };
/** The screens the game actually meets: a desktop, a phone held up and lying down, a small tablet,
 *  the old 4:3 of a school laptop, and a portal's thumbnail panel. */
const SCREENS: [number, number][] = [
  [1920, 1080], [1366, 768], [390, 844], [844, 390], [768, 1024], [320, 480], [300, 120], [160, 90], [1, 1],
];
/** Enough of an Engine for the camera: it reads tile positions, live buildings and the phase. */
const TILES = Array.from({ length: NTILES }, (_, i) => ({ x: (i % 13) * 1732, y: Math.floor(i / 13) * 1500 }));
const engine = (): Engine => ({ tiles: TILES, units: [], blds: [], phase: PHASE_PLAY, introT: 0 }) as unknown as Engine;
const fresh = (W: number, H: number): Camera => {
  const c = new Camera();
  c.resize(W, H);
  return c;
};

describe('the screen layout', () => {
  it('leaves a play area between the two rails on every screen, down to a thumbnail', () => {
    // a portal lists a game in a small panel, and a desktop window can be dragged nearly shut.
    // The rails have a minimum height meant for a phone; taken as given on a screen shorter than
    // the two of them the play area comes out negative, and so does every scale drawn from it —
    // the board would be drawn mirrored and inside out and the camera clamp would collapse
    for (const [W, H] of SCREENS) {
      const c = fresh(W, H);
      const state = [W, H, c.hudTop > 0, c.hudBot > 0, c.hudTop + c.hudBot < H, c.availH > 0, c.fitScale > 0, c.scale > 0];
      expect(state).toEqual([W, H, true, true, true, true, true, true]);
      expect(c.playScale).toBeGreaterThanOrEqual(c.fitScale);
    }
  });

  it('keeps the board between the two rails on any frame big enough to see', () => {
    for (const [W, H] of SCREENS) {
      if (H < 60) continue; // below this the rails have given up everything and nothing is playable
      const c = fresh(W, H);
      expect([W, H, c.viewCY > c.hudTop, c.viewCY < H - c.hudBot]).toEqual([W, H, true, true]);
    }
  });

  it('gives the rails their full height on anything a player holds in a hand', () => {
    // the squeeze is for frames nobody plays in; a phone must be untouched by it
    for (const H of [272, 320, 480, 667, 844, 1080, 1440, 2400]) {
      const c = fresh(390, H);
      expect([H, c.hudTop]).toEqual([H, railHeights(390, H).top]);
      expect([H, c.hudBot]).toEqual([H, railHeights(390, H).bot]);
    }
  });

  it('sizes the rails by the height on a screen lying down, and leaves a phone as it was (ui-fix B)', () => {
    // upright: the shares a phone was tuned on, to the last digit
    for (const H of [480, 667, 844, 1080, 2400]) {
      expect(railHeights(390, H)).toEqual({ top: Math.max(48, Math.min(68, H * 0.072)), bot: Math.max(54, Math.min(78, H * 0.088)) });
    }
    // a phone lying down keeps the floor it had
    expect(railHeights(844, 390)).toEqual({ top: 48, bot: 54 });
    // a monitor gets rails in proportion to it: 1280x720 about 65 / 76, never past 84 / 96
    const m = railHeights(1280, 720);
    expect(m.top).toBeCloseTo(64.8, 6);
    expect(m.bot).toBeCloseTo(75.6, 6);
    expect(railHeights(3840, 2160)).toEqual({ top: 84, bot: 96 });
    // and the board between them still gets most of the screen
    for (const [W, H] of [[1280, 720], [1366, 768], [1920, 1080], [1024, 600]] as [number, number][]) {
      const c = fresh(W, H);
      expect([W, H, c.availH / H > 0.7]).toEqual([W, H, true]);
    }
  });

  /** The play zoom VIEW alone asks for (the small-screen rule, before the cell cap): so many hexes
   *  across the board and rows along it, the rows running across the screen when it lies down. */
  const asked = (c: Camera): number =>
    c.turned
      ? Math.min((c.W - 12) / (1.5 * VIEW.rows + 1.5), c.availH / (SQRT3 * VIEW.hexes * SQUASH))
      : Math.min((c.W - 12) / (SQRT3 * VIEW.hexes), c.availH / ((1.5 * VIEW.rows + 1.5) * SQUASH));
  /** View units of board shown at play zoom: across it (hexes) and along it (rows), either way up. */
  const shown = (c: Camera): { across: number; along: number } => {
    const sx = (c.W - 12) / c.playScale, sy = c.availH / (c.playScale * SQUASH);
    return c.turned ? { across: sy, along: sx } : { across: sx, along: sy };
  };

  it('shows about the intended stretch of board at play zoom', () => {
    // the zoom takes whichever axis runs out first, so one of the two is tight and neither is
    // ever looser than asked for -- unless the cell cap took over, and then it is looser on purpose,
    // or the whole board fits (a desktop with the board lying down, D186)
    for (const [W, H] of [[390, 844], [1920, 1080], [844, 390], [1366, 768]] as [number, number][]) {
      const c = fresh(W, H);
      const { across, along } = shown(c);
      const tight = across <= SQRT3 * VIEW.hexes + 1e-9 || along <= 1.5 * VIEW.rows + 1.5 + 1e-9;
      const capped = Math.abs(c.playScale * SQRT3 - MAX_CELL_PX) < 1e-9;
      const all = c.playScale === c.fitScale;
      expect([W, H, tight || capped || all]).toEqual([W, H, true]);
    }
  });

  it('leaves a phone exactly as it was and gives a big screen more board, not bigger cells (D151)', () => {
    // a phone's zoom is the small-screen rule to the last digit: the cap is for screens with room
    for (const [W, H] of [[844, 390], [390, 844], [667, 375], [375, 667], [320, 480], [932, 430]] as [number, number][]) {
      const c = fresh(W, H);
      expect([W, H, c.playScale]).toEqual([W, H, Math.max(c.fitScale, asked(c))]);
    }
    // a desktop: no cell wider than the cap (unless that is the whole board), and more rows along
    // the board than the small-screen rule's
    for (const [W, H] of [[1280, 720], [1366, 768], [1920, 1080]] as [number, number][]) {
      const c = fresh(W, H);
      const rows = shown(c).along / 1.5;
      const cell = c.playScale * SQRT3 <= MAX_CELL_PX + 1e-9 || c.playScale === c.fitScale;
      expect([W, H, cell, rows > VIEW.rows + 3]).toEqual([W, H, true, true]);
      expect(c.playScale).toBeLessThan(asked(c));
    }
  });

  it('always has an overview worth opening: the map is taller than any screen shows', () => {
    // the map is 25 rows and a play view is about 8; no screen held upright fits the whole of it at
    // play zoom, so the zoom button is always live during a match. Lying down (D186) a desktop may
    // show the whole board at play zoom, and then there is no button: never a button for nothing
    for (const [W, H] of SCREENS) {
      const c = fresh(W, H);
      if (c.turned) expect([W, H, c.canZoom]).toEqual([W, H, !c.fitAll]);
      else expect([W, H, c.canZoom, c.fitAll]).toEqual([W, H, true, false]);
    }
    // a phone lying down still has more board than it shows
    expect(fresh(844, 390).canZoom).toBe(true);
  });

  it('takes the whole map in once the overview is open', () => {
    const c = fresh(390, 844);
    c.setView({ tiles: [] } as unknown as Engine, TEAM_BLUE);
    c.placeCamera((MAP_X0 + MAP_X1) / 2, (MAP_Y0 + MAP_Y1) / 2);
    c.setOverview(true);
    c.update({ units: [], tiles: [] } as unknown as Engine, 2, true); // a demo step glides the zoom home
    c.demo = false;
    c.update({ units: [] } as unknown as Engine, 2, true);
    expect(c.overview).toBe(false); // switching to the menu closes it
  });
});

describe('screen and world', () => {
  it('takes a tap back to the world point the sprite was drawn at', () => {
    for (const [W, H] of SCREENS) {
      const c = fresh(W, H);
      c.placeCamera((MAP_X0 + MAP_X1) / 2, (MAP_Y0 + MAP_Y1) / 2);
      for (const [vx, vy] of [[0, 0], [3.5, 7.25], [MAP_X1, MAP_Y1], [-2, -2]]) {
        const s = c.worldToScreen(vx!, vy!);
        const w = c.screenToWorld(s.x, s.y);
        // screenToWorld answers in world fixed point, un-flipped and, turned, turned back
        const back = c.view(w.x, w.y);
        expect(Math.abs(back.x - vx!)).toBeLessThan(2 / FP);
        expect(Math.abs(back.y - vy!)).toBeLessThan(2 / FP);
      }
    }
  });

  it('draws what flies above the ground under it on both sides (D139)', () => {
    // the sim bakes a projectile's height into world y; red's flip used to turn it down, under the body
    const eng = { tiles: [{ x: 0, y: 0 }] } as unknown as Engine;
    // and on a board turned on its side (D186) up the board is across the screen: the lift moves it
    // back to straight over the ground point, and up
    for (const [W, H] of [[390, 844], [1920, 1080]] as const)
      for (const team of [TEAM_BLUE, TEAM_RED]) {
        const c = fresh(W, H);
        c.setView(eng, team);
        expect(c.turned).toBe(W > H);
        const h = 300, x = 1500, groundY = 4000;
        const ground = c.view(x, groundY);
        const air = c.air({ x: 0, y: 0 }, x, groundY - h, h);
        expect(air.x).toBeCloseTo(ground.x, 10);
        expect(ground.y - air.y).toBeCloseTo((h / FP) * SQUASH, 10);
      }
  });

  it('flips the board for red and only for red, and the flip is its own inverse', () => {
    const eng = { tiles: [{ x: 0, y: 0 }, { x: 1500, y: 3000 }] } as unknown as Engine;
    const blue = fresh(390, 844), red = fresh(390, 844);
    blue.setView(eng, TEAM_BLUE);
    red.setView(eng, TEAM_RED);
    expect(blue.flip).toBe(false);
    expect(red.flip).toBe(true);
    // the board is foreshortened, so a world y arrives in view units SQUASH times shorter -- and
    // that is why view is not its own inverse on the red side: unview undoes both the flip and
    // the squash (screenToWorld is the one caller that needs it).
    expect(blue.tv[1]).toEqual({ x: 1.5, y: 3 * SQUASH });
    expect(red.tv[1]).toEqual({ x: 1.5, y: (VIEW_FLIP_Y - 3) * SQUASH });
    for (const c of [red, blue]) {
      const w = c.unview(c.tv[1]!.x, c.tv[1]!.y);
      expect(w.x).toBeCloseTo(1.5, 10);
      expect(w.y).toBeCloseTo(3, 10);
    }
    // forward is up for both sides: the far row is above the near one on screen
    const near = blue.tv[0]!, far = blue.tv[1]!;
    expect(far.y).toBeGreaterThan(near.y);
    expect(red.tv[1]!.y).toBeLessThan(red.tv[0]!.y);
  });

  it('resets the view when a new match sets it, so nothing carries over', () => {
    const c = fresh(390, 844);
    c.placeCamera(5, 5);
    c.setOverview(true);
    c.zoomK = 1;
    c.setView({ tiles: [] } as unknown as Engine, TEAM_BLUE);
    expect([c.cam, c.camGoal, c.overview, c.zoomK]).toEqual([null, null, false, 0]);
  });

  it('starts the next match at play zoom even if the last one ended zoomed out', () => {
    // retry or next stage from the result screen: no menu in between, so nothing else resets the
    // zoom. The glide only runs while zoomK is away from its goal, and setView put both at 0.
    const c = fresh(390, 844);
    c.setView(engine(), TEAM_BLUE);
    c.update(engine(), 0.016, false);
    const play = c.scale;
    c.setOverview(true);
    for (let i = 0; i < 200; i++) c.update(engine(), 0.016, false);
    expect(c.scale).toBeCloseTo(c.fitScale, 9);
    c.setView(engine(), TEAM_BLUE);
    expect(c.scale).toBeCloseTo(play, 9);
    c.update(engine(), 0.016, false);
    expect(c.scale).toBeCloseTo(play, 9);
    expect(c.fitAll).toBe(false); // so the camera pans again
  });
});

describe('keeping the board on screen', () => {
  it('never lets the camera show past the edge of the map', () => {
    const c = fresh(390, 844);
    for (const [x, y] of [[-100, -100], [100, 100], [MAP_X0, MAP_Y0], [MAP_X1, MAP_Y1]]) {
      c.placeCamera(x!, y!);
      const half = c.W / 2 / c.scale, halfY = c.availH / 2 / c.scale;
      expect(c.cam!.x - half).toBeGreaterThanOrEqual(MAP_X0 - 1e-9);
      expect(c.cam!.x + half).toBeLessThanOrEqual(MAP_X1 + 1e-9);
      expect(c.cam!.y - halfY).toBeGreaterThanOrEqual(MAP_Y0 - 1e-9);
      expect(c.cam!.y + halfY).toBeLessThanOrEqual(MAP_Y1 + 1e-9);
    }
  });

  it('centres an axis the screen is wider than, rather than pinning it to an edge', () => {
    const c = fresh(1920, 1080); // wide enough to show the whole map across: x is the free axis
    const b = c.bounds;
    c.placeCamera(-50, 6);
    expect(c.cam!.x).toBeCloseTo((b.x0 + b.x1) / 2, 9);
    expect(c.ox).toBeCloseTo(c.W / 2 - ((b.x0 + b.x1) / 2) * c.scale, 9);
  });

  it('drags with the finger 1:1, and not at all when the whole map is already shown', () => {
    const c = fresh(390, 844);
    c.placeCamera((MAP_X0 + MAP_X1) / 2, (MAP_Y0 + MAP_Y1) / 2);
    const before = c.cam!.y;
    c.panBy(0, 60);
    expect(c.cam!.y).toBeCloseTo(before - 60 / c.scale, 9);
    expect(c.camGoal).toEqual(c.cam); // a drag becomes the camera's goal, so it stays put
    // in the overview the whole map is on screen, so a drag has nowhere to go
    const zoomed = fresh(390, 844);
    zoomed.placeCamera(0, 0);
    zoomed.setView(engine(), TEAM_BLUE);
    zoomed.placeCamera(0, 0);
    zoomed.setOverview(true);
    zoomed.update(engine(), 5, false);
    expect(zoomed.fitAll).toBe(true);
    const at = { ...zoomed.cam! };
    zoomed.panBy(100, 100);
    expect(zoomed.cam).toEqual(at);
  });

  it('comes back from the overview centred on what the player tapped', () => {
    const c = fresh(390, 844);
    c.placeCamera(0, 0);
    c.setOverview(true);
    expect(c.overview).toBe(true);
    c.setOverview(false, { x: MAP_X1 / 2, y: MAP_Y1 - 1 });
    expect(c.overview).toBe(false);
    expect(c.camGoal!.x).toBeCloseTo(MAP_X1 / 2, 9);
    // the goal is already clamped, so the glide cannot aim off the map
    expect(c.camGoal!.y).toBeLessThanOrEqual(MAP_Y1 - c.availH / 2 / c.playScale + 1e-9);
  });
});

describe('the menu backdrop', () => {
  const demoEng = { units: [] } as unknown as Engine;

  it('fills the opening frame with board rather than table where it stands up or is small', () => {
    // the map is a tall column: at the demo zoom alone the table took half of a 16:9 frame, and
    // the first thing a player sees decides whether they stay. A big screen lying down frames the
    // castles instead (below), and it used to be in this list: without a view set there is no
    // castle to frame, so it still covers, but that is not a screen anyone sees.
    for (const [W, H] of [[1920, 1080], [1366, 768], [390, 844], [844, 390], [768, 1024]] as [number, number][]) {
      const c = fresh(W, H);
      if (W >= H * 1.2 && H >= 480) {
        c.update(demoEng, 1 / 60, true);
      } else {
        c.setView(real(), TEAM_BLUE);
        c.update(real(), 1 / 60, true);
      }
      const covers = MAP_W * c.scale >= W * 0.79 || MAP_H * c.scale >= H * 0.91;
      expect([W, H, covers]).toEqual([W, H, true]);
      expect(c.demo).toBe(true);
      expect(c.canZoom).toBe(false); // no zoom button on the menu
    }
  });

  it('comes back to the match zoom when the menu closes', () => {
    const c = fresh(390, 844);
    c.update(demoEng, 1 / 60, true);
    const menu = c.scale;
    c.setView(engine(), TEAM_BLUE);
    c.update(engine(), 1 / 60, false);
    expect(c.demo).toBe(false);
    expect(c.zoomK).toBe(0);
    expect(c.scale).toBeCloseTo(c.playScale, 9);
    expect(c.scale).not.toBeCloseTo(menu, 3);
  });
});

/** A real match, for the castles' own tiles. */
const real = (): Engine => new Engine({ seed: 3, aiBlue: false, aiRed: false });
/** The lobby at 1280x720 as measured on the page (menuBoard.ts avoidRects, 8 px of air): the
 *  signboard, the buttons, the corner tokens and the two audio switches. */
const LOBBY_1280: Rect[] = [
  { x: 34, y: 241, w: 588, h: 238 }, { x: 670, y: 304, w: 576, h: 113 }, { x: 1155, y: 18, w: 124, h: 62 },
  { x: 2, y: 2, w: 66, h: 66 }, { x: 60, y: 2, w: 66, h: 66 },
];
const inside = (b: Rect, W: number, H: number): boolean => b.x >= 0 && b.y >= 0 && b.x + b.w <= W && b.y + b.h <= H;
const hits = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('the menu backdrop lying down (ui-fix B)', () => {
  /** Where a castle's box lands on the camera's own screen, from its offsets (not the frame's). */
  const onScreen = (c: Camera, team: number): Rect => {
    const v = c.tv[baseTile(team)]!;
    const f = { scale: c.scale, x: (c.W / 2 - c.ox) / c.scale, y: (c.H / 2 - c.oy) / c.scale };
    return castleBox(v, c.W, c.H, f);
  };
  const settle = (c: Camera, eng: Engine): void => {
    for (let i = 0; i < 240; i++) c.update(eng, 1 / 60, true);
  };

  it('has both castles on screen on every desktop shape', () => {
    for (const [W, H] of [[1280, 720], [1366, 768], [1920, 1080], [1024, 768], [2560, 1080], [1280, 1000]] as [number, number][]) {
      const c = fresh(W, H), eng = real();
      c.setView(eng, TEAM_BLUE);
      settle(c, eng);
      for (const t of [TEAM_BLUE, TEAM_RED]) expect([W, H, t, inside(onScreen(c, t), W, H)]).toEqual([W, H, t, true]);
      // still the closest frame that holds them: not a postage stamp on a big table
      expect(c.scale * (MAP_Y1 - MAP_Y0)).toBeGreaterThan(H * 1.05);
    }
  });

  it("keeps both castles clear of the lobby's buttons", () => {
    const c = fresh(1280, 720), eng = real();
    c.demoAvoid = LOBBY_1280;
    c.setView(eng, TEAM_BLUE);
    settle(c, eng);
    for (const t of [TEAM_BLUE, TEAM_RED]) {
      const b = onScreen(c, t);
      expect(inside(b, 1280, 720)).toBe(true);
      expect(LOBBY_1280.some((r) => hits(b, r))).toBe(false);
    }
  });

  it('frames both castles in the empty left of a desktop lobby laid out on the right', () => {
    // ui-fix A's desktop lobby (min-width 860, min-height 560): everything in the right 54%, the
    // sound buttons in the top left corner. Worst case: the whole right block counts as buttons.
    for (const [W, H] of [[1280, 720], [1366, 768], [1920, 1080], [1024, 768], [860, 560]] as [number, number][]) {
      const c = fresh(W, H), eng = real();
      c.setView(eng, TEAM_BLUE);
      c.update(eng, 1 / 60, true); // the menu's board, upright
      const castles = [c.tv[baseTile(TEAM_BLUE)]!, c.tv[baseTile(TEAM_RED)]!];
      const avoid: Rect[] = [{ x: 0.46 * W, y: 0, w: 0.54 * W, h: H }, { x: 2, y: 2, w: 124, h: 66 }];
      const f = castleFrame(W, H, castles, avoid, c.coverScale)!;
      for (const v of castles) {
        const b = castleBox(v, W, H, f);
        expect([W, H, inside(b, W, H)]).toEqual([W, H, true]);
        expect([W, H, avoid.some((r) => hits(b, r))]).toEqual([W, H, false]);
      }
    }
  });

  it('puts the castles in the middle of the empty part, not against the menu', () => {
    // the menu down the right (ui-fix A's desktop lobby) or, mirrored, down the left
    for (const [W, H] of [[1280, 720], [1366, 768], [1920, 1080], [1024, 768]] as [number, number][]) {
      for (const right of [true, false]) {
        const c = fresh(W, H), eng = real();
        c.setView(eng, TEAM_BLUE);
        c.update(eng, 1 / 60, true); // the menu's board, upright
        const castles = [c.tv[baseTile(TEAM_BLUE)]!, c.tv[baseTile(TEAM_RED)]!];
        const menu: Rect = right ? { x: 0.46 * W, y: 0, w: 0.54 * W, h: H } : { x: 0, y: 0, w: 0.54 * W, h: H };
        const f = castleFrame(W, H, castles, [menu], c.coverScale)!;
        const boxes = castles.map((v) => castleBox(v, W, H, f));
        const x0 = Math.min(...boxes.map((b) => b.x)), x1 = Math.max(...boxes.map((b) => b.x + b.w));
        // the air on each side of the pair: to the screen's edge one way, to the menu the other
        const airL = right ? x0 : x0 - (menu.x + menu.w), airR = right ? menu.x - x1 : W - x1;
        const where = `${W}x${H} menu ${right ? 'right' : 'left'} air ${airL.toFixed(0)} / ${airR.toFixed(0)}`;
        expect(Math.min(airL, airR), where).toBeGreaterThan(0);
        expect(Math.abs(airL - airR), where).toBeLessThanOrEqual(0.05 * W);
      }
    }
  });

  it('steps out or aside when a button stands on a castle', () => {
    const eng = real(), c = fresh(1280, 720);
    c.setView(eng, TEAM_BLUE);
    c.update(eng, 1 / 60, true); // the menu's board, upright
    const castles = [c.tv[baseTile(TEAM_BLUE)]!, c.tv[baseTile(TEAM_RED)]!];
    const plain = castleFrame(1280, 720, castles, [], c.coverScale)!;
    // a panel right over the red castle, then one over both columns' middle
    for (const avoid of [[castleBox(castles[1]!, 1280, 720, plain)], [{ x: 560, y: 0, w: 160, h: 720 }]] as Rect[][]) {
      const f = castleFrame(1280, 720, castles, avoid, c.coverScale)!;
      for (const v of castles) {
        const b = castleBox(v, 1280, 720, f);
        expect(inside(b, 1280, 720)).toBe(true);
        expect(avoid.some((r) => hits(b, r))).toBe(false);
      }
    }
  });

  it('moves the whole board out from under a lobby column on the right, not just the castles (D183)', () => {
    // the Playgama page (1805x855) measured the logo/Play column at x 952..1663: a tall window
    // leaves both castles clear of it with the board still centred, so the board must slide aside
    for (const [W, H] of [[1805, 855], [1920, 1080], [1280, 720], [1366, 768]] as [number, number][]) {
      const c = fresh(W, H), eng = real();
      c.setView(eng, TEAM_BLUE);
      c.update(eng, 1 / 60, true); // the menu's board, upright
      const castles = [c.tv[baseTile(TEAM_BLUE)]!, c.tv[baseTile(TEAM_RED)]!];
      const beside: Rect[] = [{ x: 0.527 * W, y: 0.12 * H, w: 0.394 * W, h: 0.5 * H }, { x: 0.56 * W, y: 0.62 * H, w: 0.33 * W, h: 0.3 * H }];
      const f = castleFrame(W, H, castles, beside, c.coverScale, beside)!;
      const right = W / 2 + (MAP_X1 - f.x) * f.scale;
      expect([W, H, right <= 0.527 * W + 1]).toEqual([W, H, true]);
      for (const v of castles) expect([W, H, inside(castleBox(v, W, H, f), W, H)]).toEqual([W, H, true]);
    }
  });

  it('only sides the board with menu boxes that all sit on one side', () => {
    expect(besideSide(1000, [])).toBeNull();
    expect(besideSide(1000, [{ x: 520, y: 0, w: 400, h: 100 }])).toBe('right');
    expect(besideSide(1000, [{ x: 20, y: 0, w: 400, h: 100 }])).toBe('left');
    expect(besideSide(1000, [{ x: 20, y: 0, w: 400, h: 100 }, { x: 520, y: 0, w: 400, h: 100 }])).toBeNull();
  });

  it('glides to a new frame when the buttons move, rather than jumping', () => {
    const c = fresh(1280, 720), eng = real();
    c.setView(eng, TEAM_BLUE);
    settle(c, eng);
    const x0 = c.cam!.x;
    // a column down the middle: the board slides aside (castleFrame tries that before zooming out)
    c.demoAvoid = [{ x: 560, y: 0, w: 160, h: 720 }];
    c.update(eng, 1 / 60, true);
    const step = Math.abs(c.cam!.x - x0);
    settle(c, eng);
    const all = Math.abs(c.cam!.x - x0);
    expect(all).toBeGreaterThan(1);
    expect(step).toBeGreaterThan(0);
    expect(step).toBeLessThan(all * 0.2);
  });

  it('leaves phones, upright screens and thumbnails on the cover zoom', () => {
    for (const [W, H] of [[844, 390], [390, 844], [768, 1024], [640, 360], [300, 120]] as [number, number][]) {
      const c = fresh(W, H), eng = real();
      c.setView(eng, TEAM_BLUE);
      expect(castleFrame(W, H, [c.tv[baseTile(TEAM_BLUE)]!, c.tv[baseTile(TEAM_RED)]!], [], c.coverScale)).toBeNull();
    }
  });
});
