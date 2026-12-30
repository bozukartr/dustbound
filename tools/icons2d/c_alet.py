"""Aletler, at takımı, belgeler, mermi kutuları"""
from firca import *
from c_sise import yaprak, etiket
from c_silah import halat


def sap(t, P, w=8, c='deri', prof=None):
    P = P if len(P) > 2 else [P[0], ((P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2), P[1]]; t.shape(ribbon(P, w, prof), c, 3, hl=1.5); O = smooth(P, 6); t.ink([(x - 1, y) for x, y in O[2:-2]], .8)


@item('axe')
def f(t):
    with t(rot=32):
        sap(t, [(50, 104), (49, 80), (52, 50), (50, 6)], 9, 'deri', lambda u: 1.35 - .5 * min(1, u * 4)); t.shape('M42 10H58C70 6 82 2 92 -4C102 10 102 34 92 46C82 38 70 34 58 34H42C38 28 38 16 42 10Z', 'celik', 7, hl=3); t.shape('M84 0L92 -4C102 10 102 34 92 46L85 41C92 30 92 14 84 0Z', 'beyaz', 3, dark=.25, hatch=0, hl=0, line=1.3); t.inks([[(60, 14), (72, 11)], [(60, 30), (70, 32)]], 1.1); [t.shape(ribbon([(43, y), (59, y + 2)], 4), 'kahve', .8, hatch=0, hl=0, line=1.1) for y in (76, 81, 86)]


@item('pickaxe')
def f(t):
    with t(rot=34):
        sap(t, [(50, 104), (50, 60), (50, 8)], 9); t.shape('M-8 34C14 10 34 4 50 4C66 4 86 10 108 34C94 26 74 20 50 20C26 20 6 26 -8 34Z', 'celik', 5, hl=2.2); t.shape(rect(41, 2, 18, 22, 2), 'demir', 3, hl=1.4); t.shape(rect(45, -3, 10, 7, 1), 'deri', 1, hatch=0, hl=0, line=1.2); t.inks([[(20, 14), (34, 10)], [(68, 10), (84, 16)]], 1.1)


@item('shovel')
def f(t):
    with t(rot=-36):
        sap(t, [(50, 66), (50, 10)], 7); t.shape('M34 -4H66C70 -4 70 6 66 6H57L55 14H45L43 6H34C30 6 30 -4 34 -4Z', 'pas', 3, hl=1.4); t.shape('M45 46H55V66H45Z', 'demir', 2, hl=1); t.shape('M28 62C40 58 60 58 72 62C74 80 68 98 50 110C32 98 26 80 28 62Z', 'celik', 8, hl=4); t.ink([(50, 66), (50, 84)], 2.2); t.ink([(34, 70), (36, 86), (44, 98)], 1.0); t.shape('M36 96C44 92 58 94 64 96C60 104 54 108 50 110C46 108 40 104 36 96Z', 'kahve', 2, hatch=.6, hl=0, line=1.2)


@item('firewood')
def f(t):
    def odun(x, y, r=15, L=44):
        t.shape(ribbon([(x, y), (x + L, y - L * .34)], r * 2, None, 0), 'kahve', 7, hl=2.4); t.inks([[(x + 12, y - r * .7 - 4), (x + L - 4, y - r * .7 - L * .32)], [(x + 14, y - 2), (x + L - 6, y - L * .30)], [(x + 14, y + r * .55 - 3), (x + L - 2, y + r * .5 - L * .32)]], 1.2); t.shape(ell(x, y, r * .86, r, 16), 'krem', 2.4, dark=.3, hl=0); [t.cizgi(ell(x, y, r * .86 * k, r * k, 16), .9) for k in (.66, .36)]; t.ink([(x, y), (x + r * .6, y - r * .5)], 1.0)
    odun(20, 78); odun(50, 86); odun(38, 52)


@item('bedroll')
def f(t):
    t.shape('M22 30H78C90 30 96 42 96 56C96 70 90 82 78 82H22Z', 'bordo', 9, hl=4); [t.fill(f'M{x} 30H{x + 5}C{x + 9} 46 {x + 9} 66 {x + 5} 82H{x}C{x + 4} 66 {x + 4} 46 {x} 30Z', 'hardal') for x in (36, 74)]; t.shape(ell(22, 56, 18, 26), 'kiremit', 4, hl=0); O = [(22 + (1 - i / 60) * 14 * math.cos(i * .32), 56 + (1 - i / 60) * 21 * math.sin(i * .32)) for i in range(56)]; t.ink(O, 1.5, False, sm=0)
    for x in (48, 66):
        t.shape(f'M{x} 28.5H{x + 6}C{x + 11} 46 {x + 11} 66 {x + 6} 83.5H{x}C{x + 5} 66 {x + 5} 46 {x} 28.5Z', 'deri', 1.6, hatch=0, hl=0, line=1.3); t.shape(rect(x + 2, 50, 10, 11, 1), 'altin', 1.2, hatch=0, hl=0, line=1.2); t.fill(rect(x + 5, 53, 4, 5), 'deri')
    t.cizgi(ribbon([(51, 28), (54, 16), (66, 16), (69, 28)], .1), 6); t.shape(ribbon([(51, 29), (54, 16), (66, 16), (69, 29)], 4.6), 'deri', 1, hatch=0, hl=.8, line=0)


@item('fishing_rod')
def f(t):
    t.shape(ribbon([(8, 98), (40, 56), (84, 4)], 5, lambda u: 1.3 - u), 'hardal', 1.4, hatch=0, hl=.8); t.shape(ribbon([(6, 100), (26, 75)], 9), 'deri', 2.4, hl=1.2); [t.shape(ribbon([(x - 3, y - 2.6), (x + 3, y + 2.6)], 3), 'bordo', .4, hatch=0, hl=0, line=1) for x, y in ((44, 51.4), (58, 34.6), (71, 19))]; t.shape(ell(42, 72, 12), 'altin', 4, hl=2); t.shape(ell(42, 72, 6), 'pas', 1.6, hatch=0, hl=0, line=1.2); t.ink([(42, 72), (52, 82)], 2.2); t.shape(ell(54, 84, 3.4), 'koyu', 1, hatch=0, hl=0, line=1.1)
    t.ink([(84, 4), (92, 24), (90, 50)], 1.2, False); t.shape(ell(90, 56, 6.4, 7.6), 'krem', 2, dark=.3, hatch=0, hl=0); t.fill([[(90 + 6.2 * math.cos(a), 56 + 7.4 * math.sin(a)) for a in np.linspace(math.pi, 2 * math.pi, 20)] + [(83.8, 56)]], 'kiremit'); t.cizgi(ell(90, 56, 6.4, 7.6), 1.4); t.ink([(90, 64), (90, 78), (86, 86), (79, 82), (80, 76)], 2.0)


@item('gold_pan')
def f(t):
    t.shape(ell(50, 58, 46, 32), 'demir', 7, hl=3); t.shape(ell(50, 54, 37, 23), 'celik', 0, hatch=.0, hl=0, line=1.4); m = t.maske(ell(50, 54, 37, 23)); t.tara(m * (1 - t.maske(ell(54, 58, 37, 23))), .8 + 0 * t.xx); t.shape('M20 58C30 48 44 52 56 50C68 48 80 52 84 58C80 72 64 77 50 77C34 77 22 70 20 58Z', 'deri', 3, hl=0, line=1.3); R = random.Random(4); [t.shape(ell(x, y, r, r * .8), 'altin', r * .35, hatch=0, hl=r * .2, line=1.1) for x, y, r in ((36, 62, 5), (52, 58, 6.4), (66, 64, 4.4), (46, 70, 3.6), (74, 58, 3), (58, 70, 3))]; [t.fill(ell(R.uniform(26, 78), R.uniform(56, 72), 1.1), 'altin') for _ in range(14)]
    [t.fill(poly((x, y - r), (x + r * .25, y - r * .25), (x + r, y), (x + r * .25, y + r * .25), (x, y + r), (x - r * .25, y + r * .25), (x - r, y), (x - r * .25, y - r * .25)), 'beyaz') for x, y, r in ((55, 53, 7), (34, 58, 4.4))]


@item('canteen')
def f(t):
    t.cizgi('M20 44C-2 10 30 -8 50 -8C70 -8 102 10 80 44', 6.5); t.shape(ribbon([(20, 44), (10, 20), (26, -2), (50, -8), (74, -2), (90, 20), (80, 44)], 4.8), 'deri', 1, hatch=0, hl=.8, line=0); t.shape(rect(41, 4, 18, 17, 2), 'celik', 3, hl=1.4); t.shape(rect(43, -2, 14, 9, 2), 'deri', 2, hl=1); t.shape(ell(50, 58, 41), 'zeytin', 10, hl=5); t.cizgi(ell(50, 58, 33), 1.0); t.shape(ell(50, 58, 19), 'krem', 0, hatch=0, hl=0, line=1.3); yildiz(t, 50, 58, 15, 'kiremit'); [t.shape(rect(x, 34, 9, 15, 2), 'deri', 2, hatch=0, hl=1, line=1.2) for x in (9, 82)]


def yildiz(t, x, y, r, c, sh=2, line=1.3, ic=.42):
    t.shape([[(x + (r if i % 2 == 0 else r * ic) * math.sin(i * math.pi / 5), y - (r if i % 2 == 0 else r * ic) * math.cos(i * math.pi / 5)) for i in range(11)]], c, sh, hatch=.5 if sh else 0, hl=0, line=line)


@item('lantern')
def f(t):
    t.cizgi('M26 30C22 -6 78 -6 74 30', 3); [t.shape(ribbon([(x, 32), (x + d, 56), (x, 82)], 4.4), 'demir', 1, hatch=0, hl=0, line=1.3) for x, d in ((23, -6), (77, 6))]; t.shape('M36 34H64C76 46 76 66 64 80H36C24 66 24 46 36 34Z', 'altin', 5, dark=.3, hl=0); t.fill('M39 38H61C69 48 69 64 61 76H39C31 64 31 48 39 38Z', '#f3d27a'); t.shape('M50 40C60 52 62 62 58 70C54 76 46 76 42 70C38 62 44 58 50 40Z', 'pas', 0, hatch=0, hl=0, line=1.3); t.fill('M50 54C55 62 56 68 50 72C44 68 46 62 50 54Z', 'krem'); t.ink([(33, 46), (30, 58), (34, 70)], 1.8)
    t.shape('M32 22H68L72 36H28Z', 'demir', 3, hl=1.6); t.shape('M40 10H60L64 22H36Z', 'demir', 3, hl=1.4); [t.fill(rect(42 + i * 7, 13, 3.4, 6, 1), INK) for i in range(3)]; t.shape('M30 78H70L76 90C76 98 24 98 24 90Z', 'demir', 5, hl=2.4); t.shape(ell(70, 88, 5, 4), 'altin', 1.4, hatch=0, hl=0, line=1.2)


@item('gd_hay')
def f(t):
    with t(s=.62, dx=-20, dy=22):
        balya(t)
    with t(s=.62, dx=30, dy=20):
        balya(t)
    with t(s=.62, dx=4, dy=-16):
        balya(t)


@item('hay')
def f(t):
    balya(t)


def balya(t):
    R = random.Random(5); m = t.shape('M4 44L62 32L96 46V80L40 96L4 80Z', 'hardal', 0, hatch=0, hl=0); t.fill('M4 44L62 32L96 46L40 58Z', mix('altin', 'krem', .25)); t.fill('M40 58L96 46V80L40 96Z', mix('hardal', 'koyu', .30)); t.strokes([(R.uniform(4, 40), R.uniform(46, 94), R.uniform(-10, 24), R.uniform(8, 16), R.uniform(-1, 1)) for _ in range(46)], INK, 1.0, m, True); t.strokes([(R.uniform(40, 94), R.uniform(46, 94), R.uniform(-30, 0), R.uniform(8, 16), R.uniform(-1, 1)) for _ in range(70)], INK, 1.1, m, True); t.strokes([(R.uniform(10, 90), R.uniform(33, 56), R.uniform(-14, 10), R.uniform(8, 16), R.uniform(-1, 1)) for _ in range(40)], 'kahve', .9, m); t.inks([[(4, 44), (40, 58), (96, 46)], [(40, 58), (40, 96)]], 1.7, taper=False, sm=0)
    for a, b, c, d in (((22, 40), (58, 53.6), (58, 91), 0), ((44, 35.6), (78, 49.6), (78, 85), 0)):
        t.shape(ribbon([a, b], 4, None, 0), 'krem', 0, hatch=0, hl=0, line=1.1); t.shape(ribbon([b, c], 4, None, 0), 'krem', 0, hatch=0, hl=0, line=1.1)
    t.strokes([(x, y, a, R.uniform(8, 14), 1) for x, y, a in ((10, 44, 230), (30, 38, 260), (56, 32, 280), (80, 38, 300), (95, 50, 340), (95, 70, 20), (70, 88, 70), (44, 95, 100), (20, 88, 120), (4, 60, 180), (5, 74, 160))], INK, 1.6, None, True)


@item('horse_brush')
def f(t):
    [t.shape(ribbon([(14 + i * 5.2, 56), (13 + i * 5.4 - 1, 72), (12 + i * 5.5, 88 + (i % 3) * 2)], 5.2, lambda u: 1.05 - .5 * u), 'hardal' if i % 2 else 'krem', 0, hatch=0, hl=0, line=1.0) for i in range(15)]; t.shape('M6 46C6 34 20 30 50 30C80 30 94 34 94 46C94 58 88 64 78 64H22C12 64 6 58 6 46Z', 'pas', 9, hl=4); t.inks([[(16, 44), (36, 40), (62, 41)], [(20, 54), (44, 51), (78, 53)]], 1.1); t.shape('M20 38C24 14 76 14 80 38L70 40C66 26 34 26 30 40Z', 'kahve', 3, hl=1.8); [t.shape(ell(x, 39, 2.6), 'altin', .8, hatch=0, hl=0, line=1.1) for x in (25, 75)]


@item('horseshoe')
def f(t):
    with t(rot=-14):
        D = 'M20 92L36 88C24 66 26 34 50 34C74 34 76 66 64 88L80 92C100 58 92 6 50 6C8 6 0 58 20 92Z'; t.shape(D, 'celik', 7, hl=3.4); t.cizgi(ribbon([(20, 84), (12, 50), (24, 24), (50, 16), (76, 24), (88, 50), (80, 84)], .1), 1.2); [t.shape(tr(rect(-2.4, -3.4, 4.8, 6.8, .6), dx=x, dy=y, rot=r, cx=0, cy=0), INK, 0, hatch=0, hl=0, line=.6) for x, y, r in ((21, 68, -14), (18, 50, 0), (25, 33, 30), (75, 33, -30), (82, 50, 0), (79, 68, 14))]
    [(t.ink([(x, y), (x + 5, y + 16)], 2.6, sm=0), t.shape(ell(x, y, 3.6, 2.4), 'demir', 0, hatch=0, hl=0, line=1)) for x, y in ((46, 60), (56, 66))]


@item('stakes')
def f(t):
    for x, r, h in ((24, -6, 0), (66, 7, 6)):
        with t(rot=r, cx=x, cy=60):
            t.shape(f'M{x - 6} {14 + h}H{x + 6}V86L{x} 102L{x - 6} 86Z', 'deri', 4, hl=1.8); t.inks([[(x - 2, 26 + h), (x - 1, 52), (x - 3, 78)], [(x + 3, 40), (x + 2, 66)]], 1.0); t.shape(ell(x, 14 + h, 7, 3), 'krem', 0, hatch=0, hl=0, line=1.2); t.shape(f'M{x + 5} {20 + h}C{x + 14} {14 + h} {x + 20} {26 + h} {x + 32} {20 + h}L{x + 26} {31 + h}L{x + 33} {41 + h}C{x + 22} {46 + h} {x + 14} {36 + h} {x + 5} {42 + h}Z', 'kiremit', 3, hl=1.6)
    halat(t, [(20, 62), (44, 74), (72, 64)], 3.6); 


@item('binoculars')
def f(t):
    t.cizgi('M14 40C-10 70 20 104 50 100C80 104 110 70 86 40', 4.4); t.shape(ribbon([(14, 40), (-1, 62), (12, 92), (50, 100), (88, 92), (101, 62), (86, 40)], 2.8), 'deri', .6, hatch=0, hl=0, line=0)
    for q in (1, -1):
        with t(sx=q):
            t.shape('M12 34H40L44 66H8Z', 'siyah', 7, hl=3, light=.35); t.shape(rect(15, 14, 22, 22, 3), 'demir', 4, hl=1.8); t.shape(rect(13, 6, 26, 10, 3), 'siyah', 2, hl=1.2); t.shape(rect(5, 62, 42, 9, 3), 'altin', 2.4, hl=1.2); t.shape(ell(26, 76, 21, 13), 'altin', 2, hatch=0, hl=0); t.shape(ell(26, 77, 16, 9.4), 'deniz', 3, hl=0, line=1.3); t.fill(ell(20, 73.6, 6, 2.6, -14), 'gok')
    t.shape(rect(42, 26, 16, 8, 2), 'altin', 1.6, hatch=0, hl=.8); t.shape(rect(42, 48, 16, 8, 2), 'altin', 1.6, hatch=0, hl=.8); t.shape(rect(45, 18, 10, 12, 2), 'altin', 2, hatch=.5, hl=.8)


def anahtar(t, x, y, r, c='celik', s=1.0, dis=1):
    with t(dx=x - 50, dy=y - 50, rot=r, s=s):
        t.shape(ell(50, 34, 13) + ell(50, 34, 6), c, 2.4, hl=1); t.shape(rect(47, 46, 6, 46, 1), c, 1.4, hatch=0, hl=.8); 
        if dis:
            t.shape(poly((53, 76), (66, 76), (66, 82), (60, 82), (60, 86), (66, 86), (66, 92), (53, 92)), c, 1.4, hatch=0, hl=0, line=1.3)
        else:
            t.shape('M47 90H53C62 90 64 96 60 102C60 96 54 96 47 96Z', c, .8, hatch=0, hl=0, line=1.3)


@item('lockpick')
def f(t):
    anahtar(t, 38, 60, 30, 'demir', .95, 0); anahtar(t, 52, 64, 6, 'acik', 1.0, 0); anahtar(t, 66, 60, -24, 'pas', 1.0, 1); t.shape(ell(50, 20, 21) + ell(50, 20, 15.5), 'altin', 2.4, hl=1.2)


@item('harmonica')
def f(t):
    with t(rot=-14):
        t.shape(rect(2, 30, 96, 42, 6), 'pas', 4, hl=0); t.shape('M6 28H94C100 28 100 44 96 46H4C0 44 0 28 6 28Z', 'acik', 5, hl=2.6); t.shape('M4 60H96C100 62 100 76 94 76H6C0 76 0 62 4 60Z', 'acik', 5, hl=2); [t.shape(rect(8 + i * 8.6, 47, 6.4, 12, .6), INK, 0, hatch=0, hl=0, line=.6) for i in range(10)]; t.text('PRAIRIE ECHO', 50, 37, 9, 'bordo', maxw=70); [t.fill(ell(x, 37, 1.7), INK) for x in (9, 91)]
    [(t.ink([(x, y), (x + 1, y - 16), (x + 8, y - 13)], 2.0), t.fill(ell(x - 2.6, y + 1, 4, 3, -20), INK)) for x, y in ((74, 20), (90, 14))]


@item('bait')
def f(t):
    t.shape('M8 48L14 90C16 98 84 98 86 90L92 48Z', 'celik', 7, hl=2.4); etiket(t, 20, 62, 60, 24, [('LIVE', 9, 'bordo'), ('BAIT', 12)]); t.shape(ell(50, 48, 42, 13), 'acik', 0, hatch=0, hl=0); t.shape(ell(50, 49, 37, 10), 'koyu', 0, hatch=0, hl=0, line=1.2)
    for P in ([(30, 52), (26, 34), (40, 26), (46, 40), (56, 46), (60, 30), (52, 16), (62, 8)], [(66, 52), (74, 36), (88, 34), (92, 48), (100, 56), (96, 70)]):
        m = t.shape(ribbon(P, 8, lambda u: min(1, .5 + 3 * u, .35 + 4 * (1 - u))), 'pembe', 2.6, hl=1.4); O = smooth(P, 8); [t.ink([(O[i][0] - (O[i + 1][1] - O[i - 1][1]) * k, O[i][1] + (O[i + 1][0] - O[i - 1][0]) * k) for k in (-1.4, 1.4)], .8, False, clip=m, sm=0) for i in range(3, len(O) - 3, 3)]


# ------------------------------------------------------------------ belgeler
def kagit(t, D='M14 6L88 4L86 92C80 96 74 92 68 95L16 94Z', c='krem'):
    m = t.shape(D, c, 4, dark=.28, hl=0); return m


def muhur(t, x, y, r=11, c='kiremit'):
    [t.shape(poly((x + q * 2, y + r * .4), (x + q * r, y + r * 2.0), (x + q * r * .5, y + r * 1.7), (x + q * 1, y + r * 2.1)), c, 1, hatch=0, hl=0, line=1.2) for q in (-1, 1)]; t.shape([[(x + r * (1 + .10 * math.sin(a * 7)) * math.cos(a), y + r * (1 + .10 * math.sin(a * 7)) * math.sin(a)) for a in np.linspace(0, 6.283, 60)]], c, r * .3, hl=r * .16); t.cizgi(ell(x, y, r * .62), 1.0); yildiz(t, x, y, r * .46, 'bordo', 0, .8)


def satir(t, x, y, w, n, d=6, c=1.0):
    [t.ink([(x, y + i * d), (x + w * (.98 if i % 3 else .86), y + i * d + .6)], c, False) for i in range(n)]


@item('land_deed')
def f(t):
    with t(rot=-5):
        kagit(t); t.cizgi(rect(20, 11, 60, 76), .9); t.text('LAND', 50, 21, 13, 'bordo'); t.text('DEED', 50, 34, 13, INK); satir(t, 26, 46, 48, 4); t.ink([(26, 78), (32, 73), (36, 80), (42, 74), (50, 79)], 1.3); muhur(t, 68, 76, 11)


def ev(t, x, y, s=1):
    t.shape(rect(x - 5 * s, y, 10 * s, 8 * s), 'kiremit', 0, hatch=0, hl=0, line=.9); t.shape(poly((x - 7 * s, y), (x, y - 6 * s), (x + 7 * s, y)), 'koyu', 0, hatch=0, hl=0, line=.9)


@item('treasure_map')
def f(t):
    with t(rot=4):
        m = kagit(t, 'M8 14L30 8L52 14L74 8L94 14L92 40L95 62L90 88L70 84L50 90L28 85L8 90L10 64L6 40Z', 'kagit'); t.inks([[(30, 9), (31, 84)], [(52, 15), (51, 88)], [(74, 9), (72, 83)]], .8, k=.6); [t.ink([(x - 7, y + 6), (x, y - 6), (x + 7, y + 6)], 1.6, False, sm=0) for x, y in ((20, 28), (30, 24), (40, 31))]; [(t.fill(ell(x, y, 3.4, 4), 'zeytin'), t.ink([(x, y + 3), (x, y + 8)], 1.2, False)) for x, y in ((70, 26), (78, 32), (84, 24))]
        O = smooth([(18, 76), (30, 60), (46, 64), (56, 50), (72, 52)], 8); [t.ink(O[i:i + 2], 2.2, False, sm=0) for i in range(0, len(O) - 2, 3)]; [t.fill(ribbon([(78 - 9 * q, 50 - 9), (78 + 9 * q, 50 + 9)], 5, None, 0), 'kiremit') for q in (-1, 1)]; t.ink([(18, 70), (18, 82)], 1.2, False); t.ink([(12, 76), (24, 76)], 1.2, False); t.text('N', 82, 72, 9, 'bordo', 'kalin'); t.ink([(82, 84), (82, 78)], 1.4)


@item('region_map')
def f(t):
    with t(rot=-3):
        kagit(t, 'M6 18L34 8V82L6 92Z'); t.shape('M34 8L66 18V92L34 82Z', 'kagit', 3, dark=.25, hatch=.5, hl=0); t.shape('M66 18L94 8V82L66 92Z', 'krem', 3, dark=.25, hatch=.5, hl=0); t.fill(ribbon([(6, 66), (22, 58), (38, 66), (52, 56), (66, 66), (80, 56), (94, 58)], 6), 'gok'); t.inks([[(8, 40), (26, 36), (44, 44), (60, 36), (78, 42), (92, 32)]], 2.0); t.inks([[(48, 16), (46, 40), (54, 60), (50, 84)]], 1.6); [ev(t, x, y, .9) for x, y in ((22, 34), (52, 38), (80, 36))]; [t.ink([(x - 5, y + 4), (x, y - 5), (x + 5, y + 4)], 1.4, False, sm=0) for x, y in ((16, 24), (24, 21), (82, 20))]; t.shape([[(74 + (9 if i % 2 == 0 else 2.8) * math.cos(i * math.pi / 4), 76 + (9 if i % 2 == 0 else 2.8) * math.sin(i * math.pi / 4)) for i in range(9)]], 'kiremit', 0, hatch=0, hl=0, line=1)


# ------------------------------------------------------------------ mermi kutuları, ok kılıfı
def mermi(t, x, y, w=8, h=30, a=0, c='altin', u='pas', yatik=0):
    with t(dx=x - 50, dy=y - 50, rot=a):
        t.shape(f'M{50 - w / 2} {50 - h * .12}C{50 - w / 2} {50 - h * .38} {50 - w * .22} {50 - h * .5} 50 {50 - h * .5}C{50 + w * .22} {50 - h * .5} {50 + w / 2} {50 - h * .38} {50 + w / 2} {50 - h * .12}Z', u, w * .22, hatch=0, hl=w * .14, line=1.2); t.shape(rect(50 - w / 2 - .4, 50 - h * .14, w + .8, h * .56, .6), c, w * .26, hatch=.6, hl=w * .16, line=1.2); t.shape(rect(50 - w / 2 - 1, 50 + h * .40, w + 2, h * .10, .6), c, 0, hatch=0, hl=0, line=1.1)


def kutu(t, c, ad, alt, w, h, u='pas', sac=0):
    n = int(70 // (w + 2.4)); [mermi(t, 50 + (i - (n - 1) / 2) * (w + 2.4), 34 - (i % 2) * 2, w, h, 0, 'altin' if not sac else 'kiremit', u if not sac else 'kiremit') if not sac else fisek(t, 50 + (i - (n - 1) / 2) * (w + 2.4), 30 - (i % 2) * 2, w, h) for i in range(n)]
    t.shape('M10 40H90V88C90 92 88 94 84 94H16C12 94 10 92 10 88Z', c, 7, hl=0); t.cizgi(rect(15, 46, 70, 42, 1), 1.0); t.text(ad, 50, 60, 19, 'krem', maxw=62); t.text(alt, 50, 78, 9, 'altin', 'fell', maxw=60)


def fisek(t, x, y, w, h, a=0):
    with t(dx=x - 50, dy=y - 50, rot=a):
        t.shape(rect(50 - w / 2, 50 - h * .5, w, h * .74, 1), 'kiremit', w * .26, hatch=.6, hl=w * .16, line=1.2); t.shape(rect(50 - w / 2 - .5, 50 + h * .2, w + 1, h * .3, 1), 'altin', w * .2, hatch=0, hl=w * .1, line=1.2); t.ink([(50 - w * .3, 50 - h * .38), (50 + w * .3, 50 - h * .38)], .9, False)


@item('am_pistol')
def f(t):
    kutu(t, 'bordo', '.45', 'PISTOL', 9, 32)


@item('am_repeater')
def f(t):
    kutu(t, 'yesil', '.44-40', 'REPEATER', 9, 40)


@item('am_rifle')
def f(t):
    kutu(t, 'lacivert', '.50-90', 'RIFLE', 8, 56, 'acik')


@item('am_shotgun')
def f(t):
    kutu(t, 'deniz', '12 GA', 'BUCKSHOT', 15, 42, sac=1); 


@item('am_arrow')
def f(t):
    with t(rot=20):
        for i, (x, r, c) in enumerate(((36, -9, 'kiremit'), (44, -3, 'krem'), (53, 3, 'gok'), (62, 9, 'kiremit'))):
            with t(rot=r, cx=x, cy=60):
                t.shape(rect(x - 1.4, 0, 2.8, 50), 'hardal', 0, hatch=0, hl=0, line=1.1); [t.shape(poly((x + q * 1.4, -2), (x + q * 7, -7), (x + q * 7, 15), (x + q * 1.4, 22)), c, 1, hatch=0, hl=0, line=1.2) for q in (-1, 1)]; t.inks([[(x - 6, 4), (x - 2, 8)], [(x + 6, 4), (x + 2, 8)]], .8, sm=0)
        t.cizgi('M66 44C98 40 96 84 62 90', 5.4); t.shape(ribbon([(66, 44), (89, 52), (88, 76), (62, 90)], 3.8), 'kahve', .8, hatch=0, hl=0, line=0); t.shape('M30 40H70L64 98C62 104 38 104 36 98Z', 'deri', 8, hl=3.4); t.shape('M28 36H72V48H28Z', 'kahve', 3, hl=1.6); [t.ink([(40, 58 + i * 8), (60, 64 + i * 8)], 1.6, sm=0) or t.ink([(60, 58 + i * 8), (40, 64 + i * 8)], 1.6, sm=0) for i in range(4)]


@item('satchel')
def f(t):
    t.cizgi('M12 44C2 -6 98 -6 88 44', 7.6); t.shape(ribbon([(12, 44), (16, 14), (34, 1), (66, 1), (84, 14), (88, 44)], 5.6), 'kahve', 1.2, hatch=0, hl=.8, line=0); t.shape('M10 38H90L94 88C94 94 90 96 86 96H14C10 96 6 94 6 88Z', 'deri', 8, hl=3); t.shape('M6 34H94C96 52 92 66 84 70C64 78 36 78 16 70C8 66 4 52 6 34Z', 'pas', 7, hl=3.4); [t.ink([(12 + i * 5.4, 64 + 7.6 * math.sin(math.pi * (i + .6) / 15)), (15 + i * 5.4, 65 + 7.6 * math.sin(math.pi * (i + 1.1) / 15))], 1.2, False, sm=0) for i in range(14)]
    for x in (26, 74):
        t.shape(rect(x - 5, 46, 10, 40, 2), 'kahve', 2, hatch=.6, hl=1, line=1.3); t.shape(rect(x - 7, 62, 14, 13, 2), 'altin', 2, hatch=0, hl=1, line=1.3); t.fill(rect(x - 3.4, 65, 6.8, 7), 'kahve')


@item('saddle')
def f(t):
    t.shape('M10 50C14 40 30 44 50 46C72 48 88 38 94 44C100 60 92 80 84 88C64 94 34 94 18 88C8 78 6 62 10 50Z', 'krem', 6, dark=.35, hl=0); t.shape('M14 40C20 32 34 40 50 42C66 42 78 34 88 34C94 48 88 66 80 76C62 82 38 82 22 76C12 64 10 52 14 40Z', 'pas', 8, hl=3); t.shape('M10 34C8 24 18 20 24 28C32 40 48 40 62 34C72 30 78 10 90 12C98 16 96 34 88 42C70 54 30 54 16 46C12 42 10 40 10 34Z', 'deri', 7, hl=3); t.shape('M10 18C8 10 26 8 26 16C25 20 22 22 22 30H15C15 24 11 22 10 18Z', 'kahve', 3, hl=1.4)
    t.shape('M40 50C48 46 58 48 60 56L56 90H44Z', 'kahve', 4, hl=1.8); t.cizgi('M38 92H62L66 112H34Z', 5); t.shape('M36 108H64V114H36Z', 'celik', 1.4, hatch=0, hl=.8, line=1.3); t.inks([[(20, 56), (30, 68), (28, 74)], [(78, 50), (74, 66)]], 1.1); [(t.shape(ell(x, y, 4), 'acik', 1, hatch=0, hl=.6, line=1.1), t.ink([(x, y + 4), (x - 2, y + 20)], 2.0), t.ink([(x, y + 4), (x + 3, y + 18)], 2.0)) for x, y in ((24, 58), (78, 56))]


# ------------------------------------------------------------------ ateş (js/firetools.js)
def alev(t, x, y, w, h, eg=0):
    """üç katlı alev: dıştan içe kiremit, altın, krem; (x, y) dibinin ortası"""
    q = lambda k: f'M{x} {y}C{x - w * k} {y - h * .06} {x - w * .92 * k} {y - h * .52 * k} {x - w * .30 * k + eg * .5} {y - h * .70 * k}C{x - w * .24 * k + eg * .6} {y - h * .56 * k} {x - w * .05 * k + eg} {y - h * .60 * k} {x + eg} {y - h * k}C{x + w * .42 * k + eg} {y - h * .74 * k} {x + w * 1.05 * k} {y - h * .46 * k} {x + w * .82 * k} {y - h * .20 * k}C{x + w * .68 * k} {y - h * .04} {x + w * .4 * k} {y} {x} {y}Z'
    t.shape(q(1), 'kiremit', 0, hatch=0, hl=0, line=1.6); t.fill(q(.70), 'hardal'); t.fill(q(.42), 'krem')


@item('matches')
def f(t):
    with t(rot=-7, cx=50, cy=62):
        t.shape(rect(14, 40, 72, 44, 3), 'kiremit', 7, hl=2.6); t.shape(rect(14, 72, 72, 12, 2), 'koyu', 2, hatch=.8, hl=.8, line=1.3); t.shape(ell(50, 57, 22, 11), 'krem', 0, hatch=0, hl=0, line=1.3); t.text('COMET', 50, 57, 9.5, 'bordo'); [t.shape(ell(x, 57, 2.6), 'altin', 0, hatch=0, hl=0, line=1) for x in (21, 79)]
        for i, x in enumerate((24, 33, 42)):
            t.shape(rect(x, 18 + i * 3, 4.6, 24 - i * 3, .8), 'krem', 1, hatch=0, hl=0, line=1.2); t.shape(ell(x + 2.3, 17 + i * 3, 3.8, 5), 'bordo', 1.4, hatch=0, hl=.9, line=1.3)
    t.shape(ribbon([(58, 40), (74, 22)], 4.6, None, 0), 'krem', 1, hatch=0, hl=0, line=1.2); alev(t, 77, 22, 11, 27, 3)


@item('lighter')
def f(t):
    t.shape('M26 44H74V90C74 95 70 97 66 97H34C30 97 26 95 26 90Z', 'celik', 9, hl=3.4); t.inks([[(31, 88 - i * 6), (69, 88 - i * 6)] for i in range(6)], .7, taper=False, sm=0); t.shape(ell(50, 73, 13, 10), 'altin', 2.6, hatch=.6, hl=1.4, line=1.4); yildiz(t, 50, 73, 7.5, 'bordo', 0, 1)
    t.shape(rect(35, 30, 24, 15, 1.5), 'demir', 3, hl=1.2); [t.shape(ell(40 + i * 7, 36, 1.7), 'koyu', 0, hatch=0, hl=0, line=.8) for i in range(3)]; t.shape(ell(66, 38, 6.5), 'demir', 1.6, hatch=.7, hl=.8, line=1.3)
    with t(rot=62, cx=75, cy=44):
        t.shape('M27 22C27 16 31 14 35 14H67C71 14 75 16 75 22V44H27Z', 'celik', 6, hl=2.6)
    alev(t, 47, 31, 12, 34, 2)


@item('gascan')
def f(t):
    t.shape('M22 34C22 30 25 28 29 28H60L78 40V92C78 97 75 100 70 100H29C25 100 22 97 22 92Z', 'kiremit', 9, hl=3.2)
    t.shape(rect(29, 50, 42, 34, 3), 'kiremit', 3, hatch=.5, hl=1.4); t.inks([[(31, 52), (69, 82)], [(69, 52), (31, 82)]], 1.6)
    t.shape('M30 28V20C30 16 33 14 37 14H50C54 14 57 16 57 20V28H51V21H36V28Z', 'demir', 2.6, hl=1.2)
    with t(rot=38, cx=72, cy=32):
        t.shape(rect(66, 14, 12, 22, 2), 'demir', 2.4, hl=1.2); t.shape(rect(64.5, 9, 15, 7, 2), 'altin', 2, hl=1.4)


@item('torch')
def f(t):
    with t(rot=24, cx=50, cy=56):
        t.shape(ribbon([(50, 104), (50, 46)], 8.4, lambda u: 1.08 - .22 * u), 'kahve', 3.2, hl=1.5); t.inks([[(48, 98), (49, 80), (48, 62)], [(52.5, 92), (52, 74)]], .9); t.shape('M39 54C37 44 39 34 43 30H57C61 34 63 44 61 54C56 58 44 58 39 54Z', 'krem', 4, dark=.4, hl=1.4); t.inks([[(39, 50), (50, 47), (61, 41)], [(39, 43), (50, 40), (60, 34)], [(41, 56), (52, 54), (61, 49)]], 1.3); t.shape(ribbon([(38, 55), (50, 58.5), (62, 55)], 4), 'deri', 1, hatch=0, hl=0, line=1.2)
        alev(t, 50, 38, 21, 56, -5)


@item('molotov')
def f(t):
    with t(rot=9, cx=50, cy=60):
        t.shape('M31 56C31 46 41 44 42 34V26H58V34C59 44 69 46 69 56V92C69 98 64 101 58 101H42C36 101 31 98 31 92Z', 'yesil', 8, hl=3.2); t.fill('M34 63C42 60 58 66 66 62V91C66 96 62 98 58 98H42C38 98 34 96 34 91Z', mix('hardal', 'yesil', .28)); t.ink([(34, 63), (42, 61.5), (54, 64), (66, 62)], 1.3, False); t.shape(rect(38, 70, 24, 17, 1.5), 'krem', 0, hatch=0, hl=0, line=1.2); t.inks([[(42, 75), (58, 75)], [(42, 79), (58, 79)], [(42, 83), (52, 83)]], .9); t.inks([[(35.5, 58), (35.5, 88)]], 1.6)
        t.shape(rect(40.5, 23, 19, 6, 2), 'yesil', 1.6, hl=1); t.shape('M45 30L44 18C43 12 49 14 50 8C53 14 58 11 57 18L55 30Z', 'krem', 2, dark=.35, hatch=.5, hl=0, line=1.4); alev(t, 51, 14, 13, 33, 4)
