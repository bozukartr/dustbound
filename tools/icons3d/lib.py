"""Simge stüdyosu: arayüzdeki eşya görselleri burada gerçek malzemeli 3B model olarak kurulur ve Cycles ile çekilir.
Bir eşya = @item ile kayıtlı bir işlev. Birim serbesttir (eşya kabaca 2 birim); kare kendiliğinden eşyaya oturur.
Eksenler: x sağ, y izleyiciden uzağa, z yukarı. Kamera -y yönünden, biraz yukarıdan bakar."""
import bpy, bmesh, math, random, re, os, tempfile
import numpy as np
from mathutils import Vector, Matrix, Euler, noise

ITEMS = {}            # kimlik → (işlev, seçenekler)
TMP = tempfile.mkdtemp(prefix='simge_')
import atexit, shutil
atexit.register(shutil.rmtree, TMP, True)
D = math.radians
_stack = []
SET = {}              # çekim ayarları (cam varsa arkadan ışık)


def item(*ids, **opt):
    def deco(f):
        for i in ids:
            ITEMS[i] = (f, opt)
        return f
    return deco


# ------------------------------------------------------------------ renk
def rgb(h):
    """'#rrggbb' → doğrusal renk"""
    if not isinstance(h, str):
        return tuple(h[:3])
    h = h.lstrip('#')
    v = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in v)


def shade(h, k):
    r = rgb(h)
    return tuple(max(0, min(1, c * (1 + k) if k < 0 else c + (1 - c) * k)) for c in r)


def mix(a, b, t):
    a, b = rgb(a), rgb(b)
    return tuple(x + (y - x) * t for x, y in zip(a, b))


# ------------------------------------------------------------------ sahne
def scene(size=256, wide=False, samples=64, threads=0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _stack.clear()
    SET.clear()
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    c = s.cycles
    c.device = 'CPU'
    c.samples = samples
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.02
    c.use_denoising = True
    c.denoiser = 'OPENIMAGEDENOISE'
    c.max_bounces = 10
    c.transmission_bounces = 10
    c.transparent_max_bounces = 24
    c.caustics_reflective = c.caustics_refractive = False
    c.film_transparent_glass = True
    c.film_transparent_roughness = 0.25
    s.render.film_transparent = True
    s.render.resolution_x, s.render.resolution_y = size * (2 if wide else 1), size
    s.render.resolution_percentage = 100
    if threads:
        s.render.threads_mode = 'FIXED'
        s.render.threads = threads
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA'
    s.view_settings.view_transform = 'AgX'
    try:
        s.view_settings.look = 'AgX - Medium High Contrast'
    except TypeError:
        pass
    s.view_settings.exposure = 0.22
    # stüdyo: üstü aydınlık, altı koyu sıcak fon (metallerde yansıma verir)
    w = bpy.data.worlds.new('w')
    s.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes.get('Background') or nt.nodes.new('ShaderNodeBackground')
    out = nt.nodes.get('World Output') or nt.nodes.new('ShaderNodeOutputWorld')
    nt.links.new(bg.outputs[0], out.inputs[0])
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs[1].default_value, mr.inputs[2].default_value = -1, 1
    nt.links.new(sep.outputs[2], mr.inputs[0])
    rp = nt.nodes.new('ShaderNodeValToRGB')
    e = rp.color_ramp.elements
    e[0].position, e[0].color = 0.30, (0.030, 0.022, 0.016, 1)
    e[1].position, e[1].color = 1.0, (0.50, 0.52, 0.56, 1)
    m = e.new(0.52); m.color = (0.16, 0.125, 0.09, 1)
    m = e.new(0.72); m.color = (0.34, 0.31, 0.27, 1)
    nt.links.new(mr.outputs[0], rp.inputs[0])
    nt.links.new(rp.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = 1.0
    return s


def lamp(loc, energy, size, col=(1, 1, 1), size_y=None):
    l = bpy.data.lights.new('l', 'AREA')
    l.energy, l.color, l.size = energy, col, size
    if size_y:
        l.shape, l.size_y = 'RECTANGLE', size_y
    o = bpy.data.objects.new('l', l)
    o.location = loc
    o.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(o)
    return o


# ------------------------------------------------------------------ gruplar
class Grp:
    """with Grp(loc, rot°, s): içinde kurulan her parça bu gruba bağlanır"""
    def __init__(self, loc=(0, 0, 0), rot=(0, 0, 0), s=1):
        self.e = bpy.data.objects.new('g', None)
        self.e.location = loc
        self.e.rotation_euler = [D(a) for a in rot]
        self.e.scale = (s, s, s) if isinstance(s, (int, float)) else s
        bpy.context.scene.collection.objects.link(self.e)
        if _stack:
            self.e.parent = _stack[-1]

    def __enter__(self):
        _stack.append(self.e)
        return self.e

    def __exit__(self, *a):
        _stack.pop()


def _add(data, mat=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=None):
    o = bpy.data.objects.new('o', data)
    o.location = loc
    o.rotation_euler = [D(a) for a in rot]
    if scale is not None:
        o.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    if mat is not None and hasattr(data, 'materials'):
        for m in (mat if isinstance(mat, (list, tuple)) else [mat]):
            data.materials.append(m)
    bpy.context.scene.collection.objects.link(o)
    if _stack:
        o.parent = _stack[-1]
    return o


def _finish(me, sharp=40):
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    if sharp and sharp < 180:
        me.set_sharp_from_angle(angle=D(sharp))
    me.update()
    return me


# ------------------------------------------------------------------ biçimler
def mesh(v, f, mat, loc=(0, 0, 0), rot=(0, 0, 0), scale=None, sharp=40, uv=None):
    me = bpy.data.meshes.new('m')
    me.from_pydata([tuple(p) for p in v], [], [tuple(q) for q in f])
    if uv is not None:
        l = me.uv_layers.new(name='UVMap')
        for p in me.polygons:
            for li in p.loop_indices:
                l.data[li].uv = uv[me.loops[li].vertex_index]
    return _add(_finish(me, sharp), mat, loc, rot, scale)


def _bm(bm, mat, loc, rot, scale, sharp):
    me = bpy.data.meshes.new('m')
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    return _add(_finish(me, sharp), mat, loc, rot, scale)


def catmull(P, n=8, closed=False):
    """noktalardan geçen yumuşak eğri"""
    P = [tuple(map(float, p)) for p in P]
    m = len(P)
    if m < 3:
        return P
    out = []
    rng = range(m if closed else m - 1)
    for i in rng:
        if closed:
            a, b, c, d = P[(i - 1) % m], P[i], P[(i + 1) % m], P[(i + 2) % m]
        else:
            a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(m - 1, i + 2)]
        for k in range(n):
            t = k / n
            out.append(tuple(0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t ** 3) for p, q, r, s in zip(a, b, c, d)))
    if not closed:
        out.append(P[-1])
    return out


def lathe(prof, mat, seg=72, sm=0, loc=(0, 0, 0), rot=(0, 0, 0), scale=None, sharp=35, sq=0):
    """profili (yarıçap, yükseklik) z çevresinde döndürür; sq > 0: köşeli (yuvarlatılmış kare) kesit"""
    P = catmull(prof, sm) if sm else prof
    v, f = [], []
    for r, z in P:
        for i in range(seg):
            a = 2 * math.pi * i / seg
            c, s = math.cos(a), math.sin(a)
            k = 1
            if sq:
                e = 2 + sq
                k = 1 / ((abs(c) ** e + abs(s) ** e) ** (1 / e))
            v.append((r * c * k, r * s * k, z))
    n = len(P)
    for j in range(n - 1):
        for i in range(seg):
            f.append((j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i))
    me = bpy.data.meshes.new('m')
    me.from_pydata(v, [], f)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bpy.data.meshes.remove(me)
    return _bm(bm, mat, loc, rot, scale, sharp)


def cyl(r, h, mat, loc=(0, 0, 0), rot=(0, 0, 0), bev=0.03, seg=56, r2=None, sq=0):
    """tabanı z=0'da silindir (r2: üst yarıçap)"""
    r2 = r if r2 is None else r2
    b = min(bev, h * 0.45, r * 0.9, r2 * 0.9 if r2 > 0 else 9)
    prof = [(0, 0), (r - b, 0), (r - b * 0.3, b * 0.3), (r, b), (r2, h - b), (r2 - b * 0.3, h - b * 0.3), (r2 - b, h), (0, h)]
    return lathe(prof, mat, seg=seg, loc=loc, rot=rot, sharp=50, sq=sq)


def box(x, y, z, mat, loc=(0, 0, 0), rot=(0, 0, 0), bev=0.04, seg=3, jitter=0, seed=1):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for w in bm.verts:
        w.co.x *= x; w.co.y *= y; w.co.z *= z
    if jitter:
        R = random.Random(seed)
        for w in bm.verts:
            w.co += Vector((R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-1, 1))) * jitter
    if bev:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bev, segments=seg, profile=0.6, affect='EDGES')
    return _bm(bm, mat, loc, rot, None, 60)


def sph(r, mat, loc=(0, 0, 0), scale=None, rot=(0, 0, 0), seg=48):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=r)
    return _bm(bm, mat, loc, rot, scale, 180)


def tor(R, r, mat, loc=(0, 0, 0), rot=(0, 0, 0), seg=72, sec=20, scale=None):
    v, f = [], []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        for j in range(sec):
            b = 2 * math.pi * j / sec
            v.append(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b)))
    for i in range(seg):
        for j in range(sec):
            f.append((i * sec + j, ((i + 1) % seg) * sec + j, ((i + 1) % seg) * sec + (j + 1) % sec, i * sec + (j + 1) % sec))
    return mesh(v, f, mat, loc, rot, scale, sharp=180)


def blob(r, mat, loc=(0, 0, 0), scale=(1, 1, 1), amp=0.1, freq=1.5, seed=1, sub=5, rot=(0, 0, 0), sharp=180, facet=0):
    """gürültüyle bozulmuş küre: ekmek, taş, et"""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    off = Vector((seed * 13.7, seed * 7.1, seed * 3.3))
    for w in bm.verts:
        n = w.co.normalized()
        if facet:   # köşeli yontulmuş yüzeyler
            c = noise.voronoi(n * facet + off)[0]
            d = -c[0] * amp * 2
        else:
            d = noise.fractal(n * freq + off, 0.9, 2.1, 4) * amp
        p = n * (r * (1 + d))
        w.co = (p.x * scale[0], p.y * scale[1], p.z * scale[2])
    return _bm(bm, mat, loc, rot, None, sharp)


def disp(o, amp, freq, seed=1, axis=None):
    """köşeleri gürültüyle iter (axis: yalnız o yönde)"""
    me = o.data
    off = Vector((seed * 5.3, seed * 9.1, seed * 2.7))
    N = [w.normal.copy() for w in me.vertices]
    for w, n in zip(me.vertices, N):
        d = noise.fractal(w.co * freq + off, 0.9, 2.1, 3) * amp
        w.co += (Vector(axis) if axis else n) * d
    me.update()
    return o


def warp(o, fn):
    """fn(x, y, z) → yeni köşe"""
    for w in o.data.vertices:
        w.co = fn(*w.co)
    o.data.update()
    return o


def solid(o, t, off=0):
    m = o.modifiers.new('s', 'SOLIDIFY')
    m.thickness, m.offset = t, off
    return o


def outward(o):
    """yüzleri dışa çevirir (elle örülmüş kapalı biçimler oyulmadan önce)"""
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); o.data.update()
    return o


def cut(o, *tools):
    """biçimden oyar (delik, yuva)"""
    bpy.context.view_layer.update()
    for t in tools:
        m = o.modifiers.new('d', 'BOOLEAN')
        m.operation, m.object, m.solver = 'DIFFERENCE', t, 'EXACT'
        t.hide_render = True; t['alet'] = 1
    return o


def bevel(o, w, seg=2, ang=40):
    m = o.modifiers.new('b', 'BEVEL')
    m.width, m.segments, m.limit_method, m.angle_limit = w, seg, 'ANGLE', D(ang)
    return o


def subsurf(o, n=2):
    m = o.modifiers.new('u', 'SUBSURF')
    m.levels = m.render_levels = n
    return o


# --------------- 2B yol: SVG d metni ya da nokta listesi
def path(d, n=10):
    """SVG yolunu nokta listelerine açar (y aşağı → z yukarı çevrilir)"""
    tok = re.findall(r'[MmLlHhVvQqCcSsTtAaZz]|-?\d*\.?\d+(?:e-?\d+)?', d)
    out, cur, x, y, sx, sy, i, cmd, px, py = [], [], 0, 0, 0, 0, 0, None, 0, 0
    def num():
        nonlocal i
        i += 1
        return float(tok[i - 1])
    while i < len(tok):
        if tok[i].isalpha():
            cmd = tok[i]; i += 1
            if cmd in 'Zz':
                if cur:
                    out.append(cur); cur = []
                x, y = sx, sy
                continue
        r = cmd.islower()
        c = cmd.upper()
        if c == 'M':
            if cur:
                out.append(cur)
            nx, ny = num(), num()
            x, y = (x + nx, y + ny) if r else (nx, ny)
            sx, sy = x, y
            cur = [(x, y)]
            cmd = 'l' if r else 'L'
        elif c == 'L':
            nx, ny = num(), num()
            x, y = (x + nx, y + ny) if r else (nx, ny)
            cur.append((x, y))
        elif c == 'H':
            nx = num(); x = x + nx if r else nx; cur.append((x, y))
        elif c == 'V':
            ny = num(); y = y + ny if r else ny; cur.append((x, y))
        elif c in 'QT':
            if c == 'Q':
                a, b = num(), num()
                a, b = (x + a, y + b) if r else (a, b)
            else:
                a, b = 2 * x - px, 2 * y - py
            nx, ny = num(), num()
            nx, ny = (x + nx, y + ny) if r else (nx, ny)
            for k in range(1, n + 1):
                t = k / n
                cur.append(((1 - t) ** 2 * x + 2 * (1 - t) * t * a + t * t * nx, (1 - t) ** 2 * y + 2 * (1 - t) * t * b + t * t * ny))
            px, py, x, y = a, b, nx, ny
        elif c == 'C':
            q = [num() for _ in range(6)]
            if r:
                q = [v + (x if k % 2 == 0 else y) for k, v in enumerate(q)]
            for k in range(1, n + 1):
                t = k / n
                cur.append(tuple((1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3 * p3 for p0, p1, p2, p3 in ((x, q[0], q[2], q[4]), (y, q[1], q[3], q[5]))))
            x, y = q[4], q[5]
        else:
            raise ValueError(cmd)
    if cur:
        out.append(cur)
    return [[(px, -py) for px, py in s] for s in out]


def poly(d, depth, mat, bev=0.02, loc=(0, 0, 0), rot=(0, 0, 0), s=1.0, org=(0, 0), flat=False, seg=3):
    """2B biçimi kalınlaştırır. d: SVG yolu ya da [(x, z)...] listesi; delikler ayrı alt yol. flat: yerde yatar (xy)"""
    S = path(d) if isinstance(d, str) else (d if isinstance(d[0][0], (tuple, list)) else [d])
    cu = bpy.data.curves.new('p', 'CURVE')
    cu.dimensions, cu.fill_mode = '2D', 'BOTH'
    cu.extrude, cu.bevel_depth, cu.bevel_resolution = max(0, depth / 2 - bev), bev, seg
    cu.offset = -bev * 0.9
    for P in S:
        Q = [((x - org[0]) * s, (y - org[1]) * s) for x, y in P]
        if len(Q) > 2 and abs(Q[0][0] - Q[-1][0]) + abs(Q[0][1] - Q[-1][1]) < 1e-6:
            Q = Q[:-1]
        sp = cu.splines.new('POLY')
        sp.points.add(len(Q) - 1)
        for p, (x, y) in zip(sp.points, Q):
            p.co = (x, y, 0, 1)
        sp.use_cyclic_u = True
    o = bpy.data.objects.new('t', cu)
    bpy.context.scene.collection.objects.link(o)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    if not flat:
        me.transform(Matrix.Rotation(D(90), 4, 'X'))
    me.materials.clear()
    return _add(_finish(me, 35), mat, loc, rot)


def tube(P, r, mat, sm=8, closed=False, radii=None, sec=16, loc=(0, 0, 0), rot=(0, 0, 0), flat=1.0, cap=True):
    """nokta dizisi boyunca boru; radii: her nokta için yarıçap çarpanı; flat: kesit basıklığı"""
    P = [tuple(p) + ((radii[i],) if radii else (1.0,)) for i, p in enumerate(P)]
    Q = catmull(P, sm, closed) if sm else P
    V = [Vector(q[:3]) for q in Q]
    n = len(V)
    v, f = [], []
    up = None
    for i in range(n):
        a = V[(i - 1) % n] if (closed or i > 0) else V[0]
        b = V[(i + 1) % n] if (closed or i < n - 1) else V[-1]
        t = (b - a)
        t = t.normalized() if t.length > 1e-9 else Vector((0, 0, 1))
        if up is None:
            up = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((0, 1, 0))
        u = (up - t * up.dot(t))
        u = u.normalized() if u.length > 1e-6 else t.orthogonal().normalized()
        up = u
        w = t.cross(u)
        k = r * max(0.001, Q[i][3])
        for j in range(sec):
            g = 2 * math.pi * j / sec
            p = V[i] + u * (math.sin(g) * k * flat) + w * (math.cos(g) * k)
            v.append(p)
    for i in range(n if closed else n - 1):
        for j in range(sec):
            i2 = (i + 1) % n
            f.append((i * sec + j, i * sec + (j + 1) % sec, i2 * sec + (j + 1) % sec, i2 * sec + j))
    if cap and not closed:
        f.append(tuple(range(sec))[::-1])
        f.append(tuple((n - 1) * sec + j for j in range(sec)))
    return mesh(v, f, mat, loc, rot, sharp=60)


def loft(rings, mat, seg=72, sm=6, exp=2.0, caps=True, loc=(0, 0, 0), rot=(0, 0, 0), fold=None, sharp=180, arc=None):
    """üst üste elipsler: (x, y, z, rx, ry); fold(a, t) → yarıçap çarpanı; arc: (başlangıç°, bitiş°) açık gövde"""
    Q = catmull(rings, sm) if sm else rings
    v, f = [], []
    n = len(Q)
    a0, a1 = (D(arc[0]), D(arc[1])) if arc else (0, 2 * math.pi)
    cnt = seg + 1 if arc else seg
    for i, (x, y, z, rx, ry) in enumerate(Q):
        for j in range(cnt):
            a = a0 + (a1 - a0) * j / seg
            c, s = math.cos(a), math.sin(a)
            k = 1 / ((abs(c) ** exp + abs(s) ** exp) ** (1 / exp))
            if fold:
                k *= fold(a, i / (n - 1))
            v.append((x + rx * c * k, y + ry * s * k, z))
    for i in range(n - 1):
        for j in range(seg):
            j2 = j + 1 if arc else (j + 1) % seg
            f.append((i * cnt + j, i * cnt + j2, (i + 1) * cnt + j2, (i + 1) * cnt + j))
    if caps and not arc:
        f.append(tuple(range(seg))[::-1])
        f.append(tuple((n - 1) * seg + j for j in range(seg)))
    return mesh(v, f, mat, loc, rot, sharp=sharp)


def grid(fn, nu, nv, mat, uv=True, loc=(0, 0, 0), rot=(0, 0, 0), sharp=180, closed=False, thick=0):
    """fn(u, v) → nokta; u, v 0..1"""
    v, f, t = [], [], []
    cu = nu if closed else nu + 1
    for j in range(nv + 1):
        for i in range(cu):
            v.append(fn(i / nu, j / nv)); t.append((i / nu, j / nv))
    for j in range(nv):
        for i in range(nu):
            i2 = (i + 1) % cu
            f.append((j * cu + i, j * cu + i2, (j + 1) * cu + i2, (j + 1) * cu + i))
    o = mesh(v, f, mat, loc, rot, sharp=sharp, uv=t if uv else None)
    return solid(o, thick) if thick else o


def screw(mat, dark, r=0.05, loc=(0, 0, 0), rot=(90, 0, 0)):
    with Grp(loc, rot):
        lathe([(0, r * 0.7), (r * 0.6, r * 0.6), (r, r * 0.2), (r, -r)], mat, seg=24)
        box(r * 1.7, r * 0.28, r * 0.2, dark, (0, 0, r * 0.66), (0, 0, 35), bev=0)


# ------------------------------------------------------------------ malzemeler
class N:
    """kısa düğüm yazımı"""
    def __init__(self, name='m'):
        self.m = bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.t = self.m.node_tree
        self.t.nodes.clear()
        self.out = self.n('OutputMaterial')
        self.b = self.n('BsdfPrincipled')
        self.l(self.b.outputs[0], self.out.inputs[0])
        self.tc = self.n('TexCoord')

    def n(self, kind, **kw):
        x = self.t.nodes.new('ShaderNode' + kind)
        for k, v in kw.items():
            setattr(x, k, v)
        return x

    def l(self, a, b):
        self.t.links.new(a, b)

    def set(self, **kw):
        for k, v in kw.items():
            k = k.replace('_', ' ')
            for i in self.b.inputs:
                if i.name.lower() == k.lower():
                    if isinstance(v, tuple) and len(v) == 3 and i.type == 'RGBA':
                        v = v + (1,)
                    if hasattr(v, 'node'):
                        self.l(v, i)
                    else:
                        i.default_value = v
                    break
            else:
                raise KeyError(k)
        return self

    def co(self, stretch=(1, 1, 1), src='Object'):
        mp = self.n('Mapping')
        mp.inputs['Scale'].default_value = stretch
        self.l(self.tc.outputs[src], mp.inputs[0])
        return mp.outputs[0]

    def noise(self, scale=5, detail=5, rough=0.55, stretch=(1, 1, 1), dist=0, src='Object'):
        x = self.n('TexNoise')
        x.inputs['Scale'].default_value = scale
        x.inputs['Detail'].default_value = detail
        x.inputs['Roughness'].default_value = rough
        x.inputs['Distortion'].default_value = dist
        self.l(self.co(stretch, src), x.inputs['Vector'])
        return x.outputs[0]

    def voro(self, scale=8, feature='F1', stretch=(1, 1, 1), rnd=1, src='Object'):
        x = self.n('TexVoronoi', feature=feature)
        x.inputs['Scale'].default_value = scale
        x.inputs['Randomness'].default_value = rnd
        self.l(self.co(stretch, src), x.inputs['Vector'])
        return x.outputs[0]

    def wave(self, scale=6, dist=2, stretch=(1, 1, 1), dirn='X', kind='BANDS', src='Object', detail=2):
        x = self.n('TexWave', wave_type=kind)
        if kind == 'BANDS':
            x.bands_direction = dirn
        else:
            x.rings_direction = dirn
        x.inputs['Scale'].default_value = scale
        x.inputs['Distortion'].default_value = dist
        x.inputs['Detail'].default_value = detail
        self.l(self.co(stretch, src), x.inputs['Vector'])
        return x.outputs[1]

    def ramp(self, fac, *stops):
        x = self.n('ValToRGB')
        e = x.color_ramp.elements
        S = [(p, rgb(c) if not isinstance(c, (int, float)) else (c, c, c)) for p, c in stops]
        e[0].position, e[0].color = S[0][0], S[0][1] + (1,)
        e[1].position, e[1].color = S[-1][0], S[-1][1] + (1,)
        for p, c in S[1:-1]:
            m = e.new(p); m.color = c + (1,)
        self.l(fac, x.inputs[0])
        return x.outputs[0]

    def mixc(self, fac, a, b, mode='MIX'):
        x = self.n('Mix', data_type='RGBA', blend_type=mode)
        for i, v in ((0, fac), (6, a), (7, b)):
            if hasattr(v, 'node'):
                self.l(v, x.inputs[i])
            elif i == 0:
                x.inputs[0].default_value = v
            else:
                x.inputs[i].default_value = rgb(v) + (1,)
        return x.outputs[2]

    def math(self, op, a, b=0.0):
        x = self.n('Math', operation=op)
        for i, v in ((0, a), (1, b)):
            if hasattr(v, 'node'):
                self.l(v, x.inputs[i])
            else:
                x.inputs[i].default_value = v
        return x.outputs[0]

    def bump(self, h, strength=0.3, dist=0.02, prev=None):
        x = self.n('Bump')
        x.inputs['Strength'].default_value = strength
        x.inputs['Distance'].default_value = dist
        self.l(h, x.inputs['Height'])
        if prev is not None:
            self.l(prev, x.inputs['Normal'])
        return x.outputs[0]

    def edge(self, r=0.03, lo=0.02, hi=0.25):
        """keskin kenarlarda 1: aşınma"""
        bv = self.n('Bevel', samples=4)
        bv.inputs[0].default_value = r
        ge = self.n('NewGeometry')
        dp = self.n('VectorMath', operation='DOT_PRODUCT')
        self.l(bv.outputs[0], dp.inputs[0]); self.l(ge.outputs['Normal'], dp.inputs[1])
        k = self.math('SUBTRACT', 1.0, dp.outputs['Value'])
        n = self.noise(9, 6, 0.7)
        k = self.math('MULTIPLY', k, self.math('MULTIPLY', n, 2.2))
        return self.ramp(k, (lo, 0.0), (hi, 1.0))

    def ao(self, dist=0.25, lo=0.25):
        x = self.n('AmbientOcclusion', samples=6)
        x.inputs['Distance'].default_value = dist
        return self.ramp(x.outputs['AO'], (0.15, lo), (0.85, 1.0))


def wood(c1='#7a4a26', c2='#3e2010', axis='x', scale=1.0, rough=0.5, wear='#a87a4a', coat=0.0, bump=0.35):
    """axis: damarın uzandığı yön"""
    k = N('ahsap')
    lo, hi = 0.35 * scale, 5.5 * scale
    st = {'x': (lo, hi, hi), 'y': (hi, lo, hi), 'z': (hi, hi, lo)}[axis]
    g = k.noise(1.6, 7, 0.62, st, dist=0.9)
    f = k.noise(9, 4, 0.7, st)
    big = k.noise(1.2 * scale, 3)
    c = k.ramp(g, (0.30, c2), (0.50, mix(c1, c2, 0.35)), (0.70, c1))
    c = k.mixc(0.22, c, k.ramp(f, (0.35, '#1c0e06'), (0.62, '#ffffff')), 'MULTIPLY')
    c = k.mixc(0.35, c, k.ramp(big, (0.3, '#6a5a50'), (0.7, '#ffffff')), 'MULTIPLY')
    if wear:
        c = k.mixc(k.edge(0.035), c, wear)
    c = k.mixc(0.75, c, k.ao(), 'MULTIPLY')
    k.set(Base_Color=c, Roughness=rough, Normal=k.bump(f, bump, 0.02), Coat_Weight=coat, Coat_Roughness=0.15)
    return k.m


def metal(c='#a8adb2', rough=0.32, dirt='#2a211a', wear=None, scratch=0.5, aniso=0.0, hammered=0, dirt_a=0.55, dscale=3.0):
    k = N('metal')
    n1 = k.noise(dscale, 8, 0.65)
    s = k.noise(3, 6, 0.75, (1.5, 14, 14))
    col = k.mixc(k.ramp(n1, (0.42, 0.0), (0.72, 1.0)), c, mix(c, dirt, dirt_a))
    if wear:
        col = k.mixc(k.edge(0.03), col, wear)
    col = k.mixc(0.8, col, k.ao(0.22, 0.12), 'MULTIPLY')
    r = k.n('MapRange')
    k.l(n1, r.inputs[0])
    r.inputs[1].default_value, r.inputs[2].default_value, r.inputs[3].default_value, r.inputs[4].default_value = 0.3, 0.75, rough * 0.75, min(1, rough * 1.7)
    nm = k.bump(s, 0.12 * scratch, 0.01)
    if hammered:
        nm = k.bump(k.voro(hammered, 'SMOOTH_F1'), 0.35, 0.03, nm)
    k.set(Base_Color=col, Metallic=1.0, Roughness=r.outputs[0], Normal=nm, Anisotropic=aniso)
    return k.m


gold = lambda r=0.22, c='#e8b450': metal(c, r, '#4a2a08', '#ffe6a0', dirt_a=0.45)
brass = lambda r=0.32, c='#c8963e': metal(c, r, '#3a2408', '#f0cc80', dirt_a=0.6)
steel = lambda r=0.30, c='#a4a9ae': metal(c, r, '#3a332c', '#e4e8ea', dirt_a=0.5)
blued = lambda r=0.28, c='#3a4048': metal(mix(c, '#8a98a6', 0.30), r + 0.04, '#1c1815', '#c0c8ce', dirt_a=0.5)
silver = lambda r=0.2, c='#dadde0': metal(c, r, '#3a3a40', '#ffffff', dirt_a=0.5)
iron = lambda r=0.55, c='#4a4644': metal(c, r, '#3c2416', '#8a8884', dirt_a=0.7, hammered=0)
rusty = lambda r=0.7, c='#7a5a48': metal(c, r, '#5a2c12', '#a89488', dirt_a=0.9, dscale=5)


def leather(c='#6a3e20', c2=None, rough=0.5, wear=None, grain=38, bump=0.35, coat=0.0):
    k = N('deri')
    n = k.noise(2.6, 6, 0.6)
    col = k.ramp(n, (0.3, c2 or shade(c, -0.45)), (0.7, c))
    col = k.mixc(k.edge(0.04, 0.02, 0.3), col, wear or mix(c, '#d8a878', 0.5))
    col = k.mixc(0.8, col, k.ao(), 'MULTIPLY')
    nm = k.bump(k.voro(grain, 'DISTANCE_TO_EDGE'), bump, 0.012)
    k.set(Base_Color=col, Roughness=rough, Normal=k.bump(n, 0.2, 0.03, nm), Coat_Weight=coat, Coat_Roughness=0.3)
    return k.m


def cloth(c='#8a6a4a', c2=None, weave=70, rough=0.9, bump=0.4, sheen=0.35, pat=None, soft=0.0):
    """pat: ('serit', renk, ölçek, yön) | ('ekose', renk, renk2, ölçek) | ('puan', renk, ölçek)"""
    k = N('kumas')
    n = k.noise(2.2, 6, 0.6)
    col = k.ramp(n, (0.28, c2 or shade(c, -0.35)), (0.72, c))
    if pat:
        if pat[0] == 'serit':
            col = k.mixc(k.ramp(k.wave(pat[2], 0, dirn=pat[3], detail=0), (0.86, 0.0), (0.90, 1.0)), col, pat[1])
        elif pat[0] == 'ekose':
            a = k.ramp(k.wave(pat[3], 0, dirn='X', detail=0), (0.60, 0.0), (0.66, 1.0))
            b = k.ramp(k.wave(pat[3], 0, dirn='Z', detail=0), (0.60, 0.0), (0.66, 1.0))
            col = k.mixc(k.math('MULTIPLY', a, 0.75), col, pat[1]); col = k.mixc(k.math('MULTIPLY', b, 0.75), col, pat[2])
        elif pat[0] == 'puan':
            col = k.mixc(k.ramp(k.voro(pat[2], rnd=0.0), (0.22, 1.0), (0.26, 0.0)), col, pat[1])
    col = k.mixc(0.85, col, k.ao(0.3, 0.2), 'MULTIPLY')
    w = k.math('ADD', k.wave(weave, 0.6, dirn='X', detail=1), k.wave(weave, 0.6, dirn='Z', detail=1))
    nm = k.bump(w, bump, 0.012)
    k.set(Base_Color=col, Roughness=rough, Normal=nm, Sheen_Weight=sheen, Sheen_Roughness=0.4, Sheen_Tint=shade(c, 0.4), Subsurface_Weight=soft)
    return k.m


def plain(c, rough=0.5, c2=None, scale=4, bump=0.1, bscale=30, sss=0, sr=(1, 0.4, 0.25), ss=0.1, coat=0, metal_=0, ao=0.7, emit=0, spec=0.5, detail=6):
    """genel madde: gürültülü renk, istenirse yüzey altı ışık (et, meyve, mum)"""
    k = N('madde')
    n = k.noise(scale, detail, 0.6)
    col = k.ramp(n, (0.3, c2 or shade(c, -0.25)), (0.7, c))
    if ao:
        col = k.mixc(ao, col, k.ao(), 'MULTIPLY')
    k.set(Base_Color=col, Roughness=rough, Metallic=metal_, Coat_Weight=coat, Coat_Roughness=0.08, Specular_IOR_Level=spec)
    if bump:
        k.set(Normal=k.bump(k.noise(bscale, 4), bump, 0.02))
    if sss:
        k.set(Subsurface_Weight=sss, Subsurface_Radius=sr, Subsurface_Scale=ss)
    if emit:
        k.set(Emission_Color=rgb(c), Emission_Strength=emit)
    return k.m


def glass(c='#e8f0ea', rough=0.02, ior=1.45, dens=0.0):
    SET['cam'] = 1
    k = N('cam')
    k.set(Base_Color=rgb(c), Roughness=rough, Transmission_Weight=1.0, IOR=ior, Specular_IOR_Level=0.6)
    _lit(k, mix(c, '#ffffff', 0.4), 0.92)
    return k.m


def _lit(k, c, a):
    """gölge ışınları maddenin içinden geçsin: camın ardı kararmaz"""
    lp = k.n('LightPath'); tr = k.n('BsdfTransparent'); mx = k.n('MixShader')
    tr.inputs[0].default_value = rgb(c) + (1,)
    f = k.math('MULTIPLY', lp.outputs['Is Shadow Ray'], a)
    k.l(f, mx.inputs[0]); k.l(k.b.outputs[0], mx.inputs[1]); k.l(tr.outputs[0], mx.inputs[2]); k.l(mx.outputs[0], k.out.inputs[0])


def liquid(c, clear=0.55, emit=0.12):
    emit *= 0.35
    """şişe içindeki sıvı: yarı saydam, küçük simgede renkli görünsün diye hafif ışıklı"""
    k = N('sivi')
    k.set(Base_Color=rgb(c), Roughness=0.05, Transmission_Weight=clear, IOR=1.33, Emission_Color=rgb(c), Emission_Strength=emit)
    _lit(k, mix(c, '#ffffff', 0.25), 0.6)
    return k.m


def vcol(rough=0.45, bump=0.3, bscale=60, coat=0.0, sss=0.0, scales=0, attr='col', metal_=0, ao=0.6, nd=0.012, sheen=0):
    """köşe rengi (col özniteliği) kullanan madde"""
    k = N('vcol')
    a = k.n('Attribute', attribute_name=attr)
    col = k.mixc(ao, a.outputs['Color'], k.ao(), 'MULTIPLY') if ao else a.outputs['Color']
    h = k.voro(scales, 'F1', src='UV') if scales else k.noise(bscale, 4)
    k.set(Base_Color=col, Roughness=rough, Metallic=metal_, Coat_Weight=coat, Coat_Roughness=0.12, Normal=k.bump(h, bump, nd), Sheen_Weight=sheen)
    if sss:
        k.set(Subsurface_Weight=sss, Subsurface_Radius=(1, 0.4, 0.25), Subsurface_Scale=0.08)
    return k.m


def paint(o, fn, attr='col'):
    """köşe renkleri: fn(x, y, z) → (r, g, b) doğrusal ya da '#hex'"""
    me = o.data
    a = me.color_attributes.new(attr, 'FLOAT_COLOR', 'POINT')
    A = []
    for w in me.vertices:
        A += list(rgb(fn(*w.co))) + [1.0]
    a.data.foreach_set('color', A)
    return o


# ------------------------------------------------------------------ kâğıt, etiket (PIL)
FONTS = {}
FACE = {'serif': 'old-standard-tt-normal-400-latin', 'rye': 'rye-normal-latin', 'fell': 'im-fell-english-sc-normal-latin', 'kalin': 'playfair-display-sc-normal-700-latin',
        'el': 'pinyon-script-normal-400-latin', 'daktilo': 'special-elite-normal-latin'}


def font(size, kind='serif'):
    """oyunun kendi yazı tipleri (fonts/*.woff2) → PIL"""
    from PIL import ImageFont
    p = os.path.join(TMP, kind + '.ttf')
    if not os.path.exists(p):
        from fontTools.ttLib import TTFont
        t = TTFont(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'fonts', FACE[kind] + '.woff2'))
        t.flavor = None
        t.save(p)
    k = (size, kind)
    if k not in FONTS:
        FONTS[k] = ImageFont.truetype(p, size)
    return FONTS[k]


def canvas(w, h, bg='#e8d8b0', age=0.5, seed=3):
    """yıpranmış kâğıt zemini"""
    from PIL import Image, ImageFilter
    R = np.random.default_rng(seed)
    base = np.array([int(bg[i:i + 2], 16) for i in (1, 3, 5)], float)
    n = np.zeros((h, w))
    for s, a in ((8, 1.0), (24, 0.6), (90, 0.35)):
        g = Image.fromarray((R.random((max(2, h * s // max(w, h)), max(2, w * s // max(w, h)))) * 255).astype('uint8')).resize((w, h), Image.BICUBIC)
        n += np.asarray(g, float) / 255 * a
    n = (n - n.min()) / (np.ptp(n) + 1e-9)
    yy, xx = np.mgrid[0:h, 0:w]
    ed = np.minimum(np.minimum(xx, w - xx) / w, np.minimum(yy, h - yy) / h) * 2
    k = 1 - age * (0.22 * (1 - n) + 0.35 * np.exp(-ed * 9))
    im = base[None, None, :] * k[..., None] * np.array([1, 1 - 0.04 * age, 1 - 0.14 * age])
    return Image.fromarray(np.clip(im, 0, 255).astype('uint8'))


def label(lines, w=512, h=512, bg='#e8d8b0', fg='#3a2010', accent='#8a2a1c', style='cift', age=0.5, seed=3, art=None):
    """eski usul etiket: çerçeve, büyük ad, küçük satırlar. lines: [(metin, büyüklük, renk?)]"""
    from PIL import ImageDraw
    im = canvas(w, h, bg, age, seed)
    d = ImageDraw.Draw(im)
    if style:
        m = int(w * 0.035)
        d.rectangle([m, m, w - m, h - m], outline=fg, width=max(3, w // 90))
        d.rectangle([m * 2, m * 2, w - m * 2, h - m * 2], outline=accent, width=max(2, w // 170))
    tot = sum(s for _, s, *_ in lines) * 1.18
    y = (h - tot * (h / 512 if h < 512 else 1)) / 2
    for t, s, *c in lines:
        s2 = int(s * (h / 512 if h < 512 else 1))
        if t == '-':
            d.line([w * 0.2, y + s2 / 2, w * 0.8, y + s2 / 2], fill=accent, width=max(3, s2 // 6))
        else:
            f = font(s2, c[1] if len(c) > 1 else 'serif')
            tw = d.textlength(t, font=f)
            while tw > w * 0.84 and s2 > 8:
                s2 -= 4
                f = font(s2, c[1] if len(c) > 1 else 'serif'); tw = d.textlength(t, font=f)
            d.text(((w - tw) / 2, y), t, fill=(c[0] if c and c[0] else fg), font=f)
        y += s * 1.18 * (h / 512 if h < 512 else 1)
    if art:
        art(d, w, h)
    return im


def image(im, rough=0.7, bump=0.0, metal_=0, coat=0, alpha=False, sheen=0, emit=0):
    """PIL resminden madde (UV)"""
    p = os.path.join(TMP, f'i{len(os.listdir(TMP))}.png')
    im.save(p)
    k = N('resim')
    t = k.n('TexImage')
    t.image = bpy.data.images.load(p)
    t.extension = 'EXTEND'
    uv = k.n('UVMap')
    k.l(uv.outputs[0], t.inputs[0])
    col = k.mixc(0.6, t.outputs[0], k.ao(), 'MULTIPLY')
    k.set(Base_Color=col, Roughness=rough, Metallic=metal_, Coat_Weight=coat, Sheen_Weight=sheen, Normal=k.bump(k.noise(40, 4), 0.12 + bump, 0.01))
    if alpha:
        SET['damga'] = 1
        k.set(Alpha=t.outputs[1])
    if emit:
        k.l(t.outputs[0], k.b.inputs['Emission Color']); k.set(Emission_Strength=emit)
    return k.m


def wrap(im, r, z0, z1, a=(-70, 70), mat=None, seg=40, rz=None, **kw):
    """silindire sarılı etiket (0° = izleyici); rz(z): yüksekliğe göre yarıçap"""
    m = mat or image(im, **kw)
    a0, a1 = D(a[0] - 90), D(a[1] - 90)
    def f(u, v):
        t = a0 + (a1 - a0) * u
        z = z0 + (z1 - z0) * v
        q = rz(z) if rz else r
        return (q * math.cos(t), q * math.sin(t), z)
    return grid(f, seg, 10, m)


def decal(im, w, h, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, bend=None, nu=24, nv=24, thick=0, **kw):
    """izleyiciye bakan düz ya da kıvrık yaprak; bend(x, z) → y"""
    m = mat or image(im, **kw)
    f = lambda u, v: ((u - 0.5) * w, bend((u - 0.5) * w, (v - 0.5) * h) if bend else 0, (v - 0.5) * h)
    return grid(f, nu, nv, m, loc=loc, rot=rot, thick=thick)


def onto(o, im, w, h, x=0, z=0, off=.012, n=26, **k):
    """resmi (etiket, damga) nesnenin ön yüzüne tam oturtur"""
    from mathutils.bvhtree import BVHTree
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    b = BVHTree.FromObject(o, dg)
    def f(u, v):
        p = Vector((x + (u - .5) * w, -9, z + (v - .5) * h)); r = b.ray_cast(p, Vector((0, 1, 0)))
        return (p.x, (r[0].y if r[0] else 0) - off, p.z)
    return grid(f, n, n, image(im, **k))


# ------------------------------------------------------------------ kürk
def hairmat(rough=0.35, gloss=0.5):
    k = N('kil')
    a = k.n('Attribute', attribute_name='hc')
    h = k.n('BsdfHairPrincipled')
    h.model = 'CHIANG'
    h.parametrization = 'COLOR'
    for i in h.inputs:
        if i.name == 'Color' and i.enabled:
            k.l(a.outputs['Color'], i)
        elif i.name == 'Roughness':
            i.default_value = rough
        elif i.name == 'Radial Roughness':
            i.default_value = 0.55
        elif i.name == 'Random Roughness':
            i.default_value = 0.3
    k.l(h.outputs[0], k.out.inputs[0])
    return k.m


def strands(P, Dr, L, col, r=0.006, k=5, curl=0.25, droop=None, mat=None, seed=1, taper=True):
    """P kök (n,3), Dr yön (n,3), L boy (n), col (n,3) doğrusal renk"""
    R = np.random.default_rng(seed)
    n = len(P)
    P, Dr, L, col = map(lambda a: np.asarray(a, float), (P, Dr, L, col))
    Dr = Dr / (np.linalg.norm(Dr, axis=1, keepdims=True) + 1e-9)
    w = R.normal(size=(n, 3)) * curl
    t = np.linspace(0, 1, k)
    pts = np.zeros((n, k, 3))
    for i, q in enumerate(t):
        pts[:, i] = P + (Dr * q + w * q * q) * L[:, None]
        if droop is not None:
            pts[:, i] += np.asarray(droop) * (q * q * L)[:, None]
    cu = bpy.data.hair_curves.new('kil')
    cu.add_curves([k] * n)
    cu.position_data.foreach_set('vector', pts.astype('f').ravel())
    ra = cu.attributes.get('radius') or cu.attributes.new('radius', 'FLOAT', 'POINT')
    rr = np.tile(r * (1 - 0.85 * t if taper else np.ones(k)), n)
    ra.data.foreach_set('value', rr.astype('f'))
    ca = cu.attributes.new('hc', 'FLOAT_COLOR', 'CURVE')
    ca.data.foreach_set('color', np.concatenate([np.clip(col, 0.002, 0.95), np.ones((n, 1))], 1).astype('f').ravel())
    cu.materials.append(mat or hairmat())
    o = bpy.data.objects.new('kil', cu)
    bpy.context.scene.collection.objects.link(o)
    if _stack:
        o.parent = _stack[-1]
    return o


def scatter(o, n, seed=1, keep=None):
    """örgü yüzeyinde alana göre dağılmış nokta ve normaller"""
    R = np.random.default_rng(seed)
    dg = bpy.context.evaluated_depsgraph_get()
    e = o.evaluated_get(dg)
    me = e.to_mesh()
    me.calc_loop_triangles()
    V = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3)
    T = np.zeros(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get('vertices', T); T = T.reshape(-1, 3)
    a, b, c = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]
    cr = np.cross(b - a, c - a)
    ar = np.linalg.norm(cr, axis=1)
    i = R.choice(len(T), n, p=ar / ar.sum())
    u, v = R.random(n), R.random(n)
    m = u + v > 1
    u[m], v[m] = 1 - u[m], 1 - v[m]
    P = a[i] + (b[i] - a[i]) * u[:, None] + (c[i] - a[i]) * v[:, None]
    Nn = cr[i] / (ar[i][:, None] + 1e-12)
    e.to_mesh_clear()
    if keep is not None:
        q = np.array([keep(*p) for p in P])
        P, Nn = P[q], Nn[q]
    return P, Nn


def fur(o, n=30000, length=0.12, col='#6a5040', col2=None, flow=(0, 0, -1), lift=0.35, r=0.006, seed=1, vary=0.35, curl=0.25, fn=None, keep=None, inherit=True):
    """örgünün üstünü kürkle kaplar; fn(x, y, z) → (renk, boy çarpanı)"""
    P, Nn = scatter(o, n, seed, keep)
    R = np.random.default_rng(seed + 5)
    F = np.array([flow(*p) for p in P], float) if callable(flow) else np.tile(np.asarray(flow, float), (len(P), 1))
    F = F - Nn * (F * Nn).sum(1, keepdims=True)
    Dr = F * (1 - lift) + Nn * lift
    L = length * (1 + R.uniform(-vary, vary, len(P)))
    a, b = np.array(rgb(col)), np.array(rgb(col2) if col2 else shade(col, -0.4))
    C = b + (a - b) * R.random((len(P), 1))
    if fn:
        for i, p in enumerate(P):
            q = fn(*p)
            if q is None:
                continue
            c, kk = q
            C[i] = np.array(rgb(c)) * (0.72 + 0.5 * R.random()); L[i] *= kk
    h = strands(P, Dr, L, C, r=r, seed=seed, curl=curl)
    if inherit:
        h.location, h.rotation_euler, h.scale = o.location, o.rotation_euler, o.scale
        h.parent = o.parent
    return h


# ------------------------------------------------------------------ çekim
def _bounds(cam, objs):
    dg = bpy.context.evaluated_depsgraph_get()
    mi = np.array([1e9] * 3); ma = -mi
    I = np.array(cam.matrix_world.inverted())
    for o in objs:
        e = o.evaluated_get(dg)
        if o.type == 'CURVES':
            V = np.zeros(len(o.data.points) * 3, 'f'); o.data.position_data.foreach_get('vector', V); V = V.reshape(-1, 3)
        elif o.type == 'MESH':
            me = e.to_mesh()
            V = np.zeros(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3)
            e.to_mesh_clear()
        else:
            continue
        if not len(V):
            continue
        M = I @ np.array(o.matrix_world)
        Q = V @ M[:3, :3].T + M[:3, 3]
        if o.type == 'CURVES':   # tek tük uçuşan kıllar kareyi büyütmesin
            lo, hi = np.percentile(Q, 0.3, 0), np.percentile(Q, 99.7, 0)
        else:
            lo, hi = Q.min(0), Q.max(0)
        mi, ma = np.minimum(mi, lo), np.maximum(ma, hi)
    return mi, ma


def shoot(id, out, size=256, samples=64, threads=0):
    f, opt = ITEMS[id]
    wide = opt.get('wide', False)
    s = scene(size, wide, samples, threads)
    root = Grp((0, 0, 0), opt.get('rot', (0, 0, 0)))
    with root:
        r = f(id) if f.__code__.co_argcount else f()
    opt = {**opt, **(r or {})}
    root.e.rotation_euler = [D(a) for a in opt.get('rot', (0, 0, 0))]
    objs = [o for o in s.objects if o.type in ('MESH', 'CURVES') and not o.hide_render]
    if SET.get('damga'):   # saydam damganın altındaki yüzey kararmasın
        for m in bpy.data.materials:
            for q in m.node_tree.nodes:
                if q.type == 'AMBIENT_OCCLUSION':
                    q.only_local = True
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    s.collection.objects.link(cam)
    s.camera = cam
    cam.data.type = 'ORTHO'
    el, az = D(opt.get('el', 20)), D(opt.get('az', 0))
    dv = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    cam.rotation_euler = (-dv).to_track_quat('-Z', 'Y').to_euler()
    cam.location = dv * 20
    cam.data.clip_end = 100
    bpy.context.view_layer.update()
    mi, ma = _bounds(cam, objs)
    # eşyayı birim boya getir ve ortala: ışıklar her eşyada aynı düşer
    w, h = ma[0] - mi[0], ma[1] - mi[1]
    k = 2.0 / max(w / (2 if wide else 1), h)
    ctr = cam.matrix_world @ Vector(((mi[0] + ma[0]) / 2, (mi[1] + ma[1]) / 2, (mi[2] + ma[2]) / 2))
    top = Grp()
    root.e.parent = top.e
    top.e.scale = (k, k, k)
    top.e.location = -ctr * k
    cam.data.ortho_scale = 2.0 / opt.get('fill', 0.93) * (2 if wide else 1)
    kd = opt.get('light', 1.0)
    lamp((-3.4, -3.6, 4.6), 430 * kd, 2.6, (1.0, 0.94, 0.84))
    lamp((3.8, 3.4, 3.4), 520 * kd, 2.0, (1.0, 0.90, 0.76), 3.5)
    lamp((-4.2, 2.6, 1.0), 170 * kd, 1.6, (0.80, 0.88, 1.0), 3.5)
    lamp((4.2, -4.0, 0.6), 120 * kd, 3.0, (1.0, 0.86, 0.68))
    lamp((-1.6, -6.5, 2.0), 210 * kd, 5.0, (1.0, 0.95, 0.88), 3.0)     # düz metal yüzeylere yansıyan geniş perde
    if SET.get('cam'):   # camın ve sıvının içinden geçen ışık
        lamp((0.5, 3.2, 0.7), 95 * kd, 2.6, (1.0, 0.95, 0.86))
    for o in s.objects:
        if o.type == 'LIGHT':
            o.visible_camera = False
    s.render.filepath = out
    bpy.ops.render.render(write_still=True)
