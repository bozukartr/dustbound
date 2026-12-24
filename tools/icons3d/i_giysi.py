"""Giysi: palto, kürk, yelek, gömlek, panço, şapka, maske. Hayalet manken: içi boş, dolu dursun"""
from lib import *
from mathutils.bvhtree import BVHTree
from i_silah import twist, fine, rope_mat

LIN = lambda c='#3a2418': cloth(c, weave=40, rough=.9, sheen=.1)


class Body:
    """gövde kabuğu + üstüne yüzeyi izleyen parça (cep, yaka, pat, düğme) koyma"""
    def __init__(s, mat, L=1.0, flare=1.0, gap=(16, 5, 14), w=1.0, fold=.045, lin=None, thick=.03, k=9, seed=1, neck=1.0):
        R = catmull([(-.35 - L, .50 * flare * w, .36 * flare), (-.35 - L * .5, .47 * (1 + (flare - 1) * .6) * w, .33 * (1 + (flare - 1) * .5)), (-.25, .42 * w, .29), (.10, .43 * w, .29), (.46, .50 * w, .33), (.74, .50 * w, .29), (.90, .37 * w, .235), (.99, .225 * neck, .19), (1.04, .19 * neck, .175)], 12)
        n = len(R) - 1; Z = [r[0] for r in R]
        def f(u, v):
            i = min(n, int(v * n + .5)); z, rx, ry = R[i]; t = v
            g = float(np.interp(t, [0, .45, .72, .90, 1], [gap[0], gap[1] * 1.3, gap[1], gap[1] * 1.6, gap[2]]))
            a = D(-90 + g + (360 - 2 * g) * u)
            q = 1 + fold * max(0, 1 - t * 1.25) ** 1.1 * (math.sin(a * k + seed) + .5 * math.sin(a * (k * .5 + 2) + seed * 2)) + .010 * math.sin(a * 13 + z * 9 + seed)
            e = 2.35; c, s_ = math.cos(a), math.sin(a); kk = 1 / ((abs(c) ** e + abs(s_) ** e) ** (1 / e))
            zz = z + .015 * math.sin(a * 5 + seed) * (1 - t)
            return (rx * c * kk * q, ry * s_ * kk * q, zz)
        s.f = f
        s.o = grid(f, 150, 96, mat)
        solid(s.o, thick, 1)
        if lin:
            s.i = grid(lambda u, v: tuple(c * .955 if j < 2 else c for j, c in enumerate(f(u, v))), 150, 60, lin)
        full = grid(lambda u, v: (lambda R_: (R_[1] * math.cos(6.283 * u) * 1.03 / ((abs(math.cos(6.283 * u)) ** 2.35 + abs(math.sin(6.283 * u)) ** 2.35) ** (1 / 2.35)), R_[2] * math.sin(6.283 * u) * 1.03 / ((abs(math.cos(6.283 * u)) ** 2.35 + abs(math.sin(6.283 * u)) ** 2.35) ** (1 / 2.35)), R_[0]))(R[min(n, int(v * n + .5))]), 160, 96, None, closed=True)
        me = full.data; s.b = BVHTree.FromPolygons([w.co.copy() for w in me.vertices], [tuple(p.vertices) for p in me.polygons]); bpy.data.objects.remove(full)

    def y(s, x, z, off=0.0):
        h = s.b.ray_cast(Vector((x, -5, z)), Vector((0, 1, 0)))
        return (h[0].y if h[0] else -.05) - off

    def drape(s, fn, mat, nu=20, nv=20, off=.030, thick=.022, rise=None):
        """fn(u, v) → (x, z): parça gövdeye yatar"""
        def g(u, v):
            x, z = fn(u, v); return (x, s.y(x, z, off + (rise(u, v) if rise else 0)), z)
        return grid(g, nu, nv, mat, thick=thick)

    def quad(s, P, mat, off=.030, thick=.022, n=16):
        """dört köşe: sol alt, sağ alt, sağ üst, sol üst"""
        A, B, C, E = [Vector(p) for p in P]
        return s.drape(lambda u, v: tuple(A.lerp(B, u).lerp(E.lerp(C, u), v)), mat, n, n, off, thick)

    def button(s, x, z, mat, r=.032, off=.05):
        y = s.y(x, z, off)
        with Grp((x, y, z), (90, 0, 0)):
            lathe([(.001, .010), (r * .6, .010), (r * .78, .020), (r, .012), (r, -.012)], mat, seg=24, sharp=40)

    def seam(s, P, r=.007, mat=None, off=.045):
        P = catmull(P, 6); return tube([(x, s.y(x, z, off), z) for x, z in P], r, mat or plain('#d8c090', .8, ao=0), sm=0, sec=6)


SL = lambda q, a=1.0: [(q * .40, .02, .84), (q * .56, .02, .74), (q * .70 * a, .0, .36), (q * .79 * a, -.03, -.10), (q * .82 * a, -.12, -.58)]


def sleeves(mat, r=.165, a=1.0, cuff=None, lin=None, fold=.02, end=1.0, cut_=None):
    o = []
    for q in (-1, 1):
        P = SL(q, a)
        if cut_:
            P = P[:cut_]
        t = tube(P, r, mat, sm=12, radii=([.92, 1.12, .98, .88, .84 * end])[:len(P)], sec=40, cap=False)
        V = [w.co.copy() for w in t.data.vertices]
        for w in t.data.vertices:
            z = w.co.z; w.co += w.normal * (fold * math.sin(z * 26 + 3 * w.co.y * 9 + q) * (1 - min(1, abs(z - .05) * 1.5)) + fold * .4 * math.sin(z * 13 + w.co.y * 14))
        solid(t, .025, 1); o.append(t)
        A, B = Vector(P[-2]), Vector(P[-1]); d = (B - A).normalized(); rot = [math.degrees(x) for x in Vector((0, 0, 1)).rotation_difference(d).to_euler()]
        re = r * .84 * end
        cyl(re * .97, .01, lin or LIN(), tuple(B - d * .05), rot)
        if cuff:
            lathe([(re * 1.04, -.15), (re * 1.13, -.14), (re * 1.15, .0), (re * 1.10, .015), (re * 1.0, .0)], cuff, loc=tuple(B), rot=rot, sharp=50)
    return o


def collar(mat, h=.12, w=.17, open_=52, r0=.20, z0=1.0, drop=.13, point=.10, thick=.024, y0=.0):
    """dönük yaka"""
    def g(u, v):
        a = D(-90 + open_ + (360 - 2 * open_) * u); f = abs(u - .5) * 2     # 1 = önde
        P = catmull([(r0, z0), (r0 * 1.03, z0 + h * .75), (r0 * 1.12, z0 + h), (r0 + w * .55, z0 + h * .5), (r0 + w * (1 + point * f ** 6), z0 - drop * (.55 + .75 * f ** 3))], 6)
        i = min(len(P) - 1, int(v * (len(P) - 1) + .5)); r, z = P[i]
        return (r * 1.08 * math.cos(a), r * .95 * math.sin(a) + y0 - .05 * f ** 4 * v, z - .05 * f ** 2)
    return grid(g, 80, 24, mat, thick=thick)


def lapels(B, mat, top=.93, bot=.28, w=.27, off=.045, gap=.03):
    for q in (-1, 1):
        B.drape(lambda u, v: (q * (gap + (w * (1 - v) ** .55 * (1 if v > .14 else .80 + v * 1.4)) * u * 1.0 + .10 * (1 - v) * (1 - u) * 1.0), top - .06 * (1 - u) - (top - bot) * v + .05 * u * (1 - v)), mat, 18, 26, off, .026)


def buttons(B, mat, zs, x=.05, **k):
    for z in zs:
        B.button(x, z, mat, **k)


def pocket(B, mat, x, z, w=.26, h=.10, flap=True, st=None):
    B.drape(lambda u, v: (x + (u - .5) * w, z - h * v * (1 + .25 * (1 - abs(u - .5) * 2)) + .012 * math.sin(u * 3)), mat, 14, 8, .035, .026)


# ------------------------------------------------ kumaş ve deri paltolar
@item('coat_duster', el=6)
def f():
    c = cloth('#8a7452', '#54432c', 46, .9, .5); d = leather('#4a2e1a'); b = brass(.35)
    B = Body(c, 1.45, 1.42, (13, 3, 16), fold=.075, lin=LIN('#3c2a1c'), k=8); sleeves(c, .175, 1.02, d)
    # omuz pelerini
    grid(lambda u, v: (lambda a, r: (r * 1.52 * math.cos(a) * (1 + .03 * v * math.sin(a * 9)), r * .98 * math.sin(a) * (1 + .03 * v * math.sin(a * 9)), 1.0 - .10 * v - .50 * v ** 2.0 + .02 * math.sin(a * 6) * v))(D(-90 + 7 + 346 * u), .20 + .33 * math.sin(min(1.57, v * 1.75))), 130, 30, c, thick=.026)
    collar(d, .13, .20); B.quad([(-.035, -1.0), (.06, -1.0), (.05, .80), (-.03, .80)], c, .035, .02)
    buttons(B, b, [.28, .06, -.16, -.40]); pocket(B, c, -.27, -.30); pocket(B, c, .30, -.30)
    for q in (-1, 1):
        B.button(q * .27, -.36, b, r=.022, off=.065)


@item('coat_linen', el=6)
def f():
    c = cloth('#e4d8bc', '#b8a884', 60, .92, .5); b = plain('#8a6a40', .4)
    B = Body(c, .62, 1.12, (5, 2, 15), w=1.02, fold=.05, lin=LIN('#8a7a5c'), k=9); sleeves(c, .165, 1.0, c, LIN('#8a7a5c'), .028)
    collar(c, .09, .14, 44, drop=.12, point=.4); B.quad([(-.045, -.95), (.055, -.95), (.05, .92), (-.04, .92)], c, .030, .016)
    buttons(B, b, [.80, .56, .32, .08, -.16, -.42, -.68], x=.005, r=.022)
    B.quad([(.13, .24), (.36, .24), (.37, .50), (.13, .50)], c, .030, .014); B.quad([(.12, .44), (.375, .44), (.375, .53), (.12, .53)], c, .044, .014); B.button(.245, .46, b, r=.018, off=.06)
    s = cloth('#7a4a2a', weave=50)
    for q in (-1, 1):
        B.drape(lambda u, v: (q * (.17 + .07 * v) + (u - .5) * .06, -.45 + 1.36 * v), s, 4, 40, .048, .012)


@item('coat_sheep', el=6)
def f():
    l = leather('#8a5a34', '#4e2e18', .75, '#c89a68', 26, .3); B = Body(l, .70, 1.12, (9, 6, 20), w=1.08, fold=.03, lin=plain('#dccaa0', 1), k=7); sl = sleeves(l, .19, 1.05)
    fleece = ('#efe2c2', '#c8b48a')
    F_ = lambda o, n, L=.075: fur(o, int(n * 1.8), L * .36, *fleece, flow=(0, 0, -.2), lift=.9, r=.0125, curl=1.7)
    m = plain('#d8c8a0', 1); F_(collar(m, .16, .24, 50, .21, .98, .16), 15000, .085)
    e = B.quad([(-.02, -1.02), (.09, -1.02), (.09, .82), (.01, .86)], m, .02, .03); F_(e, 6500)
    h = grid(lambda u, v: (lambda p: (p[0] * 1.05, p[1] * 1.05, p[2] - .02 + .12 * v))(B.f(u, .0)), 140, 6, m); F_(h, 9000)
    for q in (-1, 1):
        t = tube([(q * .85, -.085, -.44), (q * .866, -.13, -.62)], .176, m, sm=4, sec=30, cap=False); F_(t, 4500)
        cyl(.13, .01, LIN(), (q * .870, -.14, -.63), (18, q * -8, 0))
        pocket(B, l, q * .30, -.42, .24, .09)
        B.seam([(q * .20, .92), (q * .26, .4), (q * .24, -.3), (q * .30, -1.0)], .006)
    buttons(B, plain('#4a2a14', .3, coat=.5), [.50, .16, -.18, -.52], x=-.10, r=.045, off=.05)


def fringe(P, Dn, n, L, mat, r=.010, seed=1, jit=.25):
    R = random.Random(seed); V = catmull(P, 12)
    for i in range(n):
        k = i / (n - 1) * (len(V) - 1); a = int(min(len(V) - 2, k)); t = k - a; p = Vector(V[a]).lerp(Vector(V[a + 1]), t); q = L * R.uniform(1 - jit, 1 + jit); d = Vector(Dn).normalized()
        tube([p, p + d * q * .5 + Vector((R.uniform(-.02, .02), -.02, 0)), p + d * q + Vector((R.uniform(-.045, .045), R.uniform(-.03, .0), 0))], r, mat, sm=3, sec=6, flat=.5, radii=[1, 1, .7])


def buckskin(c, c2, wear, btn, emb=None, beads=None):
    l = leather(c, c2, .8, wear, 24, .3); B = Body(l, .85, 1.18, (8, 3, 17), w=1.06, fold=.04, lin=LIN(), k=8); sleeves(l, .175, 1.04)
    collar(l, .11, .17, 48)
    # göğüs robası + saçaklar
    for q in (-1, 1):
        B.drape(lambda u, v: (q * (.02 + .44 * u), .90 - .07 * u - (.36 + .06 * math.sin(u * 3.1)) * v), l, 20, 14, .032, .02)
        P = [(q * x, B.y(q * x, z, .055), z) for x, z in ((.03, .54), (.14, .48), (.27, .45), (.38, .47), (.45, .50))]; fringe(P, (0, -.05, -1), 26, .24, l, seed=q + 3)
        S = SL(q, 1.04); P = [(x + q * .17, y - .03, z - .02) for x, y, z in S[1:]]; fringe(P, (q * .22, -.05, -1), 34, .26, l, seed=q + 5)
        pocket(B, l, q * .28, -.34)
        if beads:
            for i in range(15):
                u = i / 14; x, z = q * (.04 + .40 * u), .565 - .06 * math.sin(u * 3.1); sph(.017, beads[i % len(beads)], (x, B.y(x, z, .06), z), seg=12)
    V = [B.f(u, .012) for u in np.linspace(0, 1, 40)]; fringe([(p[0] * 1.03, p[1] * 1.03, p[2] + .03) for p in V], (0, 0, -1), 80, .20, l, seed=9)
    for z in (.36, .08, -.20, -.48):
        btn(B, z)
    return B


@item('coat_buck', el=6)
def f():
    hb = plain('#5a3a20', .4, '#2e1a0c', coat=.4)
    buckskin('#b07c44', '#7a4e24', '#dcb27c', lambda B, z: B.button(.045, z, hb, r=.036))


@item('coat_lg_crown', el=6)
def f():
    an = plain('#e8d4a8', .45, '#a8824c', 6, .5, 16); br = [plain('#2a6a7a', .25, coat=.6), plain('#e8dcc0', .3, coat=.6), plain('#b0301c', .25, coat=.6)]
    def tg(B, z):
        y = B.y(.03, z, .07); tube([(-.09, y, z + .01), (.03, y - .02, z), (.15, y, z - .01)], .026, an, sm=6, radii=[.6, 1.2, .5]); tor(.05, .010, leather('#3a2010'), (.03, y, z), (0, 90, 0))
    buckskin('#8e4e26', '#4e2410', '#c88a54', tg, beads=br)


# ------------------------------------------------ kürkler
def furcoat(c, c2, L=1.25, length=.11, flare=1.25, n=52000, curl=.3, r=.0075, lin='#4a1e18', clasp=None, neckfur=None, fn=None, skin='#2a1a10', w=1.06, sl=True, belt=None, lift=.34):
    m = plain(skin, 1, ao=0); B = Body(m, L, flare, (8, 3, 22), w=w, fold=.03, lin=LIN(lin), k=7)
    # yalnız dış yüz: kabuk ızgarası
    out = grid(lambda u, v: tuple(q * (1.012 if j < 2 else 1) for j, q in enumerate(B.f(u, v))), 150, 90, m)
    fur(out, n, length, c, c2, flow=(0, -.05, -1), lift=lift, r=r, curl=curl, fn=fn, seed=3)
    if sl:
        for i, t in enumerate(sleeves(m, .18, 1.05, None, LIN(lin))):
            fur(t, int(n * .22), length * .95, c, c2, flow=(0, -.1, -1), lift=lift, r=r, curl=curl, fn=fn, seed=5 + i)
    nk = neckfur or (c, c2, 1.25); k = collar(m, .15, .25, 40, .22, .98, .18); fur(k, int(n * .26), length * nk[2], nk[0], nk[1], flow=(0, -.15, -1), lift=.5, r=r, curl=curl, seed=8)
    for q in (-1, 1):
        e = B.drape(lambda u, v: (q * (.012 + .045 * u), -.35 - L + .05 + (L + 1.15) * v), m, 4, 60, .02, .01); fur(e, 2600, length * .8, nk[0], nk[1], flow=(q * .6, -.3, -.6), lift=.5, r=r, curl=curl)
    if clasp:
        for z in clasp[1]:
            clasp[0](B, z)
    if belt:
        l = leather(belt); V = [B.f(u, .52) for u in np.linspace(0, 1, 60)]; tube([(p[0] * 1.13, p[1] * 1.13, p[2]) for p in V] , .055, l, sm=2, flat=.35)
        bk = brass(.25); poly([[(-.10, -.09), (.10, -.09), (.10, .09), (-.10, .09)], [(-.06, -.05), (.06, -.05), (.06, .05), (-.06, .05)]], .04, bk, .01, (0, V[0][1] * 1.13 - .09, V[0][2]))
    return B


def loop(c='#3a2010', b='#d8b070'):
    def g(B, z):
        l = leather(c); y = B.y(0, z, .16); tube([(-.15, y + .04, z), (-.05, y - .01, z + .02), (.06, y - .01, z + .01), (.13, y + .03, z)], .020, l, sm=6); tube([(.06, y - .02, z + .07), (.075, y - .035, z), (.06, y - .02, z - .07)], .030, plain(b, .35, shade(b, -.4), coat=.4), sm=6, radii=[.5, 1, .5])
    return g


@item('coat_fur', el=6)
def f():
    furcoat('#6a4a30', '#3a2414', 1.35, .10, neckfur=('#b89468', '#7a5a38', 1.5), clasp=(loop(), [.42, .06, -.30]))


@item('coat_wolf', el=6)
def f():
    def fn(x, y, z):
        t = noise.fractal(Vector((x * 4, y * 4, z * 2.2)), .9, 2, 3); return (mix('#5e5a56', '#aaa49a', max(0, min(1, .45 + t * .9))), 1)
    furcoat('#8e8a84', '#4a4744', 1.25, .14, fn=fn, neckfur=('#d0c8ba', '#6a6660', 1.45), clasp=(loop('#2a1c14', '#c8c0b0'), [.40, .02, -.36]))


@item('coat_bison', el=6)
def f():
    furcoat('#5a3a20', '#2a180c', 1.40, .115, 1.35, 46000, 1.1, .0095, neckfur=('#2a180c', '#120a06', 1.6), clasp=(loop('#1e120a', '#8a6a44'), [.40, .0, -.40]), lift=.55, belt=None)


@item('coat_bear', el=6)
def f():
    furcoat('#3a2416', '#160c06', 1.30, .17, 1.28, 56000, .28, .0085, neckfur=('#5a3a22', '#241408', 1.35), clasp=(loop('#120a06', '#c8a878'), [.38, -.04]))


@item('coat_lg_scar', el=6)
def f():
    def claw(B, z):
        y = B.y(0, z, .24); k = plain('#1c1410', .2, '#4a3a2c', coat=.7); tube([(-.17, y + .05, z + .05), (-.03, y - .02, z + .04), (.14, y + .04, z - .10)], .045, k, sm=8, radii=[1, .9, .08]); tor(.05, .014, gold(.25), (-.13, y + .03, z + .05), (0, 90, 0))
    def fn(x, y, z):
        s = min(abs((x - .22) + (z - .20) * .5 - d) for d in (0, .10, .20)); inb = -.18 < z < .52 and x > 0 and y < 0
        if inb and s < .018:
            return ('#c89a80', .25)
        return (mix('#2a120a', '#6e3a20', max(0, min(1, .4 + noise.fractal(Vector((x * 3, y * 3, z * 2)), .9, 2, 3)))), 1)
    furcoat('#5a2e1a', '#1e0c06', 1.38, .18, 1.32, 58000, .3, .0085, lin='#6a1612', fn=fn, neckfur=('#1e0e08', '#0a0503', 1.4), clasp=(claw, [.36, -.02, -.40]))


@item('coat_lg_iron', el=6)
def f():
    def cl(B, z):
        y = B.y(0, z, .19); m = metal('#6a7076', .36, '#2a2420', '#d0d6da', dirt_a=.6)
        for q in (-1, 1):
            box(.15, .05, .12, m, (q * .10, y, z), (0, 0, q * 16), bev=.02); sph(.022, m, (q * .13, y - .035, z), seg=14)
        tube([(-.05, y - .03, z), (.05, y - .03, z)], .026, m, sm=0)
    furcoat('#1e1a1a', '#080606', 1.42, .125, 1.36, 46000, 1.15, .0095, lin='#2a2c34', neckfur=('#3a3432', '#100c0c', 1.7), clasp=(cl, [.42, .06, -.30]), lift=.55)


@item('coat_lg_gold', el=6)
def f():
    g = gold(.18)
    def fn(x, y, z):
        d = noise.voronoi(Vector((x * 7, y * 7, z * 7)))[0][0]; c = mix('#c8861c', '#f0c45a', max(0, min(1, .5 + noise.fractal(Vector((x * 3, y * 3, z * 2)), .9, 2, 3)))); return (('#8a4e10', 1) if d < .20 else (c, 1))
    furcoat('#e0a83a', '#a8701a', .72, .060, 1.10, 60000, .15, .0065, lin='#5a1a14', fn=fn, neckfur=('#fbe8b0', '#d8a848', 2.0), clasp=(lambda B, z: B.button(.03, z, g, r=.050, off=.11), [.42, .14, -.14, -.42]))


@item('coat_lg_ghost', el=6)
def f():
    # pelerin: kolsuz, geniş, kukuletalı; gümüş toka
    m = plain('#c8ccd0', 1, ao=0); s = silver(.15)
    R = catmull([(-1.55, .98, .62), (-.9, .86, .54), (-.2, .74, .46), (.40, .66, .40), (.72, .54, .33), (.90, .36, .25), (1.0, .23, .20)], 12); n = len(R) - 1
    def fb(u, v):
        z, rx, ry = R[min(n, int(v * n + .5))]; g = 17 * (1 - v) ** 1.2 + 4; a = D(-90 + g + (360 - 2 * g) * u); q = 1 + .085 * (1 - v) * math.sin(a * 9) + .03 * (1 - v) * math.sin(a * 17 + 1); return (rx * math.cos(a) * q, ry * math.sin(a) * q, z)
    o = grid(fb, 170, 90, m); solid(o, .02, -1); grid(lambda u, v: tuple(c * (.95 if j < 2 else 1) for j, c in enumerate(fb(u, v))), 120, 40, cloth('#5a6a80', weave=40))
    def fn(x, y, z):
        return (mix('#b8c2ce', '#ffffff', max(0, min(1, .55 + noise.fractal(Vector((x * 4, y * 4, z * 2)), .9, 2, 3)))), 1)
    out = grid(lambda u, v: tuple(c * (1.02 if j < 2 else 1) for j, c in enumerate(fb(u, v))), 170, 90, m); fur(out, 60000, .15, '#f4f6f8', '#aab4c0', flow=(0, -.05, -1), lift=.34, r=.0078, fn=fn)
    k = collar(m, .20, .30, 34, .24, .95, .22); fur(k, 17000, .20, '#ffffff', '#c0c8d2', flow=(0, -.15, -1), lift=.55, r=.0078)
    for x in (-.15, .15):
        with Grp((x, -.42, .80), (78, 0, 0)):
            lathe([(.001, .05), (.05, .045), (.06, .02), (.10, .025), (.115, 0), (.10, -.02)], s, sharp=40); sph(.042, plain('#4a7ab0', .08, '#1a3a6a', coat=1), (0, 0, .045), (1, 1, .6))
    for k_ in range(3):
        tube([(-.12, -.46, .79), (0, -.50, .74 - k_ * .045), (.12, -.46, .79)], .010, s, sm=8)


# ------------------------------------------------ yelekler
def vest(mat, lin='#4a2c1c', furd=None, btn=None, zs=(.36, .14, -.08, -.30), col=None, trim=None):
    B = Body(mat, .42, 1.02, (7, 3, 34), w=1.0, fold=.02, lin=LIN(lin), k=6, thick=.035)
    for o in (B.o, B.i):
        T = [sph(.27, mat, (q * .62, 0, .60), (.95, .95, 1.42)) for q in (-1, 1)]; cut(o, *T)
    hole = lambda x, y, z: ((abs(x) - .62) / .258) ** 2 + (y / .258) ** 2 + ((z - .60) / .385) ** 2 > 1
    if furd:
        out = grid(lambda u, v: tuple(q * (1.02 if j < 2 else 1) for j, q in enumerate(B.f(u, v))), 150, 90, plain(furd[0], 1, ao=0)); cut(out, *T)
        fur(out, furd[2], furd[3], furd[0], furd[1], flow=(0, -.05, -1), lift=.3, r=.0062, curl=.15, keep=hole, fn=furd[4] if len(furd) > 4 else None)
    if trim:
        for q in (-1, 1):
            P = []
            for a in np.linspace(0, 2 * math.pi, 40, endpoint=False):
                z = .60 + .36 * math.sin(a); yy = .25 * math.cos(a); t = min(1, max(0, (z + .77) / 1.81)); x = .47 if z < .8 else .47 - (z - .8) * .9; P.append((q * x, yy, z))
            tube(P, .028, trim, sm=2, closed=True)
        for q in (-1, 1):
            B.drape(lambda u, v: (q * (.012 + .05 * u + .16 * max(0, v - .62) ** 1.3), -.74 + 1.60 * v), trim, 4, 60, .040, .02)
    if btn:
        for z in zs:
            B.button(.045, z, btn, r=.034, off=.07)
    return B


@item('coat_cougar', el=6)
def f():
    def fn(x, y, z):
        return (mix('#a87a44', '#dcb27a', max(0, min(1, .5 + noise.fractal(Vector((x * 3, y * 3, z * 2)), .9, 2, 3)))), 1)
    B = vest(leather('#8a5c34'), '#5a2c1c', ('#c8985e', '#8e6234', 42000, .062, fn), plain('#3a2010', .3, coat=.5), trim=leather('#5e3418'))
    for q in (-1, 1):
        pocket(B, leather('#5e3418'), q * .25, -.32, .22, .07)


def scales(c1, c2, c3):
    k = N('pul'); ed = k.voro(21, 'DISTANCE_TO_EDGE', (1, 1, .85), .5); n = k.noise(3, 5); b = k.ramp(n, (.3, c1), (.55, c2), (.75, c3)); b = k.mixc(k.ramp(ed, (0, .85), (.06, 0)), b, shade(c1, -.7)); h = k.ramp(ed, (0, 0), (.15, 1.0))
    k.set(Base_Color=k.mixc(.8, b, k.ao(), 'MULTIPLY'), Roughness=.42, Coat_Weight=.12, Normal=k.bump(h, .8, .03)); return k.m


@item('coat_gator', el=6)
def f():
    B = vest(scales('#2e3a1c', '#566430', '#8e8a54'), '#3a2414', None, brass(.25), trim=leather('#4a2a14'))
    for q in (-1, 1):
        pocket(B, leather('#4a2a14'), q * .25, -.32, .22, .07)


@item('coat_lg_tooth', el=6)
def f():
    B = vest(scales('#10160c', '#28341c', '#5a5c36'), '#5a1612', None, silver(.2), trim=leather('#1e120a'))
    t = plain('#f0e2b8', .25, '#b89a5a', coat=.6)
    P = [(.30 * math.cos(a) * 1.0, .74 + .34 * math.sin(a) - .12) for a in np.linspace(math.pi * 1.02, math.pi * 1.98, 13)]
    tube([(x, B.y(x, z, .10), z) for x, z in P], .012, leather('#2a1a10'), sm=4)
    for i, (x, z) in enumerate(P[1:-1]):
        s = 1.5 - abs(i - 5) * .12; y = B.y(x, z, .11); tube([(x, y, z), (x + x * .10, y - .02, z - .08 * s), (x + x * .02, y - .01, z - .16 * s)], .030 * s, t, sm=5, radii=[1, .8, .08]); tor(.018, .008, silver(.2), (x, y, z + .005), (0, 90, 0))


@item('coat_poncho', el=10)
def f():
    k = N('panco'); uv = k.n('UVMap'); sp = k.n('SeparateXYZ'); k.l(uv.outputs[0], sp.inputs[0]); u, v = sp.outputs[0], sp.outputs[1]
    zz = k.math('ADD', v, k.math('MULTIPLY', k.math('PINGPONG', k.math('MULTIPLY', u, 22), 1.0), .035))
    x = k.n('ValToRGB'); x.color_ramp.interpolation = 'CONSTANT'; e = x.color_ramp.elements; S = [(0, '#7e2e1a'), (.30, '#7e2e1a'), (.42, '#d8b878'), (.455, '#2c4a52'), (.52, '#d8b878'), (.555, '#7e2e1a'), (.66, '#2a1a12'), (.69, '#c87a2a'), (.74, '#2a1a12'), (.77, '#7e2e1a'), (.86, '#d8b878'), (.89, '#2c4a52'), (.94, '#7e2e1a')]
    e[0].position, e[0].color = S[0][0], rgb(S[0][1]) + (1,); e[1].position, e[1].color = S[-1][0], rgb(S[-1][1]) + (1,)
    for p, c in S[1:-1]:
        m_ = e.new(p); m_.color = rgb(c) + (1,)
    k.l(zz, x.inputs[0]); w = k.math('ADD', k.wave(60, .6, dirn='X', detail=1), k.wave(60, .6, dirn='Z', detail=1)); n = k.noise(4, 5)
    k.set(Base_Color=k.mixc(.85, k.mixc(.4, x.outputs[0], k.ramp(n, (.3, '#8a8078'), (.7, '#ffffff')), 'MULTIPLY'), k.ao(.3, .2), 'MULTIPLY'), Roughness=.95, Sheen_Weight=.3, Normal=k.bump(w, .5, .014))
    def g(u, v):
        a = 2 * math.pi * u - math.pi / 2; c, s = math.cos(a), math.sin(a)
        r = .20 + 1.05 * v; fr = max(0, -s)              # öne uzanan üçgen uç
        rx = .20 + (1.02) * math.sin(min(1.57, v * 1.45)) ; ry = .20 + .42 * math.sin(min(1.57, v * 1.6))
        fo = 1 + .10 * v ** 2 * math.sin(a * 8 + 1) + .03 * v * math.sin(a * 15)
        z = 1.0 - .20 * v - (1.02 + .42 * abs(s) ** 3) * v ** 2.1 * (1 - .30 * abs(c) ** 2) + .03 * math.sin(a * 5) * v
        return (rx * c * fo, ry * s * fo, z)
    grid(g, 200, 60, k.m, closed=False, thick=.03)
    fr = cloth('#d8b878', weave=30); V = [g(u, 1.0) for u in np.linspace(0, 1, 140)]; R = random.Random(3)
    for p in V:
        if p[1] < .2:
            tube([p, (p[0] * 1.01 + R.uniform(-.01, .01), p[1] - .01, p[2] - .07), (p[0] * 1.0 + R.uniform(-.02, .02), p[1] - .01, p[2] - .14 + R.uniform(-.02, .02))], .011, fr, sm=3, sec=6)
    tor(.205, .028, cloth('#2a1a12', weave=40), (0, 0, 1.0))


# ------------------------------------------------ şapkalar
def felt(c, sheen=.5):
    k = N('kece'); n = k.noise(2.5, 6, .6); f_ = k.noise(60, 3, .7); col = k.ramp(n, (.3, shade(c, -.35)), (.7, c)); col = k.mixc(k.edge(.05, .05, .5), col, shade(c, .22))
    k.set(Base_Color=k.mixc(.85, col, k.ao(.35, .25), 'MULTIPLY'), Roughness=.88, Sheen_Weight=sheen, Sheen_Tint=shade(c, .5), Sheen_Roughness=.4, Normal=k.bump(f_, .25, .01)); return k.m


def hat(mat, R=1.0, H=.66, rt=.33, rb=.43, curl=.22, dip=.06, crease=0, pinch=0, dents=0, band='#2a1a10', edge=.0, dome=.05, flat=0, roll=0, thick=.03, bmat=None, bw=.10, elong=1.18, sag=.0, fray=0):
    """ön = -y. R kenar yarıçapı, H tepe yüksekliği"""
    def surf(a, t):
        """t: 0 tepe ortası, 1 kenar ucu"""
        c, s = math.cos(a), math.sin(a)
        if t < .30:       # tepe
            q = t / .30; r = rt * q; z = H + dome * (1 - q * q) - (.0 if q < .82 else .05 * ((q - .82) / .18) ** 2)
        elif t < .58:     # yan duvar
            q = (t - .30) / .28; r = rt + (rb - rt) * q ** .85 + .015 * math.sin(q * 3.14); z = (H - .05) * (1 - q) + .02
        else:             # kenarlık
            q = (t - .58) / .42; r = rb + (R - rb) * q; z = .02 - .02 * math.sin(q * 3.14)
            z += curl * (q ** 2.1) * abs(c) ** 1.6 - dip * q ** 1.6 * abs(s) ** 2.2 * (1 if s < 0 else .5) - sag * q ** 2 + roll * q ** 5
            if curl:
                r *= 1 - .10 * curl * abs(c) ** 2 * q ** 2
        x, y = r * c, r * s * elong
        if t < .58:
            h = min(1, max(0, (z - .10) / (H - .10)))
            if crease:
                z -= crease * math.exp(-(x / .12) ** 2) * (1 - (abs(y) / (rt * elong * 1.25)) ** 3 * .75 if abs(y) < rt * elong * 1.25 else .25) * h ** 3
            if pinch:
                k = math.exp(-((y + rt * elong * .55) / .17) ** 2) * h ** 1.6; x *= 1 - pinch * k
            if dents:
                x *= 1 - .05 * dents * h * math.sin(a * 4) ** 2
        if fray and t > .97:
            r2 = 1 + fray * math.sin(a * 90) * .5 + fray * math.sin(a * 37); x *= r2; y *= r2
        return (x, y, z)
    T = list(np.linspace(0, .30, 26)) + list(np.linspace(.315, .58, 30)) + list(np.linspace(.60, 1, 34))
    o = grid(lambda u, v: surf(2 * math.pi * u, T[int(v * (len(T) - 1) + .5)]), 180, len(T) - 1, mat, closed=True); solid(o, thick, -1)
    if band:
        bm = bmat or cloth(band, weave=60, rough=.6, sheen=.5)
        def g(u, v):
            x, y, z = surf(2 * math.pi * u, .574 - .30 * v * bw / H); d = math.hypot(x, y); q = 1 + (thick + .014) / d; return (x * q, y * q, z + .012)
        grid(g, 160, 8, bm, closed=True, thick=.016)
    if edge:
        P = [surf(a, 1.0) for a in np.linspace(0, 2 * math.pi, 120, endpoint=False)]; tube(P, .018 + edge, mat if edge < .01 else bm, sm=0, closed=True, sec=10)
    # içi
    lathe([(.001, .10), (rb * .97, .02)], plain('#1c120c', 1, ao=0), scale=(1, elong, 1))
    return surf


HR = dict(rot=(0, 0, -32), el=17)


def cord(sf, m, r=.022, t=.555, n=1, st=.02):
    for i in range(n):
        P = [(lambda p: (p[0] * 1.06, p[1] * 1.06, p[2]))(sf(a, t - i * st)) for a in np.linspace(0, 2 * math.pi, 60, endpoint=False)]; twist([Vector(p) for p in P + P[:1]], r, m)


@item('hat_cowboy', **HR)
def f():
    s = hat(felt('#6e4a2e'), 1.0, .68, .30, .42, .36, .12, crease=.20, pinch=.36, band=None); l = leather('#2e1a0e')
    for i in range(3):
        P = [(lambda p: (p[0] * 1.05, p[1] * 1.05, p[2]))(s(a, .555 - i * .022)) for a in np.linspace(0, 2 * math.pi, 60, endpoint=False)]; tube(P, .020, l, sm=2, closed=True)
    m = silver(.2)
    for a in range(-160, 200, 36):
        p = s(D(a), .535); d = Vector((p[0], p[1], 0)).normalized()
        with Grp((p[0] * 1.075, p[1] * 1.075, p[2]), [math.degrees(q) for q in Vector((0, 0, 1)).rotation_difference(d).to_euler()]):
            lathe([(.001, .03), (.026, .024), (.042, .008), (.050, .012), (.054, 0)], m, seg=24, sharp=40)
    fe = [plain(c, .7, shade(c, -.4)) for c in ('#c8b48c', '#5a3a22')]
    with Grp((s(D(200), .50)[0] * 1.08, s(D(200), .50)[1] * 1.08, .16), (-18, -34, 20)):
        from i_sise import leaf
        leaf(fe[0], .62, .08, bend=.3); leaf(fe[1], .46, .07, (.03, -.02, 0), (0, 16, 0), bend=.3)


@item('hat_wide', **HR)
def f():
    s = hat(felt('#b89a6c'), 1.22, .60, .32, .44, .16, .10, crease=.14, pinch=.24, band=None, sag=-.02); cord(s, cloth('#7a3a20', weave=30), .024, .55, 2, .03)
    for q, a in ((1, -70), (-1, -84)):
        p = s(D(a), .60); tube([(p[0], p[1] * 1.05, p[2] + .04), (p[0] + .05, p[1] * 1.35, p[2] + .03), (p[0] + .08, p[1] * 1.65, p[2] - .02)], .02, cloth('#7a3a20', weave=30)); lathe([(.02, 0), (.045, -.03), (.05, -.13), (.03, -.17)], cloth('#c8a050', weave=20), loc=(p[0] + .09, p[1] * 1.70, p[2] + .0), rot=(70, 0, 0))


@item('hat_boss', **HR)
def f():
    hat(felt('#9a8662'), 1.02, .84, .30, .43, .05, .02, dome=.12, band='#3a2a1c', bw=.13, edge=.002); 


@item('hat_bowler', **HR)
def f():
    hat(felt('#2e2824', .7), .72, .60, .24, .42, .16, .02, dome=.14, band='#14100e', bw=.12, roll=.06, edge=.012, elong=1.14)


@item('hat_top', rot=(0, 0, -32), el=14)
def f():
    k = N('ipek'); n = k.noise(2, 4); w = k.noise(9, 4, .6, (5, 5, .3)); k.set(Base_Color=k.mixc(.7, k.ramp(n, (.3, '#0e0c10'), (.7, '#1c1a1f')), k.ao(), 'MULTIPLY'), Roughness=.5, Coat_Weight=.18, Coat_Roughness=.4, Sheen_Weight=.4, Sheen_Tint=(.5, .5, .62, 1), Normal=k.bump(w, .12, .01))
    hat(k.m, .72, 1.05, .42, .40, .18, .05, dome=.02, band='#3a1420', bw=.13, roll=.03, edge=.012, elong=1.12, bmat=cloth('#5a1a26', weave=70, rough=.4, sheen=.6))


@item('hat_straw', **HR)
def f():
    k = N('hasir'); uv = k.n('UVMap'); mp = k.n('Mapping'); k.l(uv.outputs[0], mp.inputs[0]); mp.inputs['Scale'].default_value = (60, 26, 1); ch = k.n('TexChecker'); ch.inputs['Scale'].default_value = 1; k.l(mp.outputs[0], ch.inputs[0]); w = k.wave(26, .2, dirn='Y', src='UV', detail=0); n = k.noise(5, 6)
    col = k.mixc(.35, k.ramp(n, (.3, '#a87c34'), (.7, '#dcb868')), k.mixc(ch.outputs[1], '#9a7030', '#ffffff'), 'MULTIPLY')
    k.set(Base_Color=k.mixc(.8, col, k.ao(), 'MULTIPLY'), Roughness=.75, Normal=k.bump(k.math('ADD', w, ch.outputs[1]), .7, .03))
    hat(k.m, 1.10, .56, .32, .43, .10, .10, crease=.08, band='#8a2a1e', bw=.12, fray=.018, dome=.06)


@item('hat_flat', rot=(0, 0, -30), el=24)
def f():
    c = cloth('#6a5e4c', '#3e362a', 50, .95, .6, pat=('ekose', '#2e2820', '#a8885a', 3.0))
    def g(u, v):
        a = 2 * math.pi * u; s, k = math.sin(a), math.cos(a); r = v; fr = max(0, -s)
        R = .74 + .10 * fr; z = .40 * (1 - r ** 2.6) + .12 * s * r - .06 * fr * r * r; q = 1.0
        if r > .82:
            t = (r - .82) / .18; q = 1 - .20 * t ** 1.4; z = .40 * (1 - .82 ** 2.6) * (1 - t) - .16 * t + .12 * s * .82 - .06 * fr * .6
        pl = 1 + .012 * math.sin(a * 8) * (r > .2)
        return (R * r ** .8 * k * q * pl, R * 1.12 * r ** .8 * s * q * pl, z)
    grid(g, 160, 60, c, closed=True, thick=.03)
    def vis(u, v):
        a = D(-90 + (u - .5) * 118); r0 = .74; e = .30 * math.sin(math.pi * (.06 + .88 * u)) ** .55; return ((r0 * .84 + e * v) * math.cos(a) * 1.02, (r0 * .98 + e * v) * math.sin(a) * 1.02, -.12 - .10 * v ** 1.5 - .02 * math.cos((u - .5) * 3) + .05 * abs(u - .5) * 2)
    grid(vis, 60, 16, c, thick=.035)
    sph(.05, c, (0, 0, .41), (1, 1, .5)); lathe([(.60, -.17), (.60, -.02)], c, scale=(1, 1.12, 1)); lathe([(.001, -.05), (.60, -.12)], LIN(), scale=(1, 1.12, 1))
    for i in range(8):
        a = i * math.pi / 4 + .39; tube([g(a / 6.283 % 1, v) for v in np.linspace(.03, .80, 14)], .008, cloth('#2e2820'), sm=0, sec=6)


@item('hat_fur', rot=(0, 0, -26), el=16)
def f():
    m = plain('#3a2818', 1, ao=0); o = lathe([(.001, .70), (.25, .68), (.45, .56), (.53, .34), (.54, .0)], m, sm=8, scale=(1, 1.12, 1), sharp=180)
    def fn(x, y, z):
        return (mix('#4a3826', '#a88c68', max(0, min(1, .45 + noise.fractal(Vector((x * 4, y * 4, z * 3)), .9, 2, 3)))), 1)
    fur(o, 34000, .15, '#8a6e50', '#33241a', flow=lambda x, y, z: (x * .4, y * .4 + .2, -1), lift=.35, r=.0075, fn=fn)
    P = [(.36, .40, .25), (.62, .46, -.05), (.72, .40, -.50), (.62, .28, -.98)]; t = tube(P, .155, m, sm=10, radii=[.6, 1, 1.1, .35], sec=24)
    def ft(x, y, z):
        return ('#15100c' if math.sin((z + .1) * 21) > .1 or z < -.86 else '#a88e6a', 1.1)
    fur(t, 15000, .15, '#8a6e50', '#33241a', flow=(.05, -.05, -1), lift=.42, r=.0075, fn=ft)
    lathe([(.001, .02), (.50, .02)], LIN(), scale=(1, 1.12, 1)); 
    b = lathe([(.55, -.02), (.57, .14), (.55, .20)], m, scale=(1, 1.12, 1), sharp=180); fur(b, 13000, .11, '#5a4430', '#1e140c', flow=(0, 0, -1), lift=.5, r=.0075)


@item('hat_bonnet', rot=(0, 0, -50), el=12)
def f():
    c = cloth('#8e6a7c', '#5a3e4e', 60, .95, .4, pat=('puan', '#f0e0d8', 11)); w = cloth('#f0e6d8', weave=60)
    def cr(u, v):     # tepe: arkada büzgülü kese
        a = math.pi * u; k = 1 + .02 * math.sin(a * 24) * (1 - v); y = .62 - .85 * v; r = .56 * math.sin(min(1.57, .25 + v * 1.5)) * k; return (r * math.cos(a) * 1.0, y, r * math.sin(a) * 1.10 - .25 * 0)
    grid(cr, 120, 40, c, thick=.02)
    def br(u, v):     # yüzü çevreleyen siperlik
        a = math.pi * (-.10 + 1.20 * u); r = .56 + .24 * v ** .8; y = -.23 - .52 * v * (1 + .25 * math.sin(math.pi * u)); return (r * math.cos(a), y, r * math.sin(a) * 1.10)
    grid(br, 120, 24, c, thick=.03)
    def rf(u, v):
        a = math.pi * (-.10 + 1.20 * u); y = -.75 - .13 * math.sin(math.pi * u) - .10 * v; r = .80 + .03 * math.sin(u * 150) * v + .02 * v; return (r * math.cos(a), y, r * math.sin(a) * 1.10)
    grid(rf, 420, 6, w, thick=.008)
    def sk(u, v):     # ense eteği
        a = math.pi * (1.06 + .88 * u) ; r = .50 + .14 * v; return (r * math.cos(a) * -1, .30 + .30 * math.sin(math.pi * u) * 1.0 - .1 + .02 * math.sin(u * 60) * v, -.02 - .40 * v)
    grid(sk, 160, 14, c, thick=.02)
    P = [br(u, 0) for u in np.linspace(0, 1, 60)]; tube([(p[0] * 1.02, p[1], p[2] * 1.02) for p in P], .030, w, sm=0, flat=.6)
    for q in (-1, 1):
        grid(lambda u, v: (q * (.55 - .40 * v + .04 * math.sin(v * 7)) + (u - .5) * .10, -.40 - .12 * math.sin(v * 3) + (u - .5) * .03, -.12 - .95 * v), 4, 40, w, thick=.010)


# ------------------------------------------------ maskeler
@item('mask_bandana', el=8)
def f():
    from PIL import ImageDraw
    w, h = 900, 900; im = canvas(w, h, '#a4241a', .5, 6); d = ImageDraw.Draw(im); cr = '#f0e2cc'
    for i in range(9):
        for j in range(9):
            x, y = 50 + i * 100 + (50 if j % 2 else 0), 50 + j * 100
            for a in range(6):
                t = a * 1.047; d.ellipse([x + 15 * math.cos(t) - 6, y + 15 * math.sin(t) - 6, x + 15 * math.cos(t) + 6, y + 15 * math.sin(t) + 6], fill=cr)
            d.ellipse([x - 7, y - 7, x + 7, y + 7], fill='#1a0e0c')
    for i in range(18):
        for y in (12, 34):
            d.ellipse([i * 50 + 12, y, i * 50 + 30, y + 18], fill=cr)
    d.line([0, 62, w, 62], fill='#1a0e0c', width=7)
    m = image(im, .9, sheen=.4)
    def g(u, v):
        s = (u - .5) * 2; W_ = 1 - v ** 1.25 * .96; a = s * 1.28 * W_; r = .72 + .05 * math.sin(v * 3.14); fo = .035 * math.sin(v * 17 + abs(s) * 7) * (.3 + abs(s)) + .02 * math.sin(s * 11 + v * 5)
        return ((r + fo) * math.sin(a), -(r + fo) * math.cos(a) * (1.0 + .14 * math.exp(-(s / .22) ** 2) * (1 - v) ** 1.5), .58 - 1.45 * v - .10 * (1 - abs(s)) * (1 - v) * 0 + .06 * abs(s) * (1 - v))
    uv = lambda: None
    o = grid(g, 120, 70, m, thick=.012)
    # doku: üçgen bez
    L = o.data.uv_layers[0]
    for p in o.data.polygons:
        for li in p.loop_indices:
            u, v = L.data[li].uv; W_ = 1 - v ** 1.25 * .96; L.data[li].uv = (.5 + (u - .5) * W_, 1 - v)
    k = image(im, .9, sheen=.4)
    for q in (-1, 1):
        grid(lambda u, v: (q * (.70 + .10 * v + .02 * math.sin(v * 9)) , -.20 + .42 * v, .52 + .12 * math.cos(v * 5) * .3 + (u - .5) * (.22 - .10 * v)), 10, 30, k, thick=.02)
        blob(.10, k, (q * .14 * .0 + q * .82, .24, .54), (1, .8, 1), .1, 2, 3); grid(lambda u, v: (q * (.82 + .20 * v), .24 - .05 * v, .54 - .34 * v + (u - .5) * (.08 + .14 * v)), 8, 20, k, thick=.012)


@item('mask_sack', el=8)
def f():
    b = cloth('#b89460', '#7a5a30', 20, .97, 1.0)
    o = loft([(0, 0, -.62, .56, .50), (0, 0, -.40, .44, .40), (0, 0, -.10, .54, .50), (0, 0, .30, .60, .56), (0, 0, .70, .52, .48), (0, 0, .95, .34, .30), (0, 0, 1.03, .10, .08)], b, exp=2.2, caps=False, fold=lambda a, t: 1 + .05 * math.sin(a * 9) * max(0, .35 - t) * 3 + .015 * math.sin(a * 5 + t * 9)); disp(o, .015, 2, 3)
    for q in (-1, 1):   # tepe köşeleri
        lathe([(.17, 0), (.10, .14), (.02, .22)], b, sm=4, loc=(q * .24, 0, .84), rot=(0, q * 42, 0), scale=(1, .8, 1), sharp=180)
    dk = plain('#070403', 1, ao=0); th = cloth('#e8d8b0', weave=40); bl = cloth('#2a1a10', weave=40)
    for q in (-1, 1):
        with Grp((q * .22, -.545, .40), (6, 0, q * 18)):
            o = sph(.105, dk, scale=(1.05, .20, .86)); tor(.108, .014, b, (0, -.012, 0), (90, 0, 0), scale=(1.05, .86, 1))
            for i in range(9):
                a = i * .698; tube([(.10 * math.cos(a), -.03, .085 * math.sin(a)), (.15 * math.cos(a + .1), -.02, .128 * math.sin(a + .1))], .007, th, sm=0, sec=6)
    P = [(-.22, -.50, .08), (-.10, -.545, .05), (.04, -.55, .06), (.20, -.51, .10)]; tube(P, .012, bl, sm=6)
    V = catmull(P, 4)
    for i, p in enumerate(V[::1]):
        tube([(p[0] - .012, p[1] - .012, p[2] + .055), (p[0] + .014, p[1] - .014, p[2] - .055)], .010, bl, sm=0, sec=6)
    box(.20, .02, .22, cloth('#7a6a50', weave=24), (.34, -.40, -.06), (0, 12, 44), bev=.004)
    rp = rope_mat(); twist([Vector((.462 * math.cos(a), .425 * math.sin(a), -.40 + .012 * math.sin(a * 2))) for a in np.linspace(0, 6.283, 80)], .030, rp); twist(fine([(.02, -.44, -.40), (.10, -.52, -.52), (.06, -.55, -.80)], 14), .028, rp); twist(fine([(-.02, -.44, -.40), (-.12, -.52, -.50), (-.16, -.54, -.70)], 14), .028, rp)
