"""Yiyecek: ekmek, meyve, et, tabaklar"""
from lib import *


def crust(c='#c0823c', c2='#7a4418', flour=0.0):
    k = N('kabuk')
    n = k.noise(3.2, 7, 0.6); f = k.noise(22, 5, 0.7)
    ge = k.n('NewGeometry'); sp = k.n('SeparateXYZ'); k.l(ge.outputs['Normal'], sp.inputs[0])
    col = k.ramp(n, (0.28, c2), (0.55, c), (0.8, shade(c, 0.25)))
    col = k.mixc(k.ramp(sp.outputs[2], (0.2, 0.0), (1.0, 0.45)), col, c2)
    if flour:
        col = k.mixc(k.math('MULTIPLY', k.ramp(f, (0.5, 0.0), (0.62, 1.0)), flour), col, '#f0e4cc')
    k.set(Base_Color=k.mixc(0.8, col, k.ao(), 'MULTIPLY'), Roughness=0.55, Normal=k.bump(f, 0.45, 0.02), Subsurface_Weight=0.12, Subsurface_Radius=(1, .5, .2), Subsurface_Scale=0.05)
    return k.m


CRUMB = lambda c='#f0dcae': plain(c, 0.9, shade(c, -0.25), 9, 0.9, 24, sss=0.2, sr=(1, .8, .5))


@item('bread', el=40)
def f():
    c = crust(flour=0.5); w = CRUMB('#ecd2a0')
    o = blob(1.0, c, (0, 0, 0.42), (1.18, 0.66, 0.52), 0.05, 1.4, 2)
    warp(o, lambda x, y, z: (x, y, max(z, 0.02 + 0.04 * abs(x))))
    for i, x in enumerate((-0.62, -0.2, 0.22, 0.64)):
        with Grp((x, -0.02, 0), (0, 0, -24)):
            P = [(0, -0.46 * math.sin(a) * 1.0, 0.42 + 0.50 * math.cos(a) * (1 - 0.18 * (x * x))) for a in np.linspace(-0.95, 0.95, 9)]
            tube(P, 0.085, w, sm=5, radii=[0.1, 0.6, 0.9, 1, 1, 1, 0.9, 0.6, 0.1], flat=0.45)
            for s in (-1, 1):
                tube([(p[0] + 0.075 * s, p[1], p[2] + 0.018) for p in P], 0.032, c, sm=5, radii=[0.1, 0.6, 1, 1, 1, 1, 1, 0.6, 0.1])
    return dict(rot=(0, 0, -22))


@item('bun', el=34)
def f():
    c = crust('#c9883e', '#8a4a18'); c2 = crust('#d89c50', '#a86428')
    P, r = [], []
    for i in range(46):
        a = i * 0.36; q = 0.10 + i * 0.0175
        P.append((q * math.cos(a), q * math.sin(a), 0.36 - i * 0.0035)); r.append(1 if i > 1 else 0.6)
    r[-1] = 0.2; r[-2] = 0.7
    tube(P, 0.155, c, sm=4, radii=r, flat=1.6)
    ic = plain('#fdf6e8', 0.25, '#f0e6d0', bump=0.1, sss=0.5, sr=(1, .9, .8), coat=0.5)
    R = random.Random(6)
    for i in range(9):
        a = i * 0.7 + 0.2
        P = [((0.95 * t) * math.cos(a + t * 0.5) * 0.98, (0.95 * t) * math.sin(a + t * 0.5) * 0.98, 0.60 - 0.06 * t - (0.30 if t > 0.95 else 0)) for t in (0.08, 0.35, 0.65, 0.9, 1.02)]
        tube(P, 0.052, ic, sm=6, radii=[0.8, 1, 1.1, 1.1, 0.9], flat=0.5)


@item('pie', 'fe_venison_pie', el=36)
def f(id):
    ven = id != 'pie'
    pan = steel(0.4, '#9aa0a2'); d = crust('#d89a50', '#96561e')
    lathe([(0.001, 0), (0.72, 0), (0.80, 0.04), (0.98, 0.30), (1.08, 0.32), (1.09, 0.35), (0.98, 0.35), (0.80, 0.08), (0.001, 0.05)], pan)
    fil = plain('#5a1c14' if ven else '#7a0e24', 0.18, '#2a0a06' if ven else '#40040e', 6, 0.4, 14, sss=0.3, coat=0.8)
    lathe([(0.001, 0.36), (0.94, 0.33)], fil)
    R = random.Random(3)
    for i in range(46):
        a, r = R.uniform(0, 6.3), 0.86 * math.sqrt(R.random())
        if ven:
            blob(0.09, plain('#6a3418', 0.4, '#3a1808', coat=0.4), (r * math.cos(a), r * math.sin(a), 0.36), (1, 1, 0.6), 0.2, 2, i, 3)
        else:
            sph(0.075, fil, (r * math.cos(a), r * math.sin(a), 0.37), seg=20)
    # kafes
    for k in range(2):
        with Grp((0, 0, 0), (0, 0, 40 + 90 * k)):
            for i, x in enumerate(np.linspace(-0.72, 0.72, 5)):
                L = math.sqrt(0.96 ** 2 - x * x)
                P = [(x, y, 0.43 + 0.035 * math.cos((y / 0.36) * math.pi + (i + k) * math.pi)) for y in np.linspace(-L, L, 22)]
                tube(P, 0.085, d, sm=2, flat=0.32)
    # kenar kıvrımı
    n = 26
    for i in range(n):
        a = 2 * math.pi * i / n
        with Grp((1.0 * math.cos(a), 1.0 * math.sin(a), 0.40), (0, 0, math.degrees(a) + 35)):
            sph(0.13, d, scale=(1.05, 0.62, 0.62), seg=20)
    if ven:
        for a in range(5):
            leaf2(d, 0.30, 0.12, (0, 0, 0.50), a * 72)


def leaf2(m, L, W, loc, a):
    with Grp(loc, (0, 0, a)):
        o = grid(lambda u, v: ((v) * L, (u - 0.5) * 2 * W * math.sin(math.pi * (0.08 + 0.92 * v)) ** 0.8, 0.05 * math.sin(math.pi * v) - 0.04 * abs(u - 0.5)), 8, 14, m, thick=0.03)


@item('sausage', el=46)
def f():
    m = plain('#8e3a1e', 0.28, '#54180c', 7, 0.4, 26, sss=0.25, coat=0.55)
    t = plain('#c8b088', 0.8)
    def one(P, loc, rot=0):
        with Grp(loc, (0, 0, rot)):
            r = [0.25, 0.85] + [1] * (len(P) - 4) + [0.85, 0.25]
            tube(P, 0.21, m, sm=8, radii=r)
            for p, q in ((P[0], P[1]), (P[-1], P[-2])):
                d = Vector(p) - Vector(q); d.normalize()
                tube([Vector(p) - d * 0.04, Vector(p) + d * 0.05, Vector(p) + d * 0.13], 0.045, t, sm=3, radii=[1, 0.6, 1.3])
    arc = lambda R, a0, a1, z: [(R * math.cos(D(a)), R * math.sin(D(a)), z) for a in np.linspace(a0, a1, 9)]
    one(arc(1.0, 205, 325, 0.21), (0, 0.55, 0)); one(arc(1.0, 210, 330, 0.21), (0.05, 1.03, 0)); one(arc(1.25, 228, 312, 0.52), (-0.02, 0.98, 0), 6)


@item('bacon', el=52, rot=(0, 0, 24))
def f():
    def strip(loc, rot, sd):
        k = N('bacon')
        g = k.noise(1.4, 4, 0.5, (0.35, 5.5, 1), dist=0.6)
        col = k.ramp(g, (0.36, '#8a2014'), (0.46, '#b4402a'), (0.50, '#ecc8a4'), (0.58, '#f2d6b4'), (0.62, '#a83420'), (0.72, '#7a1a10'))
        k.set(Base_Color=k.mixc(0.7, col, k.ao(), 'MULTIPLY'), Roughness=0.3, Subsurface_Weight=0.3, Subsurface_Radius=(1, .3, .2), Subsurface_Scale=0.06, Coat_Weight=0.5, Normal=k.bump(g, 0.4, 0.03))
        grid(lambda u, v: ((u - 0.5) * 2.0, (v - 0.5) * 0.46 + 0.03 * math.sin(u * 11 + sd), 0.085 * math.sin(u * 15 + sd) * (0.7 + 0.3 * math.sin(v * 3)) + 0.02 * math.sin(v * 7 + sd)), 90, 14, k.m, loc=loc, rot=rot, thick=0.055)
    strip((0, 0.36, 0.12), (0, 0, 8), 0); strip((0.05, -0.06, 0.22), (4, 0, -3), 2); strip((-0.04, -0.46, 0.14), (0, 0, 5), 4)


@item('candy', el=46)
def f():
    R = random.Random(4)
    def sw(c, loc, rot, r=0.36):
        k = N('seker')
        sp = k.n('SeparateXYZ'); k.l(k.co(), sp.inputs[0])
        an = k.math('ARCTAN2', sp.outputs[1], sp.outputs[0]); ln = k.math('SQRT', k.math('ADD', k.math('POWER', sp.outputs[0], 2), k.math('POWER', sp.outputs[1], 2)))
        w = k.math('SINE', k.math('ADD', k.math('MULTIPLY', an, 5), k.math('MULTIPLY', ln, 11)))
        k.set(Base_Color=k.mixc(k.ramp(w, (0.45, 0.0), (0.55, 1.0)), c, '#fbf0e0'), Roughness=0.12, Subsurface_Weight=0.35, Subsurface_Scale=0.08, Coat_Weight=0.9)
        with Grp(loc, rot):
            sph(r, k.m, scale=(1, 1, 0.55))
            g = plain(mix(c, '#ffffff', 0.35), 0.18, c, bump=0.1, coat=0.9)
            for s in (-1, 1):
                def fan(u, v):
                    a = (u - 0.5) * 1.5; q = 0.05 + 0.36 * v
                    return (s * (r * 0.92 + q * math.cos(a)), q * math.sin(a), 0.05 * math.sin(u * 28) * v)
                grid(fan, 60, 8, g, thick=0.01)
    sw('#b81c22', (-0.10, 0.10, 0.30), (12, 0, 24)); sw('#2a7a3a', (0.55, -0.42, 0.24), (-6, 8, -28), 0.32); sw('#d08a14', (-0.62, -0.52, 0.24), (0, -8, 8), 0.32)


@item('jerky', el=48, rot=(0, 0, 20))
def f():
    k = N('kuruet'); n = k.noise(3, 8, 0.65, (0.6, 3, 1), dist=0.8); f_ = k.noise(24, 5, 0.7, (0.3, 2, 1))
    col = k.ramp(n, (0.28, '#2a0c06'), (0.5, '#5e2010'), (0.72, '#8e3c1c'))
    k.set(Base_Color=k.mixc(0.8, col, k.ao(), 'MULTIPLY'), Roughness=0.38, Coat_Weight=0.35, Normal=k.bump(f_, 0.9, 0.04, k.bump(n, 0.7, 0.06)), Subsurface_Weight=0.15)
    R = random.Random(3)
    for i, (y, z, r, L) in enumerate([(0.42, 0.10, 9, 1.9), (0.05, 0.16, -4, 2.05), (-0.35, 0.12, 5, 1.8), (-0.02, 0.32, 38, 1.7)]):
        w = R.uniform(0.17, 0.22); s = i * 2.1
        grid(lambda u, v: ((u - 0.5) * L, (v - 0.5) * 2 * w * (0.75 + 0.25 * math.sin(u * 9 + s) + 0.12 * math.sin(u * 23 + s)) * min(1, 6 * u + 0.35, 6 * (1 - u) + 0.35), 0.06 * math.sin(u * 7 + s) + 0.04 * math.sin(v * 5 + u * 9)), 70, 12, k.m, loc=(0, y, z), rot=(0, 0, r), thick=0.075)
    tube([(0.0, -0.45, 0.12), (-0.03, -0.30, 0.44), (0.0, 0.1, 0.52), (0.03, 0.5, 0.36), (0.0, 0.62, 0.1)], 0.035, cloth('#c8a868', weave=30))


@item('apple', el=18)
def f():
    k = N('elma'); s = k.noise(5, 5, 0.6, (7, 7, 0.5)); b = k.noise(1.3, 3); d = k.voro(26)
    col = k.ramp(b, (0.36, '#c8942a'), (0.50, '#b0281a'), (0.70, '#7e0c10'))
    col = k.mixc(k.ramp(s, (0.50, 0.0), (0.66, 0.55)), col, '#d88a3a')
    col = k.mixc(k.ramp(d, (0.05, 0.75), (0.10, 0.0)), col, '#ecd090')
    k.set(Base_Color=k.mixc(0.7, col, k.ao(), 'MULTIPLY'), Roughness=0.22, Coat_Weight=0.5, Subsurface_Weight=0.12)
    o = lathe([(0.001, 1.46), (0.08, 1.45), (0.20, 1.56), (0.40, 1.66), (0.68, 1.58), (0.88, 1.28), (0.90, 0.96), (0.74, 0.46), (0.46, 0.14), (0.28, 0.08), (0.12, 0.16), (0.001, 0.18)], k.m, sm=8, sharp=180)
    warp(o, lambda x, y, z: (x * (1 + 0.035 * math.cos(5 * math.atan2(y, x)) * (1.7 - z)), y * (1 + 0.035 * math.cos(5 * math.atan2(y, x)) * (1.7 - z)), z))
    tube([(0, 0, 1.42), (0.02, 0, 1.68), (0.12, 0, 1.92)], 0.034, wood('#5a3a1e', '#2a180a', 'z'), radii=[0.8, 0.9, 1.5])
    from i_sise import leaf
    with Grp((0.03, -0.01, 1.70), (0, 0, 0)):
        leaf(plain('#4a7a28', 0.42, '#27501a', 5, 0.4, 16, sss=0.2, sr=(.3, .7, .1)), 0.72, 0.22, (0, 0, 0), (12, 62, 14), bend=-0.4)


@item('berries', el=30)
def f():
    R = random.Random(7)
    def m(c, c2):
        k = N('mersin'); n = k.noise(4, 5)
        k.set(Base_Color=k.mixc(0.7, k.ramp(n, (0.35, c2), (0.7, c)), k.ao(), 'MULTIPLY'), Roughness=0.5, Sheen_Weight=0.5, Sheen_Tint=(0.5, 0.6, 1, 1), Subsurface_Weight=0.1)
        return k.m
    M_ = [m('#33447e', '#161c40'), m('#4a5c98', '#222c5a'), m('#2a2f62', '#100f2a')]
    P = [(0, 0, 0.32), (0.56, 0.1, 0.30), (-0.54, 0.16, 0.30), (0.28, -0.48, 0.30), (-0.30, -0.46, 0.30), (0.02, 0.52, 0.30), (0.30, 0.10, 0.74), (-0.24, 0.06, 0.78), (0.03, -0.32, 0.76), (0.04, 0.0, 1.16)]
    for i, p in enumerate(P):
        with Grp(p, (R.uniform(-60, 40), R.uniform(-40, 40), 0)):
            r = R.uniform(0.29, 0.33); sph(r, M_[i % 3], seg=40)
            for j in range(5):
                with Grp((0, 0, 0), (0, 0, j * 72)):
                    poly([(0.03, 0), (0.09, -0.035), (0.145, 0), (0.09, 0.035)], 0.02, M_[2], 0.004, (0, 0, r * 0.975), flat=True, rot=(0, 14, 0))
            cyl(0.06, 0.02, plain('#0c0c1c'), (0, 0, r * 0.97), bev=0.005, seg=20)
    from i_sise import leaf
    g = plain('#4c7c2c', 0.45, '#24481a', 5, 0.4, 16, sss=0.2, sr=(.3, .7, .1))
    leaf(g, 0.95, 0.30, (-0.35, 0.2, 0.75), (-18, -48, 0), bend=-0.5); leaf(g, 0.85, 0.27, (0.30, 0.25, 0.85), (-20, 52, 0), bend=-0.5)


@item('corn', el=22)
def f():
    k = plain('#e2ae22', 0.3, '#c07c0c', 5, 0.1, sss=0.35, sr=(1, .7, .1), coat=0.4); k2 = plain('#f0cc58', 0.3, '#d89c20', 5, 0.1, sss=0.35, sr=(1, .7, .1), coat=0.4)
    with Grp((0, 0, 0), (0, 24, 0)):
        rz = lambda t: 0.36 * (1 - max(0, t - 0.55) ** 2 * 3.6) * (0.86 + 0.14 * min(1, t * 6))
        for j in range(22):
            t = j / 22; z = 0.1 + t * 1.75; r = max(0.05, rz(t)); n = 14
            for i in range(n):
                a = 2 * math.pi * i / n + 0.05 * math.sin(j)
                if math.sin(a) > 0.45:
                    continue
                sph(0.088, k2 if (i * 7 + j * 3) % 11 == 0 else k, (r * math.cos(a), r * math.sin(a), z), (0.92 * r / 0.36 + 0.06, 0.9, 0.62), seg=14)
        lathe([(0.001, 0.05), (0.32, 0.1), (0.32, 1.2), (0.12, 1.86), (0.001, 1.92)], k, sm=4)
        h = plain('#8aa848', 0.55, '#4e7424', 4, 0.5, 14, sss=0.25, sr=(.5, .8, .2)); h2 = plain('#c0c878', 0.6, '#8aa048', 4, 0.5, 14, sss=0.25, sr=(.5, .8, .2))
        def husk(a0, L, W, out, m, curl):
            def g(u, v):
                w = W * math.sin(math.pi * (0.16 + 0.84 * v) ** 0.8) ** 0.8 if v < 1 else 0
                a = D(a0) + (u - 0.5) * 2 * w / 0.42
                r = 0.40 + out * v ** 2.2 + 0.012 * math.sin(u * 40)
                return (r * math.cos(a), r * math.sin(a), -0.05 + L * v - curl * v ** 3)
            grid(g, 26, 30, m, thick=0.012)
        husk(170, 1.65, 0.50, 0.42, h, 0.1); husk(10, 1.55, 0.50, 0.46, h, 0.15); husk(90, 1.9, 0.7, 0.05, h2, 0); husk(215, 1.05, 0.40, 0.30, h2, 0.05); husk(325, 1.15, 0.40, 0.34, h2, 0.05)
        cyl(0.20, 0.26, h2, (0, 0, -0.24), bev=0.05)
        R = random.Random(1)
        for i in range(34):
            a = R.uniform(0, 6.3); tube([(0.06 * math.cos(a), 0.06 * math.sin(a), 1.84), (0.12 * math.cos(a), 0.12 * math.sin(a), 2.02), (0.26 * math.cos(a), 0.26 * math.sin(a) - 0.05, 2.06 + R.uniform(-.12, .10))], 0.009, plain('#c89048', 0.5, sss=0.3), sm=4, sec=5)


@item('chocolate', el=34)
def f():
    c = plain('#4a2410', 0.32, '#2e1408', 5, 0.1, sss=0.1, coat=0.3)
    with Grp((0, 0, 0), (0, 0, -20)):
        box(1.05, 0.10, 0.10, c, (0, 0.88, 0.09), bev=0.03)
        for j in range(3):
            for i in range(3):
                if j == 2 and i == 2:
                    continue
                with Grp((-0.36 + i * 0.36, 0.10 + j * 0.36, 0.09)):
                    box(0.345, 0.345, 0.15, c, bev=0.03); 
                    o = box(0.27, 0.27, 0.06, c, (0, 0, 0.085), bev=0.025)
        f_ = metal('#d8d4c8', 0.28, '#6a6458', '#ffffff', hammered=9)
        def foil(u, v):
            x = (u - 0.5) * 1.24; y = -0.12 + 0.26 * v
            return (x, y + 0.04 * math.sin(u * 31) * v + 0.02 * math.sin(u * 67), 0.13 + 0.10 * v + 0.05 * math.sin(u * 23 + v * 4) * v)
        grid(foil, 80, 8, f_, thick=0.008)
        im = label([('FINE', 60, '#f0d890', 'fell'), ('CHOCOLATE', 96, '#f0d890', 'rye'), ('-', 14), ('New York', 80, '#f0d890', 'el')], 640, 540, '#7a1c18', '#e8c060', '#d0a040', age=0.35)
        box(1.18, 0.98, 0.22, plain('#6e1a16', 0.7, '#5a120f'), (0, -0.52, 0.10), bev=0.03)
        decal(im, 1.15, 0.96, (0, -0.52, 0.214), (-90, 0, 0))


@item('cheese', el=30)
def f():
    k = plain('#e8b84a', 0.42, '#d49a2c', 3, 0.15, 20, sss=0.35, sr=(1, .7, .2)); r = plain('#b0701e', 0.6, '#7a4610', 6, 0.5, 14)
    R0, h, A0, A1 = 1.75, 0.80, 62, 118
    P = lambda s, a, z: Vector((s * math.cos(D(a)), s * math.sin(D(a)) - 1.1, z))
    def side(a, inw, H):     # kesik yüz: gözenekler yüzeyin içine çukur
        n = Vector((-math.sin(D(a)), math.cos(D(a)), 0)) * inw
        def g(u, v):
            x, z = R0 * u, h * v; d = max([0] + [math.sqrt(max(0, q * q - (x - x0) ** 2 - (z - z0) ** 2)) * .9 for x0, z0, q in H]); e = min(x, z, h - z, 1) ; d += max(0, .03 - e) * .5
            return P(x, a, z) + n * d
        grid(g, 200, 90, k, sharp=50)
    side(A0, 1, [(.42, .52, .13), (.78, .24, .11), (1.12, .54, .15), (1.44, .22, .08), (.80, .64, .06), (1.46, .62, .07)]); side(A1, -1, [(.55, .50, .13), (.95, .24, .10), (1.35, .55, .12), (.62, .18, .06)])
    for z in (0, h):
        grid(lambda u, v: P(R0 * v, A0 + (A1 - A0) * u, z), 40, 8, k)
    grid(lambda u, w: P(R0 + .025, A0 + (A1 - A0) * u, h * w), 50, 6, r, thick=0.04); grid(lambda u, w: P(R0 - .05 + .08 * w, A0 + (A1 - A0) * u, h + .012), 50, 2, r, thick=.02)
    return dict(rot=(0, 0, -52), el=28)


@item('pastry', el=26)
def f():
    sp = plain('#d8a45c', 0.85, '#b07c34', 9, 0.9, 26, sss=0.2); cr = plain('#fbf2e0', 0.35, '#f0e2c6', 5, 0.1, sss=0.5, sr=(1, .9, .7)); ch = plain('#a80c1c', 0.12, '#6e0410', coat=0.9, sss=0.2)
    def wedge(R0, h, z, m, k=1.0, wob=0):
        pts = [(0, 0)] + [(R0 * math.sin(D(a)), R0 * math.cos(D(a))) for a in np.linspace(-26, 26, 20)]
        poly([(x * k, y * k) for x, y in pts], h, m, 0.03, (0, -0.8, z + h / 2), flat=True)
    for i in range(3):
        wedge(1.7, 0.22, 0.06 + i * 0.29, sp)
        wedge(1.71, 0.09, 0.27 + i * 0.29, cr if i < 2 else cr, 1.005)
    wedge(1.74, 0.12, 0.90, cr, 1.01)
    lathe([(0.001, 0), (1.35, 0), (1.42, 0.05), (1.40, 0.07), (0.9, 0.05), (0.001, 0.05)], plain('#e8e4d8', 0.15, '#d8d2c0', coat=0.9, bump=0), scale=(0.72, 0.72, 1), loc=(0, 0.05, -0.02))
    for x, y in [(-0.42, 0.62), (0.0, 0.70), (0.42, 0.62), (0.0, 0.05)]:
        lathe([(0.17, 0), (0.18, 0.05), (0.10, 0.14), (0.02, 0.2)], cr, sm=4, loc=(x, y, 1.0), sharp=180)
        sph(0.125, ch, (x, y, 1.21)); tube([(x, y, 1.30), (x + 0.03, y, 1.44), (x + 0.12, y, 1.54)], 0.012, plain('#5a3a1a'))
    return dict(rot=(0, 0, 118), el=30)


# ------------------------------------------------ et
def flesh(c, c2, fat='#f0d8bc', fs=1.6, wet=0.6, cooked=False, grill=False):
    k = N('et')
    n = k.noise(2.4, 7, 0.62, dist=0.4); v = k.noise(fs * 1.7, 6, 0.6, (1, 1, 1), dist=1.6)
    col = k.ramp(n, (0.3, c2), (0.68, c))
    col = k.mixc(k.ramp(v, (0.60, 0.0), (0.655, 0.85)), col, fat)
    if grill:
        w = k.wave(1.55, 0.35, dirn='DIAGONAL', detail=1)
        col = k.mixc(k.ramp(w, (0.80, 0.0), (0.88, 0.88)), col, '#160a05')
    k.set(Base_Color=k.mixc(0.7, col, k.ao(), 'MULTIPLY'), Roughness=0.3 if not cooked else 0.42, Subsurface_Weight=0.25 if not cooked else 0.1, Subsurface_Radius=(1, .25, .15), Subsurface_Scale=0.1, Coat_Weight=wet, Coat_Roughness=0.12, Normal=k.bump(k.noise(13, 6, 0.7), 0.45, 0.03))
    return k.m


BONE = lambda: plain('#ecdfc4', 0.45, '#c8b088', 5, 0.25, 18, sss=0.3, sr=(1, .8, .6))


def tbone(cooked):
    d = 'M-58 34 C-70 4 -58 -34 -22 -46 C14 -58 56 -46 70 -14 C80 12 66 34 42 34 C24 34 18 26 6 34 C-4 42 -6 58 -20 58 C-40 60 -52 50 -58 34Z'
    fat = plain('#f2dcc0' if not cooked else '#c08a4c', 0.35, '#e0bc98' if not cooked else '#7a4a1e', 5, 0.4, 14, sss=0.35, sr=(1, .6, .4), coat=0.5)
    m = flesh('#a4281e', '#74100e') if not cooked else flesh('#7a3e1c', '#46200c', '#a86a34', cooked=True, grill=True, wet=0.45)
    poly(d, 0.36, fat, 0.12, s=0.0150)
    q = 'M-50 30 C-60 4 -50 -28 -20 -38 C12 -48 50 -38 62 -12 C70 8 58 25 41 26 C24 26 18 18 4 27 C-6 34 -8 48 -20 49 C-36 50 -45 44 -50 30Z'
    poly(q, 0.44, m, 0.06, s=0.0150)
    b = BONE()
    poly('M-3 -42 L8 -43 C6 -20 12 -4 40 24 L30 28 C14 14 4 8 -8 32 L-16 30 C-8 10 -4 -14 -3 -42Z', 0.475, b, 0.03, s=0.0150)


@item('raw_big', rot=(-52, 0, 14), el=16)
def f():
    tbone(False)


@item('cooked_big', rot=(-52, 0, 14), el=16)
def f():
    tbone(True)


def haunch(cooked):
    m = flesh('#a83a2c', '#7a1a16', fs=1.0) if not cooked else flesh('#8e4a1e', '#4e240c', '#b87434', cooked=True, wet=0.7)
    b = BONE()
    with Grp((0, 0, 0), (0, 58, 0)):
        o = lathe([(0.001, -0.95), (0.30, -0.92), (0.58, -0.66), (0.68, -0.25), (0.56, 0.18), (0.30, 0.52), (0.17, 0.72), (0.13, 0.80), (0.001, 0.81)], m, sm=8, sharp=180)
        disp(o, 0.06, 1.1, 4)
        lathe([(0.09, 0.6), (0.085, 1.05), (0.10, 1.2), (0.16, 1.32), (0.12, 1.44), (0.001, 1.44)], b, sm=5, sharp=180)
        sph(0.115, b, (0.08, 0, 1.40)); sph(0.115, b, (-0.08, 0, 1.40))
        if cooked:
            for z in (-0.5, -0.2, 0.1):
                pass
        else:
            c = plain('#f0d4b8', 0.4, sss=0.4, coat=0.4)
            o2 = lathe([(0.62, -0.55), (0.70, -0.25), (0.60, 0.12)], c, sm=6, sharp=180)
            warp(o2, lambda x, y, z: (x * (1.0 if y > 0.05 + 0.2 * math.sin(6 * z) else 0.9), y * (1.0 if y > 0.05 + 0.2 * math.sin(6 * z) else 0.9), z))


@item('raw_game', el=20)
def f():
    haunch(False)


@item('cooked_game', el=20)
def f():
    haunch(True)


def bird(cooked):
    sk = plain('#e4b898', 0.36, '#d09a80', 4, 0.5, 34, sss=0.45, sr=(1, .45, .3), coat=0.45) if not cooked else plain('#a85a1c', 0.25, '#5e280a', 3, 0.4, 24, sss=0.15, coat=0.8)
    b = BONE()
    o = blob(0.78, sk, (0, 0, 0.62), (1.22, 0.92, 0.78), 0.05, 1.2, 3)
    blob(0.42, sk, (-0.36, -0.22, 0.86), (1.1, 0.8, 0.62), 0.05, 1.4, 4); blob(0.42, sk, (-0.36, 0.22, 0.86), (1.1, 0.8, 0.62), 0.05, 1.4, 5)
    for s in (-1, 1):
        with Grp((0.45, s * 0.52, 0.52), (s * 8, 64, s * 6)):
            o = lathe([(0.001, -0.42), (0.27, -0.32), (0.32, -0.05), (0.20, 0.35), (0.11, 0.55), (0.001, 0.57)], sk, sm=6, sharp=180); disp(o, 0.05, 2, 3)
            cyl(0.06, 0.32, b, (0, 0, 0.48)); sph(0.09, b, (0.05, 0, 0.82)); sph(0.09, b, (-0.05, 0, 0.82))
        with Grp((-0.45, s * 0.70, 0.62), (0, 0, s * 20)):
            tube([(0.28, 0, 0.1), (0.0, s * 0.06, 0.0), (-0.22, s * 0.02, 0.12), (0.06, s * 0.06, 0.24)], 0.13, sk, sm=6, radii=[1, 1.05, 0.9, 0.5])
    if cooked:
        lathe([(0.001, 0), (1.10, 0), (1.42, 0.09), (1.44, 0.12), (1.10, 0.05), (0.001, 0.05)], steel(0.42, '#8a9094'), scale=(1.0, 0.76, 1), loc=(0, 0, -0.03))
        from i_sise import leaf_sprig
        with Grp((-0.9, -0.62, 0.1), (75, 30, 0)):
            leaf_sprig('#5a8a34', 0.7)


@item('raw_bird', el=24)
def f():
    bird(False); return dict(rot=(0, 0, -24))


@item('cooked_bird', el=26)
def f():
    bird(True); return dict(rot=(0, 0, -24))


# ------------------------------------------------ tabak, fincan
def bowl_wood(r=1.0, h=0.62, m=None):
    lathe([(0.001, 0), (r * 0.42, 0), (r * 0.46, 0.05), (r * 0.82, h * 0.48), (r, h), (r * 0.95, h + 0.03), (r * 0.76, h * 0.52), (r * 0.4, 0.13), (0.001, 0.12)], m or wood('#8a5a30', '#4a2a12', 'x', 1.2, 0.5), sm=4, sharp=50)


@item('stew', el=34)
def f():
    bowl_wood()
    s = plain('#7a3410', 0.22, '#54200a', 3, 0.35, 10, sss=0.25, coat=0.6)
    lathe([(0.001, 0.50), (0.90, 0.50)], s)
    R = random.Random(12)
    M_ = [plain('#d8741a', 0.35, '#b85a10', sss=0.4, coat=0.5), plain('#e8cc80', 0.45, '#c8a858', sss=0.4, coat=0.3), flesh('#6a3418', '#3e1a0a', cooked=True), plain('#4e7a26', 0.4, '#2e541a', sss=0.3)]
    for i in range(40):
        a, r = R.uniform(0, 6.3), 0.76 * math.sqrt(R.random()); p = (r * math.cos(a), r * math.sin(a), 0.50 + R.uniform(-0.01, 0.03)); j = i % 5
        if j == 0:
            cyl(0.115, 0.07, M_[0], p, (R.uniform(-30, 30), R.uniform(-30, 30), 0), bev=0.02, seg=24)
        elif j in (1, 4):
            box(0.17, 0.15, 0.14, M_[1], p, (R.uniform(0, 40), R.uniform(0, 40), R.uniform(0, 90)), bev=0.035)
        elif j == 2:
            blob(0.13, M_[2], p, (1.1, .9, .7), 0.25, 2, i, 4)
        else:
            sph(0.055, M_[3], p, seg=16)
    w = wood('#a8784a', '#6a4020', 'x', 1.4)
    tube([(0.45, 0.25, 0.52), (0.80, 0.45, 0.82), (1.25, 0.70, 1.15)], 0.05, w, sm=6, radii=[1, 1, 1.25], flat=0.7)


@item('coffee', el=26)
def f():
    e = N('emaye'); sp = e.voro(34); n = e.noise(5, 5)
    col = e.mixc(e.ramp(sp, (0.10, 1.0), (0.13, 0.0)), '#1e3a5e', '#dfe6ea'); col = e.mixc(e.edge(0.03, 0.04, 0.3), col, '#1a1412')
    e.set(Base_Color=e.mixc(0.7, col, e.ao(), 'MULTIPLY'), Roughness=0.22, Coat_Weight=0.6)
    lathe([(0.001, 0), (0.56, 0), (0.62, 0.05), (0.66, 0.95), (0.70, 1.0), (0.68, 1.03), (0.63, 0.98), (0.58, 0.08), (0.001, 0.07)], e.m, sharp=50)
    lathe([(0.001, 0.86), (0.625, 0.86)], plain('#2a1206', 0.06, '#1c0a04', bump=0.02, bscale=4, coat=1.0))
    tor(0.60, 0.014, plain('#8a5424', 0.2), (0, 0, 0.865))
    tube([(0.63, 0, 0.84), (0.92, 0, 0.86), (1.04, 0, 0.62), (0.96, 0, 0.34), (0.63, 0, 0.24)], 0.065, e.m, sm=8, flat=1.5)
    steam((0, 0.15, 1.08))


def steam(loc, n=3, h=0.9, a=0.30):
    k = N('buhar'); 
    lw = k.n('LayerWeight'); lw.inputs[0].default_value = 0.35
    nn = k.noise(2.2, 4); f_ = k.math('MULTIPLY', k.math('SUBTRACT', 1.0, lw.outputs['Facing']), nn)
    k.set(Base_Color=(1, 1, 1), Emission_Color=(1, 0.96, 0.9), Emission_Strength=0.35, Alpha=k.math('MULTIPLY', f_, a * 2), Roughness=1.0)
    with Grp(loc):
        for i in range(n):
            x = (i - (n - 1) / 2) * 0.32
            tube([(x, 0, 0), (x + 0.10, 0, h * 0.28), (x - 0.08, 0, h * 0.55), (x + 0.07, 0, h * 0.8), (x + 0.02, 0, h)], 0.075, k.m, sm=10, radii=[0.02, 0.8, 1.2, 0.9, 0.05])


@item('oysters', el=36)
def f():
    sh = plain('#6e6a5c', 0.75, '#3c382e', 5, 1.0, 9); mo = N('sedef'); n = mo.noise(3, 4)
    mo.set(Base_Color=mo.mixc(0.7, mo.ramp(n, (0.3, '#7e767c'), (0.5, '#b8b0a4'), (0.7, '#8e989c')), mo.ao(), 'MULTIPLY'), Roughness=0.15, Coat_Weight=1.0, Metallic=0.15)
    me = plain('#c8ac74', 0.12, '#7e6a48', 5, 0.3, 8, sss=0.5, sr=(1, .8, .6), coat=1.0)
    def one(loc, rot, s=1):
        with Grp(loc, rot, s):
            f1 = lambda k, d: (lambda u, v: ((0.62 + 0.10 * math.sin(6.28 * u * 1 + 1)) * v * math.cos(6.283 * u) * k * (1 + 0.05 * math.sin(6.283 * u * 7)), 0.48 * v * math.sin(6.283 * u) * k * (1 + 0.05 * math.sin(6.283 * u * 7)), d + 0.24 * v ** 2.4 + 0.012 * math.sin(v * 30) * (1 if d < 0 else 0)))
            grid(f1(1.06, -0.05), 90, 20, sh, closed=True, thick=0.03); grid(f1(1.0, 0.0), 90, 20, mo.m, closed=True)
            blob(0.34, me, (0.02, 0, 0.08), (1.05, 0.78, 0.26), 0.14, 1.6, 3); blob(0.16, me, (-0.12, 0.05, 0.14), (1.2, 0.8, 0.3), 0.1, 2, 6)
    one((-0.50, 0.30, 0.12), (-10, 0, 20)); one((0.52, 0.34, 0.12), (-10, 0, -30)); one((0.0, -0.42, 0.18), (-8, 0, 200), 1.08)
    from i_sise import leaf
    y = plain('#f0cc2c', 0.35, '#e0b014', sss=0.4, coat=0.4)
    with Grp((0.98, -0.42, 0.18), (0, 0, 40)):
        lathe([(0.001, -0.3), (0.10, -0.27), (0.20, -0.1), (0.20, 0.1), (0.10, 0.27), (0.001, 0.3)], y, sm=5, rot=(90, 0, 0), sharp=180)


@item('fine_coffee', 'fe_dark_roast', el=22)
def f(id):
    dark = id == 'fe_dark_roast'
    bur = cloth('#b08a56' if not dark else '#7a6a50', weave=22, rough=0.95, bump=0.9)
    o = loft([(0, 0, 0.0, 0.52, 0.40), (0, 0, 0.08, 0.66, 0.50), (0, 0, 0.45, 0.70, 0.54), (0, 0, 0.85, 0.62, 0.48), (0, 0, 1.12, 0.60, 0.46), (0, 0, 1.22, 0.66, 0.50), (0, 0, 1.14, 0.70, 0.54), (0, 0, 1.02, 0.70, 0.54)], bur, exp=2.6, caps=False, fold=lambda a, t: 1 + 0.025 * math.sin(a * 7) * t)
    disp(o, 0.03, 2.2, 2); solid(o, 0.03)
    bn = N('cekirdek'); q = bn.noise(5, 4)
    bn.set(Base_Color=bn.mixc(0.8, bn.ramp(q, (0.3, '#2a1006' if not dark else '#120804'), (0.7, '#5e2c10' if not dark else '#2e160a')), bn.ao(), 'MULTIPLY'), Roughness=0.32, Coat_Weight=0.4)
    def bean(p, r, s=0.105):
        with Grp(p, r, s):
            sph(1, bn.m, scale=(1.3, 0.92, 0.70), seg=20)
            tube([(-1.1, 0, 0.40), (-0.5, 0.10, 0.70), (0.4, -0.08, 0.71), (1.1, 0, 0.40)], 0.10, plain('#1a0a04', 0.8, ao=0), sm=4, sec=8)
    R = random.Random(5)
    lathe([(0.001, 1.02), (0.55, 0.98)], bn.m, scale=(1.05, 0.8, 1))
    for i in range(85):
        a, r = R.uniform(0, 6.3), math.sqrt(R.random()); bean((0.56 * r * math.cos(a), 0.42 * r * math.sin(a), 1.10 + 0.14 * (1 - r) + R.uniform(-.02, .03)), (R.uniform(-60, 60), R.uniform(-60, 60), R.uniform(0, 360)))
    for x, y in [(0.72, -0.62), (0.92, -0.50), (0.60, -0.80), (0.82, -0.82), (-0.70, -0.70), (1.06, -0.70)]:
        bean((x, y, 0.08), (R.uniform(-30, 60), 0, R.uniform(0, 360)), 0.115)
    im = label([('SAN LUIS', 100, None, 'rye'), ('-', 14), ('COFFEE', 92, None, 'fell'), ('imported', 66, None, 'el')], 560, 440, '#ead9ac', '#3a1c0c', '#8a2a18') if not dark else label([('DARK', 130, '#ecdcb0', 'rye'), ('ROAST', 110, '#ecdcb0', 'rye')], 560, 440, '#34231a', '#d8b878', '#b8864a')
    decal(im, 0.74, 0.58, (0, -0.60, 0.46), bend=lambda x, z: x * x * 0.5)


# ------------------------------------------------ yol azıkları
@item('fe_corn_cake', el=34)
def f():
    c = plain('#e0a83c', 0.75, '#a86a18', 4, 0.8, 20, sss=0.2)
    im = canvas(500, 500, '#e4d8b8', 0.8)
    def p(u, v):
        a = 6.283 * u; r = 1.25 * v * (1 + 0.10 * math.sin(a * 4 + 0.6))
        return (r * math.cos(a), r * math.sin(a) * 0.9, 0.02 + 0.20 * max(0, v - 0.62) * (1.6 + math.sin(a * 9)) + 0.02 * math.sin(a * 5 + v * 9))
    grid(p, 120, 20, image(im, 0.55, coat=0.2), closed=True, thick=0.008)
    for i, (x, y, z) in enumerate([(-0.36, 0.20, 0.16), (0.38, 0.14, 0.16), (0.0, -0.34, 0.16), (0.04, 0.02, 0.44)]):
        o = cyl(0.46, 0.27, c, (x, y, z - 0.13), (0, 6 * (i - 1), 0), bev=0.09); disp(o, 0.05, 3, i)
        for j in range(3):
            tube([(x - 0.36, y - 0.2 + j * 0.2, z + 0.155), (x + 0.36, y - 0.2 + j * 0.2, z + 0.155)], 0.03, plain('#4a240a', 0.8), sm=0, flat=0.4)


@item('fe_fig_loaf', el=28)
def f():
    c = crust('#8e5626', '#4c260c', 0.3)
    k = N('incirli'); d = k.voro(6.5); n = k.noise(18, 5)
    col = k.mixc(k.ramp(d, (0.28, 1.0), (0.34, 0.0)), k.ramp(n, (0.3, '#a87440'), (0.7, '#cfa066')), '#42121e')
    k.set(Base_Color=col, Roughness=0.8, Normal=k.bump(n, 0.9, 0.04), Subsurface_Weight=0.15)
    d_ = [(-0.62, 0.0), (-0.66, 0.42), (-0.60, 0.74), (-0.30, 0.90), (0, 0.94), (0.30, 0.90), (0.60, 0.74), (0.66, 0.42), (0.62, 0.0)]
    P = catmull(d_, 6)
    poly(P, 1.0, c, 0.05, (0, 0.40, 0))
    for y, r in ((-0.30, 4), (-0.62, 12)):
        with Grp((0.04, y, 0), (-r, 0, 0)):
            poly(P, 0.17, c, 0.025); poly([(x * 0.93, 0.03 + z * 0.93) for x, z in P], 0.176, k.m, 0.01)
    return dict(rot=(0, 0, 34))


@item('fe_sage_tea', el=22)
def f():
    m = metal('#7a5236', 0.34, '#241208', '#d8a070', dirt_a=0.7, hammered=10)
    lathe([(0.001, 0), (0.52, 0), (0.66, 0.08), (0.74, 0.36), (0.66, 0.70), (0.46, 0.88), (0.42, 0.92), (0.44, 0.95), (0.001, 0.95)], m, sm=4, sharp=60)
    lathe([(0.44, 0.94), (0.40, 1.02), (0.20, 1.10), (0.06, 1.13), (0.05, 1.18), (0.10, 1.24), (0.001, 1.30)], m, sm=4, sharp=180)
    tube([(0.60, 0, 0.30), (0.88, 0, 0.42), (0.98, 0, 0.72), (1.16, 0, 0.90)], 0.115, m, radii=[1.3, 1, 0.75, 0.62])
    tube([(-0.46, 0, 0.82), (-0.52, 0, 1.32), (0, 0, 1.62), (0.52, 0, 1.32), (0.46, 0, 0.82)], 0.035, iron(), sm=8)
    tube([(-0.26, 0, 1.55), (0, 0, 1.63), (0.26, 0, 1.55)], 0.06, wood(axis='x'), sm=8)
    from i_sise import leaf_sprig
    with Grp((-0.72, -0.55, 0.12), (72, 36, 0)):
        leaf_sprig('#90a07c', 0.85)
    with Grp((-0.25, -0.75, 0.1), (78, 70, 0)):
        leaf_sprig('#8a9a74', 0.7)
    steam((1.14, 0, 0.95), 1, 0.7)


@item('fe_salt_biscuit', el=34)
def f():
    c = plain('#dcb878', 0.85, '#b0823e', 4, 0.7, 24, sss=0.15); h = plain('#5e3a16', 0.9)
    for i, (x, y, z, r, t) in enumerate([(0, 0.05, 0.08, 4, 0), (0.04, 0.02, 0.27, -8, 0), (-0.03, 0.04, 0.46, 12, 0), (0.42, -0.62, 0.36, 20, 42)]):
        with Grp((x, y, z), (t, 0, r)):
            o = box(1.25, 1.0, 0.17, c, bev=0.045); disp(o, 0.03, 2.5, i)
            for a in range(4):
                for b in range(3):
                    cyl(0.032, 0.012, h, (-0.42 + a * 0.28, -0.28 + b * 0.28, 0.082), bev=0.002, seg=14)


# ------------------------------------------------ mantar vb. burada değil: i_doga.py
