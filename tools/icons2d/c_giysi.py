"""Giysi: palto, kürk, yelek, gömlek, panço, şapka, maske"""
from firca import *
import firca


def item(*ids, **o):
    """kollu üst giysi (coat_, yelek ve panço dışında) yatayda daraltılır"""
    def d(f):
        def g(t):
            with t(sx=.80):
                f(t)
        dar = ids[0].startswith('coat_') and ids[0] not in ('coat_cougar', 'coat_gator', 'coat_lg_tooth', 'coat_poncho', 'coat_lg_ghost'); firca.item(*ids, **o)(g if dar else f); return f
    return d


GOV = 'M36 14C42 18 58 18 64 14L78 20C82 24 84 30 82 36L80 {0}C70 {1} 30 {1} 20 {0}L18 36C16 30 18 24 22 20Z'      # gövde: {0} etek, {1} etek ortası


def kol(t, c, uc=70, w=17, manset=None, kur=None, **k):
    for q in (1, -1):
        with t(sx=q):
            S = ribbon([(76, 24), (88, 40), (93, 56), (92, uc)], w, lambda u: 1.12 - .22 * u); m = t.shape(S, c, 5, hl=2, **k); t.inks([[(84, 44), (92, 48)], [(86, 54), (94, 57)]], 1.0, clip=m)
            if kur:
                kur(t, m, S)
            if manset:
                t.shape(ribbon([(92.4, uc - 7), (91.8, uc + 1)], w * .98, None, 0), manset, 1.6, hatch=.6, hl=0, line=1.3)


def yaka(t, c, w=0):
    """klapa yaka"""
    for q in (1, -1):
        with t(sx=q):
            t.shape(f'M52 34L60 12L70 {12 - w}L76 24L66 30L70 36L52 58Z', c, 2.4, hatch=.5, hl=1, line=1.3)


def dugme(t, L, c='altin', r=2.4):
    [(t.shape(ell(x, y, r), c, r * .4, hatch=0, hl=0, line=1.1), t.fill(ell(x, y, r * .28), INK)) for x, y in L]


def cep(t, y=66, c=None, x=29, w=14):
    for q in (1, -1):
        with t(sx=q):
            t.shape(poly((x, y), (x + w, y + 1), (x + w, y + 5), (x, y + 4)), c, 1, hatch=0, hl=0, line=1.2)


def kil(t, m, koyu=INK, acik=None, boy=6, n=220, seed=2, kiv=1.0, w=.95, yon=90):
    """kumaşın üstüne kürk darbeleri"""
    R = random.Random(seed); F = [(R.uniform(2, 98), R.uniform(6, 104)) for _ in range(n)]; h = n // 2 if acik is not None else 0; mk = lambda L: [(x, y, yon + (x - 50) * -.35 + R.uniform(-18, 18) * kiv, boy * R.uniform(.7, 1.3), R.uniform(-1, 1) * kiv) for x, y in L]
    if acik is not None:
        t.strokes(mk(F[:h]), acik, w * 1.15, m, k=.85)
    t.strokes(mk(F[h:]), koyu, w, m, True, .9)


def sacak(t, S, c, boy=6, n=3, seed=3, dis=90, ic=INK):
    """kenardan taşan tüyler"""
    R = random.Random(seed); L = []; S = svg(S) if isinstance(S, str) else S; cx = sum(x for x, _ in S[0]) / len(S[0]); cy = sum(y for _, y in S[0]) / len(S[0])
    for (x0, y0), (x1, y1) in zip(S[0], S[0][1:]):
        for _ in range(n):
            q = R.random(); x, y = x0 + (x1 - x0) * q, y0 + (y1 - y0) * q; a = math.degrees(math.atan2(y - cy + 14, x - cx)); L.append((x - 1.6 * math.cos(math.radians(a)), y - 1.6 * math.sin(math.radians(a)), a + R.uniform(-24, 24), boy * R.uniform(.7, 1.2), R.uniform(-1, 1)))
    t.strokes(L, c, 2.4); t.strokes([(a, b, c_, d * .8, e) for a, b, c_, d, e in L[::3]], ic, .8, None, True, .8)


def onhat(t, y1, x=50):
    t.ink([(x, 40), (x + .6, 70), (x, y1)], 1.7, False)


@item('coat_duster')
def f(t):
    kol(t, 'deri', 74, manset='kahve'); G = 'M36 14C42 18 58 18 64 14L78 20C82 24 82 36 80 50L92 108C80 114 62 112 53 110L50 84L47 110C38 112 20 114 8 108L20 50C18 36 18 24 22 20Z'; t.shape(G, 'deri', 8, hl=3); t.inks([[(30, 70), (24, 104)], [(38, 74), (36, 106)], [(70, 70), (76, 104)], [(62, 74), (64, 106)]], 1.2); onhat(t, 84)
    t.shape('M36 14C24 16 14 26 10 44C20 52 38 52 50 46C62 52 80 52 90 44C86 26 76 16 64 14C58 20 42 20 36 14Z', mix('deri', 'krem', .12), 5, hl=2.6); t.shape('M34 12C42 20 58 20 66 12L72 22L56 34L50 26L44 34L28 22Z', 'kahve', 2.6, hatch=.6, hl=1.2); dugme(t, [(54, 56), (54, 66), (54, 76)]); cep(t, 70, 'kahve', 26)


@item('coat_linen')
def f(t):
    kol(t, 'krem', 76, 18, 'krem', dark=.32); G = GOV.format(98, 104); t.shape(G, 'krem', 8, hl=0, dark=.34); t.inks([[(26, 44), (30, 60)], [(76, 44), (71, 60)], [(28, 80), (26, 96)], [(72, 80), (74, 96)]], 1.0); t.shape(rect(46, 26, 8, 76), 'krem', 0, hatch=0, hl=0, line=1.1); dugme(t, [(50, y) for y in (36, 50, 64, 78, 92)], 'deri', 1.8)
    [t.shape(ribbon([(50 + q * 14, 17), (50 + q * 19, 50), (50 + q * 21, 100)], 5.4), 'bordo', .8, hatch=0, hl=0, line=1.2) for q in (-1, 1)]; [t.shape(poly((50 + q * 1, 22), (50 + q * 13, 10), (50 + q * 20, 18), (50 + q * 12, 33)), 'krem', 1.6, dark=.3, hatch=.4, hl=0, line=1.3) for q in (-1, 1)]


@item('coat_sheep')
def f(t):
    kol(t, 'pas', 66, 20); G = GOV.format(86, 92); t.shape(G, 'pas', 8, hl=3); t.inks([[(28, 40), (32, 58)], [(74, 40), (69, 58)]], 1.1); cep(t, 64, 'kahve', 27)
    def yun(P, r):
        O = smooth(P, 8); L = [O[i] for i in range(0, len(O), 3)]; [t.shape(ell(x + (i % 2) * 1.2 - .6, y + (i % 3) - 1, r), 'krem', r * .4, dark=.3, hatch=0, hl=0, line=1.1) for i, (x, y) in enumerate(L)]; [t.ink([(x - r * .4, y), (x, y - r * .4), (x + r * .4, y)], .8) for x, y in L[::2]]
    yun([(20, 88), (36, 92), (50, 93), (64, 92), (80, 88)], 5.4); yun([(50, 88), (50, 70), (50, 50), (50, 34)], 5); [yun([(50 + q * 34, 66), (50 + q * 43, 67), (50 + q * 51, 66)], 5) for q in (-1, 1)]; yun([(50, 36), (36, 34), (26, 24), (34, 12), (50, 14), (66, 12), (74, 24), (64, 34), (50, 36)], 6.4); dugme(t, [(41, 50), (41, 64), (41, 78)], 'kahve', 2.6)


def gunon(t, c, k_, boncuk=None):
    kol(t, c, 76, 17); [[t.shape(poly((x, y), (x + q * 9, y + 5), (x + q * 7, y + 8), (x - q, y + 3)), c, 0, hatch=0, hl=0, line=1.0) for x, y in ((50 + q * 43, 40), (50 + q * 48, 47), (50 + q * 50, 54), (50 + q * 50.4, 61), (50 + q * 50, 68))] for q in (-1, 1)]
    t.shape(GOV.format(92, 98), c, 8, hl=3); [t.shape(poly((19 + i * 4.8, 92), (23.4 + i * 4.8, 93), (22 + i * 4.8, 105 - abs(i - 6) * .4)), c, 0, hatch=0, hl=0, line=1.0) for i in range(13)]; onhat(t, 96); [t.shape(poly((21 + i * 4.6, 42 + 3 * math.sin(i * .5)), (25.2 + i * 4.6, 42 + 3 * math.sin(i * .5)), (23.4 + i * 4.6, 58 + (i % 3))), mix(c, 'krem', .15), 0, hatch=0, hl=0, line=1.0) for i in range(13)]; t.shape('M36 14C42 18 58 18 64 14L78 20C82 24 83 32 82 40C66 48 34 48 18 40C17 32 18 24 22 20Z', mix(c, 'krem', .15), 3, hl=2)
    if boncuk:
        [t.shape(ell(21 + i * 4.85, 41 + 3.4 * math.sin(math.pi * i / 12), 1.9), boncuk[i % 3], 0, hatch=0, hl=0, line=.9) for i in range(13)]
    [t.shape(poly((50 + q * 1, 26), (50 + q * 13, 10), (50 + q * 22, 18), (50 + q * 14, 32)), k_, 1.8, hatch=.5, hl=0, line=1.3) for q in (-1, 1)]


@item('coat_buck')
def f(t):
    gunon(t, 'hardal', 'deri'); dugme(t, [(54, 66), (54, 78), (54, 90)], 'kahve')


@item('coat_lg_crown')
def f(t):
    gunon(t, 'pas', 'kahve', ('altin', 'deniz', 'krem')); [t.shape(ribbon([(43, y + 1), (50, y - 1), (58, y + 1)], 4, lambda u: .5 + math.sin(math.pi * u) * .7), 'krem', .8, hatch=0, hl=0, line=1.2) for y in (66, 78, 90)]


# ------------------------------------------------ kürkler
def kurk(t, c, acik, yk, boy=6, etek=106, kiv=1.0, n=360, toka=None, koyu=INK, yakaboy=7, astar='bordo', kolu=74, seed=3):
    for q in (1, -1):
        with t(sx=q):
            S = ribbon([(76, 24), (88, 40), (93, 56), (92, kolu)], 20, lambda u: 1.12 - .16 * u); sacak(t, S, c, boy, 2, seed); m = t.shape(S, c, 5, hl=0, hatch=0, line=0); kil(t, m, koyu, acik, boy, n, seed, kiv); t.ink([(84, 36), (83, 56), (83, kolu - 4)], 1.5)
    G = f'M36 14C42 18 58 18 64 14L78 20C82 24 84 32 82 44L90 {etek - 4}C78 {etek + 2} 22 {etek + 2} 10 {etek - 4}L18 44C16 32 18 24 22 20Z'; sacak(t, G, c, boy, 2, seed + 1); m = t.shape(G, c, 9, hl=0, hatch=0, line=0); kil(t, m, koyu, acik, boy, n * 2, seed + 1, kiv); t.shape(f'M48 38L52 38L54 {etek + 1}H46Z', astar, 0, hatch=0, hl=0, line=1.2)
    Y = 'M50 42C38 44 22 36 20 24C22 12 34 6 50 8C66 6 78 12 80 24C78 36 62 44 50 42Z'; sacak(t, Y, yk, yakaboy, 3, seed + 2); m = t.shape(Y, yk, 5, hl=0, hatch=0, line=0); kil(t, m, koyu, mix(yk, 'krem', .4), yakaboy, 420, seed + 2, kiv, yon=80); t.shape('M42 16C46 22 54 22 58 16C56 28 53 34 50 40C47 34 44 28 42 16Z', astar, 2, hatch=.5, hl=0, line=1.3)
    if toka:
        toka(t)


def ilmek(c='kahve', d='krem', ys=(56, 72, 88)):
    return lambda t: [(t.cizgi(ribbon([(38, y), (50, y - 2), (62, y)], .1), 3.0), t.shape(ell(43, y - 1, 3.6, 2.6), d, 1, hatch=0, hl=0, line=1.2)) for y in ys]


@item('coat_fur')
def f(t):
    kurk(t, 'kahve', 'deri', 'kagit', 5.4, toka=ilmek())


@item('coat_wolf')
def f(t):
    kurk(t, 'celik', 'krem', 'acik', 7, toka=ilmek(d='siyah'), astar='lacivert')


@item('coat_bison')
def f(t):
    kurk(t, 'kahve', 'deri', 'koyu', 5, kiv=3.2, n=420, toka=ilmek(), astar='pas')


@item('coat_bear')
def f(t):
    kurk(t, 'koyu', 'deri', 'kahve', 8, n=420, toka=ilmek(d='hardal', ys=(60, 80)), yakaboy=9)


@item('coat_lg_scar')
def f(t):
    def tk(t):
        [t.fill(ribbon([(66 + i * 5, 50), (62 + i * 5, 62), (60 + i * 5, 76)], 2.6, lambda u: math.sin(math.pi * u)), 'pembe') for i in range(3)]; [t.shape(ribbon([(36, y - 2), (50, y - 4), (64, y + 6)], 6, lambda u: 1.1 - .95 * u), 'krem', 1.4, hatch=0, hl=.8, line=1.3) for y in (56, 74, 92)]
    kurk(t, 'bordo', 'pas', 'siyah', 8, n=420, toka=tk, yakaboy=9, astar='koyu')


@item('coat_lg_iron')
def f(t):
    kurk(t, 'siyah', 'demir', 'demir', 5.4, kiv=3.4, n=460, astar='lacivert', toka=lambda t: [(t.shape(rect(36, y - 4, 28, 8, 1), 'celik', 2, hl=1, line=1.4), [t.fill(ell(x, y, 1.2), INK) for x in (40, 60)]) for y in (56, 74, 92)])


@item('coat_lg_gold')
def f(t):
    kurk(t, 'altin', 'krem', 'krem', 4, 90, n=300, koyu='kahve', toka=lambda t: dugme(t, [(56, 54), (56, 66), (56, 78)], 'bordo', 3), yakaboy=6, kolu=70); R = random.Random(6); [t.fill(ell(x, y, 2, 1.6), 'kahve') for x, y in [(R.choice([R.uniform(22, 44), R.uniform(60, 78)]), R.uniform(46, 86)) for _ in range(26)]]


@item('coat_lg_ghost')
def f(t):
    G = 'M30 26C14 40 4 70 0 104C14 112 34 108 46 110L50 60L54 110C66 108 86 112 100 104C96 70 86 40 70 26Z'; sacak(t, G, 'beyaz', 7, 2, ic='demir'); m = t.shape(G, 'beyaz', 8, dark=.28, hl=0, hatch=0, line=0); kil(t, m, 'celik', None, 8, 260); kil(t, m, INK, None, 7, 90, 5); t.inks([[(26, 50), (18, 100)], [(38, 54), (34, 104)], [(74, 50), (82, 100)], [(62, 54), (66, 104)]], 1.4); t.shape('M46 44L50 40L54 44L55 110H45Z', 'lacivert', 2, hatch=0, hl=0, line=1.3)
    Y = 'M50 48C36 50 20 40 18 26C20 10 34 2 50 4C66 2 80 10 82 26C80 40 64 50 50 48Z'; sacak(t, Y, 'beyaz', 9, 3, ic='demir'); m = t.shape(Y, 'beyaz', 5, dark=.25, hl=0, hatch=0, line=0); kil(t, m, 'celik', None, 9, 200, yon=80); kil(t, m, INK, None, 8, 70, 7, yon=80); t.shape('M40 14C46 22 54 22 60 14C58 30 54 38 50 44C46 38 42 30 40 14Z', 'lacivert', 2, hatch=.5, hl=0, line=1.3); t.shape(ell(50, 48, 7), 'acik', 2, hatch=0, hl=1, line=1.4); t.shape(ell(50, 48, 3.6), 'deniz', 1, hatch=0, hl=0, line=1.1)


# ------------------------------------------------ yelekler
def yelek(t, c, astar, desen, kenar, dug, cepc):
    t.shape('M34 12C40 18 60 18 66 12L58 60H42Z', astar, 0, hatch=0, hl=0); t.tara(t.maske('M34 12C40 18 60 18 66 12L58 60H42Z'), .6 + 0 * t.xx)
    for q in (1, -1):
        with t(sx=q):
            S = 'M50 56L66 12L78 14C72 28 76 40 88 46L86 96L64 100L50 92Z'; m = t.shape(S, c, 6, hl=0, line=0); desen(t, m); t.cizgi(S, 1.6); t.cizgi(ribbon([(66, 12), (50, 56), (50, 92)], .1), 4.4); t.shape(ribbon([(66.4, 12), (51, 56), (51, 92)], 3), kenar, 0, hatch=0, hl=0, line=0); t.cizgi(ribbon([(78, 14), (73, 28), (77, 40), (88, 46)], .1), 4); t.shape(ribbon([(78, 14), (73, 28), (77, 40), (88, 46)], 2.6), kenar, 0, hatch=0, hl=0, line=0); t.shape(poly((60, 72), (78, 70), (78, 75), (60, 77)), cepc, 1, hatch=0, hl=0, line=1.2)
    dugme(t, [(50, y) for y in (60, 70, 80, 90)], dug, 2.6)


def pul(ang=0, a=4.4):
    def g(t, m):
        for j in range(26):
            for i in range(22):
                x, y = 6 + i * a + (j % 2) * a / 2, 8 + j * a * .86; w = a * .56; t.cizgi([[(x - w, y - 1), (x - w * .6, y + 1.8), (x, y + 2.6), (x + w * .6, y + 1.8), (x + w, y - 1)]], .75, m)
    return g


@item('coat_cougar')
def f(t):
    yelek(t, 'hardal', 'bordo', lambda t, m: kil(t, m, 'kahve', 'krem', 4.6, 420), 'kahve', 'koyu', 'kahve')


@item('coat_gator')
def f(t):
    yelek(t, 'zeytin', 'kahve', pul(), 'deri', 'altin', 'deri')


@item('coat_lg_tooth')
def f(t):
    yelek(t, 'yesil', 'bordo', pul(a=5), 'siyah', 'acik', 'siyah'); O = smooth([(30, 16), (36, 36), (50, 46), (64, 36), (70, 16)], 8); t.ink(O, 1.8, False, sm=0); [t.shape(tr(poly((-2.8, 0), (2.8, 0), (0, 11 + 3 * (1 - abs(i - 4) / 4))), dx=x, dy=y, rot=(4 - i) * 9, cx=0, cy=0), 'krem', 1, hatch=0, hl=0, line=1.2) for i, (x, y) in enumerate(O[4::3][:9])]


@item('coat_poncho')
def f(t):
    G = 'M40 12C46 18 54 18 60 12C76 18 96 44 104 72L50 106L-4 72C4 44 24 18 40 12Z'; [t.shape(poly((x, y), (x + 3, y), (x + 1.4, y + 9)), 'krem', 0, hatch=0, hl=0, line=.9) for x, y in [(-4 + i * 4.5, 71 + i * 2.84) for i in range(12)] + [(50 + i * 4.5, 105 - i * 2.84) for i in range(12)]]; m = t.shape(G, 'kiremit', 8, hl=0, line=0)
    for d, w, c in ((8, 5, 'krem'), (18, 6, 'deniz'), (25, 2.6, 'altin'), (36, 5, 'siyah'), (44, 4, 'altin'), (54, 3, 'krem')):
        t.fill(ribbon([(-8 + d * .3, 72 - d), (50, 106 - d * 1.05), (108 - d * .3, 72 - d)], w, None, 0), c, clip=m)
    [t.fill(poly((50 + q * (6 + i * 9) - 3, 85.5 - i * 5.3), (50 + q * (6 + i * 9), 81.5 - i * 5.3), (50 + q * (6 + i * 9) + 3, 85.5 - i * 5.3), (50 + q * (6 + i * 9), 89.5 - i * 5.3)), 'altin', clip=m) for q in (-1, 1) for i in range(5)]; t.tara(m, np.clip(gaussian_filter(1 - t._sh(m, -6, -8), 11) * 1.2 - .1, 0, 1)); t.cizgi(G, 1.7); t.inks([[(50, 24), (50, 100)], [(36, 24), (20, 74)], [(64, 24), (80, 74)]], 1.3, clip=m); t.shape('M40 12C46 18 54 18 60 12C62 20 56 28 50 32C44 28 38 20 40 12Z', 'koyu', 0, hatch=0, hl=0, line=1.5)


# ------------------------------------------------ şapkalar
def sapka(t, c, tepe, kenar, bant='koyu', bk=None, hat=(), kh=6):
    t.shape(kenar, c, kh, hl=3); m = t.shape(tepe, c, 9, hl=4); t.inks(hat, 1.5, clip=m)
    if bk:
        t.shape(bk, bant, 2, hatch=.5, hl=0)


@item('hat_cowboy')
def f(t):
    sapka(t, 'deri', 'M26 62C27 42 29 23 38 17C45 13 49 22 54 21C60 20 64 13 70 18C77 26 75 44 76 58C64 69 40 71 26 62Z', 'M0 54C6 44 16 54 28 61C44 69 60 68 72 60C84 52 94 42 101 50C102 66 80 86 50 87C24 88 2 72 0 54Z', 'koyu', 'M26 53C40 62 62 61 76 49V58C64 69 40 71 26 62Z', [[(47, 20), (50, 32), (56, 21)], [(39, 24), (43, 34), (42, 46)], [(68, 24), (64, 34), (66, 46)]]); t.ink([(8, 60), (28, 73), (50, 77), (76, 71), (94, 56)], 1.1); [t.shape(ell(33 + i * 9, 61.4 - abs(i - 1.6) * 1.0, 2.4, 2.7), 'acik', .8, hatch=0, hl=0, line=1) for i in range(5)]


@item('hat_wide')
def f(t):
    t.shape(ell(50, 66, 52, 20, -3), 'kagit', 6, dark=.38, hl=3); t.cizgi(ell(50, 65, 46, 16, -3), .9); sapka(t, 'kagit', 'M28 62C28 44 30 28 40 24C46 22 50 28 56 27C62 24 68 24 72 32C75 40 74 52 74 60C62 70 40 72 28 62Z', 'M28 62C40 72 62 70 74 60C72 66 62 72 50 72C40 72 32 68 28 62Z', 'kiremit', 'M28 54C40 63 62 61 74 51V60C62 70 40 72 28 62Z', [[(46, 26), (50, 36), (57, 28)], [(38, 32), (42, 42)]]); t.ink([(74, 58), (88, 74), (84, 92)], 1.6); t.shape('M81 90H88L90 102H79Z', 'altin', 1.4, hatch=0, hl=0, line=1.2)


@item('hat_boss')
def f(t):
    t.shape(ell(50, 80, 50, 13), 'hardal', 5, dark=.45, hl=2.4); sapka(t, 'hardal', 'M26 78C24 50 26 18 38 10C48 4 60 6 68 12C76 22 76 54 74 78C62 88 38 88 26 78Z', 'M26 78C38 88 62 88 74 78L74 80C62 90 38 90 26 80Z', 'koyu', 'M25.4 64C38 74 62 74 74.8 64L74 78C62 88 38 88 26 78Z', [[(40, 14), (50, 18), (62, 13)]]); t.shape('M66 60C78 48 82 36 92 30C94 46 86 62 72 72Z', 'krem', 2.4, dark=.3, hl=0); t.ink([(70, 68), (80, 52), (90, 34)], 1.0)


@item('hat_bowler')
def f(t):
    t.shape('M4 64C6 56 14 60 26 66C40 72 62 72 76 66C88 60 95 56 97 64C96 80 76 90 50 90C24 90 6 80 4 64Z', 'siyah', 6, hl=3, light=.35); t.shape('M20 66C16 34 30 14 50 14C70 14 84 34 80 66C64 76 36 76 20 66Z', 'siyah', 10, hl=5, light=.35); t.shape('M19.6 54C36 64 64 64 80.6 54L80 66C64 76 36 76 20 66Z', 'demir', 2, hatch=.6, hl=0); t.shape('M72 56L84 52L82 66L86 74L72 70Z', 'demir', 1.6, hatch=0, hl=0, line=1.3)


@item('hat_top')
def f(t):
    t.shape('M2 78C4 70 14 76 26 80C40 85 62 85 76 80C88 76 97 70 99 78C98 92 76 100 50 100C24 100 4 92 2 78Z', 'siyah', 6, hl=3, light=.35); t.shape('M22 80L16 12H84L78 80C64 88 36 88 22 80Z', 'siyah', 10, hl=5, light=.38); t.shape(ell(50, 12, 34, 8), 'demir', 0, hatch=0, hl=0); t.shape('M20.4 62C36 71 64 71 79.6 62L78 80C64 88 36 88 22 80Z', 'bordo', 3, hl=0); t.fill(ribbon([(29, 24), (31, 40), (32, 58)], 3.4, lambda u: math.sin(math.pi * u)), 'celik')


@item('hat_straw')
def f(t):
    m = t.shape(ell(50, 68, 52, 22), 'altin', 7, dark=.42, hl=0); [t.cizgi(ell(50, 67, 52 * k, 22 * k), .8, m) for k in (.88, .76, .64)]; [t.ink([(50 + 30 * math.cos(a), 66 + 13 * math.sin(a)), (50 + 51 * math.cos(a), 68 + 21.4 * math.sin(a))], .8, False, clip=m, sm=0) for a in np.linspace(0, 6.283, 40)]; T = 'M24 64C22 38 32 20 50 20C68 20 78 38 76 64C62 74 38 74 24 64Z'; m = t.shape(T, 'altin', 9, dark=.42, hl=0); [t.ink([(20, 27 + i * 7), (50, 35 + i * 7), (80, 27 + i * 7)], .8, False, clip=m) for i in range(5)]; [t.ink([(26 + i * 6.4, 20), (25 + i * 6.4, 66)], .7, False, clip=m) for i in range(8)]; t.cizgi(T, 1.6); t.shape('M23.4 54C38 64 62 64 76.6 54L76 64C62 74 38 74 24 64Z', 'kiremit', 2, hatch=.5, hl=0)


@item('hat_flat')
def f(t):
    G = 'M8 62C4 40 24 22 52 22C80 22 98 38 94 62C92 72 78 74 50 74C24 74 10 72 8 62Z'; m = t.shape(G, 'deri', 9, hl=0, line=0); [t.fill(ribbon([(50 + i * 13, 20), (50 + i * 17, 78)], 2.6, None, 0), 'koyu', clip=m, k=.75) for i in range(-3, 4)]; [t.fill(ribbon([(4, 38 + i * 13), (50, 34 + i * 13), (96, 38 + i * 13)], 2.6), 'koyu', clip=m, k=.75) for i in range(3)]; [t.fill(ribbon([(50 + i * 13 + 6, 20), (50 + i * 17 + 8, 78)], 1.2, None, 0), 'altin', clip=m) for i in range(-3, 3)]; t.tara(m, np.clip(gaussian_filter(1 - t._sh(m, -7, -9), 11) * 1.25 - .12, 0, 1)); t.cizgi(G, 1.7); t.inks([[(50, 24), (32, 46), (22, 70)], [(50, 24), (68, 46), (78, 70)]], 1.4); t.shape(ell(50, 22, 6, 3.4), 'kahve', 1.4, hatch=0, hl=0, line=1.3); t.shape('M14 70C30 64 70 64 86 70C88 84 72 92 50 92C28 92 12 84 14 70Z', 'kahve', 5, hl=2.4)


@item('hat_fur')
def f(t):
    K = 'M70 60C86 62 92 76 90 90C88 102 80 110 72 108C68 104 74 96 72 88C70 80 64 74 60 70Z'; sacak(t, K, 'deri', 7, 3); m = t.shape(K, 'deri', 4, hl=0, hatch=0, line=0); [t.fill(ribbon([(58, y), (80, y + 4), (98, y + 2)], 6), 'koyu', clip=m) for y in (72, 85, 98)]; kil(t, m, INK, None, 5, 240); T = 'M14 60C10 28 30 10 50 10C70 10 90 28 86 60Z'; sacak(t, T, 'deri', 6, 2); m = t.shape(T, 'deri', 9, hl=0, hatch=0, line=0); kil(t, m, INK, 'kagit', 6.5, 520); B = 'M8 56C20 46 80 46 92 56C96 66 94 76 88 80C70 72 30 72 12 80C6 76 4 66 8 56Z'; sacak(t, B, 'kahve', 7, 3); m = t.shape(B, 'kahve', 5, hl=0, hatch=0, line=0); kil(t, m, INK, 'deri', 6, 420, 4)


@item('hat_bonnet')
def f(t):
    t.shape('M34 30C44 26 62 30 72 48C78 64 74 78 66 86L38 84C28 70 28 44 34 30Z', 'koyu', 0, hatch=0, hl=0); t.shape('M38 14C16 16 4 38 8 62C10 78 24 88 40 84L52 50Z', 'mor', 8, hl=4); [t.ink(q, 1.1) for q in ([(16, 30), (30, 40), (44, 46)], [(9, 48), (26, 52), (42, 54)], [(12, 68), (28, 66), (42, 62)], [(28, 18), (38, 32), (46, 42)])]; t.shape('M36 10C62 2 88 18 92 46C94 66 84 80 70 84C78 66 74 44 60 34C50 28 40 30 34 36C30 26 30 16 36 10Z', 'mor', 6, hl=3); [t.fill(ell(x, y, 1.5), 'krem') for x, y in ((46, 16), (60, 18), (72, 28), (80, 42), (82, 58), (54, 24), (66, 36), (22, 40), (18, 58), (30, 58), (30, 74), (32, 28))]
    [t.shape(ell(x, y, 5), 'krem', 1.4, dark=.28, hatch=0, hl=0, line=1.1) for x, y in ((36, 8), (47, 4), (59, 4), (70, 8), (80, 15), (88, 25), (94, 36), (96, 48), (95, 60), (90, 71), (82, 80), (72, 86))]; t.shape(ribbon([(44, 78), (52, 90), (44, 108)], 6), 'krem', 1.6, hatch=0, hl=0, line=1.2); t.shape(ribbon([(68, 84), (58, 94), (66, 110)], 6), 'krem', 1.6, hatch=0, hl=0, line=1.2)


# ------------------------------------------------ maskeler
@item('mask_bandana')
def f(t):
    t.shape('M84 26C98 14 106 20 104 32C98 40 92 38 84 32Z', 'kiremit', 2, hatch=.5, hl=0); t.shape('M84 30C98 38 104 52 98 62C90 58 84 46 80 34Z', 'kiremit', 2, hatch=.5, hl=0); G = 'M4 24C26 12 72 10 92 24C94 34 88 42 82 52C74 72 62 90 48 100C32 88 18 68 12 50C6 40 2 32 4 24Z'; m = t.shape(G, 'kiremit', 9, hl=0)
    for x, y in ((24, 36), (48, 32), (72, 36), (34, 52), (60, 52), (47, 68), (47, 86)):
        [t.fill(ell(x + 4 * math.cos(a), y + 4 * math.sin(a), 1.7), 'krem', clip=m) for a in np.linspace(0, 6.283, 7)[:-1]]; t.fill(ell(x, y, 1.6), 'altin', clip=m)
    [t.fill(ell(6 + i * 7.4, 25 - 5.4 * math.sin(math.pi * i / 12), 1.4), 'krem', clip=m) for i in range(1, 12)]; t.inks([[(8, 30), (28, 24), (48, 23), (70, 24), (90, 30)], [(30, 44), (26, 58), (32, 72)], [(66, 44), (70, 56), (62, 74)], [(50, 40), (48, 58)]], 1.2, clip=m)


@item('mask_sack')
def f(t):
    G = 'M20 18C16 10 24 4 32 10C42 4 58 4 68 10C76 4 84 10 80 18C90 34 92 56 84 72C80 78 78 82 78 84L86 102C64 110 36 110 14 102L22 84C22 82 20 78 16 72C8 56 10 34 20 18Z'; m = t.shape(G, 'hardal', 9, dark=.42, hl=3); [t.ink([(12 + i * 7, 10), (12 + i * 7, 106)], .5, False, k=.4, clip=m, sm=0) for i in range(12)]; [t.ink([(6, 14 + i * 7), (94, 14 + i * 7)], .5, False, k=.4, clip=m, sm=0) for i in range(14)]
    for x in (33, 67):
        t.shape(ell(x, 40, 9.4, 8, 8 if x < 50 else -8), INK, 0, hatch=0, hl=0, line=1); [t.ink([(x + 8.6 * math.cos(a), 40 + 7.4 * math.sin(a)), (x + 14 * math.cos(a), 40 + 12 * math.sin(a))], 1.3, False, sm=0) for a in np.linspace(0, 6.283, 9)[:-1]]
    t.ink([(30, 64), (42, 68), (56, 67), (70, 62)], 2.2, False); [t.ink([(33 + i * 6.4, 60 + (i % 2)), (35 + i * 6.4, 71)], 1.6, False, sm=0) for i in range(6)]; t.shape(poly((66, 16), (82, 20), (79, 32), (64, 28)), 'kahve', 1, hatch=0, hl=0, line=1.2); from c_silah import halat; halat(t, [(20, 84), (36, 90), (64, 90), (80, 84)], 4.4, 'krem'); halat(t, [(54, 90), (62, 98), (58, 108)], 3.6, 'krem')


# ------------------------------------------------ yeni kesimler: gömlek, pantolon, etek, boyun, bezler (js/wardrobe.js)
def cizgili(c, w=2.4, a=9):
    return lambda t, m: [t.fill(ribbon([(x, 0), (x + 1, 112)], w, None, 0), c, clip=m, k=.85) for x in np.arange(6, 100, a)]


def ekose(c, c2='krem', a=17):
    def g(t, m):
        [t.fill(ribbon([(x, 0), (x, 112)], a * .4, None, 0), c, clip=m, k=.6) for x in np.arange(8, 104, a)]; [t.fill(ribbon([(-4, y), (104, y)], a * .4, None, 0), c, clip=m, k=.6) for y in np.arange(10, 112, a)]
        [t.fill(ribbon([(x + a * .5, 0), (x + a * .5, 112)], 1.1, None, 0), c2, clip=m, k=.8) for x in np.arange(8, 104, a)]; [t.fill(ribbon([(-4, y + a * .5), (104, y + a * .5)], 1.1, None, 0), c2, clip=m, k=.8) for y in np.arange(10, 112, a)]
    return g


def benek(c, r=1.9, a=9, gul=None):
    def g(t, m):
        for j in range(14):
            for i in range(13):
                x, y = i * a + (j % 2) * a / 2 - 2, j * a * .9 + 2
                if gul:
                    [t.fill(ell(x + 2.3 * math.cos(k), y + 2.3 * math.sin(k), 1.5), c, clip=m) for k in np.linspace(0, 6.283, 6)[:-1]]
                t.fill(ell(x, y, r if not gul else 1.3), gul or c, clip=m)
    return g


def golge(t, m):
    t.tara(m, np.clip(gaussian_filter(1 - t._sh(m, -7, -9), 11) * 1.2 - .12, 0, 1))


def gomlek(t, c, desen=None, yk=None, dg='krem', uc=76):
    ks = (lambda t, m, S: desen(t, m)) if desen else None; kol(t, c, uc, 18, yk or c, kur=ks); G = GOV.format(98, 104); m = t.shape(G, c, 8, hl=0, line=0)
    if desen:
        desen(t, m)
    golge(t, m); t.cizgi(G, 1.6); t.inks([[(26, 44), (30, 60)], [(74, 44), (70, 60)], [(28, 80), (26, 96)], [(72, 80), (74, 96)]], 1.0); t.shape(rect(46.4, 26, 7.2, 76), c, 0, hatch=0, hl=0, line=1.1); dugme(t, [(50, y) for y in (38, 52, 66, 80, 94)], dg, 1.8)
    [t.shape(poly((50 + q * 1, 24), (50 + q * 13, 10), (50 + q * 21, 18), (50 + q * 12, 35)), yk or c, 1.6, hatch=.4, hl=0, line=1.3) for q in (-1, 1)]


def pantolon(t, c, desen=None, kemer='kahve', dikis=None):
    G = 'M22 10H78C82 40 84 76 82 106L58 107C56 80 53 60 50 46C47 60 44 80 42 107L18 106C16 76 18 40 22 10Z'; m = t.shape(G, c, 8, hl=0, line=0)
    if desen:
        desen(t, m)
    golge(t, m); t.cizgi(G, 1.7); t.shape('M21.4 8H78.6L79.4 18H20.6Z', kemer, 1.6, hatch=.5, hl=0, line=1.3); t.shape(rect(45, 7.6, 10, 11), 'altin', 1, hatch=0, hl=0, line=1.2)
    [t.ink(q, 1.2, clip=m) for q in ([(50, 20), (50, 46)], [(26, 20), (30, 34), (21, 38)], [(74, 20), (70, 34), (79, 38)], [(30, 60), (30, 100)], [(70, 60), (70, 100)])]
    if dikis:
        [t.fill(ribbon(q, 1.0, None, 0), dikis, clip=m) for q in ([(22, 104), (22, 40)], [(78, 104), (78, 40)], [(54, 24), (55, 40), (50, 46)])]


def etek(t, c, desen=None, farba=None):
    G = 'M34 10C44 14 56 14 66 10C74 40 90 72 98 100C78 112 22 112 2 100C10 72 26 40 34 10Z'; m = t.shape(G, c, 9, hl=0, line=0)
    if desen:
        desen(t, m)
    golge(t, m); t.cizgi(G, 1.7); t.inks([[(42, 20), (30, 60), (20, 104)], [(50, 20), (49, 60), (46, 108)], [(58, 20), (68, 60), (76, 106)], [(38, 40), (34, 60)], [(62, 40), (66, 62)]], 1.3, clip=m); t.shape('M33 6H67L68 15C56 18 44 18 32 15Z', 'kahve', 1.6, hatch=.5, hl=0, line=1.3)
    if farba:
        for i in range(9):
            t.shape(ell(8 + i * 10.6, 100 + 5 * math.sin(math.pi * (i + .5) / 9), 7.4, 6), farba, 2, hatch=.4, hl=0, line=1.1)


@item('shirt_white')
def f(t):
    gomlek(t, 'acik', None, None, 'krem')


@item('shirt_plaid')
def f(t):
    gomlek(t, 'kiremit', ekose('siyah'), 'kiremit', 'krem')


@item('shirt_stripe')
def f(t):
    gomlek(t, 'deniz', cizgili('acik', 3), 'acik', 'krem')


@item('shirt_black')
def f(t):
    gomlek(t, 'siyah', None, None, 'altin')


@item('shirt_dot')
def f(t):
    gomlek(t, 'yesil', benek('krem', 1.8), None, 'krem')


@item('shirt_floral')
def f(t):
    gomlek(t, 'bordo', benek('krem', 1.4, 13, 'altin'), 'krem', 'altin')


@item('pants_jean')
def f(t):
    pantolon(t, 'deniz', None, 'kahve', 'altin')


@item('pants_pin')
def f(t):
    pantolon(t, 'demir', cizgili('krem', 1.0, 7), 'siyah')


@item('pants_buck')
def f(t):
    pantolon(t, 'hardal', None, 'kahve'); [t.shape(poly((x, y), (x + q * 7, y + 5), (x, y + 4)), 'deri', 0, hatch=0, hl=0, line=.9) for q, x in ((-1, 19), (1, 81)) for y in range(44, 102, 6)]


@item('pants_susp')
def f(t):
    with t(sy=.78, dy=24):
        pantolon(t, 'kahve', None, 'siyah')
    [t.shape(ribbon([(50 + q * 17, 38), (50 + q * 20, 16), (50 + q * 8, 2)], 5), 'bordo', 1, hatch=.4, hl=0, line=1.3) for q in (-1, 1)]; dugme(t, [(33, 38), (67, 38)], 'altin', 2.2)


@item('pants_chaps')
def f(t):
    for q in (1, -1):
        with t(sx=q):
            t.shape('M54 16L84 12C88 44 96 76 98 104L62 108C60 78 56 46 54 16Z', 'deri', 8, hl=3); [t.shape(poly((86 + i * 1.3, 24 + i * 9), (97 + i * 1.3, 29 + i * 9), (87 + i * 1.3, 28 + i * 9)), 'kahve', 0, hatch=0, hl=0, line=.9) for i in range(9)]; t.inks([[(64, 30), (70, 92)], [(76, 30), (84, 84)]], 1.1); dugme(t, [(78, 34), (82, 54), (86, 74)], 'altin', 2.2)
    t.shape('M14 6H86L88 20H12Z', 'kahve', 2.4, hatch=.5, hl=1); t.shape(rect(43, 5, 14, 16), 'altin', 1.6, hatch=0, hl=0, line=1.3)


@item('pants_overall')
def f(t):
    G = 'M24 48C24 42 34 42 36 36L36 26H64V36C66 42 76 42 76 48C80 70 82 88 80 108L58 109C56 92 53 80 50 72C47 80 44 92 42 109L20 108C18 88 20 70 24 48Z'; [t.shape(ribbon([(50 + q * 11, 30), (50 + q * 16, 14), (50 + q * 7, 1)], 6), 'deniz', 1.2, hatch=.4, hl=0, line=1.3) for q in (-1, 1)]; m = t.shape(G, 'deniz', 8, hl=3); t.shape(rect(41, 34, 18, 14), 'deniz', 1.4, hatch=.4, hl=0, line=1.3); dugme(t, [(39, 30), (61, 30), (28, 56), (72, 56)], 'altin', 2.3); t.inks([[(50, 50), (50, 72)], [(30, 74), (30, 104)], [(70, 74), (70, 104)]], 1.2, clip=m); [t.fill(ribbon(q, 1.0, None, 0), 'altin', clip=m) for q in ([(24, 104), (24, 60)], [(76, 104), (76, 60)], [(38, 50), (62, 50)])]


@item('skirt_plain')
def f(t):
    etek(t, 'bordo')


@item('skirt_check')
def f(t):
    etek(t, 'yesil', ekose('acik', 'krem', 14), 'yesil')


@item('tie_bow')
def f(t):
    for q in (1, -1):
        with t(sx=q):
            t.shape('M52 46C64 28 82 22 98 24C104 40 104 62 98 78C82 80 64 74 52 58Z', 'demir', 7, hl=4, light=.35); t.inks([[(58, 50), (78, 42)], [(58, 54), (78, 62)]], 1.4)
    t.shape(ell(50, 52, 9, 12), 'siyah', 3, hl=1.6)


@item('tie_string')
def f(t):
    for q in (1, -1):
        t.shape(ribbon([(50 + q * 34, 8), (50 + q * 26, 30), (50 + q * 3, 46), (50 + q * 9, 78), (50 + q * 13, 100)], 4.6), 'siyah', 1, hatch=0, hl=0, line=1.2); t.shape('M%d 96L%d 96L%d 110L%d 110Z' % (50 + q * 13 - 4, 50 + q * 13 + 4, 50 + q * 13 + 2, 50 + q * 13 - 2), 'celik', 1, hatch=0, hl=0, line=1.1)
    t.shape(ell(50, 48, 14, 17), 'celik', 3, hl=2); t.shape(ell(50, 48, 7.6, 9.6), 'deniz', 2, hatch=.4, hl=1.4, line=1.2)


def fular(t, c, desen=None):
    t.shape('M58 60C74 66 88 80 92 100C76 98 60 84 50 68Z', c, 3, hl=1); t.shape('M42 60C26 66 14 78 8 96C26 98 42 84 52 68Z', c, 3, hl=1); G = 'M10 26C28 12 72 12 90 26C88 42 70 58 50 66C30 58 12 42 10 26Z'; m = t.shape(G, c, 7, hl=0, line=0)
    if desen:
        desen(t, m)
    golge(t, m); t.cizgi(G, 1.7); t.inks([[(18, 30), (36, 48)], [(82, 30), (64, 48)], [(34, 24), (46, 52)], [(66, 24), (54, 52)]], 1.2, clip=m); t.shape(ell(50, 64, 9, 8), c, 3, hl=1.4)


@item('neck_red')
def f(t):
    fular(t, 'kiremit', benek('krem', 1.9, 10))


@item('neck_gold')
def f(t):
    fular(t, 'hardal')


@item('coat_frock')
def f(t):
    kol(t, 'demir', 74, manset='siyah'); G = 'M36 14C42 18 58 18 64 14L78 20C82 24 81 36 77 52L90 108C78 113 64 112 56 110L52 78L44 110C36 112 22 113 10 108L23 52C19 36 18 24 22 20Z'; t.shape(G, 'demir', 8, hl=3, light=.35); V = 'M40 30L60 30L56 74L50 78L44 74Z'; m = t.shape(V, 'bordo', 2, hl=0); benek('altin', 1.1, 7)(t, m); dugme(t, [(50, 44), (50, 54), (50, 64)], 'altin', 1.7); t.shape('M42 12H58L54 32L50 36L46 32Z', 'acik', 1, hatch=0, hl=0, line=1.1); yaka(t, 'siyah', 2); t.inks([[(30, 66), (22, 102)], [(70, 66), (78, 102)]], 1.2)


@item('coat_denim')
def f(t):
    kol(t, 'deniz', 74, manset='deniz'); G = GOV.format(88, 92); m = t.shape(G, 'deniz', 8, hl=3); [t.fill(ribbon(q, 1.0, None, 0), 'altin', clip=m) for q in ([(18, 40), (48, 42)], [(82, 40), (52, 42)], [(30, 46), (34, 86)], [(70, 46), (66, 86)], [(20, 82), (80, 82)])]; t.ink([(50, 30), (50, 92)], 1.6); cep(t, 44, 'deniz', 27, 13); dugme(t, [(54, y) for y in (42, 54, 66, 78)], 'altin', 2); yaka(t, 'krem', 0); kil(t, t.maske('M34 14L60 12L70 24L52 40L30 26Z'), 'deri', None, 3, 60)


@item('coat_cavalry')
def f(t):
    kol(t, 'deniz', 74, manset='altin'); G = GOV.format(90, 95); t.shape(G, 'deniz', 8, hl=3, light=.3); t.shape('M30 30C38 26 62 26 70 30L66 74L50 84L34 74Z', 'deniz', 2, hatch=.4, hl=0, line=1.3); dugme(t, [(50 + q * (15 - i * 1.6), 36 + i * 11) for q in (-1, 1) for i in range(4)], 'altin', 2.7); t.shape('M38 10H62L66 24C56 30 44 30 34 24Z', 'altin', 2, hatch=.5, hl=1); [t.shape(poly((50 + q * 22, 17), (50 + q * 34, 22), (50 + q * 33, 30), (50 + q * 21, 25)), 'altin', 1.4, hatch=.4, hl=0, line=1.2) for q in (-1, 1)]


@item('coat_fringe')
def f(t):
    kol(t, 'hardal', 74, manset='deri'); G = GOV.format(92, 96); t.shape(G, 'hardal', 8, hl=3); [t.shape(poly((x, y), (x + 4, y), (x + 1.6, y + 13)), 'deri', 0, hatch=0, hl=0, line=.9) for x, y in [(22 + i * 5.2, 40 + 5 * math.sin(math.pi * i / 11)) for i in range(11)] + [(20 + i * 5.4, 91) for i in range(11)]]; [t.shape(poly((50 + q * (43 + i), 34 + i * 8), (50 + q * (52 + i), 39 + i * 8), (50 + q * (44 + i), 38 + i * 8)), 'deri', 0, hatch=0, hl=0, line=.9) for q in (-1, 1) for i in range(5)]; t.ink([(50, 32), (50, 92)], 1.5); yaka(t, 'deri', 0)


@item('coat_mack')
def f(t):
    d = ekose('siyah', 'krem', 18); kol(t, 'kiremit', 74, manset='kiremit', kur=lambda t, m, S: d(t, m)); G = GOV.format(98, 102); m = t.shape(G, 'kiremit', 8, hl=0, line=0); d(t, m); golge(t, m); t.cizgi(G, 1.7); t.ink([(50, 32), (50, 100)], 1.6); dugme(t, [(55, y) for y in (44, 58, 72, 86)], 'koyu', 2.4); yaka(t, 'siyah', 0); cep(t, 74, 'kiremit', 26)


@item('coat_serape')
def f(t):
    G = 'M40 12C46 18 54 18 60 12L104 34C106 60 104 84 100 100L0 100C-4 84 -6 60 -4 34Z'; m = t.shape(G, 'kiremit', 8, hl=0, line=0); [t.fill(rect(-8, y, 118, h), c, clip=m) for y, h, c in ((26, 5, 'altin'), (31, 7, 'deniz'), (42, 3, 'krem'), (52, 8, 'yesil'), (60, 3, 'altin'), (70, 6, 'siyah'), (76, 5, 'krem'), (86, 7, 'deniz'))]
    [t.fill(poly((x - 4, 47), (x, 43), (x + 4, 47), (x, 51)), 'altin', clip=m) for x in range(0, 108, 11)]; golge(t, m); t.cizgi(G, 1.7); [t.ink([(x, 100), (x - 1, 109)], 1.1, False, sm=0) for x in range(2, 100, 5)]; t.inks([[(26, 26), (20, 98)], [(74, 26), (80, 98)], [(50, 32), (50, 98)]], 1.3, clip=m); t.shape('M40 12C46 18 54 18 60 12C62 20 56 27 50 31C44 27 38 20 40 12Z', 'koyu', 0, hatch=0, hl=0, line=1.5)


@item('coat_vest')
def f(t):
    yelek(t, 'demir', 'bordo', cizgili('krem', .9, 6), 'siyah', 'altin', 'siyah')


@item('coat_brocade')
def f(t):
    yelek(t, 'bordo', 'kahve', benek('altin', 1.3, 10, 'krem'), 'altin', 'altin', 'altin')


@item('hat_sombrero')
def f(t):
    t.shape(ell(50, 74, 54, 22), 'hardal', 8, dark=.4, hl=3); t.cizgi(ell(50, 73, 47, 17.6), 1.2); [t.shape(ell(50 + 50.5 * math.cos(a), 74 + 19.6 * math.sin(a), 2.4), 'kiremit', .8, hatch=0, hl=0, line=.9) for a in np.linspace(0, 6.283, 19)[:-1]]; m = t.shape('M28 72C30 48 38 20 44 10C48 5 54 5 57 10C64 20 70 48 72 72C60 82 40 82 28 72Z', 'hardal', 9, dark=.4, hl=4); t.shape('M29.4 58C42 68 58 68 70.6 58L72 72C60 82 40 82 28 72Z', 'kiremit', 2, hatch=.5, hl=0); [t.fill(poly((36 + i * 7, 69), (39.5 + i * 7, 65), (43 + i * 7, 69), (39.5 + i * 7, 73)), 'altin') for i in range(4)]


@item('hat_gambler')
def f(t):
    t.shape(ell(50, 72, 50, 16), 'siyah', 6, light=.35, hl=3); sapka(t, 'siyah', 'M24 68C24 50 26 38 32 34C44 29 58 29 68 34C74 38 76 50 76 68C62 78 38 78 24 68Z', 'M24 68C38 78 62 78 76 68V70C62 80 38 80 24 70Z', 'bordo', 'M24 58C38 67 62 67 76 58V68C62 78 38 78 24 68Z'); t.cizgi(ell(50, 35, 18, 4.6), 1.2); t.shape(ell(33, 66, 4, 4.6), 'altin', 1, hatch=0, hl=0, line=1.1)


@item('hat_slouch')
def f(t):
    sapka(t, 'zeytin', 'M26 62C26 44 30 28 40 22C48 20 52 28 58 22C68 22 74 36 76 58C64 70 40 72 26 62Z', 'M0 66C8 56 20 58 28 61C44 69 60 68 72 58C82 46 90 30 98 32C104 50 96 74 74 84C50 94 12 88 0 66Z', 'kahve', 'M26 53C40 62 62 61 75 49L76 58C64 69 40 71 26 62Z', [[(46, 24), (50, 36), (56, 24)]]); t.ink([(8, 68), (28, 78), (56, 80), (80, 68), (94, 44)], 1.1)


@item('hat_floral')
def f(t):
    t.shape(ell(50, 70, 52, 19, -2), 'krem', 6, dark=.36, hl=3); t.cizgi(ell(50, 69, 45, 15, -2), .9); sapka(t, 'krem', 'M27 66C26 44 34 30 50 30C66 30 74 44 73 66C60 75 40 75 27 66Z', 'M27 66C40 75 60 75 73 66V68C60 77 40 77 27 68Z', 'bordo', 'M27 56C40 65 60 65 73 56V66C60 75 40 75 27 66Z')
    for x, y, c in ((30, 60, 'kiremit'), (42, 66, 'altin'), (55, 66, 'mor'), (66, 60, 'kiremit')):
        [t.shape(ell(x + 4.4 * math.cos(a), y + 4.4 * math.sin(a), 3.4), c, .8, hatch=0, hl=0, line=.9) for a in np.linspace(0, 6.283, 6)[:-1]]; t.shape(ell(x, y, 2.6), 'hardal', .6, hatch=0, hl=0, line=.9)
    t.shape('M72 62C82 66 86 76 84 86C78 82 72 74 70 66Z', 'yesil', 1.4, hatch=.3, hl=0, line=1.1)


BEZ = 'M4 24C26 12 72 10 92 24C94 34 88 42 82 52C74 72 62 90 48 100C32 88 18 68 12 48C8 40 4 32 4 24Z'


def bez(t, c, desen=None, uc=None):
    t.shape('M84 26C98 14 106 20 104 32C98 40 92 38 84 32Z', uc or c, 2, hatch=.5, hl=0); t.shape('M84 30C98 38 104 52 98 62C90 58 84 46 80 34Z', uc or c, 2, hatch=.5, hl=0); m = t.shape(BEZ, c, 8, hl=0, line=0)
    if desen:
        desen(t, m)
    golge(t, m); t.cizgi(BEZ, 1.7); t.inks([[(8, 30), (28, 24), (48, 23), (70, 24), (90, 30)], [(30, 44), (26, 58), (32, 72)], [(66, 44), (70, 56), (62, 74)], [(50, 40), (48, 58), (50, 78)]], 1.2, clip=m)


@item('mask_black')
def f(t):
    bez(t, 'siyah')


@item('mask_blue')
def f(t):
    bez(t, 'deniz', benek('acik', 2.4, 13))


@item('mask_green')
def f(t):
    bez(t, 'yesil', ekose('siyah', 'krem', 16))


@item('mask_stripe')
def f(t):
    bez(t, 'krem', lambda t, m: [t.fill(ribbon([(-4, y + 6), (48, y - 2), (104, y + 6)], 5), 'kiremit', clip=m) for y in range(34, 110, 13)], 'kiremit')


@item('mask_skull')
def f(t):
    bez(t, 'siyah'); t.shape('M28 46C40 40 58 40 70 46C70 58 66 64 62 68L58 82C52 86 46 86 40 82L36 68C32 64 28 58 28 46Z', 'acik', 2, dark=.3, hatch=.3, hl=0, line=1.2); t.shape('M46 50L52 50L49.4 58Z', INK, 0, hatch=0, hl=0, line=.8); [t.ink([(x, 64), (x - .4, 79)], 1.5, False, sm=0) for x in (39, 44, 49, 54, 59)]; t.ink([(35, 71), (49, 74), (63, 71)], 1.4, False)


@item('mask_silk')
def f(t):
    bez(t, 'mor', benek('altin', 1.5, 14, 'krem'), 'altin')


def atki(t, c, k, k2):
    t.shape(ribbon([(66, 40), (74, 70), (70, 106)], 20, None, 0), c, 5, hl=0); [t.fill(ribbon([(59, y), (84, y + 1)], 4.4, None, 0), k, clip=t.maske(ribbon([(66, 40), (74, 70), (70, 106)], 20, None, 0))) for y in (80, 90)]; [t.ink([(61 + i * 4, 105), (61 + i * 4, 113)], 1.1, False, sm=0) for i in range(5)]
    G = 'M6 34C20 14 80 12 94 32C96 48 82 62 60 66C36 68 8 58 6 34Z'; m = t.shape(G, c, 8, hl=0, line=0); [t.fill(ribbon([(0, 30 + d), (50, 18 + d * 1.4), (100, 30 + d)], 5), q, clip=m) for d, q in ((12, k), (22, k2), (32, k))]; golge(t, m); t.cizgi(G, 1.7); t.inks([[(12, 36), (40, 30), (88, 36)], [(16, 48), (46, 46), (80, 50)]], 1.2, clip=m)


@item('mask_sand')
def f(t):
    atki(t, 'hardal', 'deri', 'krem')


@item('mask_wool')
def f(t):
    atki(t, 'demir', 'kiremit', 'celik')


CUV = 'M20 18C16 10 24 4 32 10C42 4 58 4 68 10C76 4 84 10 80 18C90 34 92 56 84 72C80 78 78 82 78 84L86 102C64 110 36 110 14 102L22 84C22 82 20 78 16 72C8 56 10 34 20 18Z'


@item('mask_hood')
def f(t):
    t.shape('M50 2C70 4 84 26 86 52C88 74 90 92 94 104C66 112 34 112 6 104C10 92 12 74 14 52C16 26 30 4 50 2Z', 'siyah', 9, hl=4, light=.35); [t.shape(ell(x, 46, 8.6, 6.4, 6 if x < 50 else -6), 'krem', 0, hatch=0, hl=0, line=1.4) for x in (34, 66)]; [t.shape(ell(x, 46, 3.6), INK, 0, hatch=0, hl=0, line=.8) for x in (35, 65)]; t.inks([[(50, 10), (49, 34)], [(26, 70), (20, 100)], [(74, 70), (80, 100)], [(50, 70), (50, 104)]], 1.3)


@item('mask_stitch')
def f(t):
    t.shape(CUV, 'deri', 9, dark=.42, hl=3)
    for x in (33, 67):
        t.shape(ell(x, 38, 8.6, 9.4), INK, 0, hatch=0, hl=0, line=1); [t.ink([(x + 8 * math.cos(a), 38 + 8.6 * math.sin(a)), (x + 13 * math.cos(a), 38 + 13 * math.sin(a))], 1.3, False, sm=0) for a in np.linspace(.3, 6.58, 7)[:-1]]
    t.ink([(24, 66), (38, 72), (50, 70), (62, 73), (78, 66)], 2.8, False); [t.ink([(28 + i * 6.4, 61 + (i % 3)), (30 + i * 6.4, 78 - (i % 2) * 2)], 1.8, False, sm=0) for i in range(8)]; t.shape(poly((56, 10), (76, 16), (72, 28), (54, 22)), 'kiremit', 1, hatch=0, hl=0, line=1.2)
