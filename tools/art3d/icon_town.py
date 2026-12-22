"""Icons: the town's four buildings, large (`bld_*`) and as stats (`st_tower`, `st_barracks`), and
the player's portrait."""
from iconkit import at, icon
from iconplaces import castle, hexbase, longhouse, mine, oak_tree, pine, rock, tuft, watchtower
from iconfolk import portrait

SEEN = {'elev': 24}


@icon('bld_castle', 'hero', **SEEN)
def bld_castle():
    hexbase(1.10, path=[(0.06, -0.895, 0.17), (0.06, -0.76, 0.15), (-0.04, -0.60, 0.13), (-0.15, -0.38, 0.13)])
    with at((0, 0.06, 0), (0, 0, -20)):
        castle()
    pine(-0.90, 0.10, 0.62)
    pine(0.93, 0.02, 0.50)
    oak_tree(0.60, -0.62, 0.42)
    for x, y in ((-0.45, -0.75), (0.32, -0.86), (-0.70, -0.45)):
        tuft(x, y)


@icon('bld_mine', 'hero', **SEEN)
def bld_mine():
    hexbase(1.10, path=[(-0.14, -0.895, 0.30), (-0.10, -0.6, 0.33), (0, -0.2, 0.40)])
    with at((0, 0.0, 0), (0, 0, -14)):
        mine()
    pine(-0.86, 0.10, 0.60)
    pine(0.90, 0.20, 0.52)
    for x, y in ((-0.60, -0.72), (0.84, -0.30)):
        tuft(x, y)


@icon('bld_tower', 'hero', **SEEN)
def bld_tower():
    hexbase(0.92, path=[(-0.02, -0.745, 0.13), (-0.10, -0.64, 0.12), (-0.2, -0.4, 0.13)])
    with at((0, 0.02, 0), (0, 0, -20)):
        watchtower()
    pine(-0.66, 0.24, 0.62)
    oak_tree(0.66, -0.22, 0.50)
    rock(0.10, (0.34, -0.60, 0.03), 'stonep', 3)
    for x, y in ((-0.52, -0.46), (0.52, -0.52)):
        tuft(x, y)


@icon('bld_barracks', 'hero', **SEEN)
def bld_barracks():
    hexbase(1.14, path=[(0.03, -0.93, 0.17), (-0.01, -0.7, 0.15), (-0.07, -0.25, 0.14)])
    with at((0, 0.16, 0), (0, 0, -14)):
        longhouse()
    pine(-0.90, 0.36, 0.60)
    for x, y in ((-0.30, -0.84), (0.42, -0.84)):
        tuft(x, y)


icon('st_tower', 'tile', elev=18, turn=-20)(lambda: watchtower(flag=None))
icon('st_barracks', 'tile', elev=20, turn=-22)(lambda: longhouse(rich=False))


@icon('avatar', 'badge', elev=6, turn=-14)
def avatar():
    """The guard, a bust, in the green hood and cloak that neither side wears."""
    portrait()
