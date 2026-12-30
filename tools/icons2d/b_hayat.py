"""Başarım simgeleri: itibar, aile, doğa, yaş (ikon.py ile tek stil)."""
from ikon import *
from c_alet import alev
from b_is import KALP, duman


@basarim('samaritan')
def f(t):
    isinlar(t, 54, 32, 27, 40, 12, 3, AN, 200, 340); S = tr(KALP, s=.52, dx=4, dy=-15); t.shape(S, KR, 4, hl=2.4, line=2.1)
    t.shape('M22 66C32 58 44 60 52 65C58 68 68 66 73 67C80 69 79 77 72 78L60 79C70 80 78 76 86 68C92 62 100 68 95 75C88 85 76 94 62 95C48 96 36 92 22 93Z', AN, 6, hl=0, line=2.1); t.ink([(48, 76), (56, 79.4), (64, 79)], 1.5); t.ink([(28, 68), (36, 65), (43, 66)], 1.2)
    t.shape('M-4 58H16V100H-4Z', KR, 4, hl=0, line=2); t.shape('M13 60H25V97H13Z', OR, 3, hl=0, line=1.9); t.shape(ell(19, 90, 1.9), AN, 0, hatch=0, hl=0, line=1.2)


@basarim('outlaw')
def f(t):
    t.shape('M14 5L86 3L88 40L85 62L88 92L74 95L66 91L54 97L40 92L28 96L12 93L15 60L12 34Z', AN, 6, hl=0, line=2.1); [t.shape(ell(x, 10, 2.2), KR, 0, hatch=0, hl=0, line=1.3) for x in (20, 80)]; t.fill(ribbon([(28, 13), (72, 12.4)], 5.2, None, 0), INK); t.fill(ribbon([(30, 85), (70, 85)], 4.4, None, 0), INK); t.cizgi('M22 22H78V78H22Z', 1.4); m = t.maske('M22.8 22.8H77.2V77.2H22.8Z')
    t.fill('M22 22H78V78H22Z', '#caa777', clip=m); t.shape('M26 82C28 68 40 64 50 64C60 64 72 68 74 82Z', KO, 2, hatch=.5, hl=0, line=1.7, clip=m); t.cizgi('M22 78H78', 1.4)
    t.shape('M37 42H63C64 56 60 68 50 68C40 68 36 56 37 42Z', AN, 3, hl=0, line=1.8); t.shape('M35 51C44 54 56 54 65 51C65 62 60 70 50 77C40 70 35 62 35 51Z', KR, 4, hl=1.2, line=1.8); [t.ink([(x, 47 + s), (x + 7 * d, 48.4 + s)], 2.2) for x, d, s in ((40, 1, 0), (60, -1, 0))]; [t.fill(ell(x, 49.4, 1.5, 1.2), INK) for x in (44, 56)]
    t.shape('M34 40C34 28 40 25 45 26C48 28 52 28 55 26C60 25 66 28 66 40Z', KO, 3, hatch=.5, hl=1.4, line=1.8); t.shape('M23 38C28 34 34 40 50 41C66 40 72 34 77 38C74 46 62 47 50 47C38 47 26 46 23 38Z', KO, 2, hatch=.4, hl=1.2, line=1.8); t.fill(ribbon([(35, 37), (50, 39), (65, 37)], 2), KR)


@basarim('saint')
def f(t):
    isinlar(t, 50, 48, 34, 58, 20, 3.2, OR, 0, 360, don=9)

    def kanat(y):
        for S in ('M36 66C24 72 10 70 0 58C12 60 22 58 32 52Z', 'M35 58C22 62 6 56 -2 42C10 48 22 48 33 44Z', 'M36 50C24 50 10 42 4 26C14 36 26 38 37 38Z'):
            t.shape(y(S), AN, 3, dark=.3, hatch=.7, hl=0, line=1.9)
    cift(t, kanat); t.shape(daire(50, 14, 22, 5.6, 6.4), KR, 1.6, hatch=.4, hl=1, line=1.8); S = 'M27 58C27 40 31 26 40 25C46 25 48 30 54 29C61 26 70 26 72 36C75 44 74 52 73 58Z'; t.temizle(S, 1); t.shape(S, AN, 8, hl=0, line=2.2); t.inks([[(46, 30), (50, 40), (55, 31)], [(39, 32), (42, 42)]], 1.5)
    t.shape('M27 50C40 57 60 57 73.6 50L73 60C60 68 40 68 27 60Z', KR, 2.4, hl=1, line=1.8); t.shape('M6 58C10 50 18 58 28 62C42 68 58 68 72 62C82 58 90 50 94 58C94 72 74 82 50 82C26 82 6 72 6 58Z', AN, 5, hl=0, line=2.2)


@basarim('devil')
def f(t):
    for x, h, w in ((14, 44, 9), (32, 30, 8), (50, 24, 8), (68, 30, 8), (86, 44, 9)):
        alev(t, x, 106, w, h, (x - 50) * .06)
    cift(t, lambda y: (t.shape(y('M36 34C24 33 13 24 13 3C20 14 30 18 44 23Z'), AN, 4, dark=.35, hl=0, line=2.1), t.shape(y('M27 48L13 40L20 60L29 63Z'), KR, 2, hatch=.5, hl=0, line=1.8), t.inks(y([[(20, 17), (24, 14)], [(25, 24), (30, 19)], [(32, 28), (36, 22)]]), 1.2)))
    t.shape('M50 20C62 20 74 28 74 44C74 60 66 76 50 90C34 76 26 60 26 44C26 28 38 20 50 20Z', KR, 7, hl=3, line=2.2); t.fill('M50 20C54 24 53 34 50 40C47 34 46 24 50 20Z', INK)
    cift(t, lambda y: (t.shape(y('M31 47C37 44 44 48 46 53C40 56 33 54 31 47Z'), AN, 0, hatch=0, hl=0, line=1.7), t.fill(y(ell(40, 50.6, 1.7, 2.2)), INK), t.fill(y('M28 41C35 40 43 44 48 51L46.6 45C41 38 34 36 29 37Z'), INK)))
    t.ink([(50, 50), (46.6, 60), (50, 62), (53.4, 60)], 1.6); t.shape('M36 65C44 69 56 69 64 65C61 75 56 78 50 78C44 78 39 75 36 65Z', AN, 0, hatch=0, hl=0, line=1.8); t.inks([[(43, 68), (43.6, 76)], [(50, 69), (50, 78)], [(57, 68), (56.4, 76)]], 1.1); t.shape('M43 81C46 84 54 84 57 81C56 90 53 96 50 101C47 96 44 90 43 81Z', KO, 1.6, hatch=.3, hl=0, line=1.6)


@basarim('home')
def f(t):
    duman(t, [(74, 20), (78, 12), (71, 6), (77, -4)], 6.5); t.shape('M68 20H80V46H68Z', OR, 2.4, hl=1, line=1.9); t.shape('M65 18H83V25H65Z', AN, 1.2, hl=0, line=1.7)
    t.shape('M17 46H83V90H17Z', OR, 6, hl=0, line=2.1); [t.ink([(18, y), (50, y + .8), (82, y)], 1.7, False) for y in (55, 64, 73, 82)]; [[t.shape(ell(x, y, 3.4, 4), AN, 0, hatch=0, hl=0, line=1.4) for y in (51, 60, 69, 78, 87)] for x in (16, 84)]
    t.shape('M50 12L98 48L91 56L50 27L9 56L2 48Z', KR, 4, hl=2, line=2.1); t.shape('M50 27L78 47H22Z', AN, 2, hatch=.5, hl=0, line=1.8); t.shape(ell(50, 40, 4), KO, 0, hatch=0, hl=0, line=1.4)
    t.shape('M42 62H58V91H42Z', KO, 0, hatch=0, hl=0, line=1.9); t.fill(ell(54.4, 77, 1.5), AN); [(t.shape(rect(x, 61, 12, 13), AN, 0, hatch=0, hl=0, line=1.8), t.ink([(x + 6, 61), (x + 6, 74)], 1.4, False), t.ink([(x, 67.5), (x + 12, 67.5)], 1.4, False)) for x in (24, 64)]; t.shape('M-4 90C20 86 80 86 104 90V106H-4Z', AN, 3, hl=0, line=1.9)


@basarim('married')
def f(t):
    isinlar(t, 50, 25, 24, 34, 14, 2.6, AN, 185, 355); t.shape(tr(KALP, s=.42, dx=0, dy=-22), KR, 3, hl=2, line=2)
    a, b = daire(35, 67, 24, 9), daire(65, 67, 24, 9); t.shape(a, AN, 4, dark=.4, hl=0, line=2); t.temizle(b, .7); t.shape(b, OR, 4, hl=1.8, line=2)
    c = ell(35, 67, 24, n=60, a0=24, a1=80); t.shape(ribbon(c[0], 9, None, 0), AN, 3, dark=.4, hl=0, line=0); [t.ink([(35 + r * math.cos(math.radians(q)), 67 + r * math.sin(math.radians(q))) for q in range(20, 85, 6)], 2, False) for r in (19.6, 28.4)]
    t.temizle('M56 38H74L80 46L65 60L50 46Z', .6); t.shape('M56 34H74L81 43L65 58L49 43Z', AN, 3, dark=.35, hl=0, line=2); t.inks([[(49, 43), (81, 43)], [(56, 34), (60, 43), (65, 58)], [(74, 34), (70, 43), (65, 58)], [(65, 34), (60, 43)], [(65, 34), (70, 43)]], 1.3)


@basarim('parent')
def f(t):
    t.shape('M8 84C22 100 78 100 92 84L96 88C80 108 20 108 4 88Z', OR, 2.4, hl=1.2, line=2); t.shape('M26 80H34V95H26Z', OR, 1, hl=0, line=1.6); t.shape('M66 80H74V95H66Z', OR, 1, hl=0, line=1.6)
    t.shape('M10 50C2 26 18 8 40 14C46 16 50 22 50 30L46 54Z', OR, 6, hl=2.6, line=2.1); t.fill('M18 52C12 34 22 20 38 22C43 24 45 28 45 34L42 54Z', INK); t.shape(ell(33, 43, 11, 11.6), AN, 3, dark=.3, hl=0, line=1.9); t.ink([(29, 31), (34, 28), (37, 32), (34, 34)], 1.6); [t.ink([(x, 43), (x + 2, 44.6), (x + 4, 43)], 1.5) for x in (27, 35)]; t.ink([(31, 49), (33.4, 50.4), (36, 49)], 1.3)
    t.shape('M40 56C48 40 66 38 80 44C88 48 92 52 92 58Z', AN, 4, hl=0, line=2); t.shape('M7 54H93L85 84H15Z', KR, 6, hl=2.4, line=2.1); t.shape('M4 50H96V58H4Z', AN, 2, hl=0, line=1.9); t.shape(tr(KALP, s=.23, dx=0, dy=22), AN, 1, hatch=.3, hl=0, line=1.5)
    [t.fill(yildiz5(x, y, r, .34), AN) for x, y, r in ((66, 16, 5), (82, 28, 3.4), (90, 10, 3))]


@basarim('arm')
def f(t):
    t.shape('M-4 90H104V106H-4Z', OR, 3, hl=1.6, line=2); isinlar(t, 50, 30, 30, 44, 14, 3, KR, 190, 350)
    # kollar: masada dirsek, yukarıda kenetlenen eller
    t.shape('M4 92C2 80 8 72 18 70L36 40L54 50L40 78C38 88 32 92 24 92Z', AN, 6, hl=0, line=2.1); t.shape('M96 92C98 80 92 72 82 70L64 40L46 50L60 78C62 88 68 92 76 92Z', OR, 6, hl=0, line=2.1)
    t.shape('M0 94C-2 78 6 68 16 68L27 52L43 62L36 80C36 90 30 94 24 94Z', KR, 5, hl=2, line=2.1); t.shape('M100 94C102 78 94 68 84 68L73 52L57 62L64 80C64 90 70 94 76 94Z', KO, 5, hl=0, line=2.1); t.shape('M27 52L43 62L40 67L23 57Z', AN, 0, hatch=0, hl=0, line=1.6); t.shape('M73 52L57 62L60 67L77 57Z', AN, 0, hatch=0, hl=0, line=1.6)
    S = 'M34 40C30 28 34 16 46 12C58 8 68 14 69 26C70 38 64 48 54 51C44 54 37 50 34 40Z'; t.temizle(S, .8); t.shape(S, AN, 5, hl=0, line=2.2)
    for i in range(4):
        S = tr(rect(47, 15 + i * 8.2, 24 - abs(i - 1.2) * 1.4, 8.4, 4), rot=9, cx=58, cy=30); t.shape(S, OR, 1.6, hatch=.5, hl=.8, line=1.8)
    t.shape('M35 28C36 18 44 12 52 14C57 16 56 22 51 23C45 24 43 28 42 34Z', OR, 2, hatch=.5, hl=.8, line=1.8)


@basarim('desert')
def f(t):
    t.shape(ell(50, 44, 36), KR, 0, hatch=0, hl=0, line=1.8); [t.fill(ribbon([(8, y), (92, y)], w, None, 0), ZEMIN) for y, w in ((58, 1.6), (65, 2.4), (72, 3.4))]
    cift(t, lambda y: t.shape(y('M36 32C22 34 6 30 -2 8C-1 4 2 4 4 8C10 20 24 22 38 20Z'), AN, 4, dark=.35, hl=0, line=2.1))
    t.shape('M50 16C62 16 68 22 69 32C70 40 66 44 64 50C62 62 62 74 60 86C58 96 42 96 40 86C38 74 38 62 36 50C34 44 30 40 31 32C32 22 38 16 50 16Z', AN, 7, hl=0, line=2.2)
    cift(t, lambda y: (t.shape(y('M36 37C40 33 46 36 46 41C46 47 39 49 36 45C34 42 34 39 36 37Z'), INK, 0, hatch=0, hl=0, line=1), t.fill(y('M46 74C48 70 49 78 48.4 86C46 87 44 80 46 74Z'), INK))); t.inks([[(50, 18), (49, 26), (52, 32), (50, 40)], [(44, 54), (45, 66)], [(56, 54), (55, 66)], [(41, 88), (50, 91), (59, 88)]], 1.4)


@basarim('gold')
def f(t):
    t.shape(ell(50, 60, 47, 33), OR, 6, hl=3, line=2.2); t.shape(ell(50, 57, 38, 25), KO, 0, hatch=0, hl=0, line=1.9); m = t.maske(ell(50, 57, 37.4, 24.4)); t.fill('M0 62C20 56 34 68 50 62C66 56 82 66 100 60V100H0Z', '#7d5f3f', clip=m); t.inks([[(16, 64), (26, 66), (34, 70)], [(62, 76), (72, 72), (82, 66)]], 1.4, clip=m)
    for x, y, r, s in ((34, 52, 14, 2), (52, 44, 9, 4), (72, 48, 9, 6), (47, 70, 9.4, 9), (61, 61, 16, 5), (27, 68, 6.4, 1)):
        R = random.Random(s); S = poly(*[(x + r * R.uniform(.8, 1.12) * math.cos(a), y + r * .84 * R.uniform(.8, 1.12) * math.sin(a)) for a in np.linspace(0, 6.283, 9)[:-1]]); t.temizle(S, .5); t.shape(S, AN, r * .4, dark=.4, hatch=.8, hl=0, line=1.9); t.ink([(x - r * .3, y - r * .3), (x + r * .1, y), (x + r * .4, y - r * .2)], 1.2)
    [t.shape(poly(*[(x + (r if i % 2 == 0 else r * .26) * math.cos(i * math.pi / 4), y + (r if i % 2 == 0 else r * .26) * math.sin(i * math.pi / 4)) for i in range(8)]), KR, 0, hatch=0, hl=0, line=1.4) for x, y, r in ((50, 14, 13), (24, 19, 7), (77, 20, 8.4))]


@basarim('collector')
def f(t):
    t.shape(ribbon([(68, 68), (96, 97)], 13, lambda u: .85 + .3 * u, 0), KR, 3, hl=1.8, line=2.1); t.shape(ribbon([(65, 65), (72, 72)], 10, None, 0), AN, 1.6, hl=0, line=1.8)
    t.shape(ell(41, 41, 39), OR, 6, hl=3, line=2.2); t.shape(ell(41, 41, 31.5), AN, 4, dark=.25, hl=0, line=2)
    K = dict(s=.96, rot=12, dx=-9, dy=1, cx=50, cy=40); S = tr('M50 8C58 22 65 36 68 50L58 47L57 53L62 57C62 63 60 66 58 68C54 64 46 64 42 68C40 66 38 63 38 57L43 53L42 47L32 50C35 36 42 22 50 8Z', **K); t.shape(S, OR, 4, hatch=.8, hl=0, line=2); [t.ink(q, 1.3) for q in tr([[(50, 13), (48, 28), (51, 42), (50, 60)], [(41, 32), (45, 31), (48, 34)], [(58, 32), (55, 32), (51, 36)], [(37, 43), (43, 40), (49, 45)], [(63, 43), (57, 41), (51, 46)], [(46, 21), (49, 24)], [(55, 22), (51, 26)], [(43, 59), (49, 56)], [(57, 59), (52, 56)]], **K)]; t.fill(ribbon(ell(41, 41, 25, n=16, a0=190, a1=245)[0], 4), 'beyaz')


@basarim('tamer')
def f(t):
    t.shape('M54 12C74 10 92 26 98 50C102 70 100 90 100 106H58C62 84 58 66 50 52Z', KO, 5, hatch=.7, hl=0, line=2)
    R = random.Random(2); [t.ink([(56 + i * 6.2, 16 + i * 5.6), (72 + i * 4.4, 26 + i * 8), (78 + i * 3.6, 44 + i * 9.6)], 1.6) for i in range(6)]; [t.fill(ribbon([(60 + i * 6, 15 + i * 6.4), (76 + i * 4, 24 + i * 9), (90 + i * 2, 40 + i * 11)], 2.4, lambda u: .2 + math.sin(u * 3.14)), OR) for i in range(5)]
    t.shape('M46 6L54 20L42 22Z', AN, 1.6, hatch=.5, hl=0, line=1.9); t.shape('M58 3L63 20L51 21Z', AN, 2, hatch=.5, hl=0, line=1.9)
    t.shape('M42 20C50 14 62 16 68 26C80 46 82 76 80 106H36C40 92 44 82 45 72C40 71 34 72 30 76C26 80 20 82 15 80C8 78 5 70 8 63C14 50 26 36 33 27C36 24 39 22 42 20Z', AN, 8, hl=0, line=2.2)
    t.fill('M44 19C50 14 60 17 62 24C54 26 44 34 38 44C38 34 40 26 44 19Z', KO); t.cizgi('M44 19C50 14 60 17 62 24C54 26 44 34 38 44C38 34 40 26 44 19Z', 1.6); t.shape('M36 45C40 41 46 42 48 46C45 50 39 50 36 45Z', INK, 0, hatch=0, hl=0, line=1.2); t.fill(ell(40.6, 45, 1.2), AN); t.fill(ell(13.4, 67, 2.4, 1.9, -40), INK); t.ink([(10, 75), (18, 74), (24, 70)], 1.6); t.ink([(54, 50), (58, 60), (53, 69), (45, 72)], 1.4)
    from c_silah import halat
    with t(s=1):
        halat(t, [(41, 84), (52, 91), (68, 90), (83, 80)], 6, 'kiremit'); halat(t, [(40, 90), (54, 98), (70, 97), (85, 86)], 6, 'kiremit')


@basarim('camper')
def f(t):
    t.shape('M70 3C62 6 57 13 58 21C59 30 67 36 76 35C82 34 86 31 88 27C82 29 75 27 71 22C67 16 67 9 70 3Z', AN, 2, dark=.3, hatch=.4, hl=0, line=1.8); [t.fill(yildiz5(x, y, r, .3), AN) for x, y, r in ((20, 14, 3.4), (38, 8, 2.2), (92, 12, 2.6), (8, 30, 2))]
    for x, h, w in ((9, 60, 15), (92, 54, 14)):
        [t.shape(f'M{x} {88 - h + k * h * .24}L{x + w * (.6 + k * .2)} {88 - h * .5 + k * h * .25}H{x - w * (.6 + k * .2)}Z', KO, 2, hatch=.6, hl=0, line=1.7) for k in (2, 1, 0)]
    t.shape('M-4 86C20 80 80 80 104 86V106H-4Z', OR, 4, hl=0, line=2); [t.shape(ribbon([(50 + q * 5, 22), (50 - q * 2, 36)], 3, None, 0), OR, .6, hatch=0, hl=0, line=1.4) for q in (1, -1)]
    t.shape('M50 30L86 90H14Z', AN, 6, hl=0, line=2.2); t.shape('M50 38L66 90H34Z', INK, 0, hatch=0, hl=0, line=1.9); t.shape('M50 38L44 90H30C40 76 47 58 50 38Z', OR, 2, hatch=.5, hl=0, line=1.7); t.shape('M50 38L56 90H70C60 76 53 58 50 38Z', OR, 2, hatch=.5, hl=0, line=1.7); t.inks([[(41, 48), (30, 68), (22, 84)], [(60, 50), (70, 68), (78, 84)]], 1.2)
    alev(t, 50, 97, 7, 24, 1); [t.shape(ribbon([(50 - q * 10, 99), (50 + q * 10, 94)], 4.4, None, 0), AN, 1, hatch=.3, hl=0, line=1.5) for q in (1, -1)]


@basarim('deadeye')
def f(t):
    t.shape('M-6 -6H106V22C84 32 66 34 50 34C34 34 16 32 -6 22Z', OR, 7, hl=0, line=2.2); t.inks([[(-4, 14), (24, 24), (50, 26), (76, 24), (104, 14)]], 1.4); t.fill('M-2 38C20 30 78 28 102 42L98 50C76 40 28 40 2 48Z', AN)
    S = 'M4 62C20 42 36 38 52 38C70 38 86 48 97 66C82 80 66 86 50 86C32 86 16 78 4 62Z'; t.shape(S, AN, 4, dark=.35, hl=0, line=2.8); m = t.maske(S); t.shape(ell(51, 61, 22), KR, 4, hatch=.8, hl=0, line=2.1, clip=m); t.cizgi(S, 2.8)
    [t.ink([(51 + 12 * math.cos(a), 61 + 12 * math.sin(a)), (51 + 19.6 * math.cos(a), 61 + 19.6 * math.sin(a))], 1.4) for a in np.linspace(0, 6.283, 17)[:-1]]; t.shape(ell(51, 61, 10.6), INK, 0, hatch=0, hl=0); t.shape(daire(51, 61, 5.4, 1.5), AN, 0, hatch=0, hl=0, line=.01); [t.fill(ribbon([(51 + 3.4 * c, 61 + 3.4 * s), (51 + 9 * c, 61 + 9 * s)], 1.5, None, 0), AN) for c, s in ((1, 0), (-1, 0), (0, 1), (0, -1))]; t.shape(ell(60, 51, 4), 'beyaz', 0, hatch=0, hl=0, line=1)
    [t.fill(ribbon(P, 2.4, lambda u: 1 - .8 * u), AN) for P in ([(6, 74), (0, 82), (-4, 92)], [(14, 82), (10, 90), (8, 98)], [(24, 88), (22, 95), (22, 102)])]


# ================================================= yaş
@basarim('age30')
def f(t):
    with t(rot=38, cx=50, cy=50):
        t.shape('M40 4C38 -8 62 -8 60 4L58 34H42Z', AN, 5, dark=.3, hl=0, line=2.1); t.inks([[(45, 0), (46, 32)], [(50, -3), (50, 33)], [(55, 0), (54, 32)]], 1.3); t.shape('M39 32H61V42H39Z', OR, 2.4, hl=1, line=1.9); t.shape('M42 42H58C56 50 57 54 60 60C66 72 62 92 50 98C38 92 34 72 40 60C43 54 44 50 42 42Z', KR, 5, hl=2, line=2.1)
    S = tr('M42 -6H60C62 -6 62 -2 62 2V46C62 50 58 52 54 52H46L42 40Z', rot=-40, cx=50, cy=50); t.temizle(S, 1.1); t.shape(S, AN, 4, dark=.3, hl=0, line=2.1); [t.ink(q, 1.3, False) for q in tr([[(56.4, -4), (56.4, 48)]], rot=-40, cx=50, cy=50)]; S = tr('M46 48H56C60 60 62 80 58 100C56 106 48 106 47 100C44 82 43 62 46 48Z', rot=-40, cx=50, cy=50); t.temizle(S, 1.1); t.shape(S, OR, 4, hl=1.8, line=2.1); t.shape(tr(ell(51, 54, 2.6), rot=-40, cx=50, cy=50), AN, 0, hatch=0, hl=0, line=1.5)
    [t.shape(ell(x, y, r), AN, r * .3, dark=.25, hatch=0, hl=0, line=1.4) for x, y, r in ((50, 6, 4), (58, 12, 2.6), (43, 13, 2.2), (50, 17, 1.8))]


@basarim('age50')
def f(t):
    cift(t, lambda y: t.shape(y('M15 14H22V86H15Z'), OR, 2, hl=0, line=1.9)); [t.shape(S, KR, 3, hl=1.6, line=2.1) for S in ('M9 3H91C94 3 94 15 91 15H9C6 15 6 3 9 3Z', 'M9 86H91C94 86 94 98 91 98H9C6 98 6 86 9 86Z')]
    S = 'M28 16H72C74 34 66 42 55 50.5C66 59 74 67 72 85H28C26 67 34 59 45 50.5C34 42 26 34 28 16Z'; t.shape(S, '#7d5f3f', 0, hatch=0, hl=0, line=2.2); m = t.maske(S); t.shape('M20 31C36 35 64 27 80 31C76 42 60 46 53 51H47C40 46 24 42 20 31Z', AN, 3, hl=0, line=1.7, clip=m); t.fill(ribbon([(50, 48), (50, 84)], 2.4, None, 0), AN); t.shape('M24 88C28 72 40 65 50 63C60 65 72 72 76 88Z', AN, 4, hl=0, line=1.7, clip=m); t.cizgi(S, 2.2); t.fill(ribbon([(33, 20), (34, 30), (40, 39)], 2.8), 'beyaz')


@basarim('age65')
def f(t):
    t.shape('M8 106C8 92 24 86 36 84H64C76 86 92 92 92 106Z', KR, 4, hl=0, line=2); t.shape('M20 40C12 34 14 12 34 6C52 0 74 4 82 18C88 28 84 38 80 42Z', AN, 4, dark=.3, hl=0, line=2.1); t.shape('M24 26C34 18 66 18 76 26C80 46 78 62 70 72H30C22 62 20 46 24 26Z', OR, 6, hl=0, line=2.1); cift(t, lambda y: t.shape(y('M24 42C16 39 14 52 24 58Z'), OR, 1, hatch=0, hl=0, line=1.8))
    t.shape('M24 50C30 56 38 57 50 55C62 57 70 56 76 50C80 68 76 88 62 98C56 102 53 105 50 108C47 105 44 102 38 98C24 88 20 68 24 50Z', AN, 7, dark=.35, hl=0, line=2.2); t.inks([[(34, 70), (36, 84), (44, 95)], [(43, 74), (45, 88), (49, 98)], [(57, 74), (55, 88), (51, 98)], [(66, 70), (64, 84), (56, 95)]], 1.6)
    t.shape('M50 57C44 52 34 54 27 62C36 68 45 67 50 62C55 67 64 68 73 62C66 54 56 52 50 57Z', AN, 2, dark=.3, hatch=.4, hl=0, line=1.9); t.ink([(43, 68), (50, 70), (57, 68)], 2.4)
    cift(t, lambda y: (t.shape(y('M28 36C33 29 41 30 47 35L45 40C39 36 33 37 29 41Z'), AN, 0, hatch=0, hl=0, line=1.7), t.fill(y(ell(38.4, 43.6, 2.3, 2.5)), INK), t.inks(y([[(27, 46), (23, 49)], [(33, 49), (38, 50.4), (43, 49)]]), 1.2))); t.ink([(47, 40), (44, 51), (50, 53), (56, 51)], 1.6); t.inks([[(36, 25), (50, 23.4), (64, 25)], [(40, 29.4), (50, 28), (60, 29.4)]], 1.2)


@basarim('age80')
def f(t):
    def defne(y):
        P = smooth([(37, 97), (16, 82), (6, 58), (10, 32), (20, 14)], 8); t.shape(y(ribbon(P, 2.6, None, 0)), KR, .4, hatch=0, hl=0, line=1.3)
        for i in range(2, len(P) - 1, 4):
            (x, v), (x2, v2) = P[i], P[min(len(P) - 1, i + 1)]; a = math.degrees(math.atan2(v2 - v, x2 - x))
            for q in (-40, 40):
                t.shape(y(tr('M0 0C4 -5 11 -5 15 0C11 5 4 5 0 0Z', dx=x, dy=v, rot=a + q, cx=0, cy=0)), KR, 1.4, hatch=.4, hl=0, line=1.4)
    cift(t, defne); t.shape('M28 88H72V100H28Z', OR, 2.4, hl=1, line=2); t.shape('M33 80H67V89H33Z', AN, 1.8, hl=0, line=1.9)
    t.shape('M27 80C27 68 36 62 43 60H57C64 62 73 68 73 80Z', AN, 5, hl=0, line=2.1); t.inks([[(43, 61), (50, 72), (57, 61)], [(50, 72), (50, 79)]], 1.6); t.shape('M38 32H62C64 48 60 62 50 62C40 62 36 48 38 32Z', AN, 5, hl=0, line=2.1); t.shape('M38.6 50C43 53 46 49 50 50C54 49 57 53 61.4 50C61 59 56 64 50 64C44 64 39 59 38.6 50Z', OR, 2.4, hl=0, line=1.7); [t.fill(ell(x, 44.4, 1.7, 1.9), INK) for x in (44.6, 55.4)]; t.ink([(47, 56.4), (53, 56.4)], 1.7)
    t.shape('M36 30C34 16 40 9 45 11C48 13 52 13 55 11C60 9 66 16 64 30Z', AN, 4, hl=0, line=2.1); t.shape('M36 24C44 28 56 28 64.4 24V31H35.6Z', OR, 1, hatch=0, hl=0, line=1.6); t.shape('M20 28C26 22 34 30 50 31C66 30 74 22 80 28C76 38 64 39 50 39C36 39 24 38 20 28Z', AN, 3, hl=0, line=2.1)
