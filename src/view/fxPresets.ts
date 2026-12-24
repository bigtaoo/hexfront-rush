// What each effect is, as data: which pictures (tools/art/fx.py), how many, how they fly and fade.
// fx.ts plays them. Tune here; in a dev build `hfFx('name', tile)` fires one at a tile (fx.ts head).
//
// UNITS. Positions, sizes and speeds are view units (one hex radius = 1); a size is the height
// the picture is drawn at. y grows DOWN the screen, so "up" is negative y. `flat` pieces lie on the
// board and are squashed with it (viewConst SQUASH); so is a ring spawn.
//
// COLOURS (art/STYLE.md: one warm lamp over painted wood). Light is lantern gold, never a cold
// blue-white; dust is the ground's own colour ('dust', per theme, below); chips are the wood the
// pieces are cut from; the only cool colours are a team's own ('team', 'teamLight', 'teamSpark'),
// and only on what that team did.
//
// HIDDEN CARDS (DECISIONS.md, the face-down rule). Everything a flip plays before the sim says what
// was under the card -- flipStart, flipEdge, revealLand -- is the same for every card. What differs
// (built / nothing / treasure / camp) is played off the sim's own event, after the fact.

export type FxTex =
  | 'dot' | 'glow' | 'star' | 'streak' | 'puff0' | 'puff1' | 'puff2' | 'wisp'
  | 'chip0' | 'chip1' | 'leaf0' | 'leaf1' | 'flake' | 'ring' | 'hexglow';

type R = readonly [number, number];

export interface Preset {
  tex: readonly FxTex[];
  layer: 'ground' | 'air' | 'glow';
  /** How many (a range is rolled); 1 is never thinned by the quality level. */
  n: number | R;
  life: R;
  /** Initial speed along `dir`; negative with `outward` flies inward. */
  speed: R;
  /** Heading (radians, 0 = right, -PI/2 = up) and the spread round it; default all round. */
  dir?: number;
  spread?: number;
  /** Fly out from the spawn centre (with `radius`), on the board's ellipse. */
  outward?: boolean;
  /** Extra speed straight up. */
  up?: R;
  gravity?: number;
  /** Speed lost per second (exponential). */
  drag?: number;
  size: R;
  /** Size at the end of life over size at birth. */
  grow?: number;
  /** Peak alpha, and the shares of life it fades in over and out over. */
  alpha?: number;
  fadeIn?: number;
  fade?: number;
  colors: readonly string[];
  /** Spin (rad/s, either way) and the starting angle. */
  spin?: R;
  angle?: R;
  /** Lies on the board: squashed with it. */
  flat?: boolean;
  /** Spawn within this ring round the centre (on the board's ellipse); `edge`: on its rim only. */
  radius?: R;
  edge?: boolean;
  offset?: readonly [number, number];
  /** Turned along its velocity (a streak). */
  align?: boolean;
  /** With align: the thin end leads (a tongue of flame), not the thick one (a spark). */
  tip?: boolean;
  delay?: R;
  /** Sideways sway (view units), for leaves and snow. */
  flutter?: number;
  /** Brightness flicker rate (rad/s). */
  twinkle?: number;
  /** Spawn at one of these points (view units from the centre) instead: a glint on one of three
   *  spear heads. Rolled per particle; `offset` and `radius` still apply on top. */
  spots?: readonly (readonly [number, number])[];
  /** The odds this piece of the effect plays at all (a camp's smoke goes up now and then). */
  chance?: number;
}

const GOLD = ['#fde68a', '#fcd34d', '#fbbf24'];
const LAMP = ['#fef3c7', '#fde68a'];
const WOODC = ['#b07a43', '#8a5a2b', '#c99a5b'];
const SMOKE = ['#a8a29e', '#d6d3d1', '#c7bfb3'];
const EMBER = ['#fdba74', '#fb923c', '#fde047'];
/** A hurt building's smoke: darker than a camp's, because it has to read on the palest board (the
 *  snow map's ice-blue tiles under a light grey vanish), and darker again as it burns low. Warm
 *  grey, never black. */
const ASH = ['#7d766f', '#8a837c', '#736c66'];
const SOOT = ['#57534e', '#625d58', '#4a4542'];
/** Sparks drawn with normal blend: additive gold on snow sums to white, so the fight's sparks are
 *  painted amber in the air layer and read the same on every ground (D138). */
const SPARK = ['#fbbf24', '#f59e0b', '#fcd34d'];
const EMBERD = ['#fb923c', '#f97316', '#fbbf24'];
const TAU = Math.PI * 2;

/** A ring of dust thrown out along the ground. */
const dustRing = (n: number, r: number, speed: R, size: R, alpha: number, life: R): Preset => ({
  tex: ['puff0', 'puff1', 'puff2'], layer: 'air', n, life, speed, outward: true, radius: [r, r], edge: true,
  drag: 4.5, size, grow: 1.7, alpha, fadeIn: 0.05, fade: 0.7, colors: ['dust'], spin: [0.3, 1.2], angle: [0, TAU],
});
/** Splinters and grit kicked up, falling back. */
const chips = (n: number, up: R, life: R): Preset => ({
  tex: ['chip0', 'chip1'], layer: 'air', n, life, speed: [0.5, 1.3], up, gravity: 7.5, radius: [0, 0.35],
  size: [0.08, 0.13], colors: WOODC, spin: [5, 12], angle: [0, TAU], fade: 0.25, fadeIn: 0.01,
});

export const FX = {
  // ---- P1: a card flipped. The same for every card until the sim answers.
  /** The tile lights up from its centre as the card starts to turn. */
  flipStart: [
    { tex: ['hexglow'], layer: 'ground', n: 1, life: [0.5, 0.5], speed: [0, 0], size: [1.95, 1.95], grow: 1.04,
      alpha: 0.8, fadeIn: 0.25, fade: 0.6, colors: ['#fde68a'], flat: true },
    { tex: ['dot'], layer: 'glow', n: [6, 9], life: [0.5, 0.8], speed: [0, 0.15], radius: [0.1, 0.65], up: [0.5, 1],
      drag: 1.5, size: [0.1, 0.16], alpha: 0.9, colors: GOLD, twinkle: 20 },
  ],
  /** The card stands on its edge and claps over: dust off the rim, a few splinters. */
  flipEdge: [
    dustRing(7, 0.62, [0.35, 0.7], [0.3, 0.45], 0.55, [0.5, 0.75]),
    chips(4, [1.4, 2.3], [0.45, 0.6]),
  ],
  /** A neighbouring card lands face up (the ripple out from a flip). */
  revealLand: [dustRing(4, 0.55, [0.2, 0.4], [0.22, 0.32], 0.4, [0.4, 0.55])],

  // ---- P1: what was under it (played off the sim's event)
  /** A building stands up: a heavier dust ring, splinters, a shock ring on the ground. */
  built: [
    { tex: ['ring'], layer: 'ground', n: 1, life: [0.4, 0.4], speed: [0, 0], size: [1.4, 1.4], grow: 1.7, alpha: 0.45,
      fadeIn: 0.01, fade: 0.9, colors: ['#fef3c7'], flat: true },
    dustRing(10, 0.5, [0.8, 1.2], [0.38, 0.55], 0.6, [0.6, 0.9]),
    chips(7, [1.8, 2.8], [0.5, 0.7]),
  ],
  /** The mystery card held nothing: a grey puff, sinking interest. */
  nothing: [
    { tex: ['puff0', 'puff1', 'puff2'], layer: 'air', n: 5, life: [0.9, 1.3], speed: [0, 0.2], radius: [0, 0.3],
      up: [0.3, 0.55], gravity: -0.1, drag: 1.2, size: [0.4, 0.6], grow: 1.8, alpha: 0.45, fade: 0.7,
      colors: SMOKE, spin: [0.2, 0.6], angle: [0, TAU], offset: [0, -0.2] },
  ],
  /** The mystery card paid: a gold pop. */
  mysteryWin: [
    { tex: ['glow'], layer: 'glow', n: 1, life: [0.45, 0.45], speed: [0, 0], size: [2.2, 2.2], grow: 1.3, alpha: 0.6,
      fadeIn: 0.05, fade: 0.8, colors: ['#f59e0b'], offset: [0, -0.3] },
    { tex: ['star'], layer: 'glow', n: 3, life: [0.5, 0.8], speed: [0, 0.3], radius: [0, 0.5], size: [0.5, 0.75],
      spin: [1, 2.5], alpha: 0.9, fadeIn: 0.2, colors: LAMP, offset: [0, -0.35] },
    { tex: ['dot'], layer: 'glow', n: 16, life: [0.6, 0.9], speed: [0.4, 1.1], up: [2, 3], gravity: 5.5,
      size: [0.1, 0.17], colors: GOLD, offset: [0, -0.3] },
  ],
  /** A chest or a hoard taken: glints and a fountain of coin-light. */
  treasure: [
    { tex: ['glow'], layer: 'glow', n: 1, life: [0.4, 0.4], speed: [0, 0], size: [2.2, 2.2], grow: 1.25, alpha: 0.55,
      fadeIn: 0.05, fade: 0.8, colors: ['#f59e0b'], offset: [0, -0.25] },
    { tex: ['star'], layer: 'glow', n: 4, life: [0.45, 0.8], speed: [0, 0.2], radius: [0, 0.55], size: [0.45, 0.7],
      spin: [1, 2.5], fadeIn: 0.3, colors: LAMP, offset: [0, -0.3], delay: [0, 0.25] },
    { tex: ['dot'], layer: 'glow', n: 18, life: [0.6, 1], speed: [0.2, 0.9], up: [2.4, 3.4], gravity: 6,
      size: [0.1, 0.18], colors: GOLD, offset: [0, -0.25], twinkle: 16 },
  ],
  /** A camp or a warband joins: a dust wave and the new side's sparks. */
  camp: [
    dustRing(12, 0.45, [1, 1.5], [0.35, 0.5], 0.55, [0.6, 0.85]),
    { tex: ['dot'], layer: 'glow', n: 14, life: [0.5, 0.8], speed: [0.3, 1], up: [1.4, 2.2], gravity: 4,
      size: [0.1, 0.16], colors: ['teamSpark', 'teamLight'], radius: [0, 0.4], offset: [0, -0.2] },
  ],

  // ---- P2: a troop is born. birth.ts plays these along its four beats.
  /** Embers drawn into the barracks' door (called a few times a second while it gathers). */
  gather: [
    { tex: ['dot'], layer: 'glow', n: 2, life: [0.35, 0.5], speed: [-1.4, -1.1], outward: true, radius: [0.5, 0.6], edge: true,
      size: [0.08, 0.13], alpha: 0.9, fadeIn: 0.3, fade: 0.3, colors: ['teamSpark', '#fde68a'] },
  ],
  /** The orb's spark trail while it is thrown (called every frame of the flight). */
  trail: [
    { tex: ['dot'], layer: 'glow', n: 1, life: [0.22, 0.32], speed: [0, 0.15], size: [0.11, 0.16], alpha: 0.8,
      fadeIn: 0.01, fade: 1, grow: 0.4, colors: ['teamLight', '#fde68a'] },
  ],
  /** It lands: squashed dust, a team ring on the ground, sparks. `scale` makes a big one land big. */
  land: [
    { tex: ['ring'], layer: 'ground', n: 1, life: [0.35, 0.35], speed: [0, 0], size: [0.9, 0.9], grow: 1.6, alpha: 0.55,
      fadeIn: 0.01, fade: 0.9, colors: ['teamLight'], flat: true },
    dustRing(6, 0.22, [0.6, 0.9], [0.2, 0.3], 0.55, [0.4, 0.6]),
    { tex: ['dot'], layer: 'glow', n: 7, life: [0.35, 0.55], speed: [0.3, 0.8], up: [1, 1.6], gravity: 5,
      size: [0.09, 0.14], colors: ['teamSpark', '#fde68a'] },
  ],
  /** A drake lands from the air: the wind of its wings flattens a wide ring of dust. */
  landWind: [dustRing(10, 0.3, [1.6, 2.1], [0.24, 0.34], 0.38, [0.45, 0.65])],

  // ---- P3: decorations that breathe (AMBIENT below says how often)
  campFire: [
    { tex: ['dot'], layer: 'glow', n: [1, 2], life: [0.9, 1.4], speed: [0, 0.1], radius: [0, 0.12], up: [0.45, 0.8],
      gravity: -0.15, size: [0.07, 0.12], colors: EMBER, offset: [0.27, -0.2], flutter: 0.05, twinkle: 14, fade: 0.6 },
    { tex: ['glow'], layer: 'glow', n: 1, life: [0.5, 0.7], speed: [0, 0], size: [0.8, 1], alpha: 0.22, fadeIn: 0.4,
      fade: 0.6, colors: ['#fb923c'], offset: [0.27, -0.1] },
    { tex: ['wisp'], chance: 0.35, layer: 'air', n: 1, life: [1.6, 2.2], speed: [0, 0.05], up: [0.25, 0.4], drag: 0.4,
      size: [0.4, 0.55], grow: 1.7, alpha: 0.28, fadeIn: 0.2, fade: 0.6, colors: SMOKE, offset: [0.27, -0.5], flutter: 0.06 },
  ],
  glint: [
    { tex: ['star'], layer: 'glow', n: 1, life: [0.5, 0.7], speed: [0, 0], radius: [0, 0.22], size: [0.35, 0.5],
      spin: [1, 2], fadeIn: 0.4, fade: 0.6, colors: LAMP, offset: [0, -0.3] },
  ],
  /** A castle or a mine pays (bldIdle.ts, D143): a few coin-lights jump out of its gold and drop
   *  back. Small and few: it plays every few seconds on every paying building on the board. */
  coinHop: [
    { tex: ['dot'], layer: 'glow', n: 3, life: [0.42, 0.55], speed: [0.15, 0.4], dir: -Math.PI / 2, spread: 1.4,
      up: [1.3, 1.8], gravity: 6.5, size: [0.07, 0.1], alpha: 0.9, fadeIn: 0.05, fade: 0.35, colors: GOLD, twinkle: 14 },
  ],
  /** A hurt building smokes (bldSmoke.ts, D149): one small soft puff off the roof that rises,
   *  swells and thins out, so the puffs of one building string into a broken column. Not the camp's
   *  `wisp`: a thread two pixels wide does not read at board size. Under a quarter hp it is darker,
   *  and now and then an ember goes up with it. One puff per emit: a dozen hurt buildings in a siege
   *  must not bury the board. */
  bldSmoke: [
    { tex: ['puff0', 'puff1', 'puff2'], layer: 'air', n: 1, life: [1.8, 2.4], speed: [0, 0.05], up: [0.3, 0.42],
      drag: 0.4, size: [0.26, 0.32], grow: 2.2, alpha: 0.62, fadeIn: 0.2, fade: 0.65, colors: ASH, flutter: 0.06,
      spin: [0.2, 0.5] },
  ],
  bldSmokeHeavy: [
    { tex: ['puff0', 'puff1', 'puff2'], layer: 'air', n: 1, life: [1.8, 2.4], speed: [0, 0.05], up: [0.34, 0.46],
      drag: 0.4, size: [0.3, 0.36], grow: 2.3, alpha: 0.72, fadeIn: 0.18, fade: 0.65, colors: SOOT, flutter: 0.07,
      spin: [0.2, 0.5] },
    { tex: ['dot'], chance: 0.25, layer: 'glow', n: 1, life: [0.7, 1], speed: [0, 0.08], up: [0.4, 0.6],
      gravity: -0.1, size: [0.06, 0.09], colors: EMBER, flutter: 0.05, twinkle: 14, fade: 0.6 },
  ],
  /** A warband's spear heads catch the lamp now and then (it has no fire: spears and a shield). */
  steel: [
    { tex: ['star'], layer: 'glow', n: 1, life: [0.45, 0.65], speed: [0, 0], size: [0.3, 0.42], spin: [1, 2],
      fadeIn: 0.4, fade: 0.6, alpha: 0.85, colors: LAMP, spots: [[-0.2, -1], [0.07, -1.25], [0.28, -0.97]] },
  ],
  iceGlint: [
    { tex: ['star'], layer: 'glow', n: 1, life: [0.5, 0.8], speed: [0, 0], radius: [0, 0.3], size: [0.25, 0.38],
      spin: [0.5, 1.5], fadeIn: 0.4, fade: 0.6, alpha: 0.7, colors: ['#ecebe0'], offset: [0, -0.4] },
  ],
  leaf: [
    { tex: ['leaf0', 'leaf1'], layer: 'air', n: 1, life: [2.2, 3], speed: [0.1, 0.25], dir: 0, spread: Math.PI,
      gravity: 0.3, drag: 1.4, size: [0.13, 0.17], colors: ['#7a9a3a', '#a5a33f', '#c08a3a'], spin: [1, 3],
      angle: [0, TAU], radius: [0, 0.35], offset: [0, -1], flutter: 0.12, fadeIn: 0.1, fade: 0.3 },
  ],
  snow: [
    { tex: ['flake'], layer: 'air', n: 1, life: [2.5, 3.5], speed: [0.05, 0.15], gravity: 0.2, drag: 1.2,
      size: [0.09, 0.13], colors: ['#f5f5f0'], spin: [0.5, 1.5], radius: [0, 0.5], offset: [0, -1.2], flutter: 0.1,
      fadeIn: 0.15, fade: 0.3 },
  ],
  sand: [
    { tex: ['puff0', 'puff1', 'puff2'], layer: 'air', n: 1, life: [1.4, 2], speed: [0.25, 0.45], dir: 0, spread: 0.6,
      drag: 0.6, size: [0.35, 0.5], grow: 1.8, alpha: 0.22, fadeIn: 0.25, fade: 0.6, colors: ['dust'], flat: true,
      spin: [0.2, 0.5], angle: [0, TAU], offset: [0, 0.15] },
  ],

  // ---- P4: the fight (renderer.onEvent and effects.ts projectiles; DECISIONS.md D138). A hit
  // happens thousands of times a match, so these are a handful of pieces each, short-lived, and
  // MINOR below: they give way to everything else when the layer is full. None is team-coloured --
  // a blow landing is not something either side owns -- so light is gold and dust is the ground's.
  /** Steel on steel: a quick amber flash at chest height and sparks flung off it. */
  melee: [
    { tex: ['glow'], layer: 'glow', n: 1, life: [0.14, 0.14], speed: [0, 0], size: [0.6, 0.6], grow: 1.3, alpha: 0.5,
      fadeIn: 0.01, fade: 0.9, colors: ['#f59e0b'], offset: [0, -0.25] },
    { tex: ['streak'], layer: 'air', n: [3, 4], life: [0.16, 0.26], speed: [1.8, 2.8], dir: -Math.PI / 2, spread: 2.6,
      gravity: 7, drag: 3, size: [0.08, 0.1], colors: SPARK, align: true, fadeIn: 0.01, fade: 0.6, offset: [0, -0.25] },
    dustRing(2, 0.12, [0.25, 0.45], [0.16, 0.22], 0.4, [0.3, 0.45]),
  ],
  /** An axe in a wall: splinters and a puff of the wall's dust, no sparks. */
  meleeBld: [
    chips(3, [1.2, 1.9], [0.35, 0.5]),
    { tex: ['puff0', 'puff1', 'puff2'], layer: 'air', n: 2, life: [0.35, 0.5], speed: [0.2, 0.5], up: [0.2, 0.4], drag: 3,
      size: [0.2, 0.28], grow: 1.6, alpha: 0.45, colors: ['dust'], spin: [0.3, 1], angle: [0, TAU], offset: [0, -0.3] },
  ],
  /** An arrow or a bolt strikes home: a pin of light and a couple of sparks. */
  hitSpark: [
    { tex: ['glow'], layer: 'glow', n: 1, life: [0.12, 0.12], speed: [0, 0], size: [0.45, 0.45], grow: 1.2, alpha: 0.45,
      fadeIn: 0.01, fade: 0.9, colors: ['#f59e0b'] },
    { tex: ['streak'], layer: 'air', n: [2, 3], life: [0.14, 0.22], speed: [1.5, 2.4], gravity: 6, drag: 3,
      size: [0.08, 0.09], colors: SPARK, align: true, fadeIn: 0.01, fade: 0.6 },
  ],
  /** A shield stops a blow whole (D480): a flash the size of the shield, and splinters off its boards. */
  hitBlock: [
    { tex: ['ring'], layer: 'air', n: 1, life: [0.34, 0.34], speed: [0, 0], size: [0.85, 0.85], grow: 1.45, alpha: 1,
      fadeIn: 0.01, fade: 0.6, colors: ['#b45309'] },
    { tex: ['star'], layer: 'air', n: 1, life: [0.3, 0.3], speed: [0, 0], size: [1, 1], grow: 1.2, alpha: 1,
      fadeIn: 0.01, fade: 0.6, colors: ['#fcd34d'] },
    { tex: ['chip0', 'chip1'], layer: 'air', n: 4, life: [0.35, 0.5], speed: [0.8, 1.4], up: [0.8, 1.4], gravity: 7.5,
      size: [0.09, 0.13], colors: WOODC, spin: [5, 12], angle: [0, TAU], fade: 0.25, fadeIn: 0.01 },
  ],
  /** A sling stone: it raises the ground's dust and some grit, and gives off no light. */
  hitStone: [
    { tex: ['puff0', 'puff1', 'puff2'], layer: 'air', n: 2, life: [0.35, 0.5], speed: [0.2, 0.5], drag: 3,
      size: [0.18, 0.26], grow: 1.7, alpha: 0.5, colors: ['dust'], spin: [0.3, 1], angle: [0, TAU] },
    { tex: ['chip0', 'chip1'], layer: 'air', n: 2, life: [0.3, 0.4], speed: [0.5, 1], up: [0.8, 1.3], gravity: 7.5,
      size: [0.08, 0.1], colors: ['#a8a29e', '#8f877d'], spin: [5, 12], angle: [0, TAU], fade: 0.25, fadeIn: 0.01 },
  ],
  /** The adept's orb bursts: a gold bloom and motes thrown out. Its splash ring is `splash`. */
  hitOrb: [
    { tex: ['glow'], layer: 'glow', n: 1, life: [0.3, 0.3], speed: [0, 0], size: [1.2, 1.2], grow: 1.3, alpha: 0.55,
      fadeIn: 0.02, fade: 0.85, colors: ['#f59e0b'] },
    { tex: ['dot'], layer: 'air', n: 7, life: [0.3, 0.5], speed: [0.8, 1.6], drag: 3.5, size: [0.09, 0.14],
      colors: SPARK, twinkle: 18 },
  ],
  /** The drake's fire lands: an orange bloom, embers going up, a little smoke. */
  hitFire: [
    { tex: ['glow'], layer: 'glow', n: 1, life: [0.35, 0.35], speed: [0, 0], size: [1.3, 1.3], grow: 1.3, alpha: 0.6,
      fadeIn: 0.02, fade: 0.85, colors: ['#fb923c'] },
    { tex: ['dot'], layer: 'air', n: 8, life: [0.4, 0.7], speed: [0.4, 1.2], up: [0.6, 1.2], drag: 2, gravity: -0.4,
      size: [0.09, 0.14], colors: EMBERD, twinkle: 16, radius: [0, 0.25] },
    { tex: ['puff0', 'puff1', 'puff2'], layer: 'air', n: 2, life: [0.8, 1.1], speed: [0, 0.2], up: [0.3, 0.5], drag: 1.2,
      size: [0.3, 0.4], grow: 1.9, alpha: 0.32, fade: 0.7, colors: SMOKE, spin: [0.2, 0.6], angle: [0, TAU], radius: [0, 0.2] },
  ],
  /** A healer mends a friend (D261): a soft bloom of lamp light and motes that rise off the friend,
   *  slow -- the one effect on the field that gives instead of takes. Gold, not the team's colour:
   *  it is a fight effect (D138), and the friend's own colour already says whose it is. */
  heal: [
    { tex: ['glow'], layer: 'glow', n: 1, life: [0.5, 0.5], speed: [0, 0], size: [1.1, 1.1], grow: 1.2, alpha: 0.6,
      fadeIn: 0.1, fade: 0.7, colors: ['#fbbf24'], offset: [0, -0.35] },
    { tex: ['dot', 'star'], layer: 'air', n: [5, 6], life: [0.6, 0.9], speed: [0, 0.15], up: [0.6, 1.1], drag: 1,
      size: [0.14, 0.22], alpha: 1, fadeIn: 0.1, fade: 0.5, colors: ['#fef3c7', '#fcd34d', '#f59e0b'], radius: [0, 0.35],
      offset: [0, -0.35], twinkle: 14 },
  ],
  /** The healer's own blow, cast on an enemy: a pinch of lamp light, no missile before it. */
  hitZap: [
    { tex: ['glow'], layer: 'glow', n: 1, life: [0.15, 0.15], speed: [0, 0], size: [0.4, 0.4], grow: 1.3, alpha: 0.45,
      fadeIn: 0.01, fade: 0.9, colors: ['#fde68a'] },
    { tex: ['dot'], layer: 'air', n: 3, life: [0.2, 0.3], speed: [0.6, 1.1], drag: 3, size: [0.06, 0.09],
      colors: SPARK },
  ],
  /** A tower's bolt lands (D271): heavier than an arrow -- it splashes 0.8 tiles since D222, so it
   *  bursts with a wider amber flash, sparks thrown out round and a pinch of grit. Its ring is
   *  `splashTower`. */
  hitTower: [
    { tex: ['glow'], layer: 'glow', n: 1, life: [0.2, 0.2], speed: [0, 0], size: [0.9, 0.9], grow: 1.35, alpha: 0.55,
      fadeIn: 0.01, fade: 0.85, colors: ['#f59e0b'] },
    { tex: ['streak'], layer: 'air', n: [4, 5], life: [0.16, 0.26], speed: [1.8, 2.8], gravity: 6, drag: 3,
      size: [0.08, 0.1], colors: SPARK, align: true, fadeIn: 0.01, fade: 0.6 },
    { tex: ['chip0', 'chip1'], layer: 'air', n: 2, life: [0.3, 0.4], speed: [0.5, 1], up: [0.8, 1.3], gravity: 7.5,
      size: [0.07, 0.09], colors: ['#a8a29e', '#8f877d'], spin: [5, 12], angle: [0, TAU], fade: 0.25, fadeIn: 0.01 },
  ],
  /** The tower's splash on the ground: the amber ring of `splash` and a ring of the ground's dust
   *  kicked out at its rim, so where the bolt's reach ended reads on grass, sand and snow alike. */
  splashTower: [
    { tex: ['ring'], layer: 'ground', n: 1, life: [0.35, 0.35], speed: [0, 0], size: [0.8, 0.8], grow: 1.45, alpha: 0.75,
      fadeIn: 0.01, fade: 0.9, colors: ['#fbbf24'], flat: true },
    dustRing(4, 0.45, [0.25, 0.4], [0.11, 0.15], 0.4, [0.3, 0.45]),
  ],
  /** The splash: a ring on the ground that ends as wide as what it reached, `scale` = splash radius
   *  / 0.5 (the ring frame's rim is at 0.43 of its height: 0.8 x 1.45 x 0.43 = 0.5). */
  splash: [
    { tex: ['ring'], layer: 'ground', n: 1, life: [0.4, 0.4], speed: [0, 0], size: [0.8, 0.8], grow: 1.45, alpha: 0.9,
      fadeIn: 0.01, fade: 0.7, colors: ['#d97706'], flat: true },
  ],
  splashFire: [
    { tex: ['ring'], layer: 'ground', n: 1, life: [0.4, 0.4], speed: [0, 0], size: [0.8, 0.8], grow: 1.45, alpha: 0.55,
      fadeIn: 0.01, fade: 0.9, colors: ['#fb923c'], flat: true },
    { tex: ['hexglow'], layer: 'ground', n: 1, life: [0.6, 0.6], speed: [0, 0], size: [1, 1], alpha: 0.3,
      fadeIn: 0.05, fade: 0.8, colors: ['#f59e0b'], flat: true },
  ],
  /** An ogre's sweep (D480): the ring of its reach and streaks thrown out flat, with the ground's dust. Deep
   *  amber: anything lighter is gone on snow, and on sand. */
  splashSweep: [
    { tex: ['ring'], layer: 'ground', n: 1, life: [0.28, 0.28], speed: [0, 0], size: [0.8, 0.8], grow: 1.45, alpha: 0.8,
      fadeIn: 0.01, fade: 0.9, colors: ['#b45309'], flat: true },
    { tex: ['streak'], layer: 'air', n: 7, life: [0.2, 0.3], speed: [2.2, 3], outward: true, radius: [0.2, 0.3], drag: 4,
      size: [0.12, 0.15], colors: ['#d97706', '#f59e0b'], align: true, fadeIn: 0.01, fade: 0.7 },
    dustRing(4, 0.4, [0.3, 0.6], [0.14, 0.2], 0.4, [0.3, 0.45]),
  ],
  /** A colossus comes down (D480): a ring of dust as wide as what it hurts, and broken stone. */
  splashFall: [
    { tex: ['ring'], layer: 'ground', n: 1, life: [0.45, 0.45], speed: [0, 0], size: [0.8, 0.8], grow: 1.45, alpha: 0.85,
      fadeIn: 0.01, fade: 0.9, colors: ['#6b4a24'], flat: true },
    dustRing(9, 0.42, [0.4, 0.8], [0.26, 0.38], 0.6, [0.5, 0.8]),
    { tex: ['chip0', 'chip1'], layer: 'air', n: 7, life: [0.45, 0.65], speed: [0.8, 1.7], up: [1.4, 2.2], gravity: 7.5,
      radius: [0, 0.3], size: [0.1, 0.15], colors: ['#a8a29e', '#8f877d', '#d6d3d1'], spin: [5, 12],
      angle: [0, TAU], fade: 0.25, fadeIn: 0.01 },
  ],
  /** A drake gets up in flames (D480, D605). Once in its life, so it may be loud. Flat colour on the ground
   *  is lost on red land and under the troops it burns, so the ring is three tones deep (scorch, red, gold)
   *  and the fire itself stands: tongues along the rim and in the middle, over whoever is there. */
  splashRise: [
    { tex: ['glow'], layer: 'ground', n: 1, life: [1.1, 1.1], speed: [0, 0], size: [1.5, 1.5], alpha: 0.8,
      fadeIn: 0.04, fade: 0.5, colors: ['#ea580c'], flat: true },
    { tex: ['ring'], layer: 'ground', n: 1, life: [1, 1], speed: [0, 0], size: [0.9, 0.9], grow: 1.38, alpha: 0.85,
      fadeIn: 0.01, fade: 0.45, colors: ['#7f1d1d'], flat: true },
    { tex: ['ring'], layer: 'ground', n: 1, life: [0.95, 0.95], speed: [0, 0], size: [0.8, 0.8], grow: 1.45, alpha: 1,
      fadeIn: 0.01, fade: 0.45, colors: ['#ef4444'], flat: true },
    { tex: ['ring'], layer: 'ground', n: 1, life: [0.8, 0.8], speed: [0, 0], size: [0.72, 0.72], grow: 1.45, alpha: 1,
      fadeIn: 0.01, fade: 0.5, colors: ['#fde047'], flat: true },
    { tex: ['glow'], layer: 'glow', n: 1, life: [0.5, 0.5], speed: [0, 0], size: [1.4, 1.4], grow: 1.2, alpha: 0.7,
      fadeIn: 0.05, fade: 0.8, colors: ['#f97316'] },
    { tex: ['streak'], layer: 'air', n: 18, life: [0.45, 0.75], speed: [0, 0.1], up: [0.45, 0.75], size: [0.09, 0.13], grow: 0.5,
      radius: [0.4, 0.47], edge: true, delay: [0, 0.3], fadeIn: 0.1, fade: 0.5, colors: ['#dc2626', '#f97316', '#fbbf24'], align: true, tip: true },
    { tex: ['streak'], layer: 'air', n: 7, life: [0.4, 0.6], speed: [0, 0.1], up: [0.6, 0.95], size: [0.11, 0.15], grow: 0.5,
      radius: [0, 0.22], delay: [0, 0.12], fadeIn: 0.1, fade: 0.5, colors: ['#f97316', '#fbbf24'], align: true, tip: true },
    { tex: ['dot'], layer: 'air', n: 12, life: [0.7, 1.1], speed: [0.1, 0.4], up: [0.9, 1.6], drag: 1.2, gravity: -0.4,
      size: [0.03, 0.05], colors: ['#dc2626', '#f97316', '#fbbf24'], twinkle: 16, radius: [0.1, 0.45] },
  ],
  /** A shot leaves: the guard's or a tower's crossbow (`dir` points it along the shot). */
  muzzle: [
    { tex: ['glow'], layer: 'glow', n: 1, life: [0.1, 0.1], speed: [0, 0], size: [0.4, 0.4], alpha: 0.5,
      fadeIn: 0.01, fade: 0.9, colors: ['#f59e0b'] },
    { tex: ['streak'], layer: 'air', n: 2, life: [0.1, 0.16], speed: [2, 3], dir: 0, spread: 0.6, drag: 4,
      size: [0.08, 0.08], colors: SPARK, align: true, fadeIn: 0.01 },
  ],
  /** The drake opens its mouth. */
  muzzleFire: [
    { tex: ['glow'], layer: 'glow', n: 1, life: [0.18, 0.18], speed: [0, 0], size: [0.7, 0.7], alpha: 0.55,
      fadeIn: 0.01, fade: 0.9, colors: ['#fb923c'] },
    { tex: ['dot'], layer: 'air', n: 3, life: [0.2, 0.32], speed: [1, 1.8], dir: 0, spread: 0.9, drag: 3,
      size: [0.1, 0.14], colors: EMBERD },
  ],
  /** The adept's hands light up as the orb leaves. */
  muzzleOrb: [
    { tex: ['glow'], layer: 'glow', n: 1, life: [0.18, 0.18], speed: [0, 0], size: [0.6, 0.6], alpha: 0.45,
      fadeIn: 0.01, fade: 0.9, colors: ['#f59e0b'] },
  ],
  /** Behind a projectile in flight, called at a rate (effects.ts TRAIL): fire sheds embers and smoke. */
  trailFire: [
    { tex: ['dot'], layer: 'air', n: 1, life: [0.22, 0.36], speed: [0, 0.2], up: [0.1, 0.3], size: [0.1, 0.15], grow: 0.5,
      alpha: 0.9, fadeIn: 0.01, fade: 0.8, colors: EMBERD, radius: [0, 0.05] },
    { tex: ['puff0', 'puff1', 'puff2'], chance: 0.3, layer: 'air', n: 1, life: [0.4, 0.6], speed: [0, 0.1], up: [0.1, 0.25],
      size: [0.14, 0.2], grow: 2, alpha: 0.25, fade: 0.8, colors: SMOKE, spin: [0.2, 0.6], angle: [0, TAU] },
  ],
  trailOrb: [
    { tex: ['dot'], layer: 'air', n: 1, life: [0.2, 0.3], speed: [0, 0.12], size: [0.1, 0.14], grow: 0.4, alpha: 0.85,
      fadeIn: 0.01, fade: 1, colors: SPARK },
  ],
  /** A crossbow bolt's faint wake (the guard's and the towers'). */
  trailBolt: [
    { tex: ['dot'], layer: 'air', n: 1, life: [0.12, 0.18], speed: [0, 0], size: [0.08, 0.1], grow: 0.5, alpha: 0.7,
      fadeIn: 0.01, fade: 1, colors: SPARK },
  ],
  /** A piece is knocked over: it is painted wood, so a puff of the ground's dust, a few splinters
   *  and a thread of smoke. `scale` 1.4 for a castle guard. */
  fall: [
    dustRing(5, 0.2, [0.4, 0.7], [0.26, 0.34], 0.7, [0.45, 0.65]),
    chips(4, [1.4, 2.2], [0.45, 0.6]),
    { tex: ['wisp'], layer: 'air', n: 1, life: [0.9, 1.2], speed: [0, 0.05], up: [0.3, 0.45], drag: 0.6,
      size: [0.3, 0.38], grow: 1.6, alpha: 0.3, fadeIn: 0.15, fade: 0.6, colors: SMOKE, offset: [0, -0.2], flutter: 0.05 },
  ],
  /** A building comes down: a shock ring, a wide slow wave of dust, a column of it rising, and its
   *  timber and stone flying. Big on purpose -- it happens a few times a match and it matters. */
  collapse: [
    { tex: ['ring'], layer: 'ground', n: 1, life: [0.45, 0.45], speed: [0, 0], size: [1.5, 1.5], grow: 1.8, alpha: 0.4,
      fadeIn: 0.01, fade: 0.9, colors: ['#fef3c7'], flat: true },
    dustRing(14, 0.45, [0.9, 1.4], [0.42, 0.6], 0.65, [0.8, 1.1]),
    { tex: ['puff0', 'puff1', 'puff2'], layer: 'air', n: 7, life: [1.1, 1.6], speed: [0, 0.25], radius: [0, 0.4],
      up: [0.4, 0.8], drag: 1.4, size: [0.45, 0.65], grow: 2, alpha: 0.5, fade: 0.65, colors: ['dust'],
      spin: [0.2, 0.6], angle: [0, TAU], offset: [0, -0.3], delay: [0, 0.2] },
    chips(9, [2, 3.2], [0.55, 0.8]),
    { tex: ['chip0', 'chip1'], layer: 'air', n: 5, life: [0.5, 0.7], speed: [0.6, 1.4], up: [1.6, 2.6], gravity: 7.5,
      radius: [0, 0.35], size: [0.09, 0.13], colors: ['#a8a29e', '#8f877d', '#d6d3d1'], spin: [5, 12],
      angle: [0, TAU], fade: 0.25, fadeIn: 0.01 },
  ],
} satisfies Record<string, readonly Preset[]>;

export type FxName = keyof typeof FX;

/** The fight's effects: they stop at the quality level's `minor` share of the layer, so a melee of
 *  forty troops can never use up the room a flip or a landing needs. */
export const MINOR: ReadonlySet<FxName> = new Set<FxName>([
  'melee', 'meleeBld', 'hitSpark', 'hitTower', 'hitStone', 'hitOrb', 'hitFire', 'hitZap', 'hitBlock', 'heal', 'muzzle', 'muzzleFire', 'muzzleOrb',
  'trailFire', 'trailOrb', 'trailBolt',
]);

/** Decorations that breathe: which effect, how often per tile (s), and at most how many of their
 *  particles on the board at once -- a forest map has thirty trees, and four leaves in the air
 *  is a breeze where thirty is a storm. */
export const AMBIENT: Record<string, { fx: FxName; every: R; max: number }> = {
  camp: { fx: 'campFire', every: [0.3, 0.55], max: 40 },
  chest: { fx: 'glint', every: [2, 4], max: 6 },
  warband: { fx: 'steel', every: [2.5, 5], max: 3 },
  ice: { fx: 'iceGlint', every: [3, 6], max: 4 },
  leaf: { fx: 'leaf', every: [8, 16], max: 4 },
  snow: { fx: 'snow', every: [3, 6], max: 10 },
  sand: { fx: 'sand', every: [6, 12], max: 4 },
};

/** The ground's dust, by theme: a puff in the colour of what it came off. */
export const DUST: Record<string, string> = { meadow: '#c9b48a', desert: '#e2c793', snow: '#eceae2' };
