"""Poses for the troop models: carved parts turn about joints, nothing bends.

A wooden toy's arm is one carved piece: it swings about the shoulder, it does not deform. So a
pose here is a list of (group, pivot, euler) turns over the groups troops.py tags with prim.group,
plus a lift of the whole body. No skeleton, no skinning, no weights, nothing to rig.

Model space: +z up, the figure faces -y, so a limb swinging fore and aft turns about x; a wing
spread along x beats about y. Positive is forward / down for a limb, up for a wing.

Nine troops share the machinery but not the measurements: JOINTS gives each model its own hip and
shoulder height, GAIT how far it strides (a colossus does not scissor like a boy), and STYLE which
of the six attacks it carves — a thrust, a swing, a bow draw, a sling, a cast, a breath.

Two of the nine are not walking at all, and say so by leaving those tables empty: the colossus
rolls on wheels, and the drake never touches the board (hover()).
"""
import math
import os

import bpy

HIP, SHOULDER = 0.300, 0.548     # z of the chibi body's hip and shoulder joints (body.py)
SWING = math.radians(45)         # how far a leg swings fore and aft: at 40 px a small stride
                                 # is invisible, so the legs scissor far wider than a real walk
ARM = math.radians(26)
WALK, STRIKE = 6, 6              # frames in each cycle
TURN = 2                         # and the two the figure passes through as it turns round
FALL = 3                         # and the three it topples through when it is killed
IDLE = 2                         # and the two it breathes through while it stands

# the big troops are not built on the chibi body, so their joints sit where their own legs and
# shoulders are: (hip z, shoulder z). Anything missing here is a foot troop.
JOINTS = {'ogre': (0.42, 0.77), 'breaker': (0.44, 0.70), 'colossus': (0.50, 0.95), 'drake': (0.50, 0.62)}
# y of the heel each model goes over backwards on (the figure faces -y, so its heels are at +y):
# a foot troop's boot is a 0.076 drum, the big ones stand on their own feet. The drake is not in
# the table: he has no heels in the air, and fall() takes him over his nose instead.
HEEL = {'ogre': 0.105, 'breaker': 0.100, 'colossus': 0.135}
# how much of the standard swing a model takes, and how far it bobs: weight reads as a short
# stride under a heavy roll, not as a long one
GAIT = {'ogre': 0.74, 'breaker': 0.70, 'colossus': 0.60}
BOB = {'ogre': 0.030, 'breaker': 0.030, 'colossus': 0.036}
# ------------------------------------------------------------------------ the drake's flight
# He is the only piece on the board that never touches it, so he has no walk at all: walk() and
# walk_rock() both hand him straight to hover() below. The wing roots sit over the spine rather
# than out at a shoulder, so the beat turns about a point of its own - about the shoulder height
# the roots would have dragged up and down with every stroke.
WING = (0.0, 0.04, 0.79)         # where both wings are hinged: on the back, at the roots
HOVER = math.radians(18)         # how far each wing beats either side of level. At 32 the top
# of the upstroke stood the wings on edge, and for half the cycle the only team colour on the
# piece went to a sliver: on this model the membrane IS the livery, so it may never close.
HOVER_BOB = 0.075                # how far the body rises and falls on the beat
DRAKE_HIP = (0.0, 0.140, 0.505)  # the tucked legs turn about the thigh, not the body's centre:
#                                  0.14 off it, a 9 degree swing lifted the leg clear of the belly
HOVER_LEG = math.radians(9)      # the tucked feet swing after the body and carry nothing


def _ramp(seq):
    return [math.radians(a) for a in seq]


# the attacks, SIX carved keyframes each: guard, wind up, cock, HIT, follow through, recover.
#
# It was four - wind up, hold, drive, recover - and measuring the rendered frames against each
# other said the four were really two and a half. The militia's arm plus wrist landed on -4, -6,
# 90, 54 degrees: the first two frames were TWO DEGREES apart, so the wind-up was a held still,
# and the third was ninety-six degrees away from it, so the blow was not a swing but a cut to a
# different picture. Every melee troop measured the same way (shield 37.9 / 51.8 / 33.1 / 21.9
# per cent of its own silhouette changing per frame, guard 18.0 / 43.4 / 22.0 / 21.3): one step
# twice the size of the others, with a near-duplicate in front of it.
#
# The sixth frame costs 0.544 Mpx of a 15.09 Mpx sheet, the second costs the same again, and
# that is the whole of the remaining headroom under the 4096 px height ceiling spent on the one
# thing the board looks at. What the two buy:
#
#   a0 GUARD    the pose a troop in a fight STANDS IN between blows, and the reason this frame
#               exists at all. A blow lasts 5 ticks (LUNGE_TICKS, a sixth of a second) and the
#               cooldown after it is 0.9 to 1.6 seconds, so until now a troop at war spent five
#               sixths of the fight playing the STANDING BREATH - the same two frames a troop
#               waiting at the barracks plays. Two soldiers hacking at each other were two men
#               idling at each other, with a twitch once a second. a0 is the brace: weapon up,
#               weight back, shoulders wound a little, and unitView holds it for the whole
#               cooldown. It is the single largest thing in this change and it costs one frame.
#   a2 COCK     the extreme of the anticipation, which is where the force of a blow is read
#               from. a1 is now on the way to it instead of sitting next to a0.
#   a4 FOLLOW   past the hit, with the body still travelling. The old fourth frame was already
#               back at the rest pose, so every blow stopped dead on impact.
#
# The HIT frame (a3) keeps every angle the old third frame was measured into, below, to the
# degree: those numbers are the ones that clear the troop's own chin, belly and the floor, and
# nothing in this change is allowed to move them.
#
# EVERY MELEE ATTACK NOW TURNS IN TWO PLACES, the shoulder and the fist, and the reason is a
# fact about the models rather than about animation. A weapon is carved rigid with the arm
# holding it; the sword points UP out of the fist and the arm points DOWN out of the shoulder,
# so the two are very nearly ONE straight line through the hand. A line can only be swung to
# point downwards by swinging its far end upwards - and that is exactly what the renders
# showed. At 140 degrees of shoulder the shield's blade did come down, straight through the
# top of his own helmet, with only the last hand's width of tip outside his head; the ogre's
# log did the same through his belly. The thrust failed one storey up for the same reason:
# the militia's shoulder socket, at these toy proportions, sits INSIDE the outline of his own
# skull (the socket is screen right 0.121, the skull is 0.18 wide), so a haft pivoted there
# and levelled - the one angle at which this projection does not foreshorten it to a stub -
# swept straight across his eyes. Shoulder-only, the fork tip's height is
# 0.5783 + 0.1613 cos(t) - 0.0903 sin(t): it can NEVER fall below 0.393, mid-chest, at any
# angle whatever. There was no number to find.
#
# A wrist costs nothing here. pose.apply turns any group about any point, prim.group already
# files every weapon under 'armR.gear', and _roots re-parents the wrist's own empty when the
# shoulder turns after it - so the two compose, and the angle the weapon lands at is simply
# ARM + WRIST. The arm ramps are therefore small, a haul back and a shove forward; the swing
# itself has moved into the wrist, which is where it is on a person.
#
# (The sign, since it cost two render passes: an x turn sends y' = y cos - z sin. For a point
# ABOVE the pivot a positive angle swings it forward; for a HANGING ARM, which is a point
# below it, a positive angle swings the hand BACKWARD and up. Every ramp here hangs.)
THRUST = _ramp((8, 16, 22, -22, -34, -6))    # militia: hauls back, shoves forward, rides on
SWING_ARM = _ramp((-13, 5, 21, -24, -32, -8))   # shield, ogre: the same, with more haul
# What the weapon does about the fist. Quoted as the TOTAL the frame lands on (arm + wrist),
# because that is what the picture is made of:
#   militia  -4, -6, 90, 54    at 90 the fork is dead level at BELLY height - screen (0.100,
#     0.319) to (0.627, 0.172), 0.55 of a body long, pointing where he points, and passing a
#     clear fifth of a body below the chin the old thrust ran through.
#   shield   -2, -12, 120, 62  at 120 the blade is down-right at 39 degrees and almost its
#     whole length on screen (0.949), tip at z 0.07 - a chop that stops at the grass. 144 was
#     tried first and put the tip through the floor: this sword is gripped low (z 0.236) and
#     is 0.47 long, so past about 125 there is no more room under him.
#   ogre      2, -18, 140, 70  the log runs screen (0.381, 0.705) to (0.848, 0.219), head
#     height down to the waist, 0.67 long and ENTIRELY outboard of a body that ends at 0.27 -
#     which is the whole point, since every earlier smash went through his own belly.
# The negative holds are the wind-up: the weapon tips further back while the arm hauls it
# back, so the first two frames differ in shape and not only in degree.
# The slinger is in this table for a different reason and turns about a different axis.
# His sling was NOT fighting the camera - it was fighting the pivot. The pouch sits at
# (0.515, -0.052, 0.500) and the shoulder joint is the x axis through z 0.548, so in the plane
# the shoulder turns in the pouch is 0.07 from the centre of rotation: the whole four-frame
# attack moved it 0.06 of a body, less than its own width, and what the board saw was a man
# holding a sling perfectly still. The sling has an 0.40 arm and ALL of it lies along +x, which
# an x turn cannot touch. So HIS wrist turns about y, the one axis that swings that arm, and
# his shoulder does the throw proper. It cannot do the WIND-UP: this toy's arms hang at the very
# edge of its own torso (shoulder x 0.146 against a torso half 0.175), so any backward swing puts
# the fist behind the chest in depth and all that reaches the render is a sliver of knuckle - 2
# and 14 degrees is as far back as the hand stays visible, and the wind-up is the wrist's job.
# Forward is free: at -45 the fist comes out to depth -0.20 against the torso's -0.015, a hand's
# width clear in front of him, and the whole arm is drawn. The four pouch positions, on screen:
#   (0.468, 0.532), (0.281, 0.626), (0.656, 0.348), (0.505, 0.506)
# out in front, hauled back and up past the ear, whipped down and forward, then settling.
#   35, 78, -8, 28 degrees above the fist   the pouch rides up beside the cap and whips down
#     and forward: screen (0.353, 0.628), (0.267, 0.646), (0.580, 0.286), (0.489, 0.500) - a
#     travel of 0.89 of a body across the cycle where there was 0.06. 78 is the
#     ceiling: at 93 the pouch crosses in front of his own face. The far end stops at -8 because
#     at -20 it is through the grass, and nothing in a cycle may go below z 0 (the canvas is
#     anchored at its bottom edge, so gear under the boots lifts the boots off the hex).
#   The release frames are the ones where troops.py has already straightened the cord and taken
#   the stone off it (pose.nocked), so the arm reaching its farthest forward, the cord going
#   straight and the stone leaving all happen on the SAME frame. That is what makes it read as
#   a throw instead of a wave.
# Read as TOTALS (arm + wrist), which is what the picture is made of, the six are:
#   militia  28, 6, -12, 90, 82, 54      shield  17, 1, -17, 120, 122, 62
#   ogre     21, 3, -25, 140, 142, 70    adept   -4, -16, -25, 72, 78, 44
# The hit column is the old third frame to the degree. The guard column is the new one, and it
# is deliberately NOT the rest pose: at 28, 17 and 21 the weapon is up and across, which is a
# fighting man, where 0 is a man holding a tool. The follow column passes the hit by two degrees
# on the swings (120 -> 122, 140 -> 142) and NO further: the shield's note below measures that
# past about 125 this sword is through the floor, and the ogre's log is already outboard of a
# belly it used to go through. On the thrust the follow goes the other way, 90 -> 82, because a
# thrust does not continue downwards - it continues FORWARD, and the forward is in the arm
# ramp above (-22 -> -34), which drives the fist out past the point the fork levelled at.
#
# AND THE LEAN IS IN THE SUM NOW. These used to be set so that arm + wrist alone made the
# measured picture, because the body's lean went onto every group EXCEPT the striking arm (the
# bug written up in strike() below). With the arm riding the chest the way it should, the lean
# lands on the weapon too, so a wrist left at its old number overshoots by the whole lean - and
# the first render of this change proved it: the militia's fork, which is supposed to arrive
# dead level at belly height, arrived at 104 degrees, pointing at the ground a foot in front of
# his boots. A spear thrust had become a hoe stroke. These are the old numbers minus the lean,
# so the WEAPON still lands where it was measured to land and the body is what put it there.
# The contact angles this table was built on - 90 for the militia, 120 for the shield, 140 for
# the ogre - were inherited from the four-frame cycle, and rendering the six out showed what they
# really are: at 90 the pitchfork's head is in the dirt a foot in front of his own boots, and the
# shield's blade finishes nearly straight down. They were never contact poses. They were FOLLOW
# THROUGH poses doing a contact frame's job, because the old cycle had no frame after the hit.
# With `_a4` there now is one, so the whole arc moves up a notch: `_a3` lands the weapon roughly
# level with the thing it is hitting, and `_a4` carries it on down to where the old hit used to
# be, which is where a blade that has passed through a man actually ends up.
WRIST = {'militia': _ramp((20, -7, -27, 76, 104, 55)),
         'shield': _ramp((30, 3, -30, 100, 127, 63)),
         'ogre': _ramp((34, 5, -38, 118, 149, 71)),
         'slinger': _ramp((10, -20, -42, 47, 44, 14)),
         'adept': _ramp((-6, -20, -30, 61, 72, 47)),  # MORE than all of CAST, read the note
         # the healer's crook tips the lantern OVER the man he is mending and holds it there:
         # less than the adept's 72, because a hung lantern swung past level reads as dropped
         'healer': _ramp((-6, -14, -20, 36, 44, 22))}
WRIST_AXIS = {'slinger': 'y'}
# where each fist closes, in model space: the point the weapon turns about. Measured off the
# models, not guessed - militia and shield are body.arm's x + out at body.FIST, and the ogre's
# is beasts.model_ogre's HAND_LOG, the point its forearm and its timber are both built from.
# A wrist placed anywhere else slides the weapon out of the hand that is holding it.
WRIST_AT = {'militia': (0.212, -0.046, 0.252),
            'shield': (0.214, -0.098, 0.236),
            'ogre': (0.3598, -0.1943, 0.5721),
            'slinger': (0.204, -0.052, 0.252),
            'adept': (0.320, -0.115, 0.252),     # his fist, which is also where he grips
            'healer': (0.266, -0.090, 0.252)}    # support.HEAL_FIST
# the guard's crossbow. Everyone else's attack is a limb travelling somewhere; his is a limb
# NOT travelling, and then a kick. He braces, holds dead still for a beat - that stillness is
# the whole character, the parade soldier who turns out to be the one man here who can aim -
# and on release the butt drives the muzzle up. 14 degrees is more than a real crossbow kicks,
# and it has to be: at 40 px the recoil is the only frame that says a bolt left, and the sim
# draws the bolt itself (PROJ.bolt), so the sprite's job is just to be caught in the act.
# The guard's six are the quietest on the board and that is the point: he braces (-2), settles
# into it (-6, -10) and the only thing that ever moves is the kick. Spread over six frames the
# settle now reads as a man taking aim rather than as a man standing there.
# NEGATIVE on the loose: a crossbow's muzzle KICKS UP, it does not dip. The old ramp pushed the
# prod fourteen degrees DOWN at the shot, which is a man lowering his weapon, not firing it.
#
# The three frames before it hold almost still, because a crossbow has no wind-up - the trigger
# breaks and that is all. Rather than waste them, they settle a degree or two INTO the weapon,
# so the cycle reads steady, steady, braced, BANG rather than as three copies of one picture.
AIM = _ramp((-2, 1, 3, -22, -12, -3))
# the bowman's string arm BARELY turns now. It used to swing 48 degrees about the shoulder,
# and the swing was the whole draw - which is why the draw never read. armL turns about x, so
# that 48 degrees carries the hand through y and z; by the camera's own right = 0.829 dx -
# 0.559 dy a hand pushed to -y travels RIGHT on screen, towards the bow. The draw was a shove.
# The string is now BUILT drawn instead (troops.model_bowman reads act()), the hand slides back
# along -x with it, and all this ramp has left to do is lift the elbow and drop it again.
# The string hand SNAPS BACK on the loose: the energy goes into the arrow, the fingers open and
# the hand flies back off the string. The sign here is worth stating, because the comment that
# used to sit above it had it backwards and a render settled it: on `armL`, NEGATIVE raises the
# arm forward towards the bow and POSITIVE swings it back behind the hip. Three test frames at
# -70 / 0 / +70 say so plainly.
#
# So the old +8 pointed the right way and was simply far too small - eight degrees against the
# twelve the draw itself uses, a flick. The loose is the only large motion an archer has, every
# other part of him holding dead still on purpose, so it has to be the biggest number in his
# cycle by a long way: sixty degrees off the anchor, five times the pull that preceded it.
DRAW = _ramp((-6, -12, -18, 42, 30, 6))      # bowman: the string hand pulls back and lets go
# ...while the bow hand barely moves, until the loose, when it kicks: the bow arm is what the
# stored energy goes into, and three frames of a bow standing still after the string is gone was
# the one place the six read worse than the four.
# The bow arm barely moves, and that is the point: an archer's bow hand is nailed in place and
# everything else happens around it. The old ramp swung it eleven degrees and back, which on a
# shape as long as a bow reads as the whole weapon wandering across his chest between frames.
BOW = _ramp((-9, -10, -11, -11, -10, -9))
# The slinger's shoulder keeps its two limits to the degree: +14 is as far back as the hand
# stays visible past his own chest, -45 is the throw. The guard frame puts it at +6, hand out
# where the pouch can be seen hanging, which is how a man waits with a sling.
SLING = _ramp((6, 11, 14, -45, -36, -12))  # slinger: the whirl is in his WRIST now, above
# POSITIVE, and all the way out. Both earlier numbers swung the staff the other way, and that
# way is BEHIND HIM: at -55 the lit stone grazes the hat brim, at -65 it is gone behind the cone
# altogether, so the flare peaked on the one frame where nothing of it could be seen. Swung
# forward the staff comes down level and points where the spell is going, the crystal leads it
# out into clear sky past the shoulder, and the stone is never within a hat's width of anything.
# The wind-back is small (-14) because his silhouette is already a tall cone with a stick beside
# it - the read is the stick LEAVING that silhouette, and anything spent rocking backwards first
# is spent on a frame nobody can tell from the still.
# THE SHOULDER GOES THE OTHER WAY FROM THE STAFF, and that sign is the whole repair. Seventy-
# two degrees of pure shoulder put the hand at y +0.246 - 0.09 BEHIND the back of a robe 0.158
# wide - and the elbow at +0.098, also behind, so on the drive frame the entire limb went in
# behind the body. It is team blue on a team blue torso, so there was not even an edge to see
# it by: the board got a staff growing out of the middle of his chest. Splitting the same 72 in
# half between shoulder and fist did NOT fix it, and the reason is worth keeping. A positive
# shoulder turn swings a hanging arm BACKWARD, i.e. away from the camera, so the arm projects
# down the depth axis and foreshortens: at 36 the elbow and the fist landed 0.015 apart on
# screen - the forearm had no length left to see.
# So the shoulder now turns NEGATIVE, a small -12, which swings the arm FORWARD and throws it
# across the screen: shoulder 0.121, elbow 0.297, fist 0.363, against a torso edge of 0.124 -
# three separate points in open air and a forearm with real length between them. The fist is
# then 84 degrees of wrist, more than the whole of the old swing, because it has to undo the
# shoulder's -12 as well as carry the 72. The staff still comes down level and still points
# where the spell is going; it also now points at the CAMERA as well as to the right, which is
# what makes it sweep instead of merely tilt. The cost is width - the crystal reaches screen
# 0.70 where it used to reach 0.47, and sprite.sym pays for that on both sides of every one of
# his frames. It is paid knowingly: an arm nobody can see is not a cheaper animation, it is a
# broken one.
CAST = _ramp((2, 4, 5, -12, -16, -7))    # adept: the SHOULDER, counter to the staff above
# the breath: rear back, then throw the head out ALONG the line of flight. On the old standing
# drake the +28 was the head coming down off a vertical neck; on a horizontal one the same number
# drove his face into the ground and the attack read as a crash dive.
BREATH = _ramp((-8, -22, -38, 14, 20, 3))  # drake: the head rears, then throws forward
# the colossus has no arms, so its attack is not an arm at all: the whole log moves, and it
# moves the way a slung ram really moves - it SLIDES, level, fore and aft on its ropes.
# THE PIVOT IS A METRE UNDERGROUND. Two earlier attempts turned the beam about the ridge it
# hangs from, which is where a pendulum's pivot belongs, and both were wrong, because the head
# sits far out along that arc rather than beneath it: out there a turn is mostly VERTICAL, so
# the head rose over the frame and the thing read as a catapult arm letting go. That is the one
# read this unit cannot have - rules.ts gives it no `ranged` field, so nothing would ever leave
# its hand. Rotating about a point 1 m below the ground instead makes the arc so flat that five
# degrees is a straight slide of about 0.19, level, which is exactly the motion wanted. The cost
# is that the ropes cannot come along (see beasts.model_colossus); they stay with the frame.
RAM_SWING = _ramp((-2.0, -6.0, -10.5, 9.0, 13.0, 2.5))
RAM_BODY = _ramp((2, 5, 8.5, -10, -13, 3))    # the cart hauls back with it, then lurches after
RAM_PIVOT = -1.00                        # a metre UNDERGROUND, and that is the whole trick
# a4 is the EXTREME, not a3. The first six-frame render had the hit and the follow-through two
# degrees apart on every melee troop - 90 then 82, 120 then 122, 140 then 142 - which is the
# four-frame disease all over again, two frames holding one picture. A blow does not stop where
# it lands: the weapon arrives at a3, where the sim's damage is, and the BODY keeps going
# through a4. Putting the extreme in the body rather than in the weapon is what lets the follow
# through be big without burying the blade in the ground in front of the boots.
LEAN = {'thrust': _ramp((2, -4, -10, 12, 16, 5)), 'swing': _ramp((3, -6, -13, 16, 21, 7)),
        # the draw was (2, -4, 2, 0) - four degrees of total body motion across a whole attack.
        # It was written when the arm carried the draw, and the arm no longer does (DRAW above
        # is down to a shrug, because an armL turn about x pushed the hand towards the bow, not
        # away from it). With the string carrying the pull, the BODY is what is left to carry
        # the effort: chest out and shoulders back over the two drawn frames, then thrown
        # forward on the loose and settling. Same shape as the cast, for the same reason -
        # a shot you do not lean into does not look like it cost anything.
        'draw': _ramp((-2, -5, -8, -4, -2, 0)), 'sling': _ramp((3, -5, -10, 13, 17, 5)),
        'cast': _ramp((-2, -8, -14, 9, 12, 4)), 'breathe': _ramp((-2, -5, -8, 6, 4, 2)),
        'aim': _ramp((0, -1, -3, 5, 3, 1))}   # braced: he leans into it, does not swing with it

# THE TORSO TWIST, about z at the hip, and the largest single thing six frames bought.
#
# Every angle above is a turn about x: the figure pitches forward and back. The camera note on
# walk_rock measures what that is worth - this projection puts 0.173 of a fore-and-aft move on
# screen and 0.829 of a sideways one, which is why the walk rocks instead of striding. A blow
# that is all lean has the same problem: most of the effort goes INTO the screen, where nobody
# sees it. A yaw about z does not: it swings the shoulders ACROSS the view, and almost all of it
# lands.
#
# Model space has the figure facing -y with the right arm at +x, and a positive z turn carries
# +x towards +y, so POSITIVE WINDS THE RIGHT SHOULDER BACK and negative drives it through. The
# cock frame is the extreme of the wind and the hit frame is past centre - a man does not punch
# with his arm, he punches by unwinding, and the arm arrives last. Held to -10 at the hit and
# -12 after it: the troop's base yaw is 34 degrees (YAW in toys.py), and a bigger unwind turns
# him too far face-on to read as a man fighting the enemy in front of him.
#
# The bowman gets the mirror of everybody else (+ on the loose) because his draw is left-handed
# at the string: unwinding his right shoulder would close the bow, not open it.
# Halved from what the first render used, and zero for the two braced styles. At a dozen degrees
# either side the unwind did not read as a torso unwinding, it read as the whole PIECE turning
# round between frame 2 and frame 3 - twenty-odd degrees of apparent yaw in one step, on a board
# where a troop turning round is a thing that means something else. The bowman and the guard get
# none at all: both hold their weapon in two hands across the body, which is a shape that only
# says what it is from the side, and a few degrees of yaw folds the bow into a stick.
TWIST = {'thrust': _ramp((-1, 3, 6, -6, -9, -2)), 'swing': _ramp((-2, 3, 7, -6, -9, -2)),
         'draw': _ramp((0, 0, 0, 0, 0, 0)), 'sling': _ramp((-2, 4, 7, -7, -10, -3)),
         'cast': _ramp((-1, 2, 4, -5, -6, -2)), 'breathe': _ramp((0, 0, 0, 0, 0, 0)),
         'aim': _ramp((0, 0, 0, 0, 0, 0))}

# What the LEGS do under all this. A man who hits something plants: the forward knee loads on
# the way in and the back leg pushes, and NOTHING here is allowed to leave the ground, because
# the canvas is bottom-anchored and a boot lifted off the hex is a troop floating above it.
# Both legs turn about the hip, one against the other, so the stance widens on screen without
# either foot rising: legL takes +, legR takes -.
STANCE = {'thrust': _ramp((4, 5, 8, 11, 13, 4)), 'swing': _ramp((5, 6, 10, 13, 15, 5)),
          'draw': _ramp((3, 4, 6, 5, 4, 2)), 'sling': _ramp((4, 6, 10, 13, 15, 4)),
          'cast': _ramp((2, 3, 5, 6, 7, 2)), 'breathe': _ramp((0, 0, 0, 0, 0, 0)),
          'aim': _ramp((3, 4, 5, 6, 5, 3))}

# The body lift, and it is never negative: see the floor note on the wrist angles. The figure
# rises through the wind-up, which is where the weight goes up onto the back foot, and is back
# on the ground ON the hit - dropping into a blow is what makes it land.
LIFT = {'thrust': (0.002, 0.008, 0.019, 0.0, 0.001, 0.005),
        'swing': (0.002, 0.009, 0.022, 0.0, 0.001, 0.006),
        'draw': (0.0, 0.004, 0.009, 0.002, 0.002, 0.001),
        'sling': (0.002, 0.009, 0.020, 0.0, 0.002, 0.005),
        'cast': (0.0, 0.005, 0.012, 0.001, 0.003, 0.002),
        'breathe': (0.004, 0.016, 0.034, 0.0, 0.004, 0.010),
        'aim': (0.0, 0.0, 0.002, 0.0, 0.0, 0.0)}

# the colossus is absent on purpose: it has no armR for a style to drive, and strike() takes
# it before the lookup.
STYLE = {'militia': 'thrust', 'guard': 'aim', 'shield': 'swing', 'ogre': 'swing',
         'bowman': 'draw', 'slinger': 'sling', 'adept': 'cast',
         'drake': 'breathe', 'healer': 'cast', 'breaker': 'thrust'}

# ------------------------------------------------- the frame the model is being BUILT for
# A carved part cannot bend, so a bowstring cannot be posed: a string that comes back to a man's
# jaw is a different SHAPE, not a turned one, and everything in this file turns. So the two
# shooters build themselves for one frame at a time. toys.assemble sets FRAME immediately before
# it calls the model function, the model reads it through act() below, and lays its string, its
# limbs and its missile out for that frame. Nothing else in the file knows FRAME exists, and a
# model that never calls act() is built exactly as it always was.
#
# This is the "more bones" the pre-rendered pipeline can afford: a sprite sheet does not care how
# the geometry got there, so a part may be rebuilt per frame as cheaply as it is turned.
FRAME = (None, 0)

# how far through its own action each of the four strike frames is (wind up, hold, loose,
# recover), and what the piece carries when it is not attacking at all:
#   bowman   0 at rest - a walking archer's bow is slack - up to a full draw, then PAST the brace
#            line on the loose, which is the frame that says the arrow left rather than vanished
#   guard    1 at rest: the crossbow is carried SPANNED and loaded, the way a loaded crossbow
#            is. Levelled, the string drawn back to the nut makes a V that only a crossbow
#            makes, and it holds twice the daylight of a flat string. Flat is the loose alone -
#            two frames of a different shape, which is what tells the board the bolt left
#   slinger  1 at rest: the stone lives in the pouch, and the attack is the only time it leaves
#   adept    the crystal lights on frame 2, with the hit - not on 1 with the wind-up. His crystal
#            is the moment of the spell the way a spear tip is the moment of a thrust, and
#            THRUST, SWING and SLING all land theirs on 2 as well.
# the bowman's -0.05 on the recover is not a draw, it is a PLACE: troops.model_bowman puts
# the string hand on the string whenever act() is not ~0, and at a flat 0 the hand jumped from
# the bowstring to the hip for one frame, leaving a pale blob at his waist in the middle of a
# shot. Just past the brace line it stays an arm that has let go, where the eye last saw it.
# Six now, and the extra two are spent on the part of a shot a four-frame attack could not say:
# the bowman's string comes back over THREE frames instead of starting there, which is the only
# way a draw reads as heavy, and the guard's crossbow re-spans on his last frame (1.0 again
# after the loose) so the cooldown he is about to stand through is a man who has reloaded.
ACT = {'bowman': (0.55, 0.80, 1.0, -0.16, -0.04, 0.0),
       'guard': (1.0, 1.0, 1.0, 0.0, 0.0, 1.0),
       'slinger': (1.0, 1.0, 1.0, 0.0, 0.0, 0.5),
       'adept': (0.10, 0.25, 0.55, 1.0, 0.85, 0.40),
       'healer': (0.10, 0.30, 0.60, 1.0, 0.80, 0.35),   # his lantern flares with the hit, too
       'breaker': (0.0, 0.0, 0.0, 1.0, 0.55, 0.0)}      # chips fly off the ram on the blow
ACT_REST = {'slinger': 1.0, 'guard': 1.0}
LOOSE = {'bowman', 'guard', 'slinger'}   # the three with a missile that can be out of the frame


def act(name: str) -> float:
    """How far through its attack the frame being built is: 1 at the top, 0 at rest."""
    kind, i = FRAME
    if kind != 'a':
        return ACT_REST.get(name, 0.0)
    return ACT.get(name, (0.0,) * STRIKE)[i]


def nocked(name: str) -> bool:
    """Whether the missile is still on the string: it is gone from the frame it is loosed on.

    The sim draws the projectile itself (PROJ.arrow, PROJ.bolt, PROJ.stone), so a sprite still
    holding one after the loose puts two of them on the board. The loose is frame 3 (the hit
    column) and the missile is away for 3 and 4; by 5 the guard has a fresh bolt on a re-spanned
    bow - see ACT - and the other two are back at ACT_REST, which is where their own next one
    comes from."""
    kind, i = FRAME
    return not (kind == 'a' and 3 <= i <= 4 and name in LOOSE)

AXIS = {'x': 0, 'y': 1, 'z': 2}


def joint(objs, pivot, rot):
    """Turn a group of parts about a point, by parenting them to an empty placed there."""
    bpy.ops.object.empty_add(location=pivot)
    e = bpy.context.active_object
    for o in objs:
        o.parent = e
        o.matrix_parent_inverse = e.matrix_world.inverted()
    e.rotation_euler = rot
    return e


def _roots(objs):
    """The topmost parent of each part: a joint hung on another joint, not the parts twice over."""
    out = []
    for o in objs:
        while o.parent is not None:
            o = o.parent
        if o not in out:
            out.append(o)
    return out


def _joints(name):
    return JOINTS.get(name, (HIP, SHOULDER))


def hover(i: int):
    """One frame of flight: no step at all, only the beat and what the beat carries.

    ONE beat per cycle, not the two the old drake had. At six frames two beats is three frames
    each, and three frames of anything is a flicker rather than a motion. Everything below the
    spine - the tucked feet, the head on its neck - swings a beat behind the wings, because
    nothing down there is driving: a flier in the air is a body hung off two wings.

    The body is lowest at the top of the upstroke and highest at the bottom of the down, which
    is a quarter cycle behind the wings themselves. That lag is the whole read. A body that rose
    and fell in step with the wings would look nailed to them.
    """
    t = 2 * math.pi * (i + 0.5) / WALK
    f = math.sin(t)
    hip, sh = _joints('drake')
    turns = [('wingL', WING, -HOVER * f, 'y'), ('wingR', WING, HOVER * f, 'y'),
             ('legL', DRAKE_HIP, HOVER_LEG * math.sin(t - 0.8)),
             ('legR', DRAKE_HIP, HOVER_LEG * math.sin(t - 1.1)),
             ('head', sh, math.radians(5) * math.sin(t - 1.2)),
             # and the whole piece noses up as it is lifted, down as it falls away again
             ('^', (0.0, 0.0, sh), math.radians(5) * math.sin(t + 1.4))]
    return turns, HOVER_BOB * (0.5 - 0.5 * math.sin(t))


def walk(i: int, name: str):
    """One frame of a walk cycle: the legs scissor, the arms counter-swing, the body bobs."""
    if name == 'drake':
        return hover(i)
    # half a step off the zero crossings, and the swing warped so the foot plants and holds: six
    # even samples of a plain sine would land on three mirrored pairs, i.e. three poses, not six
    t = 2 * math.pi * (i + 0.5) / WALK
    s = math.sin(t + 0.45 * math.sin(t))
    hip, sh = _joints(name)
    k = GAIT.get(name, 1.0)
    turns = [('legL', hip, SWING * k * s), ('legR', hip, -SWING * k * s),
             ('armL', sh, -ARM * k * s), ('armR', sh, ARM * k * s * 0.5)]
    # highest when the legs pass each other, lowest when they are spread: twice the step rate
    return turns, BOB.get(name, 0.020) * (1 - abs(s))


# ---------------------------------------------------------------- the rocking walk (HF_WALK=rock)
# A troop is seen 32 degrees off head-on (toys.py YAW) at 18 degrees of elevation, so a stride
# travels 85% into the screen and only 53% across it: the legs mostly lengthen and shorten, which
# is why the scissor above had to be opened to 45 degrees to be seen at all, and why it reads as a
# pair of scissors rather than a walk. A side-to-side tip is the exact opposite - 85% of it lands
# on the screen. A lathe-turned figure has no knees anyway: it rocks over its feet, as a toy does.
ROCK_ROLL = math.radians(14)   # how far the whole piece tips, over the foot it stands on
ROCK_LEG = math.radians(20)    # the step itself: under half the old scissor. Less than this and
                               # the tip carries the whole walk and the legs read as painted on.
ROCK_ARM = math.radians(13)
ROCK_HEAD = 0.25               # the share of the tip the head keeps upright against. A carved
                               # head is its own piece, so a little lag at the neck is the style;
                               # at 0.45 it stopped reading as lag and started reading as a seam.
ROCK_LAG = 0.18                # how far behind the legs the arms and head run, in cycles. Nothing
                               # on a body starts and stops at once; with every part on one phase
                               # the whole piece snaps between poses like a pair of shears, which
                               # is half of what was wrong with the cycle this replaces.
ROCK_FOOT = 0.115              # half the stance: the tip pivots on this foot, not on the
                               # midline, so the loaded sole stays planted and the other one lifts.
                               # At 0.085 the free sole cleared the ground by about four pixels at
                               # board size, which is to say it did not clear it at all.
ROCK_SKEW = 0.25               # how far the step is skewed out of a plain sine. Six frames are
                               # sampled at 30, 90, 150, 210, 270 and 330 degrees, and a plain sine
                               # is symmetric about 90, so frames 0 and 2 came out at the same leg
                               # angle and 3 and 5 likewise: six frames holding four poses. The
                               # sin(2t) term is not symmetric there, and it earns its keep twice
                               # over: it also swings the leg out fast and brings it back slow,
                               # which is what a step does and a pendulum does not. It is only
                               # applied to the first half of the cycle; the second half is that
                               # half mirrored (_rockw, D175), or one leg steps and the other pushes.
ROCK_LEAD = 0.06               # the weight shifts onto the foot slightly before the step lands,
                               # in cycles. A toy tips first and the leg follows it over.
GEAR_LAG = 0.15                # and the thing in the hand runs behind the hand, in cycles. A
                               # pitchfork is a stick of wood with its own weight: the fist turns
                               # it round and it arrives late. Without this every troop's weapon
                               # is welded to its arm, and nine weapons move as one piece. Past
                               # about a quarter cycle the lag stops reading as lag: the weapon
                               # drifts into counter-phase and looks driven rather than dragged.
GEAR_OVER = 1.8                # how much further the weapon swings than the hand that carries
                               # it. Lag alone only ever buys the weapon the difference between
                               # two samples of the ARM's curve, so at 40 px on a phone the whole
                               # of its motion was about ten degrees - true to a stick with no
                               # muscles, and too small to see. A stick hung off a moving grip is
                               # a pendulum, and a pendulum overshoots its pivot; this is that
                               # overshoot, and it is what makes the weapon read as loose.
GEAR_DRAG = {'slinger': 2.0,   # a pouch on two cords - it swings further than the fist does
             'militia': 1.75,  # he has had the fork since this morning and it is winning
             'bowman': 0.25,    # a brace, held level: a bow that waggles stops reading as aimed
             'adept': 0.06,    # was 0.9, which was the hobble: the staff swung back, bit the
             #                 # ground and he vaulted over it. The staff is a RULE now (plumb
             #                 # upright, see model_adept), and a rule that drifts six degrees a
             #                 # frame is not a rule. He is the still one of the nine
             'shield': 0.7,    # was 1.7, and the drag swung the door up over his own head on
             #                 # the back half of the cycle. A door that heavy does not whip
             'guard': 0.05,    # LEVELLED, in two hands, on parade. Everything below his belt
                               # is a parade and everything above it is frozen, and that is the
                               # joke: the legs go up to his chin and the crossbow, which is the
                               # thing actually fighting the war, does not move a hair.
             # was 2.6. With the toothbrush that was funny; with a log three times as thick the
             # drag swung the thing round until it pointed at the camera and VANISHED for a
             # frame - 1.56 of timber gone and back, which reads as a dropped frame, not as a
             # heavy weapon. Weight has to show as lag, never as a disappearance.
             'breaker': 0.0,   # a ram in TWO fists: it goes where both hands go, no lag
             'healer': 0.30,   # a crook with a lantern on it: steadied, he is carrying a light
             'ogre': 0.12}     # a log WEDGED between a fist and a shoulder. It had 0.5 of lag while it was
# floating past his ear, and the user read that correctly: a thing you carry on your shoulder does
# not swing, because your shoulder is holding it. All the weight it is allowed to show now is the
# body's own roll carrying it, which is the truth - the log is part of him for the length of a walk
HEAD_LAG = 0.30                # how far behind the body a head runs when it is too heavy for its
                               # neck, in cycles. A third of a cycle is as far as it can go and
                               # still read as late rather than as wrong: past that the head is
                               # simply out of step with the shoulders instead of trailing them.
GEAR_SWAY = 0.75               # how much of the body's tip the gear on its back does NOT take:
                               # a quiver is strapped on, so it comes round late and keeps going
FIST = 0.252                   # z of the chibi fist (body.arm), the point a held weapon turns on
GRIP = {'ogre': 0.300, 'colossus': 0.350, 'breaker': 0.522,
        # the guard's crossbow is carried at the chest now, so it swings and recoils
        # about the hands that hold it, not about the waist height a hanging fist has
        'guard': 0.400}
# Where the free (left) arm hangs from, across the body: the point its outward swing turns on
# (D173). A foot troop's shoulder is body.arm's x; the ogre's arms stand out clear of his belly.
FREE_X = {'ogre': -0.300, 'bowman': -0.150}
# The LEFT hand's gear turns about that hand when it is not hanging at FIST. The shield fist was
# raised to elbow height, behind the boss (troops.model_shield): swung about the old 0.252 the
# whole shield slid 27 mm off the hand on every other walk frame, and the audit caught it.
GRIP_L = {'shield': (-0.292, -0.131, 0.392)}


# ---------------------------------------------------------------------------- nine walks, not one
# Everything above is the walk all nine share. This is what each one does differently, and it is
# the whole of each troop's character on the board: at 40 px nobody reads a face, they read a
# silhouette moving. Numbers are multipliers on the shared walk unless the comment says otherwise,
# so a key left out means "walks like everyone else in that respect".
#
#   roll leg arm lag   multipliers on ROCK_ROLL / ROCK_LEG / ROCK_ARM / ROCK_LAG
#   head              the share of the tip the head holds itself against (ROCK_HEAD is 0.25)
#   armL armR         one arm alone, for a troop with something heavy hung on it: the arm AND
#                     whatever it holds. A troop who carries a long tool pins the arm holding it
#                     and pumps the empty one, which is how anyone walks with a rake
#   lean              degrees of constant pitch: + is nose down and eager, - is chest out
#   tilt              degrees of constant side list, towards the side the weight is on
#   swagger           degrees the shoulders yaw side to side, once a step
#   bounce            extra rise when the legs pass, in model units (the shared walk has none)
#   limp              a rise on one step of the two and not the other: + hops, - drops a hip
#   march             0 to 1: how far the stride is rectified into a forward-only kick
#   nod gawk          degrees the head pitches / yaws on its own, a third of a cycle behind the
#                     body: a head too heavy for its neck, arriving after the shoulders have
#                     stopped. This is the bobblehead, and it is the whole joke on the big two
#   swingL            the walk alone: a multiplier on the EMPTY left arm's fore-and-aft swing,
#                     for a troop whose 'arm' is small because of what the OTHER hand holds
#                     (armL also scales the idle breath; this does not)
#   freeL             degrees the EMPTY left hand opens out from the body on its back swing,
#                     on its own curve no later than one ROCK_LAG behind the legs (D173). The
#                     fore-and-aft swing alone stays inside the body's outline at this camera
#   fling             degrees the arms swing OUT sideways as well as fore and aft: an arm that
#                     cannot get past its own belly has to go round it
#   gaze peer         degrees of CONSTANT head pitch and yaw, the same in every frame. nod and
#                     gawk are the wobble; these are the attitude. At 40 px nobody sees an eye,
#                     so a troop who is not watching where he is going has to be built out of
#                     the direction of his neck. gaze is pitch, negative is chin up.
#   gearwag           degrees the thing in the LEFT hand tips on its own, about its own face: a
#                     shield is a door on a fist, and a door on a fist does not stay flat
#   stomp             like bounce but cubed - it floats high while the legs pass and slams flat
#                     when a foot lands, which is what weight sounds like with no sound
SIG = {
    # not a soldier: a farm boy who was handed a pitchfork this morning and is hurrying to a
    # place he has not thought about. He arrives nose first, arms doing far more work than the
    # short quick legs under him, and the fork - the only thing on him anyone can read at 40 px -
    # is heavy enough to be a step behind him the whole way. His arms LEAD instead of trailing
    # (lag below 1): he is pulling himself along, which is what eager looks like from the side
    'militia': dict(roll=0.7, leg=1.4, arm=1.9, armR=0.3, lag=0.75, lean=16, bounce=0.018,
                    freeL=22),
    # the only one of them enjoying this. Nothing he carries weighs anything, so he is the one
    # troop whose shoulders roll into the step instead of being dragged by it: both arms wide,
    # chest out, a little spring. The sling is one curved cord with a pouch at the end - the only
    # soft thing in the army - so it is thrown wider than the fist that holds it and comes back late
    # D152 halved the throw of the body (roll 1.6 -> 1.0, swagger 7 -> 3.5, fling 14 -> 7): at six
    # frames a second his trunk crossed 10% of his own height every step and he read as a man being
    # shaken, not one strolling. The spring is in the legs and the cord; the chest only leans into it
    'slinger': dict(roll=1.0, leg=1.25, arm=1.7, armR=0.7, head=0.0, lag=1.4, lean=-6,
                    swagger=3.5, fling=7, bounce=0.016, freeL=20),
    # one arm has a door on it. He lists towards it, and that arm does not swing at all
    # gearwag was 38 with a 0.19 disc. The disc is now 0.60 across, and the same angle threw it
    # into a flat ellipse on the tipped frames - a dropped lid, not a shield. The swing is in
    # degrees, the shield is in pixels, so tripling the shield means cutting the degrees.
    # D152: roll 1.15 -> 0.75, gearwag 14 -> 9. His head crossed 10% of his height every step,
    # the most of the nine, and 9 degrees of tip in one frame; the list (tilt) is a constant and
    # stays, it is the swinging that read as a shaken sprite
    'shield': dict(roll=0.75, leg=0.85, armL=0.12, tilt=11, lag=1.3, gearwag=9),
    # the bow stays flat - it stops reading as a bow otherwise - so his character had to go
    # somewhere else, and it went into his neck: he stalks, head thrust out ahead of his own
    # shoulders and jabbing forward once a step. A chicken that has been handed a bow
    # roll is nearly off, and it is the bow that turns it off: a body roll swings the x-z plane the
    # bow lives in towards edge-on, the daylight between stave and string shuts, and for a third of
    # the cycle he was carrying a plank again. He is a stalking hunter; not rocking suits him.
    # D152: nod 8 -> 4 and gawk 16 -> 8. The jab is still there, but at 16 degrees of yaw a step
    # the whole head swapped sides between two frames (9.4 degrees of tip per frame, the most of
    # the nine) and on the board it was a twitch, not a peck
    # D173: roll 0.25 -> 0.55 with the empty hand's new swing. The hand alone tipped his outline
    # 1 degree more a frame (5.7 -> 6.7); a little more body roll leans against it (5.8), the head
    # sways less (4.1 -> 3.6 %H), and the daylight in the bow shuts by at most 6% of itself
    'bowman': dict(roll=0.55, leg=0.95, arm=0.3, swingL=4.5, head=0.95, bounce=0.011,
                   lean=18, nod=4, gawk=8, freeL=12),
    # nod was 18 and it ate him: head-down under a 42 degree camera turns the cap inside out, you
    # get the crown instead of the face, and for three of the six frames he had no face at all. The
    # peck has to go FORWARD, not DOWN - so most of it now sits in gawk (yaw, which keeps the brow
    # pointing at the camera) and lean (the constant stoop), with nod only ticking the beat
    # THE STILL ONE. Every other troop here is built out of something that moves - the ogre's
    # whole body, the slinger's pouch, the guard's knees. With eight of them jittering, the way
    # to make the ninth stand out is to take the movement AWAY: short steps (leg 0.55), arms
    # that barely leave his sides (arm 0.35), half the usual side-to-side (roll 0.55), no bounce,
    # no limp, no stoop. He is the longest range and the slowest shot on the board, and both of
    # those say the same thing - there is still time. Nothing about him should look hurried.
    # What is left moving is the HAT: gawk and nod are a third of a cycle behind the shoulders,
    # so a hat taller than its owner keeps swinging after the owner has stopped. That half-beat
    # is his entire allowance of life, and it is enough precisely because nothing else moves.
    # gaze is POSITIVE here, which is chin DOWN: he is watching the crystal in his own hand, not
    # the enemy. The ogre does not look where he is going because he has not noticed the war;
    # this one does not look because he does not need to - he fires at three hexes and the
    # question is settled before it is asked.
    # peer stays 0 on purpose. The orb is ABOVE his head on a plumb staff, so there is nothing
    # down at his hand to turn towards, and a head yawed off the camera at 40 px just loses the
    # face. gaze alone carries it: chin down, eyes on nothing in particular, the one man here
    # who is not looking at the enemy.
    'adept': dict(leg=0.55, arm=0.35, swingL=2.6, roll=0.55, lag=1.0, gawk=9, nod=5, gaze=12,
                  freeL=12),
    # the healer is the one man on the board walking TOWARDS the wounded: a quick, careful
    # step, the box on his back keeping his shoulders square (small roll), the lantern held
    # steady out front, and the free arm swinging wide to balance the load behind him. roll 0.4,
    # not 0.5: until D253 his gawk turned the whole piece and happened to cancel part of the
    # roll's tilt; with the head turning alone, 0.5 rocked the silhouette's axis 6.3 degrees
    # between walk frames
    'healer': dict(roll=0.4, leg=1.05, arm=0.35, swingL=3.4, lag=0.9, bounce=0.012, lean=8,
                   nod=4, gawk=6, freeL=14),
    # on parade, alone, for an audience of nobody: knees up, chest out, head bolted on
    # the kick had to come UP (1.3 -> 1.75) and the arms had to come DOWN (1.55 -> 0.1). The
    # goose step was being paid for twice, once in the legs and once in two arms swinging along
    # with them, and two swinging arms are what every other troop here does - so the march read
    # as an ordinary walk taken slightly too seriously. A goose step is a contrast: the knee
    # goes to the chin, and NOTHING above the belt admits it. Both hands are on a levelled
    # crossbow now, so holding them still is also simply true.
    'guard': dict(roll=0.6, leg=1.75, arm=0.1, head=0.9, lean=-12, march=1.0, bounce=0.016),
    # too heavy to lift a leg far and too heavy to stop once it leans - and the head is a
    # separate problem from the body: it is still going when the shoulders have arrived
    # armR pins the log arm. It was swinging with the other one, and an arm swinging about x
    # tips a log that points backwards straight through the whole range the camera can show:
    # 60 degrees on screen in the forward frames, flat and foreshortened to a stub in the back
    # ones. Six frames, six different weapons. The free arm still swings - it has to, it is the
    # only thing on him that is walking - and the log keeps its wobble from GEAR_DRAG instead,
    # which is lag, not a new pose. swagger and fling came down for the same reason: both turn
    # the shoulder the log is bolted to, and the log is 1.4 long, so a shoulder's 11 degrees is
    # a hand's width at the far end.
    # peer/gaze: he is looking off to one side and slightly up, every frame, for ever. This is
    # the whole unit - nobody has told him there is a war on, and he is a tool, not a soldier.
    # It cost two numbers and it is worth more than anything else on him.
    # HEAVY, round 2. "Lumbering" was being spent on the wrong knobs: leg was 0.7, a middling
    # stride, and stomp 0.030, a tap. Heavy is not a big stride - a big stride is a stroll. Heavy
    # is a SHORT stride (leg 0.55: the legs barely clear each other, because lifting them is work),
    # a body thrown from foot to foot (roll stays 1.6 but over a stance widened in the model -
    # 2.05 was tried and he capsized: past about 1.7 the whole figure reads as falling over, not
    # as walking, and a troop who looks like he is toppling is a bug, not a character),
    # a hip that drops on the loaded side instead of hopping (limp +0.022 -> -0.030), and a float
    # that ends in a slam (stomp 0.030 -> 0.062, and stomp is cubed, so it is nearly all slam).
    # D152, round 3: roll 1.6 -> 1.1, nod 22 -> 12, stomp 0.062 -> 0.035. At the board's six frames
    # a second the slam was a 16% hop of his whole height and the nod threw his head 8 degrees a
    # frame: on a phone it read as the sprite shaking. Weight is still the short stride and the
    # foot-to-foot list; it just no longer jumps out of its own outline to say so
    'ogre': dict(roll=1.1, leg=0.62, arm=0.5, swingL=3.0, armR=0.06, lag=1.9, limp=-0.030, lean=-4,
                 swagger=4, nod=12, gawk=15, fling=11, stomp=0.035, peer=30, gaze=-12, freeL=18),
    # IT IS NOT A BODY. roll 2.8 and the rest were a stone giant falling from side to side, and
    # that read was right for a giant - which is why the ogre's hard rule (roll never over 1.7,
    # or the figure reads as toppling rather than walking) was deliberately not applied here.
    # A cart does not topple. All it may do is rock a little in its ruts and clunk over the
    # lugs; the weight is in the SILHOUETTE changing every frame, not in any amplitude.
    # the ogre's hulk without the ogre's joke: same weight-in-the-gap list, but his head does not
    # bob on its own - a man with a ram in both hands is looking where it is going. armR is the
    # whole two-handed carry (both arms live in it, see support.model_breaker), so it barely
    # swings: the ram is the steadiest thing on him. roll 0.45, not the ogre's 1.1: the ram lies
    # level across his whole front, so it tips on screen by exactly his roll, and at 1.0 (14 x
    # 0.70 GAIT = +-9.8 deg) the silhouette's axis jumped 9.9 deg between walk frames and the head
    # swept 6.6% of H going away; 0.70 still gave 8.1 deg. The weight is in stomp and lag instead.
    # nod and gawk turn the head alone since D253; before that they came after the lean and
    # pitched the whole piece, ram and all, about his neck - 7.4 deg of axis between walk frames
    'breaker': dict(roll=0.45, leg=0.66, arm=0.5, armR=0.25, lag=1.4, lean=6, swagger=2,
                    nod=5, gawk=4, stomp=0.030),
    'colossus': dict(roll=0.22, leg=0.0, arm=0.0, lag=1.0, bounce=0.016),
}


def _sig(name, key, default=1.0):
    return SIG.get(name, {}).get(key, default)


def _rockw(t: float) -> float:
    """The step's own curve: a sine that leaves the ground quickly and comes back slowly.

    BOTH HALVES ARE THE SAME STEP (D175). The skew term, sin(2t), is not half-wave symmetric:
    sin(2(t + pi)) = sin(2t), so the curve's second half was its first half played BACKWARDS and
    upside down. Every part hung on it with a minus sign got the reversed one: legL stepped out
    fast and came back slow, legR (-s) crept forward and SHOVED back - a foot pushing a scooter,
    on all nine, and the tip and the bounce were lopsided the same way (the piece fell onto one
    foot and eased onto the other). Now the second half is the first one mirrored, so
    w(t + pi) = -w(t): -s is exactly the other leg half a cycle later, and the left step and the
    right step are one step. The six frames still hold six poses (30/90/150 give three values,
    210/270/330 their negatives), and the jump round the loop's seam fell from 1.14 to 0.80.
    """
    u = t % (2 * math.pi)
    if u >= math.pi:
        return -_rockw(u - math.pi)
    return (math.sin(u) + ROCK_SKEW * math.sin(2 * u)) / (1 + ROCK_SKEW)


def walk_rock(i: int, name: str):
    """One frame of a walk a carved piece can actually do: it tips over its feet and steps small.

    The shared machinery is the same for all nine; SIG is what makes each of them itself.
    """
    if name == 'drake':
        return hover(i)

    def q(key, default=1.0):
        return _sig(name, key, default)

    t = 2 * math.pi * (i + 0.5) / WALK
    s = _rockw(t)
    sl = _rockw(t - 2 * math.pi * ROCK_LAG * q('lag'))
    hip, sh = _joints(name)
    k = GAIT.get(name, 1.0)
    leg, arm = ROCK_LEG * k * q('leg'), ROCK_ARM * k * q('arm')
    roll = ROCK_ROLL * k * q('roll') * _rockw(t + 2 * math.pi * ROCK_LEAD)
    # the gear goes first, so its joint ends up hung UNDER the arm's: what it is given is its
    # own swing, late (GEAR_LAG) and wider than the grip's (GEAR_OVER), measured against where
    # the arm already is. The quiver on the back drags against the tip the same way.
    sg = _rockw(t - 2 * math.pi * (ROCK_LAG * q('lag') + GEAR_LAG))
    rg = _rockw(t + 2 * math.pi * (ROCK_LEAD - GEAR_LAG))
    drag = GEAR_DRAG.get(name, 1.0) * arm * (GEAR_OVER * sg - sl)
    grip = GRIP.get(name, FIST)
    # a march rectifies the stride: at m = 1 each leg kicks forward on its half of the cycle and
    # hangs straight the rest, which is a goose step, and a goose step is what a toy soldier is
    m = q('march', 0.0)
    gripL = GRIP_L.get(name, grip)
    # the EMPTY hand (D173) runs on its own curve: never more than one ROCK_LAG behind the legs,
    # however late the rest of the body is, so it stays the counter-swing to the leg under it
    free = q('freeL', 0.0)
    sf = _rockw(t - 2 * math.pi * ROCK_LAG * min(q('lag'), 1.0)) if free else sl
    turns = [('armL.gear', gripL, -drag), ('armR.gear', grip, drag * 0.6 * q('armR')),
             ('body.gear', sh, GEAR_SWAY * (ROCK_ROLL * k * q('roll') * rg - roll), 'y'),
             ('legL', hip, leg * (s + m * abs(s))), ('legR', hip, leg * (-s + m * abs(s))),
             ('armL', sh, -arm * sf * q('armL') * q('swingL')), ('armR', sh, arm * sl * 0.6 * q('armR')),
             ('head', sh, -q('head', ROCK_HEAD) * roll, 'y')]
    if free:
        # ...and it opens OUT from the body as it swings back. A hand swinging fore and aft at
        # this camera travels mostly into the screen (STYLE.md: a move along y lands 0.56 across,
        # one along x lands 0.83), and the arm hangs at the very edge of the coat: forward it
        # crosses the chest skin-on-cloth, back it goes behind the hip, and the outline of the
        # piece never changes - the player read that as an arm that does not move. Out to the
        # side on the back half (0 at the front of the swing, all of it at the back), turned
        # about the SHOULDER rather than the spine so the sleeve does not shrug, the hand leaves
        # the body's outline once a step - from the front, and from behind as well, where the
        # free arm is the far one and used to vanish entirely.
        out = math.radians(free) * (1 - sf) / 2
        turns.append(('armL', (FREE_X.get(name, -0.146), 0.0, sh), out, 'y'))
    if name == 'colossus':
        # the one piece here with no legs, so every leg and arm turn above it quietly finds no
        # group and does nothing (apply() skips an empty match). What it has instead is two
        # axles turning a whole sixth of a revolution per frame, which closes the six frame loop
        # exactly and - against FIVE lugs on each tread - never repeats a silhouette inside it.
        # The chassis pitches three degrees over the ruts, about the ground rather than a waist,
        # and the ram nods a beat behind the chassis: that lag is the only thing saying the beam
        # is slung in the shed instead of bolted to it.
        spin = 2 * math.pi * i / WALK
        turns += [('wheelF', (0.0, -0.26, 0.30), spin), ('wheelR', (0.0, 0.26, 0.30), spin),
                  ('ram', (0.0, 0.0, RAM_PIVOT), math.radians(1.1) * sl),
                  ('^', 0.0, math.radians(3.0) * s)]
    # the head on its own curve, a third of a cycle behind everything below it. These go on AFTER
    # the head's counter-roll above, so they nest over it: pitch first, then the yaw it looks
    # round with. Nothing here lifts the piece, so nothing here can float it off the hex.
    # ...and BEFORE every '^' (D253). A '^' hangs the whole assembly on one empty, and a turn
    # after it finds that empty through _roots - so a nod that came after the lean pitched the
    # whole piece about its neck, and the ogre's peer, meant as a head turned 30 degrees off his
    # path, turned all of him 30 degrees off his still the moment he walked.
    sh_lag = _rockw(t - 2 * math.pi * (ROCK_LAG * q('lag') + HEAD_LAG))
    if q('nod', 0.0):
        turns.append(('head', sh, math.radians(q('nod', 0.0)) * sh_lag))
    if q('gawk', 0.0):
        turns.append(('head', sh, math.radians(q('gawk', 0.0)) * sh_lag, 'z'))
    # a head that is not pointed where the feet are going. nod/gawk are the wobble; these two are
    # the attitude, and they do not move across the cycle at all. At 40 px nobody sees an eye -
    # what reads is the DIRECTION OF THE NECK, so a troop who is not paying attention has to be
    # built out of a constant turn, not out of a look. 'gaze' is pitch, negative is chin up.
    if q('gaze', 0.0):
        turns.append(('head', sh, math.radians(q('gaze', 0.0))))
    if q('peer', 0.0):
        turns.append(('head', sh, math.radians(q('peer', 0.0)), 'z'))
    # a constant pitch and a yaw that rolls the shoulders, both over the limbs and under the tip
    if q('lean', 0.0):
        # about the soles, not the waist: a figure that leans from the hip leaves its feet behind
        turns.append(('^', 0.0, math.radians(q('lean', 0.0))))
    if q('swagger', 0.0):
        turns.append(('^', hip, math.radians(q('swagger', 0.0)) * sl, 'z'))
    # arms that cannot pass a belly go round it: an outward swing about y, on the ROLL's curve,
    # so the arm on the side the weight falls to is the one thrown wide
    if q('gearwag', 0.0):
        # on the lagged gear curve, about y: the face of the shield swings edge-on and back, so a
        # troop who is all shield reads as all shield even when his arm is bolted down
        turns.append(('armL.gear', gripL, math.radians(q('gearwag', 0.0)) * sg, 'y'))
    if q('fling', 0.0):
        f = math.radians(q('fling', 0.0)) * _rockw(t + 2 * math.pi * ROCK_LEAD)
        turns += [('armL', sh, -f, 'y'), ('armR', sh, -f, 'y')]
    # the tip goes on last, over everything the limbs are already hung on, and it turns about the
    # sole that carries the weight: a toy rocks on a foot, it does not pivot in mid-air. The piece
    # rises over that foot on its own, which is the bob - nothing has to be lifted by hand.
    # the stance scales with the model: a colossus does not stand on a boy's footprint, and its
    # hip height is the only measure of its size this file keeps
    foot = ROCK_FOOT * (hip / HIP) * (1 if roll >= 0 else -1)
    # ...and it turns about the BELLY, not about the ground. A tip about the sole swings the whole
    # figure one way: every part at height z moves z*sin(roll), so at the ogre's 16 degrees his
    # head went a third of a tile sideways and the piece visibly walked off the hex it is standing
    # on, while the coordinate underneath it went straight. About the belly the top goes one way
    # and the feet the other - the ANGLE, which is the whole of what reads as a rock at 40 px, is
    # untouched, and the piece as a whole stays over its own coordinate.
    turns.append(('^', (foot, 0.0, (hip + sh) / 2), roll + math.radians(q('tilt', 0.0)), 'y'))
    # bounce rises twice a step, where the legs pass; limp rises on ONE step of the two and not
    # the other, which is the difference between a walk and a hobble. Its sign picks which step,
    # not which way: a lift that went negative would push the soles through the board.
    limp = q('limp', 0.0)
    hitch = abs(limp) * max(s if limp >= 0 else -s, 0.0)
    # a stomp is a bounce with the curve cubed: it hangs at the top while the legs pass and comes
    # down hard on the stride, where a bounce would still be halfway
    return turns, q('bounce', 0.0) * (1 - abs(s)) + q('stomp', 0.0) * (1 - abs(s)) ** 3 + hitch


def strike(i: int, name: str):
    """One frame of an attack, in whichever of the six styles this troop was carved for."""
    if name == 'colossus':
        # no arms, no shoulder, no lean from a hip - the machine does not have one. The log
        # slides fore and aft (RAM_PIVOT is underground, so the turn is a slide) and the cart
        # pitches about the ground under it, and that is the entire attack. The carriage top was
        # left empty for exactly this: a mantlet across the front would be in the way of it.
        return [('ram', (0.0, 0.0, RAM_PIVOT), RAM_SWING[i]),
                ('^', 0.0, RAM_BODY[i])], 0.0
    hip, sh = _joints(name)
    style = STYLE.get(name, 'thrust')
    turns = []
    if name in WRIST:
        # THE WRIST GOES FIRST. pose.apply hangs this group on an empty at the fist; the
        # shoulder turn that follows collects that empty through _roots and carries hand and
        # weapon together, so the weapon ends up at arm + wrist and never leaves the fist.
        t = ('armR.gear', WRIST_AT[name], WRIST[name][i])
        turns.append(t + (WRIST_AXIS[name],) if name in WRIST_AXIS else t)
    if style == 'thrust':
        turns.append(('armR', sh, THRUST[i]))
    elif style == 'swing':
        turns.append(('armR', sh, SWING_ARM[i]))
    elif style == 'draw':
        turns += [('armL', sh, DRAW[i]), ('armR', sh, BOW[i])]
    elif style == 'sling':
        turns.append(('armR', sh, SLING[i]))
    elif style == 'cast':
        turns.append(('armR', sh, CAST[i]))
    elif style == 'aim':
        # BOTH arms, on the same curve. The crossbow hangs off armR, and the left hand is out
        # on its fore-end; let armR move alone and the stock walks out of the hand holding it.
        turns += [('armR', sh, AIM[i]), ('armL', sh, AIM[i])]
    elif style == 'breathe':
        # no arms to swing: the head is the weapon, and the wings flare with the breath
        turns += [('head', sh, BREATH[i]),
                 ('wingL', WING, -abs(BREATH[i]) * 0.7, 'y'),
                 ('wingR', WING, abs(BREATH[i]) * 0.7, 'y')]
    # ---- and now the body behind it, which is where the force in a blow actually comes from.
    #
    # This used to be the last two lines of the function and it had the thing backwards. The
    # lean went onto 'body', 'head' and 'armL' - every group EXCEPT the one doing the hitting.
    # So the torso pitched fourteen degrees forward while the striking arm stayed where the
    # shoulder ramp had put it, which does not add fourteen degrees to the blow, it SUBTRACTS
    # them: relative to a body that has moved on, the weapon has swung fourteen degrees less
    # far. The hardest-working curve in the file was being paid to weaken the punch.
    #
    # armR is in the list now. It is emitted AFTER the arm turns on purpose, so _roots picks up
    # the shoulder empty (and the wrist empty hanging under it) and the whole limb travels with
    # the chest, the weapon keeping every angle measured for it above and gaining the lean on
    # top. The legs are not in the list: they take the stance below instead and keep their feet.
    lean, tw, st = LEAN[style][i], TWIST[style][i], STANCE[style][i]
    if style == 'breathe':
        # the drake has no feet on the ground to leave behind - he is in the air, so the whole
        # animal pitches, head, wings, posed empties and all.
        turns.append(('^', hip, lean))
    else:
        upper = ['body', 'head', 'armL', 'armR']
        turns += [(g, hip, lean) for g in upper]
        turns += [(g, hip, tw, 'z') for g in upper]
        # one leg forward, one back, about the same hip and by the same amount, so the stance
        # opens on screen without either boot leaving the hex (see the floor note above).
        turns += [('legL', hip, st), ('legR', hip, -st)]
    return turns, LIFT[style][i]


# ------------------------------------------------------------- standing still (the 'i' cycle)
# How far a waiting piece tips, and how far its arms hang behind the tip. A third of the walk's,
# and over the same foot by the same argument: the rock's comment above measures that a tip to the
# side lands 85% of itself on this camera while a move fore and aft lands 15%, so if a standing
# figure is to move at all at 40 px, it moves SIDEWAYS. A third is the number because the still is
# the middle of the breath: the board plays still, i0, still, i1 (unitView.ts idleTag), so what
# the eye sees between two drawn poses is two thirds of a walk's tip, in four beats over two
# seconds instead of six frames over one. At a half it read as a man losing his balance.
IDLE_ROLL = ROCK_ROLL / 3
IDLE_ARM = ROCK_ARM / 3


def breathe(i: int, name: str):
    """One frame of standing still: the weight settles over one foot, then over the other.

    A troop waiting for the wave used to BE the still frame, with a sway of under a degree laid
    over it in the view. At board size that is not a sway, it is a shelf of ornaments - the one
    complaint this cycle exists to answer. Two frames are enough because the still is the pose
    between them: the board returns to it every other beat, so the piece is never caught halfway
    between two drawn views, and the whole cycle costs 36 frames of atlas rather than 108.

    Nothing new is invented here. It is walk_rock's own tip, a third of the size, about the same
    belly pivot over the same loaded sole, with the head keeping its ROCK_HEAD of upright against
    it and the arms hanging a beat behind. What it must NOT carry is any of SIG's constant
    attitude (lean, gaze, peer, tilt): those live in the walk, the still has none of them, and a
    standing piece that picked them up would snap into a new posture the moment it stopped.

    The drake has no feet to stand on. His wait is the slow half of his own beat instead - wings
    high, wings low - which is the only thing he ever does.
    """
    if name == 'drake':
        f = 1.0 if i == 0 else -1.0
        _, sh = _joints('drake')
        return [('wingL', WING, -HOVER * 0.55 * f, 'y'), ('wingR', WING, HOVER * 0.55 * f, 'y'),
                ('head', sh, math.radians(4) * -f),
                ('^', (0.0, 0.0, sh), math.radians(3) * f)], HOVER_BOB * (0.5 - 0.35 * f)

    def q(key, default=1.0):
        return _sig(name, key, default)

    f = 1.0 if i == 0 else -1.0
    hip, sh = _joints(name)
    k = GAIT.get(name, 1.0)
    roll = IDLE_ROLL * k * q('roll') * f
    arm = IDLE_ARM * k * q('arm')
    # the arms lag the tip by half a beat, which at two frames is the other frame: they hang the
    # way the weight has just come FROM. Without it both arms swing with the body and the piece
    # reads as one carved block rocking, which is what the still already was.
    turns = [('armL', sh, arm * f * q('armL')), ('armR', sh, -arm * f * 0.6 * q('armR')),
             ('head', sh, -q('head', ROCK_HEAD) * roll, 'y')]
    if name == 'colossus':
        # a cart does not shift its weight: it settles in its ruts. The wheels stand still (a
        # wheel that turned while the machine waited would be the one thing on the board that
        # says it is moving when it is not) and only the chassis and the slung ram breathe.
        turns += [('ram', (0.0, 0.0, RAM_PIVOT), math.radians(0.8) * f),
                  ('^', 0.0, math.radians(1.2) * f)]
    foot = ROCK_FOOT * (hip / HIP) * (1 if roll >= 0 else -1)
    turns.append(('^', (foot, 0.0, (hip + sh) / 2), roll, 'y'))
    return turns, 0.0


def swivel(i: int, name: str):
    """One frame of a turn: the same standing pose, only swung towards the camera.

    A troop sprite faces right and the board mirrors it to face left, so a turn used to be a
    horizontal squash through nothing - a sheet of paper flipping. These are the two views in
    between: head-on (i = 0) and half way round (i = 1), the second of which the board mirrors
    for the other half of the swing. The pose is the still's, because a turn lasts a sixth of a
    second and the legs have nowhere to go in it.
    """
    return [], 0.0


# how far past upright the piece has gone over in each frame of the topple. Negative is
# backwards here (positive is forward, as for a limb), and the last one is a few degrees past
# flat: a struck toy does not crumple into a heap, it goes over on its heels and settles.
FALL_TILT = _ramp((-36, -72, -96))
DIVE = _ramp((-14, -26, -34))    # the drake's own fall: a shallow nose-over and a roll onto the
ROLL = _ramp((10, 62, 128))      # back, instead of the heel-pivot the standing pieces use


def fall(i: int, name: str):
    """One frame of a death: the whole carved piece tips over backwards on its heels.

    The old death was the still sprite spun in the picture plane - the piece stayed its standing
    self and the picture rotated, which is the sheet of paper again. Turning the model instead
    gives the foreshortening a real topple has: the figure shortens as it goes over, the face
    turns up at the sky, and the soles come towards us.

    Nothing bends and nothing splays: one group holding every part, one pivot at the heels.
    toys.py lifts whatever ends up under the board back onto it.

    The drake is the exception, because he has no heels down there to go over. He is shot out of
    the sky instead: a shallow nose-over and a ROLL, and the roll is what sells it. Pitched alone
    he ended the cycle stood on his nose with both wings spread, which reads as a landing rather
    than a death; rolled onto his back the wings go under him and the pale belly comes up, which
    is the one thing nothing alive on this board ever shows.
    """
    if name == 'drake':
        return [('*', (0.0, -0.10, 0.62), DIVE[i]),
                ('*', (0.0, -0.10, 0.62), ROLL[i], 'y')], 0.0
    return [('*', (0.0, HEEL.get(name, 0.076), 0.0), FALL_TILT[i])], 0.0


# how much of a model's own yaw each turn frame keeps: 0 is dead front, 1 is the still
TURN_YAW = (0.0, 0.5)

# The cycles seen from BEHIND (D132). Every troop is drawn once, three-quarter from the front, and
# the board mirrors it for left and right - so a piece marching UP the board, away from the camera,
# used to be drawn walking towards us. Yaw 0 is dead front and a troop's own yaw turns it towards
# one side. The back view is drawn at 180 + yaw: walking up and to the LEFT, the other way from
# every front frame, and the board gives it the opposite mirror sign (unitView.ts / guardView.ts
# fx, D168). 180 - yaw (D132-D167) kept the front's sideways component, and from behind that put
# the weapon hand on the TRAILING side: the bowman walked up-right aiming his arrow back down-left,
# the sling swung out behind, the sword trailed. Turned the other way the hand that holds the
# weapon leads, which is what a piece marching on its enemy has to show.
BACK = {'u', 'b'}


def stand(i: int, name: str):
    """The still pose as a one-frame cycle: the back view of a piece that is not walking."""
    return [], 0.0

# The ROCKING walk is the one the game ships. The scissor above is kept because its comment is
# the argument for the rock - a stride at this camera travels 85% into the screen and only 53%
# across it, so a scissor has to open to 45 degrees to be seen at all and then reads as a pair of
# scissors rather than a walk, while a side-to-side tip lands 85% on screen. HF_WALK=scissor puts
# the old one back for a side-by-side.
CYCLES = {'w': (walk_rock, WALK), 'a': (strike, STRIKE), 't': (swivel, TURN),
          'd': (fall, FALL), 'i': (breathe, IDLE),
          'u': (walk_rock, WALK), 'b': (stand, 1)}
if os.environ.get('HF_WALK') == 'scissor':
    CYCLES['w'] = (walk, WALK)

# ------------------------------------------------- a barracks' door swinging open (D145)
# Not a pose of the body: builds._door hangs its leaf on a hinge and reads the angle off FRAME,
# the way the shooters read act(). Frame i of `barracks1@o` is the door DOOR_DEG[i] degrees out;
# the closed door is the still itself, so the cycle carries only the open steps. The board draws
# them as patches over the still (src/view/bldDoor.ts), so a frame costs only the door's own box.
DOOR_DEG = (32, 64, 96)


def door_deg() -> float:
    """How far out the barracks door being built swings, degrees: 0 but in a door frame."""
    kind, i = FRAME
    return float(DOOR_DEG[i]) if kind == 'o' else 0.0


def ajar(i: int, name: str):
    """A door or cart frame moves nothing but the door or the cart, which the model builds
    already swung."""
    return [], 0.0


CYCLES['o'] = (ajar, len(DOOR_DEG))

# ------------------------------------------------- a mine's cart tipping as it pays (D146)
# The same kind of cycle: builds.model_mine hangs the tub on its right-hand rail and turns it by
# CART_DEG[i] in frame i of `mine@p`; the still is the cart standing level.
CART_DEG = (14, 28, 42)


def cart_deg() -> float:
    """How far over the mine's cart being built is tipped, degrees: 0 but in a pay frame."""
    kind, i = FRAME
    return float(CART_DEG[i]) if kind == 'p' else 0.0


CYCLES['p'] = (ajar, len(CART_DEG))


def turn_now(name: str, gname: str) -> float:
    """The angle group `gname` is turned by (about x) in the frame being built, 0 in the still.

    For a part that cannot ride on a group's joint because it STRETCHES between that group and
    the rest: the colossus' ropes hang from the fixed ridge and tie onto the sliding ram, so
    their lower end has to be put where the ram's joint is about to carry the beam."""
    kind, i = FRAME
    if kind not in CYCLES:
        return 0.0
    turns, _ = CYCLES[kind][0](i, name)
    return sum(t[2] for t in turns if t[0] == gname and (len(t) < 4 or t[3] == 'x'))


def yaw_deg(kind, i: int, base: float) -> float:
    """How far frame i of a cycle is turned about the vertical, in degrees.

    The still's own yaw is the baseline. Only the turn shortens it (TURN_YAW), and only the back
    cycles reflect it, which is what turns the piece away from the camera.
    """
    if kind in BACK:
        return 180.0 + base
    return base * (TURN_YAW[i] if kind == 't' else 1.0)


def apply(groups: dict, kind: str, i: int, name: str = 'militia') -> float:
    """Pose the tagged groups for frame i of a cycle; returns how far the body lifts."""
    turns, lift = CYCLES[kind][0](i, name)
    for turn in turns:
        gname, z, angle = turn[0], turn[1], turn[2]
        axis = AXIS[turn[3]] if len(turn) > 3 else 0
        # a pivot is a height on the model's axis, or a whole point where a joint sits off it
        # (the heels a dying piece goes over on); '*' turns every part as one carved whole
        at = tuple(z) if isinstance(z, (tuple, list)) else (0.0, 0.0, z)
        if gname == '^':
            # every part that is not already hung on a joint, plus the joints themselves:
            # one more empty over the whole assembly, so a tip carries the posed limbs
            objs = [o for o in bpy.context.scene.objects if o.parent is None]
        elif gname == '*':
            objs = [o for g in groups.values() for o in g]
        else:
            # a group name takes its sub-groups with it: 'armR' is the arm AND the weapon in its
            # hand, unless an earlier turn in this frame has already hung the weapon on a joint
            objs = [o for g, parts in groups.items()
                    if g == gname or g.startswith(gname + '.') for o in parts]
        if objs:
            objs = _roots(objs)
            rot = [0.0, 0.0, 0.0]
            rot[axis] = angle
            joint(objs, at, tuple(rot))
    return lift
