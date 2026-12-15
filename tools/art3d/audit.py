"""Check a model is put together right before anyone looks at it: the geometry questions a picture
answers slowly and a measurement answers at once.

usage: blender -b -P tools/art3d/audit.py -- <name>[@<kind>[<frame>]] ... [--json out.json] [--px 44]
  guard          the still
  guard@a        every frame of the strike
  guard@a3       one frame
  guard@all      the still and every cycle a troop has

Each frame is built and posed exactly as toys.py renders it (toys.assemble), then:

  FLOAT    a part, or a cluster of parts, that touches nothing joined to the body - a hand off the
           end of its arm, a limb with a gap at the elbow, a cap hovering over its stave
  GRIP     a weapon that no hand touches, or a fist that only grazes it (the fist's ball has to sink
           into the wood; a hand beside the grip reads as a hand beside the grip)
  THROUGH  a long thin part whose MIDDLE runs through something bigger than itself - a string
           through the stock, a forearm through the chest, a shaft through the head. Ends are
           allowed in: that is how a rod is joined
  BURIED   a part entirely inside another one: it cannot be seen from anywhere, it is not there
  BEADS    (warning) five or more same-named balls in a touching row: a chain of beads standing in
           for a curve. At board size it reads ribbed or dotted (a cord of dots, a log of rings);
           build it as ONE form.sweep tube instead
  DEAD     (warning) a member of a repeated set (a toe, a stud, a chain link) buried in its
           neighbour: harmless, but it is a part doing nothing
  UNSEEN   (note) a part no ray from the game camera reaches in this frame
  TINY     (note) a part under one pixel across at board size

FLOAT, GRIP, THROUGH and BURIED are errors (exit 1). BEADS and DEAD are warnings, always printed,
never failing. UNSEEN and TINY are notes (--notes), because the back of a coat is unseen and that
is fine - but a buckle nobody can see is a buckle to delete.

Two parts with the same name are one part built in pieces (a wing bone in sections, the two bars of
a cross): THROUGH does not look between them.

None of this says whether the model is good-looking. That is what views.py's sheet is for, read
against the checklist in art/STYLE.md. This only makes sure the sheet is not wasted on a hand that
is not holding anything.

ALLOW lists the pairs that are meant to cross, AIRBORNE the parts meant to hang in the air (the
adept's sparks), each with the reason.
"""
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).parent))
import pose                                                                  # noqa: E402
import toys                                                                  # noqa: E402

TOL = 0.003          # world units: closer than this counts as touching (the models are ~1.3 tall)

# (thin part, the part it runs through) that is meant that way, per model; '*' for every model
ALLOW = {
    'guard': {
        ('bolt', 'stock'): 'the bolt lies IN the groove: half its girth is below the top face',
        ('prod', 'stock'): 'the prod passes through the nose of the stock, inside the mount',
        ('trigger', 'stock'): 'the trigger lever leaves the stock from inside the lock',
    },
    'colossus': {
        ('stringer', 'post'): 'a stringer is housed in its posts - that is how the frame is joined',
        ('stringer', 'body'): 'the frame is built round the trunk; the stringers are let into it',
        ('mark', 'body'): 'a gold line inlaid along the top edge of the box: half of it is in the paint',
        ('ridge', 'post'): 'the ridge pole sits in the crotch where each pair of posts crosses',
    },
    'drake': {
        ('finger', 'web'): 'the wing bones ride inside the membrane (0.012 off a 0.030 sheet)',
        ('spar', 'web'): 'the leading spar rides inside the membrane like the fingers',
    },
}
# parts that are MEANT to hang in the air, per model, each with the reason: not FLOAT, not GRIP
AIRBORNE = {
    'adept': {'spark': 'the ring of sparks round the lit crystal is the cast going off; it opens '
                       'outward from the stone and touching it would make it part of the stone'},
    'healer': {'spark': 'the ring of sparks round the flaring lantern, the same cast cue as the adept',
               'mend': 'the white cross rising off the lantern is the heal itself, in the air'},
    'breaker': {'chip': 'chips of the wall the ram just hit, thrown back off its nose'},
}

HANDS = ('hand', 'thumb', 'fist')
BEAD_FOLD = 12.0     # degrees of shading fold at each joint of a ball chain before it reads ribbed
RAYS = [Vector(d).normalized() for d in ((0.27, 0.53, 0.80), (-0.71, 0.31, -0.63), (0.42, -0.85, 0.31))]


def base(ob):
    """'forearm.003' -> 'forearm'."""
    n = ob.name
    return n.split('.')[0] if '.' in n and n.rsplit('.', 1)[1].isdigit() else n


class Part:
    def __init__(self, ob, dg):
        self.ob = ob
        self.name = base(ob)
        self.grp = str(ob.get('grp') or '')
        ev = ob.evaluated_get(dg)
        me = ev.to_mesh()
        mw = ob.matrix_world
        self.v = [mw @ v.co for v in me.vertices]
        self.f = [tuple(p.vertices) for p in me.polygons]
        ev.to_mesh_clear()
        self.bvh = BVHTree.FromPolygons(self.v, self.f, all_triangles=False, epsilon=0.0)
        # points spread over the SURFACE, not just the vertices: a rod has vertices only on its two
        # end rings, which sit inside the joint balls by design, so its whole middle - the part
        # that can pass through a chest or be seen - had no sample on it at all
        self.s = list(self.v)
        for f in self.f:
            ps = [self.v[k] for k in f]
            c = sum(ps, Vector()) / len(ps)
            self.s.append(c)
            for k in range(len(ps)):
                a, b = ps[k], ps[(k + 1) % len(ps)]
                if (a - b).length > 0.02:
                    for t in (0.25, 0.5, 0.75):
                        self.s.append(a.lerp(b, t))
        xs, ys, zs = zip(*self.v)
        self.lo = Vector((min(xs), min(ys), min(zs)))
        self.hi = Vector((max(xs), max(ys), max(zs)))
        self.c = sum(self.v, Vector()) / len(self.v)
        # only a closed surface has an inside: every edge shared by exactly two faces
        use = {}
        for f in self.f:
            for k in range(len(f)):
                e = (min(f[k], f[(k + 1) % len(f)]), max(f[k], f[(k + 1) % len(f)]))
                use[e] = use.get(e, 0) + 1
        self.closed = bool(use) and all(c == 2 for c in use.values())
        self._axis()

    def _axis(self):
        """Main axis by power iteration on the covariance; length and girth along and across it."""
        c = self.c
        cov = [[0.0] * 3 for _ in range(3)]
        for p in self.v:
            d = p - c
            for i in range(3):
                for j in range(3):
                    cov[i][j] += d[i] * d[j]
        a = Vector((1.0, 0.7, 0.3))
        for _ in range(40):
            a = Vector([sum(cov[i][j] * a[j] for j in range(3)) for i in range(3)])
            if a.length < 1e-12:
                a = Vector((0, 0, 1))
                break
            a.normalize()
        self.axis = a
        ts = [(p - c).dot(a) for p in self.v]
        self.t0, self.t1 = min(ts), max(ts)
        self.length = self.t1 - self.t0
        self.girth = 2 * max(((p - c) - a * (p - c).dot(a)).length for p in self.v)
        self.size = max(self.hi - self.lo)

    @property
    def thin(self):
        return self.length >= 4 * max(self.girth, 1e-6)

    def near(self, o, tol=TOL):
        return all(self.lo[i] - tol <= o.hi[i] and o.lo[i] - tol <= self.hi[i] for i in range(3))

    def boxed(self, p):
        return all(self.lo[i] - TOL <= p[i] <= self.hi[i] + TOL for i in range(3))

    def inside(self, p):
        """Is the point inside this part: rays out of it cross the surface an odd number of times.

        Three rays and a majority, because one ray can graze an edge. The nearest-surface-normal
        test this replaced called a point outside a cloak's hem "inside" whenever the closest
        face happened to lean away from it, and buried trousers that were plainly on screen.
        An open surface has no inside, so nothing is ever in it."""
        if not self.closed or not self.boxed(p):
            return False
        votes = 0
        for d in RAYS:
            o, k = p, 0
            for _ in range(64):
                loc, _n, _i, _d = self.bvh.ray_cast(o, d)
                if loc is None:
                    break
                k += 1
                o = loc + d * 1e-5
            votes += k & 1
        return votes >= 2

    def dist(self, o):
        """Closest approach of o's surface to this one (unsigned: whether they cross is what
        bvh.overlap is for)."""
        best = 1e9
        for p in o.s[::max(1, len(o.s) // 400)]:
            hit = self.bvh.find_nearest(p)
            if hit[0] is not None:
                best = min(best, (p - hit[0]).length)
        return best


def touching(a, b):
    if not a.near(b):
        return False
    if a.bvh.overlap(b.bvh):
        return True
    if min(a.dist(b), b.dist(a)) < TOL:
        return True
    # no surfaces meet and none come close: touching only if one is wholly inside the other
    return a.inside(b.s[0]) or b.inside(a.s[0])


def components(parts, edges):
    seen, comps = set(), []
    for i in range(len(parts)):
        if i in seen:
            continue
        stack, comp = [i], []
        seen.add(i)
        while stack:
            k = stack.pop()
            comp.append(k)
            for j in edges[k]:
                if j not in seen:
                    seen.add(j)
                    stack.append(j)
        comps.append(comp)
    return comps


def audit_frame(name, kind, i, px):
    toys.assemble(name, 'blue', kind, i)
    dg = bpy.context.evaluated_depsgraph_get()
    obs = [o for o in bpy.context.scene.objects if o.type == 'MESH' and not o.hide_render]
    parts = [Part(o, dg) for o in obs]
    parts = [p for p in parts if p.v]
    n = len(parts)
    edges = [set() for _ in range(n)]
    for a in range(n):
        for b in range(a + 1, n):
            if touching(parts[a], parts[b]):
                edges[a].add(b)
                edges[b].add(a)
    out = []

    def err(code, msg, *ps):
        out.append((code, msg, [p.ob.name for p in ps]))

    # FLOAT: everything must hang together with the biggest cluster, which is the body
    comps = components(parts, edges)
    comps.sort(key=lambda c: -sum(len(parts[k].v) for k in c))
    air = AIRBORNE.get(name, {})
    for comp in comps[1:]:
        ps = [parts[k] for k in comp]
        if all(p.name in air for p in ps):
            continue
        gap = min(parts[k].dist(p) for k in comps[0] for p in ps)
        err('FLOAT', f'{", ".join(sorted({p.name for p in ps}))} '
                     f'[{ps[0].grp or "body"}] touches nothing on the body (gap {gap:.3f})', *ps)

    # GRIP: every weapon cluster is held, and held with the fist sunk into it
    gear = [k for k in range(n) if 'gear' in parts[k].grp.split('.') and parts[k].name not in air]
    hands = [k for k in range(n) if parts[k].name in ('hand', 'fist')]
    if gear:
        gedges = [set(j for j in edges[k] if j in gear) if k in gear else set() for k in range(n)]
        for comp in components(parts, gedges):
            if comp[0] not in gear:
                continue
            held = [h for h in hands if any(h in edges[k] for k in comp)]
            if not held:
                err('GRIP', f'weapon [{parts[comp[0]].grp}] '
                            f'({", ".join(sorted({parts[k].name for k in comp})[:6])}) '
                            f'is not touched by any hand', *[parts[k] for k in comp])
                continue
            for h in held:
                hp = parts[h]
                r = hp.size / 2
                if any(parts[k].inside(hp.c) for k in comp):
                    continue              # the fist's centre is in the wood: that is a grip
                d = min((hp.c - parts[k].bvh.find_nearest(hp.c)[0]).length
                        for k in comp if parts[k].bvh.find_nearest(hp.c)[0] is not None)
                sunk = (r - d) / r
                if sunk < 0.25:
                    err('GRIP', f'hand [{hp.grp}] only grazes the weapon: its centre is '
                                f'{d:.3f} off the wood against a radius of {r:.3f} '
                                f'(sunk {sunk:.0%}, want 25%+)', hp)

    # THROUGH: a thin part's middle inside something at least half as long as it is
    allow = {**ALLOW.get('*', {}), **ALLOW.get(name, {})}
    for a in range(n):
        A = parts[a]
        if not A.thin:
            continue
        for b in edges[a]:
            B = parts[b]
            if B.name in HANDS or B.name == A.name or (A.name, B.name) in allow:
                continue
            if B.size < 0.5 * A.length:
                continue
            lo = A.t0 + 0.18 * A.length
            hi = A.t1 - 0.18 * A.length
            mid = [p for p in A.s if lo <= (p - A.c).dot(A.axis) <= hi]
            ins = [p for p in mid if B.inside(p)]
            if len(ins) > max(2, 0.04 * len(mid)):
                err('THROUGH', f'{A.name} [{A.grp or "body"}] runs through {B.name} '
                               f'[{B.grp or "body"}] ({len(ins)}/{len(mid)} of its middle inside)',
                    A, B)

    # BURIED: every vertex inside one other part
    count = {}
    for P in parts:
        count[P.name] = count.get(P.name, 0) + 1
    for a in range(n):
        A = parts[a]
        if any(parts[b].name == A.name and parts[b].size > 1.3 * A.size for b in edges[a]):
            continue    # the round end cap of a bigger piece of the same name (a line, a neck)
        for b in edges[a]:
            B = parts[b]
            if B.size <= A.size * 0.8:
                continue
            if all(B.inside(p) for p in A.s[::max(1, len(A.s) // 300)]):
                code = 'DEAD' if count[A.name] >= 3 else 'BURIED'
                err(code, f'{A.name} [{A.grp or "body"}] is entirely inside {B.name}', A, B)
                break

    # BEADS: a run of five or more same-named balls touching one another
    balls = [k for k in range(n) if parts[k].length < 1.6 * max(parts[k].girth, 1e-6)]
    byname = {}
    for k in balls:
        byname.setdefault(parts[k].name, []).append(k)
    for nm, ks in byname.items():
        if len(ks) < 5:
            continue
        ks_set = set(ks)
        bedges = [set(j for j in edges[k] if j in ks_set) if k in ks_set else set() for k in range(n)]
        run = max((c for c in components(parts, bedges) if c[0] in ks_set), key=len)
        if len(run) < 5:
            continue
        # how deep the crease between two neighbours is: each ball's surface meets the next at
        # asin(s / 2r) off the chain's axis, so the shading folds by twice that at every joint.
        # Packed tight (the drake's body, 223 balls a few mm apart) the folds vanish; a log of
        # 0.105 balls 0.038 apart folds 21 degrees thirty times and renders as rings.
        folds = []
        for k in run:
            c = parts[k].c
            j = min((j for j in run if j != k), key=lambda j: (parts[j].c - c).length)
            dv = parts[j].c - c
            sp = dv.length
            dv.normalize()
            rr = max((v - c).dot(dv) for v in parts[k].v)
            folds.append(2 * math.degrees(math.asin(min(1.0, sp / max(2 * rr, 1e-6)))))
        folds.sort()
        fold = folds[len(folds) // 2]
        if fold > BEAD_FOLD:
            g = parts[run[0]]
            err('BEADS', f'{nm} [{g.grp or "body"}] is a chain of {len(run)} balls folding '
                         f'{fold:.0f} deg at each joint: make it one sweep', *[parts[k] for k in run])

    # notes: what the game camera can never show
    e = math.radians(toys.UNIT_ELEV if name in toys.UNITS else toys.ELEVS.get(name, toys.ELEV))
    to_cam = Vector((0.0, -math.cos(e), math.sin(e)))
    up = Vector((0.0, math.sin(e), math.cos(e)))
    allv = [p for P in parts for p in P.v]
    h = max(p.dot(up) for p in allv) - min(p.dot(up) for p in allv)
    scale = px / max(h, 1e-6)
    sc = bpy.context.scene
    dg = bpy.context.evaluated_depsgraph_get()
    for P in parts:
        proj = max(max(p.x for p in P.v) - min(p.x for p in P.v),
                   max(p.dot(up) for p in P.v) - min(p.dot(up) for p in P.v)) * scale
        if proj < 1.0:
            out.append(('TINY', f'{P.name} [{P.grp or "body"}] is {proj:.1f} px across', [P.ob.name]))
        seen = False
        for p in P.s[::max(1, len(P.s) // 300)]:
            o = p + to_cam * 1e-3
            for _ in range(8):
                hit, loc, _n, _i, ob, _m = sc.ray_cast(dg, o, to_cam)
                if not hit:
                    seen = True
                    break
                if ob.name != P.ob.name:
                    break
                o = loc + to_cam * 1e-3
            if seen:
                break
        if not seen:
            out.append(('UNSEEN', f'{P.name} [{P.grp or "body"}] is hidden from the game camera',
                        [P.ob.name]))
    return out, n


def frames(spec):
    name, _, k = spec.partition('@')
    if not k:
        return [(name, None, 0)]
    if k == 'all':
        # every walker has its back set since the atlas went to pages (D153/D154)
        kinds = [c for c in pose.CYCLES if c not in pose.BACK] + sorted(pose.BACK)
        if name not in toys.UNITS:
            return [(name, None, 0)]
        return [(name, None, 0)] + [(name, c, j) for c in kinds for j in range(pose.CYCLES[c][1])]
    kind = k[0]
    if k[1:]:
        return [(name, kind, int(k[1:]))]
    return [(name, kind, j) for j in range(pose.CYCLES[kind][1])]


ERRORS = ('FLOAT', 'GRIP', 'THROUGH', 'BURIED')
WARNS = ('BEADS', 'DEAD')


def main():
    argv = sys.argv[sys.argv.index('--') + 1:]
    specs, jout, px, notes = [], None, 44.0, False
    it = iter(argv)
    for a in it:
        if a == '--json':
            jout = next(it)
        elif a == '--px':
            px = float(next(it))
        elif a == '--notes':
            notes = True
        else:
            specs.append(a)
    report, bad = {}, 0
    for spec in specs:
        for name, kind, i in frames(spec):
            tag = f'{name}@{kind}{i}' if kind else name
            try:
                found, n = audit_frame(name, kind, i, px)
            except Exception as ex:                                      # noqa: BLE001
                print(f'{tag}: audit failed: {ex!r}', flush=True)
                bad += 1
                continue
            errs = [f for f in found if f[0] in ERRORS]
            bad += len(errs)
            report[tag] = [{'code': c, 'msg': m, 'parts': p} for c, m, p in found]
            seen = set()
            lines = []
            for c, m, _ in found:
                if (c in ERRORS or c in WARNS or notes) and (c, m) not in seen:
                    seen.add((c, m))
                    lines.append(f'  {c:8s}{m}')
            nw = sum(1 for f in found if f[0] in WARNS)
            nn = len(found) - len(errs) - nw
            print(f'{tag}: {n} parts, {len(errs)} errors, {nw} warnings, {nn} notes', flush=True)
            for ln in lines:
                print(ln, flush=True)
    if jout:
        Path(jout).write_text(json.dumps(report, indent=1), encoding='utf-8')
    print('AUDIT', 'FAIL' if bad else 'OK', flush=True)
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
