"""Cepten çıkanlar: takılar, tütün takımı, küçük aletler, kâğıtlar, yolluk (js/loot.js)"""
from firca import *
from c_alet import yildiz, satir
from c_deger import isilti, zincir, halka, sikke, zar
from c_silah import halat


def daire(x, y, rx, ry, n, a0=0):
    return [(x + rx * math.cos(a0 + i * 2 * math.pi / n), y + ry * math.sin(a0 + i * 2 * math.pi / n)) for i in range(n)]


# ------------------------------------------------ takılar
@item('silver_ring')
def f(t):
    t.shape(ell(50, 56, 38, 37) + ell(50, 56, 25, 24), 'acik', 6, hl=3)
    for i in range(9):
        a = math.pi * (1.12 + i * .095); t.ink([(50 + 26 * math.cos(a), 56 + 25 * math.sin(a)), (50 + 37 * math.cos(a + .05), 56 + 36 * math.sin(a + .05))], 1.3, False)
    t.shape(poly((50, 6), (62, 19), (50, 32), (38, 19)), 'deniz', 3, hatch=.5, hl=1.4); t.fill(poly((50, 9), (55, 18), (50, 20), (43, 18)), 'cam'); isilti(t, [(80, 26, 7)])


@item('wedding_band')
def f(t):
    t.shape(ell(50, 52, 44, 45) + ell(50, 52, 32.5, 33.5), 'altin', 6, hl=3.4); t.cizgi(ell(50, 52, 40.6, 41.6), .8); m = t.maske(ell(50, 52, 44, 45) + ell(50, 52, 32.5, 33.5))
    [t.ink([(50 + 34 * math.cos(a), 52 + 35 * math.sin(a)), (50 + 39 * math.cos(a + .06), 52 + 40 * math.sin(a + .06))], 1.1, False, clip=m) for a in np.linspace(0, 6.283, 41)[:-1]]
    t.shape(ribbon([(36, 90), (22, 100), (14, 114)], 7), 'bordo', 2, hatch=.5, hl=1, line=1.3); t.shape(ribbon([(40, 91), (44, 104), (40, 118)], 7), 'bordo', 2, hatch=.5, hl=1, line=1.3); t.shape(ell(24, 84, 11, 6.4, 24), 'bordo', 2, hatch=.5, hl=1, line=1.3); t.shape(ell(46, 96, 10, 6, -28), 'bordo', 2, hatch=.5, hl=1, line=1.3); t.shape(ell(35, 90, 5), 'kiremit', 1.6, hatch=0, hl=.8, line=1.2); isilti(t, [(84, 14, 9)])


@item('earrings')
def f(t):
    for x, y, r in ((28, 6, -5), (72, 14, 6)):
        with t(rot=r, cx=x, cy=y):
            t.shape(ribbon([(x + 5, y + 16), (x + 9, y + 4), (x, y - 6), (x - 8, y + 4), (x - 5, y + 14)], 2.8), 'altin', 0, hatch=0, hl=0, line=1.2); t.shape(ell(x, y + 20, 8), 'altin', 2.4, hl=1.4); t.shape(ell(x, y + 20, 3.6), 'bordo', 1, hatch=0, hl=0, line=1)
            t.shape(f'M{x} {y + 30}C{x + 6} {y + 42} {x + 18} {y + 52} {x + 17} {y + 66}C{x + 16} {y + 78} {x + 8} {y + 82} {x} {y + 82}C{x - 8} {y + 82} {x - 16} {y + 78} {x - 17} {y + 66}C{x - 18} {y + 52} {x - 6} {y + 42} {x} {y + 30}Z', 'altin', 4, hl=2)
            t.shape(f'M{x} {y + 44}C{x + 4} {y + 51} {x + 10} {y + 57} {x + 9.6} {y + 66}C{x + 9} {y + 74} {x - 9} {y + 74} {x - 9.6} {y + 66}C{x - 10} {y + 57} {x - 4} {y + 51} {x} {y + 44}Z', 'deniz', 3, hatch=.6, hl=1.6, line=1.3); t.fill(ell(x - 3, y + 60, 2, 4, 18), 'beyaz')


@item('cameo')
def f(t):
    [t.shape(ell(x, y, 5.4), 'altin', 1.6, hatch=0, hl=1, line=1.2) for x, y in daire(50, 50, 40, 45, 22)]; t.shape(ell(50, 50, 38, 43), 'altin', 4, hl=2); m = t.shape(ell(50, 50, 32, 37), 'pas', 5, hl=0, line=1.4)
    t.shape('M42 88C40 78 44 74 46 68C40 66 37 62 38 56L33 53L38 47C36 32 46 22 58 24C70 26 76 38 71 50C68 58 64 62 64 70C66 76 74 80 78 88Z', 'beyaz', 4, dark=.26, hatch=.7, hl=0, line=1.4, clip=m)
    t.inks([[(44, 34), (54, 30), (66, 36), (70, 46)], [(46, 40), (56, 36), (65, 44), (66, 54)], [(58, 50), (62, 58), (60, 64)]], 1.3, clip=m); t.fill(ell(44, 47, 1.6, 1.1), INK, clip=m); t.ink([(41, 58), (45, 58)], 1.1, False)


@item('silver_locket')
def f(t):
    zincir(t, [(43, 26), (22, 18), (6, 4), (26, -8), (52, -4), (76, -10), (96, 2), (80, 18), (57, 26)], 'celik'); t.shape(ell(50, 27, 6) + ell(50, 27, 3), 'acik', 1, hatch=0, hl=0, line=1.3)
    t.shape('M50 40C40 28 14 30 14 52C14 72 36 86 50 98C64 86 86 72 86 52C86 30 60 28 50 40Z', 'acik', 8, hl=4); t.cizgi('M50 48C42 38 22 40 22 54C22 69 38 79 50 89C62 79 78 69 78 54C78 40 58 38 50 48Z', 1.1)
    t.inks([[(50, 80), (50, 62), (42, 54)], [(50, 66), (60, 56)], [(50, 72), (40, 66)]], 1.5); [t.shape(ell(x, y, 3.8), 'deniz', 1, hatch=0, hl=.6, line=1) for x, y in ((41, 52), (61, 54), (39, 65))]


@item('tie_pin')
def f(t):
    with t(rot=38):
        t.shape(rect(47.6, 30, 4.8, 74, 1), 'altin', 1.4, hatch=0, hl=.8, line=1.3); t.shape(poly((47.6, 100), (52.4, 100), (50, 114)), 'altin', 0, hatch=0, hl=0, line=1.2); t.shape(rect(43, 84, 14, 10, 3), 'altin', 2, hl=1, line=1.3)
        t.shape('M50 -12C62 -12 72 -2 72 10C72 24 62 34 50 34C38 34 28 24 28 10C28 -2 38 -12 50 -12Z', 'altin', 4, hl=2); t.shape(poly((50, -5), (62, 3), (62, 18), (50, 27), (38, 18), (38, 3)), 'bordo', 4, hatch=.6, hl=1.4, line=1.3); t.fill(poly((50, -2), (58, 4), (50, 8), (42, 4)), 'kiremit')
        t.inks([[(50, 8), (50, 25)], [(50, 8), (60, 4)], [(50, 8), (40, 4)]], 1.0, taper=False, sm=0)


@item('watch_chain')
def f(t):
    zincir(t, [(12, 18), (8, 44), (26, 70), (52, 74), (76, 58), (88, 32)], 'altin', 6.2, 8); t.shape(rect(2, 4, 22, 8, 3), 'altin', 2, hl=1); t.shape(ell(88, 22, 8, 10) + ell(88, 22, 4, 6), 'altin', 2, hl=1); t.shape(rect(84, 8, 8, 8, 2), 'altin', 1, hatch=0, hl=0, line=1.3)
    zincir(t, [(48, 74), (50, 82)], 'altin', 4); t.shape('M36 84H64L68 100H32Z', 'altin', 3, hl=1.4); t.shape(rect(32, 98, 36, 7, 2), 'kiremit', 2, hatch=.5, hl=1, line=1.3)


# ------------------------------------------------ üstünden çıkan metal
@item('silver_cross')
def f(t):
    zincir(t, [(46, 14), (28, 4), (18, -12), (40, -20), (64, -20), (82, -12), (72, 4), (54, 14)], 'celik'); t.shape(ell(50, 14, 6) + ell(50, 14, 3), 'acik', 1, hatch=0, hl=0, line=1.3)
    t.shape('M42 20H58L56 40H78L78 56H56L59 104H41L44 56H22V40H44Z', 'acik', 6, hl=3); t.cizgi('M46 26H54L52 44H73V52H52L54 98H46L48 52H27V44H48Z', 1.0); t.shape(ell(50, 48, 6.4), 'bordo', 2, hatch=0, hl=1.2, line=1.2); [t.fill(ell(x, y, 1.6), INK) for x, y in ((50, 30), (50, 92), (30, 48), (70, 48))]


@item('belt_buckle')
def f(t):
    t.shape(rect(-8, 36, 24, 32, 2), 'deri', 4, hl=1.6); t.shape(rect(84, 36, 24, 32, 2), 'deri', 4, hl=1.6); [t.ink([(a, y), (b, y)], 1.0, False) for a, b in ((-5, 9), (91, 105)) for y in (40.5, 63.5)]
    t.shape(rect(8, 20, 84, 62, 14), 'altin', 7, hl=3.4); t.cizgi(rect(15, 27, 70, 48, 9), 1.2)
    t.shape('M42 44C30 46 20 42 20 30C16 44 24 56 40 55ZM58 44C70 46 80 42 80 30C84 44 76 56 60 55Z', 'krem', 2.4, dark=.36, hatch=.5, hl=1, line=1.3); t.shape('M39 40C44 37 56 37 61 40L62 52L57 60L56 72C54 76 46 76 44 72L43 60L38 52Z', 'krem', 4, dark=.34, hl=1.6, line=1.4); [t.shape(ell(x, 50, 3.2, 3.8, r), INK, 0, hatch=0, hl=0, line=.8) for x, r in ((45, 20), (55, -20))]; [t.ink([(x, 67), (x, 70)], 1.4, False) for x in (48, 52)]


@item('spurs')
def f(t):
    t.shape(ribbon([(8, 14), (4, 40), (22, 58), (46, 62), (66, 54), (74, 34), (68, 10)], 9), 'celik', 4, hl=2); [t.shape(ell(x, y, 7), 'altin', 2, hatch=0, hl=1.2, line=1.4) for x, y in ((8, 14), (68, 11))]
    t.shape(poly((36, 58), (48, 58), (62, 84), (54, 90)), 'celik', 3, hl=1.6); yildiz(t, 66, 92, 24, 'altin', 4, 1.6, .62); t.shape(ell(66, 92, 5.4), 'demir', 1.4, hatch=0, hl=.8, line=1.2)
    t.shape(ribbon([(8, 14), (-4, 22), (-8, 36)], 7), 'deri', 2, hl=1)


@item('gold_tooth')
def f(t):
    t.shape('M22 12C32 2 42 10 50 10C58 10 70 2 80 12C92 24 86 44 80 58C76 70 78 90 68 96C58 100 60 78 50 72C40 78 42 100 32 96C22 90 24 70 20 58C14 44 10 24 22 12Z', 'altin', 9, hl=5); t.inks([[(34, 16), (42, 24), (50, 22)], [(66, 16), (60, 26)], [(50, 72), (50, 62)]], 1.5); t.shape('M20 58C30 52 40 60 50 56C60 60 70 52 80 58C76 70 78 90 68 96C58 100 60 78 50 72C40 78 42 100 32 96C22 90 24 70 20 58Z', 'krem', 6, dark=.34, hl=2, line=1.4); isilti(t, [(28, 30, 8), (86, 8, 5)])


@item('hairpin')
def f(t):
    with t(rot=32):
        [t.shape(ribbon([(x, 30), (x + d, 70), (x + d * .4, 112)], 4, lambda u: 1 - .55 * u), 'altin', 1, hatch=0, hl=.8, line=1.3) for x, d in ((42, -3), (58, 3))]; t.shape(rect(37, 24, 26, 9, 3), 'altin', 2, hl=1)
        for i in range(5):
            t.shape(tr('M0 0C9 -8 10 -20 0 -27C-10 -20 -9 -8 0 0Z', dx=50, dy=6, rot=-72 + i * 36, cx=0, cy=0), 'pembe', 3, hatch=.5, hl=1.4, line=1.3)
        [t.shape(ell(x, 13, 7, 4, r), 'yesil', 1.4, hatch=0, hl=.8, line=1.1) for x, r in ((32, -20), (68, 20))]; t.shape(ell(50, 7, 7.4), 'krem', 2, dark=.3, hatch=0, hl=1.2, line=1.3)


@item('lawman_badge')
def f(t):
    t.shape(ell(50, 50, 46) + ell(50, 50, 38), 'acik', 5, hl=2.6); yildiz(t, 50, 50, 41, 'acik', 6, 1.6, .5); [t.shape(ell(50 + 41 * math.sin(i * 2 * math.pi / 5), 50 - 41 * math.cos(i * 2 * math.pi / 5), 4.6), 'altin', 1.4, hatch=0, hl=.8, line=1.2) for i in range(5)]
    t.shape(ell(50, 51, 16), 'altin', 3, hl=0, line=1.4); t.text('LAW', 50, 51.5, 12, 'koyu')


@item('tin_whistle')
def f(t):
    halat(t, [(84, 22), (98, 6), (84, -8), (62, -2)], 3.6, 'bordo'); t.shape('M6 34H62C82 32 96 46 96 64C96 82 82 94 64 94C46 94 34 82 34 66V58H6Z', 'acik', 8, hl=4); t.shape(rect(2, 34, 12, 24, 2), 'celik', 3, hl=1.4); t.shape(poly((30, 34), (44, 34), (42, 44), (30, 44)), INK, 0, hatch=0, hl=0, line=1)
    t.shape(ell(65, 65, 13), 'demir', 3, hl=0, line=1.4); t.shape(ell(63, 69, 6.6), 'hardal', 2, hatch=0, hl=1, line=1.2); t.shape(ell(84, 26, 7) + ell(84, 26, 3.6), 'celik', 1.4, hatch=0, hl=.8, line=1.3)


@item('pocket_compass')
def f(t):
    t.shape(ell(50, 9, 9) + ell(50, 9, 4.6), 'altin', 2, hl=1); t.shape(rect(44, 15, 12, 8, 2), 'altin', 1.6, hatch=0, hl=.8, line=1.3); t.shape(ell(50, 60, 41), 'altin', 6, hl=3); t.shape(ell(50, 60, 32), 'krem', 4, dark=.24, hatch=.7, hl=0, line=1.4)
    [t.ink([(50 + 25 * math.cos(a), 60 + 25 * math.sin(a)), (50 + 29.5 * math.cos(a), 60 + 29.5 * math.sin(a))], 1.5 if i % 4 == 0 else .8, False, sm=0) for i, a in enumerate(np.linspace(0, 2 * math.pi, 25)[:-1])]; t.text('N', 50, 39.5, 10, INK, 'kalin')
    with t(rot=34, cx=50, cy=60):
        t.shape(poly((50, 36), (56, 60), (44, 60)), 'kiremit', 1.4, hatch=0, hl=0, line=1.2); t.shape(poly((50, 84), (56, 60), (44, 60)), 'demir', 1.4, hatch=0, hl=0, line=1.2)
    t.shape(ell(50, 60, 3.4), 'altin', .8, hatch=0, hl=0, line=1)


@item('spectacles')
def f(t):
    t.inks([[(6, 42), (14, 20), (34, 8), (48, 12)], [(94, 42), (90, 18), (76, 4), (60, 6)]], 3.2, taper=False)
    for x in (26, 74):
        m = t.shape(ell(x, 56, 22, 20), 'gok', 3, dark=.2, hatch=.5, hl=0, line=3.2); t.fill(poly((x - 12, 66), (x + 4, 40), (x + 10, 42), (x - 6, 70)), 'beyaz', k=.6, clip=m); t.cizgi(ell(x, 56, 19, 17), .8)
    t.ink([(47, 52), (50, 46), (53, 52)], 3.4, False); [t.fill(ell(x, 52, 2.2), 'altin') for x in (4, 96)]


# ------------------------------------------------ tütün ve içki takımı
@item('pipe')
def f(t):
    t.shape(ribbon([(100, 14), (82, 18), (66, 32), (50, 58)], 9, lambda u: .62 + .6 * u), 'siyah', 2.4, hl=1.6); t.shape(ribbon([(58, 44), (50, 60)], 13, None, 0), 'altin', 2, hl=1); t.shape('M4 34C4 30 40 30 42 34C44 46 46 52 56 54C58 66 52 84 34 90C16 94 4 80 4 60Z', 'pas', 8, hl=4)
    t.shape(ell(23, 34, 19, 6), 'koyu', 0, hatch=0, hl=0, line=1.6); t.shape(ell(23, 35, 13, 3.6), 'deri', 1, hatch=0, hl=0, line=.9); t.inks([[(10, 52), (16, 66), (28, 76)], [(20, 48), (26, 62), (38, 70)], [(32, 46), (38, 58)]], 1.3); t.inks([[(22, 26), (16, 14), (26, 6), (20, -8)], [(32, 26), (36, 12), (30, 2)]], 1.6)


@item('snuffbox')
def f(t):
    t.shape('M8 38C10 12 90 12 92 38L88 46H12Z', 'altin', 5, hl=2.6); t.shape('M18 36C22 20 78 20 82 36C70 41 30 41 18 36Z', 'lacivert', 3, hatch=.6, hl=0, line=1.3); t.inks([[(38, 34), (44, 26), (50, 32), (56, 26), (62, 34)]], 1.5); [t.fill(ell(x, 31, 1.7), 'altin') for x in (30, 70)]
    t.shape('M8 54C8 46 92 46 92 54V74C92 90 8 90 8 74Z', 'altin', 7, hl=3); t.shape(ell(50, 54, 38, 6.6), 'koyu', 0, hatch=0, hl=0, line=1.3); t.shape('M16 55C24 47 40 50 50 48C64 47 78 50 84 55C74 60 26 60 16 55Z', 'deri', 2, hl=0, line=1); [t.ink([(x, 70), (x + 5, 76), (x + 10, 70)], 1.2) for x in range(16, 78, 12)]


@item('hip_flask')
def f(t):
    t.shape(rect(40, 2, 20, 16, 3), 'celik', 4, hl=2); [t.ink([(x, 5), (x, 15)], 1.0, False) for x in (45, 50, 55)]; t.shape(rect(44, 17, 12, 8, 1), 'acik', 2, hatch=0, hl=1, line=1.3); t.shape('M22 34C22 24 78 24 78 34V88C78 100 22 100 22 88Z', 'acik', 9, hl=4.4); m = t.shape('M22 50H78V88C78 100 22 100 22 88Z', 'deri', 9, hl=3); t.ink([(23, 53.5), (77, 53.5)], 1.0, False); t.text('J.W.', 50, 74, 17, 'koyu', 'fell')
    t.inks([[(60, 20), (68, 22), (70, 30)]], 2.2, taper=False); isilti(t, [(32, 36, 5)])


# ------------------------------------------------ küçük aletler
@item('pocket_knife')
def f(t):
    with t(rot=-28):
        t.shape('M40 40C58 30 84 30 104 44C92 52 60 54 40 54Z', 'acik', 4, hl=2.4); t.ink([(48, 41), (72, 36), (90, 40)], 1.1); t.shape('M46 44C30 38 6 38 -6 46C-12 54 -8 64 2 66C20 68 40 66 50 60C54 54 52 48 46 44Z', 'bordo', 6, hl=3); [t.shape(ell(x, y, 2.6), 'altin', .8, hatch=0, hl=0, line=1) for x, y in ((44, 53), (20, 54), (-1, 55))]; t.shape(rect(12, 45.6, 17, 6, 2), 'acik', 1.2, hatch=0, hl=0, line=1)


@item('straight_razor')
def f(t):
    with t(rot=-38, cx=14, cy=62):
        t.shape('M10 56L30 52L112 46C118 48 120 70 112 74L34 72L10 68Z', 'acik', 6, hl=3); t.ink([(36, 67.5), (112, 69)], 1.0, False); t.shape(poly((-6, 58), (12, 56), (12, 66), (-8, 64)), 'celik', 2, hatch=0, hl=1, line=1.3); t.text('SHEFFIELD', 78, 58, 9, INK, 'fell', maxw=46)
    with t(rot=16, cx=14, cy=62):
        t.shape('M10 54C40 44 84 48 112 60C120 66 116 76 106 76C78 78 40 76 12 70C2 68 2 58 10 54Z', 'krem', 6, dark=.38, hl=3); [t.shape(ell(x, y, 3), 'altin', 1, hatch=0, hl=0, line=1.1) for x, y in ((14, 62), (62, 63), (106, 68))]; t.inks([[(24, 58), (44, 55), (58, 56)], [(72, 70), (90, 71)]], 1.1)


@item('horn_comb')
def f(t):
    with t(rot=-14):
        [t.shape(poly((8 + i * 5.3, 48), (11.2 + i * 5.3, 48), (10.4 + i * 5.3, 84 - (4 if i in (0, 16) else 0)), (8.8 + i * 5.3, 84 - (4 if i in (0, 16) else 0))), 'deri', 0, hatch=0, hl=0, line=1.0) for i in range(17)]
        m = t.shape('M4 50C2 30 18 18 50 18C82 18 98 30 96 50Z', 'deri', 7, hl=3.4); [t.fill(ell(x, y, rx, ry, r), c, 1.4, .7, m) for x, y, rx, ry, r, c in ((24, 34, 13, 5, 20, 'hardal'), (62, 30, 16, 5, -10, 'koyu'), (82, 42, 9, 4, 30, 'hardal'), (44, 42, 12, 4, 6, 'koyu'))]; t.cizgi('M4 50C2 30 18 18 50 18C82 18 98 30 96 50Z', 1.5)


@item('sewing_kit')
def f(t):
    t.shape('M4 30C20 22 80 22 96 30V88C80 96 20 96 4 88Z', 'lacivert', 6, hl=2.6); t.shape(rect(12, 34, 76, 50, 3), 'krem', 3, dark=.28, hatch=.6, hl=0, line=1.2)
    for x, c in ((26, 'kiremit'), (44, 'altin')):
        t.shape(rect(x - 7, 42, 14, 26, 1), c, 3, hl=1); [t.ink([(x - 7, 46 + i * 5), (x + 7, 48 + i * 5)], .9, False) for i in range(4)]; [t.shape(rect(x - 9, y, 18, 5, 1.6), 'deri', 1.4, hatch=0, hl=.6, line=1.1) for y in (38, 66)]
    t.shape(ell(64, 50, 9), 'beyaz', 2, dark=.3, hatch=0, hl=0, line=1.2); [t.fill(ell(x, y, 1.3), INK) for x in (61.6, 66.4) for y in (47.6, 52.4)]; t.shape(ell(70, 70, 7.4), 'gok', 2, hatch=0, hl=0, line=1.2); [t.fill(ell(x, 70, 1.2), INK) for x in (68, 72)]
    t.ink([(84, 38), (78, 78)], 2.0, sm=0); t.ink([(84, 38), (92, 20), (72, 8), (54, 16)], 1.2); t.shape(ribbon([(4, 58), (-6, 54), (-4, 42)], 4), 'kiremit', 1, hatch=0, hl=0, line=1.2)


@item('lace_kerchief')
def f(t):
    def oya(q):   # kenarı fisto oyalı kare
        o = []
        for (x0, y0), (x1, y1) in zip(q, q[1:] + q[:1]):
            L = math.hypot(x1 - x0, y1 - y0); n = 7; nx, ny = (y1 - y0) / L, -(x1 - x0) / L
            o += [(x0 + (x1 - x0) * k / (n * 8) + nx * 5.4 * abs(math.sin(math.pi * k / 8)), y0 + (y1 - y0) * k / (n * 8) + ny * 5.4 * abs(math.sin(math.pi * k / 8))) for k in range(n * 8)]
        return [o + o[:1]]
    t.shape(oya([(50, 2), (100, 50), (50, 98), (0, 50)]), 'beyaz', 6, dark=.28, hatch=.7, hl=0, line=1.4); [t.fill(ell(50 + (x - 50) * .93, 50 + (y - 50) * .93, 1.6), INK) for x, y in [(50 + 50 * (1 - k / 7) * a, 50 + 48 * k / 7 * b) for k in range(8) for a in (1, -1) for b in (1, -1)]]
    t.shape(poly((50, 16), (84, 50), (50, 84), (16, 50)), 'krem', 0, hatch=0, hl=0, line=1.1); t.shape('M50 84L84 50C72 54 58 64 50 84Z', 'beyaz', 3, dark=.3, hatch=.6, hl=0, line=1.3)
    t.shape(ribbon([(38, 66), (44, 56), (52, 52)], 2.4), 'yesil', 0, hatch=0, hl=0, line=1); t.shape(ell(36, 57, 6, 3, 30), 'yesil', 1, hatch=0, hl=0, line=1); [t.shape(ell(54 + 7 * math.cos(a), 44 + 7 * math.sin(a), 5.4), 'kiremit', 1.6, hatch=0, hl=.8, line=1.1) for a in np.linspace(0, 6.283, 6)[:-1]]; t.shape(ell(54, 44, 3.4), 'altin', 0, hatch=0, hl=0, line=1); t.text('E', 34, 44, 20, 'bordo', 'el')


# ------------------------------------------------ kâğıt, oyun, anahtar
@item('old_photo')
def f(t):
    with t(rot=-7):
        t.shape('M14 2H86V96L78 98L14 96Z', 'kagit', 5, dark=.34, hl=0); m = t.shape(rect(22, 10, 56, 66, 1), 'deri', 0, hatch=0, hl=0, line=1.4); t.fill(rect(22, 10, 56, 34), 'hardal', clip=m); t.fill(ell(50, 36, 22, 24), 'krem', k=.55, clip=m)
        t.shape('M26 78C26 60 36 54 44 53H56C64 54 74 60 74 78Z', 'koyu', 3, hatch=.5, hl=0, line=1.3, clip=m); t.shape(poly((46, 53), (54, 53), (50, 64)), 'krem', 0, hatch=0, hl=0, line=1); t.shape(ell(50, 40, 9, 11.4), 'ten', 2.6, hatch=.6, hl=0, line=1.3); t.shape('M39 34C38 22 62 22 61 34C56 30 44 30 39 34Z', 'koyu', 1, hatch=0, hl=0, line=1.2); [t.fill(ell(x, 39, 1.1), INK) for x in (46.4, 53.6)]; t.ink([(45, 45), (50, 43.6), (55, 45)], 2.0)
        t.text('1871', 50, 86, 11, 'koyu', 'el'); t.inks([[(86, 20), (74, 24), (68, 34)], [(14, 70), (26, 72)]], .9)


@item('card_deck')
def f(t):
    with t(rot=16, dx=12, dy=-2):
        t.shape(rect(24, 10, 54, 80, 5), 'beyaz', 4, dark=.28, hl=0); t.shape('M51 38C47 30 37 34 41 43L51 56L61 43C65 34 55 30 51 38Z', 'kiremit', 1.4, hatch=0, hl=0, line=1.1); t.text('7', 32, 20, 14, 'kiremit', 'kalin')
    with t(rot=-9, dx=-8, dy=2):
        t.shape(rect(20, 12, 58, 84, 5), 'krem', 4, dark=.3, hl=0); m = t.shape(rect(25, 17, 48, 74, 3), 'bordo', 0, hatch=0, hl=0, line=1.3)
        [t.ink([(25 + i * 9 - 40, 17), (25 + i * 9 + 34, 91)], 1.1, False, sm=0, clip=m) for i in range(10)]; [t.ink([(25 + i * 9 + 34, 17), (25 + i * 9 - 40, 91)], 1.1, False, sm=0, clip=m) for i in range(10)]; t.shape(ell(49, 54, 13, 16), 'krem', 2, hatch=.4, hl=0, line=1.3); t.shape('M49 42C55 50 59 54 56 60C54 64 50 62 49 60C48 62 44 64 42 60C39 54 43 50 49 42ZM47 60H51L53 67H45Z', INK, 0, hatch=0, hl=0, line=.8)


@item('dice_pair')
def f(t):
    with t(rot=-13, dx=-17, dy=14):
        zar(t, 50, 50, 1)
    with t(rot=17, dx=24, dy=-17, s=.8):
        zar(t, 50, 50, 1)


@item('brass_key')
def f(t):
    with t(rot=40):
        t.shape(ell(50, 6, 20, 19) + ell(50, 6, 11.4, 10.6), 'altin', 4, hl=2); [t.shape(ell(x, y, 5), 'altin', 1.4, hatch=0, hl=.8, line=1.2) for x, y in ((50, -15), (29, 6), (71, 6))]; t.shape(rect(45.4, 24, 9.2, 80, 1), 'altin', 3, hl=1.6); [t.shape(rect(42, y, 16, 5, 2), 'altin', 1.4, hatch=0, hl=.8, line=1.2) for y in (28, 37)]; t.shape(poly((54, 76), (76, 76), (76, 83), (69, 83), (69, 89), (76, 89), (76, 100), (54, 100)), 'altin', 3, hl=1.4)
    zincir(t, [(66, 14), (84, 10), (94, 22)], 'celik', 3.6); t.shape(poly((84, 24), (102, 28), (98, 52), (80, 48)), 'kagit', 2.4, hatch=.5, hl=0, line=1.3); t.text('9', 91, 38, 15, 'koyu', rot=12)


@item('prayer_book')
def f(t):
    with t(rot=-9):
        t.shape(rect(18, 10, 70, 86, 2), 'krem', 3, dark=.36, hl=0); [t.ink([(84.5, 14 + i * 4), (88, 14.4 + i * 4)], .8, False, sm=0) for i in range(20)]; t.shape('M12 4H80C84 4 84 8 84 10V88C84 92 82 92 80 92H16C10 92 8 88 8 84V10C8 6 10 4 12 4Z', 'siyah', 7, hl=3); t.ink([(17, 5), (17, 91)], 1.4, False); t.cizgi(rect(24, 12, 52, 72, 2), 1.0)
        t.shape('M46 24H54V38H66V46H54V70H46V46H34V38H46Z', 'altin', 2, hatch=.4, hl=1, line=1.2); t.shape(rect(80, 40, 12, 14, 2), 'altin', 2, hatch=0, hl=1, line=1.3); t.shape(ribbon([(40, 92), (41, 102), (37, 110)], 5), 'kiremit', 1, hatch=0, hl=0, line=1.2)


@item('pocket_book')
def f(t):
    with t(rot=8):
        t.shape(rect(16, 8, 70, 86, 3), 'krem', 3, dark=.34, hl=0); t.shape('M10 4H76C82 4 82 8 82 10V86C82 90 80 90 78 90H10C6 90 6 86 6 84V10C6 6 8 4 10 4Z', 'deri', 7, hl=3.2); t.shape(rect(58, 3.6, 10, 86.6, 0), 'bordo', 3, hatch=.5, hl=0, line=1.3); t.shape(rect(18, 20, 32, 20, 2), 'krem', 2, dark=.24, hatch=0, hl=0, line=1.2); satir(t, 22, 27, 23, 2, 6)
    with t(rot=-24, dx=4, dy=8):
        t.shape(rect(20, 70, 66, 9, 1), 'hardal', 2.4, hl=1.4); t.ink([(22, 74.5), (84, 74.5)], .8, False); t.shape(poly((20, 70), (20, 79), (6, 74.5)), 'krem', 0, hatch=0, hl=0, line=1.3); t.fill(poly((11, 73), (11, 76), (6, 74.5)), INK); t.shape(rect(84, 70, 8, 9, 2), 'pembe', 1.4, hatch=0, hl=0, line=1.2)


@item('ticket_stub')
def f(t):
    with t(rot=-13):
        t.shape('M2 26H88L92 32L87 38L92 44L87 50L92 56L87 62L92 68L88 74H2C2 66 8 64 8 60C8 54 2 54 2 50C2 46 8 46 8 40C8 36 2 34 2 26Z', 'hardal', 5, dark=.36, hl=0); t.cizgi(rect(13, 31, 68, 38, 1), 1.0); t.text('RAILWAY', 47, 40, 11, 'koyu', maxw=56); t.ink([(18, 47.5), (76, 47.5)], .9, False); t.text('ONE WAY', 40, 57, 10, 'bordo', 'kalin', maxw=44); t.shape(ell(72, 59, 5.4), INK, 0, hatch=0, hl=0, line=1); t.ink([(18, 65), (56, 65)], .9, False)


# ------------------------------------------------ yolluk
@item('hardtack')
def f(t):
    for dx, dy, r, c in ((10, -16, 9, 'deri'), (-6, 12, -8, 'hardal')):
        with t(dx=dx, dy=dy, rot=r):
            t.shape([[(50 + 40 * (abs(math.cos(a)) ** .42) * math.copysign(1, math.cos(a)) * (1 + .018 * math.sin(a * 26)), 50 + 32 * (abs(math.sin(a)) ** .42) * math.copysign(1, math.sin(a)) * (1 + .018 * math.sin(a * 26))) for a in np.linspace(0, 2 * math.pi, 140)]], c, 6, dark=.36, hl=3); [t.fill(ell(22 + i * 14, 32 + j * 12, 1.9), INK) for i in range(5) for j in range(4)]
    t.inks([[(76, 34), (68, 42), (72, 50)]], 1.4); [t.shape(ell(x, y, 3, 2.2, 20), 'hardal', .8, hatch=0, hl=0, line=1) for x, y in ((92, 92), (84, 98), (6, 24))]


@item('sardines')
def f(t):
    t.shape(rect(4, 34, 92, 58, 16), 'celik', 7, hl=3); t.shape(rect(10, 39, 80, 46, 12), 'koyu', 0, hatch=0, hl=0, line=1.4)
    for i in range(4):
        y = 46 + i * 10; t.shape(f'M14 {y}C26 {y - 7} 62 {y - 7} 78 {y}L86 {y - 4}V{y + 5}L78 {y + 1}C62 {y + 8} 26 {y + 8} 14 {y}Z', 'gok' if i % 2 else 'acik', 2.4, hatch=.6, hl=1.6, line=1.2); t.fill(ell(21, y - 1, 1.3), INK); t.ink([(28, y - 3), (30, y + 1), (28, y + 4)], .9)
    t.shape('M8 34C10 22 22 14 40 14H92C98 14 98 22 92 24H44C32 25 26 30 24 38Z', 'celik', 4, hl=2.4); t.shape(ell(30, 23, 10, 8) + ell(30, 23, 4, 3), 'acik', 2, hl=1, line=1.4); t.text('SARDINES', 68, 19, 7.4, 'bordo', maxw=40)


@item('boiled_egg')
def f(t):
    t.shape('M30 14C44 14 58 36 58 54C58 70 46 80 32 80C18 80 6 70 6 54C6 36 18 14 30 14Z', 'krem', 8, dark=.3, hl=4); t.inks([[(12, 44), (20, 50), (26, 44), (34, 52), (42, 46), (56, 52)], [(20, 50), (22, 60)], [(42, 46), (46, 36)]], 1.4, taper=False, sm=0)
    with t(rot=12):
        t.shape('M72 40C86 40 98 56 98 72C98 86 86 96 72 96C58 96 46 86 46 72C46 56 58 40 72 40Z', 'beyaz', 6, dark=.26, hl=0); t.shape(ell(72, 74, 13, 12.4), 'altin', 4, hl=2.4, line=1.3); [t.fill(ell(x, y, 1), INK) for x, y in ((60, 56), (82, 54), (88, 68), (56, 70))]


# ------------------------------------------------ para (bildirimde; js/ui.js gain)
@item('cash')
def f(t):
    with t(rot=-12):
        for dx, dy in ((7, -9), (3, -4)):
            t.shape(rect(2 + dx, 28 + dy, 92, 48, 2), 'ada', 3, dark=.4, hatch=.6, hl=0)
        t.shape(rect(2, 28, 92, 48, 2), 'ada', 5, dark=.4, hl=2.4); t.cizgi(rect(7, 33, 82, 38, 2), 1.2); t.shape(ell(48, 52, 15, 14), 'kagit', 3, hatch=.5, hl=0, line=1.4); t.text('$', 48, 52, 22, 'koyu', 'kalin'); [t.text('1', x, y, 11, 'koyu', 'kalin') for x, y in ((15, 41), (81, 41), (15, 64), (81, 64))]
    sikke(t, 80, 80, 17, 'altin')
