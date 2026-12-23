"""Interface icons: the ten troops, belonging to nobody (`rw_card_0` ... `rw_card_9`).

The models are the board's own (troops.py, beasts.py, support.py), turned and seen as they stand
on the board; only the paint differs. Where a side's colour would be there is green cloth
(NEUTRAL, the hood of the player's own portrait), and the light is the icons' warm room. Change a troop there and render this again.
"""
import os

import pose
import troops
from iconkit import icon, paints

NEUTRAL = os.environ.get('HF_NEUTRAL', '#7a8f3e')
# iconList.ts, TROOPS: the order is what saves and rewards count by
ORDER = ('militia', 'slinger', 'shield', 'bowman', 'healer', 'ogre', 'adept', 'breaker', 'colossus', 'drake')


def _troop(name):
    def build():
        paints(NEUTRAL)
        pose.FRAME = (None, 0)
        troops.MODELS[name]()
    return build


# the drake is all wing, and on the board's own yaw both are edge-on: here it climbs away to the right
SEEN = {'drake': (30, 125)}
for _i, _n in enumerate(ORDER):
    _e, _t = SEEN.get(_n, (18, troops.YAW.get(_n, 0)))
    icon(f'rw_card_{_i}', elev=_e, turn=_t)(_troop(_n))
