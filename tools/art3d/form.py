"""The shaped primitives: what prim.py's turned parts cannot make.

prim.py turns, blocks, balls and rods - everything it makes is straight, round or turned on one
axis, and that is why the cast's curved things came out kinked: a bow limb was two straight rods
meeting at a ball, a stave was a chain of beads. These are the missing shapes:

  sweep  a tube along a smooth curve through control points, with its section changing along it
         (a tapering bow limb, a bent arm, a curl of moustache, a strap, a closed ring)
  slab   a flat outline extruded to a thickness, edges rounded (a stock, a blade, a visor, an
         arrowhead) - any silhouette at all, concave or not
  box    a block laid along any three axes, not just the euler a block() takes
  carve  cut one part out of another (a groove, a slot, a socket)
  smooth subdivide a part so its facets go soft

Everything goes through prim._finish, so it is painted from the same MATS and joins the pose group
it is built in, exactly like a lathe or a ball.
"""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).parent))
from prim import _finish  # noqa: E402


def _v(p):
    return Vector((float(p[0]), float(p[1]), float(p[2])))


def _cr(p0, p1, p2, p3, t):
    """Centripetal Catmull-Rom between p1 and p2: never loops or overshoots on uneven spacing."""
    def tj(ti, a, b):
        return ti + max((b - a).length, 1e-6) ** 0.5
    t0 = 0.0
    t1 = tj(t0, p0, p1)
    t2 = tj(t1, p1, p2)
    t3 = tj(t2, p2, p3)
    t = t1 + (t2 - t1) * t
    a1 = p0 * ((t1 - t) / (t1 - t0)) + p1 * ((t - t0) / (t1 - t0))
    a2 = p1 * ((t2 - t) / (t2 - t1)) + p2 * ((t - t1) / (t2 - t1))
    a3 = p2 * ((t3 - t) / (t3 - t2)) + p3 * ((t - t2) / (t3 - t2))
    b1 = a1 * ((t2 - t) / (t2 - t0)) + a2 * ((t - t0) / (t2 - t0))
    b2 = a2 * ((t3 - t) / (t3 - t1)) + a3 * ((t - t1) / (t3 - t1))
    return b1 * ((t2 - t) / (t2 - t1)) + b2 * ((t - t1) / (t2 - t1))


def curve(pts, steps=10, closed=False):
    """Sample a smooth curve through every control point. Returns (points, params) where param
    i + f means 'f of the way from control point i to i+1', so values set per control point can
    be interpolated at each sample."""
    P = [_v(p) for p in pts]
    n = len(P)
    if n == 2 and not closed:
        return [P[0].lerp(P[1], k / steps) for k in range(steps + 1)], \
            [k / steps for k in range(steps + 1)]
    if closed:
        ext = [P[-1]] + P + [P[0], P[1]]
        segs = n
    else:
        ext = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
        segs = n - 1
    out, par = [], []
    for i in range(segs):
        for k in range(steps):
            out.append(_cr(ext[i], ext[i + 1], ext[i + 2], ext[i + 3], k / steps))
            par.append(i + k / steps)
    if not closed:
        out.append(P[-1].copy())
        par.append(float(n - 1))
    return out, par


def _lerp_size(sizes, u, n, closed):
    """The section size at curve parameter u, eased between the control points' own sizes."""
    if not isinstance(sizes, (list, tuple)) or (len(sizes) == 2 and not isinstance(sizes[0],
                                                                                    (list, tuple))
                                                 and n != 2):
        s = sizes
        return (s, s) if not isinstance(s, (list, tuple)) else tuple(s)
    S = [(s, s) if not isinstance(s, (list, tuple)) else tuple(s) for s in sizes]
    i = int(math.floor(u))
    f = u - i
    a = S[i % n] if closed else S[min(i, n - 1)]
    b = S[(i + 1) % n] if closed else S[min(i + 1, n - 1)]
    f = f * f * (3 - 2 * f)
    return (a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f)


def sweep(pts, sizes, mat, normal=None, shape=2.0, seg=16, steps=10, closed=False, caps=True,
          name='sweep', subd=0, twist=0.0):
    """A tube along a smooth curve through `pts`.

    `sizes` is one half-size for the whole tube, or one per control point; each half-size is a
    number (round) or (a, b): a along the section's N axis, b along its B axis. N starts as
    `normal` (projected square to the curve) and is carried along it by parallel transport, so a
    flat section never twists on its own; `twist` (degrees, end to end) twists it on purpose.
    `shape` is a superellipse exponent: 2 is an ellipse, 4 a rounded box, 8 nearly a box.
    """
    P, par = curve(pts, steps, closed)
    m = len(P)
    T = []
    for k in range(m):
        a = P[(k - 1) % m] if (closed or k > 0) else P[k]
        b = P[(k + 1) % m] if (closed or k < m - 1) else P[k]
        T.append((b - a).normalized())
    n0 = _v(normal) if normal is not None else (Vector((0, 0, 1)) if abs(T[0].z) < 0.9
                                                 else Vector((1, 0, 0)))
    N = (n0 - T[0] * n0.dot(T[0])).normalized()
    verts, faces = [], []
    for k in range(m):
        if k:
            N = (N - T[k] * N.dot(T[k])).normalized()
        B = T[k].cross(N)
        tw = math.radians(twist) * k / max(m - 1, 1)
        Nk = N * math.cos(tw) + B * math.sin(tw)
        Bk = T[k].cross(Nk)
        a, b = _lerp_size(sizes, par[k], len(pts), closed)
        for j in range(seg):
            th = 2 * math.pi * j / seg
            c, s = math.cos(th), math.sin(th)
            x = a * math.copysign(abs(c) ** (2 / shape), c)
            y = b * math.copysign(abs(s) ** (2 / shape), s)
            verts.append(tuple(P[k] + Nk * x + Bk * y))
    rings = m if closed else m - 1
    for k in range(rings):
        k1 = (k + 1) % m
        for j in range(seg):
            j1 = (j + 1) % seg
            faces.append((k * seg + j, k * seg + j1, k1 * seg + j1, k1 * seg + j))
    if caps and not closed:
        for k, flip in ((0, True), (m - 1, False)):
            verts.append(tuple(P[k]))
            c = len(verts) - 1
            for j in range(seg):
                j1 = (j + 1) % seg
                f = (c, k * seg + j1, k * seg + j) if flip else (c, k * seg + j, k * seg + j1)
                faces.append(f)
    ob = _mesh(name, verts, faces)
    _finish(ob, mat)
    if subd:
        smooth(ob, subd)
    return ob


def slab(outline, depth, mat, origin, u, v, steps=0, closed=True, bevel=0.0, name='slab',
         taper=1.0):
    """A flat outline extruded to `depth`, centred on its own plane.

    `outline` is [(s, t), ...] in the plane spanned by the axes `u` and `v` from `origin`; the
    thickness runs along u x v. `steps` > 0 rounds the outline through a smooth closed curve, so a
    handful of points can draw a stock or a blade. `taper` scales the back face's outline about
    `origin` (1 is a straight extrusion), which bevels a blade's edge to a point. Concave outlines
    are fine: the faces are n-gons and Blender cuts them the way the outline is drawn.
    """
    o, U, V = _v(origin), _v(u).normalized(), _v(v).normalized()
    W = U.cross(V).normalized()
    pts2 = outline
    if steps:
        c, _ = curve([(s, t, 0.0) for s, t in outline], steps, closed=closed)
        pts2 = [(p.x, p.y) for p in c]
    if sum(pts2[i][0] * pts2[(i + 1) % len(pts2)][1] - pts2[(i + 1) % len(pts2)][0] * pts2[i][1]
           for i in range(len(pts2))) < 0:
        pts2 = list(reversed(pts2))                 # either winding: faces always point out
    n = len(pts2)
    verts = []
    for side, k in ((-0.5, taper), (0.5, 1.0)):
        for s, t in pts2:
            verts.append(tuple(o + U * (s * k) + V * (t * k) + W * (side * depth)))
    faces = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
    for i in range(n):
        i1 = (i + 1) % n
        faces.append((i, i1, n + i1, n + i))
    ob = _mesh(name, verts, faces)
    _finish(ob, mat, smooth=True, bevel=bevel)
    return ob


def box(size, mat, loc, u, v, bevel=0.01, name='box'):
    """A block whose three sides run along u, v and u x v - any orientation, no euler to solve."""
    U, V = _v(u).normalized(), _v(v).normalized()
    W = U.cross(V).normalized()
    V = W.cross(U)
    o = _v(loc)
    hx, hy, hz = (s / 2 for s in size)
    verts = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1):
                verts.append(tuple(o + U * (sx * hx) + V * (sy * hy) + W * (sz * hz)))
    # vertex index = sx*4 + sy*2 + sz with each s in {0, 1}
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    ob = _mesh(name, verts, faces)
    _finish(ob, mat, smooth=True, bevel=bevel)
    return ob


def frame_euler(u, v):
    """The euler that turns a part's local x, y onto u, v (for prim's block/rod/ball)."""
    U, V = _v(u).normalized(), _v(v).normalized()
    W = U.cross(V).normalized()
    V = W.cross(U)
    return Matrix((U, V, W)).transposed().to_euler()


def carve(ob, cutter, keep=False):
    """Cut `cutter` out of `ob` for good (an exact boolean, applied now, before any pose moves
    either), then throw the cutter away unless `keep`."""
    md = ob.modifiers.new('carve', 'BOOLEAN')
    md.operation = 'DIFFERENCE'
    md.solver = 'EXACT'
    md.object = cutter
    vl = bpy.context.view_layer
    vl.objects.active = ob
    bpy.ops.object.modifier_move_to_index(modifier='carve', index=0)
    bpy.ops.object.modifier_apply(modifier='carve')
    if not keep:
        bpy.data.objects.remove(cutter, do_unlink=True)
    return ob


def smooth(ob, levels=1):
    """Subdivide: soft facets, rounder ends. Put after the bevel so the bevel is what rounds."""
    md = ob.modifiers.new('subd', 'SUBSURF')
    md.levels = md.render_levels = levels
    return ob


def _mesh(name, verts, faces):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.validate()
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    return ob
