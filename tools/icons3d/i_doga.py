"""Doğa: bitkiler, mantar, balık, post, boynuz, diş, tüy, taş"""
from lib import *
from i_sise import leaf

GR = lambda c, c2=None: plain(c, 0.5, c2 or shade(c, -0.5), 5, 0.4, 16, sss=0.22, sr=(.35, .7, .15))


def stem(P, r, m, **k):
    return tube(P, r, m, sm=6, sec=8, **k)


def bunch(n, fn, tie='#c8a868', z=0.0, r=0.09):
    """sapları bağlanmış demet: fn(i, açı) her dalı kurar"""
    for i in range(n):
        fn(i, (i - (n - 1) / 2))
    for k in range(3):
        tor(r, 0.022, cloth(tie, weave=30), (0, 0, z + k * 0.035), scale=(1, 0.8, 1), rot=(0, 4 * k, 0))
    tube([(0.05, -r * 0.8, z + 0.04), (0.20, -r * 1.6, z - 0.10), (0.16, -r * 2, z - 0.28)], 0.018, cloth(tie, weave=30))


def herb(leafc, L, W, pairs, serr=0, flower=None, n=3, droop=0.3, spread=17, H=1.7, up=48, c2=None, stemc='#5a6a30', fz=None):
    g = GR(leafc, c2); st = GR(stemc)
    def one(i, k):
        with Grp((0, 0.02 * i, 0), (0, k * spread, k * 40)):
            stem([(0, 0, -0.45), (0, 0, 0.3), (0.04 * k, 0, H * 0.6), (0.08 * k, 0, H)], 0.026, st, radii=[1.1, 1, 0.8, 0.4])
            for j in range(pairs):
                t = 0.22 + 0.78 * j / max(1, pairs - 1); z = H * t; s = 1 - 0.55 * t
                for q in (0, 180):
                    with Grp((0.08 * k * t, 0, z), (0, 0, j * 90 * (0.55 if pairs > 5 else 1) + q + 15)):
                        leaf(g, L * (s + 0.25), W * (s + 0.25), (0, 0, 0), (0, up + 10 * math.sin(j * 3), 0), bend=-droop, serr=serr)
            if flower:
                flower(k, H, 0.08 * k)
    bunch(n, one, z=-0.12)


def puffs(c, r, n, spread, m2=None, sc=(1, 1, 1)):
    m = plain(c, 0.6, shade(c, -0.25), 5, 0.4, 14, sss=0.4, sr=(1, .8, .8))
    def f(k, H, x):
        R = random.Random(int(k * 10) + 7)
        for i in range(n):
            a, q = R.uniform(0, 6.3), spread * math.sqrt(R.random())
            blob(r * R.uniform(0.7, 1.1), m, (x + q * math.cos(a), q * math.sin(a), H + 0.05 + 0.10 * R.random()), sc, 0.15, 3, i, 3)
    return f


@item('yarrow', el=16)
def f():
    w = plain('#f4efe0', 0.7, '#d8ceb0', sss=0.4, sr=(1, 1, .8)); y = plain('#d8b030', 0.7); st = GR('#6e8a44')
    def fl(k, H, x):
        R = random.Random(int(k * 7) + 3)
        for i in range(34):
            a, q = R.uniform(0, 6.3), 0.50 * math.sqrt(R.random()); p = (x + q * math.cos(a), q * math.sin(a), H + 0.22 - q * q * 0.35)
            if i % 4 == 0:
                stem([(x, 0, H - 0.25), ((x + p[0]) / 2, p[1] / 2, H + 0.02), p], 0.012, st)
            for j in range(5):
                b = j * 1.257; sph(0.040, w, (p[0] + 0.05 * math.cos(b), p[1] + 0.05 * math.sin(b), p[2]), (1, 1, 0.45), seg=10)
            sph(0.032, y, (p[0], p[1], p[2] + 0.018), seg=8)
    herb('#7a9a54', 0.42, 0.055, 7, serr=1.0, flower=fl, n=3, spread=20, H=1.45, up=50)


@item('sage', el=16)
def f():
    herb('#9aa88c', 0.62, 0.17, 6, flower=puffs('#8a74b8', 0.045, 14, 0.09, sc=(1, 1, 1.6)), n=3, H=1.45, c2='#6a7a64', stemc='#7a7a58', spread=20)


@item('mint', el=16)
def f():
    herb('#3f9440', 0.66, 0.26, 6, serr=0.35, n=3, H=1.25, c2='#1e5a24', stemc='#5a7a34', spread=22, up=58)


@item('oregano', el=16)
def f():
    herb('#6f8c3a', 0.30, 0.13, 9, flower=puffs('#b088c0', 0.05, 22, 0.17), n=5, H=1.4, c2='#445c20', stemc='#7a5a38', spread=13, up=60)


@item('milkweed', el=16)
def f():
    pk = plain('#d88aa8', 0.6, '#b05a80', sss=0.4)
    def fl(k, H, x):
        R = random.Random(int(k * 7) + 1); st = GR('#7a8a50')
        for i in range(40):
            u = R.uniform(-0.25, 1); a = R.uniform(0, 6.3); q = math.sqrt(1 - u * u)
            d = Vector((q * math.cos(a), q * math.sin(a), u)); p = Vector((x, 0, H + 0.08)) + d * 0.30
            stem([(x, 0, H), p], 0.008, st); 
            for j in range(4):
                e = Vector((R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-1, 1))) * 0.045; sph(0.034, pk, p + e, seg=8)
    herb('#7a9a5a', 0.80, 0.20, 4, flower=fl, n=2, H=1.35, c2='#4a6a3a', spread=22, up=52)


@item('ginseng', el=14)
def f():
    k = plain('#dcb878', 0.65, '#a87c3e', 5, 0.5, 14, sss=0.25, sr=(1, .8, .5))
    def root(P, r, rad):
        o = tube(P, r, k, sm=8, radii=rad); disp(o, 0.02, 6, 3)
        V = catmull(P, 8)
        for i in range(3, len(V) - 4, 5):
            tor(r * float(np.interp(i / len(V), np.linspace(0, 1, len(rad)), rad)) * 0.99, 0.008, plain('#8a6430', 0.8), V[i], sec=6, seg=24)
    root([(0, 0, 0.55), (0.02, 0, 0.30), (0, 0, 0.0), (-0.16, 0, -0.32), (-0.30, 0, -0.68), (-0.28, 0, -0.98)], 0.20, [0.55, 1, 1, 0.75, 0.4, 0.08])
    root([(0.02, 0, 0.05), (0.16, -0.02, -0.28), (0.24, 0, -0.60), (0.42, 0, -0.92)], 0.15, [1, 0.9, 0.55, 0.08])
    root([(-0.10, 0, 0.30), (-0.34, -0.04, 0.16), (-0.52, 0, -0.10)], 0.09, [1, 0.8, 0.1]); root([(0.12, 0, 0.32), (0.36, -0.04, 0.20), (0.56, 0, -0.02)], 0.08, [1, 0.8, 0.1])
    R = random.Random(4)
    for i in range(16):
        x, z = R.uniform(-0.3, 0.3), R.uniform(-0.7, 0.3); s = 1 if x > 0 else -1
        stem([(x, 0, z), (x + s * 0.14, -0.03, z - 0.08), (x + s * 0.28, 0, z - 0.22)], 0.010, k)
    st = GR('#6a8a3a'); g = GR('#4c8a34', '#255a1c')
    stem([(0, 0, 0.5), (0.02, 0, 0.8), (0, 0, 1.12)], 0.03, st)
    for a in (-72, -24, 24, 72):
        with Grp((0, 0, 1.08), (0, a, 0)):
            stem([(0, 0, 0), (0, 0, 0.22)], 0.016, st)
            for b in (-52, 0, 52):
                leaf(g, 0.44 if b == 0 else 0.34, 0.13, (0, -0.02, 0.20), (10, b, 0), serr=0.3)
    r = plain('#b8141a', 0.2, '#7a0810', coat=0.8, sss=0.2)
    stem([(0, -0.02, 1.1), (0, -0.05, 1.36)], 0.014, st)
    for i in range(14):
        a = i * 2.4; sph(0.062, r, (0.11 * math.cos(a) * (0.5 + i % 3 * 0.3), -0.06 + 0.11 * math.sin(a) * 0.8, 1.36 + (i % 5) * 0.04), seg=16)


@item('mushroom', el=16)
def f():
    st = plain('#ecdfc4', 0.7, '#c8b48c', 6, 0.5, 18, sss=0.3); cap = N('sapka'); n = cap.noise(3, 6)
    cap.set(Base_Color=cap.mixc(0.7, cap.ramp(n, (0.3, '#5a3012'), (0.7, '#a86a34')), cap.ao(), 'MULTIPLY'), Roughness=0.32, Coat_Weight=0.35, Normal=cap.bump(n, 0.3, 0.03), Subsurface_Weight=0.15)
    un = plain('#e0cc9c', 0.8, '#b09660', 20, 0.8, 30, sss=0.2)
    def one(loc, rot, s, h=1):
        with Grp(loc, rot, s):
            lathe([(0.001, 0), (0.26, 0.02), (0.30, 0.18), (0.20, 0.5 * h), (0.17, 0.86 * h), (0.18, 1.0 * h)], st, sm=6, sharp=180)
            with Grp((0, 0, 0.86 * h)):
                lathe([(0.001, 0.56), (0.30, 0.52), (0.60, 0.34), (0.78, 0.06), (0.80, -0.04), (0.74, -0.08), (0.68, -0.02)], cap.m, sm=6, sharp=180)
                lathe([(0.70, -0.04), (0.5, 0.05), (0.16, 0.08)], un, sm=4, sharp=180)
                for i in range(64):
                    with Grp((0, 0, 0), (0, 0, i * 360 / 64)):
                        mesh([(0.17, 0, 0.09), (0.17, 0, 0.0), (0.68, 0, -0.06), (0.71, 0, -0.03)], [(0, 1, 2, 3)], un)
    one((0, 0.05, 0), (-14, 6, 0), 1.0); one((-0.62, -0.25, 0), (-16, -14, 0), 0.62); one((0.60, -0.32, 0), (-12, 16, 0), 0.50, 0.8)
    mo = GR('#5a7a2c'); R = random.Random(3)
    for i in range(60):
        a, q = R.uniform(0, 6.3), R.uniform(0.2, 0.85); blob(0.09, mo, (q * math.cos(a), q * 0.6 * math.sin(a) - 0.05, 0.02), (1.2, 1, 0.5), 0.5, 4, i, 2)


@item('wildflower', el=18)
def f():
    st = GR('#5a7a34'); R = random.Random(11)
    def daisy(p, rot, c, cen, n=12, L=0.26, W=0.055, cup=0.2):
        m = plain(c, 0.55, shade(c, -0.18), sss=0.35, sr=(1, .8, .8)); 
        with Grp(p, rot):
            for i in range(n):
                with Grp((0, 0, 0), (0, 0, i * 360 / n)):
                    leaf(m, L, W, (0.05, 0, 0), (0, 74 - 24 * cup, 0), bend=0.1, cup=0.5)
            blob(0.085, plain(cen, 0.8, shade(cen, -0.4), 20, 1, 40), (0, 0, 0.02), (1, 1, 0.6), 0.1, 6, 2, 3)
    T = [((-0.52, -0.05, 1.42), '#f4efe2', '#d8a020'), ((0.02, -0.10, 1.66), '#d8a81c', '#5a2c0c'), ((0.55, -0.05, 1.40), '#7a5ab0', '#e0b83a'), ((-0.22, -0.28, 1.18), '#c84a3a', '#3a1a10'), ((0.30, -0.28, 1.14), '#f4efe2', '#d8a020'), ((0.0, 0.2, 1.95), '#6a80c8', '#ecd86a'), ((-0.62, 0.1, 1.05), '#d8a81c', '#5a2c0c'), ((0.68, 0.05, 1.02), '#c84a3a', '#3a1a10')]
    for i, (p, c, cen) in enumerate(T):
        stem([(0.03 * (i % 3 - 1), 0, -0.55), (0, 0, 0.0), (p[0] * 0.5, p[1] * 0.5, p[2] * 0.55), p], 0.018, st)
        daisy(p, (50 - (p[2] - 1.0) * 26, p[0] * 40, 0), c, cen, 12 if i % 2 == 0 else 9, 0.28, 0.06 if i % 2 == 0 else 0.085)
    g = GR('#5e8a34')
    for i in range(12):
        a = R.uniform(-62, 62); leaf(g, R.uniform(0.6, 1.1), 0.09, (0, 0.05, 0.15), (R.uniform(-10, 25), a, 0))
    for k in range(4):
        tor(0.10, 0.026, cloth('#8a3a30', weave=26), (0, 0, -0.05 + k * 0.04), scale=(1, .85, 1))
    tube([(0.06, -0.10, 0.0), (0.26, -0.16, -0.10), (0.24, -0.18, -0.36)], 0.022, cloth('#8a3a30', weave=26), flat=0.4); tube([(0.0, -0.10, 0.0), (-0.20, -0.16, -0.12), (-0.26, -0.18, -0.32)], 0.022, cloth('#8a3a30', weave=26), flat=0.4)


# ------------------------------------------------------------------ balık
def fish(back, side, belly, L=1.0, H=0.30, spots=None, bars=None, line=None, jaw=0.0, snout=0.0, whisk=0, tail=1.0, fins=None, dors=(0.35, 0.60, 0.16), dors2=None, cooked=0, scale=95, adip=False, gloss=0.6, mouth=None, eye='#d8b040'):
    """burun solda; back/side/belly renkleri; spots (renk, sıklık, eşik); bars (renk, sayı); line (renk, kalınlık)"""
    back, side, belly = rgb(back), rgb(side), rgb(belly)
    nu, nv = 200, 72
    X = np.linspace(0, 1, nu + 1)
    key = [0, 0.03, 0.10, 0.20, 0.34, 0.5, 0.66, 0.80, 0.90, 1.0]
    up = [0.03, 0.22 - snout * 0.15, 0.52 - snout * 0.2, 0.82 - snout * 0.1, 1.0, 0.95, 0.72, 0.42, 0.25, 0.24]
    dn = [0.03, 0.24 - snout * 0.12 + jaw * 0.1, 0.55 - snout * 0.15 + jaw * 0.05, 0.84, 1.0, 0.92, 0.66, 0.38, 0.24, 0.23]
    wd = [0.04, 0.30, 0.58, 0.85, 1.0, 0.92, 0.66, 0.36, 0.18, 0.08]
    sm = lambda Y: np.interp(X, [q[0] for q in catmull(list(zip(key, Y)), 10)], [q[1] for q in catmull(list(zip(key, Y)), 10)])
    U, Dn, W = sm(up) * H, sm(dn) * H, sm(wd) * H * 0.52
    v, f_, uv, col = [], [], [], []
    for i in range(nu + 1):
        for j in range(nv):
            a = 2 * math.pi * j / nv; c, s = math.cos(a), math.sin(a)
            x = (X[i] - 0.5) * 2 * L; z = s * (U[i] if s > 0 else Dn[i]); y = -c * W[i]
            v.append((x, y, z)); uv.append((X[i] * 2.4, j / nv * 1.6))
            t = s   # -1 karın, 1 sırt
            q = min(1, max(0, (t + 0.35) / 0.35)); r = min(1, max(0, (t - 0.12) / 0.55))
            C = [b + (m - b) * q for b, m in zip(belly, side)]; C = [m + (k - m) * r for m, k in zip(C, back)]
            p = Vector((x, y * 0.6, z))
            if bars and t > -0.45:
                w = math.sin(X[i] * bars[1] * math.pi + 0.7 * math.sin(z * 9)); w = max(0, w - 0.35) / 0.65 * min(1, (t + 0.45) * 1.6)
                C = [m + (k - m) * w * 0.8 for m, k in zip(C, rgb(bars[0]))]
            if spots and t > (spots[3] if len(spots) > 3 else -0.2):
                d = noise.voronoi(p * spots[1])[0][0]
                w = max(0, min(1, (spots[2] - d) / 0.06)); C = [m + (k - m) * w * 0.9 for m, k in zip(C, rgb(spots[0]))]
            if line:
                w = math.exp(-((t - 0.10) / line[1]) ** 2) * min(1, X[i] * 5); C = [m + (k - m) * w * 0.8 for m, k in zip(C, rgb(line[0]))]
            if cooked:
                n = noise.fractal(p * 4, 0.9, 2, 4); C = [m * (1 + n * 0.5) for m in C]
                g = math.sin((x * 1.0 + z * 0.9) * 13); 
                if g > 0.72:
                    C = [m * 0.12 for m in C]
            if X[i] < 0.22:    # baş: pulsuz, biraz koyu
                C = [m * 0.88 for m in C]
            col.append(C)
    for i in range(nu):
        for j in range(nv):
            f_.append((i * nv + j, i * nv + (j + 1) % nv, (i + 1) * nv + (j + 1) % nv, (i + 1) * nv + j))
    f_.append(tuple(range(nv))[::-1])
    k = vcol(0.28 if not cooked else 0.35, 0.5 if not cooked else 0.35, 30, coat=gloss, scales=scale if not cooked else 0, nd=0.02, metal_=0.12 if not cooked else 0)
    o = mesh(v, f_, k, sharp=180, uv=uv)
    a_ = o.data.color_attributes.new('col', 'FLOAT_COLOR', 'POINT'); a_.data.foreach_set('color', np.concatenate([np.clip(np.array(col), 0, 1), np.ones((len(col), 1))], 1).astype('f').ravel())
    ux = lambda x: float(np.interp(x, X, U)); dx = lambda x: float(np.interp(x, X, Dn)); wx = lambda x: float(np.interp(x, X, W))
    # yüzgeçler: ışınlı ince yelpaze
    fc = fins or tuple(b * 0.7 + s * 0.3 for b, s in zip(back, side))
    fm = N('yuzgec'); r_ = fm.wave(3.2, 0.5, dirn='X', src='UV', detail=1)
    fm.set(Base_Color=fm.mixc(fm.ramp(r_, (0.3, 0.0), (0.8, 0.75)), fc, shade(fc, -0.55)), Roughness=0.35, Subsurface_Weight=0.2, Coat_Weight=0.4, Normal=fm.bump(r_, 0.6, 0.02), Alpha=1.0)
    def fin(A, B, C_, D_, n=26, m=12, curve=0.0, y=0.0, dy=0.0):
        """A→B kök, D→C uç kenarı"""
        A, B, C_, D_ = map(lambda p: Vector((p[0], 0, p[1])), (A, B, C_, D_))
        def g(u, w):
            p = (A.lerp(B, u)).lerp(D_.lerp(C_, u), w * (1 - curve * math.sin(math.pi * u)) * (1 + 0.03 * math.sin(u * 60)))
            return (p.x, y + dy * w + 0.012 * math.sin(u * 40) * w, p.z)
        grid(g, n * 2, m, fm.m, thick=0.012)
    xx = lambda t: (t - 0.5) * 2 * L
    x0, x1, h = dors
    fin((xx(x0), ux(x0) * 0.92), (xx(x1), ux(x1) * 0.92), (xx(x1) + 0.10 * L, ux(x1) + h * 0.45 * H / 0.3), (xx(x0) + 0.10 * L, ux(x0) + h * H / 0.3), curve=-0.12)
    if dors2:
        x0, x1, h = dors2
        fin((xx(x0), ux(x0) * 0.92), (xx(x1), ux(x1) * 0.92), (xx(x1) + 0.10 * L, ux(x1) + h * 0.5 * H / 0.3), (xx(x0) + 0.08 * L, ux(x0) + h * H / 0.3))
    if adip:
        fin((xx(0.80), ux(0.80) * 0.9), (xx(0.85), ux(0.85) * 0.9), (xx(0.90), ux(0.85) + 0.09), (xx(0.87), ux(0.80) + 0.09))
    fin((xx(0.70), -dx(0.70) * 0.9), (xx(0.82), -dx(0.82) * 0.9), (xx(0.88), -dx(0.82) - 0.08 * H / 0.3), (xx(0.77), -dx(0.70) - 0.17 * H / 0.3))
    fin((xx(0.46), -dx(0.46) * 0.92), (xx(0.52), -dx(0.52) * 0.92), (xx(0.60), -dx(0.52) - 0.10 * H / 0.3), (xx(0.54), -dx(0.46) - 0.15 * H / 0.3), y=-0.05, dy=-0.05)
    fin((xx(0.27), -dx(0.27) * 0.25), (xx(0.275), -dx(0.27) * 0.62), (xx(0.42), -dx(0.27) * 0.95), (xx(0.45), -dx(0.27) * 0.42), y=-wx(0.27) * 0.95, dy=-0.10)
    s = tail; e = xx(1.0)
    fin((e - 0.03, -0.055), (e - 0.03, 0.055), (e + 0.34 * s, 0.36 * s * H / 0.3), (e + 0.34 * s, -0.36 * s * H / 0.3), n=34, curve=0.42 if s > 0.9 else 0.15)
    # göz, ağız, solungaç
    ex, ez = xx(0.105 + snout * 0.05), ux(0.10) * 0.42; ey = -wx(0.105 + snout * 0.05) * 0.86
    if cooked:
        sph(0.035, plain('#e8e2d0', 0.4), (ex, ey, ez), (1, 0.6, 1), seg=20)
    else:
        sph(0.052, plain(eye, 0.2, coat=1), (ex, ey, ez), (1, 0.55, 1), seg=24); sph(0.031, plain('#050505', 0.05, coat=1, ao=0), (ex, ey - 0.018, ez), (1, 0.6, 1), seg=20)
    dk = plain('#2a1a16', 0.6, ao=0) if not cooked else plain('#1a0c06', 0.7, ao=0)
    tube([(xx(0.215), -wx(0.215) * 0.62, ux(0.215) * 0.62), (xx(0.245), -wx(0.245) * 1.0, 0.0), (xx(0.205), -wx(0.205) * 0.78, -dx(0.205) * 0.66)], 0.010, dk, sm=8, sec=8)
    tube([(xx(0.0) - 0.005, -0.004, -0.012), (xx(0.045), -wx(0.045) * 0.98, -0.02 - jaw * 0.03), (xx(0.085 + snout * 0.08), -wx(0.085) * 0.96, -0.035 - jaw * 0.05)], 0.010, dk, sm=6, sec=8)
    if whisk:
        wm = plain(mix(back, (0, 0, 0), 0.3), 0.4)
        for a, b in ((0.42, -0.30), (0.30, -0.42), (0.16, -0.36)):
            tube([(xx(0.03), -wx(0.03) * 0.9, -0.02), (xx(0.03) - a * 0.45 * whisk, -0.16, b * 0.30), (xx(0.03) - a * 0.6 * whisk, -0.16, b * whisk), (xx(0.03) - a * 0.3 * whisk, -0.14, b * 1.5 * whisk)], 0.016, wm, sm=8, radii=[1, .8, .6, .2])
    return xx, ux, dx, wx


FR = (0, -16, 0)     # balıklar çapraz durur: kareyi doldurur


def F(id, **kw):
    def g():
        fish(**kw)
    item(id, el=8, rot=(0, -28, 0))(g)


F('fish_perch', back='#4a5a24', side='#a8a048', belly='#ece2b8', H=0.36, bars=('#2a3414', 13), fins='#c8602a', dors=(0.30, 0.52, 0.24), dors2=(0.56, 0.74, 0.18))
F('fish_bass', back='#26361e', side='#5e7440', belly='#d8d4ae', H=0.40, line=('#1a2412', 0.16), dors=(0.32, 0.50, 0.18), dors2=(0.54, 0.74, 0.24), jaw=0.6, fins='#3e4c2a')
F('fish_trout', back='#5a6048', side='#c0b8a8', belly='#f0eadc', H=0.30, spots=('#181410', 15, 0.27, -0.1), line=('#d0506a', 0.20), adip=True, dors=(0.42, 0.56, 0.20))
F('fish_salmon', back='#38444e', side='#b8bcc0', belly='#f0ece4', H=0.32, spots=('#14161a', 12, 0.22, 0.25), adip=True, dors=(0.42, 0.55, 0.18), fins='#5a5e62', line=('#d89888', 0.22))
F('fish_mackerel', back='#1c4a58', side='#a8c0c4', belly='#f0f0ea', H=0.25, bars=('#0a1c26', 30), dors=(0.32, 0.46, 0.18), dors2=(0.62, 0.72, 0.12), fins='#4a5c60', scale=150, gloss=0.9)
F('fish_cod', back='#5e5430', side='#a49a68', belly='#efe8d0', H=0.34, spots=('#4a3c1c', 9, 0.22, 0.0), dors=(0.28, 0.42, 0.20), dors2=(0.46, 0.62, 0.17), fins='#6a603c', line=('#f0e8cc', 0.05), tail=0.75)
F('fish_catfish', back='#2e2a24', side='#5a5448', belly='#d8cdb8', H=0.32, whisk=1.0, dors=(0.32, 0.42, 0.22), fins='#3a342c', scale=0, tail=0.85, gloss=0.9, eye='#a89048')
F('fish_pike', back='#2e3e1c', side='#6a7a3a', belly='#e8e2bc', H=0.235, snout=1.0, spots=('#d8d49a', 11, 0.20, -0.5), dors=(0.70, 0.84, 0.22), fins='#a8602c')
F('lg_fish_ghost', back='#a8b0ba', side='#dfe4e8', belly='#fbfaf6', H=0.34, spots=('#8a96a4', 12, 0.22, 0.0), adip=True, dors=(0.42, 0.56, 0.20), fins='#c8d0d8', gloss=1.0, eye='#c02a2a', tail=1.15)
F('lg_fish_copper', back='#6a2a0c', side='#d0702a', belly='#f4cc94', H=0.36, spots=('#3a1404', 12, 0.20, 0.2), adip=True, dors=(0.42, 0.56, 0.20), fins='#a8481a', gloss=1.0, tail=1.15, jaw=0.6)
F('lg_fish_whisker', back='#1c1c16', side='#44422e', belly='#a89c78', H=0.40, whisk=1.5, spots=('#14140e', 8, 0.22, -0.2), dors=(0.32, 0.42, 0.24), fins='#28261c', scale=0, tail=0.9, gloss=1.0)
F('lg_fish_jaw', back='#1e2e18', side='#4a6434', belly='#d0cc9c', H=0.27, snout=1.0, jaw=1.0, spots=('#c8c888', 10, 0.20, -0.5), dors=(0.70, 0.84, 0.24), fins='#7a3a20', tail=1.1)


@item('raw_fish', el=12, rot=(0, -24, 0))
def f():
    fish('#4a5a62', '#a8b4b8', '#eeeae0', H=0.33, line=('#7a8a90', 0.12), dors=(0.40, 0.56, 0.18), fins='#6a767a')
    tube([(-0.92, -0.02, 0.0), (-1.10, -0.06, 0.30), (-0.80, -0.04, 0.62), (-0.45, 0.02, 0.78)], 0.026, cloth('#c8a868', weave=30))


@item('cooked_fish', el=14, rot=(0, -24, 0))
def f():
    fish('#5e300e', '#a8622a', '#d8a05a', H=0.33, cooked=1, dors=(0.40, 0.56, 0.16), fins='#4a240c', gloss=0.7)


@item('salted_fish', el=12, rot=(0, -24, 0))
def f():
    fish('#6a6a5c', '#aca68e', '#d8ceb0', H=0.27, dors=(0.40, 0.56, 0.14), fins='#7a7460', gloss=0.1, line=('#8a846c', 0.2))
    s = plain('#f8f6ee', 0.4, '#e0dccc', sss=0.3, sr=(1, 1, 1)); R = random.Random(3)
    for i in range(240):
        x = R.uniform(-0.85, 0.8); z = R.uniform(-0.18, 0.2) * (1 - abs(x) * 0.6); box(0.026, 0.026, 0.024, s, (x, -0.15 * (1 - abs(x) ** 2 * 0.75), z), (R.uniform(0, 90),) * 3, bev=0)
    tube([(-0.92, -0.02, 0.0), (-1.08, -0.06, 0.26), (-0.80, -0.04, 0.55), (-0.5, 0.02, 0.70)], 0.024, cloth('#a88a54', weave=30))


@item('fe_smoked_trout', el=12, rot=(0, -24, 0))
def f():
    fish('#4a2810', '#a05e26', '#d89a4a', H=0.29, spots=('#1e0e06', 16, 0.15, 0.0), dors=(0.42, 0.56, 0.16), adip=True, fins='#5a3012', gloss=0.6)
    c = cloth('#c8a868', weave=30)
    for x, r in ((-0.36, 0.30), (0.30, 0.24)):
        tor(r, 0.022, c, (x, 0, 0), (0, 90, 0), scale=(1, 0.60, 1))
    tube([(-0.36, -0.02, 0.29), (-0.1, 0, 0.60), (0.30, -0.02, 0.23)], 0.020, c)


# ------------------------------------------------------------------ post
def hide_shape(kind='std'):
    """gerilmiş post: gövde, dört bacak, boyun, kuyruk; saat yönünde nokta listesi (x, z)"""
    H = {
        'std': [(0, 1.02), (0.13, 1.00), (0.20, 0.86), (0.30, 0.76), (0.55, 0.80), (0.80, 0.98), (0.92, 0.94), (0.88, 0.80), (0.66, 0.56), (0.53, 0.36), (0.50, 0.0), (0.56, -0.36), (0.70, -0.60), (0.94, -0.86), (0.90, -0.99), (0.76, -0.97), (0.50, -0.76), (0.26, -0.82), (0.10, -0.90)],
        'tail': [(0, 0.98), (0.10, 0.96), (0.17, 0.82), (0.26, 0.72), (0.46, 0.74), (0.66, 0.88), (0.77, 0.84), (0.72, 0.70), (0.54, 0.50), (0.43, 0.30), (0.40, 0.0), (0.45, -0.30), (0.58, -0.50), (0.78, -0.70), (0.74, -0.82), (0.62, -0.80), (0.40, -0.62), (0.20, -0.64), (0.10, -0.70), (0.13, -0.92), (0.15, -1.14), (0.09, -1.34), (0.02, -1.42)],
        'big': [(0, 1.0), (0.20, 0.98), (0.30, 0.84), (0.44, 0.76), (0.70, 0.84), (0.90, 0.90), (0.97, 0.80), (0.86, 0.62), (0.74, 0.42), (0.72, 0.0), (0.76, -0.38), (0.90, -0.62), (0.98, -0.80), (0.88, -0.92), (0.70, -0.86), (0.48, -0.78), (0.22, -0.88), (0.08, -0.94)],
        'rab': [(0.02, 0.76), (0.06, 1.04), (0.12, 1.28), (0.19, 1.30), (0.21, 1.10), (0.16, 0.80), (0.24, 0.62), (0.44, 0.56), (0.56, 0.60), (0.58, 0.50), (0.46, 0.34), (0.42, 0.0), (0.50, -0.34), (0.70, -0.62), (0.74, -0.82), (0.64, -0.84), (0.44, -0.62), (0.20, -0.62), (0.13, -0.74), (0.06, -0.80)],
    }[kind]
    P = H + [(-x, z) for x, z in H[::-1] if x > 0.001]
    return catmull(P, 6, closed=True)


def inside(P, X, Z):
    P = np.array(P); n = len(P); r = np.zeros(len(X), bool)
    for i in range(n):
        x0, z0 = P[i]; x1, z1 = P[(i + 1) % n]
        c = ((z0 > Z) != (z1 > Z)) & (X < (x1 - x0) * (Z - z0) / (z1 - z0 + 1e-12) + x0)
        r ^= c
    return r


def pelt(fn, kind='std', length=0.12, n=42000, r=0.0065, curl=0.22, lift=0.32, seed=1, skin='#8a5a3a', wave=0.05):
    """fn(x, z, rassal) → renk; tüyler sırt çizgisinden dışa ve kuyruğa yatar"""
    P = hide_shape(kind); R = np.random.default_rng(seed)
    sf = lambda x, z: -0.10 * np.cos(np.clip(x * 1.6, -1.5, 1.5)) + wave * np.sin(x * 4 + z * 3 + seed) * np.abs(x) + 0.03 * np.sin(z * 5 + seed)
    o = poly([(x * 0.985, z * 0.985) for x, z in P], 0.04, leather(skin, rough=0.8), 0.01)
    warp(o, lambda x, y, z: (x, y + float(sf(np.array(x), np.array(z))) + 0.03, z))
    X, Z = [], []
    tot = 0
    while tot < n:
        x, z = R.uniform(-1, 1, n), R.uniform(-1.45, 1.35, n); k = inside(P, x, z); X.append(x[k]); Z.append(z[k]); tot += k.sum()
    X, Z = np.concatenate(X)[:n], np.concatenate(Z)[:n]
    Y = sf(X, Z)
    d = np.stack([np.sign(X) * np.minimum(1, np.abs(X) * 3.0) * 0.75, np.full(n, -lift * 2.2), -0.9 + 0.2 * np.abs(X)], 1)
    d += R.normal(size=(n, 3)) * 0.16
    C, L = np.zeros((n, 3)), np.zeros(n)
    for i in range(n):
        c, k = fn(X[i], Z[i], R.random()); C[i] = rgb(c); L[i] = k
    b = R.uniform(0.62, 1.25, (n, 1))
    strands(np.stack([X, Y, Z], 1), d, length * L * R.uniform(0.7, 1.25, n), C * b, r=r, curl=curl, seed=seed)


def nz(x, z, f, s=0):
    return noise.fractal(Vector((x * f + s * 3.1, z * f, s * 7.7)), 0.9, 2, 3)


def lerp3(stops, t):
    for (a, c), (b, d) in zip(stops, stops[1:]):
        if t <= b:
            return mix(c, d, max(0, min(1, (t - a) / (b - a + 1e-9))))
    return rgb(stops[-1][1])


def pel(id, kind, stops, **kw):
    """stops: sırttan (0) kenara (1) renk geçişi; ek: noktalar, kuyruk, bacak, yele"""
    sp = {k: kw.pop(k) for k in list(kw) if k in ('tail', 'legs', 'spots', 'mane', 'head', 'rump', 'nf', 'na', 'stripe')}
    W = {'std': 0.62, 'tail': 0.52, 'big': 0.86, 'rab': 0.50}[kind]
    def fn(x, z, q):
        t = abs(x) / W + sp.get('na', 0.35) * nz(x, z, sp.get('nf', 3.0), len(id)); k = 1.0
        c = lerp3(stops, max(0, min(1, t)))
        if 'legs' in sp and abs(x) > W * 0.92:
            c = mix(c, sp['legs'], min(1, (abs(x) - W * 0.92) * 6)); k = 0.7
        if 'mane' in sp and z > 0.45 and abs(x) < 0.45:
            c = mix(c, sp['mane'][0], min(1, (z - 0.45) * 4)); k = sp['mane'][1]
        if 'stripe' in sp and abs(x) < 0.07 + 0.02 * nz(x, z, 6):
            c = sp['stripe'][0]; k = sp['stripe'][1]
        if 'rump' in sp and z < -0.56 and abs(x) < 0.32:
            c = mix(c, sp['rump'], min(1, (-0.56 - z) * 9))
        if 'spots' in sp:
            d = noise.voronoi(Vector((x * sp['spots'][1], z * sp['spots'][1], 0)))[0][0]
            if d < sp['spots'][2]:
                c = sp['spots'][0]
        if 'tail' in sp and kind == 'tail' and z < -0.72:
            c = mix(sp['tail'][0], sp['tail'][1], max(0, min(1, (-1.14 - z) * 9))); k = sp['tail'][2]
        return c, k
    def g():
        pelt(fn, kind, **kw)
        if id.startswith('lg_'):
            pass
    item(id, el=6, rot=(-8, 0, 0))(g)


pel('rabbit_pelt', 'rab', [(0, '#6a5440'), (0.5, '#9a8268'), (0.85, '#c8b89c'), (1, '#ece4d4')], length=0.13, legs='#d8ccb4')
pel('deer_hide', 'std', [(0, '#6e3e1c'), (0.55, '#a86a34'), (0.85, '#c08a52'), (1, '#e8d4b0')], length=0.075, rump='#f0e6d0', legs='#a87a4a')
pel('elk_hide', 'big', [(0, '#5e3c20'), (0.5, '#8e6238'), (1, '#b08a5c')], length=0.09, mane=('#2e1a0e', 1.6), rump='#d8bc88', legs='#4a2e1a')
pel('prong_hide', 'std', [(0, '#a8682c'), (0.5, '#c88a48'), (0.68, '#d89c5c'), (0.76, '#f2e8d4'), (1, '#f6efe0')], length=0.07, rump='#fbf6ea', stripe=('#6a3c18', 1.0), na=0.18)
pel('wolf_pelt', 'tail', [(0, '#2e2c2a'), (0.35, '#5a5854'), (0.7, '#94908a'), (1, '#cfc8bc')], length=0.17, tail=('#6a6660', '#1c1a18', 1.5), legs='#b8a88c', mane=('#4a4744', 1.3))
pel('coyote_pelt', 'tail', [(0, '#5a4630'), (0.4, '#947a58'), (0.75, '#bca27c'), (1, '#e4d6bc')], length=0.14, tail=('#8a7252', '#241c14', 1.4), legs='#b87e4a')
pel('fox_pelt', 'tail', [(0, '#a83c10'), (0.5, '#d06420'), (0.78, '#e08a40'), (1, '#f4ead8')], length=0.15, tail=('#c8561c', '#fbf6ec', 2.0), legs='#1c1410')
pel('bear_pelt', 'big', [(0, '#1e120a'), (0.5, '#3a2414'), (1, '#5a3a20')], length=0.19, n=46000, r=0.0075, legs='#170e08')
pel('bison_hide', 'big', [(0, '#3a2412'), (0.5, '#5e3c20'), (1, '#6e4a2a')], length=0.10, mane=('#1c100a', 2.4), legs='#2a1a0e', curl=0.9, r=0.008)
pel('cougar_pelt', 'tail', [(0, '#a0703c'), (0.6, '#c8985e'), (0.85, '#dcb884'), (1, '#f2e6d0')], length=0.07, tail=('#b8864c', '#2e1c10', 1.3), legs='#d0a870')
pel('boar_hide', 'std', [(0, '#17110d'), (0.5, '#3a2c22'), (1, '#5e4a3a')], length=0.15, r=0.010, n=22000, curl=0.08, stripe=('#0e0a08', 1.9), skin='#6a4a3a')
pel('horse_hide', 'big', [(0, '#5a2c12'), (0.6, '#7e4420'), (1, '#8e542c')], length=0.05, stripe=('#120c08', 3.6), legs='#17100c', na=0.2)
pel('lg_ghost_pelt', 'tail', [(0, '#c4ccd6'), (0.4, '#e6eaee'), (1, '#fbfbf8')], length=0.20, tail=('#e8ecf0', '#b8c4d0', 1.7), mane=('#f4f6f8', 1.4))
pel('lg_scar_pelt', 'big', [(0, '#140a06'), (0.5, '#3a1c0e'), (1, '#6a3c1e')], length=0.22, n=46000, r=0.0075, stripe=('#0c0604', 1.3), legs='#0e0704')
pel('lg_gold_pelt', 'tail', [(0, '#b8741a'), (0.5, '#e0a434'), (0.85, '#f0c868'), (1, '#fbecc0')], length=0.09, tail=('#d8982c', '#5a2e0a', 1.4), spots=('#a86414', 9, 0.13))
pel('lg_crown_hide', 'big', [(0, '#5a2a12'), (0.5, '#94521f'), (1, '#c08444')], length=0.10, mane=('#241008', 1.9), rump='#ecc890', legs='#3a1c0e', spots=('#e8c088', 7, 0.10))
pel('lg_iron_hide', 'big', [(0, '#0c0a0a'), (0.5, '#1e1a1a'), (1, '#36302e')], length=0.12, mane=('#080606', 2.6), curl=0.95, r=0.008)


def reptile(c1, c2, c3, seed=1, dark=None):
    P = hide_shape('std')
    k = N('pul'); sp = k.n('SeparateXYZ'); k.l(k.co(), sp.inputs[0]); ax = k.math('ABSOLUTE', sp.outputs[0])
    vo = k.n('TexVoronoi', feature='F1'); vo.inputs['Scale'].default_value = 17; k.l(k.co((1, 1, 0.8)), vo.inputs['Vector'])
    ed = k.voro(17, 'DISTANCE_TO_EDGE', (1, 1, 0.8), 0.7); n = k.noise(3, 5)
    base = k.ramp(k.math('ADD', ax, k.math('MULTIPLY', k.math('SUBTRACT', n, 0.5), 0.3)), (0.05, c1), (0.35, c2), (0.62, c3))
    base = k.mixc(k.ramp(ed, (0.0, 0.85), (0.07, 0.0)), base, shade(c1, -0.7)); base = k.mixc(0.10, base, vo.outputs[1], 'SOFT_LIGHT')
    h = k.ramp(ed, (0.0, 0.0), (0.16, 1.0))
    k.set(Base_Color=k.mixc(0.7, base, k.ao(), 'MULTIPLY'), Roughness=0.42, Coat_Weight=0.12, Normal=k.bump(h, 0.8, 0.03))
    sf = lambda x, z: -0.12 * math.cos(min(1.5, abs(x) * 1.6)) + 0.05 * math.sin(x * 4 + z * 3) * abs(x) + 0.03 * math.sin(z * 5)
    # gövde dokusu düzgün aksın diye ızgara + kesim yerine kenarı pahlı biçim
    o = poly(P, 0.07, k.m, 0.02); warp(o, lambda x, y, z: (x, y + sf(x, z), z))
    m = plain(shade(c1, -0.2), 0.4, shade(c1, -0.6), 5, 0.6, 12, coat=0.3)
    for j in range(17):
        z = 0.86 - j * 0.105
        for x, s in ((0.045, 1), (0.16, 0.85)):
            for q in (-1, 1):
                r = 0.062 * s * (1 - 0.35 * abs(z))
                lathe([(r, 0), (r * 0.7, r * 0.5), (0.004, r * 1.25)], m, seg=10, loc=(x * q, sf(x * q, z) - 0.03, z), rot=(90 - 24, 0, 0), scale=(1, 1.5, 1), sharp=180)


@item('gator_skin', el=6, rot=(-8, 0, 0))
def f():
    reptile('#2a3218', '#4a5230', '#8a8458')


@item('lg_tooth_skin', el=6, rot=(-8, 0, 0))
def f():
    reptile('#141c10', '#2c3a22', '#6a6a48', 2)


@item('snake_skin', el=22)
def f():
    k = N('yilan'); uv = k.n('UVMap'); mp = k.n('Mapping'); k.l(uv.outputs[0], mp.inputs[0]); mp.inputs['Scale'].default_value = (34, 3.0, 1)
    vo = k.n('TexVoronoi', feature='DISTANCE_TO_EDGE'); vo.inputs['Scale'].default_value = 5; k.l(mp.outputs[0], vo.inputs['Vector'])
    sp = k.n('SeparateXYZ'); k.l(uv.outputs[0], sp.inputs[0])
    a = k.math('ABSOLUTE', k.math('SUBTRACT', k.math('FRACT', k.math('MULTIPLY', sp.outputs[0], 17)), 0.5)); b = k.math('ABSOLUTE', k.math('SUBTRACT', sp.outputs[1], 0.5))
    d = k.math('ADD', k.math('MULTIPLY', a, 1.0), k.math('MULTIPLY', b, 1.5))
    c = k.ramp(d, (0.0, '#5a3a1a'), (0.30, '#4a2c12'), (0.36, '#1a0e06'), (0.42, '#ecdcae'), (0.50, '#b8965a'), (0.9, '#c8ae78'))
    e = k.ramp(vo.outputs[0], (0.0, 0.0), (0.12, 1.0)); c = k.mixc(k.math('SUBTRACT', 1.0, e), c, '#2a1a0c')
    k.set(Base_Color=k.mixc(0.7, c, k.ao(), 'MULTIPLY'), Roughness=0.3, Coat_Weight=0.4, Normal=k.bump(e, 0.7, 0.02))
    Q = catmull([(-1.0, 0.30, 0.55), (-0.70, 0.0, 0.20), (-0.20, -0.30, 0.10), (0.45, -0.32, 0.12), (0.85, 0.05, 0.22), (0.55, 0.42, 0.42), (0.0, 0.42, 0.55), (-0.30, 0.15, 0.72), (0.10, -0.05, 0.90), (0.75, 0.05, 1.05), (1.15, 0.0, 1.30)], 26)
    def g(u, v):
        i = min(len(Q) - 2, int(u * (len(Q) - 1))); p, q = Vector(Q[i]), Vector(Q[i + 1]); t = (q - p).normalized(); s = t.cross(Vector((0, 0.55, 0.85))).normalized()
        w = 0.21 * min(1, 0.25 + u * 9) * min(1, 0.10 + (1 - u) * 3.2)
        n = s.cross(t); x = (v - 0.5) * 2
        return p + s * (w * x) + n * (-0.07 * x * x)
    grid(g, 260, 10, k.m, thick=0.02)
    return dict(el=30)


# ------------------------------------------------------------------ tüy, boynuz, diş, pençe
@item('feather', el=8, rot=(0, 34, 0))
def f():
    q = plain('#efe6d2', 0.4, '#b8a27c', sss=0.3)
    S = catmull([(0, 0, -1.25), (0.02, 0, -0.6), (-0.03, 0, 0.2), (-0.16, 0, 1.0)], 40)
    tube(S[::6] + [S[-1]], 0.022, q, sm=3, radii=[1.1] + [1 - i / (len(S) // 6 + 1) * 0.85 for i in range(len(S[::6]))])
    P, Dr, L, C = [], [], [], []; R = random.Random(3)
    a, b, wh = np.array(rgb('#4a3220')), np.array(rgb('#8e6a46')), np.array(rgb('#ece2cc'))
    for i, p in enumerate(S):
        t = i / (len(S) - 1)
        if t < 0.24:
            continue
        u = (t - 0.24) / 0.76; w = 0.34 * math.sin(math.pi * min(1, u * 0.93 + 0.07)) ** 0.55 * (1 - 0.25 * u)
        for s in (-1, 1):
            for j in range(9):
                k = s * (1.0 if s > 0 else 0.62)
                pp = (p[0], p[1] + R.uniform(-.01, .01), p[2] + R.uniform(-.008, .008)); P.append(pp); Dr.append((k, R.uniform(-.05, .05), 0.72 + 0.4 * u)); L.append(w * R.uniform(0.94, 1.02) * (1.25 if s > 0 else 1.0))
                bar = 0.5 + 0.5 * math.sin(u * 34); c = a + (b - a) * bar if bar > 0.35 else a
                if u > 0.90 or bar > 0.90:
                    c = wh * 0.9
                C.append(np.array(c) * R.uniform(0.75, 1.2))
    strands(P, Dr, L, C, r=0.0060, k=5, curl=0.03, droop=(0, 0, 0.35), taper=False)
    dn = [(0.0 + R.uniform(-.01, .01), 0, -0.66 + R.random() * 0.12) for _ in range(500)]
    strands(dn, [(R.uniform(-1, 1), R.uniform(-.6, .6), R.uniform(-.4, .6)) for _ in dn], [R.uniform(.08, .2) for _ in dn], [wh * 0.9] * len(dn), r=0.003, curl=0.8)


def antlers(m, n=1, s=1.0, pts=1.0):
    for q in ((-1, 1) if n == 2 else (1,)):
        X = lambda x: x * q
        main = [(X(0.10), 0, 0), (X(0.22), 0.03, 0.30), (X(0.52), 0.05, 0.70), (X(0.72), 0.0, 1.20), (X(0.62), -0.08, 1.75), (X(0.40), -0.12, 2.10)]
        def tn(P, r, ra):
            o = tube([(X(x), y, z) for x, y, z in P], r, m, sm=8, radii=ra, sec=18); disp(o, 0.018, 7, 2)
        o = tube(main, 0.105 * s, m, sm=10, radii=[1.25, 1.0, 0.9, 0.78, 0.55, 0.10], sec=22); disp(o, 0.02, 6, 1)
        tor(0.135 * s, 0.05, m, (X(0.10), 0, 0.03), (0, 18 * q, 0))
        tn([(0.18, 0.02, 0.18), (0.10, -0.24, 0.30), (0.08, -0.36, 0.56)], 0.07 * s, [1, .75, .1])
        tn([(0.40, 0.05, 0.55), (0.24, -0.10, 0.80), (0.18, -0.12, 1.12)], 0.065 * s, [1, .75, .1])
        tn([(0.69, 0.02, 1.05), (0.94, -0.06, 1.28), (1.02, -0.08, 1.62)], 0.062 * s, [1, .75, .1])
        tn([(0.70, -0.02, 1.42), (0.42, -0.14, 1.62), (0.28, -0.16, 1.88)] if n == 1 else [(0.70, -0.02, 1.42), (0.90, -0.10, 1.70), (0.94, -0.12, 2.02)], 0.055 * s, [1, .75, .1])


HORN = lambda c='#c8a878', c2='#6a4626', t='#efe2c6': antler_m(c, c2, t)


def antler_m(c, c2, t):
    k = N('boynuz'); g = k.noise(3, 6, 0.65, (2.4, 2.4, 0.9)); f_ = k.noise(12, 5, 0.7, (3, 3, 0.5))
    col = k.ramp(g, (0.25, c2), (0.5, c), (0.8, t)); col = k.mixc(k.edge(0.05), col, t)
    k.set(Base_Color=k.mixc(0.8, col, k.ao(), 'MULTIPLY'), Roughness=0.5, Normal=k.bump(f_, 0.7, 0.03), Subsurface_Weight=0.08)
    return k.m


@item('antler', el=8, rot=(0, -16, 0))
def f():
    antlers(HORN())


@item('lg_crown_antler', el=8)
def f():
    m = HORN('#d8b47c', '#5a3014', '#fbeecb')
    antlers(m, 2, 1.1)
    sk = plain('#d8c8a8', 0.7, '#a08a64', 5, 0.6, 14); blob(0.26, sk, (0, 0.03, -0.06), (1.25, 0.8, 0.75), 0.12, 2, 3)


@item('lg_iron_horn', el=14)
def f():
    k = N('karaboynuz'); w = k.wave(3.2, 2.5, dirn='Z', stretch=(0.4, 0.4, 2.2)); n = k.noise(4, 6)
    col = k.mixc(0.5, k.ramp(n, (0.3, '#0a0808'), (0.7, '#2e2826')), k.ramp(w, (0.2, '#3a3432'), (0.8, '#ffffff')), 'MULTIPLY'); col = k.mixc(k.edge(0.04), col, '#9a948a')
    k.set(Base_Color=k.mixc(0.7, col, k.ao(), 'MULTIPLY'), Roughness=0.26, Coat_Weight=0.4, Normal=k.bump(w, 0.45, 0.03, k.bump(n, 0.4, 0.03)))
    o = tube([(-0.80, 0, -0.55), (-0.30, 0, -0.72), (0.35, 0, -0.55), (0.80, 0, 0.0), (0.92, 0, 0.60), (0.72, 0, 1.12)], 0.36, k.m, sm=12, radii=[1.0, 0.95, 0.80, 0.55, 0.32, 0.10], sec=40)
    s = metal('#8a9096', 0.3, '#2a2420', '#e8ecee'); lathe([(0.115, 0), (0.105, 0.18), (0.035, 0.40), (0.012, 0.46)], s, loc=(0.80, 0, 0.90), rot=(0, -22, 0)); tor(0.115, 0.022, s, (0.80, 0, 0.92), (0, -22, 0))
    tor(0.36, 0.05, plain('#6a5a44', 0.8, '#3a2c1c', 6, .8), (-0.80, 0, -0.55), (0, 106, 0)); sph(0.34, plain('#c8b48c', 0.8, '#7a6444', 7, 1, 12), (-0.80, 0, -0.55), (0.25, 1, 1), (0, 16, 0))


@item('lg_tooth_fang', el=12, rot=(0, 20, 0))
def f():
    k = N('dis'); g = k.noise(3, 6, 0.6, (5, 5, 0.6)); sp = k.n('SeparateXYZ'); k.l(k.co(), sp.inputs[0])
    col = k.mixc(k.ramp(sp.outputs[2], (0.0, 0.85), (0.55, 0.0)), k.ramp(g, (0.3, '#d0b070'), (0.7, '#f0e2b8')), '#6a4a22')
    col = k.mixc(k.ramp(k.voro(3.2, 'DISTANCE_TO_EDGE', (2, 2, 0.5)), (0.0, 0.7), (0.02, 0.0)), col, '#4a3014')
    k.set(Base_Color=k.mixc(0.7, col, k.ao(), 'MULTIPLY'), Roughness=0.24, Coat_Weight=0.6, Subsurface_Weight=0.2, Normal=k.bump(g, 0.35, 0.03))
    tube([(0.0, 0, -0.15), (0.04, 0, 0.35), (0.02, 0, 0.95), (-0.16, 0, 1.55), (-0.46, 0, 2.02)], 0.42, k.m, sm=12, radii=[0.86, 1.0, 0.82, 0.48, 0.05], sec=40, flat=0.8)
    c = leather('#3a2414'); tor(0.40, 0.035, c, (0.02, 0, 0.02), scale=(1, .8, 1)); tor(0.41, 0.035, c, (0.02, 0, 0.10), scale=(1, .8, 1)); tube([(0.05, -0.34, 0.06), (0.16, -0.42, -0.18), (0.10, -0.42, -0.42)], 0.03, c)


@item('lg_scar_claw', el=12, rot=(0, -8, 0))
def f():
    k = N('pence'); g = k.noise(3, 7, 0.65, (5, 5, 0.6)); col = k.ramp(g, (0.3, '#0e0a08'), (0.62, '#3a2a20'), (0.8, '#7a6248'))
    col = k.mixc(k.edge(0.06), col, '#b09a78')
    k.set(Base_Color=k.mixc(0.7, col, k.ao(), 'MULTIPLY'), Roughness=0.22, Coat_Weight=0.6, Normal=k.bump(g, 0.4, 0.03))
    tube([(-0.35, 0, -0.55), (-0.30, 0, 0.0), (-0.02, 0, 0.62), (0.48, 0, 1.02), (1.02, 0, 1.08)], 0.36, k.m, sm=12, radii=[0.95, 1.0, 0.74, 0.42, 0.04], sec=36, flat=0.62)
    o = blob(0.44, plain('#4a2c18', 0.8, '#1e1008', 5, .8, 12), (-0.36, 0, -0.62), (0.95, 0.66, 0.55), 0.1, 2, 2)
    fur(o, 9000, 0.22, '#3a2010', '#140a05', flow=(-0.3, 0, -1), lift=0.35, r=0.007)
    c = leather('#7a4c26'); tor(0.36, 0.04, c, (-0.33, 0, -0.32), (0, 6, 0), scale=(1, .66, 1)); tor(0.36, 0.04, c, (-0.33, 0, -0.23), (0, 6, 0), scale=(1, .66, 1))


# ------------------------------------------------------------------ taş, maden
def rock(c, c2, spec=None, seed=2, s=(1, .8, .82), metal_=0, spk=0.0, amp=0.34):
    k = N('kaya'); n = k.noise(3, 8, 0.65); col = k.ramp(n, (0.3, c2), (0.7, c)); r = 0.75
    if spec:
        v = k.noise(2.2, 8, 0.7, dist=1.2); m_ = k.ramp(v, (0.55, 0.0), (0.60, 1.0)); col = k.mixc(m_, col, spec[0])
        k.set(Metallic=m_ if spec[1] else 0.0); rr = k.n('MapRange'); k.l(m_, rr.inputs[0]); rr.inputs[3].default_value, rr.inputs[4].default_value = 0.8, spec[2]; r = rr.outputs[0]
        if len(spec) > 3:
            k.set(Emission_Color=rgb(spec[0]), Emission_Strength=k.math('MULTIPLY', m_, spec[3]))
    col = k.mixc(k.edge(0.05), col, shade(c, 0.35)); 
    k.set(Base_Color=k.mixc(0.85, col, k.ao(), 'MULTIPLY'), Roughness=r, Normal=k.bump(k.noise(9, 8, 0.75), 0.8, 0.06))
    o = blob(1.0, k.m, (0, 0, 0.7), s, amp, 1, seed, 5, facet=1.35, sharp=30); disp(o, 0.05, 3, seed)
    return o


@item('silver_ore', el=22)
def f():
    rock('#6e6a66', '#3e3a38', ('#e6eaee', 1, 0.22), 3)


@item('iron_ore', el=22)
def f():
    rock('#6a4a3c', '#36221a', ('#b8562a', 0, 0.6), 7); 


@item('meteorite', el=22)
def f():
    rock('#2c2828', '#100e0e', ('#ff7a1c', 0, 0.5, 5.0), 11, (0.95, .85, .9), amp=0.26)


@item('gold_nugget', el=24)
def f():
    g = metal('#f0b83c', 0.24, '#8a5208', '#fff0b0', dirt_a=0.6, dscale=4)
    o = blob(0.9, g, (0, 0, 0.55), (1.1, .8, .72), 0.30, 1.5, 6, 6); disp(o, 0.05, 6, 2)
    blob(0.16, g, (0.95, -0.55, 0.12), (1.2, .9, .8), 0.35, 2, 3, 4); blob(0.11, g, (-0.90, -0.62, 0.09), (1, 1, .8), 0.35, 2, 5, 4)


@item('arrowhead', el=10, rot=(0, 24, 0))
def f():
    k = N('cakmak'); n = k.noise(2, 6, 0.6); f_ = k.voro(4.2, 'SMOOTH_F1', (1, 1, 0.9)); g = k.noise(8, 6)
    k.set(Base_Color=k.mixc(0.7, k.mixc(k.edge(0.04), k.ramp(n, (0.3, '#4a3c34'), (0.5, '#86705c'), (0.72, '#b89c7c')), '#dccab0'), k.ao(), 'MULTIPLY'), Roughness=0.3, Coat_Weight=0.25, Normal=k.bump(f_, 1.0, 0.10, k.bump(g, 0.2, 0.02)))
    P = [(0, 1.30), (0.14, 0.98), (0.30, 0.56), (0.46, 0.08), (0.56, -0.36), (0.50, -0.50), (0.24, -0.42), (0.20, -0.54), (0.30, -0.86), (0.14, -0.80), (0, -0.74)]
    P = P + [(-x, z) for x, z in P[::-1] if x > 0]
    Q = catmull(P, 5, True); R = random.Random(2); Q = [(x * (1 + R.uniform(-.05, .02)), z + R.uniform(-.012, .012)) for x, z in Q]
    n_ = len(Q); v = [(x, 0, z) for x, z in Q]; f2 = []
    for s in (-1, 1):
        for t, y in ((0.62, 0.085), (0.26, 0.13)):
            v += [(x * t, s * y, z * (0.3 + 0.7 * t) + 0.0) for x, z in Q]
        c = len(v); v.append((0, s * 0.14, 0.0)); a, b = c - 2 * n_, c - n_
        for i in range(n_):
            j = (i + 1) % n_; q = [(i, j, a + j, a + i), (a + i, a + j, b + j, b + i), (b + i, b + j, c)]; f2 += q if s < 0 else [t_[::-1] for t_ in q]
    mesh(v, f2, k.m, sharp=30)
    c = leather('#5a3a20')
    for z in (-0.52, -0.58, -0.64, -0.70):
        tor(0.21, 0.026, c, (0, 0, z), scale=(1, .62, 1), rot=(0, 5, 0))


@item('dino_bone', el=14, rot=(0, 42, 0))
def f():
    k = N('fosil'); n = k.noise(3, 8, 0.65); cr = k.voro(3.4, 'DISTANCE_TO_EDGE'); col = k.ramp(n, (0.3, '#6a4e34'), (0.55, '#a88a64'), (0.75, '#d0b890')); col = k.mixc(k.ramp(cr, (0.0, 0.8), (0.018, 0.0)), col, '#2a1a10')
    k.set(Base_Color=k.mixc(0.8, col, k.ao(), 'MULTIPLY'), Roughness=0.75, Normal=k.bump(k.noise(9, 8, .7), 0.7, 0.04))
    o = lathe([(0.001, -1.2), (0.30, -1.18), (0.42, -1.0), (0.34, -0.78), (0.20, -0.5), (0.17, 0), (0.20, 0.5), (0.34, 0.78), (0.42, 1.0), (0.30, 1.18), (0.001, 1.2)], k.m, sm=8, sharp=180); disp(o, 0.07, 2, 2)
    for x, z in ((0.26, -1.12), (-0.26, -1.12), (0.28, 1.10), (-0.24, 1.14)):
        blob(0.27, k.m, (x, 0, z), (1, .95, 1), 0.15, 2, int(z * 9 + x * 30), 4)
