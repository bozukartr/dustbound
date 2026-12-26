"""Silahlar (2:1 kare, namlu sağa) ve dinamit"""
from firca import *


def damar(t, L, w=.9, clip=None):
    [t.ink(q, w, clip=clip) for q in L]


def tabanca(t, c, c2, kabza, nam=184, us=False, sus=None):
    with t(rot=-8, cx=100, cy=50):
        t.shape(f'M70 27H{nam}V37H70Z', c, 4, hl=2, ang=-80)
        if us:
            t.shape(f'M104 21H{nam - 2}V27H104Z', c, 2, hl=1); t.shape('M56 16L70 14V24H58Z', c2, 2, hl=1)
        else:
            t.shape(rect(104, 39, 58, 6, 2), c2, 2, hl=1)
        t.shape(f'M{nam - 6} {21 if us else 28}L{nam - 3} {12 if us else 18}H{nam + 1}V{21 if us else 28}Z', c2, 1, hatch=0, hl=0)
        t.shape('M58 22H112V30L108 48H60L50 40Z', c, 5, hl=2); t.shape(rect(70, 23, 34, 24, 3), mix(c, 'beyaz', .35), 6, hl=2.5, step=2.2); [t.shape(rect(75, 28 + i * 7, 20, 3.6, 1.6), c2, 1, hatch=0, hl=0, line=.8) for i in range(3)]
        t.shape('M58 24C54 14 46 8 38 9C36 13 41 15 45 18C47 22 47 28 50 32Z', c2, 2.5, hl=1.2); t.cizgi(ribbon([(70, 47), (71, 62), (84, 67), (97, 60), (98, 47)], .1), 3.0); t.ink([(82, 48), (83, 54), (80, 59)], 2.4)
        t.shape('M50 32L62 47C58 56 52 64 50 78C49 86 44 90 36 91L24 89C18 88 17 82 21 77C32 64 36 50 42 38Z', kabza, 7, hl=3, step=2.4); damar(t, [[(41 - i * 4, 48 + i * 9), (46 - i * 4, 54 + i * 9), (47 - i * 4, 62 + i * 8)] for i in range(4)]); t.shape(ell(43, 64, 2.6), 'altin', 1, hatch=0, hl=0, line=1); t.ink([(114, 32), (nam - 8, 32)], .7, k=.7)
        if sus:
            [t.ink(q, 1.1) for q in ([(60, 34), (64, 29), (67, 34), (63, 38), (61, 35)], [(118, 34), (126, 30), (134, 34), (142, 30), (150, 34)])]


@item('cattleman', wide=True)
def f(t):
    tabanca(t, 'celik', 'demir', 'pas')


@item('schofield', wide=True)
def f(t):
    tabanca(t, 'acik', 'celik', 'kahve', 192, True, 1)


def dipcik(t, c, kuyruk='altin'):
    t.shape('M66 42C54 40 42 46 34 50L8 62C3 64 2 68 3 74L5 88C6 93 11 94 16 91L48 68C56 62 62 60 70 58Z', c, 7, hl=3, step=2.4); damar(t, [[(14, 70), (30, 62), (48, 52)], [(14, 80), (30, 72), (44, 62)], [(40, 62), (54, 54), (64, 50)]]); t.shape('M8 62C3 64 2 68 3 74L5 88C6 93 11 94 14 91C11 84 9 72 12 60Z', kuyruk, 2, hl=0)


def tufek(t, govde, namlu, tahta, uz, kisa=0, kuyruk='altin', kol=1, durbun=0, cift=0, sus=0, kundak=136, horoz2=0):
    with t(rot=-11, cx=100, cy=50):
        if cift:
            t.shape(f'M88 37H{uz}V42.5H88Z', namlu, 1.6, hl=1); t.shape(f'M88 42.5H{uz}V49H88Z', namlu, 2.4, hl=1.2)
        else:
            t.shape(f'M88 38H{uz}V45H88Z', namlu, 3, hl=1.4, ang=-80)
            if kisa:
                t.shape(rect(88, 47, kisa, 6, 1.5), namlu, 2.4, hl=1)
        t.shape(f'M88 44H{kundak}C{kundak + 4} 46 {kundak + 2} 54 {kundak - 4} 55L88 58Z', tahta, 4, hl=2); damar(t, [[(96, 49), (112, 47), (128, 49)], [(98, 54), (110, 52), (122, 53)]])
        if kol:
            t.cizgi(ribbon([(84, 56), (84, 68), (74, 72), (64, 66), (62, 58)], .1), 3); t.cizgi(ribbon([(62, 62), (50, 66), (38, 76), (34, 72), (44, 62), (58, 56)], .1), 2.8)
        else:
            t.cizgi(ribbon([(86, 56), (85, 68), (74, 71), (64, 64), (62, 56)], .1), 3)
        t.ink([(74, 56), (75, 62), (71, 67)], 2.4)
        if horoz2:
            t.ink([(80, 56), (81, 61), (78, 66)], 2.0)
        dipcik(t, tahta, kuyruk); t.shape('M62 38L70 35H92V57L84 60H66L60 54Z', govde, 5, hl=2.4); t.shape('M66 38C64 30 58 25 50 27C50 31 56 32 57 36L60 42Z', namlu, 2, hl=1)
        if horoz2:
            t.shape('M72 37C71 30 66 26 60 27C61 31 65 32 65 37Z', namlu, 1.6, hl=0)
        if kol and not durbun:
            t.shape(rect(75, 41, 13, 6, 1), namlu, 1.4, hatch=0, hl=0, line=1.1)
        [t.fill(ell(x, y, 1.2), INK) for x, y in ((68, 54), (88, 53))]
        if sus:
            t.ink([(66, 46), (71, 42), (74, 48), (69, 52), (68, 47)], 1.0); t.ink([(78, 52), (82, 49), (86, 53)], 1.0)
        for x in (kundak - 1, uz - 14 if kisa > 60 else None):
            if x:
                t.shape(rect(x, 36.5, 4.4, 18 if kisa or not cift else 14, 1), namlu, 1, hatch=0, hl=0, line=1.1)
        t.shape(f'M{uz - 7} 38L{uz - 4} 31H{uz - 1}V38Z', namlu, .6, hatch=0, hl=0, line=1.1)
        if durbun:
            t.shape('M56 21H64V30H56Z', 'altin', 1.6, hl=.8); t.shape(rect(62, 22.6, 76, 6, 1), 'altin', 2.4, hl=1.2); t.shape('M134 21L146 20V31L134 30Z', 'altin', 2, hl=1); t.fill(ell(146, 25.5, 1.8, 4.6), 'deniz'); [t.shape(rect(x, 28, 4, 11), namlu, .6, hatch=0, hl=0, line=1.1) for x in (76, 124)]


@item('repeater', wide=True)
def f(t):
    tufek(t, 'altin', 'demir', 'deri', 176, 74, 'altin', kundak=130)


@item('winchester', wide=True)
def f(t):
    tufek(t, 'acik', 'celik', 'pas', 196, 100, 'celik', sus=1, kundak=138)


@item('rifle', wide=True)
def f(t):
    tufek(t, 'celik', 'demir', 'kahve', 198, 0, 'demir', 0, durbun=1, kundak=162)


@item('shotgun', wide=True)
def f(t):
    tufek(t, 'celik', 'demir', 'pas', 182, 0, 'siyah', 0, cift=1, sus=1, kundak=132, horoz2=1)


@item('knife', wide=True)
def f(t):
    with t(rot=-12, cx=100, cy=50):
        D = 'M78 36H158C170 36 182 30 194 22C190 44 176 62 156 64H78Z'; t.shape(D, 'acik', 7, hl=0); t.fill('M80 37H158C170 37 181 32 190 26C182 36 170 43 156 44H80Z', 'beyaz', k=.8); t.ink([(84, 44), (130, 45), (166, 42), (184, 32)], 1.3); t.cizgi(D, 1.7); t.shape('M70 24C76 22 80 26 79 32V68C80 74 76 78 70 76C66 76 67 70 69 66V34C67 30 66 24 70 24Z', 'altin', 3, hl=1.4)
        t.shape('M69 37C54 33 40 34 28 37C18 38 8 34 5 42C3 52 4 62 10 66C18 68 24 62 34 62C48 62 58 66 69 63Z', 'kahve', 8, hl=3.4); damar(t, [[(16, 46), (34, 44), (56, 43)], [(14, 56), (32, 54), (58, 54)]]); [t.shape(ell(x, 50, 3), 'altin', 1, hatch=0, hl=.6, line=1.1) for x in (26, 52)]; t.ink([(6, 54), (-3, 62), (-2, 78), (4, 88)], 2.4); t.ink([(6, 54), (0, 70), (10, 80)], 2.2)


@item('bow', wide=True)
def f(t):
    with t(rot=-6, cx=100, cy=50):
        t.shape(ribbon([(6, 30), (10, 40), (28, 52), (58, 44), (84, 18), (100, 12), (116, 18), (142, 44), (172, 52), (190, 40), (194, 30)], 9, lambda u: .45 + .75 * math.sin(math.pi * u) ** .6), 'pas', 3.4, hl=1.6); t.ink([(9, 34), (100, 58), (191, 34)], 1.3, False, sm=0); t.shape(ribbon([(86, 18), (100, 13), (114, 18)], 13), 'kahve', 3, hl=1.4); t.inks([[(90 + i * 5, 9 + abs(i - 2) * 1.4), (91 + i * 5, 20 + abs(i - 2))] for i in range(5)], 1.0); [t.shape(ribbon([(x, 38), (x + d, 48)], 5), 'kiremit', .6, hatch=0, hl=0, line=1) for x, d in ((34, 3), (163, -3))]
    for y, r in ((76, -4), (90, 3)):
        with t(rot=r, cx=100, cy=y):
            t.shape(rect(22, y - 1.6, 150, 3.2), 'hardal', .8, hatch=0, hl=0, line=1.1); t.shape(poly((170, y - 6), (190, y), (170, y + 6), (174, y)), 'celik', 2, hatch=.6, hl=.8, line=1.3); t.shape(poly((14, y - 7), (40, y - 7), (50, y - 1), (24, y - 1)), 'kiremit', 1, hatch=0, hl=0, line=1.1); t.shape(poly((14, y + 7), (40, y + 7), (50, y + 1), (24, y + 1)), 'krem', 1, hatch=0, hl=0, line=1.1); t.inks([[(28, y - 6), (34, y - 1)], [(36, y - 6), (42, y - 1)], [(28, y + 6), (34, y + 1)], [(36, y + 6), (42, y + 1)]], .8, sm=0)


def cubuk(t, x, y, w, h):
    t.shape(rect(x, y, w, h, 2), 'kiremit', 4, hl=1.8); t.shape(ell(x + w / 2, y + 1.6, w / 2 - .6, 2.6), 'pas', 0, hatch=0, hl=0, line=1.1)


def fitil(t, P, kiv=True):
    t.shape(ribbon(P, 3), 'krem', .5, hatch=0, hl=0, line=1.1); x, y = P[-1]
    if kiv:
        [t.ink([(x + 4 * math.cos(a), y + 4 * math.sin(a)), (x + (13 if i % 2 else 9) * math.cos(a), y + (13 if i % 2 else 9) * math.sin(a))], 1.7) for i, a in enumerate(np.linspace(0, 6.283, 11)[:-1])]; t.shape([[(x + (7.5 if i % 2 else 3.4) * math.cos(i * math.pi / 8), y + (7.5 if i % 2 else 3.4) * math.sin(i * math.pi / 8)) for i in range(17)]], 'altin', 0, hatch=0, hl=0, line=1.1); t.fill(ell(x, y, 2.4), 'beyaz')


def demet(t):
    [cubuk(t, x, y, 17, 60) for x, y in ((24, 30), (42, 27), (60, 30))]; [cubuk(t, x, y, 18, 60) for x, y in ((14, 36), (32, 36), (50, 36), (68, 36))]
    for y in (48, 80):
        t.shape(f'M12 {y}C30 {y + 5} 70 {y + 5} 88 {y}V{y + 7}C70 {y + 12} 30 {y + 12} 12 {y + 7}Z', 'krem', 2, dark=.35, hatch=.6, hl=0, line=1.3); t.inks([[(16 + i * 9, y + 2), (20 + i * 9, y + 9)] for i in range(8)], .8)
    fitil(t, [(50, 30), (48, 18), (60, 14), (66, 4)])


@item('dynamite')
def f(t):
    demet(t)


@item('w_dynamite', wide=True)
def f(t):
    with t(dx=-34, s=.98):
        demet(t)
    with t(rot=78, dx=88, dy=4, s=.94):
        cubuk(t, 40, 24, 20, 72); t.shape(rect(39, 52, 22, 16), 'krem', 0, hatch=0, hl=0, line=1.1); t.text('TNT', 50, 60, 10, 'bordo'); fitil(t, [(50, 24), (52, 10), (42, 4), (46, -10)], False)


def halat(t, P, w=5.4, c='hardal', sm=10, kapali=False):
    """burgulu ip"""
    O = smooth(P, sm, kapali); t.shape(ribbon(O, w, None, 0), c, w * .28, hatch=0, hl=w * .16, line=1.3); L = 0; son = -9
    for i in range(1, len(O) - 1):
        dx, dy = O[i + 1][0] - O[i - 1][0], O[i + 1][1] - O[i - 1][1]; l = math.hypot(dx, dy) or 1; L += math.hypot(O[i][0] - O[i - 1][0], O[i][1] - O[i - 1][1])
        if L - son > w * .62:
            son = L; nx, ny = -dy / l, dx / l; t.ink([(O[i][0] - nx * w * .42 - dx / l * w * .22, O[i][1] - ny * w * .42 - dy / l * w * .22), (O[i][0] + nx * w * .42 + dx / l * w * .22, O[i][1] + ny * w * .42 + dy / l * w * .22)], .9, False, sm=0)


@item('lasso', wide=True)
def f(t):
    halat(t, [(28, 70), (10, 78), (4, 92)], 5.4); [halat(t, [(66 + rx * math.cos(a), 54 + dy + ry * math.sin(a)) for a in np.linspace(.4 + i, 6.68 + i, 22)], 5.4, sm=4) for i, (rx, ry, dy) in enumerate(((46, 30, 8), (43, 28, 3), (45, 29, -2), (41, 27, -7)))]
    halat(t, [(108, 58), (120, 66), (150, 78), (184, 66), (194, 42), (176, 18), (146, 12), (122, 28), (112, 48)], 5.4); t.shape(ell(112, 54, 6.4, 7.4), 'deri', 2, hatch=0, hl=1); t.fill(ell(112, 54, 2.4, 3.2), INK); [t.shape(ribbon([(x, y - 14), (x + 2, y + 14)], 9), 'deri', 1.6, hatch=.6, hl=1, line=1.3) for x, y in ((26, 50), (100, 62))]


@item('fists', wide=True)
def f(t):
    for q in (1, -1):
        with t(sx=q, s=1, cx=100, cy=50):
            t.shape('M12 28H46V80H12Z', 'lacivert', 6, hl=0); t.inks([[(18, 30), (17, 78)], [(26, 30), (26, 78)]], 1.0); t.shape('M40 24H56V84H40Z', 'krem', 3, dark=.32, hl=0); t.shape('M54 30C60 22 74 18 84 18H92V86H70C60 84 54 78 54 74Z', 'ten', 7, hl=3)
            for i, (y, h, x) in enumerate(((17, 19, 96), (34, 19, 99), (52, 18, 97), (69, 16, 93))):
                t.shape(rect(72, y, x - 72, h, 7), 'ten', 3.6, hl=1.6, hatch=.7); t.ink([(x - 9, y + 5), (x - 6, y + h / 2), (x - 9, y + h - 4)], 1.0)
            t.shape('M56 40C64 34 78 40 84 48C88 54 84 60 76 58C68 58 62 62 56 60Z', 'ten', 3.6, hl=1.8); t.ink([(78, 50), (82, 53), (79, 56)], 1.0)
    [t.ink([(100 + dx, y0), (100 + dx * 1.6, y1)], 2.4) for dx, y0, y1 in ((0, 10, 0), (-6, 12, 3), (6, 12, 3), (0, 90, 100), (-6, 89, 97), (6, 89, 97))]


# ateş: yatık duran meşale ve molotof (js/firetools.js)
@item('w_torch', wide=True)
def f(t):
    from c_alet import alev
    t.shape(ribbon([(16, 62), (134, 50)], 9.5, lambda u: 1.05 - .15 * u), 'kahve', 3.4, hl=1.7); t.inks([[(26, 60), (60, 56), (92, 54)], [(44, 63), (84, 58)]], 1); t.shape(ribbon([(20, 61.5), (46, 59)], 12, None, 0), 'deri', 3, hl=1.4); t.inks([[(24 + i * 6, 55.5 - i * .5), (26 + i * 6, 67.5 - i * .5)] for i in range(4)], 1)
    t.shape('M126 40C138 36 152 36 158 41V57C152 63 138 64 128 60C125 54 124 46 126 40Z', 'krem', 4, dark=.4, hl=1.5); t.inks([[(132, 38), (137, 61)], [(141, 37), (146, 61)], [(150, 37), (155, 58)]], 1.3); alev(t, 146, 47, 24, 62, 12)


@item('w_molotov', wide=True)
def f(t):
    from c_alet import alev
    with t(rot=80, cx=92, cy=52, s=1.1):
        t.shape('M72 46C72 36 82 32 84 22V8H100V22C102 32 112 36 112 46V94C112 100 107 103 101 103H83C77 103 72 100 72 94Z', 'yesil', 8, hl=3.2); t.fill('M96 34C104 38 109 40 109 48V93C109 98 105 100 101 100H92Z', mix('hardal', 'yesil', .28)); t.shape(rect(79, 58, 26, 26, 1.5), 'krem', 0, hatch=0, hl=0, line=1.2); t.inks([[(83, 64), (101, 64)], [(83, 70), (101, 70)], [(83, 76), (95, 76)]], .9); t.shape(rect(82.5, 5, 19, 6, 2), 'yesil', 1.6, hl=1); t.shape('M87 10L85 -3C84 -8 90 -6 92 -12C95 -6 100 -9 99 -2L97 10Z', 'krem', 2, dark=.35, hatch=.5, hl=0, line=1.4)
    alev(t, 163, 44, 14, 36, 6)
