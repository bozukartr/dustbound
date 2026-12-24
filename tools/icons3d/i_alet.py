"""Aletler, at takımı, belgeler"""
from lib import *
from i_silah import twist, fine, coil, rope_mat

DK = lambda: plain('#120c08', 0.8, ao=0)
HANDLE = lambda ax='z': wood('#a8743c', '#6a4018', ax, 1.2, 0.45, '#d0a878')


@item('axe', el=12, rot=(0, 34, 0))
def f():
    w = HANDLE(); m = metal('#6a7076', 0.36, '#3a2c22', '#c8ced2', dirt_a=.6); e = metal('#d8dcde', 0.16, '#8a8480', '#ffffff', dirt_a=.2)
    P = [(0.0, 0, -1.35), (0.05, 0, -1.22), (0.02, 0, -0.9), (-0.03, 0, -0.2), (0.0, 0, 0.5), (0.0, 0, 1.10)]
    tube(P, 0.085, w, sm=8, radii=[1.5, 1.35, .95, 1, 1, .95], flat=1.35)
    d = 'M-22 -14 L4 -16 C22 -18 38 -28 52 -34 C62 -14 64 10 56 36 C42 24 24 16 6 14 L-22 13 C-25 5 -25 -6 -22 -14Z'
    o = poly(d, 0.27, m, 0.05, (0, 0, 0.88), s=0.0135)
    warp(o, lambda x, y, z: (x, y * (1 if x < 0.10 else max(0.05, 1 - (x - 0.10) / 0.72)), z))
    o = poly('M43 -30 C48 -32 50 -33 52 -34 C62 -14 64 10 56 36 C52 32 49 30 46 28 C52 8 50 -14 43 -30Z', 0.09, e, 0.01, (0, 0, 0.88), s=0.0136); warp(o, lambda x, y, z: (x, y * max(0.05, 1.7 - (x - 0.10) / 0.42), z))
    box(0.05, 0.10, 0.05, steel(), (0, 0, 1.11), bev=0.01)
    l = leather('#5a3018')
    for i in range(7):
        tor(0.096, 0.020, l, (0.0, 0, -0.80 + i * 0.042), (0, -4, 0), scale=(1, 1.35, 1))


@item('pickaxe', el=12, rot=(0, 34, 0))
def f():
    w = HANDLE(); m = metal('#5e646a', 0.42, '#4a2c1a', '#c0c6ca', dirt_a=.7)
    tube([(0, 0, -1.4), (0, 0, -0.5), (0, 0, 0.6), (0, 0, 1.12)], 0.088, w, sm=6, radii=[1.1, .9, 1.0, 1.25], flat=1.3)
    tube([(-1.10, 0, 0.52), (-0.70, 0, 0.82), (-0.25, 0, 0.98), (0, 0, 1.0), (0.25, 0, 0.98), (0.66, 0, 0.84), (1.05, 0, 0.58)], 0.12, m, sm=10, radii=[.10, .62, .95, 1.05, .95, .68, .45], flat=1.0, sec=8)
    o = box(0.30, 0.10, 0.34, m, (1.02, 0, 0.60), (0, 40, 0), bev=0.02); warp(o, lambda x, y, z: (x, y * max(.12, .55 - x * 2.4), z))
    lathe([(0.15, -0.17), (0.17, -0.15), (0.17, 0.15), (0.15, 0.17), (0.09, 0.17), (0.09, -0.17)], m, loc=(0, 0, 1.0), sq=2)


@item('shovel', el=12, rot=(0, 34, 0))
def f():
    w = HANDLE(); m = metal('#6e757b', 0.36, '#4a2e1c', '#d0d6da', dirt_a=.7)
    tube([(0, 0, -0.15), (0, 0, 1.45)], 0.072, w, sm=0)
    tube([(-0.24, 0, 1.68), (0.24, 0, 1.68)], 0.070, w, sm=0); tube([(-0.02, 0, 1.40), (-0.20, 0, 1.50), (-0.23, 0, 1.68)], 0.036, m); tube([(0.02, 0, 1.40), (0.20, 0, 1.50), (0.23, 0, 1.68)], 0.036, m)
    lathe([(0.075, 0), (0.088, 0.02), (0.088, 0.5), (0.075, 0.52)], m, loc=(0, 0, -0.42))
    def g(u, v):
        x = (u - 0.5) * 2; W_ = 0.44 * (min(1, 0.80 + v * 1.4) if v < 0.15 else 1) * (1 - max(0, (v - 0.62) / 0.38) ** 2.2); z = -0.36 - 1.05 * v
        return (x * W_, 0.10 * x * x - 0.09 - 0.05 * math.sin(v * 3), z)
    grid(g, 40, 40, m, thick=0.022)
    tube([(0, -0.10, -0.38), (0, -0.13, -0.62), (0, -0.115, -0.95)], 0.05, m, radii=[1.4, .9, .1]); tube([(-0.36, -0.04, -0.36), (0.36, -0.04, -0.36)], 0.030, m, sm=0)
    dr = plain('#5a3a22', 1, '#2e1c0e', 6, 1, 14); R = random.Random(2)
    for i in range(12):
        blob(0.06, dr, (R.uniform(-.2, .2), -0.12, -1.0 - R.random() * 0.32), (1.4, .4, 1), 0.4, 3, i, 3)


@item('firewood', el=26)
def f():
    bk = N('kabuk'); g = bk.noise(2.2, 8, .7, (0.6, 3.5, 3.5), dist=.6); bk.set(Base_Color=bk.mixc(0.85, bk.ramp(g, (0.32, '#2a1a10'), (0.68, '#6e4e34')), bk.ao(), 'MULTIPLY'), Roughness=.95, Normal=bk.bump(g, 1.0, .10))
    en = N('kesit'); w = en.wave(5.5, 1.6, kind='RINGS', dirn='Z', detail=3); cr = en.voro(3, 'DISTANCE_TO_EDGE', (3, 3, 1)); en.set(Base_Color=en.mixc(0.7, en.mixc(en.ramp(cr, (0, .6), (.03, 0)), en.ramp(w, (0.2, '#b07a40'), (0.8, '#e4bc82')), '#5a3414'), en.ao(), 'MULTIPLY'), Roughness=.8, Normal=en.bump(w, .3, .02))
    def log(y, z, r, L, sd, split=False):
        with Grp((0.05 * math.sin(sd * 3), y, z), (sd * 50, 90, 3 * math.sin(sd * 5))):
            if split:
                P = [(0, 0)] + [(r * 1.5 * math.cos(a), r * 1.5 * math.sin(a)) for a in np.linspace(0, 1.75, 14)]
                o = poly(P, L, bk.m, .01, flat=True); poly([(x * .93 + .015, y_ * .93 + .015) for x, y_ in P], L + .012, en.m, .004, flat=True); box(0.004, 0.004, 0.004, en.m)
            else:
                o = lathe([(r * .97, -L / 2)] + [(r, -L / 2 + L * i / 14) for i in range(15)] + [(r * .97, L / 2)], bk.m, sharp=180); disp(o, .05, 3, sd)
                for q in (-1, 1):
                    cyl(r * .93, .02, en.m, (0, 0, q * (L / 2 + (.0 if q > 0 else -.0)) - .01), bev=.004)
    for i, (y, z, r) in enumerate([(-0.52, 0.25, .25), (0.0, 0.26, .26), (0.52, 0.25, .25), (-0.26, 0.68, .24), (0.26, 0.69, .25), (0.0, 1.10, .23)]):
        log(y, z, r, 1.7 + .1 * math.sin(i * 4), i + 1)
    return dict(rot=(0, 0, 38))


@item('bedroll', el=24)
def f():
    c = cloth('#6e4a34', '#4a2e1e', 34, .95, .7, pat=('serit', '#c8a468', 1.05, 'Y')); 
    # rulo: sarmal uç yüzü
    P = [((0.05 + .0038 * i) * math.cos(i * .22), (0.05 + .0038 * i) * math.sin(i * .22)) for i in range(118)]
    def g(u, v):
        i = min(len(P) - 1, int(u * (len(P) - 1) + .5)); x, z = P[i]; return (x, (v - .5) * 1.9, z)
    with Grp((0, 0, .5)):
        grid(g, 236, 20, c, thick=.045)
    l = leather('#5a3018'); b = brass()
    for y in (-.52, .52):
        with Grp((0, y, .5), (90, 0, 0)):
            lathe([(.50, -.07), (.53, -.07), (.53, .07), (.50, .07)], l, sharp=30)
            with Grp((.36, .40, 0), (0, 0, 48)):
                poly([[(-.09, -.09), (.09, -.09), (.09, .09), (-.09, .09)], [(-.055, -.055), (.055, -.055), (.055, .055), (-.055, .055)]], .03, b, .008, rot=(90, 90, 0)); 
    tube([(0, -.52, 1.03), (0.02, -.3, 1.20), (0.02, .3, 1.20), (0, .52, 1.03)], .055, l, sm=8, flat=.45)
    return dict(rot=(0, 0, 62))


@item('fishing_rod', el=8, rot=(0, 0, 0))
def f():
    w = wood('#a8702e', '#5a3210', 'x', 1.2, .3, coat=.6); b = brass(.25); ck = plain('#c89a5e', .9, '#8a5e2e', 12, .7, 30)
    with Grp((0, 0, 0), (0, -48, 0)):
        tube([(-1.65, 0, 0), (0, 0, 0), (1.0, 0, .02), (1.75, 0, .10)], .042, w, sm=8, radii=[1.2, .9, .55, .28])
        tube([(-1.62, 0, 0), (-.95, 0, 0)], .078, ck, sm=0); tor(.06, .022, b, (-.95, 0, 0), (0, 90, 0)); tor(.07, .026, b, (-1.63, 0, 0), (0, 90, 0))
        for x in (-.35, .25, .80, 1.25):
            tor(.045, .010, b, (x, 0, -.075), (0, 90, 0)); tor(.05, .012, cloth('#8a1c1c', weave=30), (x, 0, 0), (0, 90, 0))
        with Grp((-.78, -.04, -.17), (90, 0, 0)):
            cyl(.19, .16, b, (0, 0, -.08), bev=.02); lathe([(.21, -.10), (.23, -.08), (.21, -.06)], b); lathe([(.21, .10), (.23, .08), (.21, .06)], b); cyl(.10, .20, steel(), (0, 0, -.10)); tube([(0, 0, .10), (.13, .05, .13)], .02, b, sm=0); cyl(.030, .09, wood(), (.13, .05, .11))
        box(.16, .05, .12, b, (-.78, 0, -.04), bev=.02)
    ln = plain('#efe8d4', .4, ao=0)
    tube([(1.10, -.02, 1.36), (1.22, -.02, .8), (1.18, -.02, .1), (1.05, -.02, -.35)], .007, ln, sm=10, sec=6)
    sph(.075, plain('#b8221a', .25, coat=.8), (1.13, -.02, -.12)); sph(.076, plain('#f0e8d8', .25, coat=.8), (1.13, -.02, -.135), (1, 1, .55)); tube([(1.13, -.02, -.22), (1.13, -.02, .0)], .014, wood())
    tube([(1.05, -.02, -.35), (1.05, -.02, -.56), (.97, -.02, -.66), (.88, -.02, -.58), (.89, -.02, -.50)], .014, steel(.2), sm=8)


@item('gold_pan', el=36)
def f():
    m = metal('#5a6066', .42, '#5a3218', '#b0b6ba', dirt_a=.7)
    lathe([(.001, 0), (.62, 0), (.68, .04), (.90, .20), (.905, .215), (1.0, .29), (1.12, .36), (1.15, .37), (1.15, .39), (1.10, .385), (.66, .07), (.001, .035)], m, sharp=40)
    sd = plain('#8a6a42', .95, '#4e361c', 9, 1, 20); o = blob(.60, sd, (.10, .08, .05), (1.1, .9, .22), .12, 2, 3)
    R = random.Random(6); g = metal('#f4b92c', .2, '#8a5208', '#fff4b0', dirt_a=.4)
    for i in range(70):
        a, r = R.uniform(0, 6.3), .52 * math.sqrt(R.random()); s = R.uniform(.012, .03) if i > 9 else R.uniform(.04, .065); blob(s, g, (.10 + r * math.cos(a), .02 + r * math.sin(a) * .8, .175 - r * r * .22), (1.2, 1, .8), .35, 2, i, 2)
    pb = [plain(c, .6, shade(c, -.4)) for c in ('#5a5650', '#8a8278', '#4a3a30')]
    for i in range(46):
        a, r = R.uniform(0, 6.3), .62 * math.sqrt(R.random()); blob(R.uniform(.02, .055), pb[i % 3], (r * math.cos(a), r * math.sin(a), .14 - r * r * .12), (1.2, 1, .7), .3, 2, i, 2)


@item('canteen', el=12)
def f():
    c = cloth('#7a7a5a', '#4a4a34', 40, .95, .7); s = metal('#a0a6a8', .3, '#4a3a2c', '#e8ecee', dirt_a=.6); l = leather('#5e3218')
    with Grp((0, 0, 0), (90, 0, 0)):
        lathe([(.001, -.30), (.40, -.285), (.74, -.20), (.92, -.05), (.92, .05), (.74, .20), (.40, .285), (.001, .30)], c, sm=5, sharp=180)
        tor(.925, .030, c, (0, 0, 0))
        lathe([(.001, .312), (.30, .306), (.31, .28)], leather('#6a3a1e'), sharp=40)
    cyl(.17, .24, s, (0, 0, .86), bev=.03); cyl(.20, .20, s, (0, 0, 1.06), bev=.04); [box(.02, .02, .15, s, (.20 * math.cos(a), .20 * math.sin(a), 1.16), (0, 0, math.degrees(a)), bev=.005) for a in np.linspace(0, 6.28, 20, endpoint=False)]
    tube([(.14, -.10, .95), (.32, -.16, 1.02), (.28, -.14, 1.18), (.12, -.10, 1.24)], .014, iron(), sm=8)
    with Grp((0, 0, 0)):
        tor(.965, .040, l, (0, 0, 0), (90, 0, 0), scale=(1, 1, 2.6))
        for q in (-1, 1):
            box(.10, .26, .16, l, (q * .90, 0, .44), (0, q * 26, 0), bev=.03); tor(.07, .018, brass(), (q * .92, 0, .58), (90, 0, 0))
        tube([(-.92, 0, .62), (-1.0, .06, 1.20), (-.55, .10, 1.68), (.1, .12, 1.76), (.70, .10, 1.55), (1.0, .06, 1.1), (.92, 0, .62)], .055, l, sm=10, flat=.42)
    from i_sise import label
    poly('M0 -26 L6 -8 L25 -8 L10 4 L15 22 L0 11 L-15 22 L-10 4 L-25 -8 L-6 -8Z', .02, brass(.3), .006, (0, -.318, 0), s=.0085)


@item('lantern', el=14)
def f():
    m = metal('#3c4044', .42, '#5a3018', '#a0a4a6', dirt_a=.65); b = brass(.28)
    lathe([(.001, 0), (.56, 0), (.60, .04), (.60, .22), (.52, .32), (.30, .36), (.28, .44), (.34, .46), (.34, .50), (.001, .50)], m, sharp=40)
    cyl(.10, .08, b, (.38, -.30, .28), (20, 20, 0)); cyl(.035, .30, b, (.32, 0, .42), (0, 90, 0)); tor(.07, .018, b, (.64, 0, .42), (0, 90, 0))
    lathe([(.30, .50), (.40, .62), (.44, .82), (.38, 1.08), (.27, 1.22), (.25, 1.22), (.36, 1.07), (.42, .82), (.38, .63), (.28, .52)], glass('#fff6e4', .02), sm=4, sharp=180)
    lathe([(.24, 1.20), (.32, 1.22), (.34, 1.28), (.26, 1.34), (.30, 1.44), (.30, 1.52), (.20, 1.60), (.10, 1.62), (.001, 1.62)], m, sharp=40)
    for i in range(8):
        a = i * math.pi / 4; box(.05, .012, .07, DK(), (.296 * math.cos(a), .296 * math.sin(a), 1.48), (0, 0, math.degrees(a) + 90), bev=0)
    cyl(.06, .10, b, (0, 0, .50)); fl = plain('#ffd070', 1, '#ff9a28', 3, 0, emit=16, ao=0)
    lathe([(.001, 0), (.05, .03), (.085, .13), (.06, .26), (.001, .42)], fl, sm=5, loc=(0, 0, .60), sharp=180)
    l_ = bpy.data.lights.new('f', 'POINT'); l_.energy = 26; l_.color = (1, .62, .26); l_.shadow_soft_size = .08; o = bpy.data.objects.new('f', l_); o.location = (0, 0, .82); bpy.context.scene.collection.objects.link(o)
    import lib; o.parent = lib._stack[-1]
    for q in (-1, 1):
        tube([(q * .54, 0, .26), (q * .62, 0, .60), (q * .60, 0, 1.10), (q * .42, 0, 1.36), (q * .28, 0, 1.40)], .030, m, sm=8)
    for z in (.66, .98):
        r = .47 if z < .8 else .43; tor(r, .012, m, (0, 0, z))
    tube([(-.60, 0, 1.10), (-.66, 0, 1.56), (-.30, 0, 1.96), (0, 0, 2.02), (.30, 0, 1.96), (.66, 0, 1.56), (.60, 0, 1.10)], .018, m, sm=10); tube([(-.16, 0, 2.01), (.16, 0, 2.01)], .042, wood(), sm=0)


@item('hay', 'gd_hay', el=22)
def f(id=None):
    c = plain('#c89a3a', .9, '#8a6218', 6, .8, 24)
    o = box(1.7, .95, .95, c, (0, 0, .475), bev=.08); P, Nn = scatter(o, 26000, 3); R = np.random.default_rng(4)
    a, b = np.array(rgb('#e0bc62')), np.array(rgb('#8a5e1a')); n = len(P)
    d = R.normal(size=(n, 3)); d -= Nn * (d * Nn).sum(1, keepdims=True) * .82; d[:, 0] *= 1.5
    h = strands(P, d + Nn * .10, R.uniform(.10, .30, n), b + (a - b) * R.random((n, 1)) * R.uniform(.7, 1.2, (n, 1)), r=.0065, k=4, curl=.10, taper=False, mat=None); h.location = o.location
    rp = rope_mat('#a8804a')
    for x in (-.46, .46):
        P_ = [(x, -.50, -.02), (x, -.52, .48), (x, -.50, .98), (x, 0, 1.00), (x, .50, .98), (x, .50, -.02)]; twist(fine(P_, 8), .030, rp)
    return dict(rot=(0, 0, 28))


@item('horse_brush', el=34)
def f():
    w = wood('#8a4e26', '#48230e', 'x', 1.2, .32, coat=.5); l = leather('#4a2814')
    o = lathe([(.001, 0), (.48, 0), (.54, .05), (.54, .15), (.46, .22), (.001, .25)], w, sharp=50, scale=(1.75, 1, 1), loc=(0, 0, .42), sq=.8)
    P, C, L_, Dr = [], [], [], []; R = random.Random(2)
    for i in range(21):
        for j in range(11):
            x, y = (i - 10) * .082, (j - 5) * .084
            if (x / .88) ** 2 + (y / .48) ** 2 > 1:
                continue
            for k in range(24):
                P.append((x + R.uniform(-.034, .034), y + R.uniform(-.034, .034), .43)); Dr.append((R.uniform(-.10, .10), R.uniform(-.10, .10), -1)); L_.append(R.uniform(.38, .43)); C.append(np.array(rgb('#c8a468' if (i + j) % 1 == 0 else '#8a6430')) * R.uniform(.5, 1.1))
    strands(P, Dr, L_, C, r=.0075, k=3, curl=.03, taper=False)
    tube([(-.42, 0, .60), (-.38, 0, .78), (0, 0, .90), (.38, 0, .78), (.42, 0, .60)], .24, l, sm=10, flat=.12, radii=[.8, 1, 1, 1, .8])
    for x in (-.44, .44):
        for y in (-.12, .12):
            sph(.030, brass(), (x, y, .665), (1, 1, .5), seg=16)
    return dict(rot=(0, 0, 26))


@item('horseshoe', el=10, rot=(0, 10, 0))
def f():
    m = metal('#787e84', .34, '#6a3418', '#d0d6da', dirt_a=.75, dscale=2.5); d = 'M-47 62 C-58 40 -66 14 -62 -16 C-56 -48 -30 -64 0 -64 C30 -64 56 -48 62 -16 C66 14 58 40 47 62 L24 60 C34 38 38 14 34 -8 C30 -30 16 -38 0 -38 C-16 -38 -30 -30 -34 -8 C-38 14 -34 38 -24 60Z'
    P = [[(x * .0165, z * .0165) for x, z in s] for s in path(d)]; o = poly(P, .22, m, .045)
    T = []
    H = [(-.80, -.45), (-.83, -.02), (-.70, .40), (.80, -.45), (.83, -.02), (.70, .40)]
    for x, z in H:
        T.append(box(.12, .3, .16, m, (x, -.16, z), (0, 0, 0), bev=.01))
    cut(o, *T); dk = plain('#1a100a', .9, ao=0)
    for x, z in H:
        box(.07, .06, .10, steel(.35), (x, -.05, z), bev=.015)
    n = steel(.3)
    for i, (x, z, r) in enumerate([(-.12, -.72, 20), (.10, -.60, -24), (.0, -.86, 80)]):
        with Grp((x, -.10, z), (0, r, 0)):
            tube([(-.24, 0, 0), (.20, 0, 0)], .026, n, sm=0, radii=[.2, 1], sec=8); box(.07, .08, .10, n, (.22, 0, 0), bev=.01)


@item('stakes', el=16)
def f():
    w = wood('#b08048', '#6a4420', 'z', 1.2, .7); r = cloth('#b02a1c', '#7a150e', 30); c = plain('#e0c898', .8)
    def st(x, y, rot, h=1.8, fl=True):
        with Grp((x, y, 0), rot):
            o = box(.19, .19, h, w, (0, 0, h / 2 + .1), bev=.02); warp(o, lambda a, b, z: (a * (1 if z > -h / 2 + .35 else max(.05, (z + h / 2) / .35)), b * (1 if z > -h / 2 + .35 else max(.05, (z + h / 2) / .35)), z))
            lathe([(.13, 0), (.15, .02), (.14, .05), (.12, .06)], w, loc=(0, 0, h + .06), sq=4) 
            if fl:
                grid(lambda u, v: (.09 + .62 * u, -.02 + .07 * math.sin(u * 8 + v) * u, h - .02 - .36 * v + (.10 * u if v < .5 else -.10 * u) * (0) + .16 * u * (v - .5) * -1.4), 30, 12, r, thick=.012)
    st(-.52, 0, (0, -6, 0)); st(.30, -.10, (0, 5, 0), 1.6)
    rp = rope_mat(); twist(fine([(-.55, -.13, .92), (-.1, -.20, .70), (.40, -.23, .88)], 14), .026, rp)
    for z in (.88, .93, .98):
        tor(.135, .024, rp, (-.60, 0, z)); tor(.135, .024, rp, (.37, -.10, z - .02))
    with Grp((.95, -.35, .10), (0, 0, 24)):   # tokmak
        with Grp((0, 0, 0), (0, 90, 0)):
            pass
        cyl(.20, .60, wood('#8a5a30', '#4a2a12', 'z'), (0, 0, .02), bev=.03); tube([(0, 0, .32), (-.02, -.95, .18)], .055, HANDLE('y'), sm=0)


@item('binoculars', el=24)
def f():
    l = leather('#2e241e', rough=.5, wear='#7a5a40'); b = brass(.24); k = blued(.3, '#2a2c30')
    for x in (-.40, .40):
        with Grp((x, 0, 0), (0, 0, 0)):
            lathe([(.34, 0), (.36, .02), (.36, .12), (.33, .15)], b, sharp=40); lathe([(.325, .13), (.32, .70), (.27, .86), (.20, .94)], l, sm=0, sharp=40)
            lathe([(.21, .92), (.215, 1.10), (.20, 1.12)], b); lathe([(.19, 1.08), (.185, 1.30), (.24, 1.34), (.25, 1.42), (.16, 1.44), (.13, 1.40), (.001, 1.38)], k, sharp=40)
            lathe([(.30, .06), (.31, .02), (.33, 0)], k); sph(.31, plain('#1a3050', .03, '#2a1a4a', 1.2, 0, coat=1, ao=0), (0, 0, .08), (1, 1, .22))
    cyl(.05, .84, b, (0, 0, .30)); tor(.12, .05, b, (0, 0, .78)); cyl(.135, .16, b, (0, 0, .70), bev=.02)
    for z in (.36, 1.0):
        box(.44, .10, .10, b, (0, 0, z), bev=.03)
    tube([(-.70, 0, .72), (-1.05, -.1, .40), (-.95, -.3, -.1), (-.1, -.45, -.22), (.8, -.35, -.05), (1.02, -.1, .42), (.70, 0, .72)], .045, l, sm=10, flat=.4)
    return dict(rot=(62, 0, -28), el=18)


@item('lockpick', el=14)
def f():
    s = steel(.26, '#9aa0a6'); b = brass(.3); ir = iron(.5)
    tor(.42, .035, b, (0, 0, .95), (90, 0, 0)); 
    def pick(a, tip, y):
        with Grp((0, y, .95), (0, a, 0)):
            tor(.09, .028, s, (0, 0, -.46), (90, 0, 0)); poly([(-.055, -.55), (.055, -.55), (.045, -1.05), (.028, -1.10), (.028, -1.9), (-.028, -1.9), (-.028, -1.10), (-.045, -1.05)], .045, s, .012)
            poly(tip, .045, s, .010)
    pick(-26, [(-.028, -1.88), (.028, -1.88), (.16, -1.98), (.16, -2.06), (-.028, -1.96)], 0); pick(-8, [(-.028, -1.88), (.028, -1.88), (.10, -1.95), (.02, -2.02), (.10, -2.09), (.02, -2.14), (-.028, -2.10)], -.05); pick(11, [(-.028, -1.88), (.028, -1.88), (.06, -2.02), (-.02, -2.12), (-.10, -2.02)], .04)
    with Grp((0, -.08, .95), (0, 32, 0)):   # iskelet anahtar
        tor(.17, .045, ir, (0, 0, -.60), (90, 0, 0)); tube([(0, 0, -.77), (0, 0, -1.85)], .045, ir, sm=0); tor(.05, .025, ir, (0, 0, -.86)); poly([(0, -1.55), (.26, -1.55), (.26, -1.66), (.16, -1.66), (.16, -1.72), (.26, -1.72), (.26, -1.83), (0, -1.83)], .06, ir, .01)


@item('harmonica', el=34, rot=(0, 0, 18))
def f():
    m = metal('#c8ccce', .2, '#4a4038', '#ffffff', dirt_a=.45); w = wood('#8a3a1a', '#4a1a0a', 'x', 1, .35, coat=.5)
    box(2.0, .52, .26, w, (0, 0, 0), bev=.02)
    for q in (-1, 1):
        o = box(2.04, .50, .10, m, (0, .03, q * .16), bev=.045); 
    for x in (-.96, .96):
        with Grp((x, .03, 0)):
            box(.14, .50, .40, m, bev=.05)
    dk = plain('#0c0806', .9, ao=0)
    for i in range(10):
        box(.12, .05, .15, dk, (-.76 + i * .169, -.245, 0), bev=.008)
    im = label([('PRAIRIE ECHO', 150, '#4a3a2a', 'rye'), ('key of C', 80, '#4a3a2a', 'el')], 1200, 300, '#d4d2cc', '#4a3a2a', '#6a5a48', 'cift', .15)
    decal(im, 1.45, .36, (0, .03, .214), (-90, 0, 0), rough=.25, metal_=.9)
    for x in (-.84, .84):
        screw(brass(), dk, .036, (x, .03, .214), (0, 0, 0))


@item('bait', el=34)
def f():
    m = steel(.36, '#a8acac'); lathe([(.001, 0), (.66, 0), (.70, .03), (.70, .44), (.73, .46), (.71, .49), (.67, .47), (.67, .06), (.001, .05)], m, sharp=40)
    wrap(label([('LIVE BAIT', 150, '#f0e0b0', 'rye')], 1300, 260, '#4a5a2a', '#e8d8a0', '#c8a850', 'cift', .5), .704, .08, .40, (-90, 90))
    so = plain('#3e2818', 1, '#1e120a', 7, 1, 20); o = blob(.64, so, (0, 0, .34), (1, 1, .22), .14, 3, 2); R = random.Random(3)
    for i in range(60):
        a, r = R.uniform(0, 6.3), .58 * math.sqrt(R.random()); blob(R.uniform(.03, .08), so, (r * math.cos(a), r * math.sin(a), .44), (1, 1, .8), .4, 3, i, 3)
    k = N('solucan'); w = k.wave(30, .4, dirn='X', src='UV'); n = k.noise(4, 4); k.set(Base_Color=k.mixc(.7, k.ramp(n, (.3, '#9a4a44'), (.7, '#d08a80')), k.ao(), 'MULTIPLY'), Roughness=.18, Coat_Weight=.8, Subsurface_Weight=.4, Subsurface_Scale=.06, Subsurface_Radius=(1, .4, .3), Normal=k.bump(k.noise(26, 2, .5), .4, .02))
    def worm(P):
        o = tube(P, .062, k.m, sm=14, radii=[.25, .8, 1, 1.05, 1.0, .9, .2], sec=18)
        V = catmull(P, 14); 
        for i in range(8, len(V) - 6, 3):
            tor(.060, .009, k.m, V[i], Vector((0, 0, 1)).rotation_difference(Vector(V[i + 1]) - Vector(V[i - 1])).to_euler() and [math.degrees(q) for q in Vector((0, 0, 1)).rotation_difference(Vector(V[i + 1]) - Vector(V[i - 1])).to_euler()], sec=6, seg=18)
    worm([(-.50, .10, .42), (-.36, -.10, .56), (-.10, .02, .60), (.06, .26, .56), (.30, .20, .58), (.42, -.02, .58), (.30, -.20, .46)])
    worm([(-.20, -.44, .44), (-.02, -.30, .60), (.22, -.42, .60), (.50, -.44, .60), (.74, -.40, .58), (.84, -.52, .36), (.80, -.62, .16)])
    worm([(.10, .50, .44), (-.16, .40, .60), (-.42, .42, .58), (-.56, .28, .52), (-.52, .12, .52), (-.40, .20, .56), (-.30, .28, .50)])


# ------------------------------------------------------------------ belgeler
def sheet(im, w, h, curl=.18, y=0, seal=None, roll=0):
    m = image(im, .85); R = .10
    def g(u, v):
        x, z = (u - .5) * w, (v - .5) * h; q = 0
        q -= curl * (abs(x) / (w / 2)) ** 3 * .6 + curl * max(0, (abs(z) / (h / 2)) - .6) ** 2 * 2.4 - .02 * math.sin(x * 5 + z * 4)
        return (x, q + y, z)
    return grid(g, 50, 50, m, thick=.010)


def mapart(kind):
    from PIL import ImageDraw
    w, h = 900, 760; im = canvas(w, h, '#e0c890' if kind == 'hazine' else '#dcd0ac', 1.0, 5); d = ImageDraw.Draw(im); ink = '#4a2c14'; R = random.Random(8 if kind == 'hazine' else 3)
    def ln(P, c=ink, wd=6):
        d.line([tuple(p) for p in catmull(P, 12)], fill=c, width=wd, joint='curve')
    d.rectangle([26, 26, w - 26, h - 26], outline=ink, width=5); d.rectangle([40, 40, w - 40, h - 40], outline=ink, width=2)
    ln([(60, 560), (180, 500), (300, 540), (420, 470), (560, 520), (700, 440), (850, 470)], '#3e6a7a' if kind != 'hazine' else '#6a5a3a', 12)
    for i in range(9):
        x, y = R.uniform(90, 800), R.uniform(90, 330); d.line([x - 34, y + 30, x, y - 22, x + 34, y + 30], fill=ink, width=5); d.line([x, y - 22, x + 10, y + 26], fill=ink, width=3)
    for i in range(16):
        x, y = R.uniform(90, 800), R.uniform(560, 690); d.ellipse([x - 9, y - 20, x + 9, y + 2], outline=ink, width=3); d.line([x, y, x, y + 14], fill=ink, width=3)
    if kind == 'hazine':
        P = catmull([(230, 640), (270, 470), (400, 400), (470, 270), (580, 300)], 10)
        for i in range(0, len(P) - 2, 3):
            d.line([P[i], P[i + 1]], fill='#9a1c12', width=9)
        x, y = 610, 310; d.line([x - 44, y - 44, x + 44, y + 44], fill='#a81a10', width=18); d.line([x + 44, y - 44, x - 44, y + 44], fill='#a81a10', width=18)
    else:
        for i in range(1, 6):
            d.line([40 + i * 137, 40, 40 + i * 137, h - 40], fill='#a8966a', width=2); d.line([40, 40 + i * 113, w - 40, 40 + i * 113], fill='#a8966a', width=2)
        ln([(60, 200), (260, 330), (460, 380), (640, 620), (840, 680)], '#8a2a1a', 7); ln([(700, 50), (600, 260), (460, 380), (300, 700)], '#8a2a1a', 7)
        for x, y in ((460, 380), (260, 330), (640, 620), (600, 260)):
            d.ellipse([x - 16, y - 16, x + 16, y + 16], fill='#2a1a10')
    cx, cy = 770 if kind != 'hazine' else 260, 150
    for k in range(4):
        a = k * math.pi / 2; d.polygon([(cx + 58 * math.cos(a), cy + 58 * math.sin(a)), (cx + 14 * math.cos(a + .78), cy + 14 * math.sin(a + .78)), (cx, cy), (cx + 14 * math.cos(a - .78), cy + 14 * math.sin(a - .78))], fill=ink)
    d.ellipse([cx - 40, cy - 40, cx + 40, cy + 40], outline=ink, width=4)
    return im


def rolled(im, w=1.9, h=1.35, rod=True):
    """iki ucu kıvrık harita"""
    m = image(im, .85); r = .13
    def g(u, v):
        s = (u - .5) * 2; L = w / 2 - .22; a = abs(s) * (w / 2 + .45)
        if a <= L:
            x, y = a, -.02 * math.sin(s * 5)
        else:
            t = (a - L) / r; q = r * (1 - .035 * t); x, y = L + q * math.sin(t), -q + q * math.cos(t)
        return (x * (1 if s > 0 else -1), y, (v - .5) * h * (1 + .01 * math.sin(s * 14)))
    grid(g, 220, 20, m, thick=.008)


@item('treasure_map', el=12, rot=(-14, -7, 10))
def f():
    rolled(mapart('hazine'))


@item('region_map', el=12, rot=(-14, 5, -8))
def f():
    im = mapart('bolge'); m = image(im, .85); w, h = 1.9, 1.5
    def g(u, v):
        t = u * 4; k = int(min(3, t)); f_ = t - k; y = -.16 * (f_ if k % 2 == 0 else 1 - f_)
        return ((u - .5) * w, y + .015 * math.sin(v * 6 + u * 5), (v - .5) * h - (.02 * f_))
    grid(g, 160, 24, m, thick=.008, sharp=25)


def seal_wax(loc, r=.17, c='#8a1410'):
    m = plain(c, .28, shade(c, -.5), 5, .2, 8, coat=.7)
    with Grp(loc, (90, 0, 0)):
        o = cyl(r, .06, m, bev=.025); disp(o, .03, 6, 3); tor(r * .66, .012, m, (0, 0, .062)); poly('M0 -26 L6 -8 L25 -8 L10 4 L15 22 L0 11 L-15 22 L-10 4 L-25 -8 L-6 -8Z', .03, m, .006, (0, 0, .062), s=r * .018, flat=True)


@item('land_deed', el=10, rot=(-10, 6, 8))
def f():
    def art(d, w, h):
        for i in range(6):
            y = 330 + i * 42; d.line([90, y, w - 90 - (120 if i == 5 else 0), y], fill='#6a5438', width=6)
        d.line(catmull([(110, 680), (170, 640), (210, 690), (270, 640), (330, 680)], 10), fill='#1c1a3a', width=6)
    im = label([('LAND DEED', 104, None, 'rye'), ('-', 16), ('Territory of the Frontier', 54, None, 'el'), (' ', 420)], 640, 800, '#e6d8b0', '#3a2410', '#7a5a2a', 'cift', .8, 4, art)
    sheet(im, 1.45, 1.8, .16); seal_wax((.42, -.10, -.62))
    rb = cloth('#7a1410', weave=30); poly([(.32, -.70), (.26, -1.08), (.36, -1.02), (.42, -1.10), (.46, -.70)], .02, rb, .004, (0, -.07, 0))


# ------------------------------------------------------------------ sabun, mermi kutuları, çanta
@item('soap_bar', el=30, rot=(0, 0, 24))
def f():
    s = plain('#c8d0b0', .32, '#a0aa84', 4, .12, 10, sss=.4, sr=(1, 1, .7), coat=.35); o = box(1.55, .95, .46, s, (0, 0, .23), bev=.17, seg=6); disp(o, .02, 1.6, 2)
    im = label([('OLIVE', 120, None, 'fell'), ('SOAP', 170, None, 'rye')], 700, 420, '#efe6cc', '#1e4a3a', '#2a7a5a'); m = plain('#e8dcc0', .8, '#cfc0a0')
    o = box(.92, .985, .49, m, (-.12, 0, .235), bev=.17, seg=6); decal(im, .88, .56, (-.12, 0, .487), (-90, 0, 0))
    b = N('kopuk'); lw = b.n('LayerWeight'); lw.inputs[0].default_value = .25; b.set(Base_Color=(.9, .96, 1), Roughness=.02, Coat_Weight=1, Alpha=b.math('ADD', b.math('MULTIPLY', lw.outputs['Facing'], .85), .10))
    [sph(r, b.m, p, seg=36) for r, p in ((.15, (.62, -.30, .60)), (.10, (.44, -.40, .56)), (.075, (.74, -.12, .60)), (.21, (.52, .10, .68)), (.06, (.30, -.30, .56)))]


def round_(m, c, L=.46, r=.10, tip=.24, rim=.012, loc=(0, 0, 0), rot=(0, 0, 0), sg=False, s=1.0):
    with Grp(loc, rot, s):
        if sg:
            lathe([(.001, 0), (r * 1.08, 0), (r * 1.10, .02), (r * 1.02, .05), (r * 1.02, .22), (r, .24)], m, seg=36, sharp=40); lathe([(r, .23), (r, L), (r * .9, L + .02), (.001, L)], c, seg=36, sharp=40)
        else:
            lathe([(.001, 0), (r + rim, 0), (r + rim, .025), (r - .006, .04), (r - .006, .06), (r, .075), (r, L * .8), (r * .92, L)], m, seg=36, sharp=40); lathe([(r * .88, L - .02), (r * .88, L + tip * .35), (r * .60, L + tip * .8), (.001, L + tip)], c, seg=36, sm=4, sharp=180)


def ammobox(col, big, small, L, r, tip, sg=None, lead='#b8683c'):
    m = plain(col, .75, shade(col, -.3)); b = brass(.2, '#d8a448'); c = metal(lead, .3, '#3a2010', '#f0c0a0'); im = label([(big, 150, '#f4e6bc', 'rye'), ('-', 14), (small, 74, '#f4e6bc', 'fell')], 760, 440, col, '#e8d090', '#d0a848', 'cift', .4)
    ip = plain('#d8c8a0', .9, '#b09a6a')
    for y in (-.36, .36):
        box(1.24, .05, .66, m, (0, y, .33), bev=.008)
    for x in (-.60, .60):
        box(.05, .72, .66, m, (x, 0, .33), bev=.008)
    box(1.2, .70, .05, m, (0, 0, .05)); decal(im, 1.22, .62, (0, -.388, .33)); box(1.14, .66, .02, ip, (0, 0, .42))
    with Grp((0, .37, .66), (-58, 0, 0)):
        box(1.26, .045, .74, m, (0, .0, .36), bev=.008)
    rc = plain(sg, .55, shade(sg, -.35)) if sg else c; nx = max(3, int(1.10 / (r * 2.25))); ny = max(2, int(.64 / (r * 2.25)))
    for i in range(nx):
        for j in range(ny):
            if (i, j) in ((nx - 1, 0), (nx - 2, 0)):
                continue
            x, y = (i - (nx - 1) / 2) * r * 2.25, (j - (ny - 1) / 2) * r * 2.25
            if sg:
                round_(b, rc, L, r, sg=True, loc=(x, y, .92), rot=(180, 0, 0))
            else:
                cyl(r + .012, .22, b, (x, y, .52), bev=.012, seg=30); cyl(r * .42, .012, metal('#b06a3c', .3), (x, y, .735), bev=.004, seg=20)
    for k, (x, y, a) in enumerate(((.10, -.72, 78), (.62, -.66, 40), (-.42, -.70, 100))):
        round_(b, rc, L, r, tip, sg=bool(sg), loc=(x, y, r + .012), rot=(0, 90, a - 90), s=1.0)
    return dict(rot=(0, 0, 24), el=28)


@item('am_pistol')
def f():
    return ammobox('#7a2418', '.45', 'PISTOL', .30, .085, .20)


@item('am_repeater')
def f():
    return ammobox('#2a4a3a', '.44-40', 'REPEATER', .42, .085, .20)


@item('am_rifle')
def f():
    return ammobox('#2a3a5a', '.50-90', 'RIFLE', .62, .085, .30)


@item('am_shotgun')
def f():
    return ammobox('#8a6a24', '12 GA', 'BUCKSHOT', .52, .13, 0, sg='#a02a1c')


@item('am_arrow', el=10)
def f():
    l = leather('#6a3a1e', wear='#b88050'); d = leather('#3a1e10'); w = wood('#c8a068', '#8a6434', 'z')
    with Grp((0, 0, 0), (0, 24, 0)):
        o = lathe([(.001, -1.0), (.24, -.98), (.30, -.8), (.36, .3), (.40, .55), (.36, .55), (.30, .0)], l, sm=3, scale=(1, .78, 1), sharp=60); [lathe([(r, z - .05), (r + .025, z - .04), (r + .025, z + .04), (r, z + .05)], d, scale=(1, .78, 1), sharp=40) for r, z in ((.395, .48), (.330, -.45))]
        [tube([(-.10 + .20 * (i % 2), -.255 - .012 * i * .2, -.30 + i * .16), (.10 - .20 * (i % 2), -.27, -.22 + i * .16)], .013, plain('#e0c898', .7), sm=0) for i in range(4)]
        fc = [('#a82a1c', '#efe4cc'), ('#efe4cc', '#3a2a1c'), ('#2a4a5a', '#efe4cc'), ('#a82a1c', '#a82a1c'), ('#efe4cc', '#a82a1c'), ('#3a2a1c', '#efe4cc')]
        for i, (x, y, a) in enumerate(((-.22, .05, -7), (-.10, -.10, -3), (.03, .10, 1), (.10, -.08, 3), (.22, .04, 7), (0, 0, -1))):
            with Grp((x, y, .3), (0, a, i * 37)):
                H = .95 + .06 * (i % 3); tube([(0, 0, -.4), (0, 0, H)], .020, w, sm=0, sec=10); box(.045, .02, .05, d, (0, 0, H), bev=.005)
                for k in range(3):
                    with Grp((0, 0, 0), (0, 0, k * 120 + 20)):
                        c = plain(fc[i][0 if k == 0 else 1], .75); poly([(.018, H - .42), (.11, H - .34), (.12, H - .08), (.018, H - .03)], .010, c, .003)
        tube([(-.40, 0, .45), (-.78, .1, .30), (-.80, .1, -.5), (-.31, 0, -.62)], .055, d, sm=8, flat=.4)


@item('satchel', el=14)
def f():
    l = leather('#7a4826', wear='#c08a58', bump=.45); d = leather('#4a2814'); b = brass(.25); th = plain('#dcc08c', .8)
    o = box(1.7, .55, 1.25, l, (0, 0, 0), bev=.15, seg=5); disp(o, .03, 1.6, 2)
    def fl(u, v):
        x = (u - .5) * 1.74; t = v * 1.45
        if t < .55:
            return (x, .24 - t * .98, .66 + .02 * math.sin(u * 9))
        q = t - .55; e = .10 * math.sin(math.pi * u) ** .6; return (x, -.315 - .03 * math.sin(q * 3), .66 - q * (1.0 + e))
    grid(fl, 40, 40, l, thick=.04)
    P = [(lambda p: (p[0], p[1] - .035, p[2] + .05))(fl(u, 1.0)) for u in np.linspace(.03, .97, 40)]
    [tube([P[i], P[i + 1]], .010, th, sm=0, sec=6) for i in range(0, 39, 2)]
    for x in (-.46, .46):
        tube([(x, -.36, .30), (x, -.385, -.10), (x, -.36, -.42)], .075, d, sm=6, flat=.35); poly([[(-.12, -.10), (.12, -.10), (.12, .10), (-.12, .10)], [(-.075, -.055), (.075, -.055), (.075, .055), (-.075, .055)]], .04, b, .010, (x, -.42, -.16)); tube([(x - .0, -.44, -.16), (x + .0, -.44, -.07)], .012, b, sm=0)
    tube([(-.86, 0, .35), (-1.0, .05, .95), (-.5, .10, 1.42), (.2, .10, 1.42), (.86, .05, 1.0), (.86, 0, .35)], .07, d, sm=10, flat=.30); [tor(.09, .025, b, (x, 0, .40), (90, 0, 0)) for x in (-.88, .87)]


@item('saddle', el=16, rot=(0, 0, 28))
def f():
    l = leather('#7e4824', wear='#c89060', bump=.4); d = leather('#4a2612'); s = steel(.2); w = plain('#e4d6b4', .95, '#b8a47c', 8, .8, 20); th = plain('#dcc08c', .8)
    def seat(u, v):      # x: ön (-) → arka (+); v: yanlara
        x = -1 + 2 * u; a = (v - .5) * 2; q = abs(a); top = .10 + .34 * max(0, (x - .38) / .62) ** 1.5 + .26 * max(0, (-x - .52) / .48) ** 1.6; W_ = .62 + .10 * x
        y = a * W_ * (1 if q < .72 else 1); z = top - .62 * q ** 2.4 * (1 + .1 * x) + .02 * math.sin(x * 9) * q; return (x * .92, y, z)
    grid(seat, 60, 40, l, thick=.07)
    def skirt(u, v):     # eyer eteği
        x = -1 + 2 * u; a = (v - .5) * 2; q = abs(a); y = (.36 + .52 * q ** .7) * (1 if a > 0 else -1); z = -.28 - .80 * q ** 1.7 * (1 - .22 * x * x); return (x * 1.12 * (1 - .12 * q * q), y * (1 if q > 0 else 0), z + .06 * abs(x) ** 3)
    for a0, a1 in ((.5, 1.0), (0, .5)):
        grid(lambda u, v: skirt(u, a0 + (a1 - a0) * v), 50, 24, l, thick=.05); grid(lambda u, v: (lambda p: (p[0] * 1.07, p[1] * 1.03 + (.0), p[2] - .05))(skirt(u, a0 + (a1 - a0) * v)), 50, 24, w, thick=.09)
    lathe([(.09, 0), (.075, .16), (.07, .26), (.15, .32), (.17, .37), (.13, .41), (.001, .42)], d, sm=4, loc=(-.86, 0, .22), rot=(0, -20, 0), sharp=180)
    P = [(.86, -.50, .12), (.93, -.30, .42), (.95, 0, .52), (.93, .30, .42), (.86, .50, .12)]; tube(P, .062, d, sm=10); tube([(-.80, -.46, .02), (-.90, -.24, .24), (-.92, 0, .32), (-.90, .24, .24), (-.80, .46, .02)], .055, d, sm=10)
    for q in (-1,):      # üzengi kayışı, siper, üzengi
        grid(lambda u, v: ((u - .5) * (.40 + .16 * math.sin(math.pi * v)) - .06, q * (.70 + .22 * v ** .6), -.02 - 1.12 * v), 14, 30, l, thick=.05); tube([(-.06, q * .93, -1.05), (-.06, q * .95, -1.32)], .06, d, sm=4, flat=.4)
        tube([(-.06, q * .95, -1.28), (-.27, q * .95, -1.42), (-.30, q * .95, -1.72), (-.06, q * .95, -1.80), (.18, q * .95, -1.72), (.15, q * .95, -1.42), (-.06, q * .95, -1.28)], .045, s, sm=8, flat=2.0)
        tube([(.10, q * .80, -.55), (.16, q * .86, -1.10), (.14, q * .88, -1.45)], .05, d, sm=6, flat=.35)
    for x in (-.66, .66):
        with Grp((x, -.74, -.42), (74, 0, 0)):
            lathe([(.001, .05), (.05, .045), (.07, .02), (.085, .025), (.095, 0)], s, seg=30, sharp=40)
        tube([(x, -.79, -.44), (x + .03, -.84, -.70), (x, -.86, -.92)], .02, d); tube([(x, -.79, -.44), (x - .05, -.84, -.66), (x - .06, -.86, -.84)], .02, d)
    tube([(x, -.44 - .30 * math.sin(abs(x)) , -.30 + .02 * math.sin(x * 4)) for x in np.linspace(-.9, .9, 14)], .012, th, sm=4)
