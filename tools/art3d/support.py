"""The two 0.6.0 troops that do not fight troops: the healer and the breaker.

Kept apart from troops.py (which is already the whole foot cast) and beasts.py (the three big
ones) for the same reason those two are apart: no file has to hold everything. troops.py imports
this and merges MODELS and YAW, exactly as it does beasts.py.

HEALER - a chibi foot troop at the bowman's size, and the one piece of the eleven with nothing to
hit anyone with. At 40 px the adept is his danger: both are robed-ish support figures with a stick
in the right hand and something lit on it. So every cue that separates them is in the SILHOUETTE,
not in a colour:
  - the adept's top line is a tall cone; the healer's is a low round cap;
  - the adept's staff is plumb and stands beside him; the healer's crook LEANS OUT and hooks over,
    and the lantern HANGS from the hook - a closed shape below a line, which nothing else carries;
  - the healer has a box on his back, wider than his shoulders, which squares off the whole
    upper body from behind and shows its corners either side of him from the front.
His attack is a cast: the crook tips forward over the target, the lantern flares, and a white
cross rises off it. No missile - the sim draws the heal (E2's job), the sprite is caught in the act.

BREAKER - the epic piece that only knocks buildings down. Built as ONE BIG MAN CARRYING A RAM, not
as a covered ram cart with crew, and the reason is the board:
  - the colossus already IS a ram under a roof on wheels. A second roofed cart is the same
    silhouette at a different size, and at 40-70 px size is the one thing nobody can compare;
  - a crew is the worst thing to draw small. Three pushers at this unit's 74 px are three 8 px
    dots under a roof - not men, texture;
  - a hulk is the ogre's read (big, slow, rolling), and what tells the two apart is the one thing
    each carries: the ogre's log rides STEEP on his shoulder and is bare wood; the breaker's ram
    is held LEVEL at the hip in both hands, nose forward, with an iron head and team bands. A level
    bar out in front of a body is a lance, a battering ram - it points at the thing it is for.
"""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).parent))
import body as B  # noqa: E402
import pose  # noqa: E402
from form import sweep  # noqa: E402
from prim import ball, block, group, lathe, rod  # noqa: E402

# where the healer's right fist closes on the crook: body.arm's x + out, its hy, at body.FIST.
# pose.WRIST_AT['healer'] is this same point - the crook turns about the hand holding it.
HEAL_FIST = (0.266, -0.090, B.FIST)


def _crook_pts():
    """The crook's centre line: up from below the fist, leaning out, over the hook to its tip.

    It leans OUT (+x) about eight degrees. Plumb, it is the adept's staff with a different top;
    leaning, the gap between it and the hood opens upward into a V, and the hook carries the
    lantern clear of the head instead of beside it."""
    fx, fy, fz = HEAL_FIST
    lo = (fx - 0.016, fy + 0.002, fz - 0.110)
    top = (0.352, -0.100, 0.930)
    return [lo, (fx + (top[0] - fx) * 0.45, -0.095, fz + (top[2] - fz) * 0.45), top,
            (0.380, -0.100, 0.992), (0.432, -0.100, 1.010), (0.470, -0.100, 0.968)]


def _lantern(tip, f):
    """The lantern on its brass link under the hook's tip, lit by f (0 carried, 1 at the heal)."""
    LX, LY = tip[0], tip[1]
    top = tip[2] - 0.050
    rod(0.008, 0.058, 'gold', (LX, LY, tip[2] - 0.022), name='link')
    lathe([(0.064, top - 0.036), (0.052, top - 0.012), (0.018, top), (0.0, top + 0.006)],
          'gold', loc=(LX, LY, 0), name='cap')
    # THE GLASS GROWS WHEN HE HEALS, downward from the cap so the hook still holds it, and its
    # glow spills as a ring of sparks: like the adept's crystal, the only cue on a piece with
    # nothing to throw that the cast went off rather than that he is pointing at something.
    g = 1.0 + 0.30 * f
    h = 0.150 * g
    gz = top - 0.036
    lathe([(0.058 * g, gz - h), (0.068 * g, gz - h * 0.5), (0.058 * g, gz)], 'yellow',
          loc=(LX, LY, 0), name='glass')
    lathe([(0.0, gz - h - 0.024), (0.054 * g, gz - h - 0.018), (0.062 * g, gz - h + 0.004)],
          'gold', loc=(LX, LY, 0), name='base')
    # a white highlight on the glass, on the face toward the camera, half proud of it
    ball(0.018 * g, 'white', (LX - 0.040 * g, LY - 0.046 * g, gz - h * 0.40), name='glint')
    if f <= 0.30:
        return
    mid = gz - h * 0.5
    ring = 0.068 * g + 0.030 + 0.070 * f
    for si in range(6):
        a = 2 * math.pi * si / 6 + 0.3
        ball(0.017 * f, 'yellow', (LX + ring * math.cos(a), LY - 0.040, mid + ring * math.sin(a)),
             name='spark')
    # ...and the heal itself rises off it: a white cross up and OUT past the hook, where it has
    # open sky behind it. Over the cap it sat on the hook and the two read as one knot.
    s = 0.070 + 0.050 * f
    mx, mz = LX + 0.100 + 0.030 * f, top + 0.070 + 0.060 * f
    block((s * 0.36, 0.026, s * 1.10), 'white', (mx, LY - 0.050, mz), bevel=0.006, name='mend')
    block((s * 1.10, 0.026, s * 0.36), 'white', (mx, LY - 0.054, mz), bevel=0.006, name='mend')


def model_healer():
    """The field healer: a cream cap, a team coat with a white cross, a medicine box on his
    back, and a lantern hung from a leaning crook."""
    B.legs(cloth='cloth', boot='boot')
    B.torso(mat='team', belt='leather')
    B.face()
    with group('head'):
        # a round physician's cap, cream, over a TEAM band. Not a hood: a cowl low enough to
        # read as one comes down over the eyes, and a faceless head at 40 px is a monk or a
        # ghost, not a medic. Puffed wider than the bowman's soft cap and higher in the crown,
        # so the two caps are two shapes; the band is the team patch that clears a crowded tile.
        lathe([(0.178, 0.790), (0.200, 0.826), (0.198, 0.866), (0.150, 0.906), (0.070, 0.926),
               (0.0, 0.930)], 'cream', name='cap')
        lathe([(0.190, 0.778), (0.196, 0.796), (0.192, 0.816)], 'team', name='band')
    # THE CROSS ON HIS CHEST, white on team. It is the one emblem the whole world reads as
    # "medic", and at 40 px a plus sign is still a plus sign: two short bars, no curves. Laid on
    # the tunic's own curve so neither bar stands off it.
    cz = 0.430
    cy = B.on_skin(B.TUNIC, 0.0, cz, 0.004)
    block((0.040, 0.020, 0.128), 'white', (0.0, cy, cz), bevel=0.006, name='badge')
    block((0.128, 0.020, 0.040), 'white', (0.0, cy - 0.003, cz), bevel=0.006, name='badge')
    # the box's two shoulder straps, so it is CARRIED and not stuck on: leather beads down the
    # front of the coat from the collar to the belt, either side of the cross
    # One sweep each, laid 4 mm proud of the coat's own curve: a chain of beads down a
    # curved chest folds at every bead and reads ribbed (audit.py: BEADS).
    for x in (-0.092, 0.092):
        run = []
        for k in range(7):
            z = 0.540 - (0.540 - 0.338) * k / 6
            bx = x * (0.86 + 0.14 * k / 6)
            run.append((bx, B.on_skin(B.TUNIC, bx, z, -0.004), z))
        sweep(run, (0.007, 0.022), 'leather', normal=(0, -1, 0), shape=4, steps=4, name='strap')
    # ---- the medicine box. Plain body parts (NOT 'body.gear'): strapped flat to his back it
    # does not sway, and audit.py's GRIP would ask for a hand on anything tagged gear.
    # 0.34 wide against a coat 0.31 across, so from the front its two top corners show either
    # side of his collar, and from behind it is the whole of him. Warm brown because it is a
    # made thing (prim.PAL's bark note: a made thing keeps its warm plank), tan lid on top.
    BOX_Y, BOX_Z = 0.214, 0.462
    block((0.340, 0.148, 0.264), 'brown', (0.0, BOX_Y, BOX_Z), bevel=0.016, name='box')
    block((0.360, 0.164, 0.040), 'tan', (0.0, BOX_Y + 0.004, BOX_Z + 0.146), bevel=0.012,
          name='lid')
    # the white panel and its team cross on the BACK face: the back views (_u, _b) are a box
    # and a hood and nothing else, so this is where the team colour and the job both have to be
    back = BOX_Y + 0.074
    block((0.250, 0.012, 0.200), 'white', (0.0, back + 0.004, BOX_Z - 0.006), bevel=0.004,
          name='panel')
    block((0.060, 0.014, 0.170), 'team', (0.0, back + 0.011, BOX_Z - 0.006), bevel=0.004,
          name='mark')
    block((0.170, 0.014, 0.060), 'team', (0.0, back + 0.013, BOX_Z - 0.006), bevel=0.004,
          name='mark')
    # ...and a smaller team cross on each END of the box: at the game's 30-degree yaw the near
    # end faces the camera, and it is the only part of the box the front views see whole
    for sx in (-1, 1):
        ex = sx * 0.172
        block((0.012, 0.040, 0.120), 'team', (ex, BOX_Y, BOX_Z), bevel=0.003, name='mark')
        block((0.012, 0.110, 0.040), 'team', (ex + sx * 0.002, BOX_Y, BOX_Z), bevel=0.003,
              name='mark')
    # the free arm hangs OUTSIDE him in a team sleeve, built like the bowman's: a bare B.arm at
    # x -0.146 buries its upper half in the coat and leaves a knuckle floating at the hip
    B.arm(-0.150, out=-0.065, hy=-0.026, hz=B.FIST, thumb=True,
          fore='team', fr=0.030, elb=(-0.238, -0.088, 0.418))
    fx, fy, fz = HEAL_FIST
    B.arm(0.146, out=fx - 0.146, hy=fy, hz=fz, thumb=True,
          fore='team', fr=0.030, elb=(0.236, -0.112, 0.402))
    f = pose.act('healer')
    with group('armR'), group('gear'):
        # pale wood, the adept's grain: darkwood at this thickness fuses with the ink
        pts = _crook_pts()
        sweep(pts, 0.022, 'wood', normal=(0, 1, 0), steps=6, name='crook')
        tip = pts[-1]
        # THE LANTERN HANGS PLUMB IN EVERY FRAME. pose.py only turns carved parts, so a lantern
        # built hanging and then carried through the cast's 44-degree wrist turn came out tipped
        # 70 degrees with the crook - a brass can stuck sideways on a stick, not a light on a
        # hook. Everything below the hook's tip is built here and then turned BACK about the tip
        # by whatever the pose is about to turn this hand through about x (pose.turn_now sums
        # it: wrist, shoulder and lean all turn about parallel x axes, so their angles add), and
        # the pose's own turn puts it straight again. Same trick as the colossus' ropes.
        before = set(bpy.data.objects)
        _lantern(tip, f)
        tilt = sum(pose.turn_now('healer', g) for g in ('armR.gear', 'armR'))
        hang = (Matrix.Translation(Vector(tip)) @ Matrix.Rotation(-tilt, 4, 'X')
                @ Matrix.Translation(-Vector(tip)))
        for ob in set(bpy.data.objects) - before:
            ob.matrix_world = hang @ ob.matrix_world
    return 1.20



# THE BREAKER'S RAM lies DIAGONALLY across his front at the hip: the butt by his left hip, the iron
# nose out past his right knee. Carried along y (straight ahead) it pointed at the camera and the
# whole ram foreshortened to a grey disc - a lid, not a ram. Across the body it is a full-length
# bar in every view the board uses. Every hand and band on it is a distance along this one line.
RAM_R = 0.108
RAM_0 = (-0.300, -0.250, 0.420)                       # where t = 0 is: the left fist
RAM_D = (0.6428, -0.7660, 0.0)                        # 40 degrees out from straight ahead
RAM_BUTT, RAM_NOSE = -0.200, 1.240                    # its two ends, in t
T_FIST_L, T_FIST_R = 0.060, 0.470                     # the two grips, in t
BELLY = [(0.236, 0.380), (0.288, 0.460), (0.298, 0.580), (0.280, 0.700), (0.214, 0.800),
         (0.0, 0.830)]


def ram_at(t, up=0.0, out=0.0):
    """A point t along the ram, lifted `up` and pushed `out` (to its left, away from him)."""
    return (RAM_0[0] + RAM_D[0] * t - RAM_D[1] * out, RAM_0[1] + RAM_D[1] * t + RAM_D[0] * out,
            RAM_0[2] + up)


# the fists sit ON the log, a little above its axis, sunk well into it (audit.py GRIP)
FIST_L = ram_at(T_FIST_L, up=0.070, out=-0.040)
FIST_R = ram_at(T_FIST_R, up=0.080, out=-0.030)


def lathe_on_ram(profile, mat, name):
    """A lathe about the ram's own axis instead of z: profile is (radius, t)."""
    ob = lathe(profile, mat, name=name)
    rot = Vector((0.0, 0.0, 1.0)).rotation_difference(Vector(RAM_D)).to_matrix().to_4x4()
    ob.matrix_world = Matrix.Translation(Vector(RAM_0)) @ rot
    return ob


def _ram_bits(f):
    """The log, its iron head, two team bands; and at the blow, splinters off the nose."""
    sweep([ram_at(RAM_BUTT), ram_at(RAM_NOSE - 0.120)], RAM_R, 'wood', seg=18, steps=4, name='ram')
    # end grain on the butt, so the back end is a sawn tree and not a pipe
    sweep([ram_at(RAM_BUTT + 0.010), ram_at(RAM_BUTT - 0.010)], RAM_R * 0.82, 'tan', seg=18,
          steps=1, name='endgrain')
    # THE IRON HEAD. Grey against brown is the only thing that says "ram" rather than "log" at
    # 74 px, so it is fat - wider than the timber - with a rounded nose rather than a cap: a flat
    # end on a bar reads as sawn, i.e. as the ogre's.
    n = RAM_NOSE
    lathe_on_ram([(RAM_R * 1.18, n - 0.190), (RAM_R * 1.32, n - 0.120), (RAM_R * 1.28, n - 0.050),
                  (RAM_R * 0.92, n + 0.010), (0.0, n + 0.030)], 'silver', 'head')
    lathe_on_ram([(RAM_R * 1.40, n - 0.215), (RAM_R * 1.40, n - 0.170)], 'silver', 'collar')
    # two team bands: the one big flat of team colour out in open air, in front of him
    for t0 in (0.250, 0.840):
        sweep([ram_at(t0), ram_at(t0 + 0.110)], RAM_R + 0.010, 'team', seg=18, steps=2,
              name='rambands')
    if f <= 0.0:
        return
    # the blow: chips of whatever it hit, thrown back off the nose. The sim shakes the building;
    # this is the sprite caught at the moment of it, which is all a 40 px picture can say
    for k, (dt, up, out) in enumerate(((0.06, 0.16, 0.10), (0.02, 0.10, -0.15), (0.10, -0.08, 0.14),
                                       (-0.02, 0.24, -0.04), (0.12, 0.04, -0.20))):
        d = 0.6 + 0.6 * f
        block((0.084, 0.068, 0.058), 'stone' if k % 2 else 'tan',
              ram_at(RAM_NOSE + 0.080 + dt * d, up * d, out * d), bevel=0.008, name='chip')


def model_breaker():
    """A big man in a team gambeson and an iron kettle hat, carrying a ram level at the hip."""
    for x in (-0.205, 0.205):               # legs wide apart: the ogre's weight-in-the-gap rule
        with group('legL' if x < 0 else 'legR'):
            lathe([(0.152, 0.060), (0.158, 0.150), (0.150, 0.300), (0.140, 0.400), (0.0, 0.440)],
                  'cloth', loc=(x, 0, 0), name='leg')
            lathe([(0.150, 0.0), (0.156, 0.070), (0.150, 0.130), (0.0, 0.140)], 'boot',
                  loc=(x, 0, 0), name='boot')
            ball(0.118, 'boot', (x, -0.110, 0.058), scale=(1.0, 1.35, 0.52), name='toe')
    lathe(BELLY, 'team', name='coat')
    # the coat's skirt, flared past the hips so the team flat reaches down over the legs' tops
    lathe([(0.250, 0.330), (0.300, 0.360), (0.310, 0.420), (0.0, 0.440)], 'team', name='skirt')
    lathe([(0.296, 0.452), (0.310, 0.480), (0.302, 0.512), (0.0, 0.520)], 'leather', name='belt')
    block((0.070, 0.030, 0.056), 'gold', (0.0, -0.304, 0.482), bevel=0.008, name='buckle')
    # quilting on the gambeson: three pale stitch lines down the chest, so the big team flat is
    # cloth and not paint. Laid on the coat's own curve.
    for x in (-0.110, 0.0, 0.110):
        run = [(x, B.on_skin(BELLY, x, z, -0.006), z) for z in (0.540, 0.620, 0.700)]
        sweep(run, (0.004, 0.010), 'cream', normal=(0, -1, 0), shape=4, steps=4, name='quilt')
    with group('head'):
        lathe([(0.150, 0.790), (0.196, 0.850), (0.204, 0.930), (0.186, 1.000), (0.0, 1.030)],
              'skin', name='head')
        ball(0.050, 'skin', (0, -0.205, 0.912), scale=(0.9, 0.9, 1.0), name='nose')
        # a full beard, bigger than the ogre's jaw: hair below the face is a man, tusks a beast
        ball(0.150, 'hair', (0, -0.120, 0.842), scale=(1.15, 0.85, 0.80), name='beard')
        for x in (-0.078, 0.078):
            ball(0.040, 'white', (x, -0.170, 0.950), scale=(1.0, 0.50, 0.90), name='eye')
            ball(0.024, 'black', (x, -0.186, 0.950), scale=(1.0, 0.5, 1.0), name='pupil')
            ball(0.050, 'skin', (x * 2.5, -0.004, 0.920), scale=(0.40, 0.8, 1.0), name='ear')
        ball(0.034, 'hair', (0, -0.168, 0.996), scale=(3.2, 0.5, 0.40), name='brow')
        # THE KETTLE HAT: a dome and a wide brim, iron. From above (the board's 42 degrees) a
        # brim is a big pale disc, and no other piece on the board has one.
        lathe([(0.290, 0.986), (0.296, 1.000), (0.282, 1.012), (0.200, 1.016), (0.212, 1.060),
               (0.190, 1.130), (0.120, 1.180), (0.0, 1.196)], 'silver', name='hat')
        # a team crest along the crown, front to back: team colour on the top line of the
        # silhouette, the edge the eye lands on first
        sweep([(0.0, -0.150, 1.150), (0.0, -0.040, 1.222), (0.0, 0.090, 1.214), (0.0, 0.170, 1.140)],
              (0.052, 0.060), 'team', normal=(1, 0, 0), steps=6, name='crest')
    # BOTH ARMS ARE IN armR. Each turn the pose gives an arm is about x, and two parallel x axes
    # through either shoulder are the same axis - so the left arm turned about the RIGHT
    # shoulder goes exactly where it would about its own, and the two hands stay on the one ram.
    # Left alone in armL, the walk would swing that fist off the timber every other frame.
    with group('armR'):
        for x in (-0.300, 0.300):
            ball(0.136, 'team', (x, 0.0, 0.700), scale=(1.0, 1.0, 0.95), name='shoulder')
            ball(0.104, 'silver', (x * 1.04, 0.0, 0.762), scale=(1.0, 1.0, 0.62), name='pauldron')
        for sx, fist, elbow in ((0.300, FIST_R, (0.330, -0.250, 0.520)),
                                (-0.300, FIST_L, (-0.420, -0.090, 0.540))):
            B.line((sx, 0.0, 0.700), elbow, 'skin', bead=0.090, name='upper')
            ball(0.098, 'skin', elbow, name='elbow')
            # a leather cuff over the elbow: the arm is long and bare, and a band halfway breaks
            # it into upper arm and forearm, which is what makes it an arm at 74 px and not a pipe
            ball(0.104, 'leather', elbow, scale=(1.0, 1.0, 0.55), name='cuff')
            k = [fist[i] - elbow[i] for i in range(3)]
            B.line(elbow, [elbow[i] + k[i] * 0.88 for i in range(3)], 'skin', bead=0.084,
                   name='forearm')
            ball(0.112, 'skin', fist, name='fist')
    # THE RAM STAYS LEVEL. The thrust swings both arms about the shoulders, and a log turned
    # with them pitched thirty degrees nose-up at the blow - a man lifting a bar over his head,
    # not driving one into a wall. Built here, turned BACK about the fist by whatever this
    # frame's arm turns sum to, the pose's own turn puts it level again and what is left is
    # the arc: the log hauls back, then drives forward and a little up.
    with group('armR'), group('gear'):
        before = set(bpy.data.objects)
        _ram_bits(pose.act('breaker'))
        tilt = sum(pose.turn_now('breaker', g) for g in ('armR.gear', 'armR'))
        hang = (Matrix.Translation(Vector(FIST_R)) @ Matrix.Rotation(-tilt, 4, 'X')
                @ Matrix.Translation(-Vector(FIST_R)))
        for ob in set(bpy.data.objects) - before:
            ob.matrix_world = hang @ ob.matrix_world
    return 1.62


MODELS = {'healer': model_healer, 'breaker': model_breaker}
YAW = {'healer': 30, 'breaker': -30}
