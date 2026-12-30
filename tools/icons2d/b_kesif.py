"""Başarım simgeleri: hikâye, av, keşif (ikon.py ile tek stil)."""
from ikon import *
from c_alet import alev


# ================================================= hikâye
@basarim('story')
def f(t):
    [t.fill(yildiz5(x, y, r, .3), AN) for x, y, r in ((14, 16, 3.4), (33, 8, 2.2), (72, 7, 2.6), (88, 20, 3.6), (22, 31, 1.8), (82, 34, 1.8), (57, 15, 1.7))]
    t.shape('M-6 84C10 74 30 71 50 71C70 71 90 74 106 84V108H-6Z', OR, 6, hl=1.6); alev(t, 50, 76, 15, 47, 2)
    [t.shape(ribbon([(50 - q * 15, 82), (50 + q * 15, 74)], 6.4, None, 0), AN, 2.4, hl=0, line=1.7) for q in (1, -1)]

    def kisi(y):
        t.shape(y('M2 92C1 74 5 62 13 57C20 54 27 58 30 65C36 70 41 76 42 82C42 88 37 90 32 88L30 92Z'), KO, 4, hatch=.6, hl=0, line=1.6); t.fill(y(ribbon([(29.5, 63), (35.5, 70), (41, 78.5)], 2.2)), AN)
        t.shape(y(ell(20, 50, 7.4, 8.4)), OR, 2, hatch=0, hl=0, line=1.6); t.shape(y('M3 47C9 45 13 45 14 44C14 36 17 33 21 35C25 33 28 36 28 44C31 44.6 35 45 39 45C36 51 27 52 20 51.4C12 51 5 51 3 47Z'), AN, 3, hl=1, line=1.7)
    cift(t, kisi)


@basarim('tale_book')
def f(t):
    t.shape('M4 36L50 46L96 36L98 88L50 97L2 88Z', KR, 4, hl=1.6); t.shape('M9 32C24 28 40 32 50 42V90C40 81 22 78 6 82Z', AN, 5, hl=0, line=1.8); t.shape('M91 32C76 28 60 32 50 42V90C60 81 78 78 94 82Z', AN, 5, hl=0, line=1.8)
    t.inks([[(15, y - .5), (28, y + .5), (43, y + 7)] for y in (43, 51, 59, 67)], 1.7); t.inks([[(57, 50 + i * 8), (66, 46.4 + i * 8), (74, 44 + i * 8)] for i in range(4)], 1.7); t.fill(ribbon([(57, 71), (68, 66), (86, 62)], 2.4), KR)
    S = 'M95 1C84 4 73 13 67 25C64 32 62 40 61.5 47L58 62L64.5 49C72 47 80 41 84 33C90 23 95 12 95 1Z'; t.temizle(S, 1.6); m = t.shape(S, AN, 5, hl=0, line=1.9); t.ink([(94, 3), (76, 26), (62.5, 50)], 1.8); t.inks([[(74, 28), (81, 29)], [(79, 21), (87, 21)], [(70, 35), (76, 37)], [(74, 28), (73, 19)], [(80, 20), (80, 11)]], 1.2, clip=m)


@basarim('tale_stone')
def f(t):
    t.shape('M24 90V38C24 18 36 8 50 8C64 8 76 18 76 38V90Z', OR, 9, hl=3.4, line=2); t.cizgi('M31 88V40C31 24 40 15 50 15C60 15 69 24 69 40V88', 1.2)
    t.shape('M46 23H54V31H62V39H54V54H46V39H38V31H46Z', AN, 0, hatch=0, hl=0, line=1.7); t.inks([[(38, 62), (50, 61.6), (62, 62)], [(41, 69), (50, 68.6), (59, 69)]], 2.2); t.inks([[(76, 46), (70, 50), (72, 57), (66, 62)], [(24, 66), (29, 69), (28, 75)]], 1.3)
    t.shape('M-6 90C14 80 34 84 50 84C66 84 86 80 106 90V108H-6Z', AN, 6, hl=0, line=1.9); ot(t, 14, 90, 90, 17, 11, AN, 5, 2.4)
    t.fill(ribbon([(84, 92), (82, 78), (84, 64)], 2.6), AN); [t.shape(ell(84 + 5.6 * math.cos(a), 58 + 5.6 * math.sin(a), 4.6, 3.4, math.degrees(a)), KR, 1.2, hatch=0, hl=0, line=1.3) for a in np.linspace(.3, 6.58, 6)[:-1]]; t.shape(ell(84, 58, 3), AN, 0, hatch=0, hl=0, line=1.2)


@basarim('tale_five')
def f(t):
    t.shape('M18 12H82V84C74 88 66 82 58 85C48 89 40 82 30 86L18 84Z', AN, 6, hl=0, line=2); t.shape('M11 8C8 4 12 1 18 2H86C92 2 93 11 87 13H17C13 13 11 11 11 8Z', OR, 3, hl=1.4, line=1.9)
    for i, S in enumerate((((26, 27), (30, 18), (31, 28), (35, 22), (38, 26), (42, 21), (43, 27), (48, 23), (53, 26), (62, 24)), ((27, 34), (34, 31), (28, 40), (36, 37), (41, 33), (44, 39), (49, 34), (51, 39), (58, 35), (70, 37)), ((26, 50), (29, 42), (34, 50), (38, 42), (40, 50), (46, 45), (50, 49), (55, 46), (64, 48)), ((32, 53), (26, 58), (33, 62), (38, 55), (40, 61), (45, 57), (47, 61), (54, 57), (57, 61), (66, 58)), ((27, 73), (31, 64), (34, 72), (30, 69), (38, 68), (41, 72), (46, 66), (47, 73), (55, 70)))):
        t.ink(S, 2, False, sm=8); y = 24 + i * 11.4; t.fill(ribbon([(22, y + 1.6 + (i % 2) * 1.6), (48, y - .6), (78, y + .8 - (i % 2) * 1.6)], 2.9, lambda u: .75 + .5 * math.sin(u * 3.14)), KR)
    [t.shape(S, KR, 2, hl=1, line=1.6) for S in ('M66 82L59 101L66 97L71 101L74 84Z', 'M80 82L88 101L81 98L76 101L72 84Z')]; t.shape(ell(73, 80, 13.4), KR, 4, hl=2, line=2); t.cizgi(ell(73, 80, 8.6), 1.3); t.fill(yildiz5(73, 80, 6), AN)


# ================================================= av
@basarim('hunt1')
def f(t):
    t.shape(daire(50, 50, 39, 5), KR, 1.4, hatch=.4, hl=0, line=1.4); [t.shape(ribbon([(50 + 30 * c, 50 + 30 * s), (50 + 50 * c, 50 + 50 * s)], 4.6, None, 0), KR, 1.2, hatch=0, hl=0, line=1.4) for c, s in ((1, 0), (-1, 0), (0, -1), (0, 1))]
    for P, w in (([(47, 37), (38, 24), (43, 6)], 5.2), ([(40.6, 28), (31, 24), (27, 13)], 4), ([(40, 18), (47, 14), (50, 6)], 3.6), ([(52, 37), (61, 25), (74, 12)], 5.2), ([(61, 25), (60, 16), (63, 7)], 4), ([(66, 20), (75, 21), (82, 17)], 3.6)):
        t.shape(dal(P, w * 1.15), AN, 1, dark=.25, hatch=.3, hl=0, line=1.7)
    t.shape('M45 40C38 34 27 31 18 34C24 42 34 48 44 47Z', AN, 3, hl=0, line=1.8); t.fill('M42 42C35 38 28 36 23 36.6C28 41 35 44 42 44.6Z', KO)
    m = t.shape('M42 40C48 35 56 36 60 41C66 48 74 53 80 58C84 62 82 69 76 70C70 71 66 72 62 73C61 84 64 94 70 104H20C24 88 32 76 36 62C36 54 38 46 42 40Z', AN, 7, hl=0, line=2.1); t.fill('M75 55.6C79 57 82 60 82 63.6C79 64 76 62 74.6 59Z', INK); t.shape(ell(56, 49.4, 3.3, 3.7), INK, 0, hatch=0, hl=0, line=1); t.fill(ell(55, 48, 1.1), 'beyaz'); t.ink([(79, 66.6), (73, 66.6), (68, 64)], 1.3)
    t.strokes([(38 + i * 6 + (j % 2) * 3, 74 + j * 8, 98 - i * 5, 7, .6) for j in range(3) for i in range(4)], INK, 1.3, ink=True, clip=m)


@basarim('hunt25')
def f(t):
    def b(y):
        for P, w in (([(48, 58), (30, 47), (16, 29), (19, 3)], 9.4), ([(31, 46), (31, 30), (39, 16)], 7), ([(20.5, 36), (9, 30), (3, 17)], 6.6), ([(16.6, 21), (27, 15), (31, 4)], 6)):
            t.temizle(y(dal(P, w)), .9); t.shape(y(dal(P, w)), AN, 1.2, dark=.25, hatch=.4, hl=0, line=1.9)
    cift(t, b); S = 'M50 40C56 45 64 46 71 45C73 62 68 80 50 92C32 80 27 62 29 45C36 46 44 45 50 40Z'; t.temizle(S, 1.2); t.shape(S, KR, 5, hl=2, line=2); t.cizgi('M50 46C55 49.6 61 51 66 50.6C67 63 62 77 50 86C38 77 33 63 34 50.6C39 51 45 49.6 50 46Z', 1.2); t.shape(yildiz5(50, 65, 11, .42), AN, 2, hatch=.4, hl=0, line=1.6)


@basarim('hunt100')
def f(t):
    cift(t, lambda y: (t.shape(y('M27 40C16 40 8 34 6 25C5 18 7 11 10 6C12 16 16 23 24 26C28 28 31 30 33 33Z'), AN, 4, hl=0, line=2), t.shape(y('M24 44C16 44 11 48 9 54C17 58 25 56 30 52Z'), OR, 2, hl=0, line=1.7)))
    S = 'M50 7C64 7 76 14 80 28C83 40 78 52 72 60C70 72 66 86 60 94C54 100 46 100 40 94C34 86 30 72 28 60C22 52 17 40 20 28C24 14 36 7 50 7Z'; m = t.shape(S, OR, 8, hl=0, line=2.2)
    t.fill('M10 0H90V34C84 46 78 40 73 50C69 42 65 52 60 44C56 50 53 43 50 48C46 42 43 51 39 44C35 52 30 43 27 50C23 40 16 46 10 34Z', KO, clip=m); t.cizgi('M17 40C20 44 24 41 27 50C30 43 35 52 39 44C43 51 46 42 50 48C53 43 56 50 60 44C65 52 69 42 73 50C76 42 80 44 83 38', 1.5, clip=m); t.cizgi(S, 2.2)
    R = random.Random(4); t.strokes([(50 + (i - 4) * 6.4 + R.uniform(-2, 2), 11 + j * 8.4 + abs(i - 4) * 1.2, 90 - (i - 4) * -7, R.uniform(6, 9), R.uniform(-1.6, 1.6)) for j in range(4) for i in range(9)], OR, 1.8, clip=m)
    cift(t, lambda y: (t.shape(y('M31 56C35 53 40 54 43 58C40 61.4 34 61 31 56Z'), 'beyaz', 0, hatch=0, hl=0, line=1.7), t.fill(y(ell(37.6, 57.4, 3)), KR), t.fill(y(ell(37.6, 57.4, 1.5)), INK), t.fill(y('M28 51L45 57.4L44 53.4L30 47Z'), INK)))
    t.shape('M50 72C57 70 63 73 64 79C64 88 58 94 50 94C42 94 36 88 36 79C37 73 43 70 50 72Z', KO, 3, hatch=.5, hl=0, line=1.8); cift(t, lambda y: t.fill(y('M39 79C40 76 44 76 45.6 79C45 82 41 83 39 79Z'), INK)); [t.fill(ribbon([(50 + q * 17, 84), (50 + q * 29, 88 + k * 5), (50 + q * (40 - k * 3), 86 + k * 9)], 2.8, lambda u: 1 - .8 * u), AN) for q in (-1, 1) for k in (0, 1)]
    


@basarim('legend1')
def f(t):
    def b(y):
        for P, w in (([(45, 56), (30, 50), (13, 36), (8, 6)], 8.4), ([(33, 51), (29, 38), (33, 24)], 6.4), ([(21, 43.4), (20, 28), (25, 13)], 6), ([(12.6, 34), (4, 30), (0, 21)], 5.4)):
            t.shape(y(dal(P, w)), AN, 1.2, dark=.25, hatch=.4, hl=0, line=1.9)
        t.shape(y('M37 60C28 56 19 57 13 62C20 70 30 71 38 68Z'), OR, 2.6, hl=0, line=1.8)
    cift(t, b); t.shape('M50 50C58 50 65 55 65 63C65 74 61 84 58 92C56 98 44 98 42 92C39 84 35 74 35 63C35 55 42 50 50 50Z', OR, 6, hl=2, line=2.1); t.shape('M50 62C54 68 57 80 57 90C55 96 45 96 43 90C43 80 46 68 50 62Z', AN, 2, hatch=.4, hl=0, line=1.4); t.shape('M44 87C46 84 54 84 56 87C56 92 53 94 50 94C47 94 44 92 44 87Z', INK, 0, hatch=0, hl=0)
    cift(t, lambda y: (t.shape(y(ell(41.4, 67.6, 2.8, 3.2)), INK, 0, hatch=0, hl=0), t.fill(y(ell(40.8, 66.4, 1)), 'beyaz'))); t.shape('M39 46L36 28L44 36L50 22L56 36L64 28L61 46Z', KR, 2.6, hl=1.2, line=1.9); [t.fill(ell(x, y, 2), AN) for x, y in ((36, 27), (50, 21), (64, 27))]; t.fill(ribbon([(41, 41.4), (59, 41.4)], 1.8, None, 0), AN)


@basarim('legend6')
def f(t):
    A = [(6, 4), (12, 26), (26, 42), (50, 49), (74, 42), (88, 26), (94, 4)]; t.shape(ribbon(A, 4.4), KR, 1.2, hatch=.5, hl=0, line=1.6)
    yer = [(11.5, 25, 66), (24, 40.5, 44), (40, 48, 14), (60, 48, -14), (76, 40.5, -44), (88.5, 25, -66)]
    sekil = ['M-6 0H6C8 14 4 28 -5 37C-3 24 -7 12 -6 0Z', 'M-5 0H6C9 10 7 24 0 36C-6 26 -7 10 -5 0Z', 'M-6.4 0H6.4C8.6 16 5 34 0 44C-5 34 -8.6 16 -6.4 0Z', 'M-6.4 0H6.4C8.6 16 5 34 0 44C-5 34 -8.6 16 -6.4 0Z', 'M-6 0H5C7 10 6 26 0 36C-7 24 -9 10 -6 0Z', 'M-6 0H6C7 12 3 24 5 37C-4 28 -8 14 -6 0Z']
    for (x, y, a), S in zip(yer, sekil):
        S = tr(S, dx=x, dy=y, rot=a, cx=0, cy=0); t.temizle(S, .8); t.shape(S, AN, 3, hatch=.8, hl=0, line=1.9); t.shape(tr('M-7.4 -4H7.4V6H-7.4Z', dx=x, dy=y, rot=a, cx=0, cy=0), OR, 1.6, hatch=.5, hl=0, line=1.6)
    t.shape(yildiz5(50, 24, 14, .44), KR, 2.4, hl=1.2, line=1.8)


# ================================================= keşif
@basarim('explore5')
def f(t):
    t.shape(daire(50, 7, 6.6, 3.6), AN, 1, hatch=.4, hl=0, line=1.6); t.shape('M44 12H56V20H44Z', OR, 2, hl=0, line=1.6); t.shape(ell(50, 57, 40), OR, 7, hl=3, line=2.1); t.shape(ell(50, 57, 32), AN, 5, dark=.3, hl=0, line=1.9)
    [t.ink([(50 + 29.6 * math.cos(a), 57 + 29.6 * math.sin(a)), (50 + (22 if i % 4 == 0 else 26) * math.cos(a), 57 + (22 if i % 4 == 0 else 26) * math.sin(a))], 2.2 if i % 4 == 0 else 1.3, False) for i, a in enumerate(np.linspace(0, 2 * math.pi, 17)[:-1])]
    a = 34; t.shape(tr('M50 33L57 57H43Z', rot=a, cx=50, cy=57), KR, 1.6, hatch=.5, hl=0, line=1.6); t.shape(tr('M50 81L57 57H43Z', rot=a, cx=50, cy=57), KO, 1.6, hatch=0, hl=0, line=1.6); t.shape(ell(50, 57, 4), AN, 1, hatch=0, hl=0, line=1.6)


@basarim('explore20')
def f(t):
    t.shape('M-4 100L18 62L28 74L44 50L64 78L74 68L104 100V106H-4Z', OR, 5, hl=0, line=1.9); t.shape('M44 50L54 64L48 66L44 62L39 68L34 65Z', AN, 0, hatch=0, hl=0, line=1.4); t.shape('M18 62L24 69.4L18 71L13 70.4Z', AN, 0, hatch=0, hl=0, line=1.3)
    with t(rot=-27, cx=50, cy=36):
        [(t.temizle(S, 1), t.shape(S, c, 4, hl=2, line=1.9)) for S, c in (('M6 29H34V43H6Z', OR), ('M32 26H62V46H32Z', AN), ('M60 22H96V50H60Z', OR))]; [t.shape(S, AN, 2.4, hl=1, line=1.7) for S in ('M2 27H9V45H2Z', 'M58 20H65V52H58Z', 'M92 19C99 20 99 52 92 53H88V19Z')]; t.shape('M30 24H36V48H30Z', KR, 2, hl=1, line=1.6)


@basarim('towns')
def f(t):
    t.shape('M45 4H55V98H45Z', OR, 4, hl=1.6, line=2); t.shape('M43 1L50 -5L57 1V6H43Z', AN, 1.6, hl=0, line=1.6)
    for S, c in (('M50 9H82L93 18L82 27H50H38V9Z', AN), ('M56 30H18L7 39L18 48H56H62V30Z', KR), ('M50 51H80L91 60L80 69H50H38V51Z', AN), ('M56 72H26L15 80L26 88H56H62V72Z', AN)):
        t.temizle(S, .8); t.shape(S, c, 3, hl=1.2, line=1.9)
    [t.fill(ribbon(P, 2.6, None, 0), INK if c else AN) for P, c in (([(46, 18), (76, 18)], 1), ([(24, 39), (54, 39)], 0), ([(46, 60), (74, 60)], 1), ([(32, 80), (54, 80)], 1))]; t.shape('M30 100C36 92 64 92 70 100V106H30Z', AN, 3, hl=0, line=1.7)
