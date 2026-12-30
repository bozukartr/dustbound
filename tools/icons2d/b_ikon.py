"""55 başarımın simgesi: her biri ayrı nesne, hepsi tek stilde (ikon.py). Tuval 100 × 100, y aşağı; ışık sol üstten."""
from ikon import *
from c_alet import alev, muhur
from c_deger import isilti, sikke, zincir
from c_silah import halat
from c_sise import yaprak

@basarim('begin')
def f(t):
    isinlar(t, 50, 58, 33, 57, 17, 4.2, AN, 180, 360); t.shape(ell(50, 58, 27), KR, 5, hl=2); m = t.maske('M-10 58H110V120H-10Z')
    t.shape('M-6 66C8 56 20 58 32 60C44 62 56 62 68 59C82 55 94 57 106 64V110H-6Z', OR, 7, hl=1.6); t.shape('M46 61C52 60 57 61 56 64C54 69 40 71 40 77C40 85 66 88 76 110H22C20 96 26 90 28 82C30 74 44 68 46 61Z', AN, 4, hl=0, hatch=.5)
    t.inks([[(10, 70), (18, 69), (26, 71)], [(66, 70), (78, 67), (92, 70)], [(6, 84), (12, 83), (20, 85)], [(74, 82), (84, 80), (96, 83)]], 1.3); t.inks([[(47, 68), (45, 71)], [(42, 78), (45, 83)], [(49, 89), (52, 97)]], 1.6)


@basarim('tale_last')
def f(t):
    t.shape('M-4 94C10 78 28 74 50 74C72 74 92 80 104 94V106H-4Z', OR, 7, hl=2); R = random.Random(4); t.inks([[(x, y), (x + 3, y + 1.4)] for x, y in ((14, 90), (26, 84), (36, 92), (62, 90), (72, 84), (86, 92), (50, 97))], 1.5)
    t.shape('M41 20H52V84H41Z', AN, 4, hl=1.6); t.shape('M19 33H74V44H19Z', AN, 3.6, hl=1.4); t.inks([[(44, 48), (44.6, 62), (44, 76)], [(48, 20), (48.4, 28)], [(24, 38), (34, 37.4)], [(58, 39), (69, 38.4)]], 1.1); t.inks([[(41, 33), (52, 44)], [(52, 33), (41, 44)]], 1.5)
    t.temizle(tr('M6 52C12 42 20 50 32 57C44 64 58 63 68 56C78 49 88 40 95 48C96 62 76 80 50 81C26 82 8 68 6 52Z', dx=-3, dy=-34, rot=-9, s=.50), 1.0)
    with t(dx=-3, dy=-34, rot=-9, s=.50):
        ITEMS['hat_cowboy'][0](t)
    with t(rot=17, cx=82, cy=60):
        t.shape('M79 20H85V74H79Z', AN, 2.4, hl=1); t.shape('M73 12H91C94 12 94 20 91 20H73C70 20 70 12 73 12Z', OR, 2, hl=1); t.shape('M71 68C77 65 87 65 93 68C95 80 90 91 82 97C74 91 69 80 71 68Z', KR, 4, hl=1.4)


@basarim('bear')
def f(t):
    cift(t, lambda y: (t.shape(y('M6 26C2 12 14 2 26 8C32 12 32 22 26 30L14 38C10 36 7 32 6 26Z'), OR, 4, hl=2), t.shape(y('M13 25C11 17 18 12 24 16C26 20 25 25 21 29Z'), KO, 0, hatch=0, hl=0, line=1.2)))
    t.shape('M50 8C64 7 78 14 85 26C94 38 96 52 90 64C88 78 78 94 62 100H38C22 94 12 78 10 64C4 52 6 38 15 26C22 14 36 7 50 8Z', OR, 9, hl=3); R = random.Random(5)
    t.strokes([(50 + q * (30 + R.uniform(0, 13)), 30 + R.uniform(0, 44), 90 + q * -R.uniform(-8, 26), R.uniform(6, 10), R.uniform(-1, 1)) for q in (-1, 1) for _ in range(22)], INK, 1.5, ink=True); t.strokes([(50 + R.uniform(-13, 13), 14 + R.uniform(0, 10), 90 + R.uniform(-14, 14), 7, 0) for _ in range(9)], INK, 1.4, ink=True)
    t.shape('M50 30C58 30 63 36 66 44C76 48 80 58 77 68C76 82 66 96 50 97C34 96 24 82 23 68C20 58 24 48 34 44C37 36 42 30 50 30Z', AN, 6, hl=0)
    t.shape('M28 62C36 54 44 57 50 59C56 57 64 54 72 62C74 78 64 93 50 93C36 93 26 78 28 62Z', KR, 0, hatch=0, hl=0, line=2.4); t.shape('M38 84C42 76 58 76 62 84C58 92 42 92 38 84Z', 'pembe', 2, hatch=.4, hl=0, line=1.2)
    cift(t, lambda y: (t.shape(y('M31.5 58C34 56.4 37 56 40 56.6L36.4 72Z'), 'beyaz', 1.4, hatch=0, hl=0, line=1.4), t.shape(y('M36 88C34 86 33 83.6 32 81L36.8 74L40.6 90Z'), 'beyaz', 1.4, hatch=0, hl=0, line=1.4)))
    [t.shape(poly((x - 2.1, 58.6), (x + 2.1, 58.6), (x, 63.2)), 'beyaz', 0, hatch=0, hl=0, line=1) for x in (43.8, 48, 52, 56.2)]
    t.shape('M38 40C42 35 58 35 62 40C62 47 56 52 50 53C44 52 38 47 38 40Z', INK, 0, hatch=0, hl=0); t.fill('M42 40C45 37.6 51 37.4 54 38.6C51 40.6 45 41.6 42 40Z', AN)
    cift(t, lambda y: (t.shape(y('M21 38C26 33 33 34 37 40C32 44 25 44 21 38Z'), 'beyaz', 0, hatch=0, hl=0, line=1.8), t.fill(y(ell(30.4, 39, 2.5)), INK), t.ink(y([[(17, 30), (28, 30), (39, 38)]])[0], 4.2)))


@basarim('cold')
def f(t):
    t.shape(ell(54, 42, 41), AN, 6, dark=.30, hl=0); [t.fill(ell(x, y, a, b, 12), OR, .5, .45) for x, y, a, b in ((72, 28, 8, 5), (80, 48, 5, 7), (66, 60, 6, 4), (34, 22, 6, 4), (60, 13, 4, 2.6))]
    D = 'M92 104C92 88 88 74 80 64L86 60L77 56L80 50L70 48C72 42 77 36 79 27C71 28 63 32 58 37C53 31 49 22 47 11C45 5 38 4 35 9C35 18 38 27 43 35L33 23C30 20 26 21 25 25C27 34 31 42 34 48L30 55L34 58L27 68L31 71L22 82L26 85C20 92 17 98 16 104Z'
    t.temizle(D, 1.6); t.shape(D, KO, 0, hatch=0, hl=0, line=1.6)
    t.fill('M47 13C49 23 53 32 58 38L52 46C46 40 41 30 38 18C39 12 44 9 47 13Z', AN); t.fill('M74 32C69 33 65 36 62 39L67 44Z', KR); t.shape('M50 34C53 33.4 55.6 34.6 57 37C54 38.4 51 37.6 50 34Z', KR, 0, hatch=0, hl=0, line=.9)
    R = random.Random(8); t.strokes([(40 + i * 5.4 + R.uniform(-2, 2), 52 + j * 9.4 + i * 1.6, 92 - (i - 4) * 5, R.uniform(8, 12), R.uniform(-1, 1)) for j in range(6) for i in range(-2 - j // 3, 9 + j // 3)], AN, 1.9, clip=t.maske(D))
    t.fill(ell(37.4, 8.4, 3.6, 3), INK); t.ink([(38, 14), (41, 25), (45, 35)], 1.6)


@basarim('train')
def f(t):
    with t(s=.90, dy=5):
        cift(t, lambda y: t.shape(y('M3 62H24V80H3Z'), OR, 4, hl=2)); t.shape('M8 50H92V60H8Z', AN, 3, hl=1.4)
        t.shape(ell(50, 44, 32), OR, 8, hl=3); t.shape(ell(50, 44, 25.5), AN, 5, dark=.34, hl=0); [t.fill(ell(50 + 28.7 * math.cos(a), 44 + 28.7 * math.sin(a), 1.5), INK) for a in np.linspace(0, 6.283, 17)[:-1]]
        t.inks([[(28, 36), (50, 34), (72, 36)], [(28, 54), (50, 56), (72, 54)]], 1.5); t.shape(yildiz5(50, 45, 12.5, .44), KR, 2.4, hatch=.5, hl=0, line=1.7)
        t.temizle(ell(50, 13, 12), 1); isinlar(t, 50, 13, 15, 27, 12, 3.4, AN, 200, 340); t.shape(ell(50, 13, 11.5), AN, 3, hl=0, line=2.2); t.shape(ell(50, 13, 6.4), KR, 0, hatch=0, hl=0, line=1.2)
        t.shape('M12 70H88L102 100H-2Z', AN, 5, hl=0); [t.shape(poly((50 + q * a, 73), (50 + q * (a + 5), 73), (50 + q * (b + 7.6), 100), (50 + q * b, 100)), KO, 0, hatch=0, hl=0, line=1.1) for a, b in ((2.5, 4), (12, 18), (21.6, 32)) for q in (-1, 1)]; t.shape('M8 66H92V74H8Z', KR, 2.6, hl=1.4)


@basarim('gambler')
def f(t):
    def kart(rot, dx, dy, ust, renk, s):
        with t(rot=rot, dx=dx, dy=dy, s=s):
            t.temizle(rect(22, 8, 56, 82, 6), 1.6); t.shape(rect(22, 8, 56, 82, 6), AN, 4, dark=.30, hl=0, line=2); t.text(ust, 31, 21, 17, renk, 'rye'); t.text(ust, 69, 77, 17, renk, 'rye', rot=180)
            return renk
    kart(-17, -15, 0, 'J', KR, .92)
    with t(rot=-17, dx=-15, dy=0, s=.92):
        t.fill('M50 66C38 56 32 48 36 40C40 34 47 36 50 43C53 36 60 34 64 40C68 48 62 56 50 66Z', KR)
    kart(12, 15, 0, 'A', INK, .96)
    with t(rot=12, dx=15, dy=0, s=.96):
        t.fill('M50 26C60 38 71 46 69 57C67 65 57 65 53 59C53 66 56 70 60 73H40C44 70 47 66 47 59C43 65 33 65 31 57C29 46 40 38 50 26Z', INK)
    for x, y, c in ((27, 92, KR), (27, 85, AN), (27, 78, KR)):
        t.shape(ell(x, y, 21, 8), c, 2.6, hl=0, line=1.7); [t.fill(ell(x + 17.6 * math.cos(a), y + 6 * math.sin(a), 2.5, 1.5), AN if c == KR else KR) for a in np.linspace(.3, 6.58, 9)[:-1]]
    t.cizgi(ell(27, 78, 11, 4), 1.2)


@basarim('gunslinger')
def f(t):
    isinlar(t, 50, 40, 12, 56, 16, 4.6, KR, don=11)
    for ters, rot in ((True, 38), (False, -38)):
        genis(t, 'cattleman', 50 + (3 if ters else -3), 50, rot, .56, ters)


@basarim('treasure')
def f(t):
    isinlar(t, 50, 44, 16, 62, 15, 6.5, KR, 190, 350); t.shape('M12 40C10 22 24 10 50 10C76 10 90 22 88 40L84 50H16Z', OR, 6, hl=2.4); t.shape('M20 42C20 28 32 20 50 20C68 20 80 28 80 42V50H20Z', KO, 0, hatch=0, hl=0, line=1.6)
    [t.shape(S, AN, 2, hl=0, line=2) for S in ('M27 13L34 11L36 48H28Z', 'M66 11L73 13L72 48H64Z')]
    t.shape('M17 56C22 44 34 38 50 37C66 38 78 44 83 56Z', AN, 0, hatch=0, hl=0, line=1.6); R = random.Random(2)
    for x, y in ((28, 50), (72, 50), (38, 45), (62, 45), (50, 42), (33, 54), (45, 51), (57, 51), (68, 55)):
        t.shape(ell(x, y, 7, 5.2, R.uniform(-20, 20)), AN, 2, hatch=.5, hl=0, line=1.5); t.cizgi(ell(x, y, 4, 2.7, 0), .9)
    t.shape('M10 56H90L86 94H14Z', OR, 7, hl=2.4); t.inks([[(12, 69), (50, 70), (88, 69)], [(13, 82), (50, 83), (87, 82)]], 1.4); [t.shape(S, AN, 2.4, hl=0, line=1.8) for S in ('M24 56H33L34 94H26Z', 'M67 56H76L74 94H66Z')]; t.shape('M6 52H94V61H6Z', AN, 3, hl=1.4)
    t.shape('M40 54H60V74C56 80 44 80 40 74Z', KR, 3, hl=1.4, line=2); t.fill(ell(50, 64, 3.2), INK); t.fill('M48.4 64H51.6L52.6 73H47.4Z', INK)
