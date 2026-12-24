"""Doğa: bitki, balık, post, boynuz, diş, taş"""
from firca import *
from c_sise import yaprak


def bag(t, x=50, y=80, c='krem'):
    """demetin ipi"""
    t.shape(rect(x - 9, y - 5, 18, 9, 3), c, 1.6, hatch=.6, hl=0, line=1.2); t.inks([[(x - 8, y - 2), (x + 8, y - 1)], [(x - 8, y + 1), (x + 8, y + 2)]], .7); t.ink([(x + 4, y + 2), (x + 14, y + 8), (x + 10, y + 16)], 1.6)


def demet(t, c, L, W, n=5, cicek=None, bas=16, yap=5, acik=60, sap='zeytin'):
    """n dal; cicek(t, x, y, açı) dalın ucuna"""
    U_ = []
    for i in range(n):
        q = (i - (n - 1) / 2) / max(1, (n - 1) / 2); X, Y = 50 + q * acik * .55, bas + abs(q) ** 1.6 * 16; U_.append((X, Y, q)); t.shape(ribbon([(50 - q * 5, 98), (50, 80), (50 + (X - 50) * .45, 52), (X, Y)], 2.6, lambda u: 1.2 - .5 * u), sap, .8, hatch=0, hl=0, line=1.0)
    for j in range(yap):
        for X, Y, q in U_:
            u = .12 + .80 * j / max(1, yap - 1); x = 50 + (X - 50) * u ** .9; y = 74 - (74 - Y) * u; a = -90 + q * 34
            for s in (-1, 1):
                yaprak(t, x, y, L * (1 - .25 * u), W * (1 - .25 * u), a + s * (56 - 14 * u), c, line=1.0)
    for X, Y, q in U_:
        if cicek:
            cicek(t, X, Y, q)
        else:
            yaprak(t, X, Y + 3, L * .9, W * .9, -90 + q * 30, c)
    bag(t)


@item('yarrow')
def f(t):
    def c(t, x, y, q):
        [t.ink([(x, y + 10), (x + d, y + 1)], 1.0, False) for d in (-10, -4, 4, 10)]; [t.shape(ell(x + d, y + e, 4.6, 3.8), 'beyaz', 1.6, dark=.22, hatch=0, hl=0, line=1.0) for d, e in ((-11, 2), (11, 2), (-6, -2), (6, -2), (0, -3), (-3, 2), (4, 2))]; [t.fill(ell(x + d, y + e, 1.2), 'hardal') for d, e in ((-11, 2), (11, 2), (-6, -2), (6, -2), (0, -3))]
    demet(t, 'yesil', 15, 5, 3, c, 14, 4, 58)


@item('sage')
def f(t):
    def c(t, x, y, q):
        [t.shape(ell(x + d, y - e, 2.6, 3.4), 'mor', .9, hatch=0, hl=.5, line=.9) for d, e in ((-3, 0), (3, 1), (-2.4, 5), (2.6, 6), (0, 10))]
    demet(t, 'ada', 24, 9, 3, c, 20, 4, 52)


@item('mint')
def f(t):
    demet(t, 'yesil', 26, 16, 3, None, 24, 3, 56)


@item('oregano')
def f(t):
    def c(t, x, y, q):
        [t.shape(ell(x + d, y - e, 3.4), 'pembe', 1.1, hatch=0, hl=.6, line=.9) for d, e in ((-4, 0), (4, 0), (0, 4), (-2, -3), (3, -3))]
    demet(t, 'zeytin', 11, 6.5, 5, c, 14, 5, 66, 'kahve')


@item('milkweed')
def f(t):
    def c(t, x, y, q):
        t.shape(ell(x, y, 13), 'pembe', 5, hl=2); [t.fill(tr([[(3 * (1 if i % 2 == 0 else .4) * math.cos(i * math.pi / 5), 3 * (1 if i % 2 == 0 else .4) * math.sin(i * math.pi / 5)) for i in range(11)]], dx=x + d, dy=y + e, cx=0, cy=0), 'krem') for d, e in ((-6, -3), (0, -8), (6, -4), (-4, 4), (3, 2), (8, 4))]
    demet(t, 'ada', 28, 12, 2, c, 18, 3, 44)


@item('ginseng')
def f(t):
    t.shape(ribbon([(50, 48), (51, 30), (50, 18)], 3), 'yesil', .8, hatch=0, hl=0); [yaprak(t, 50, 24, 26, 13, a, 'yesil', sh=3) for a in (196, -16, 226, -46)]; yaprak(t, 50, 22, 22, 12, -90, 'zeytin', sh=3); [t.shape(ell(x, y, 3.6), 'kiremit', 1.4, hatch=0, hl=.8, line=1) for x, y in ((46, 24), (54, 24), (50, 19), (50, 28))]
    [t.shape(ribbon(P, w, lambda u: 1 - .86 * u ** 1.3), 'krem', 3, dark=.36, hatch=.8, hl=0) for P, w in (([(46, 60), (32, 66), (22, 80), (24, 92)], 9), ([(56, 60), (70, 64), (80, 76), (90, 80)], 9), ([(50, 66), (42, 82), (40, 100)], 13), ([(54, 66), (62, 84), (72, 98)], 12))]; t.shape('M44 44C36 50 36 66 42 74C48 80 56 80 60 74C66 64 64 50 56 44C52 42 48 42 44 44Z', 'krem', 6, dark=.36, hl=0); t.inks([[(40, 54), (48, 56), (58, 54)], [(40, 64), (50, 67), (61, 63)], [(42, 84), (48, 86)], [(62, 82), (67, 80)], [(30, 70), (34, 74)]], 1.1); t.inks([[(24, 78), (14, 82)], [(80, 72), (86, 66)], [(40, 92), (32, 98)], [(66, 90), (62, 100)]], 1.0)


@item('mushroom')
def f(t):
    def m(x, y, s, r, c):
        with t(dx=x - 50, dy=y - 50, s=s, rot=r):
            t.shape('M38 48H62C60 64 62 78 70 90C64 98 36 98 30 90C38 78 40 64 38 48Z', 'krem', 6, dark=.36, hl=0); t.shape('M4 50C20 60 80 60 96 50C88 64 70 64 50 64C30 64 12 64 4 50Z', 'hardal', 2, hatch=0, hl=0); [t.ink([(18 + i * 8, 56), (28 + i * 5.5, 62)], 1.1, False) for i in range(9)]; t.shape('M4 50C4 22 26 6 50 6C74 6 96 22 96 50C80 60 20 60 4 50Z', c, 11, hl=5); [t.shape(ell(X, Y, a, b), 'krem', 1.4, dark=.25, hatch=0, hl=0, line=1.2) for X, Y, a, b in ((32, 26, 7, 6), (56, 18, 6, 5), (74, 36, 6, 6.4), (48, 42, 7, 5), (20, 44, 5, 4))]
    m(26, 66, .50, -12, 'pas'); m(78, 72, .42, 14, 'pas'); m(52, 46, .84, 0, 'kiremit'); [t.shape(ribbon([(x, 98), (x + d, 88), (x + d * 1.8, 80)], 3.4, lambda u: 1.1 - u), 'yesil', .6, hatch=0, hl=0, line=.9) for x, d in ((14, -3), (20, 2), (40, -2), (66, 2), (88, 3), (60, -2))]


@item('wildflower')
def f(t):
    L = [(50, 16, 'beyaz', 'hardal', 13), (24, 30, 'altin', 'kahve', 12), (76, 30, 'mor', 'altin', 12), (38, 44, 'kiremit', 'koyu', 11), (64, 46, 'gok', 'altin', 11)]
    [t.shape(ribbon([(50 - (x - 50) * .1, 98), (50, 80), (50 + (x - 50) * .5, 62), (x, y)], 2.6), 'yesil', .7, hatch=0, hl=0, line=1) for x, y, *_ in L]; [yaprak(t, 50, 76, 30, 8, a, 'yesil') for a in (200, -20, 222, -44)]
    for x, y, c, g, r in L:
        [t.shape(tr([smooth([(2, 0), (r * .55, -r * .24), (r, -r * .08), (r, r * .08), (r * .55, r * .24), (2, 0)], 5)], dx=x, dy=y, rot=i * 40 + x, cx=0, cy=0), c, 1.3, hatch=0, hl=0, line=1.0) for i in range(9)]; t.shape(ell(x, y, r * .32), g, 1.4, hatch=.6, hl=0, line=1.1)
    bag(t, c='kiremit')


# ------------------------------------------------------------------ balık (su çizgisi üstünde kıvrılan)
def balik(t, sirt, yan, karin, kal=1.0, boy=1.0, nokta=None, band=None, serit=None, yuzgec=None, sivri=0, biyik=0, dis=0, sirty=((34, 58, 15),), kuyruk=1.0, goz='altin', pis=0, ek=None):
    """baş sağ üstte, kuyruk sol altta; kal: kalınlık"""
    om = [(14, 74), (26, 72), (40, 65), (54, 54), (68, 42), (80, 31), (92, 21)]; O = smooth(om, 12); n = len(O); yz = yuzgec or mix(sirt, yan, .4)
    pr = lambda u: kal * (.24 + .76 * math.sin(math.pi * min(1, (u * .86 + .02))) ** .85) * (1 if u < .86 - .1 * sivri else (1 - ((u - .86 + .1 * sivri) / (.14 + .1 * sivri)) ** (1.7 - .5 * sivri) * (.82 - .15 * sivri)))
    def yan_(k, a=0, b=1):
        o = []
        for i in range(int(a * (n - 1)), int(b * (n - 1)) + 1):
            (x0, y0), (x1, y1) = O[max(0, i - 1)], O[min(n - 1, i + 1)]; l = math.hypot(x1 - x0, y1 - y0); w = 17.5 * pr(i / (n - 1)) * k; o.append((O[i][0] + (y1 - y0) / l * w, O[i][1] - (x1 - x0) / l * w))
        return o
    at = lambda u, k: yan_(k, u, u)[0]
    # kuyruk
    t.shape(tr(f'M50 50C40 44 30 {38 - 10 * kuyruk} 22 {30 - 8 * kuyruk}C26 40 27 46 24 50C28 56 26 64 20 {72 + 8 * kuyruk}C32 {64 + 6 * kuyruk} 42 56 50 50Z', dx=-34, dy=24, rot=-14, s=.92), yz, 5, hl=0); t.inks([[(14, 74), (2, 66), (-6, 58)], [(12, 75), (0, 78), (-8, 84)], [(13, 74), (2, 72), (-4, 71)]], 1.0)
    # sırt, anal, karın yüzgeçleri
    for a, b, h in sirty:
        A, B = at(a / 100, .9), at(b / 100, .9); M = at((a + b) / 200, .9 + h / 17.5 / pr((a + b) / 200)); C = at(b / 100 - .02, .9 + h * .55 / 17.5 / pr(b / 100)); D = at(a / 100 - .06, .9 + h * .8 / 17.5 / pr(a / 100)); t.shape([[A, D] + smooth([D, M, C], 6) + [B, A]], yz, 3, hl=0); t.inks([[at((a + (b - a) * q) / 100, .95), at((a + (b - a) * q) / 100 - .03, .9 + h * .75 / 17.5 / pr(a / 100))] for q in (.25, .5, .75)], .9)
    for a, b, h in ((20, 32, 10), (46, 54, 10)):
        A, B, M = at(a / 100, -.9), at(b / 100, -.9), at(a / 100 - .05, -.9 - h / 17.5 / pr(a / 100)); t.shape([[A, M, at((a + b) / 200 - .02, -.9 - h * .6 / 17.5 / pr(b / 100)), B, A]], yz, 2.4, hatch=.6, hl=0, line=1.3)
    if biyik:
        t.inks([[at(.96, -.3), (102 + 4 * biyik, 34), (98 + 6 * biyik, 48 + 8 * biyik)], [at(.94, -.6), (90, 44), (86 + 4 * biyik, 58 + 10 * biyik)], [at(.97, .3), (100 + 5 * biyik, 12), (108 + 4 * biyik, 16)]], 2.0)
    G = [yan_(1) + yan_(-1)[::-1]]; G[0].append(G[0][0]); m = t.shape(G, yan, 0, hatch=0, hl=0, line=0); t.fill([yan_(1.2) + yan_(.18)[::-1]], sirt, clip=m); t.fill([yan_(-.42) + yan_(-1.2)[::-1]], karin, clip=m)
    if serit:
        t.fill([yan_(.10, .06, .80) + yan_(-.14, .06, .80)[::-1]], serit, clip=m, k=.85)
    if band:
        for i in range(band[1]):
            u = .08 + .68 * i / (band[1] - 1); t.fill(ribbon([at(u, 1.1), at(u + .015, .4), at(u - .01, -.25)], band[2], lambda q: 1.15 - .8 * q), band[0], clip=m)
    if nokta:
        R = random.Random(5); [t.fill(ell(*at(R.uniform(.06, .80), R.uniform(nokta[3], .9)), nokta[2] * R.uniform(.7, 1.2)), nokta[0], clip=m) for _ in range(nokta[1])]
    # pullar
    if not biyik and not pis:
        for i in range(17):
            for j in range(5):
                u = .10 + .66 * i / 16 + (j % 2) * .02; x, y = at(u, -.62 + j * .32); a = math.degrees(math.atan2(at(u + .02, 0)[1] - at(u, 0)[1], at(u + .02, 0)[0] - at(u, 0)[0])); t.ink([(x + 1.7 * math.cos(math.radians(a + b)), y + 1.7 * math.sin(math.radians(a + b))) for b in (100, 140, 180, 220, 260)], .7, False, k=.55, clip=m)
    if pis:
        [t.fill(ribbon([at(u, 1.2), at(u - .10, -1.2)], 3.6, None, 0), INK, clip=m, k=.85) for u in (.18, .34, .50, .66)]
    t.tara(m, np.clip(gaussian_filter(1 - t.maske([yan_(1.4) + yan_(-.30)[::-1]]), 8) * 1.3 - .05, 0, 1)); t.cizgi(G, 1.7)
    if ek:
        ek(t, at, m)
    # baş
    t.ink([at(.80, .92), at(.765, .3), at(.77, -.3), at(.815, -.9)], 1.7); x, y = at(.90 - .03 * sivri, .36); t.shape(ell(x, y, 3.3), goz, 0, hatch=0, hl=0, line=1.2); t.fill(ell(x + .3, y, 1.6), INK); t.ink([at(1.0, -.5), at(.95, -.34), at(.90 - .05 * sivri, -.42)], 1.5)
    if dis:
        [t.fill(poly(at(.90 + i * .025, -.42), at(.915 + i * .025, -.42), at(.905 + i * .025, -.95)), 'beyaz') for i in range(4)]
    A, B = at(.70, -.05), at(.74, -.55); t.shape([[A, at(.56, -.5), at(.54, -.85), at(.62, -.8), B, A]], yz, 2.2, hatch=.6, hl=0, line=1.3)


def su(t):
    for x, y, r in ((4, 92, 0), (84, 58, 0), (30, 96, 0)):
        t.fill(ell(x, y, 2.4, 3.2), 'gok')


B_ = dict(
    fish_perch=dict(sirt='zeytin', yan='hardal', karin='krem', kal=1.10, band=('koyu', 7, 4.2), yuzgec='pas', sirty=((30, 50, 15), (54, 68, 10))),
    fish_bass=dict(sirt='yesil', yan='ada', karin='krem', kal=1.24, serit='koyu', sirty=((28, 46, 10), (50, 68, 16)), yuzgec='zeytin'),
    fish_trout=dict(sirt='zeytin', yan='krem', karin='beyaz', serit='pembe', nokta=('koyu', 60, 1.0, -.05), sirty=((38, 54, 13), (10, 14, 6)), yuzgec='pembe'),
    fish_salmon=dict(sirt='demir', yan='acik', karin='beyaz', kal=1.08, nokta=('koyu', 34, .9, .3), serit='pembe', sirty=((40, 54, 12), (10, 14, 6)), yuzgec='celik'),
    fish_mackerel=dict(sirt='deniz', yan='gok', karin='beyaz', kal=.80, band=('lacivert', 13, 2.2), sirty=((44, 60, 10), (22, 30, 7)), yuzgec='deniz', kuyruk=1.15),
    fish_cod=dict(sirt='deri', yan='kagit', karin='beyaz', kal=1.12, nokta=('kahve', 40, 1.3, -.1), sirty=((52, 68, 12), (30, 46, 11), (14, 24, 8)), yuzgec='deri', biyik=0),
    fish_catfish=dict(sirt='demir', yan='celik', karin='krem', kal=1.06, biyik=1.0, sirty=((58, 68, 13),), yuzgec='demir', kuyruk=.8),
    fish_pike=dict(sirt='yesil', yan='zeytin', karin='krem', kal=.78, sivri=1, nokta=('krem', 46, 1.2, -.7), sirty=((16, 30, 13),), yuzgec='pas', dis=1),
    raw_fish=dict(sirt='gok', yan='acik', karin='beyaz', sirty=((38, 56, 12),), yuzgec='celik'),
    cooked_fish=dict(sirt='kahve', yan='pas', karin='hardal', pis=1, sirty=((38, 56, 10),), yuzgec='koyu', goz='krem'),
    salted_fish=dict(sirt='celik', yan='kagit', karin='krem', kal=.86, sirty=((38, 56, 9),), yuzgec='celik', goz='krem'),
    fe_smoked_trout=dict(sirt='kahve', yan='pas', karin='altin', nokta=('koyu', 40, .9, -.05), sirty=((38, 54, 10), (10, 14, 5)), yuzgec='kahve', goz='krem'),
    lg_fish_ghost=dict(sirt='gok', yan='beyaz', karin='beyaz', kal=1.14, nokta=('celik', 40, 1.0, 0), sirty=((36, 56, 18), (10, 15, 8)), yuzgec='acik', goz='kiremit', kuyruk=1.3),
    lg_fish_copper=dict(sirt='bordo', yan='pas', karin='altin', kal=1.20, nokta=('koyu', 34, 1.0, .2), serit='altin', sirty=((36, 56, 17), (10, 15, 8)), yuzgec='kiremit', kuyruk=1.3),
    lg_fish_whisker=dict(sirt='siyah', yan='demir', karin='kagit', kal=1.24, biyik=1.7, nokta=('siyah', 30, 1.8, -.3), sirty=((56, 68, 17),), yuzgec='siyah', kuyruk=1.0),
    lg_fish_jaw=dict(sirt='yesil', yan='zeytin', karin='krem', kal=.96, sivri=1, dis=1, nokta=('krem', 46, 1.4, -.6), sirty=((14, 30, 17),), yuzgec='bordo', kuyruk=1.25))


def _b(id, kw):
    def g(t):
        with t(s=.84, dx=5, dy=-3):
            cizb(t)

    def cizb(t):
        balik(t, **kw)
        if id == 'cooked_fish':
            from c_sise import limon; limon(t, 76, 80, 13); yaprak(t, 44, 90, 20, 8, -10, 'yesil')
        elif id == 'salted_fish':
            R = random.Random(3); [t.shape(tr(rect(-1.6, -1.6, 3.2, 3.2), dx=x, dy=y, rot=R.uniform(0, 90), cx=0, cy=0), 'beyaz', 0, hatch=0, hl=0, line=.7) for x, y in [(30, 60), (38, 70), (46, 52), (52, 62), (60, 44), (66, 54), (74, 34), (22, 74), (42, 60), (58, 54), (76, 46), (70, 42)]]
        elif id == 'raw_fish':
            t.ink([(92, 21), (100, 8), (92, -4), (82, 4)], 2.0)
        elif id == 'fe_smoked_trout':
            [t.shape(ribbon(q, 3.4), 'krem', .8, hatch=0, hl=0, line=1) for q in ([(24, 60), (34, 82)], [(56, 36), (70, 56)])]
        elif id == 'lg_fish_jaw':
            t.inks([[(97, 30), (102, 38), (96, 42), (93, 37)], [(90, 36), (92, 44), (86, 46)]], 1.6)
    item(id)(g)


for _i, _k in B_.items():
    _b(_i, _k)


# ------------------------------------------------------------------ post: tahta çerçeveye gerilmiş
GOVDE = {'std': 'M50 6C56 6 58 12 60 17C68 19 74 12 82 10C90 10 90 18 84 23C76 29 72 35 72 45C72 55 74 63 82 69C90 74 90 82 82 82C73 81 66 75 58 76C56 82 54 88 50 90C46 88 44 82 42 76C34 75 27 81 18 82C10 82 10 74 18 69C26 63 28 55 28 45C28 35 24 29 16 23C10 18 10 10 18 10C26 12 32 19 40 17C42 12 44 6 50 6Z',
         'kuy': 'M50 2C56 2 58 8 60 13C67 15 73 9 81 7C89 7 89 15 83 20C75 26 70 31 70 40C70 49 73 56 81 62C88 67 87 75 80 75C71 74 65 68 58 68C58 76 61 84 58 94C56 100 44 100 42 94C39 84 42 76 42 68C35 68 29 74 20 75C13 75 12 67 19 62C27 56 30 49 30 40C30 31 25 26 17 20C11 15 11 7 19 7C27 9 33 15 40 13C42 8 44 2 50 2Z',
         'iri': 'M50 6C60 6 64 12 68 15C76 16 82 10 90 12C98 15 95 24 89 28C84 33 83 40 83 48C83 56 84 63 90 69C97 75 94 84 87 85C78 86 72 80 64 82C58 84 56 90 50 91C44 90 42 84 36 82C28 80 22 86 13 85C6 84 3 75 10 69C16 63 17 56 17 48C17 40 16 33 11 28C5 24 2 15 10 12C18 10 24 16 32 15C36 12 40 6 50 6Z',
         'tav': 'M42 22C38 12 38 2 44 1C49 2 49 12 48 20H52C51 12 51 2 56 1C62 2 62 12 58 22C64 24 70 22 76 24C80 28 74 34 70 40C68 48 70 56 76 62C82 68 80 76 73 76C66 74 62 70 57 71C57 76 58 82 50 83C42 82 43 76 43 71C38 70 34 74 27 76C20 76 18 68 24 62C30 56 32 48 30 40C26 34 20 28 24 24C30 22 36 24 42 22Z'}


def post(t, kind, ana, koyu, acik, kil=6, sirt=None, sirtw=.8, yele=None, leke=None, kenar=None, kuyruk=None, bacak=None, sagri=None, n=520, seed=3, w=1.0, kiv=1.0, kacak=1):
    B = GOVDE[kind]; R = random.Random(seed); E = svg(B)[0]; L = []; D = lambda x, y: math.degrees(math.atan2(24 + abs(x - 50) * .3, (x - 50) * 1.0))
    if kacak:
        for (x0, y0), (x1, y1) in zip(E, E[1:]):
            for _ in range(3):
                q = R.random(); x, y = x0 + (x1 - x0) * q, y0 + (y1 - y0) * q; a = math.degrees(math.atan2(y - 34, (x - 50) * 1.3)); L.append((x - 2 * math.cos(math.radians(a)), y - 2 * math.sin(math.radians(a)), a + R.uniform(-20, 20) + (16 if x > 50 else -16), R.uniform(.75, 1.25) * kil * .85, R.uniform(-1, 1) * kiv))
        t.strokes(L, kenar or ana, 2.6)
    m = t.shape(B, ana, 6, hl=0, line=0, hatch=0, dark=.34)
    if kenar:
        k = np.clip(gaussian_filter(1 - m, 3.4 * U) * 2.6 - .5, 0, 1); t.c = t.c * (1 - (k * m)[..., None]) + rgb(kenar) * (k * m)[..., None]
    if sirt:
        t.fill(tr('M50 8C58 14 61 28 61 44C61 60 56 74 50 88C44 74 39 60 39 44C39 28 42 14 50 8Z', sx=sirtw, s=1), sirt, 1.5, .85, m)
    if yele:
        t.fill('M34 12C42 6 58 6 66 12C70 22 66 34 50 38C34 34 30 22 34 12Z', yele, 1.8, .9, m)
    if sagri:
        t.fill('M38 74C42 68 58 68 62 74C62 82 56 90 50 92C44 90 38 82 38 74Z', sagri, 1.4, 1, m)
    if bacak:
        [t.fill(ell(x, y, 11), bacak, 1.5, .9, m) for x, y in ((13, 12), (87, 12), (13, 80), (87, 80))]
    if kuyruk:
        t.fill(rect(38, 82, 24, 20), kuyruk, 1.5, 1, m)
    if leke:
        [t.fill(ell(R.uniform(16, 84), R.uniform(12, 84), leke[2] * R.uniform(.8, 1.3), leke[2] * R.uniform(.7, 1)), leke[0], .6, .9, m) for _ in range(leke[1])]
    F = [(R.uniform(6, 94), R.uniform(4, 98)) for _ in range(n)]; h = int(n * .42); t.strokes([(x, y, D(x, y) + R.uniform(-13, 13) * kiv, R.uniform(.8, 1.4) * kil, R.uniform(-1, 1) * kiv) for x, y in F[:h]], acik, w, m, k=.78); t.strokes([(x, y, D(x, y) + R.uniform(-13, 13) * kiv, R.uniform(.8, 1.4) * kil, R.uniform(-1, 1) * kiv) for x, y in F[h:]], koyu, w * .85, m, True, .85)
    if kacak:
        t.strokes([(a, b, c + 6, d * .8, e) for a, b, c, d, e in L[::2]], INK, .85, None, True, .9)
    else:
        t.cizgi(B, 1.6)
    return m


def _p(id, **k):
    def g(t):
        post(t, **k)
    item(id)(g)


_p('rabbit_pelt', kind='tav', ana='kagit', koyu=INK, acik='beyaz', kil=4.5, sirt='deri', sirtw=.9, kenar='krem', n=420)
_p('deer_hide', kind='std', ana='pas', koyu=INK, acik='hardal', kil=3.4, sirt='kahve', kenar='krem', sagri='krem', kacak=0, n=420, w=.8)
_p('elk_hide', kind='iri', ana='deri', koyu=INK, acik='hardal', kil=4, yele='koyu', sagri='krem', bacak='kahve', kacak=0, n=480, w=.85)
_p('prong_hide', kind='std', ana='hardal', koyu=INK, acik='krem', kil=3.4, sirt='pas', sirtw=.7, kenar='beyaz', sagri='beyaz', kacak=0, n=420, w=.8)
_p('wolf_pelt', kind='kuy', ana='celik', koyu=INK, acik='krem', kil=6.4, sirt='siyah', kenar='acik', kuyruk='siyah')
_p('coyote_pelt', kind='kuy', ana='deri', koyu=INK, acik='krem', kil=5.6, sirt='kahve', kenar='kagit', kuyruk='koyu')
_p('fox_pelt', kind='kuy', ana='pas', koyu='bordo', acik='hardal', kil=6, sirt='kiremit', bacak='siyah', kuyruk='beyaz')
_p('bear_pelt', kind='iri', ana='koyu', koyu=INK, acik='deri', kil=7.4, sirt='siyah', sirtw=1.3, n=620)
_p('bison_hide', kind='iri', ana='kahve', koyu=INK, acik='deri', kil=5, yele='siyah', bacak='koyu', kiv=3.4, n=640)
_p('cougar_pelt', kind='kuy', ana='hardal', koyu='kahve', acik='krem', kil=3.6, sirt='deri', kenar='krem', kuyruk='koyu', kacak=0, n=420, w=.8)
_p('boar_hide', kind='std', ana='siyah', koyu=INK, acik='celik', kil=7.4, sirt='koyu', sirtw=.6, n=360, kiv=.3)
_p('horse_hide', kind='iri', ana='pas', koyu=INK, acik='deri', kil=3, sirt='siyah', sirtw=.45, bacak='siyah', kacak=0, n=380, w=.75)
_p('lg_ghost_pelt', kind='kuy', ana='beyaz', koyu='celik', acik='beyaz', kil=7, sirt='gok', sirtw=.9, kenar='beyaz')
_p('lg_scar_pelt', kind='iri', ana='bordo', koyu=INK, acik='pas', kil=8, sirt='siyah', n=620)
_p('lg_gold_pelt', kind='kuy', ana='altin', koyu='pas', acik='krem', kil=4, leke=('kahve', 34, 2.6), kenar='krem', kuyruk='bordo', kacak=0, w=.8)
_p('lg_crown_hide', kind='iri', ana='pas', koyu=INK, acik='altin', kil=4.4, yele='koyu', sagri='krem', leke=('krem', 22, 1.6), kacak=0, w=.85)
_p('lg_iron_hide', kind='iri', ana='siyah', koyu=INK, acik='demir', kil=5.4, yele=INK, kiv=3.6, n=640)


def pullu(t, ana, koyu, acik, kind='std'):
    B = GOVDE[kind]; m = t.shape(B, ana, 6, hl=0, line=0, hatch=0, dark=.34); k = np.clip(gaussian_filter(1 - m, 4 * U) * 2.4 - .4, 0, 1); t.c = t.c * (1 - (k * m)[..., None] * .8) + rgb(acik) * (k * m)[..., None] * .8
    for j in range(24):
        for i in range(-10, 11):
            x, y = 50 + i * 4.6 + (j % 2) * 2.3, 4 + j * 4; w = 2.6 if abs(i) > 2 else 3.0; t.cizgi([[(x - w, y - 1), (x - w * .6, y + 2), (x, y + 3), (x + w * .6, y + 2), (x + w, y - 1)]], .75, m)
    for j in range(15):
        for q in (-4.4, 4.4):
            y = 12 + j * 5; t.shape(poly((50 + q - 3.2, y + 3), (50 + q, y - 3.4), (50 + q + 3.2, y + 3)), koyu, 1.6, hatch=0, hl=.8, line=1.1)
    t.tara(m, np.clip(gaussian_filter(1 - t._sh(m, -5, -7), 9) * 1.2 - .1, 0, 1)); t.cizgi(B, 1.8)


@item('gator_skin')
def f(t):
    pullu(t, 'zeytin', 'yesil', 'kagit')


@item('lg_tooth_skin')
def f(t):
    pullu(t, 'yesil', 'siyah', 'altin', 'iri')


@item('snake_skin')
def f(t):
    P = [(12, 10), (30, 6), (44, 16), (36, 32), (18, 42), (14, 58), (30, 68), (52, 62), (70, 50), (86, 56), (88, 74), (72, 86), (50, 90)]; m = t.shape(ribbon(P, 17, lambda u: min(1, .5 + 4 * u, .12 + 3.4 * (1 - u))), 'kagit', 5, hl=0); O = smooth(P, 6)
    for i in range(3, len(O) - 5, 5):
        a = math.degrees(math.atan2(O[i + 1][1] - O[i - 1][1], O[i + 1][0] - O[i - 1][0])); t.shape(tr(poly((-5.4, 0), (0, -5), (5.4, 0), (0, 5)), dx=O[i][0], dy=O[i][1], rot=a, cx=0, cy=0), 'kahve', 0, hatch=0, hl=0, line=1, clip=m); t.fill(tr(poly((-2.4, 0), (0, -2.2), (2.4, 0), (0, 2.2)), dx=O[i][0], dy=O[i][1], rot=a, cx=0, cy=0), 'hardal', clip=m)
        [t.ink([(O[i + 2][0] + q * 3 * -math.sin(math.radians(a)) * d, O[i + 2][1] + q * 3 * math.cos(math.radians(a)) * d) for d in (1.6, 2.8)], .9, False, clip=m) for q in (-1, 1)]


# ------------------------------------------------------------------ tüy, boynuz, diş
@item('feather')
def f(t):
    with t(rot=32):
        m = t.shape('M50 2C66 12 72 34 68 54C66 66 60 74 52 78L48 78C38 74 32 64 32 50C30 30 36 12 50 2Z', 'krem', 6, dark=.34, hl=0); [t.fill(f'M30 {y}L50 {y + 10}L72 {y - 2}V{y + 6}L50 {y + 18}L30 {y + 8}Z', 'kahve', clip=m) for y in (14, 32, 50)]; t.shape(ribbon([(50, 4), (51, 50), (47, 102)], 2.8, lambda u: .5 + .6 * u), 'beyaz', .8, hatch=0, hl=0, line=1); [t.ink([(50, 12 + i * 7), (62, 4 + i * 7)], .8, clip=m) for i in range(9)]; [t.ink([(50, 14 + i * 7), (38, 7 + i * 7)], .8, clip=m) for i in range(9)]; t.shape('M68 46L58 52L69 50Z', INK, 0, hatch=0, hl=0, line=.5); t.shape('M33 58L43 64L34 63Z', INK, 0, hatch=0, hl=0, line=.5)


def boynuz(t, c, x=0, ay=1, s=1, k=0):
    """k: çift boynuzun bir yanı (iç çatallar kısa)"""
    with t(dx=x, sx=ay * s, sy=s):
        B = [([(38, 96), (36, 74), (44, 52), (62, 34), (68, 6)], 11), ([(37, 76), (22, 66), (14, 48)], 7.5), ([(42, 56), (28, 44), (26, 24)], 7.5), ([(56, 40), (50, 24), (52, 8)], 7), ([(66, 24), (80, 18), (86, 4)], 6.5)]
        B = [([(30, 98), (40, 80), (60, 66), (78, 46), (84, 14)], 11), ([(44, 76), (42, 58), (48, 44)], 7), ([(66, 60), (60, 40), (66, 20)], 7), ([(62, 66), (80, 66), (92, 54)], 7), ([(80, 42), (94, 36), (100, 20)], 6.5)] if k else B
        [t.cizgi(ribbon(P, w, lambda u: 1.1 - .95 * u ** 1.4), 2.4) for P, w in B]; [t.shape(ribbon(P, w, lambda u: 1.1 - .95 * u ** 1.4), c, 2.8, dark=.4, hatch=.8, hl=1.2, line=0) for P, w in B[1:] + B[:1]]; k or (t.shape(ell(38, 95, 9, 4.6), c, 2, dark=.4, hatch=0, hl=0), t.inks([[(37, 88), (36, 76), (40, 64)], [(42, 60), (52, 46), (62, 38)]], 1.1))


@item('antler')
def f(t):
    boynuz(t, 'kagit')


@item('lg_crown_antler')
def f(t):
    boynuz(t, 'krem', 18, 1, .80, 1); boynuz(t, 'krem', -18, -1, .80, 1); t.shape('M34 82C40 78 60 78 66 82C68 92 60 100 50 100C40 100 32 92 34 82Z', 'kahve', 4, hl=2); t.shape('M36 78L40 66L46 74L50 62L54 74L60 66L64 78V86H36Z', 'altin', 3, hl=1.6)


@item('lg_scar_claw')
def f(t):
    t.shape('M16 92C4 60 22 20 62 8C78 4 92 12 96 24C74 20 58 34 54 52C50 72 44 86 36 98Z', 'siyah', 10, hl=6, light=.35); t.inks([[(24, 82), (24, 54), (44, 28)], [(34, 84), (38, 58), (56, 32)]], 1.2); t.shape('M10 84C20 78 34 82 42 92C40 102 14 104 8 96C6 92 6 88 10 84Z', 'kahve', 4, hl=0); R = random.Random(3); t.strokes([(10 + i * 2.2, 88 + (i % 3) * 3, 80 + R.uniform(-20, 20), 9, 0) for i in range(15)], INK, 1.2, None, True); t.shape(ribbon([(14, 74), (28, 72), (42, 80)], 4.6), 'altin', 1, hatch=0, hl=0, line=1.2)


@item('lg_iron_horn')
def f(t):
    t.shape('M8 50C10 78 34 96 60 90C82 84 94 60 92 34L90 8C80 26 78 40 70 48C60 58 44 52 40 38C30 32 14 36 8 50Z', 'siyah', 10, hl=6, light=.38); [t.ink(q, 1.4) for q in ([(18, 40), (22, 56), (20, 72)], [(28, 36), (34, 54), (34, 82)], [(39, 40), (46, 60), (48, 90)], [(52, 53), (58, 66), (62, 88)], [(64, 52), (72, 62), (78, 78)])]; t.shape(ell(24, 44, 16, 9, -14), 'kagit', 3, dark=.4, hl=0); t.shape('M84 26L90 6L93 30C90 34 86 32 84 26Z', 'acik', 2, hl=1)


@item('lg_tooth_fang')
def f(t):
    t.shape('M22 20C30 6 66 4 78 18C82 44 66 82 34 100C40 76 36 60 28 44C24 36 20 28 22 20Z', 'krem', 9, dark=.42, hl=4); t.fill('M22 20C30 6 66 4 78 18C70 28 34 30 22 20Z', 'hardal', k=.75); t.cizgi('M22 20C30 6 66 4 78 18C82 44 66 82 34 100C40 76 36 60 28 44C24 36 20 28 22 20Z', 1.6); t.inks([[(40, 32), (50, 54), (46, 78)], [(56, 30), (60, 48), (54, 66)], [(66, 28), (68, 40)]], 1.3)
    t.shape(ribbon([(20, 24), (50, 31), (80, 22)], 5), 'deri', 1.4, hatch=0, hl=0, line=1.3); t.ink([(78, 24), (92, 34), (88, 52)], 2.2); t.ink([(78, 24), (96, 24), (98, 40)], 2.0)


# ------------------------------------------------------------------ taş, maden
def kaya(t, c, damar=None, parla=None):
    t.shape('M6 66L16 34L40 14L68 12L90 34L96 64L78 88L40 94L16 86Z', c, 9, hl=0); t.fill('M16 34L40 14L68 12L52 34L28 44Z', mix(c, 'krem', .32)); t.fill('M68 12L90 34L70 48L52 34Z', mix(c, 'krem', .12)); t.inks([[(28, 44), (52, 34), (70, 48)], [(52, 34), (68, 12)], [(28, 44), (22, 66), (40, 94)], [(70, 48), (66, 72), (78, 88)], [(22, 66), (6, 66)], [(66, 72), (96, 64)], [(28, 44), (16, 34)], [(70, 48), (90, 34)]], 1.5, taper=False, sm=0)
    if damar:
        [t.shape(q, damar, 2.4, hl=1.2, line=1.3, hatch=.5) for q in ('M34 52L46 44L56 52L50 62L36 62Z', 'M56 70L66 62L72 72L62 80Z', 'M34 24L46 20L48 28L38 32Z', 'M76 48L86 50L82 60L74 58Z', 'M30 74L38 70L42 80L32 84Z')]
    t.cizgi('M6 66L16 34L40 14L68 12L90 34L96 64L78 88L40 94L16 86Z', 1.8)
    if parla:
        [t.fill(poly((x, y - r), (x + r * .25, y - r * .25), (x + r, y), (x + r * .25, y + r * .25), (x, y + r), (x - r * .25, y + r * .25), (x - r, y), (x - r * .25, y - r * .25)), parla) for x, y, r in ((46, 48, 6), (80, 52, 4), (40, 25, 4))]


@item('silver_ore')
def f(t):
    kaya(t, 'demir', 'acik', 'beyaz')


@item('iron_ore')
def f(t):
    kaya(t, 'kahve', 'pas')


@item('meteorite')
def f(t):
    kaya(t, 'siyah'); [(t.fill(ribbon(P, 5.4, lambda u: .3 + math.sin(math.pi * u)), 'kiremit'), t.fill(ribbon(P, 2.8, lambda u: .2 + math.sin(math.pi * u)), 'altin')) for P in ([(24, 42), (36, 54), (34, 70), (44, 86)], [(52, 34), (58, 50), (68, 56), (72, 74)], [(36, 54), (52, 60), (60, 72)], [(70, 48), (84, 44)])]; [t.shape(ell(x, y, a, b), INK, 0, hatch=0, hl=0, line=1) for x, y, a, b in ((44, 24, 5, 3), (80, 34, 4, 3), (20, 58, 3.4, 4), (54, 82, 4, 2.6))]


@item('gold_nugget')
def f(t):
    t.shape('M8 60C2 44 14 28 28 28C34 12 54 8 64 18C80 14 94 28 90 44C102 56 94 76 80 76C74 90 50 94 40 84C24 90 8 78 8 60Z', 'altin', 10, hl=5); t.inks([[(28, 30), (34, 40), (28, 50)], [(64, 20), (60, 34), (70, 42)], [(40, 82), (46, 70), (60, 68)], [(88, 46), (76, 52), (78, 64)], [(20, 64), (32, 66)], [(44, 30), (50, 42), (46, 52)]], 1.7); [t.fill(poly((x, y - r), (x + r * .25, y - r * .25), (x + r, y), (x + r * .25, y + r * .25), (x, y + r), (x - r * .25, y + r * .25), (x - r, y), (x - r * .25, y - r * .25)), 'beyaz') for x, y, r in ((36, 24, 7), (72, 30, 5), (54, 58, 5))]; t.shape(ell(92, 90, 6, 4.6), 'altin', 2, hl=1)


@item('arrowhead')
def f(t):
    with t(rot=28):
        t.shape('M50 2L60 20L70 44L76 64L62 62L60 72L68 90L50 84L32 90L40 72L38 62L24 64L30 44L40 20Z', 'demir', 6, hl=0); t.fill('M50 2L60 20L70 44L76 64L62 62L50 40Z', mix('demir', 'krem', .10)); t.fill('M50 2L40 20L30 44L24 64L38 62L50 40Z', mix('demir', 'krem', .38)); t.cizgi('M50 2L60 20L70 44L76 64L62 62L60 72L68 90L50 84L32 90L40 72L38 62L24 64L30 44L40 20Z', 1.8); t.inks([[(50, 4), (50, 82)], [(40, 22), (50, 26)], [(60, 24), (50, 32)], [(34, 38), (48, 44)], [(66, 40), (52, 48)], [(28, 54), (46, 58)], [(72, 58), (54, 62)]], 1.3); [t.shape(ribbon([(38, y), (62, y + 3)], 4), 'deri', 1, hatch=0, hl=0, line=1.1) for y in (64, 69, 74)]


@item('dino_bone')
def f(t):
    with t(rot=-42):
        t.shape('M20 36C14 26 2 30 4 42C-4 46 -2 60 8 60C10 72 24 70 26 60C44 56 58 56 74 60C76 70 90 72 92 60C102 60 104 46 96 42C98 30 86 26 80 36C62 42 40 42 20 36Z', 'kagit', 7, dark=.42, hl=3); t.inks([[(24, 44), (40, 48), (52, 46)], [(60, 50), (72, 52), (82, 48)], [(46, 44), (50, 52), (46, 57)]], 1.3); [t.fill(ell(x, y, 1), 'kahve') for x, y in ((14, 44), (20, 54), (84, 44), (88, 52), (34, 52), (66, 47))]
