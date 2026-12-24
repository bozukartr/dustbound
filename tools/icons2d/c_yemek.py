"""Yiyecek ve içecek"""
from firca import *
from c_sise import yaprak, etiket


def buhar(t, x, y, n=3, h=22, d=11):
    for i in range(n):
        a = x + (i - (n - 1) / 2) * d; t.shape(ribbon([(a, y), (a + 4, y - h * .3), (a - 4, y - h * .62), (a + 2, y - h)], 3.6, lambda u: .35 + math.sin(math.pi * u) * .8), 'krem', 0, hatch=0, hl=0, line=1.0)


@item('bread')
def f(t):
    with t(rot=-14):
        m = t.shape('M4 54C2 36 24 30 50 30C76 30 98 36 96 54C95 70 80 72 50 72C20 72 5 70 4 54Z', 'deri', 9, hl=4)
        for i in range(4):
            x = 20 + i * 18; t.shape(ribbon([(x + 8, 31), (x + 4, 42), (x - 2, 53)], 9, lambda u: math.sin(math.pi * (.08 + .84 * u)) ** .7), 'krem', 2, dark=.3, hatch=.6, hl=0, line=1.1, clip=m)
        [t.fill(ell(x, y, .7), 'krem', clip=m) for x, y in ((14, 50), (30, 62), (45, 58), (62, 63), (82, 56), (88, 48), (52, 66), (38, 40))]


@item('bun')
def f(t):
    t.shape('M8 62C6 34 28 22 52 22C80 22 96 38 94 62C93 80 76 88 50 88C24 88 9 80 8 62Z', 'hardal', 9, hl=5); [t.ink(q, 1.5) for q in ([(20, 64), (30, 44), (52, 36), (74, 44), (82, 62), (72, 76), (50, 80), (34, 72), (32, 60), (42, 50), (56, 50), (66, 58), (62, 68), (52, 68), (48, 62)],)]
    t.shape('M22 38C28 28 46 24 58 26C74 28 84 36 86 46C82 50 78 44 74 48C70 58 66 46 60 46C54 46 56 58 50 57C44 56 46 44 40 44C34 45 34 54 28 52C22 50 26 44 22 38Z', 'beyaz', 2.4, dark=.25, hatch=.4, hl=0, line=1.2)


@item('pie', 'fe_venison_pie')
def f(t, id):
    v = id != 'pie'; t.shape('M10 56L20 84Q22 90 30 90H70Q78 90 80 84L90 56Z', 'celik', 6, hl=2); [t.ink([(26 + i * 12, 62), (29 + i * 10.5, 84)], 1.0) for i in range(5)]
    m = t.shape('M6 54C6 32 26 22 50 22C74 22 94 32 94 54C94 62 6 62 6 54Z', 'kahve' if v else 'bordo', 5, hl=0)
    if v:
        t.shape('M8 54C8 34 28 24 50 24C72 24 92 34 92 54Z', 'hardal', 7, hl=4); [t.shape(ribbon([(50 + q * 5, 40), (50 + q * 13, 34 + abs(q) * 3), (50 + q * 20, 42)], 5, lambda u: math.sin(math.pi * (.1 + .8 * u))), 'kahve', 0, hatch=0, hl=0, line=1) for q in (-1, 1)]; yaprak(t, 50, 40, 15, 7, -90, 'deri'); yaprak(t, 50, 42, 13, 6, 30, 'deri'); yaprak(t, 50, 42, 13, 6, 150, 'deri')
    else:
        [t.fill(ell(x, y, 3), 'kiremit', clip=m) for x, y in ((24, 44), (36, 36), (50, 32), (64, 36), (76, 44), (42, 48), (58, 48), (30, 54), (70, 54))]; L = [((4 + i * 17, 62), (26 + i * 17, 18)) for i in range(5)] + [((18 + i * 17, 18), (42 + i * 17, 62)) for i in range(-1, 4)]; [t.shape(ribbon([a, b], 6.5, None, 0), 'hardal', 1.6, hatch=.5, hl=0, line=1.1, clip=m) for a, b in L]; t.cizgi('M6 54C6 32 26 22 50 22C74 22 94 32 94 54', 1.6)
    [t.shape(ell(10 + i * 10, 57, 6.4, 5.6), 'hardal', 2.4, hl=1.2, line=1.2) for i in range(9)]; buhar(t, 50, 18, 3, 16, 14)


@item('sausage')
def f(t):
    def so(P, r=0):
        t.shape(ribbon(P, 19, lambda u: min(1, .45 + 5 * u, .45 + 5 * (1 - u))), 'kiremit', 6, hl=2.6); x, y = P[0]; X, Y = P[-1]; t.shape(ell(x, y, 3, 2.4), 'krem', 0, hatch=0, hl=0, line=1); t.shape(ell(X, Y, 3, 2.4), 'krem', 0, hatch=0, hl=0, line=1)
    so([(8, 34), (24, 52), (48, 56), (74, 46), (92, 22)]); so([(6, 60), (24, 78), (50, 82), (78, 72), (96, 48)]); t.inks([[(30, 74), (38, 77)], [(52, 80), (62, 77)], [(30, 48), (38, 51)], [(56, 53), (66, 49)]], 1.2)


@item('bacon')
def f(t):
    for dy, r in ((-17, -5), (15, 4)):
        with t(dy=dy, rot=r):
            E = lambda o: [(4 + i * 7.7, 50 + o + 6 * math.sin(i * 1.15)) for i in range(13)]; Q = smooth(E(-13)) + smooth(E(13))[::-1]; m = t.shape([Q + [Q[0]]], 'kiremit', 4, hl=0); [t.fill(ribbon(E(o), w, lambda u: .7 + .4 * math.sin(u * 14 + o)), 'krem', clip=m) for o, w in ((-9, 4.5), (0, 5.5), (9.5, 4))]; t.tara(m * (1 - t.maske(tr([Q + [Q[0]]], dx=-2.5, dy=-4))), .8 + 0 * t.xx); t.cizgi([Q + [Q[0]]], 1.6)


@item('candy')
def f(t):
    def ak(x, y, r, c, a):
        with t(dx=x - 50, dy=y - 50, rot=a, s=r / 20):
            for q in (-1, 1):
                with t(sx=q):
                    t.shape('M66 50C72 40 78 32 90 30C88 36 92 40 90 46C94 50 90 54 92 60C88 64 92 68 90 72C78 68 72 60 66 50Z', mix(c, 'krem', .35), 4, hl=1.4); t.inks([[(70, 48), (84, 38)], [(71, 50), (87, 51)], [(70, 53), (84, 63)]], 1.2)
            m = t.shape(ell(50, 50, 20), 'krem', 0, hatch=0, hl=0, line=0)
            for i in range(6):
                b = i * 60; t.fill([smooth([(50, 50)] + [(50 + q * math.cos(math.radians(b + q * 3.2)), 50 + q * math.sin(math.radians(b + q * 3.2))) for q in (7, 14, 21)], 6) + smooth([(50 + q * math.cos(math.radians(b + 30 + q * 3.2)), 50 + q * math.sin(math.radians(b + 30 + q * 3.2))) for q in (21, 14, 7)] + [(50, 50)], 6)], c, clip=m)
            t.tara(m * (1 - t.maske(ell(45, 43, 20))), .85 + 0 * t.xx); t.cizgi(ell(50, 50, 20), 1.6); t.fill(ell(42, 41, 4, 2.6, -40), 'beyaz')
    ak(36, 30, 18, 'kiremit', -24); ak(66, 52, 17, 'yesil', 20); ak(34, 76, 16, 'hardal', -8)


@item('jerky')
def f(t):
    for i, (dy, r, c) in enumerate(((-24, 5, 'bordo'), (-3, -6, 'kahve'), (19, 4, 'bordo'))):
        with t(dy=dy, rot=r):
            t.shape(f'M5 50C12 38 20 44 30 41C44 36 54 44 66 40C78 36 88 40 95 {46 + i}C92 58 86 62 74 59C62 56 52 64 40 60C28 58 12 66 5 50Z', c, 5, hl=2.6); t.inks([[(14, 50), (28, 48), (42, 51)], [(50, 48), (66, 50), (82, 47)], [(30, 55), (46, 56)]], 1.2)
    t.shape(ribbon([(46, 10), (52, 50), (47, 92)], 6), 'krem', 1.4, hatch=0, hl=0, line=1.2); t.shape('M50 40C40 30 30 34 34 42C38 48 46 46 50 44C56 34 68 32 68 42C66 50 56 48 50 44Z', 'krem', 1.6, hatch=0, hl=0, line=1.2)


@item('apple')
def f(t):
    m = t.shape('M50 26C40 17 20 18 13 34C5 53 17 82 34 91C41 95 46 91 51 91C56 91 61 95 68 91C86 81 96 52 87 34C79 18 60 17 50 26Z', 'kiremit', 9, hl=5, step=2.7)
    t.strokes([(28 + i * 5.4, 36 + abs(i - 4) * 1.5, 88 - (i - 4) * 5, 20 + (i * 7) % 16, (i - 4) * .5) for i in range(9)], 'hardal', 1.2, m); t.fill('M22 36C28 27 36 26 42 29C34 32 28 38 26 48C22 45 20 41 22 36Z', '#d8804a', clip=m)
    t.ink([(38, 27), (45, 31), (52, 31), (61, 27)], 2.0); t.shape(ribbon([(50, 30), (51, 20), (57, 9)], 4.6, lambda u: .8 + .6 * u), 'kahve', 1.5, hatch=0, hl=.8)
    yaprak(t, 55, 19, 38, 19, -18, 'yesil', sh=4); [t.ink([(65 + i * 7, 15 - i * 2), (68 + i * 7, 9 - i)], .7) for i in range(3)]


@item('berries')
def f(t):
    yaprak(t, 48, 34, 40, 20, 205, 'yesil', sh=4); yaprak(t, 54, 32, 42, 20, -28, 'zeytin', sh=4); t.ink([(50, 8), (51, 24), (50, 36)], 2.2)
    for x, y, r in ((50, 40, 15), (26, 52, 14), (75, 53, 14), (38, 70, 15), (63, 72, 15), (50, 56, 14), (20, 78, 11), (82, 78, 11)):
        t.shape(ell(x, y, r), 'lacivert', r * .42, hl=r * .16, step=2.2); t.fill(tr([[(r * .30 * (1 if i % 2 == 0 else .45) * math.cos(i * math.pi / 5), r * .30 * (1 if i % 2 == 0 else .45) * math.sin(i * math.pi / 5)) for i in range(11)]], dx=x + r * .1, dy=y - r * .3, cx=0, cy=0), INK); t.fill(ell(x - r * .42, y - r * .30, r * .16, r * .12, -30), 'gok')


@item('corn')
def f(t):
    with t(rot=20):
        m = t.shape('M50 4C64 10 70 34 68 58C67 78 60 90 50 92C40 90 33 78 32 58C30 34 36 10 50 4Z', 'altin', 7, hl=0)
        for j in range(13):
            y = 12 + j * 6; [t.cizgi(ell(33 + i * 6.8 + (j % 2) * 1.4, y, 3.5, 3.1), .8, m) for i in range(6)]
        t.cizgi('M50 4C64 10 70 34 68 58C67 78 60 90 50 92C40 90 33 78 32 58C30 34 36 10 50 4Z', 1.6)
        t.shape('M50 98C30 96 14 74 16 44C17 34 20 28 20 28C26 44 32 56 40 66C46 74 50 86 50 98Z', 'yesil', 6, hl=3); t.shape('M50 98C70 96 86 74 84 40C83 30 78 24 78 24C74 42 68 56 60 66C54 74 50 86 50 98Z', 'zeytin', 6, hl=2); t.inks([[(22, 42), (30, 66), (46, 92)], [(80, 38), (72, 64), (54, 92)], [(28, 52), (36, 72), (48, 90)]], 1.0); t.shape('M44 92H56L55 104H45Z', 'ada', 2, hl=0)


@item('chocolate')
def f(t):
    with t(rot=12):
        t.shape(rect(22, 4, 56, 50, 2), 'koyu', 5, hl=0); [t.shape(rect(25 + i * 17.6, 7 + j * 15, 15.4, 13, 1.5), 'kahve', 3, hl=1.6, line=1.1, hatch=.6) for i in range(3) for j in range(3) if (i, j) != (2, 0)]; t.fill(rect(60, 3, 22, 16), 'krem', k=0)
        t.shape('M16 44L24 38L30 44L38 37L46 44L54 37L62 44L70 38L76 43L84 39V56H16Z', 'acik', 3, hl=0); t.shape(rect(16, 50, 68, 46, 2), 'bordo', 6, hl=3); t.cizgi(rect(20, 54, 60, 38, 1), .1); t.fill(rect(21, 55, 58, 1.4), 'altin'); t.fill(rect(21, 90, 58, 1.4), 'altin'); t.text('FINE', 50, 63, 8, 'altin', 'fell'); t.text('CHOCOLATE', 50, 74, 12, 'krem', maxw=56); t.text('New York', 50, 84, 8, 'altin', 'el')


@item('cheese')
def f(t):
    t.shape('M6 56L66 22C82 26 94 38 96 50L96 82L6 86Z', 'altin', 0, hatch=0, hl=0); t.shape('M6 56L66 22C82 26 94 38 96 50Z', mix('altin', 'krem', .4), 3, dark=.3, hl=0); m = t.shape('M6 56L96 50V82L6 86Z', 'altin', 7, hl=0)
    [(t.shape(ell(x, y, rx, ry), 'pas', 0, hatch=0, hl=0, line=1.2), t.fill(ell(x + rx * .18, y + ry * .25, rx * .72, ry * .66), 'hardal')) for x, y, rx, ry in ((28, 70, 8, 7), (56, 64, 6, 5), (74, 73, 8.5, 7), (45, 79, 4, 3.4), (88, 60, 4.4, 4))]; [t.shape(ell(x, y, rx, ry), 'hardal', 0, hatch=0, hl=0, line=1.1) for x, y, rx, ry in ((60, 38, 6, 3.4), (78, 42, 4, 2.4), (44, 47, 3.6, 2))]


@item('pastry')
def f(t):
    t.shape('M4 84C4 92 96 92 96 84C96 78 4 78 4 84Z', 'acik', 3, hl=0); t.shape('M10 46L80 34V74L10 86Z', 'krem', 0, hatch=0, hl=0); [t.shape(f'M10 {54 + i * 12}L80 {42 + i * 11.5}V{49 + i * 11.5}L10 {61 + i * 12}Z', 'hardal' if i != 1 else 'pembe', 2, hatch=.6, hl=0, line=1.1) for i in range(3)]; t.shape('M80 34L94 44V80L80 74Z', 'krem', 3, hl=0); t.shape('M10 46C8 38 14 34 22 32L64 20C78 18 92 26 94 44C94 50 88 46 86 50C84 56 80 46 76 44C70 42 68 54 62 52C56 50 56 44 50 48C46 56 42 56 38 52C34 48 30 60 24 58C18 56 18 50 14 52C10 54 10 50 10 46Z', 'beyaz', 5, dark=.25, hl=0)
    t.shape(ell(56, 18, 10), 'kiremit', 4, hl=2); t.ink([(56, 9), (60, 2), (70, 0)], 1.6); t.fill(ell(52, 14, 2.6, 1.8, -30), 'krem')


# ------------------------------------------------ et
def pirzola(t, pis):
    a, y = ('kiremit', 'krem') if not pis else ('kahve', 'hardal'); D = 'M12 44C10 22 34 8 60 12C86 16 98 36 92 54C88 66 76 66 68 70C58 76 60 90 44 90C24 90 13 66 12 44Z'; t.shape(D, y, 7, hl=0); m = t.shape('M20 44C19 28 38 17 59 20C80 24 90 38 85 50C81 59 71 59 63 64C54 70 54 82 44 82C30 81 21 62 20 44Z', a, 6, hl=3, line=1.2)
    t.shape('M40 16C44 30 42 40 32 56L38 62C46 52 56 48 72 60L78 56C66 44 56 42 50 36C48 28 50 22 50 16Z', 'beyaz', 2, dark=.25, hatch=.4, hl=0, line=1.3)
    if pis:
        [t.fill(ribbon([(14 + i * 17, 76 - i * 1), (42 + i * 17, 8)], 4.4, None, 0), INK, clip=m, k=.85) for i in range(4)]; t.shape('M40 16C44 30 42 40 32 56L38 62C46 52 56 48 72 60L78 56C66 44 56 42 50 36C48 28 50 22 50 16Z', 'krem', 2, dark=.3, hatch=.4, hl=0, line=1.3); buhar(t, 74, 12, 2, 14, 12)
    else:
        t.inks([[(26, 36), (30, 30), (36, 28)], [(62, 28), (72, 31), (78, 38)], [(40, 72), (46, 70), (50, 62)]], 1.0); [t.fill(ribbon(q, 2, lambda u: math.sin(math.pi * u)), 'pembe', clip=m) for q in ([(24, 50), (28, 60), (36, 70)], [(60, 34), (68, 40), (76, 44)])]


@item('raw_big')
def f(t):
    pirzola(t, False)


@item('cooked_big')
def f(t):
    pirzola(t, True)


def but(t, pis):
    a = 'kiremit' if not pis else 'pas'; t.shape('M60 40L78 20C74 12 82 4 88 10C96 6 100 16 92 22C94 30 86 32 82 28L68 48Z', 'beyaz', 3, dark=.28, hatch=.5, hl=0); m = t.shape('M68 34C82 46 78 74 56 88C36 98 10 92 7 72C4 52 22 40 38 36C50 33 58 26 68 34Z', a, 10, hl=5)
    if pis:
        t.inks([[(24, 56), (34, 48), (46, 46)], [(20, 70), (32, 66)], [(40, 78), (54, 72), (64, 60)]], 1.4); [t.fill(ell(x, y, 1.1), 'altin', clip=m) for x, y in ((30, 60), (44, 58), (54, 50), (38, 70), (22, 78))]; buhar(t, 30, 34, 3, 24, 13)
    else:
        t.shape('M12 60C20 46 36 44 46 42C40 50 26 52 20 66C16 74 10 70 12 60Z', 'krem', 2, dark=.3, hatch=0, hl=0, line=1, clip=m); t.inks([[(34, 66), (46, 60), (58, 50)], [(30, 80), (46, 76), (62, 62)]], 1.2)


@item('raw_game')
def f(t):
    but(t, False)


@item('cooked_game')
def f(t):
    but(t, True)


def tavuk(t, pis):
    c = 'pas' if pis else 'pembe'
    if pis:
        t.shape('M2 82C6 94 94 94 98 82C92 76 8 76 2 82Z', 'celik', 4, hl=1.6)
    t.shape('M12 62C10 36 32 20 54 24C80 28 92 48 86 68C82 82 66 84 46 84C26 84 13 78 12 62Z', c, 9, hl=5); t.shape('M56 52C70 42 86 52 82 66C78 78 62 76 56 70C50 64 50 58 56 52Z', c, 5, hl=2.4); t.shape('M78 56L90 44C88 38 94 34 97 38C102 38 102 46 97 47L85 63Z', 'beyaz', 2, dark=.25, hatch=0, hl=0, line=1.3); t.shape('M26 46C36 40 48 46 50 56C46 64 32 64 26 58C22 54 22 50 26 46Z', c, 4, hl=2); t.ink([(30, 56), (38, 52), (46, 56)], 1.1)
    if pis:
        t.inks([[(34, 32), (46, 29)], [(64, 34), (74, 42)], [(24, 70), (38, 74)]], 1.3); buhar(t, 46, 18, 3, 16, 14); yaprak(t, 14, 84, 18, 8, -14, 'yesil')
    else:
        [t.fill(ell(x, y, .9), 'bordo') for x, y in ((36, 34), (46, 30), (58, 34), (66, 42), (28, 40), (22, 66), (34, 74), (48, 76))]


@item('raw_bird')
def f(t):
    tavuk(t, False)


@item('cooked_bird')
def f(t):
    tavuk(t, True)


@item('stew')
def f(t):
    t.shape(ribbon([(64, 46), (80, 24), (96, 8)], 7, lambda u: .8 + .4 * u), 'deri', 2.4, hl=1.2); t.shape('M4 48C6 80 26 94 50 94C74 94 94 80 96 48Z', 'kahve', 10, hl=4); t.shape(ell(50, 48, 46, 14), 'deri', 0, hatch=0, hl=0); m = t.shape(ell(50, 49, 39, 10), 'pas', 2, hatch=.4, hl=0, line=1.2)
    [t.shape(ell(x, y, 6, 3.6, r), c, 1.4, hatch=0, hl=.8, line=1) for x, y, r, c in ((30, 48, 10, 'hardal'), (46, 53, -10, 'kahve'), (62, 46, 20, 'krem'), (74, 51, 0, 'hardal'), (40, 44, 0, 'krem'), (56, 54, 30, 'yesil'), (22, 51, 0, 'yesil'))]; t.inks([[(16, 66), (36, 80), (58, 84)], [(66, 82), (82, 70)]], 1.2); buhar(t, 38, 36, 3, 28, 14)


@item('coffee')
def f(t):
    t.cizgi(ribbon([(74, 48), (92, 46), (94, 64), (84, 78), (72, 78)], .1), 8.5); t.shape(ribbon([(73, 48), (91, 47), (92, 64), (83, 76), (71, 77)], 6.6), 'deniz', 2, hl=1.2, line=0); m = t.shape('M14 40H78L76 86Q75 94 66 94H26Q17 94 16 86Z', 'deniz', 8, hl=4); [t.fill(ell(x, y, 1), 'krem', clip=m) for x, y in ((24, 56), (34, 70), (44, 58), (56, 74), (66, 56), (28, 84), (48, 86), (62, 66), (38, 50), (70, 80), (54, 50))]
    t.shape(ell(46, 40, 32, 9), 'krem', 0, hatch=0, hl=0); t.shape(ell(46, 41, 27, 6.4), 'koyu', 0, hatch=0, hl=0, line=1.1); t.ink([(30, 41), (44, 44), (60, 41)], 1.2); buhar(t, 46, 32, 3, 28, 15)


@item('oysters')
def f(t):
    def ist(x, y, s, r):
        with t(dx=x - 50, dy=y - 50, s=s, rot=r):
            t.shape('M50 92C34 92 10 70 8 46C6 28 16 24 20 28C22 14 36 10 42 18C48 6 62 8 64 18C74 10 86 18 84 30C94 30 96 44 90 56C84 74 66 92 50 92Z', 'demir', 9, hl=0); t.shape('M50 82C38 82 20 66 18 48C17 36 26 30 38 30C52 24 70 26 78 38C84 52 64 82 50 82Z', 'krem', 5, dark=.25, hl=0, line=1.6); t.shape('M46 68C36 66 32 54 40 46C50 38 66 42 66 54C66 64 56 70 46 68Z', 'ada', 5, hl=2.4, line=1.6); t.inks([[(40, 58), (48, 54), (60, 56)]], 1.4)
    ist(30, 36, .60, -22); ist(72, 38, .56, 24); ist(50, 70, .60, 4); from c_sise import limon; limon(t, 86, 76, 12)


def cekirdek(t, x, y, a, s=1.0):
    t.shape(ell(x, y, 7 * s, 4.8 * s, a), 'kahve', 2 * s, hatch=0, hl=.9 * s, line=1.1); c, q = math.cos(math.radians(a)), math.sin(math.radians(a)); t.ink([(x - 6 * s * c, y - 6 * s * q), (x + .8 * q, y - .8 * c), (x + 6 * s * c, y + 6 * s * q)], 1.3)


def torba(t, c):
    t.shape('M22 34C18 46 10 62 12 80C13 92 24 96 48 96C72 96 83 92 84 80C86 62 78 46 74 34Z', c, 9, hl=4); t.shape('M18 24C24 18 72 18 78 24C82 30 80 38 74 40C60 44 36 44 22 40C16 38 14 30 18 24Z', c, 4, hl=2)


@item('fine_coffee', 'fe_dark_roast')
def f(t, id):
    d = id != 'fine_coffee'; c = 'demir' if d else 'deri'; [cekirdek(t, 28 + i * 10, 20 - (i * 5) % 8, i * 40) for i in range(5)]; torba(t, c); t.fill(ell(48, 27, 26, 6), INK); [cekirdek(t, 30 + i * 9, 25 - (i % 2) * 4, i * 57) for i in range(5)]; t.shape('M18 27C30 36 66 36 78 27C82 34 78 39 74 40C60 44 36 44 22 40C16 38 15 33 18 27Z', c, 3, hl=0)
    etiket(t, 23, 52, 50, 32, [('DARK', 13, 'krem'), ('ROAST', 11, 'altin')] if d else [('SAN LUIS', 11, 'bordo'), ('-', 3), ('COFFEE', 9, None, 'fell'), ('imported', 6, 'koyu', 'el')], 'bordo' if d else 'krem'); cekirdek(t, 90, 88, -20, 1.1); cekirdek(t, 78, 95, 30, 1.0)


# ------------------------------------------------ yol azıkları
@item('fe_corn_cake')
def f(t):
    t.shape('M4 66L20 52L38 60L60 50L80 60L97 58L90 80L74 94L52 90L30 97L10 86Z', 'krem', 5, dark=.25, hl=0); t.inks([[(12, 70), (24, 80)], [(82, 66), (76, 82)]], .9)
    for y in (66, 50, 34):
        t.shape(f'M16 {y}V{y + 10}C16 {y + 24} 84 {y + 24} 84 {y + 10}V{y}Z', 'hardal', 5, hl=0); t.shape(ell(50, y, 34, 12), 'altin', 3, hatch=.5, hl=2)
    t.inks([[(28, 30), (40, 40)], [(42, 26), (58, 42)], [(58, 25), (72, 37)]], 3.0, k=.8); t.shape('M44 28L58 24L62 32L48 36Z', 'krem', 2, dark=.2, hatch=0, hl=0, line=1.1)


@item('fe_fig_loaf')
def f(t):
    t.shape('M40 20C62 12 92 18 95 38C96 50 92 74 90 82L44 92Z', 'kahve', 8, hl=3); D = 'M8 40C4 22 22 14 38 18C54 20 58 32 53 44L52 88Q51 94 44 94H18Q10 94 10 88Z'; t.shape(D, 'deri', 0, hatch=0, hl=0); m = t.shape(tr(D, s=.86, cx=31, cy=56), 'krem', 3, dark=.25, hatch=.5, hl=0, line=1); [t.shape(ell(x, y, rx, ry, r), 'bordo', 1, hatch=0, hl=0, line=1, clip=None) for x, y, rx, ry, r in ((24, 34, 5, 4, 20), (40, 36, 4, 5, 0), (30, 52, 5.5, 4, -20), (44, 60, 3.6, 5, 10), (20, 66, 4, 5, 0), (34, 76, 5, 4, 30), (22, 84, 3.4, 3, 0))]; t.inks([[(64, 22), (62, 40)], [(76, 22), (75, 40)], [(86, 26), (86, 42)]], 1.4)


@item('fe_sage_tea')
def f(t):
    t.cizgi('M26 40C22 6 78 6 74 40', 5.4); t.cizgi(ribbon([(70, 74), (86, 68), (86, 50), (98, 42)], .1), 11); t.shape(ribbon([(68, 76), (84, 68), (85, 50), (97, 43)], 9, lambda u: 1.3 - .5 * u), 'deniz', 2.4, hl=1.2, line=0); t.shape('M18 58C16 46 28 40 50 40C72 40 84 46 82 58C84 82 72 94 50 94C28 94 16 82 18 58Z', 'deniz', 10, hl=5); t.shape('M28 42C30 30 70 30 72 42C62 47 38 47 28 42Z', 'cam', 3, hl=1.6); t.shape(ell(50, 30, 5, 4.4), 'altin', 1.6, hatch=0, hl=.8); t.shape(ribbon([(38, 15.6), (50, 12.6), (62, 15.6)], 6), 'deri', 1.6, hatch=0, hl=1)
    [yaprak(t, 48, 82, 26, 11, a, 'ada') for a in (-130, -92, -54)]; buhar(t, 95, 34, 1, 24)


@item('fe_salt_biscuit')
def f(t):
    def pk(dx, dy, r):
        with t(dx=dx, dy=dy, rot=r):
            t.shape(rect(20, 22, 60, 56, 5), 'krem', 6, dark=.32, hl=0); [t.fill(ell(31 + i * 12.6, 33 + j * 11.4, 1.7), 'kahve') for i in range(4) for j in range(4)]; t.cizgi(rect(24, 26, 52, 48, 3), .8)
    pk(12, -10, 16); pk(-8, 10, -8); t.shape('M58 82L70 74L78 84L68 92Z', 'krem', 2.4, dark=.3, hatch=0, hl=0, line=1.2); [t.fill(ell(x, y, 1.3), 'krem') for x, y in ((84, 88), (88, 82), (80, 94))]
