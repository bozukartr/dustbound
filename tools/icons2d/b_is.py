"""Başarım simgeleri: yol, sofra, zanaat, para, iş (ikon.py ile tek stil)."""
from ikon import *

KALP = 'M50 88C22 66 10 48 16 32C22 18 42 18 50 34C58 18 78 18 84 32C90 48 78 66 50 88Z'


def duman(t, P, w=5, col=AN):
    t.fill(ribbon(P, w, lambda u: .35 + .9 * math.sin(min(1, u * 1.15) * 2.6) ** .8), col, .3)


@basarim('rider')
def f(t):
    with t(s=.90, dy=2):
        ITEMS['saddle'][0](t)


@basarim('walker')
def f(t):
    t.shape('M27 9C34 14 40 7 46 12C52 7 58 14 65 9C63 26 61 38 61 47C63 57 75 61 86 66C95 70 98 77 97 84L56 86L50 82L29 86C27 74 30 64 29 52C30 38 28 24 27 9Z', AN, 7, hl=0, line=2.1); t.shape('M27 84L50 81L58 85H97C98 91 95 93 91 93H56L51 88L50 97H28C26 92 26 88 27 84Z', KO, 2, hatch=.5, hl=0, line=1.9)
    t.shape('M27 9C34 14 40 7 46 12C52 7 58 14 65 9L64 21C58 25 52 18 46 23C40 18 34 25 28 21Z', KR, 2.4, hl=1.2, line=1.7); t.inks([[(35, 28), (46, 38), (57, 28)], [(35, 36), (46, 46), (56, 36)], [(46, 46), (46, 58)], [(40, 54), (46, 59), (52, 54)]], 1.5); t.inks([[(60, 60), (56, 66), (58, 72)], [(67, 62.5), (63, 68), (65, 73)]], 1.3)
    t.shape(ribbon([(30, 76), (20, 77), (15, 79)], 3.6), OR, 1, hatch=0, hl=0, line=1.4); t.shape(yildiz5(11, 80, 9.5, .48), KR, 1.6, hatch=.4, hl=0, line=1.6); t.fill(ell(11, 80, 1.7), INK); [t.fill(ribbon([(x, y), (x - 9, y - 1), (x - 16, y + 1)], 2.2, lambda u: 1 - .7 * u), AN) for x, y in ((22, 97), (17, 64), (23, 56))]


@basarim('eater')
def f(t):
    t.shape(ell(50, 50, 32), OR, 5, hl=2, line=2.1); t.shape(ell(50, 50, 25.5), AN, 4, dark=.3, hl=0, line=1.7)
    t.shape('M34 50C32 40 42 32 52 34C60 35 60 42 66 44C74 48 70 62 60 64C50 67 36 62 34 50Z', KR, 5, hl=2, line=1.9); t.cizgi('M39 50C38 43 44 38 51 39C56 40 57 46 62 48C67 51 64 58 58 59.6C50 61 41 58 39 50Z', 1.1); t.shape(ell(46, 48, 4.4, 3.4, 20), AN, 1, hatch=0, hl=0, line=1.4); t.inks([[(50, 55), (57, 51)], [(54, 57.6), (61, 53)]], 1.4)
    t.shape('M3 14V30C3 37 6.6 39 7.4 41L6.4 84C6.2 90 12.8 90 12.6 84L11.6 41C12.4 39 16 37 16 30V14C16 11 13 11 13 14V28H11V13C11 10 8 10 8 13V28H6V14C6 11 3 11 3 14Z', AN, 1.8, hatch=.6, hl=0, line=1.7); t.shape('M88 12C96 18 98 34 96 50H91.6L92.6 84C92.8 90 86.4 90 86.6 84Z', AN, 2, hatch=.6, hl=0, line=1.7)


@basarim('herbs')
def f(t):
    t.shape(ribbon([(56, 56), (72, 28), (82, 9)], 9, lambda u: .8 + .5 * u), OR, 3, hl=1.4, line=2)
    for x, y, a, L in ((38, 46, -118, 30), (31, 48, -152, 26), (48, 45, -88, 34)):
        S = 'M0 0C%.1f %.1f %.1f %.1f %.1f 0C%.1f %.1f %.1f %.1f 0 0Z' % (L * .22, -L * .34, L * .7, -L * .32, L, L * .7, L * .32, L * .22, L * .34); S = tr(S, dx=x, dy=y, rot=a, cx=0, cy=0); t.temizle(S, .8); t.shape(S, AN, 3, hatch=.8, hl=0, line=1.8); c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); t.ink([(x, y), (x + c * L * .85, y + s * L * .85)], 1.3)
    [(t.shape(ell(x, y, 5), KR, 1.8, hatch=.4, hl=1, line=1.6), t.fill(ell(x - 1.4, y - 1.4, 1.2), AN)) for x, y in ((64, 44), (73, 47), (68, 53))]
    t.shape('M12 50H88C88 68 80 80 66 85L70 95H30L34 85C20 80 12 68 12 50Z', OR, 8, hl=3, line=2.1); t.shape('M8 46H92C95 46 95 56 92 56H8C5 56 5 46 8 46Z', AN, 2.4, hl=0, line=1.9); t.shape('M27 94H73V100H27Z', AN, 1.6, hl=0, line=1.8); t.shape(yildiz5(50, 70, 8, .4), KR, 1.4, hatch=.4, hl=0, line=1.5)


@basarim('fisher')
def f(t):
    from c_doga import balik
    t.fill(ribbon([(78, 28), (84, 12), (80, -8)], 1.7), AN)
    with t(s=.92, dy=-4, dx=-3):
        balik(t, '#7a5a34', '#c8a878', 'krem', kal=1.12)
    t.shape(ell(83, 10, 5.4, 6.4), KR, 1.6, hatch=.4, hl=1, line=1.6); t.shape('M77.6 10H88.4C88 17 78 17 77.6 10Z', AN, 0, hatch=0, hl=0, line=1.4)
    t.fill('M-4 92C4 84 10 84 18 91C26 98 34 98 42 91C50 84 58 84 66 91C74 98 82 98 90 91C96 86 100 85 106 88V108H-4Z', AN); t.ink([(-4, 92), (4, 86), (10, 86), (18, 91), (26, 96), (34, 96), (42, 91), (50, 86), (58, 86), (66, 91), (74, 96), (82, 96), (90, 91), (104, 87)], 2, False)
    [t.shape(S, AN, 1, hatch=0, hl=0, line=1.4) for S in ('M12 72C8 78 8 82 12 83C16 82 16 78 12 72Z', 'M40 80C37 84 37 87 40 88C43 87 43 84 40 80Z', 'M4 58C1 63 1 66 4 67C7 66 7 63 4 58Z')]


@basarim('legendfish')
def f(t):
    t.shape('M8 108C4 78 22 58 50 57C78 58 96 78 92 108Z', OR, 8, hl=0, line=2.2); t.shape('M20 108C16 88 30 71 50 70C70 71 84 88 80 108Z', KR, 0, hatch=0, hl=0, line=2.1); t.fill('M28 108C26 94 36 82 50 81C64 82 74 94 72 108Z', INK)
    [t.shape(poly((x - 3.6, y), (x + 3.6, y), (x + (50 - x) * .10, y + 9)), 'beyaz', 0, hatch=0, hl=0, line=1.3) for x, y in ((30, 82), (37, 76.6), (45.4, 73.4), (54.6, 73.4), (63, 76.6), (70, 82))]
    cift(t, lambda y: (t.shape(y(ell(17, 75, 6)), 'beyaz', 0, hatch=0, hl=0, line=1.9), t.fill(y(ell(18.6, 74, 2.8)), INK), t.fill(y(ribbon([(24, 66), (12, 60), (6, 62), (1, 56)], 2.8, lambda u: 1 - .7 * u)), AN)))
    [t.fill(ribbon(P, 3.4, lambda u: .3 + .8 * math.sin(u * 3.14)), AN) for P in ([(-4, 50), (8, 46), (20, 50), (32, 46), (44, 50)], [(56, 50), (68, 46), (80, 50), (92, 46), (104, 50)], [(-2, 60), (4, 57), (11, 60)], [(89, 60), (96, 57), (102, 60)])]
    t.shape('M24 28C40 33 60 33 78 27C76 40 68 47 52 47C36 47 27 40 24 28Z', AN, 4, hl=0, line=2); t.inks([[(30, 36), (50, 39), (74, 35)]], 1.3); t.shape('M44 30C43 20 46 15 51 15C57 15 60 20 59 30Z', KR, 2, hl=0, line=1.6); t.shape(ell(51.4, 12, 4.4), OR, 1, hatch=0, hl=0, line=1.5); t.shape('M42 9C47 11 47 4 51 4C56 4 56 11 61 8C59 13 45 13.6 42 9Z', AN, 0, hatch=0, hl=0, line=1.5); t.fill(ribbon([(62, 20), (76, 32), (88, 44)], 2.4, None, 0), AN)


@basarim('tailor')
def f(t):
    t.shape('M42 8C45 12 55 12 58 8L64 18C72 20 84 16 90 9L97 21C90 31 82 36 78 40C78 52 79 60 84 68C90 74 97 80 96 90L82 95C76 87 68 83 60 84L55 90L50 97L45 90L40 84C32 83 24 87 18 95L4 90C3 80 10 74 16 68C21 60 22 52 22 40C18 36 10 31 3 21L10 9C16 16 28 20 36 18Z', OR, 7, hl=0, line=2.1)
    R = random.Random(3); m = t.maske('M22 24H78V84H22Z'); t.strokes([(R.choice((R.uniform(24, 38), R.uniform(60, 78))), R.uniform(24, 76), 90 + R.uniform(-14, 14), R.uniform(5, 8), R.uniform(-1, 1)) for _ in range(42)], KO, 1.5, clip=m)
    t.ink([(50, 13), (49, 50), (50, 92)], 2.0, False); [t.fill(ribbon([(44, y - 3.4 * (1 if i % 2 else -1)), (56, y + 3.4 * (1 if i % 2 else -1))], 3.2, None, 0), KR) for i, y in enumerate(np.arange(20, 66, 7.4))]
    t.fill(ribbon([(50, 66), (40, 73), (47, 82), (60, 74), (66, 60), (72, 50)], 2.2), KR); S = tr('M50 0C57 6 56.6 60 50 100C43.4 60 43 6 50 0Z', rot=38, s=.80, dx=15, dy=-8); t.temizle(S, 1); t.shape(S, AN, 1.6, hatch=0, hl=0, line=1.9); t.fill(tr(ell(50, 15, 1.8, 6), rot=38, s=.80, dx=15, dy=-8), INK)


@basarim('longshot')
def f(t):
    t.shape('M34 104V66C34 60 36 58 38 56L43 60L47 52L53 60L59 51L62 57C65 59 66 62 66 66V104Z', AN, 6, hl=0, line=2.1); t.shape('M34 76H66V96H34Z', KR, 2.6, hatch=.6, hl=0, line=1.7); t.shape(yildiz5(50, 86, 7, .42), AN, 0, hatch=0, hl=0, line=1.3)
    for S in ('M44 6H56V17H44Z', 'M43 22H57L55 32L49 27L44 34Z', 'M66 34L77 30L73 43Z', 'M30 24L38 20L37 33Z', 'M24 44L33 41L30 51Z', 'M70 14L79 12L74 23Z', 'M80 46L89 47L82 54Z', 'M20 62L27 60L25 67Z', 'M74 58L80 60L74 66Z'):
        t.shape(tr(S, rot=9), AN, 1.6, hatch=.5, hl=0, line=1.6)
    [t.fill(ribbon([(x, y), (x + 30, y)], 2.6, lambda u: .1 + .9 * u, 0), KR) for x, y in ((0, 37), (6, 43.6), (-4, 50))]; t.shape('M40 37H52C60 37.6 64 41 66 44C64 47 60 50 52 51H40Z', OR, 2.4, hl=1.4, line=1.9); t.ink([(46, 37.4), (46, 50.6)], 1.4)


@basarim('rich')
def f(t):
    for rot, dx, dy in ((-19, -11, 4), (17, 12, 2), (-2, 0, -5)):
        with t(rot=rot, dx=dx, dy=dy, cx=50, cy=70):
            S = 'M30 6H70V70H30Z'; t.temizle(S, .9); t.shape(S, AN, 4, dark=.3, hl=0, line=1.9); t.cizgi('M34 10H66V66H34Z', 1.2); t.shape(ell(50, 32, 11, 12.6), OR, 0, hatch=0, hl=0, line=1.5); t.text('$', 50, 32, 21, INK, 'rye')
    t.shape('M8 50H92L90 92C90 96 88 98 84 98H16C12 98 10 96 10 92Z', KR, 7, hl=2.4, line=2.1); t.cizgi('M13 55H87L85.4 90C85 92.6 84 93 82 93H18C16 93 15 92.6 14.6 90Z', 1.2); t.shape('M36 48H64V64C64 74 58 79 50 79C42 79 36 74 36 64Z', OR, 3.4, hl=1.4, line=1.9); t.shape(ell(50, 68, 4.6), AN, 1.2, hatch=0, hl=0, line=1.6)


@basarim('tycoon')
def f(t):
    t.shape('M16 104C18 94 30 90 40 88H60C70 90 82 94 84 104Z', KO, 4, hl=0, line=1.9); t.shape('M40 86L50 98L60 86L66 92L54 104H46L34 92Z', AN, 1.6, hatch=.3, hl=0, line=1.6)
    t.shape('M27 40H73C75 56 74 72 66 82C58 91 42 91 34 82C26 72 25 56 27 40Z', AN, 7, hl=0, line=2.1); cift(t, lambda y: t.shape(y('M27 52C21 50 20 62 27 66Z'), AN, 1, hatch=0, hl=0, line=1.7))
    t.shape('M4 36C6 29 18 33 30 35H70C82 33 94 29 96 36C94 46 76 47 50 47C24 47 6 46 4 36Z', OR, 3, hl=1.8, line=2.1); t.shape('M26 38L22 0C34 -5 66 -5 78 0L74 38C64 41 36 41 26 38Z', OR, 7, hl=3, line=2.1); t.shape('M25 26C36 30 64 30 75.4 26L74 38C64 41 36 41 26 38Z', KR, 2, hl=1, line=1.7)
    t.ink([(31, 53), (37, 50), (43, 53)], 2.6); t.fill(ell(38, 57, 2.4), INK); t.shape(ell(62, 57.4, 8), 'beyaz', 0, hatch=0, hl=0, line=2.4); t.fill(ell(62, 57.4, 2.4), INK); t.ink([(70, 60), (75, 72), (73, 86)], 1.4); t.ink([(50, 55), (47, 65), (51, 66.6)], 1.5)
    t.shape('M50 69C44 65 36 67 30 75C25 78 22 75 21 72C20 80 29 85 38 81C44 80 48 77 50 74C52 77 56 80 62 81C71 85 80 80 79 72C78 75 75 78 70 75C64 67 56 65 50 69Z', KO, 0, hatch=0, hl=0, line=1.7); S = ribbon([(55, 82), (68, 86), (79, 89.6)], 6.4, None, 0); t.shape(S, KR, 1.4, hatch=.5, hl=0, line=1.6); t.shape(ribbon([(78, 89.2), (83, 90.8)], 6.4, None, 0), AN, 0, hatch=0, hl=0, line=1.5); duman(t, [(86, 88), (92, 78), (86, 68), (93, 56)], 3.4)


@basarim('boss')
def f(t):
    t.shape('M12 40H88V94H12Z', AN, 6, hl=0, line=2.1); t.shape('M26 4H74V20H26Z', OR, 3, hl=1.4, line=2); t.fill(ribbon([(35, 12), (65, 12)], 3.4, None, 0), AN)
    t.shape('M18 50H47V78H18Z', KO, 0, hatch=0, hl=0, line=2); t.fill('M20 52L32 52L22 72L20 72Z', OR); t.ink([(32.5, 51), (32.5, 77)], 2, False); t.shape('M56 50H80V94H56Z', OR, 3, hl=0, line=2); t.shape('M60 54H76V72H60Z', KO, 0, hatch=0, hl=0, line=1.5); t.shape(ell(74, 80, 2.2), AN, 0, hatch=0, hl=0, line=1.3); t.shape('M14 80H50V86H14Z', OR, 1.4, hatch=.4, hl=0, line=1.6)
    for i in range(7):
        a, b = 14 + i * 10.3, 14 + (i + 1) * 10.3; c, d = 4 + i * 13.14, 4 + (i + 1) * 13.14; t.shape(f'M{a} 20H{b}L{d} 42C{d} 51 {c} 51 {c} 42Z', KR if i % 2 == 0 else AN, 1.4, hatch=.5, hl=0, line=1.7)
    t.shape('M2 94H98V101H2Z', OR, 2, hl=1, line=1.8)


@basarim('counter')
def f(t):
    t.shape('M24 6H76V26H24Z', OR, 3, hl=1.6, line=2); t.shape('M29 10H71V22H29Z', AN, 0, hatch=0, hl=0, line=1.6); t.text('$', 38, 16, 13, INK, 'rye'); t.ink([(47, 13.4), (66, 13.4)], 1.6, False); t.ink([(47, 18.6), (60, 18.6)], 1.6, False); t.shape('M45 26H55V34H45Z', OR, 1, hl=0, line=1.6)
    t.shape('M22 32H78C82 32 84 34 85 38L93 72H7L15 38C16 34 18 32 22 32Z', AN, 6, hl=0, line=2.1); t.shape('M4 70H96V96H4Z', OR, 5, hl=2.2, line=2.1); t.shape('M12 76H88V90H12Z', KR, 2.6, hl=1.2, line=1.7); t.shape('M42 80H58V86H42Z', AN, 0, hatch=0, hl=0, line=1.5)
    [t.shape(ell(28 + i * 11 - j * (2 - i) * 1.2, 41 + j * 9.6, 3.9, 3.4), KR if (i, j) in ((4, 0), (0, 2)) else KO, .8, hatch=0, hl=0, line=1.5) for j in range(3) for i in range(5)]
    t.shape(ribbon([(90, 60), (97, 56), (97, 44)], 3.6), OR, .8, hatch=0, hl=0, line=1.5); t.shape(ell(97, 41, 4), KR, 1, hatch=0, hl=0, line=1.5)


@basarim('patron')
def f(t):
    def yuz(y, x0, ten, giy, kravat):
        t.shape(y('M50 104C51 84 60 78 72 78C86 78 96 84 98 104Z'), giy, 4, hl=0, line=2); t.shape(y('M60 44H86C88 62 84 78 73 78C62 78 58 62 60 44Z'), ten, 4, hl=0, line=2)
    # yanlarda kadın ve kasketli, önde melon şapkalı
    t.shape('M-6 104C-4 80 6 72 18 72C30 72 40 80 42 104Z', OR, 4, hl=0, line=2); t.shape(ell(19, 26, 6.4), KR, 1.4, hatch=.4, hl=0, line=1.7); t.shape('M3 50C1 34 9 28 19 28C29 28 37 34 35 50C34 58 32 64 29 68H9C6 64 4 58 3 50Z', KR, 3, hl=0, line=1.9); t.shape('M9 46C16 45 22 42 25 38C28 42 30 46 30 50C30 62 26 70 19.6 70C13 70 9 62 9 46Z', AN, 3, hl=0, line=1.8); [t.fill(ell(x, 53, 1.6, 1.9), INK) for x in (15, 24.4)]; t.ink([(16, 61), (19.6, 62.6), (23.4, 61)], 1.5)
    t.shape('M58 104C60 80 70 72 82 72C94 72 104 80 106 104Z', KR, 4, hl=0, line=2); t.shape('M71 44H92C94 60 90 70 81.6 70C73 70 69 60 71 44Z', OR, 3, hl=0, line=1.9); t.shape('M66 46C64 32 72 26 82 26C92 26 99 32 97 42L88 46Z', AN, 3, hl=1.4, line=1.9); t.shape('M62 49C62 45 70 42 88 44L90 48C80 48 70 52 62 49Z', AN, 1, hatch=0, hl=0, line=1.6); [t.fill(ell(x, 53.4, 1.6, 1.9), INK) for x in (77, 86.4)]; t.ink([(78, 62), (82, 63), (86, 61.6)], 1.5)
    S = 'M20 106C22 88 34 80 50 80C66 80 78 88 80 106Z'; t.temizle(S, 1); t.shape(S, KO, 4, hl=0, line=2.1); t.shape('M41 80L50 90L59 80L64 84L53 100H47L36 84Z', AN, 1, hatch=.3, hl=0, line=1.6); S = 'M34 40H66C69 60 64 82 50 82C36 82 31 60 34 40Z'; t.temizle(S, 1); t.shape(S, AN, 5, hl=0, line=2.1); [t.fill(ell(x, 55, 2, 2.4), INK) for x in (43, 57)]; t.inks([[(38.6, 49.6), (43, 48), (47, 49.6)], [(53, 49.6), (57, 48), (61.4, 49.6)]], 1.7)
    t.shape('M50 64C46 61 40 63 36 69C42 72 47 71 50 68C53 71 58 72 64 69C60 63 54 61 50 64Z', KO, 0, hatch=0, hl=0, line=1.5); t.shape('M32 38C30 20 38 10 50 10C62 10 70 20 68 38Z', OR, 5, hl=2.6, line=2.1); t.shape('M31.6 32C42 36 58 36 68.4 32V39H31.6Z', KR, 1.4, hl=0, line=1.6); t.shape('M22 40C24 34 34 39 50 39C66 39 76 34 78 40C76 47 64 48 50 48C36 48 24 47 22 40Z', OR, 2, hl=1.2, line=2)


@basarim('supplier')
def f(t):
    t.shape('M4 60H92V74H12Z', OR, 4, hl=1.8, line=2.1); t.inks([[(8, 67), (50, 67.6), (90, 67)]], 1.2); t.shape('M2 20C10 14 20 17 26 19C36 14 46 15 50 18C58 14 68 15 74 18C80 15 90 14 98 20C96 34 92 46 90 60H12C10 46 4 34 2 20Z', AN, 7, hl=0, line=2.1); t.inks([[(26, 19), (24, 38), (28, 59)], [(50, 18), (49, 38), (50, 59)], [(74, 18), (76, 38), (72, 59)]], 1.7)
    [t.ink([(x, 25), (x + 5, 24)], 1.2) for x in (32, 57, 81)]
    for x, r in ((26, 18), (76, 18)):
        t.temizle(ell(x, 80, r + 1.4), .8); [t.shape(ribbon([(x, 80), (x + (r - 2) * math.cos(a), 80 + (r - 2) * math.sin(a))], 2.8, None, 0), AN, .6, hatch=0, hl=0, line=1.1) for a in np.linspace(.2, 6.483, 11)[:-1]]; t.shape(daire(x, 80, r - 1, 4.6), KR, 1.4, hatch=.4, hl=0, line=1.7); t.shape(ell(x, 80, 5), OR, 1, hatch=0, hl=0, line=1.6); t.fill(ell(x, 80, 1.7), INK)


@basarim('fivestar')
def f(t):
    t.shape('M-4 6H92C97 6 97 14 92 14H-4Z', OR, 2.4, hl=1.2, line=1.9); t.fill(ribbon([(0, 34), (4, 22), (22, 15)], 3, None), OR); [[t.shape(daire(x + (0 if k % 2 else .1), 18 + k * 6.4, 3.2 if k % 2 else 1.8, 2, 3.8), AN, 0, hatch=0, hl=0, line=1) for k in range(3)] for x in (24, 78)]
    t.shape('M10 38C24 36 32 30 50 30C68 30 76 36 92 38V84C76 86 68 93 50 93C32 93 24 86 10 84Z', AN, 6, hl=0, line=2.2); t.cizgi('M15 43C27 41 35 35 50 35C65 35 73 41 87 43V79.6C73 81 65 88 50 88C35 88 27 81 15 79.6Z', 1.2)
    for x, y, r in ((22.4, 63, 7), (77.6, 63, 7), (35, 61, 9.6), (65, 61, 9.6), (50, 61, 15)):
        t.shape(yildiz5(x, y, r, .44), KR, 1.8, hatch=.5, hl=.8, line=1.7)


@basarim('magnate')
def f(t):
    for x, y, r in ((30, 12, 7), (39, 6, 8), (50, 9, 6), (64, 4, 8), (75, 9, 7), (86, 3, 8)):
        t.shape(ell(x, y, r, r * .8), AN, 1.4, hatch=.3, hl=0, line=1.5)
    for x, y in ((22, 18), (48, 16), (74, 14)):
        t.shape(f'M{x} {y}H{x + 12}L{x + 14} 62H{x - 2}Z', OR, 3, hl=1.4, line=2); t.shape(f'M{x - 2} {y - 2}H{x + 14}V{y + 5}H{x - 2}Z', KR, 1.4, hl=0, line=1.7); t.ink([(x, y + 14), (x + 12, y + 14)], 1.2, False)
    t.shape('M4 98V58L22 46V58L42 46V58L62 46V58L82 46V58H96V98Z', AN, 6, hl=0, line=2.1); t.inks([[(8, 66), (20, 66)], [(80, 68), (92, 68)], [(6, 76), (16, 76)], [(84, 78), (94, 78)]], 1.2); [t.shape(rect(x, 82, 9, 10), KO, 0, hatch=0, hl=0, line=1.6) for x in (10, 81)]
    n = 10; G = []
    for i in range(n):
        for d, r in ((-.27, 19), (-.19, 25), (.19, 25), (.27, 19)):
            a = (i + d) / n * 2 * math.pi; G.append((50 + r * math.cos(a), 78 + r * math.sin(a)))
    G = [G + [G[0]]]; t.temizle(G, 1.2); t.shape(G, KR, 4, hl=1.6, line=2); t.shape(ell(50, 78, 11), AN, 2, hatch=.4, hl=0, line=1.9); t.shape(ell(50, 78, 4.4), KO, 0, hatch=0, hl=0, line=1.5)


@basarim('worker')
def f(t):
    t.shape('M4 50H30C36 50 36 46 36 44H94C95 56 82 61 70 62C66 68 67 74 74 80H80V92H28V80H36C43 74 44 67 39 62C24 62 8 60 4 50Z', OR, 6, hl=3, line=2.2); t.inks([[(38, 50), (60, 51), (88, 50)], [(33, 86), (54, 86.6), (76, 86)]], 1.3); t.shape('M20 90H88V100H20Z', AN, 2.4, hl=0, line=1.9)
    isinlar(t, 56, 42, 9, 30, 13, 3.4, KR, 180, 360); S = tr('M46 18H54V66H46Z', rot=62, cx=50, cy=30, dx=17, dy=-6); t.temizle(S, 1); t.shape(S, KR, 2.4, hl=1.2, line=1.8); S = tr('M32 8H66C70 12 70 24 66 28H32C28 26 28 10 32 8Z', rot=62, cx=50, cy=30, dx=17, dy=-6); t.temizle(S, 1); t.shape(S, AN, 4, hl=0, line=2)
