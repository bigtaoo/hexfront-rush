"""The troop models: built from the same turned-wood primitives as the buildings in toys.py.

The foot troops are all the same carved body (body.py) in different gear, so the row reads as one
set. Kept apart from toys.py so neither file has to hold the whole cast; toys.py imports this late
(the primitives have to exist first) and merges MODELS and YAW.

Most of a model is fixed geometry, but the four pieces that shoot are not: they read pose.act() and
BUILD their string, their cord and their missile for the one frame being rendered. A carved part
turns about a joint and nothing in pose.py bends, so a drawn bowstring can only be a different
shape - see the comment over pose.FRAME.

Silhouette first: at 40 px a figure reads by its outline, so every weapon leans away from the head
(sprite.py's ink bridges any gap under ~12 px and fuses the two into one slab), the legs keep a
gap the ink can show through, and detail that would not survive the downscale is left out.
"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import beasts  # noqa: E402
import body as B  # noqa: E402
import pose  # noqa: E402
import support  # noqa: E402
from prim import ball, block, group, lathe, rod  # noqa: E402
from form import box, slab, sweep  # noqa: E402


def model_militia():
    """A farm boy called up: an undyed smock with a team sash, work trousers, boots, a pitchfork.

    He is the only one of the nine who was never issued anything, so he is the only one who does
    not wear the team colour as clothing - the sash is what somebody tied on him this morning so
    the other side would know whose he was. It also solves a legibility problem: militia, slinger
    and bowman are one body at three sizes, and at 40 px a team tunic made all three the same man.
    The smock is the lightest thing any troop wears, which is now how you pick him out of the row.
    """
    B.legs()
    B.torso(mat='cream', belt='team')
    B.strap(mat='team', w=0.058, back=True)   # wide enough to read as a sash, not as a seam,
    #                                         # and carried round the back so it still reads there
    B.face()
    B.arm(-0.146, sleeve='cream')
    # THROUGH AN ELBOW, or the thrust has no arm in it. Built as body.arm's default single rod
    # this limb lies along the fork's own shaft, and at the peak of the new thrust it turns to
    # point very nearly at the camera: the whole arm foreshortens to a disc behind the haft and
    # the pitchfork comes out of his chest with nothing holding it. Hung on an elbow at x 0.232 -
    # outside the torso's 0.175, and 0.13 in front of it - the forearm crosses the shaft on
    # screen instead of hiding along it, and the two stay a skin-and-dark-wood pair the whole way
    # through the swing. fr trims it to 0.032 so it is a boy's arm beside the haft, not a thigh.
    B.arm(0.146, sleeve='cream', out=0.066, hy=-0.046, thumb=True,
          hz=B.FIST, fr=0.032, elb=(0.232, -0.130, 0.390))
    with group('armL'):
        # the third patch of team colour, on the near sleeve: a sash alone came out at 4.3% of
        # his board-size pixels against a cast median of 16%, and a clump of militia read as one
        # beige crowd whoever owned it. A band tied round the arm is the same story as the sash -
        # something somebody knotted on him this morning - so it buys the legibility without
        # issuing him a uniform, which is the whole of what he is not.
        lathe([(0.062, 0.428), (0.064, 0.452), (0.063, 0.488)], 'team',
              loc=(-0.146, 0, 0), name='armband')
    with group('armR'), group('gear'):  # the pitchfork goes with the hand, leaning back
        tilt = math.radians(14)           # away from the head: the ink would bridge a small gap
        rod(0.019, 0.700, 'darkwood', (0.245, -0.046, 0.390), rot=(0, tilt, 0), name='shaft')
        block((0.098, 0.022, 0.024), 'silver', (0.330, -0.046, 0.731), rot=(0, tilt, 0),
              bevel=0.004, name='crossbar')
        for dx in (-0.040, 0.0, 0.040):   # three thick tines: four hairline ones go to a smear
            rod(0.016, 0.112, 'silver', (0.344 + dx, -0.046, 0.787), rot=(0, tilt, 0), name='tine')
            ball(0.017, 'silver', (0.347 + dx, -0.046, 0.842), name='tip')
    return 1.18


def model_slinger():
    """The scout: a dark jerkin and a team cap, bare arms, a pouch of stones, a sling.

    He is read against the militia, who stands next to him in the same body: that one is pale and
    covered to the wrist, this one is dark and bare-armed, and the team colour sits on his CAP
    rather than his chest. A cape is no place for it - the cape hangs at +y, away from the camera,
    and barely shows at the 32 degree yaw; the cap is the top of the silhouette with nothing in
    front of it, which is the one patch of a 40 px piece that is always legible.
    """
    B.legs(cloth='tan')
    # dark jerkin between light trousers and bare arms: three bands of value down the figure,
    # where brown over tan was one brown mass at 40 px. A dark torso is safe where a dark BOOT
    # is not - it is ringed by skin and cloth, so it reads as a shape, not as a hole in the ink
    B.torso(mat='leather', belt='team', buckle='gold')
    B.face()
    with group('head'):                   # a soft cap down to the brow. A full hood put
        lathe([(0.178, 0.790), (0.188, 0.824), (0.168, 0.866), (0.090, 0.894), (0.0, 0.900)],
              'team', name='cap')         # the whole face in shadow under the 42 deg camera
        lathe([(0.192, 0.782), (0.194, 0.812)], 'leather', name='capband')
    B.cloak('leather', drop=0.10)
    B.arm(-0.146, sleeve='skin')
    B.arm(0.146, sleeve='skin', out=0.058, hy=-0.052, thumb=True)
    with group('armR'), group('gear'):
        # The sling is the only thing that tells him apart at 40 px, and it has to be read in one
        # glance against a 40 px piece. Two straight cords side by side merge into a shaft and he
        # reads as carrying a mace; gear hung at the hip is read against the legs and loses
        # outright. So it is ONE cord, curved, swung up past the shoulder into the empty space
        # beside the cap: a thin line bending away from the fist with a lump on the end, which is
        # a sling and cannot be anything else. The curve is the whole signal - it says the thing
        # is travelling. Nothing here goes below z=0: a cycle shares one canvas anchored at its
        # BOTTOM edge, so gear under the boots would stand on the hex and lift the boots off it.
        # AND ON THE RELEASE THE CORD SNAPS STRAIGHT AND THE STONE IS GONE. The curve is what
        # says the sling is travelling; the one moment it is not bent is the moment it lets go,
        # so the shape change itself is the shot. The grey dot leaving the pouch is three pixels
        # the eye cannot miss, and the sim draws the stone in flight from there (PROJ.stone).
        pouch = (0.515, -0.052, 0.500)
        ball(0.082, 'leather', pouch, scale=(1.0, 0.8, 0.72), name='pouch')
        if pose.nocked('slinger'):
            B.arc((0.260, 0.500), 0.255, math.radians(-103), 0.0, 'leather', 13,
                  bead=0.013, y=-0.052, name='cord')
            ball(0.050, 'grey', (pouch[0], pouch[1] - 0.046, pouch[2]), name='stone')
        else:
            B.line((0.2026, -0.052, 0.2515), pouch, 'leather', 13, bead=0.013, name='cord')
    ball(0.062, 'tan', (-0.150, 0.058, 0.250), scale=(1.0, 0.72, 0.9), name='bag')
    lathe([(0.064, 0.292), (0.058, 0.312)], 'leather', loc=(-0.150, 0.058, 0), name='bagtie')
    return 1.18


def model_shield():
    """The line holder: a helmet with a team crest, a round shield on the left, a short sword."""
    B.legs(cloth='leather', boot='boot')
    B.torso(mat='team', belt='leather')
    B.face(hair=None, brow=False)
    B.nape('hair')             # under the helmet's rim: from behind, the bowl over skin was a face
    B.helmet('silver', crest='team')
    B.cloak('team', drop=0.06)
    # THE SHIELD HAND IS ON THE SHIELD. It used to hang at his side (out -0.046, hy -0.060) with
    # the shield parked 0.076 in front of the fist: on the board nobody can tell, but it is a
    # door floating beside a man, and audit.py's FLOAT caught it. The fist now closes on the grip
    # behind the boss - on_face(0, 0, -0.032) below, 13 mm into the back boards - with the
    # forearm reaching forward and out from the cuff at elbow height, the way a shield is held.
    # No thumb: it would be inside the planks.
    B.arm(-0.152, out=-0.140, hy=-0.131, hz=0.392)
    B.arm(0.146, out=0.098, hy=-0.098, thumb=True)   # the sword hand, out where it can be seen
    with group('armL'), group('gear'):
        # THE RED LINE: the shield is the biggest block in the silhouette. It was a 0.19 disc at
        # hip height - smaller than his own helmet, half of it behind his ribs - and what you read
        # on the board was a man with a satchel. 100 of his 186 hit points are this plank; it has
        # to be the thing you see. It is now 0.60 across on a 1.22 body: chin to knee, and wider
        # than his shoulders. He is a door with legs, which is the whole unit.
        # SZ is low on purpose: carried at chest height this thing covered his face for four
        # frames of six, and a troop with no face is not a troop. It hangs chin-to-shin instead,
        # which is also where a man who is hiding behind a door actually holds it.
        # SX pushes it clear to his off side rather than across his chest: dropped straight down
        # it buried both boots and the walk went with them - he slid. A hand's width of boot
        # under the rim is the whole of his gait, so the rim is not allowed to have it.
        R, SX, SY, SZ = 0.292, -0.300, -0.162, 0.392
        # tilted 14 degrees back about z, which cancels half of the model's 30 degree YAW: a disc
        # square to the body turns a third edge-on to the camera and loses a third of its width.
        # The face plane is then spanned by u (below) and plain world z, and every painted thing
        # on it is placed from those two - that is why the bars and studs carry the same rot.
        face = math.radians(-14)
        u = (math.cos(face), math.sin(face), 0.0)
        def on_face(du, dz, dy=0.0):      # a point on the shield's face, du across and dz up
            return (SX + u[0] * du + dy * math.sin(face), SY + u[1] * du - dy * math.cos(face),
                    SZ + dz)
        # a dark ring sitting a hair proud of the boards: the planks are mid-brown and so are his
        # boots and his belt, so against a desert tile (#e6d1a4) the disc had no edge of its own
        # except the ink. The rim gives it one that survives when the ink is doing other work.
        lathe([(R + 0.030, 0.0), (R + 0.026, 0.030), (0.0, 0.034)], 'leather',
              loc=on_face(0, 0, 0.010), name='rim').rotation_euler = (math.radians(90), 0, face)
        lathe([(R, 0.0), (R - 0.006, 0.026), (R - 0.070, 0.050), (0.0, 0.058)], 'wood',
              loc=on_face(0, 0), name='shield').rotation_euler = (math.radians(90), 0, face)
        # a team-coloured cross painted across the boards. The disc is the largest flat area on
        # any of the nine troops, and a flat area that large reads as a dinner plate unless it
        # carries a device; a cross is the one device that survives 40 px, because it runs edge
        # to edge and needs no detail to be read. It is also where his team colour now lives:
        # the shield covers his shirt, so the shirt alone can no longer say whose man he is.
        # the bars were 0.082 on a 0.584 disc and he still measured only 10.9% team colour at
        # board size: the shield covers his shirt, so a thin cross is nearly all the colour he
        # has. 0.118 keeps the four quarters of bare board showing - a cross that eats its own
        # field stops being a device and becomes a painted disc - while carrying half again as
        # many pixels on the largest flat any of the nine troops owns.
        # dy 0.056: the bars' underside lies ON the leather ring at their ends (its face is at
        # 0.040 there) - at 0.062 the tips hovered 6 mm off the bevel, a shadow line round them.
        for sz in ((2 * R - 0.040, 0.030, 0.118), (0.118, 0.030, 2 * R - 0.040)):
            block(sz, 'team', on_face(0, 0, 0.056), rot=(0, 0, face), bevel=0.006, name='cross')
        ball(0.082, 'silver', on_face(0, 0, 0.082), scale=(1.0, 0.55, 1.0), name='boss')
        # studs round the rim, set INTO it: the face there (the leather ring over the bevel) is
        # at dy 0.040, so a 0.022 stud centred at 0.054 sinks 8 mm. At 0.072 they floated 10 mm
        # above the board. Turned 22.5 degrees so none of the eight hides under a bar of the cross.
        for a in range(8):
            t = 2 * math.pi * (a + 0.5) / 8
            ball(0.022, 'silver', on_face(0.252 * math.cos(t), 0.252 * math.sin(t), 0.054),
                 name='stud')
    with group('armR'), group('gear'):  # the sword held back and low: raised, it fuses with
        tilt = math.radians(20)           # the helmet under the ink
        # SW SCALES EVERY LENGTH IN THE SWORD, and nothing else on the model. At 0.050 the blade
        # was 1.8 device pixels wide beside a shield 22 pixels across - he was the one troop of
        # the nine whose own weapon could not be found in his own silhouette, and he is the one
        # who most needs it, because the shield already says 'defend' on its own. The scaling is
        # about the GRIP, so the fist keeps the hilt wherever the blade goes; and the whole piece
        # comes 0.048 towards the camera with that fist, because at yaw 30 a sword held on the
        # body's own centre line is a sword behind the body, and a wider one is merely more of it
        # hidden. Not RAISED, though: lifted to the shoulder it fuses with the helmet under the
        # ink, which is why it was put down here in the first place.
        SW = 1.30
        gx, gy, gz = 0.214, -0.098, 0.236

        def at(dx, dz):                   # a point on the sword, measured from the grip
            return (gx + dx * SW, gy, gz + dz * SW)

        # the grip runs from inside the pommel to inside the guard. It was 0.090 long about the
        # fist, which stopped 6 mm short of the guard: the blade was a separate piece held up by
        # nothing but the fist beside it (audit.py: GRIP). Along the tilted axis the pommel sits
        # at -0.043 and the guard's underside at +0.052; 0.100 about +0.010 sinks into both.
        rod(0.022 * SW, 0.100 * SW, 'darkwood', at(0.0034, 0.0094), rot=(0, tilt, 0), name='grip')
        block((0.082 * SW, 0.026 * SW, 0.024 * SW), 'gold', at(0.022, 0.060), rot=(0, tilt, 0),
              bevel=0.005 * SW, name='guard')
        block((0.050 * SW, 0.020 * SW, 0.300 * SW), 'silver', at(0.072, 0.216), rot=(0, tilt, 0),
              bevel=0.006 * SW, name='blade')
        ball(0.028 * SW, 'silver', at(0.130, 0.364), scale=(1.0, 0.6, 1.4), name='point')
        ball(0.026 * SW, 'gold', at(-0.016, -0.040), name='pommel')
    return 1.22


# where the bow hand's fist ends up (body.arm: x + out). The stave's belly sits on it, so the two
# are written from one number - moved apart by hand once, the bow floated off the fist.
FIST_X = 0.406


def model_bowman():
    """The archer: a soft cap with a feather, a bow held out, a quiver over the shoulder."""
    B.legs(cloth='leather')
    B.torso(mat='team', belt='leather')
    B.face()
    with group('head'):                   # a soft cap pulled over the mop, feather at the side
        lathe([(0.176, 0.792), (0.186, 0.826), (0.166, 0.868), (0.090, 0.896), (0.0, 0.902)],
              'boot', name='cap')      # drab: the slinger now owns the bright cap, and these two
        lathe([(0.190, 0.784), (0.192, 0.814)], 'leather', name='capband')   # share a body.
        # boot over a leather band, not the other way round: a leather cap sat at the same value as
        # the hair under it and the head came out one brown lump. The band has to be the dark one
        # The feather carries the team colour, and it is the one patch of him that is ALWAYS
        # legible: top of the silhouette, nothing in front of it, nothing behind it. White lost it
        # on snow tiles (#d5d9d3) and went grey on desert (#e6d1a4); in team colour it holds on all
        # five grounds. It also matters when troops crowd a tile and all that clears the stack is a
        # head: shirt, base disc and feather are then three separate carriers of whose man this is.
        B.line((0.160, 0.020, 0.826), (0.286, 0.136, 1.030), 'team', 11, bead=0.026,
               scale=(1.0, 0.5, 1.0), name='feather')   # a straight quill off the band: an arc
    B.cloak('team', drop=0.08)
    k = pose.act('bowman')        # 0 slack, 1 at a full draw, negative past the brace line
    d = max(0.0, k)
    # BOWZ is the belly of the bow, and now also BOTH FISTS. It was not: the hands hung at
    # body.FIST (z 0.252, the waist) while the bow sat at 0.390, so what the render showed was a
    # bow floating beside a man with his arms at his sides, and the drawn string - the whole of
    # this attack - ended in mid-air a hand's width from the hand pulling it. body.arm's `hz`
    # fixes that: given a fist height it builds the forearm as a rod from the elbow TO the fist,
    # wherever the fist is. The bow goes up to the chest with them, because a bow gripped at the
    # waist is a bow nobody is aiming.
    BOWZ, DRAWX, DRAWZ = 0.470, 0.226, 0.085
    BOW_R = 0.430                         # the stave's radius
    # THE PLANE THE WHOLE BOW LIES IN, and it comes FORWARD WITH THE DRAW. Carried, -0.070 is
    # right: the string runs nock to nock out at x 0.23, clear of a coat 0.175 wide. Drawn, the
    # nocking point comes across to his chin, and in that plane the lower half of the string ran
    # through his belt and the drawing forearm through his collar (audit.py, bowman@a1). An
    # archer pushes the bow out as he draws; PUSH is that push, held through the loose frame and
    # let go over the next, so the release is a recoil and not a jump.
    PUSH = 0.190 * max(d, min(1.0, -6.0 * k))   # 0.15 still ran the top half through the cap
    BOW_Y = -0.070 - PUSH
    BOW_SPAN = math.radians(54.5)
    BOW_CX = FIST_X - BOW_R               # so the belly of the stave lands exactly on the fist
    BEND = 0.080                          # how far the tips come back under the draw
    # THE STRING HAND IS PUT ON THE NOCKING POINT BY SOLVING FOR IT, not by a second ramp that
    # happens to land near it. The nock, the apex of the string, the arrow's tail and the fist
    # are one point; computed once here, it cannot drift apart frame by frame, and it is right
    # for the LOOSE frame too (k < 0), where the hand carries on past the brace line instead of
    # dropping to the hip - a hand that teleports to the waist on the release frame reads as the
    # arm being cut off, not as a shot.
    NOCK0X = BOW_CX + BOW_R * math.cos(BOW_SPAN)      # the lower nock, before the limbs bend
    APEX = (NOCK0X - (BEND + DRAWX) * k, BOW_Y, BOWZ + DRAWZ * k)
    # ... AND BOTH SLEEVES GO ALL THE WAY TO THE FISTS, in team colour. These two arms are the
    # longest on any troop - one reaches 0.26 out to the bow, the other 0.23 back across the
    # chest - and at body.arm's bare-skin default that is two pale logs the width of a thigh
    # lying across the one place the eye has to read a thin tan stave against a cream string.
    # The guard hit exactly this and solved it the same way (fore='team', fr=0.030, elb): a
    # narrow blue limb crossing the bow separates from it by hue, by value and by width.
    # the elbow is BEHIND the bow's plane (y -0.020 against BOW_Y -0.070): at y -0.128 the upper
    # arm crossed that plane right where the braced string hangs, and the string ran through his
    # own arm (audit.py). Rolled back, the arm reaches the grip from behind the string - which is
    # where an archer's bow arm is, and why archers wear a bracer on the inside of it.
    B.arm(0.146, out=0.260, hy=BOW_Y, hz=BOWZ, thumb=True,
          fore='team', fr=0.030, elb=(0.268, -0.020, 0.436))    # the bow hand, ON the belly
    if abs(k) > 0.01:
        # `elb` carries the limb round the OUTSIDE of the coat - a rod drawn straight from a
        # shoulder at x -0.150 to a fist on the centreline spends its middle inside the torso and
        # comes out of the render as a shoulder, a gap and a floating hand (see body.arm).
        # On the string the hand IS the nocking point. Past the loose it is not on anything, and
        # it stays back in the old plane: carried forward with the bow, pose.DRAW's 42-degree
        # kick swung the forearm back down through his belt (audit.py, bowman@a3).
        B.arm(-0.150, out=APEX[0] + 0.150, hy=BOW_Y if d > 0 else -0.070, hz=APEX[2],
              thumb=True, fore='team', fr=0.030, elb=(-0.252, -0.136, 0.442 + 0.088 * d))
    else:
        # off the string it just hangs - and it hangs OUTSIDE him, built the same way as the
        # drawing arm above. A bare B.arm here puts a shoulder at x -0.150 and a fist near the
        # centre line, so the upper arm spends its whole length buried in the blue coat and all
        # that reaches the render is a pale knuckle floating in front of his left hip: in the
        # bare still and the recover frame that lump was the first thing the eye found, and at
        # the peak of the draw the torso swallowed it whole and the arm simply vanished. The
        # fist goes out to x -0.215, clear of a torso half 0.175 wide, and the elbow carries
        # the limb round the outside; fore='team' and fr=0.030 make it the same narrow blue
        # line as the drawing arm, so the two states read as one arm doing two things.
        B.arm(-0.150, out=-0.065, hy=-0.026, hz=B.FIST, thumb=True,
              fore='team', fr=0.030, elb=(-0.238, -0.088, 0.418))
    with group('armR'), group('gear'):
        # A bow is read as ONE TALL D: a long bent line, a straight line beside it, and a gap of
        # daylight between them. The first pass had a short deep arc (128 degrees of a small circle)
        # with the string pulled to a draw point, so stave and string closed a near-circle with a
        # bar across it - a round shield with a grip, which is exactly what it looked like on the
        # board. So: the span is wide and shallow, the bow is 0.70 tall on a 1.20 body, and the
        # string runs NOCK TO NOCK. He is walking; a walking archer's bow is not drawn, and the
        # drawing reads off his arms in the strike frames instead of being baked into the stave.
        r, y, cz = BOW_R, BOW_Y, BOWZ
        span = BOW_SPAN                   # tips at z 0.12 and 0.82 about a belly raised to the
        cx = BOW_CX                       # chest. Clear of the boots below (gear under the feet
        #                                 # moves the ground anchor), and clear of the cap above:
        #                                 # the top nock stands at x 0.226 against a cap whose
        #                                 # widest radius is 0.186, and it is 0.07 in front of it
        # pale wood, not darkwood: at #4a3020 the stave sat a shade off INK (#2b1d14) and its own
        # outline ate it, so the bow came out as a bent dark smear with no inside. A bow is read
        # by the gap between stave and string - that gap has to be lighter than the ink around it.
        #
        # AND IT IS BUILT FOR THE FRAME, not posed into it. pose.py turns carved parts about
        # joints, and a drawn string is not a turned one, so the stave, the string and the arrow
        # are laid out afresh at whatever draw pose.act() says this frame is at. That is the only
        # way the attack can read at all: the arm swing is four pixels and the string is the
        # whole gesture.

        def stave_pt(a):
            """A point on the stave at angle a, with the limbs bent back under the draw.

            t SQUARED: a bow bends at its ends and not at its belly, which is also the hand. A
            limb that came back evenly along its whole length would close the D into a hoop,
            and the hoop is the round-shield read this model spent three passes escaping."""
            t = a / span
            return (cx + r * math.cos(a) - BEND * k * t * t, y, cz + r * math.sin(a))

        # ONE swept tube through the curve. It was 34 balls in a row, and at board size that is
        # what it looked like: a string of beads, ribbed along its whole length (audit.py: BEADS).
        sweep([stave_pt(-span + 2 * span * bi / 10) for bi in range(11)], (0.032, 0.029), 'tan',
              normal=(0, 1, 0), steps=6, name='stave')
        nocks = [stave_pt(-span), stave_pt(span)]
        for n in nocks:                   # a leather whipping over each end of the stave, wider
            ball(0.036, 'leather', n, name='nock')   # than it, so it caps the tube's flat end
        # the string runs in TWO halves through a nocking point, so a draw is a V and a rest is
        # the old straight line - at k=0 the apex lands exactly on it, bead for bead.
        apex = APEX                   # the same point the string hand was placed on, above
        # WHITE, and thinner than the stave. Carried, a cream line beside a tan arc was enough
        # to read. Drawn, the string's upper half has to run from the top nock down to an anchor
        # beside his jaw, which means it crosses his own face, and no anchor avoids that - the
        # nock is high and right, the hand is low and left, and the head is in between. So the
        # string stops competing on shape and wins on value: white against the tan stave, white
        # against skin, and 0.015 against the stave's 0.032. That is the same hue-value-width
        # separation the arms already use to cross the bow without melting into it.
        B.line(nocks[0], apex, 'white', 16, bead=0.015, name='string')
        B.line(apex, nocks[1], 'white', 16, bead=0.015, name='string')
        # recurved tips. Stave plus string is still a CLOSED outline, and a closed outline that is
        # only three times taller than it is wide is a leaf, or - as it turned out on the board - a
        # round shield with a grip across it. These two hooks kick out past the string and leave the
        # silhouette open at both ends, which is the one shape nothing but a bow makes.
        for n, dz in ((nocks[0], -0.040), (nocks[1], 0.040)):
            B.line(n, (n[0] + 0.090, y, n[2] + dz), 'tan', 9, bead=0.028, name='horn')
        if pose.nocked('bowman'):
            # the arrow slides back with the string, but only half as far: pulled the whole draw
            # its head passes the belly of the bow and it reads as a stick poked through a hoop.
            # It is GONE from the loose frame on - the sim draws the arrow in flight (PROJ.arrow),
            # and a sprite still holding one puts two arrows on the board.
            # THE SHAFT IS DRAWN FROM THE STRING, not laid across the bow at a fixed length. A
            # 0.640 rod centred on the grip ran 0.11 out BEHIND the string, so its nock end hung
            # in the air past the bow and the arrow grew no longer however hard he pulled. Tail
            # on the nocking point, head 0.09 back from where it rests, and the shaft runs 0.30
            # long at the brace to 0.44 at full draw: the lengthening is the draw, at 40 px.
            # AND IT RESTS ON THE BOW HAND, not through it. Laid along x at the apex's height the
            # shaft ran down the middle of the bow fist and 0.10 of the forearm behind it - an
            # arrow growing out of his wrist (audit.py: THROUGH). An arrow lies on the knuckle,
            # so it is aimed from the nocking point over REST, the top of the fist, and runs on
            # to the head's x.
            # The rest is also BESIDE the stave, on the camera's side of it (0.040 in front of
            # the bow's plane: stave 0.032 + shaft 0.013, less a hair): over the top of the grip
            # the shaft would run straight down the middle of an upright stave.
            head = 0.530 - 0.090 * d
            rest = (FIST_X, y - 0.040, BOWZ + 0.036)
            dv = [rest[i] - apex[i] for i in range(3)]
            f = (head - apex[0]) / dv[0]
            sweep([apex, tuple(apex[i] + dv[i] * f for i in range(3))], 0.013, 'tan', seg=10,
                  steps=2, name='arrow')   # the head sticks out PAST the stave: a line crossing
            #                              # and leaving the D stops it closing into a disc
            # the fletching just AHEAD of the string fingers: on the nocking point it sat wholly
            # inside the fist (audit.py: BURIED), a part nobody could see
            u = [c / math.sqrt(sum(c * c for c in dv)) for c in dv]
            ball(0.026, 'white', tuple(apex[i] + u[i] * 0.060 for i in range(3)),
                 scale=(1.0, 1.0, 0.4), name='fletch')   # into a disc
    # NO QUIVER. He had one on his back and it was tried in three places: on the bow side it hid
    # behind the torso for four frames of six and swung out from under the shoulder in the other
    # two, which reads as a glitch; moved across, and again raised and narrowed, it came out as a
    # brown rectangle at the shoulder with its fletches occluded by the head - a satchel. A quiver
    # is read as a tube AND three white points clearing the shoulder, and there is nowhere on a
    # 40 px figure already carrying a bow this size to put both. He keeps the bow, the arrow on the
    # string and the feather in his cap, which is three archer cues, and loses the slab.
    return 1.20


def model_adept():
    """The hired man: a tall starred hat, a knee-length robe, an upright staff with a lit
    crystal. Not an apprentice and not an old man - the files used to say both, and the hobble
    that came with "old" read on the board as a troop that had been hit, not as a troop with
    a character. He is the one of the nine who is at work rather than at war."""
    B.legs(cloth='cloth', boot='leather')
    B.torso(mat='team', belt='gold', buckle='gold')
    lathe([(0.146, 0.516), (0.158, 0.430), (0.170, 0.300), (0.162, 0.236), (0.0, 0.228)],
          'team', name='robe')            # a skirt to the knee: a full robe would hide the walk
    B.face()
    B.pointy_hat('team', 'gold')
    # stars on the hat and the robe: the one painted detail that survives 40 px, because it is
    # gold on team blue. THE HAT'S STARS ARE ON THE HAT. They used to be laid on an ellipse of
    # their own in front of it - 0.150 out where the cone is 0.143, so half of them stood off
    # its face, two sank into the brim - and they were not in the head group, so whenever the
    # head turned the hat left its stars behind in the air (audit.py: FLOAT). Each is now set
    # on the cone's own surface (body.pointy_hat's profile, 10 mm into it), all round the side
    # the camera sees, in the head group.
    cone = [(0.156, 0.840), (0.136, 0.930), (0.096, 1.080), (0.040, 1.200), (0.0, 1.260)]

    def cone_r(z):
        for (r0, z0), (r1, z1) in zip(cone, cone[1:]):
            if z0 <= z <= z1:
                return r0 + (r1 - r0) * (z - z0) / (z1 - z0)
        return 0.0
    with group('head'):
        for phi, z in ((-70, 0.905), (-20, 0.900), (30, 0.910), (-45, 1.000), (5, 1.010),
                       (-20, 1.100)):
            r = cone_r(z) + 0.024 - 0.010
            f = math.radians(phi)
            ball(0.024, 'gold', (r * math.sin(f), 0.052 - r * math.cos(f), z), name='star')
    for x, z in ((-0.100, 0.330), (0.064, 0.396), (0.020, 0.268)):
        ball(0.030, 'gold', (x, B.on_skin(B.TUNIC, x, max(z, 0.270), 0.004), z),
             scale=(1.0, 0.4, 1.0), name='star')
    B.arm(-0.146)
    # he carries it at arm's length, not tucked against the ribs. A staff held in close reads
    # as a stick he happens to be holding; held out, the gap between the rod and the body is
    # what tells you it is a straight vertical line, and the straight line is the whole point.
    # ONE JOINTED BLUE ARM, not a bare rod with a bead chain patching the gap above it. The old
    # pair put a pale tan cylinder right beside a bare wooden staff - two sticks of one value, one
    # of which is supposed to be a limb - and the beads above it, being skin too, made a third.
    # Built through an elbow at x 0.238 (outside the robe's 0.158) and 0.035 IN FRONT of the
    # staff's own plane, the forearm crosses the staff on screen instead of lying along it, and
    # being team blue it stays a different colour from the wood through all four swing frames.
    B.arm(0.146, out=0.174, hy=-0.115, hz=B.FIST, thumb=True,
          fore='team', fr=0.030, elb=(0.238, -0.150, 0.396))
    with group('armR'), group('gear'):
        # THE STAFF IS VERTICAL AND STAYS VERTICAL. This is his red line, the same kind of rule
        # as the bowman's "the bow is held level": a plumb-straight rod beside a hat that is
        # taller than he is gives him TWO PARALLEL UPRIGHTS, and no other troop of the nine has
        # that silhouette. It used to lean 16 degrees so the crystal would clear the brim, and a
        # leaning rod reads as a walking stick - which is what the old "he hobbles along on it"
        # walk was built on. The crystal clears the brim by going HIGHER instead, which costs
        # height (cheap) rather than the rule.
        # it reaches BELOW the sole (-0.010): a staff that stops at the ankle is a staff being
        # held up in the air, and this one is meant to look like it could be leaned on at any
        # moment - he just is not leaning on it.
        rod(0.026, 0.900, 'wood', (0.320, -0.115, 0.440), name='staff')
        #     not 'darkwood': at 0.05 thick a #4a3020 rod fuses with the #2b1d14 outline and
        #     stops being an object at all. Same grain as the ogre's log, which reads at 40 px.
        lathe([(0.056, 0.0), (0.046, 0.032), (0.0, 0.044)], 'gold', loc=(0.320, -0.115, 0.868),
              seg=6, name='claw')
        # THE CRYSTAL LIGHTS WHEN HE CASTS. His is the one attack of the nine with nothing to
        # throw and nothing to swing - CAST lifts the staff and holds it up - so all the board
        # ever saw was four frames of a raised stick. Half again on the stone, a bigger glint and
        # a ring of sparks cost no frames and almost no canvas (the crystal is already the top of
        # the silhouette, with nothing in front of it), and they are the only cue that says the
        # spell went off rather than that he is pointing at something.
        # It GROWS UPWARD, out of the claw: the bottom of the stone stays where the claw holds
        # it and only the top rises. Grown about its own centre it swallowed the claw, the
        # glint and the first sparks whole (audit.py, adept@a2..a5) - a stone that eats its
        # own setting is a stone that is no longer being held.
        f = pose.act('adept')
        r = 0.066 * (1.0 + 0.52 * f)
        tip = (0.320, -0.115, 0.874 + 1.15 * r)
        ball(r, 'yellow', tip, scale=(0.9, 0.9, 1.15), name='crystal')
        #     the glint sits ON the face that looks at the camera (up-left-front), half proud
        #     of it, so it is a highlight on the stone and not a bead buried in it
        gd = (-0.48, -0.60, 0.64)
        gr = 0.024 * (1.0 + 0.90 * f)
        ball(gr, 'white', tuple(tip[i] + gd[i] * r * (0.9, 0.9, 1.15)[i] * 0.92 for i in range(3)),
             name='glint')
        if f > 0.30:
            # a ring that starts OUTSIDE the stone and opens with the cast
            ring = 1.15 * r + 0.020 + 0.060 * f
            for si in range(6):
                a = 2 * math.pi * si / 6 + 0.4
                ball(0.018 * f, 'yellow', (tip[0] + ring * math.cos(a), tip[1] - 0.034,
                                           tip[2] + ring * math.sin(a)), name='spark')
    return 1.32


def model_guard():
    """The castle guard as a nutcracker WITH A CROSSBOW: shako, white beard, team coat, and the
    weapon carried LEVEL in two hands, pointing the way the bolt goes.

    He used to carry a halberd, and the halberd was a lie. src/sim/guard.ts has fired a bolt at
    2.4 tiles since the day it was written - `fire(..., 'bolt', PROJ.bolt, ...)`, 14 a shot every
    0.7 s, with regen and a twelve second respawn - so this man is the player's opening defence
    and he is a SHOOTER. A polearm is the one mistake a 40 px sprite cannot survive, because at
    that size the weapon IS the unit: everything the player knows about what a piece does, it
    reads off the thing in its hands.

    The crossbow was then carried CANTED for four passes - stock up across the chest at 66
    degrees, prod lying flat along world x - because a prod on x is the widest bar this camera
    can draw, and once the prod was pinned there the cant was the only way left to make a cross
    with it. It bought that cross with the one thing a crossbow is for: at 66 degrees the weapon
    points at the sky over his own shoulder, and a shooter whose weapon aims nowhere is a man
    holding a frame. This pass turns the whole weapon ninety degrees about its own axis instead
    - stock along the shot, prod standing up at the nose - and the cross comes back BIGGER for
    nothing, 94 degrees against 54, because a prod square to a level stock is already vertical
    on screen.

    What that buys on top is what the cant never could: a FACING. Stock, bolt and bolthead all
    lie on one line running out to screen right, which is the side every unit in this game faces
    before the renderer mirrors it, and at 40 px a bar leaving a figure on the side it shoots
    from says 'this one shoots that way' before the player has read anything else about him.

    The trousers were white and they disappeared on snow (#d5d9d3), taking the legs with them,
    which is fatal for a unit whose whole joke is what its legs are doing. Stone fixed the snow
    and started a worse fire: pale trousers under a pale crossbow put four light values in one
    corner of the sprite and the whole lower half went to mush. So the legs are DARK and the
    weapon is the one bright thing on him - which is the right way round, because the weapon is
    the silhouette red line. The boots stay a shade lighter than the trousers for the reason
    UNITS.md gives: a boot at the value of its own outline reads as a hole, not a foot.
    """
    B.legs(cloth='leather', boot='boot', hip=0.300)
    lathe([(0.150, 0.270), (0.168, 0.336), (0.176, 0.442), (0.168, 0.520), (0.120, 0.560),
           (0.0, 0.572)], 'team', name='coat')
    lathe([(0.172, 0.300), (0.178, 0.344)], 'black', name='belt')
    block((0.046, 0.020, 0.044), 'gold', (0, -0.176, 0.322), bevel=0.005, name='buckle')
    for z in (0.400, 0.456, 0.512):
        ball(0.016, 'gold', (0, -0.172, z), name='button')
    B.face(hair=None, brow=False)
    B.nape('white')            # white like the beard: from behind, the shako over bare skin was a face
    with group('head'):
        lathe([(0.0, 0.610), (0.150, 0.656), (0.154, 0.714), (0.0, 0.756)], 'white',
              loc=(0, -0.030, 0), name='beard', scale=(1, 0.85, 1))
        for x in (-0.056, 0.056):
            ball(0.046, 'white', (x, -0.136, 0.676), scale=(1.3, 0.7, 0.6), name='tache')
        lathe([(0.168, 0.806), (0.168, 0.840), (0.156, 0.852), (0.162, 1.040), (0.0, 1.040)],
              'black', name='shako')
        lathe([(0.164, 0.838), (0.164, 0.872)], 'gold', name='shakoband')
        # D174: the guard read as one more troop at a phone's zoom - a black shako on a dark
        # board, a team coat like the bowman's. The shako is what is his alone, so it is LIT: a
        # gold crown (the rim's lathe closes over the top) to echo the band, a plate a third
        # bigger, and a plume a head taller and half again as thick in the team colour, the
        # brightest team patch on him and the first thing the eye finds over a crowd.
        lathe([(0.166, 1.008), (0.166, 1.042)], 'gold', name='shakorim')
        block((0.128, 0.026, 0.132), 'gold', (0, -0.161, 0.944), bevel=0.014, name='plate')
        lathe([(0.0, 1.030), (0.062, 1.066), (0.072, 1.150), (0.058, 1.236), (0.024, 1.276),
               (0.0, 1.282)], 'team',
              loc=(0.050, 0.020, 0), name='plume')
    # THE CROSSBOW, read off the camera rather than eyeballed. At yaw 34 and elevation 18 a model
    # direction (dx, dy, dz) lands on screen at
    #     right = 0.829 dx - 0.559 dy        up = 0.173 dx + 0.256 dy + 0.951 dz
    # and the camera's depth runs 0.532 dx + 0.788 dy - 0.309 dz, smaller being nearer.
    #
    # It is ONE RIGID WEAPON in its own frame - D along the shot, T its top, S the way the prod
    # spans - and it is rolled so that its TOP FACES THE CAMERA. That is the crossbow every
    # drawing of one shows: the prod standing square across the stock, the string coming back
    # off both tips to the nut in a V, the bolt lying in the groove with daylight all round it.
    # The previous pass stood the prod up in the vertical plane through the stock and ran the
    # string in that same plane - through the wood, which no crossbow can do - and built each
    # limb out of two straight rods with a ball at the knee, which is a hexagon, not a bow. Now
    # the string and bolt ride ON the stock (T * GROOVE above its axis), the prod is one swept
    # tube that curves smoothly back and flicks forward at the tips (form.sweep), and the stock
    # is a drawn profile (form.slab), not a box.
    #
    # D points halfway between his nose and world +x, six degrees up: the longest line this
    # camera draws (0.983 of itself), landing within four degrees of level on the side every
    # unit faces before the game mirrors it - a bar leaving the figure on the side it shoots
    # from is what says 'this one shoots that way' at 40 px. T is the view axis with D's share
    # taken out, so S = T x D comes out within four degrees of screen-vertical: the prod is the
    # tallest thing the weapon can draw, and the V of the string lies flat to the camera, whole.
    W = 1.36                                     # every length in the weapon, scaled together
    X0, Y0, Z0 = -0.120, -0.200, 0.395           # the stock's wrist, where the trigger fist is

    def _unit(v):
        m = math.sqrt(sum(c * c for c in v))
        return tuple(c / m for c in v)

    O = (X0, Y0, Z0)
    D = _unit((1.0, -1.0, 0.18))
    _n = (-0.532, -0.788, 0.309)                 # straight at the camera, by the depth formula
    _k = sum(_n[i] * D[i] for i in range(3))
    T = _unit(tuple(_n[i] - _k * D[i] for i in range(3)))
    S = (T[1] * D[2] - T[2] * D[1], T[2] * D[0] - T[0] * D[2], T[0] * D[1] - T[1] * D[0])
    GROOVE = 0.026 * W                           # string and bolt ride this far above the axis

    def P(sv, s=0.0, t=0.0):                     # sv along the shot, s across, t up off the top
        return tuple(O[i] + D[i] * sv + S[i] * s + T[i] * t for i in range(3))

    # THE HANDS ARE UNDER IT, not on top: a fist on the top face would sit straight over the
    # string and the bolt, which are the two things that say crossbow. The trigger hand closes
    # round the wrist from below, the fore hand cups the fore-end from below, both a little
    # proud towards us so the ball overlaps the wood - the overlap is what says held.
    gt = P(0.000, -0.020 * W, 0.010 * W)
    gf = P(0.215 * W, -0.030 * W, 0.010 * W)
    # Both elbows sit OUTSIDE the coat's 0.175 so no part of a limb is buried in the torso, and
    # the forearms are sleeved in team colour and thin: bare chibi forearms lying along the
    # weapon came out as two pale logs exactly where the crossbow was and ate it.
    B.arm(-0.150, sleeve='team', out=gt[0] + 0.150, hy=gt[1], hz=gt[2],
          thumb=True, fore='team', fr=0.030, elb=(-0.200, -0.120, 0.330))
    B.arm(0.150, sleeve='team', out=gf[0] - 0.150, hy=gf[1], hz=gf[2],
          thumb=True, fore='team', fr=0.030, elb=(0.230, -0.088, 0.418))
    with group('armR'), group('gear'):
        # THE STOCK is a profile, drawn in the plane the camera sees (D, S) and given its
        # thickness along T: a slim fore-end, the tiller, a narrow wrist where the hand goes and
        # a butt that drops away below it, through a closed smooth curve.
        prof = [(0.455, 0.000), (0.440, 0.016), (0.300, 0.017), (0.120, 0.019), (-0.020, 0.021),
                (-0.110, 0.024), (-0.175, 0.028), (-0.192, 0.000), (-0.188, -0.050),
                (-0.170, -0.080), (-0.135, -0.074), (-0.080, -0.044), (-0.030, -0.028),
                (0.040, -0.032), (0.110, -0.028), (0.300, -0.021), (0.440, -0.018)]
        # 'brown', not 'darkwood' (D174): a #4a3020 stock sat a shade off the outline ink and the
        # weapon that says what he is drew as a gap between his fists
        slab([(a * W, b * W) for a, b in prof], 0.044 * W, 'brown', P(0.0), D, S, steps=6,
             bevel=0.006 * W, name='stock')
        # silver bands where the prod's mount and the lock sit, standing proud of the wood
        for sv, w in ((0.300, 0.046), (0.130, 0.056)):
            box((0.016 * W, w * W, 0.052 * W), 'silver', P(sv * W, -0.002 * W), D, S,
                bevel=0.004 * W, name='band')
        # the lock plate under the nut, and the long trigger lever hanging back under the wrist
        # into the fist that pulls it
        slab([(-0.040 * W, 0.0), (0.0, 0.016 * W), (0.050 * W, 0.0), (0.0, -0.016 * W)],
             0.006 * W, 'silver', P(0.075 * W, 0.0, 0.022 * W), D, S, steps=6, name='lock')
        sweep([P(0.070 * W, -0.024 * W), P(0.040 * W, -0.060 * W), P(-0.015 * W, -0.078 * W)],
              (0.006 * W, 0.009 * W), 'silver', normal=T, name='trigger')
        # THE PROD: one tube along a smooth curve. Each limb leaves the mount square across the
        # stock, sweeps back towards the shooter as it goes out - back = SWEEP * s^2 - and its
        # last fifth flicks forward again, which is the recurve. Tapering from the mount to the
        # tips, flat out of plane. Light beech, because a darkwood limb sits a shade off ink and
        # the outline eats it. Two limbs, one curve, mirrored exactly.
        SPAN, SWEEP, FLICK = 0.225 * W, 0.120 * W, 0.032 * W
        NOSE = 0.400 * W
        lift = 0.6 * GROOVE

        def limb(s):
            a = abs(s)
            back = SWEEP * a * a - FLICK * max(0.0, a - 0.78) / 0.22
            return P(NOSE - back, SPAN * s, lift)
        ss = (-1.0, -0.90, -0.75, -0.55, -0.30, 0.0, 0.30, 0.55, 0.75, 0.90, 1.0)

        def girth(s):
            a = abs(s)
            return (0.020 * W - 0.008 * W * a, 0.017 * W - 0.008 * W * a)
        sweep([limb(s) for s in ss], [girth(s) for s in ss], 'wood', normal=T, shape=3.0,
              seg=14, steps=8, name='prod')
        # silver caps over the last tenth of each limb, and the mount the prod passes through
        tips = []
        for sg in (1, -1):
            cs = [sg * a for a in (0.86, 0.93, 1.0)]
            sweep([limb(s) for s in cs], [(0.016 * W, 0.011 * W)] * 3, 'silver', normal=T,
                  shape=3.0, seg=14, steps=4, name='tipcap')
            tips.append(limb(sg * 0.985))
        box((0.050 * W, 0.064 * W, 0.060 * W), 'silver', P(NOSE + 0.004 * W, 0.0, 0.004 * W),
            D, S, bevel=0.010 * W, name='mount')
        # THE STRING is where the shot is: spanned back to the nut it is the V only a crossbow
        # makes, and on the loose it snaps flat between the tips and the bolt is gone with it -
        # two frames of a different SHAPE, not of a different detail. It runs in the plane of
        # the groove, over the wood, never through it. pose.ACT_REST holds him spanned.
        k = pose.act('guard')
        nut = P(0.080 * W, 0.0, GROOVE)
        mid = tuple((tips[0][j] + tips[1][j]) / 2 for j in range(3))
        apex = tuple(mid[j] + (nut[j] - mid[j]) * k for j in range(3))
        if k > 0.01:
            for a, b in ((tips[0], apex), (apex, tips[1])):
                sweep([a, b], 0.0075 * W, 'cream', steps=1, seg=10, name='string')
        else:
            # loosed, the string lies across the deck: the tips sit lower than the top of the
            # wood, so a straight line from tip to tip went through the stock (audit.py, a3/a4).
            # It rides over the top face instead, a hair above the wood.
            deck = tuple(mid[j] + T[j] * (0.022 * W + 0.0080 * W - lift) for j in range(3))
            for a, b in ((tips[0], deck), (deck, tips[1])):
                sweep([a, b], 0.0075 * W, 'cream', steps=1, seg=10, name='string')
        # THE BOLT lies in the groove from the nut out past the prod, the brightest line on the
        # piece, and it ends in a broad flat head drawn in the camera's plane - a barbed point
        # at 40 px, where a turned head is a blob and an edge-on blade is nothing.
        if pose.nocked('guard'):
            sweep([nut, P(0.480 * W, 0.0, GROOVE)], 0.0085 * W, 'cream', steps=1, seg=10,
                  name='bolt')
            for sg in (1, -1):                   # two team vanes at the nock end
                slab([(0.0, 0.0), (0.050 * W, 0.0), (0.012 * W, 0.022 * W * sg),
                      (-0.004 * W, 0.020 * W * sg)], 0.004 * W, 'team',
                     P(0.088 * W, 0.0, GROOVE), D, S, name='vane')
            head = [(-0.006, 0.000), (-0.016, 0.034), (0.006, 0.026), (0.090, 0.000),
                    (0.006, -0.026), (-0.016, -0.034)]
            slab([(a * W, b * W) for a, b in head], 0.010 * W, 'silver',
                 P(0.476 * W, 0.0, GROOVE), D, S, bevel=0.002 * W, name='bolthead')
    return 1.30



MODELS = {'guard': model_guard, 'militia': model_militia, 'slinger': model_slinger,
          'shield': model_shield, 'bowman': model_bowman, 'adept': model_adept, **beasts.MODELS,
          **support.MODELS}
# yaw (degrees) so each model shows a front and a side; units face right, the game mirrors them
YAW = {'guard': 34, 'militia': 34, 'slinger': 32, 'shield': 30, 'bowman': 26, 'adept': 32,
       **beasts.YAW}
