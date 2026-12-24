"""Değerli eşya, Ashcombe yadigârları, yol hatıraları (fe_)"""
from firca import *
from c_sise import yaprak, etiket
from c_silah import halat
from c_alet import yildiz, kagit, muhur, satir


def isilti(t, L, c='beyaz'):
    [t.fill(poly((x, y - r), (x + r * .25, y - r * .25), (x + r, y), (x + r * .25, y + r * .25), (x, y + r), (x - r * .25, y + r * .25), (x - r, y), (x - r * .25, y - r * .25)), c) for x, y, r in L]


def zincir(t, P, c='altin', r=3.1, sm=8):
    O = smooth(P, sm); L, son, k = 0, -99, 0
    for i in range(1, len(O) - 1):
        L += math.hypot(O[i][0] - O[i - 1][0], O[i][1] - O[i - 1][1])
        if L - son > r * 1.75:
            son = L; a = math.degrees(math.atan2(O[i + 1][1] - O[i - 1][1], O[i + 1][0] - O[i - 1][0])); q = r * (.66 if k % 2 == 0 else .34); t.shape(ell(O[i][0], O[i][1], r, q, a) + (ell(O[i][0], O[i][1], r * .5, q * .4, a) if k % 2 == 0 else []), c, .7, hatch=0, hl=0, line=1.0); k += 1


def arma(t, x, y, s, c='bordo', m='altin'):
    """Ashcombe arması: kalkan, haç, iki yanında dal"""
    with t(dx=x - 50, dy=y - 50, s=s):
        for q in (1, -1):
            with t(sx=q):
                t.ink([(60, 88), (84, 76), (92, 50), (84, 26)], 3.0); [t.fill(tr([smooth([(0, 0), (6, -5), (15, 0), (6, 5), (0, 0)], 4)], dx=X, dy=Y, rot=a, cx=0, cy=0), m) for X, Y, a in ((70, 84, -20), (82, 76, -50), (90, 62, -80), (92, 48, -100), (88, 34, -120), (74, 80, -80), (86, 68, -130), (90, 52, -160))]
        t.shape('M26 22C36 24 44 22 50 16C56 22 64 24 74 22V50C74 66 62 78 50 86C38 78 26 66 26 50Z', c, 5, hatch=.6, hl=2, line=3.2); t.fill(rect(46.4, 30, 7.2, 42), m); t.fill(rect(34, 40, 32, 7.2), m)


def saat(t, kapak=False):
    zincir(t, [(56, 12), (74, 2), (92, 12), (92, 34), (88, 52), (97, 70), (94, 86)]); t.shape(ell(46, 13, 8.4, 7.4) + ell(46, 13, 4, 3.4), 'altin', 2, hatch=0, hl=0); t.shape(rect(40, 19, 12, 9, 2), 'altin', 2, hl=1); t.shape(ell(46, 61, 37), 'altin', 8, hl=4)
    if kapak:
        t.cizgi(ell(46, 61, 31), 1.2); [t.ink([(46 + 32.4 * math.cos(a), 61 + 32.4 * math.sin(a)), (46 + 35.6 * math.cos(a), 61 + 35.6 * math.sin(a))], .9, False, sm=0) for a in np.linspace(0, 6.283, 37)]; arma(t, 46, 61, .56); return
    t.shape(ell(46, 61, 28), 'krem', 4, dark=.22, hatch=.7, hl=0, line=1.3)
    for i in range(12):
        a = i * math.pi / 6; t.ink([(46 + 21 * math.cos(a), 61 + 21 * math.sin(a)), (46 + 25.5 * math.cos(a), 61 + 25.5 * math.sin(a))], 2.2 if i % 3 == 0 else 1.0, False)
    t.text('XII', 46, 45.5, 9, INK, 'kalin'); t.text('VI', 46, 77, 9, INK, 'kalin'); t.ink([(46, 61), (39, 52), (34, 47)], 2.6); t.ink([(46, 61), (57, 55), (66, 49)], 1.9); t.shape(ell(46, 61, 2.4), 'altin', .6, hatch=0, hl=0, line=.9)


@item('pocket_watch')
def f(t):
    saat(t)


@item('hl_watch')
def f(t):
    saat(t, True)


def halka(t, y=62, r=32, w=8.5):
    t.shape(ell(50, y, r, r * .98) + ell(50, y, r - w, (r - w) * .98), 'altin', 5, hl=2.6); t.ink([(50 - r + 3, y + 8), (50 - r * .7, y + r * .68), (50 - 6, y + r - 3)], 1.0)


@item('gold_ring')
def f(t):
    halka(t); t.shape(poly((34, 28), (66, 28), (58, 40), (42, 40)), 'altin', 2, hatch=.5, hl=0); t.shape(poly((28, 14), (38, 2), (62, 2), (72, 14), (50, 38)), 'gok', 0, hatch=0, hl=0); [t.fill(poly(*q), c) for q, c in ((((28, 14), (38, 2), (42, 14)), 'acik'), (((38, 2), (50, 2), (42, 14)), 'beyaz'), (((62, 2), (72, 14), (58, 14)), 'gok'), (((42, 14), (58, 14), (50, 38)), 'beyaz'), (((28, 14), (42, 14), (50, 38)), 'acik'), (((58, 14), (72, 14), (50, 38)), 'cam'))]; t.inks([[(28, 14), (72, 14)], [(38, 2), (42, 14), (50, 2), (58, 14), (62, 2)], [(42, 14), (50, 38), (58, 14)]], 1.0, taper=False, sm=0); t.cizgi(poly((28, 14), (38, 2), (62, 2), (72, 14), (50, 38)), 1.6); [t.shape(ribbon([(x, 32), (x2, 18)], 3.4), 'altin', 0, hatch=0, hl=0, line=1.1) for x, x2 in ((41, 34), (59, 66))]; isilti(t, [(80, 6, 8), (20, 24, 5)])


@item('necklace')
def f(t):
    O = smooth([(28, 6), (10, 28), (14, 56), (32, 76), (50, 82), (68, 76), (86, 56), (90, 28), (72, 6)], 10); L = 0; son = -99; P = []
    for i in range(1, len(O)):
        L += math.hypot(O[i][0] - O[i - 1][0], O[i][1] - O[i - 1][1])
        if L - son > 7.4:
            son = L; P.append(O[i])
    [(t.shape(ell(x, y, 4.2), 'krem', 1.6, dark=.32, hatch=0, hl=0, line=1.2), t.fill(ell(x - 1.4, y - 1.6, 1.1), 'beyaz')) for x, y in P]; t.shape(ell(50, 90, 9), 'altin', 2.4, hl=0); t.shape('M50 88C62 96 62 112 50 116C38 112 38 96 50 88Z', 'deniz', 4, hl=2); t.fill('M46 96C42 100 43 106 46 109C46 104 46 100 49 96Z', 'gok')


def kulce(t, x, y, s=1):
    with t(dx=x - 50, dy=y - 50, s=s):
        t.shape(poly((2, 66), (14, 40), (70, 40), (82, 66)), 'altin', 5, hl=0); t.shape(poly((14, 40), (28, 28), (82, 28), (70, 40)), mix('altin', 'krem', .4), 0, hatch=0, hl=0); t.shape(poly((70, 40), (82, 28), (98, 52), (82, 66)), 'hardal', 4, dark=.5, hl=0); t.text('FINE', 42, 53.5, 13, 'kahve', maxw=44)


@item('gold_bar')
def f(t):
    kulce(t, 30, 74, .72); kulce(t, 72, 74, .72); kulce(t, 52, 44, .72); isilti(t, [(74, 22, 9), (20, 52, 5), (90, 60, 5)])


def sikke(t, x, y, r, c='altin', dis=1, ic=None, yazi=None, s2='koyu'):
    t.shape(ell(x, y, r), c, r * .2, hl=r * .11); t.cizgi(ell(x, y, r * .82), 1.2)
    if dis:
        [t.ink([(x + r * .87 * math.cos(a), y + r * .87 * math.sin(a)), (x + r * .96 * math.cos(a), y + r * .96 * math.sin(a))], 1.0, False, sm=0) for a in np.linspace(0, 6.283, int(r * 1.1))]
    if yazi:
        n = len(yazi); [t.text(ch, x + r * .67 * math.sin(a), y - r * .67 * math.cos(a), r * .23, s2, 'kalin', math.degrees(a)) for ch, a in zip(yazi, [(i - (n - 1) / 2) * min(.36, 4.4 / n) for i in range(n)])]
    if ic:
        ic(t, x, y, r)


@item('old_coin')
def f(t):
    def hac(t, x, y, r):
        t.fill(rect(x - r * .09, y - r * .42, r * .18, r * .84), 'koyu'); t.fill(rect(x - r * .38, y - r * .14, r * .76, r * .18), 'koyu'); [t.fill(ell(x + a * r * .25, y + b * r * .3, r * .08), 'koyu') for a in (-1, 1) for b in (-1, .8)]
    sikke(t, 70, 32, 28, 'hardal', yazi='1742'); sikke(t, 42, 62, 38, 'altin', ic=hac, yazi='REX HISPAN')


@item('cig_card')
def f(t):
    with t(rot=14, dx=14, dy=-2):
        t.shape(rect(26, 12, 54, 78, 2), 'hardal', 4, hl=0); t.cizgi(rect(31, 17, 44, 68, 1), 1)
    with t(rot=-7, dx=-6):
        t.shape(rect(20, 8, 60, 86, 2), 'krem', 4, dark=.3, hl=0); m = t.shape(rect(25, 13, 50, 58, 1), 'gok', 0, hatch=0, hl=0, line=1.3); t.fill(ell(50, 40, 17), 'altin', clip=m); t.shape('M28 72C28 58 38 52 50 52C62 52 72 58 72 72Z', 'bordo', 3, hl=0, line=1.3, clip=m); t.shape(ell(50, 40, 9, 11), 'ten', 2.4, hatch=.5, hl=0, line=1.3); t.shape('M40 43C44 54 56 54 60 43C56 46 44 46 40 43Z', 'kahve', 0, hatch=0, hl=0, line=1); t.shape('M28 32C36 28 40 32 42 22C46 18 54 18 58 22C60 32 64 28 72 32C64 40 36 40 28 32Z', 'koyu', 2, hatch=0, hl=0, line=1.3); [t.fill(ell(x, 39, 1.2), INK) for x in (46.6, 53.4)]; t.text('OUTLAWS', 50, 78, 8, 'bordo', maxw=50); t.text('No. 7', 50, 87, 7, 'koyu', 'el')


# ------------------------------------------------ yadigârlar
def durbun(t, a, b, c):
    with t(rot=-36):
        t.shape(rect(-6, 42, 34, 16, 1), a, 4, hl=2); t.shape(rect(-10, 39, 8, 22, 2), a, 3, hl=1.4); t.shape(rect(26, 38, 34, 24, 1), b, 6, hl=2.6); t.shape(rect(24, 36, 6, 28, 2), a, 3, hl=1.4); t.shape(rect(58, 33, 40, 34, 1), c, 8, hl=3); t.shape(rect(56, 31, 7, 38, 2), a, 4, hl=1.6); t.shape(rect(94, 30, 10, 40, 2), a, 4, hl=1.8); t.shape(ell(105, 50, 4.6, 17), 'deniz', 2, hatch=0, hl=0); t.fill(ell(104.4, 43, 1.6, 5), 'beyaz')


@item('hl_spyglass')
def f(t):
    durbun(t, 'altin', 'hardal', 'bordo'); 
    with t(rot=-36):
        t.text('C. ASHCOMBE', 78, 50, 6.4, 'altin', 'fell', maxw=30)


@item('hl_ring')
def f(t):
    halka(t, 66, 32, 10); t.shape(rect(18, 8, 64, 42, 9), 'altin', 6, hl=3); t.shape(ell(50, 29, 26, 17), 'bordo', 3, hatch=.6, hl=0, line=1.4); arma(t, 50, 29.5, .33, 'krem', 'altin')


@item('hl_compass')
def f(t):
    t.shape(ell(50, 24, 34, 24), 'acik', 6, hl=3); t.shape(ell(50, 24, 26, 17.6), 'lacivert', 3, hatch=.6, hl=0, line=1.4); t.shape([[(50 + (22 if i % 4 == 0 else 13 if i % 2 == 0 else 5) * math.sin(i * math.pi / 8), 24 - (15 if i % 4 == 0 else 9 if i % 2 == 0 else 3.4) * math.cos(i * math.pi / 8)) for i in range(17)]], 'altin', 1, hatch=0, hl=0, line=1.1); t.shape(rect(42, 44, 16, 7, 1), 'celik', 2, hatch=0, hl=0); t.shape(ell(50, 78, 38, 28), 'acik', 7, hl=3.4); t.shape(ell(50, 76, 30, 21), 'krem', 2, dark=.2, hatch=.5, hl=0, line=1.4)
    [t.text(s, x, y, 8, INK, 'kalin') for s, x, y in (('N', 50, 61), ('S', 50, 91), ('W', 27, 76), ('E', 73, 76))]; t.shape(poly((62, 62), (54, 78), (47, 74)), 'kiremit', 0, hatch=0, hl=0, line=1.2); t.shape(poly((38, 90), (54, 78), (47, 74)), 'lacivert', 0, hatch=0, hl=0, line=1.2); t.fill(ell(50.4, 76, 2), 'altin')


@item('hl_derringer')
def f(t):
    with t(rot=-10):
        [t.shape(rect(30, y, 70, 11, 1.5), 'acik', 3, hl=1.6) for y in (20, 32)]; t.shape('M94 20L97 14H100V20Z', 'altin', 0, hatch=0, hl=0, line=1.2); t.shape('M14 22C20 16 32 18 40 20V46C38 54 28 58 18 54L10 38Z', 'acik', 5, hl=2); t.shape('M16 22C12 12 4 8 -2 12C-1 16 5 17 8 22L10 30Z', 'celik', 2, hl=1); t.shape(ribbon([(38, 46), (41, 56), (36, 62)], 4), 'altin', 1, hatch=0, hl=0, line=1.3); t.shape('M12 34C24 40 34 48 34 56C30 66 28 74 28 84C28 96 18 100 8 98C-4 96 -8 88 -4 78C0 66 4 50 12 34Z', 'beyaz', 7, dark=.3, hl=3); t.inks([[(8, 56), (16, 66), (10, 82)], [(18, 58), (22, 72)]], 1.0); t.fill(ell(4, 76, 5, 8, 20), 'pembe', k=.5); t.shape(ell(16, 60, 2.6), 'altin', 0, hatch=0, hl=0, line=1.2); t.inks([[(44, 26), (52, 23), (60, 26), (68, 23), (76, 26)], [(44, 38), (52, 35), (60, 38), (68, 35), (76, 38)]], 1.0)


@item('hl_deed')
def f(t):
    with t(rot=5):
        kagit(t, c='kagit'); t.text('Ashcombe', 50, 21, 18, 'bordo', 'el', maxw=60); t.text('ESTATE', 50, 35, 12, INK); t.ink([(26, 43), (74, 43)], 1.1, False); satir(t, 26, 50, 48, 3); arma(t, 32, 78, .22, 'bordo', 'altin'); muhur(t, 66, 74, 15, 'bordo')


@item('hl_locket')
def f(t):
    zincir(t, [(44, 24), (20, 14), (10, -6), (30, -16)]); zincir(t, [(56, 24), (80, 14), (92, -4), (72, -16)]); t.shape(ell(50, 25, 6, 6) + ell(50, 25, 3, 3), 'altin', 1, hatch=0, hl=0, line=1.3); 
    with t(rot=-14, dx=-18, dy=4):
        t.shape(ell(50, 62, 24, 31), 'altin', 6, hl=3); t.cizgi(ell(50, 62, 18, 24.6), 1.1); arma(t, 50, 62, .34)
    with t(rot=10, dx=20, dy=5):
        t.shape(ell(50, 62, 24, 31), 'altin', 6, hl=2); m = t.shape(ell(50, 62, 19, 25), 'krem', 2, dark=.25, hatch=.5, hl=0, line=1.3); t.shape('M36 66C32 46 40 40 50 40C60 40 68 46 64 66C62 72 38 72 36 66Z', 'kahve', 2, hatch=.5, hl=0, line=1.2, clip=m); t.shape(ell(50, 57, 8, 10), 'ten', 2, hatch=0, hl=0, line=1.2); [t.fill(ell(x, 56, 1), INK) for x in (47, 53)]; t.ink([(47, 62), (50, 63), (53, 62)], 1.1); t.shape('M32 90C34 76 42 71 50 71C58 71 66 76 68 90Z', 'deniz', 2, hatch=.5, hl=0, line=1.2, clip=m); t.cizgi(ell(50, 62, 19, 25), 1.4)


@item('hl_musicbox')
def f(t):
    t.shape(poly((6, 48), (20, 6), (84, 2), (74, 46)), 'kahve', 5, hl=2); t.shape(poly((13, 44), (24, 11), (78, 7), (69, 42)), 'bordo', 3, hatch=.7, hl=0, line=1.3); t.shape(poly((6, 48), (74, 46), (96, 56), (28, 60)), 'bordo', 0, hatch=0, hl=0); t.shape(poly((6, 48), (28, 60), (28, 98), (6, 84)), 'kahve', 0, hatch=0, hl=0); t.tara(t.maske(poly((6, 48), (28, 60), (28, 98), (6, 84))), .5 + 0 * t.xx, 40); t.shape(poly((28, 60), (96, 56), (96, 90), (28, 98)), 'pas', 6, hl=2); t.shape(rect(30, 45, 26, 9, 4), 'altin', 2, hatch=.5, hl=1); [t.fill(ell(33 + i * 4.4, 47 + (i * 3) % 6, .9), INK) for i in range(6)]
    t.shape(ell(70, 52, 9, 3.6), 'altin', 1, hatch=0, hl=0, line=1.2); t.shape('M62 48C64 38 66 36 70 36C74 36 76 38 78 48C74 51 66 51 62 48Z', 'krem', 1.6, hatch=0, hl=0, line=1.2); t.shape(ell(70, 29, 3.6, 4.2), 'ten', 1, hatch=0, hl=0, line=1.1); t.ink([(68, 37), (60, 28), (68, 18)], 1.8); t.ink([(72, 37), (80, 28), (72, 18)], 1.8); arma(t, 62, 77, .28); [(t.ink([(x, y), (x + 1, y - 14), (x + 8, y - 11)], 1.8), t.fill(ell(x - 2.4, y + 1, 3.6, 2.8, -20), INK)) for x, y in ((94, 28), (100, 8))]


@item('hl_brooch')
def f(t):
    for i in range(8):
        a = i * math.pi / 4; t.shape(tr('M0 -24C10 -30 14 -42 0 -48C-14 -42 -10 -30 0 -24Z', dx=50, dy=50, rot=i * 45, cx=0, cy=0), 'altin', 2.4, hatch=.5, hl=1, line=1.4); t.shape(ell(50 + 43 * math.sin(a), 50 - 43 * math.cos(a), 3.6), 'krem', 1.2, hatch=0, hl=0, line=1.1)
    t.shape(ell(50, 50, 29, 27), 'altin', 4, hl=2); [t.shape(ell(50 + 24.6 * math.cos(a), 50 + 22.6 * math.sin(a), 2.8), 'beyaz', .8, hatch=0, hl=0, line=1.0) for a in np.linspace(0, 6.283, 17)[:-1]]; G = ell(50, 50, 19, 17); t.shape(G, 'kiremit', 6, hl=0); t.fill(ell(50, 49, 11, 9), '#c4483a'); t.inks([[(31, 50), (39, 50)], [(61, 50), (69, 50)], [(50, 33), (50, 40)], [(50, 58), (50, 67)], [(37, 38), (42, 43)], [(63, 38), (58, 43)], [(37, 62), (42, 56)], [(63, 62), (58, 56)]], 1.0, taper=False, sm=0); t.cizgi(ell(50, 49, 11, 9), 1.0); isilti(t, [(43, 41, 6), (76, 18, 5)])


@item('hl_cufflinks')
def f(t):
    for x, y, r in ((68, 34, 28), (34, 66, 31)):
        t.shape(ribbon([(x + r * .5, y + r * .5), (x + r * .95, y + r * .9)], 6, None, 0), 'altin', 1, hatch=0, hl=0, line=1.3); t.shape(ell(x + r * 1.02, y + r * .98, 9, 5.4, -45), 'hardal', 2, hatch=.4, hl=0, line=1.4); t.shape(ell(x, y, r), 'altin', r * .2, hl=r * .1); [t.shape(ell(x + r * .86 * math.cos(a), y + r * .86 * math.sin(a), r * .07), 'krem', 0, hatch=0, hl=0, line=.8) for a in np.linspace(0, 6.283, 19)[:-1]]; arma(t, x, y, r * .0142)


@item('tale_horse')
def f(t):
    t.shape(rect(6, 90, 88, 8, 2), 'kahve', 3, hl=1.4); t.shape('M82 44C92 44 98 56 94 78C90 74 86 64 80 58Z', 'koyu', 3, hl=1.2); D = 'M30 26L34 14L40 24C48 28 52 36 52 44C62 44 74 42 82 44C90 52 86 64 84 72L86 92H74L72 74C62 78 50 78 42 74L40 92H28L30 70C24 62 24 54 26 48L14 52C6 52 4 44 8 38C14 32 22 28 30 26Z'; m = t.shape(D, 'hardal', 8, hl=3.6); t.inks([[(44, 52), (60, 50), (78, 54)], [(46, 62), (62, 64), (80, 60)], [(34, 60), (33, 80)], [(79, 74), (80, 88)]], 1.1, clip=m); t.shape('M40 24C50 26 58 36 56 48C52 44 50 38 44 36C46 32 42 28 40 24Z', 'koyu', 2, hl=1); t.fill(ell(28, 37, 2), INK); t.ink([(9, 46), (14, 45)], 1.3); t.fill(ell(10, 41, 1), INK); [t.shape(poly((73, y), (85.6, y + 1), (85.8, y + 4.4), (73.2, y + 3.4)), 'bordo', 0, hatch=0, hl=0, line=1) for y in (78, 83)]


# ------------------------------------------------ yol hatıraları
@item('fe_pilot_glass')
def f(t):
    durbun(t, 'cam', 'hardal', 'krem')


@item('fe_sea_token')
def f(t):
    sikke(t, 50, 50, 46, 'krem', yazi='HOLD TALLY'); t.text('3', 50, 54, 42, 'deniz'); t.shape(ell(50, 13, 3.4), INK, 0, hatch=0, hl=0, line=1)


@item('fe_brass_bell')
def f(t):
    t.shape(ell(50, 8, 8, 8) + ell(50, 8, 4, 4), 'altin', 2, hatch=0, hl=0); t.shape(ell(50, 88, 10, 9), 'krem', 3, dark=.32, hl=0); t.inks([[(43, 86), (56, 91)], [(44, 92), (55, 85)]], 1.0); halat(t, [(50, 94), (54, 104), (48, 112)], 4); t.shape('M36 16C44 10 56 10 64 16C70 34 72 56 90 76C92 84 88 86 82 86H18C12 86 8 84 10 76C28 56 30 34 36 16Z', 'altin', 10, hl=5); t.inks([[(16, 74), (50, 79), (84, 74)], [(32, 30), (50, 33), (68, 30)]], 1.4)


@item('fe_reef_chart')
def f(t):
    with t(rot=-4):
        t.shape(rect(8, 18, 84, 66, 1), 'gok', 4, dark=.3, hl=0); t.fill('M8 18H40C34 30 18 34 8 46Z', 'kagit'); t.fill('M92 84V54C80 60 76 74 58 84Z', 'kagit'); t.inks([[(40, 18), (34, 30), (18, 35), (8, 46)], [(92, 54), (80, 60), (74, 75), (58, 84)]], 1.4, taper=False); [t.ink([(x - 4, y), (x, y - 3), (x + 4, y)], 1.0, False) for x, y in ((56, 28), (76, 34), (22, 60), (30, 72), (62, 70), (46, 40))]; [t.ink([(x - 3, y - 3), (x + 3, y + 3)], 1.6, False, sm=0) or t.ink([(x - 3, y + 3), (x + 3, y - 3)], 1.6, False, sm=0) for x, y in ((40, 52), (54, 58), (68, 46), (30, 46), (50, 30))]; O = smooth([(14, 72), (34, 62), (46, 48), (62, 52), (82, 26)], 8); [t.ink(O[i:i + 2], 2.4, False, sm=0) for i in range(0, len(O) - 2, 3)]
        [t.shape(rect(x, 12, 10, 78, 5), 'kagit', 3, dark=.36, hl=1.4) for x in (2, 88)]


@item('fe_widow_pin')
def f(t):
    with t(rot=30):
        t.shape(ribbon([(50, 40), (50, 112)], 3, lambda u: 1 - .7 * u, 0), 'celik', 0, hatch=0, hl=0, line=1.3); [t.shape(ell(50 + 26 * math.cos(a), 24 + 31 * math.sin(a), 5), 'siyah', 1.8, hatch=0, hl=.8, line=1.2) for a in np.linspace(0, 6.283, 17)[:-1]]; t.shape(ell(50, 24, 23, 28), 'acik', 4, hl=2); t.shape(ell(50, 24, 17, 22), 'siyah', 5, hl=3, light=.4); t.fill(ell(44, 14, 4, 7, 24), 'celik')


@item('fe_pearl_button')
def f(t):
    t.shape(ell(50, 50, 45), 'altin', 6, hl=3); t.shape(ell(50, 50, 37), 'krem', 5, dark=.26, hl=3); t.fill(ell(38, 36, 16, 10, -30), 'pembe', k=.35); t.fill(ell(62, 62, 16, 10, -30), 'gok', k=.4); t.cizgi(ell(50, 50, 28), 1.0); [t.shape(ell(x, y, 5), INK, 0, hatch=0, hl=0, line=1) for x in (40, 60) for y in (40, 60)]; [t.shape(ribbon([(40, y), (50, y - 3), (60, y)], 5), 'lacivert', 1, hatch=0, hl=0, line=1.2) for y in (40, 60)]


def terazi(t):
    t.shape(poly((22, 98), (30, 88), (70, 88), (78, 98)), 'kahve', 3, hl=1.4); t.shape('M46 88L47 22H53L54 88Z', 'altin', 2.4, hl=1); t.shape(ell(50, 12, 6), 'altin', 2, hatch=0, hl=1)
    with t(rot=9, cx=50, cy=22):
        t.shape('M4 22C20 14 40 20 50 18C60 20 80 14 96 22C80 24 60 26 50 26C40 26 20 24 4 22Z', 'altin', 2, hl=1)
    for x, y, d in ((5, 15, 0), (95, 30, 1)):
        t.inks([[(x, y), (x - 14, y + 40)], [(x, y), (x + 14, y + 40)], [(x, y), (x, y + 40)]], 1.0, taper=False, sm=0); d and t.shape('M86 68C84 60 92 56 98 60C104 58 108 66 104 70Z', 'altin', 2, hatch=.5, hl=1); d or t.shape(rect(-2, 42, 14, 12, 1), 'demir', 2, hatch=.5, hl=1, line=1.3); t.shape(f'M{x - 17} {y + 39}H{x + 17}C{x + 14} {y + 53} {x - 14} {y + 53} {x - 17} {y + 39}Z', 'altin', 3, hl=1.4)


@item('fe_ore_dial')
def f(t):
    terazi(t)


@item('fe_copper_tag')
def f(t):
    zincir(t, [(50, 20), (60, 4), (80, 0), (96, 14)], 'celik', 4)
    with t(rot=-7):
        t.shape(poly((28, 12), (72, 12), (86, 28), (86, 94), (14, 94), (14, 28)) + ell(50, 24, 6), 'pas', 7, hl=3); t.cizgi(rect(21, 38, 58, 50, 2), 1.1); t.text('SHIFT', 50, 46, 10, 'koyu', 'fell'); t.text('17', 50, 67, 36, 'koyu')


@item('fe_opal')
def f(t):
    t.shape('M4 78C18 66 82 66 96 78C98 90 84 98 50 98C16 98 2 90 4 78Z', 'lacivert', 5, hl=2); m = t.shape(ell(50, 50, 42, 34), 'pembe', 0, hatch=0, hl=0); R = random.Random(8); [t.fill(ell(R.uniform(12, 88), R.uniform(20, 80), R.uniform(4, 10), R.uniform(3, 7), R.uniform(0, 180)), c, 1.6, .85, m) for c in ('kiremit', 'altin', 'deniz', 'gok', 'krem', 'pas', 'cam') * 6]; t.tara(m, np.clip(gaussian_filter(1 - t._sh(m, -7, -9), 11) * 1.2 - .1, 0, 1)); t.cizgi(ell(50, 50, 42, 34), 1.7); t.fill(ell(32, 32, 9, 5, -30), 'beyaz'); isilti(t, [(78, 18, 8), (14, 22, 5)])


@item('fe_lamp_hook')
def f(t):
    t.shape(ell(48, 6, 11) + ell(48, 6, 5.6), 'demir', 2.4, hl=1); t.shape(ribbon([(48, 14), (48, 44), (66, 58), (76, 76), (64, 96), (42, 100), (24, 88), (20, 72)], 11, lambda u: 1.1 - .75 * u ** 2), 'demir', 4, hl=2); t.shape(ribbon([(20, 74), (10, 68), (14, 60), (22, 64)], 5), 'demir', 1, hatch=0, hl=0, line=1.4); t.shape(poly((22, 22), (74, 22), (80, 31), (74, 40), (22, 40), (16, 31)), 'altin', 3, hl=1.4); t.text('bring me up', 48, 31, 11, 'koyu', 'el', maxw=50); [t.ink([(41, y), (55, y - 3)], 1.6, sm=0) for y in (47, 51)]


@item('fe_pine_knife')
def f(t):
    with t(rot=-34):
        t.shape('M40 38H88C98 42 104 50 108 58C96 64 80 64 40 62Z', 'celik', 5, hl=2.4); t.shape(rect(34, 34, 8, 32, 2), 'altin', 2, hl=1); t.shape('M36 40C24 34 10 38 0 34C-10 32 -14 42 -10 50C-14 60 -6 68 4 64C14 62 24 68 36 60Z', 'kagit', 6, dark=.42, hl=2.4); t.inks([[(26, 44), (10, 46), (-4, 42)], [(24, 54), (8, 56), (-4, 58)]], 1.2); t.shape('M58 58C62 54 72 54 76 60C74 68 70 70 69 78C66 80 64 76 65 70C62 68 58 64 58 58Z', 'altin', 3, hl=1.6)


@item('fe_tin_flute')
def f(t):
    with t(rot=-40):
        t.shape(rect(-14, 41, 128, 17, 3), 'acik', 5, hl=2.6); t.shape(rect(-16, 39, 14, 21, 3), 'celik', 3, hl=1.4); [t.shape(rect(x, 39.4, 5, 20.2, 1), 'altin', 1.4, hatch=0, hl=0, line=1.2) for x in (16, 106)]; t.shape(rect(3, 44, 9, 8, 1), INK, 0, hatch=0, hl=0, line=1); [t.shape(ell(32 + i * 11, 48.6, 3.2), INK, 0, hatch=0, hl=0, line=1) for i in range(7)]


@item('fe_survey_chain')
def f(t):
    zincir(t, [(50 + 40 * math.cos(a), 34 + 20 * math.sin(a)) for a in np.linspace(0, 6.283, 20)], 'celik', 6.4, 5); zincir(t, [(50 + 38 * math.cos(a), 50 + 20 * math.sin(a)) for a in np.linspace(-.3, 3.5, 14)], 'demir', 6.4, 5); zincir(t, [(14, 56), (20, 74), (50, 82), (80, 74), (88, 90)], 'celik', 6.4, 6); t.shape(ell(92, 96, 11, 8) + ell(92, 96, 6, 4), 'altin', 2.4, hl=1); t.shape(ell(12, 48, 11, 8) + ell(12, 48, 6, 4), 'altin', 2.4, hl=1); sikke(t, 50, 80, 13, 'altin', 0); t.text('50', 50, 80.6, 11, 'koyu')


def damga(t, ust='pas'):
    t.shape('M50 4C64 4 70 14 66 26C63 36 58 40 58 50H42C42 40 37 36 34 26C30 14 36 4 50 4Z', ust, 7, hl=3); t.shape(rect(38, 48, 24, 9, 2), 'altin', 3, hl=1.4)


@item('fe_boundary_seal')
def f(t):
    damga(t); t.shape('M30 57H70L82 72V80C82 84 78 86 74 86H26C22 86 18 84 18 80V72Z', 'altin', 6, hl=2.8); t.ink([(18, 73), (82, 73)], 1.4, False); t.shape([[(76 + 20 * (1 + .10 * math.sin(a * 6)) * math.cos(a), 94 + 12 * (1 + .10 * math.sin(a * 6)) * math.sin(a)) for a in np.linspace(0, 6.283, 60)]], 'kiremit', 3, hl=1.6); t.cizgi(ell(76, 93, 13, 7), 1.1); t.ink([(68, 93), (84, 93)], 1.6, False); t.ink([(76, 88), (76, 98)], 1.6, False)


@item('fe_ivory_rook')
def f(t):
    t.shape('M24 4H36V12H44V4H56V12H64V4H76L72 30H28Z', 'krem', 4, dark=.34, hl=1.8); t.shape('M32 30H68C66 48 68 62 76 76H24C32 62 34 48 32 30Z', 'krem', 8, dark=.36, hl=3); t.shape(rect(24, 27, 52, 8, 3), 'krem', 2.4, dark=.34, hatch=.5, hl=1); t.shape('M18 76H82L88 92C88 100 12 100 12 92Z', 'krem', 5, dark=.36, hl=2); t.ink([(14, 90), (50, 94), (86, 90)], 1.2); t.shape(rect(86, 82, 14, 16, 3), 'deri', 3, hl=1.2)


@item('fe_rail_key')
def f(t):
    with t(rot=42):
        t.shape(svg('M50 -6C68 -6 76 8 70 22C66 30 58 32 57 36H43C42 32 34 30 30 22C24 8 32 -6 50 -6Z') + ell(50, 12, 9, 8), 'demir', 5, hl=2); t.shape(rect(45, 36, 10, 70, 1), 'demir', 3, hl=1.4); t.shape(rect(42, 40, 16, 7, 2), 'demir', 2, hatch=0, hl=1, line=1.4); t.shape(poly((55, 78), (78, 78), (78, 86), (70, 86), (70, 92), (78, 92), (78, 102), (55, 102)), 'demir', 3, hl=1.4); t.text('R.R.', 50, 27, 7, 'krem')
    zincir(t, [(74, 14), (90, 14), (96, 26)], 'altin', 3.4); sikke(t, 92, 44, 15, 'altin', 0); t.text('12', 92, 44.6, 13, 'koyu')


@item('fe_silver_comb')
def f(t):
    [t.shape(poly((12 + i * 6.4, 52), (16 + i * 6.4, 52), (15 + i * 6.4, 96), (13 + i * 6.4, 96)), 'acik', 0, hatch=0, hl=0, line=1.1) for i in range(12)]; t.shape('M6 56C4 28 24 8 50 8C76 8 96 28 94 56Z', 'acik', 8, hl=4); t.cizgi('M13 50C14 30 28 15 50 15C72 15 86 30 87 50Z', 1.1)
    for q in (1, -1):
        with t(sx=q):
            t.ink([(58, 42), (70, 28), (80, 38), (72, 46), (68, 38)], 1.7); t.shape(ell(74, 24, 3), 'deniz', 0, hatch=0, hl=0, line=1.1)
    t.shape(ell(50, 34, 8, 9.4), 'lacivert', 3, hl=1.6); isilti(t, [(84, 12, 7)])


@item('fe_blue_ribbon')
def f(t):
    [t.shape(poly((50 + q * 4, 54), (50 + q * 26, 50), (50 + q * 34, 104), (50 + q * 22, 95), (50 + q * 12, 106)), 'lacivert', 4, hl=1.8) for q in (-1, 1)]; [t.shape(tr('M-5.4 -24L-7 -38L0 -42L7 -38L5.4 -24Z', dx=50, dy=38, rot=i * 20, cx=0, cy=0), 'lacivert' if i % 2 else 'deniz', 2, hatch=.4, hl=0, line=1.2) for i in range(18)]; t.shape(ell(50, 38, 26), 'altin', 4, hl=2); t.shape(ell(50, 38, 20), 'krem', 2, dark=.22, hatch=.5, hl=0, line=1.3); t.text('7', 50, 40, 28, 'bordo')


@item('fe_black_lens')
def f(t):
    with t(rot=34):
        t.shape(rect(44, 70, 12, 14, 1), 'altin', 2.4, hl=1); t.shape('M43 82H57C61 94 60 106 57 114C54 118 46 118 43 114C40 106 39 94 43 82Z', 'kahve', 4, hl=2); t.shape(ell(50, 34, 38), 'altin', 6, hl=3); t.shape(ell(50, 34, 30), 'siyah', 0, hatch=0, hl=0); t.fill(ell(50, 34, 13), 'pas'); t.fill(ell(47, 36, 12.4), INK); [t.ink([(50 + 16 * math.cos(a), 34 + 16 * math.sin(a)), (50 + (24 if i % 2 else 21) * math.cos(a), 34 + (24 if i % 2 else 21) * math.sin(a))], 1.4) for i, a in enumerate(np.linspace(0, 6.283, 17)[:-1])]; [t.fill(ribbon([(50 + 16 * math.cos(a), 34 + 16 * math.sin(a)), (50 + (26 if i % 2 else 21) * math.cos(a), 34 + (26 if i % 2 else 21) * math.sin(a))], 1.6, None, 0), 'altin') for i, a in enumerate(np.linspace(0, 6.283, 17)[:-1])]


@item('fe_dry_plate')
def f(t):
    with t(rot=-6):
        t.shape(rect(2, 12, 96, 76, 2), 'kahve', 5, hl=2.4); m = t.shape(rect(11, 21, 78, 58, 1), 'siyah', 0, hatch=0, hl=0, line=1.4); t.fill(poly((11, 79), (11, 62), (32, 32), (46, 56), (62, 28), (89, 66), (89, 79)), 'acik', clip=m); t.fill(poly((32, 32), (38, 43), (32, 46), (26, 41)), 'demir', clip=m); t.fill(poly((62, 28), (70, 40), (63, 45), (56, 40)), 'demir', clip=m); t.fill(ell(78, 31, 5), INK, clip=m); [t.ink([(16 + i * 8, 79), (17 + i * 8, 70)], 1.3, clip=m) for i in range(9)]; t.fill(poly((14, 24), (36, 24), (18, 48), (14, 48)), 'beyaz', k=.28, clip=m); t.cizgi(rect(11, 21, 78, 58, 1), 1.4); [t.shape(poly((x, y), (x + 9 * a, y), (x, y + 9 * b)), 'altin', 0, hatch=0, hl=0, line=1.2) for x, y, a, b in ((2, 12, 1, 1), (98, 12, -1, 1), (2, 88, 1, -1), (98, 88, -1, -1))]


@item('fe_deputy_star')
def f(t):
    P = []
    for i in range(10):
        a = i * math.pi / 5; r = 46 if i % 2 == 0 else 21
        P += [(50 + r * .72 * math.sin(a - .09), 52 - r * .72 * math.cos(a - .09)), (50 + r * .76 * math.sin(a + .12), 52 - r * .76 * math.cos(a + .12))] if i == 4 else [(50 + r * math.sin(a), 52 - r * math.cos(a))]
    [t.shape(ell(50 + 47 * math.sin(i * math.pi / 5), 52 - 47 * math.cos(i * math.pi / 5), 5.6), 'acik', 2, hatch=0, hl=1, line=1.4) for i in (0, 2, 6, 8)]; t.shape([P + [P[0]]], 'acik', 7, hl=3); t.cizgi(ell(50, 52, 20), 1.3); t.text('DEPUTY', 50, 49, 9, 'bordo', maxw=34); t.text('No. 9', 50, 59, 7, INK, 'serif')


@item('fe_bail_receipt')
def f(t):
    with t(rot=6):
        kagit(t); t.text('BAIL', 50, 20, 15, INK); t.text('$250', 50, 36, 16, 'bordo', 'daktilo'); satir(t, 26, 50, 46, 3); t.fill('M58 66C64 58 76 60 78 70C84 78 78 90 68 88C58 90 52 78 58 66Z', 'lacivert'); t.fill(ell(80, 60, 2.4), 'lacivert'); t.ink([(24, 84), (30, 76), (36, 86), (42, 78), (50, 84)], 1.6)


def zar(t, x, y, s):
    with t(dx=x - 50, dy=y - 50, s=s):
        t.shape(poly((50, 6), (92, 26), (50, 48), (8, 26)), 'beyaz', 0, hatch=0, hl=0); t.shape(poly((8, 26), (50, 48), (50, 98), (8, 74)), 'krem', 3, dark=.25, hatch=.5, hl=0); t.shape(poly((92, 26), (92, 74), (50, 98), (50, 48)), 'kagit', 6, dark=.36, hl=0); [t.fill(ell(a, b, 5, 3), INK) for a, b in ((50, 27), (30, 26), (70, 26), (50, 16), (50, 38))]; [t.fill(ell(a, b, 3.6, 5), INK) for a, b in ((17, 40), (29, 62), (41, 84), (17, 66), (41, 58))]; [t.fill(ell(a, b, 3.6, 5), INK) for a, b in ((60, 62), (71, 62), (82, 60))]


@item('fe_bone_die')
def f(t):
    zar(t, 50, 50, 1)


@item('fe_red_chip')
def f(t):
    def pul(x, y, r):
        t.shape(ell(x, y, r), 'kiremit', r * .2, hl=0); [t.fill(tr(poly((-r * .14, -r * .97), (r * .14, -r * .97), (r * .11, -r * .74), (-r * .11, -r * .74)), dx=x, dy=y, rot=i * 45, cx=0, cy=0), 'krem') for i in range(8)]; t.cizgi(ell(x, y, r), 1.5); t.shape(ell(x, y, r * .66), 'krem', 0, hatch=0, hl=0, line=1.3)
    for i in range(4):
        y = 92 - i * 9; t.shape(f'M44 {y}V{y + 6}C44 {y + 18} 100 {y + 18} 100 {y + 6}V{y}Z', 'kiremit', 3, hl=0); t.shape(ell(72, y, 28, 10), 'kiremit', 0, hatch=0, hl=0); [t.fill(rect(50 + j * 14, y + 8 + (4 if 0 < j < 3 else 0) * .5, 6, 5), 'krem') for j in range(4)]
    pul(38, 44, 36); t.text('$5', 38, 46, 25, 'bordo')


@item('fe_bronze_spur')
def f(t):
    t.shape(ribbon([(6, 8), (4, 36), (22, 58), (50, 64), (78, 58), (96, 36), (94, 8)], 11), 'pas', 4, hl=2.4); [t.shape(ell(x, 8, 7, 8), 'pas', 2.4, hatch=.5, hl=1.2) for x in (6, 94)]; t.shape(ribbon([(50, 62), (52, 78), (50, 88)], 9), 'pas', 3, hl=1.4); sikke(t, 50, 98, 18, 'acik'); yildiz(t, 50, 98, 10, 'celik', 0, 1); t.shape(ribbon([(8, 12), (30, -4), (70, -4), (92, 12)], 6), 'deri', 1.6, hatch=.5, hl=1, line=1.3); t.shape(rect(44, -10, 12, 11, 2) + rect(47, -7, 6, 5, 1), 'altin', 1, hatch=0, hl=0, line=1.3)


@item('fe_race_card')
def f(t):
    with t(rot=-6):
        kagit(t, c='altin'); t.text('RACE DAY', 50, 19, 14, 'bordo', maxw=58); t.shape('M24 62C28 48 36 42 46 40L56 28L58 22L62 26L70 30L76 38L72 42L66 40C64 50 70 56 78 62L74 66L62 58L44 58L32 68Z', 'koyu', 2, hatch=.4, hl=1); t.shape('M44 40C42 30 50 24 56 28L52 40Z', 'kiremit', 1.4, hatch=0, hl=0, line=1.2); t.fill(ell(53, 23, 4), 'krem'); t.ink([(20, 72), (80, 70)], 1.2, False); t.text('WIN 3', 50, 81, 15, INK, 'daktilo'); t.ink([(32, 84), (68, 77)], 2.2, False, sm=0)


@item('fe_med_case')
def f(t):
    t.shape(poly((8, 46), (18, 4), (92, 4), (86, 46)), 'kahve', 5, hl=2); t.shape(poly((16, 42), (24, 10), (85, 10), (79, 42)), 'bordo', 3, hatch=.7, hl=0, line=1.3); t.shape(poly((8, 46), (86, 46), (96, 62), (4, 62)), 'bordo', 0, hatch=0, hl=0); t.shape(ribbon([(14, 55), (66, 53)], 3.4, None, 0), 'acik', 0, hatch=0, hl=0, line=1.2); t.shape(poly((66, 50), (86, 51), (68, 57)), 'acik', 0, hatch=0, hl=0, line=1.2); t.shape('M4 62H96V88C96 94 92 96 88 96H12C8 96 4 94 4 88Z', 'kahve', 7, hl=3); t.shape(rect(34, 66, 32, 22, 1), 'krem', 0, hatch=0, hl=0, line=1.3); t.fill(rect(47, 69, 6, 16), 'kiremit'); t.fill(rect(42, 74, 16, 6), 'kiremit'); [t.shape(rect(x, 58, 9, 13, 1), 'altin', 2, hatch=0, hl=.8, line=1.3) for x in (15, 76)]


@item('fe_glass_eye')
def f(t):
    t.shape('M6 72C20 62 80 62 94 72C98 86 82 98 50 98C18 98 2 86 6 72Z', 'bordo', 6, hl=2.4); m = t.shape(ell(50, 46, 42), 'beyaz', 9, dark=.28, hl=0); [t.ink(q, 1.1, clip=m) for q in ([(12, 36), (22, 40), (28, 48)], [(14, 60), (24, 58), (30, 62)], [(86, 34), (78, 40), (74, 38)], [(84, 64), (76, 60)])]; t.shape(ell(50, 48, 21), 'deniz', 4, hatch=.5, hl=0, line=1.6); [t.ink([(50 + 9 * math.cos(a), 48 + 9 * math.sin(a)), (50 + 19 * math.cos(a), 48 + 19 * math.sin(a))], 1.0, sm=0) for a in np.linspace(0, 6.283, 21)]; t.shape(ell(50, 48, 9), INK, 0, hatch=0, hl=0, line=1); t.fill(ell(42, 38, 6, 4.6, -30), 'beyaz')


@item('fe_ivory_pick')
def f(t):
    with t(rot=16):
        t.shape('M50 98C38 90 10 48 8 26C8 8 30 2 50 2C70 2 92 8 92 26C90 48 62 90 50 98Z', 'krem', 8, dark=.36, hl=4); t.fill('M20 32C30 20 38 20 44 32C46 26 54 26 56 32C62 20 72 20 80 30C70 30 62 36 58 44C56 56 52 62 44 66C46 58 44 50 42 44C38 36 30 32 20 32Z', 'koyu'); t.fill(ell(53, 30, 3.4), 'koyu')


@item('fe_music_roll')
def f(t):
    t.shape('M16 34H84L90 92C76 100 62 88 48 96C36 102 24 92 10 96Z', 'krem', 5, dark=.3, hl=0); R = random.Random(3); m = t.maske('M16 38H84L89 90C76 96 62 86 48 93C36 98 24 90 12 92Z'); [t.fill(rect(20 + R.randrange(13) * 5, R.uniform(44, 88), 2.4, R.uniform(3, 9), 1), 'koyu', clip=m) for _ in range(54)]; t.shape(rect(12, 12, 76, 28, 4), 'kagit', 7, dark=.4, hl=2.4); [t.fill(rect(18 + i * 7, 16 + (i * 7) % 14, 2.4, 6, 1), 'koyu') for i in range(10)]; [t.shape(rect(x, 6, 10, 40, 3), 'kahve', 4, hl=1.6) for x in (6, 84)]; [t.shape(rect(x, 20, 9, 12, 2), 'altin', 2, hatch=0, hl=1, line=1.3) for x in (-3, 94)]


@item('fe_river_coin')
def f(t):
    def vapur(t, x, y, r):
        t.fill(poly((x - 26, y + 8), (x + 26, y + 8), (x + 20, y + 18), (x - 20, y + 18)), 'koyu'); t.fill(rect(x - 18, y, 34, 7), 'koyu'); t.fill(rect(x - 12, y - 7, 22, 6), 'koyu'); [t.fill(rect(x + a, y - 21, 4, 13), 'koyu') for a in (-8, 3)]; t.shape(ell(x + 20, y + 8, 8), 'altin', 0, hatch=0, hl=0, line=2); [t.ink([(x + 20 - 7 * math.cos(a), y + 8 - 7 * math.sin(a)), (x + 20 + 7 * math.cos(a), y + 8 + 7 * math.sin(a))], 1.2, False, sm=0) for a in (0, .8, 1.6, 2.4)]; t.ink([(x - 28, y + 23), (x - 14, y + 20), (x, y + 23), (x + 14, y + 20), (x + 28, y + 23)], 1.7, False)
    sikke(t, 50, 50, 46, 'altin', ic=lambda t, x, y, r: vapur(t, x, y + 6, r), yazi='RIVER PACKET')


@item('fe_ferry_stamp')
def f(t):
    damga(t, 'deri'); t.shape(rect(14, 56, 72, 16, 2), 'deri', 4, hl=2); t.shape(rect(18, 71, 64, 8, 1), 'bordo', 2, hatch=0, hl=0)
    with t(rot=-4):
        t.shape(rect(8, 84, 84, 22, 1), 'krem', 2, dark=.25, hatch=0, hl=0, line=1.3); t.text('LAST FERRY', 50, 95, 11, 'mor', maxw=72)


@item('fe_doll')
def f(t):
    [t.shape(ribbon([(50 + q * 8, 82), (50 + q * 10, 100)], 9), 'krem', 2, dark=.3, hatch=.5, hl=0, line=1.4) for q in (-1, 1)]; [t.shape(ell(50 + q * 12, 103, 8, 5.4), 'koyu', 1.6, hatch=0, hl=.8) for q in (-1, 1)]; [t.shape(ribbon([(50 + q * 12, 50), (50 + q * 26, 60), (50 + q * 32, 72)], 9), 'gok', 2.4, hatch=.5, hl=1, line=1.4) for q in (-1, 1)]; [t.shape(ell(50 + q * 33, 75, 5), 'ten', 1.4, hatch=0, hl=0, line=1.3) for q in (-1, 1)]; m = t.shape('M38 46H62L78 86C62 92 38 92 22 86Z', 'gok', 6, hl=0); [t.fill(ribbon([(50 + i * 3.4, 46), (50 + i * 8, 92)], 2, None, 0), 'krem', clip=m) for i in range(-3, 4)]; t.shape('M42 50H58L64 80H36Z', 'krem', 2, dark=.25, hatch=.4, hl=0, line=1.3)
    t.shape('M22 30C20 8 34 0 50 0C66 0 80 8 78 30C84 40 82 50 76 54C70 50 72 44 70 38H30C28 44 30 50 24 54C18 50 16 40 22 30Z', 'pas', 5, hl=2.4); t.shape(ell(50, 27, 21, 20), 'ten', 4, dark=.35, hl=0); t.shape('M28 24C30 12 40 8 50 10C62 8 70 14 72 24C62 24 54 20 50 14C46 20 38 24 28 24Z', 'pas', 2, hl=1); [t.fill(ell(50 + q * 8, 28, 2.6), INK) for q in (-1, 1)]; [t.fill(ell(50 + q * 13, 35, 3.4, 2.4), 'pembe') for q in (-1, 1)]; t.ink([(44, 37), (50, 40), (56, 37)], 1.5); [t.shape(poly((50 + q * 27, 47), (50 + q * 36, 42), (50 + q * 36, 53)), 'bordo', 0, hatch=0, hl=0, line=1.2) for q in (-1, 1)]


@item('fe_wire_reel')
def f(t):
    t.shape(ell(74, 50, 20, 40), 'kahve', 5, hl=2); t.shape('M26 26H74V74H26Z', 'acik', 6, hl=0); [t.ink([(28 + i * 4.2, 27), (30 + i * 4.2, 50), (28 + i * 4.2, 73)], 1.2, False) for i in range(12)]; t.shape(ell(26, 50, 20, 40), 'deri', 6, hl=3); t.cizgi(ell(26, 50, 14, 30), 1.1); t.shape(ell(26, 50, 6, 9), INK, 0, hatch=0, hl=0); t.ink([(70, 72), (84, 92), (98, 88), (96, 74), (86, 80), (92, 98), (106, 100)], 2.0)


@item('fe_loom_shuttle')
def f(t):
    with t(rot=-28):
        t.shape('M-16 50C6 28 30 26 50 26C70 26 94 28 116 50C94 72 70 74 50 74C30 74 6 72 -16 50Z', 'pas', 9, hl=4); [t.shape(poly((x, 45), (x + d, 50), (x, 55)), 'acik', 0, hatch=0, hl=0, line=1.3) for x, d in ((-8, -14), (108, 14))]; t.shape('M18 50C22 38 34 36 50 36C66 36 78 38 82 50C78 62 66 64 50 64C34 64 22 62 18 50Z', 'koyu', 0, hatch=0, hl=0); m = t.shape('M22 50C32 40 68 40 78 50C68 60 32 60 22 50Z', 'kiremit', 3, hatch=.5, hl=1.4, line=1.3); [t.ink([(28 + i * 5, 43), (31 + i * 5, 57)], 1.0, clip=m) for i in range(10)]; t.inks([[(4, 46), (12, 40)], [(90, 42), (98, 46)]], 1.1)
    t.ink([(62, 50), (76, 60), (72, 78), (86, 88), (100, 82)], 1.8)


@item('fe_bone_whistle')
def f(t):
    t.ink([(20, 72), (14, 88), (22, 98)], 2.0); yaprak(t, 22, 94, 24, 9, 60, 'krem'); yaprak(t, 20, 94, 22, 8, 96, 'pas'); [t.shape(ell(x, y, 3), c, 0, hatch=0, hl=0, line=1.1) for x, y, c in ((16, 82, 'deniz'), (16, 89, 'kiremit'))]
    with t(rot=-40):
        t.shape('M-12 38C-4 34 4 40 12 41H88C96 40 104 34 112 38C116 46 116 56 112 62C104 66 96 60 88 59H12C4 60 -4 66 -12 62C-16 56 -16 46 -12 38Z', 'krem', 6, dark=.36, hl=2.6); [t.shape(ell(x, 48, 3.6), INK, 0, hatch=0, hl=0, line=1) for x in (44, 58, 72)]; t.shape(rect(20, 44, 9, 7, 1), INK, 0, hatch=0, hl=0, line=1); [t.shape(rect(x, 40, 4, 20, 1), 'kiremit', 0, hatch=0, hl=0, line=1.1) for x in (8, 13, 84, 89)]


@item('fe_falcon_hood')
def f(t):
    [yaprak(t, 50, 22, 32, 10, a, c, sh=2) for a, c in ((-116, 'kiremit'), (-64, 'deniz'), (-90, 'krem'))]; t.shape('M14 72C8 40 26 20 50 20C74 20 92 40 86 72C82 88 66 94 50 94C34 94 18 88 14 72Z', 'pas', 10, hl=5); t.inks([[(50, 22), (50, 56)], [(24, 34), (38, 50)], [(76, 34), (62, 50)]], 1.4); [t.shape(ell(50 + q * 24, 54, 13, 14), 'kahve', 4, hl=2) for q in (-1, 1)]; [t.cizgi(ell(50 + q * 24, 54, 8.4, 9), 1.0) for q in (-1, 1)]; t.shape('M42 66C46 60 54 60 58 66C58 74 54 80 50 82C46 80 42 74 42 66Z', INK, 0, hatch=0, hl=0, line=1.4); t.shape(ribbon([(14, 78), (50, 96), (86, 78)], 7), 'kahve', 2, hatch=.5, hl=1, line=1.4); t.ink([(22, 88), (14, 104)], 3.0); t.ink([(78, 88), (86, 104)], 3.0); t.shape(ell(50, 20, 5.4), 'altin', 1.6, hatch=0, hl=.8)


@item('fe_chime')
def f(t):
    t.inks([[(50, -6), (18, 14)], [(50, -6), (82, 14)]], 1.4, taper=False, sm=0); t.shape(ell(50, -8, 5) + ell(50, -8, 2.4), 'altin', 1, hatch=0, hl=0, line=1.3); t.shape('M10 14H90V22C90 28 10 28 10 22Z', 'kahve', 3, hl=1.6); t.ink([(50, 26), (50, 92)], 1.1, False); t.shape(ell(50, 52, 9, 6), 'kahve', 2, hatch=.4, hl=1); t.shape('M50 84C60 90 58 104 50 112C42 104 40 90 50 84Z', 'altin', 2.4, hatch=.5, hl=1.2); [(t.ink([(x, 26), (x, 36)], 1.0, False), t.shape(rect(x - 5, 34, 10, h, 2), c, 3, hl=1.6)) for x, h, c in ((18, 46, 'celik'), (35, 60, 'pas'), (66, 54, 'celik'), (83, 40, 'demir'))]


@item('fe_bell_mold')
def f(t):
    t.shape(poly((6, 16), (22, 4), (96, 4), (84, 16)), 'kagit', 0, hatch=0, hl=0); t.shape(poly((84, 16), (96, 4), (96, 84), (84, 98)), 'deri', 3, dark=.45, hl=0); t.shape(rect(6, 16, 78, 82, 1), 'hardal', 7, dark=.42, hl=2.6); m = t.shape('M41 16H50V26C60 30 60 46 63 58C66 70 74 74 74 82H17C17 74 25 70 28 58C31 46 31 30 41 26Z', 'kahve', 0, hatch=0, hl=0, line=1.7); t.tara(m, np.clip(gaussian_filter(1 - t._sh(m, 4, 5), 9) * 1.4 - .1, 0, 1)); t.text('SNEVETS', 45.4, 64, 7, 'hardal', 'kalin', maxw=30); [t.fill(ell(x, y, 1), 'kahve') for x, y in ((14, 30), (72, 34), (20, 90), (68, 92), (78, 60), (12, 56))]
