"""Toptan mallar: sandık, fıçı, çuval, balya, kasa, güğüm; ne taşıdığı üstünden ve etiketinden belli olur"""
from firca import *
from c_sise import yaprak, inek
from c_silah import halat
from c_yemek import cekirdek


def ip_(t, P, w=3.8, c='krem'):
    """köşeli ip: her düz parça ayrı halat"""
    [halat(t, [a, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), b], w, c) for a, b in zip(P, P[1:])]


def kasa(t, c, ad, ic=None, yazi='koyu', alt=None, bag='demir'):
    """üstü açık sandık: önce arka kenar, sonra içindekiler (ic), en son ön yüz"""
    k = mix(c, INK, .35); t.shape(poly((14, 38), (86, 38), (94, 50), (6, 50)), k, 0, hatch=0, hl=0, line=1.4); t.fill(poly((18, 41), (82, 41), (88, 52), (12, 52)), INK, k=.8)
    if ic:
        ic(t)
    t.shape(rect(6, 50, 88, 46, 1), c, 6, hl=2.6); t.inks([[(7, 65.4), (93, 65)], [(7, 80.6), (93, 81)]], 1.5, taper=False); t.inks([[(26, 55), (44, 54)], [(60, 60), (76, 59)], [(24, 89), (40, 90)], [(62, 87), (78, 88)]], .8)
    for x in (6, 83):
        t.shape(rect(x, 50, 11, 46, 1), mix(c, 'krem', .14), 2.4, hatch=.6, hl=1.2, line=1.4); [t.fill(ell(x + 5.5, y, 1.5), INK) for y in (56, 73, 89)]
    n = 73 if not alt else 69; t.text(ad, 50, n, 19, yazi, maxw=58); alt and t.text(alt, 50, 86, 8.5, yazi, 'fell', maxw=54)


def cuval(t, c, ad, ic, yazi='koyu', alt=None, serit=None):
    """ağzı kıvrılmış açık çuval"""
    m = t.shape('M16 38C10 52 4 70 8 86C10 98 28 99 50 99C72 99 90 98 92 86C96 70 90 52 84 38Z', c, 10, hl=4); t.inks([[(20, 48), (15, 64), (17, 78)], [(80, 48), (86, 62), (84, 78)], [(30, 46), (28, 54)], [(70, 46), (73, 55)], [(24, 92), (36, 95)]], 1.2)
    if serit:
        [t.fill(ribbon([(4, y - 1), (28, y + 2.4), (50, y + 3), (72, y + 2.4), (96, y - 1)], 3.4), serit, clip=m) for y in (52, 88)]
    t.text(ad, 50, 69 if alt else 72, 21, yazi, maxw=64); alt and t.text(alt, 50, 83, 9, yazi, 'fell', maxw=52); t.shape(ell(50, 34, 35, 11), 'koyu', 0, hatch=0, hl=0); ic(t); t.shape('M12 32C14 44 32 48 50 48C68 48 86 44 88 32C92 36 92 44 86 48C74 55 26 55 14 48C8 44 8 36 12 32Z', c, 3, hl=1.6)


def yigin(t, c, tane, n=90, seed=2, tep=12):
    """çuvalın ağzından taşan tepecik"""
    D = f'M17 34C24 {26 - tep * .4} 38 {24 - tep} 50 {24 - tep}C62 {24 - tep} 76 {26 - tep * .4} 83 34C80 44 66 47 50 47C34 47 20 44 17 34Z'; m = t.shape(D, c, 5, hl=0); R = random.Random(seed)
    for _ in range(n):
        x, y = R.uniform(18, 82), R.uniform(12, 45); tane(t, x, y, R, m)
    t.cizgi(D, 1.5)


def balya(t, c, ic=None, ip='krem', yan=None):
    """üstten görünen iplenmiş balya"""
    U_, Y, O = poly((8, 34), (36, 16), (96, 24), (70, 44)), poly((70, 44), (96, 24), (94, 76), (70, 98)), poly((8, 34), (70, 44), (70, 98), (10, 86)); t.shape(U_, mix(c, 'krem', .22), 0, hatch=0, hl=0); t.shape(Y, mix(c, INK, .28), 4, hl=0); t.shape(O, c, 7, hl=2.6)
    if ic:
        ic(t)
    for a, b, d, w in (((25, 36.8), (52, 18.2), (26.5, 89.4), 0), ((52, 41), (79, 21.8), (53, 94.6), 0)):
        ip_(t, [b, a, d], 3.8, ip)
    ip_(t, [(8.6, 60), (70, 71), (95, 50)], 3.8, ip)


@item('gd_dry')
def f(t):
    def ic(t):
        t.shape(rect(16, 14, 22, 34, 2), 'krem', 3, dark=.3, hl=1.4); t.text('TEA', 27, 28, 9, 'bordo', maxw=17); t.shape(rect(40, 22, 20, 28, 1), 'acik', 3, hl=0); t.shape(rect(40, 27, 20, 16, 0), 'kiremit', 2, hatch=.5, hl=0, line=1.2); t.shape(ell(50, 22, 10, 3.4), 'celik', 0, hatch=0, hl=0, line=1.3); t.shape('M64 48V22C64 16 68 16 68 10H78C78 16 82 16 82 22V48Z', 'cam', 3, hl=1.6); t.shape(rect(68, 5, 10, 7, 1), 'deri', 1, hatch=0, hl=0, line=1.3)
    kasa(t, 'deri', 'GOODS', ic, 'krem', 'provisions')


@item('gd_meat')
def f(t):
    def ic(t):
        t.shape('M10 46C8 28 24 16 38 20C52 24 54 38 48 50H12Z', 'kiremit', 5, hl=2); t.shape(ell(33, 34, 9, 7), 'krem', 1.6, dark=.3, hatch=0, hl=0, line=1.3); t.fill(ell(33, 34, 4.4, 3.4), 'pembe'); t.shape('M50 50C46 32 58 18 74 22C88 26 92 40 86 50Z', 'bordo', 5, hl=2); t.shape(ribbon([(76, 26), (84, 14), (90, 8)], 6), 'krem', 1.4, hatch=0, hl=.8, line=1.4); t.shape(ell(92, 8, 4.4), 'krem', 1, hatch=0, hl=0, line=1.3); t.shape('M54 46C52 34 62 26 72 28C66 34 62 40 62 48Z', 'krem', 1, dark=.3, hatch=0, hl=0, line=1.2)
    kasa(t, 'hardal', 'MEAT', ic, 'bordo', 'butchered fresh')


@item('gd_iron')
def f(t):
    def ic(t):
        for x, y in ((8, 32), (38, 32), (62, 32), (22, 17), (50, 17)):
            t.shape(poly((x, y + 15), (x + 5, y + 2), (x + 23, y + 2), (x + 30, y + 15)), 'celik', 3, hl=1.6); t.shape(poly((x + 5, y + 2), (x + 9, y - 3), (x + 26, y - 3), (x + 23, y + 2)), 'acik', 0, hatch=0, hl=0, line=1.2)
    kasa(t, 'demir', 'IRON', ic, 'krem', 'pig iron')


@item('gd_meds')
def f(t):
    def ic(t):
        for x, c, h in ((14, 'yesil', 30), (32, 'kahve', 36), (50, 'deniz', 28), (67, 'bordo', 34)):
            y = 50 - h; t.shape(f'M{x} 50V{y + 14}C{x} {y + 9} {x + 4} {y + 9} {x + 4} {y + 4}H{x + 11}C{x + 11} {y + 9} {x + 15} {y + 9} {x + 15} {y + 14}V50Z', c, 2.6, hl=1.6); t.shape(rect(x + 3.4, y - 2, 8.4, 7, 1), 'deri', 1, hatch=0, hl=0, line=1.2); t.fill(rect(x + 2.4, y + 20, 10.4, 9), 'krem')
    kasa(t, 'krem', '', ic); t.fill(rect(44, 55, 12, 36), 'kiremit'); t.fill(rect(32, 67, 36, 12), 'kiremit'); t.cizgi(svg('M44 55H56V67H68V79H56V91H44V79H32V67H44Z'), 1.4)


@item('gd_soap')
def f(t):
    def ic(t):
        for x, y, c in ((14, 30, 'krem'), (40, 30, 'pembe'), (64, 30, 'krem'), (27, 15, 'pembe'), (52, 15, 'krem')):
            t.shape(rect(x, y + 4, 23, 14, 2), c, 2.6, dark=.32, hatch=.5, hl=0, line=1.4); t.shape(poly((x, y + 5), (x + 5, y - 1), (x + 27, y - 1), (x + 23, y + 5)), c, 0, hatch=0, hl=0, line=1.2)
        [(t.shape(ell(x, y, r), 'gok', r * .3, dark=.25, hatch=0, hl=0, line=1.1), t.fill(ell(x - r * .3, y - r * .3, r * .26), 'beyaz')) for x, y, r in ((86, 14, 6), (94, 26, 4), (12, 14, 5), (80, 3, 3.4))]
    kasa(t, 'gok', 'SOAP', ic, 'lacivert', 'pure lye')


@item('gd_tools')
def f(t):
    def ic(t):
        with t(rot=-16, cx=26, cy=50):
            t.shape(rect(22, 10, 7, 44, 1), 'hardal', 1.6, hl=.8); t.shape('M12 4H36C40 4 42 8 42 14H30V17H20V14H12Z', 'celik', 2.6, hl=1.4)
        with t(rot=12, cx=54, cy=50):
            t.shape(poly((44, 50), (48, 6), (66, 12), (66, 50)), 'acik', 3, hl=1.6); [t.ink([(48 - i * .35, 9 + i * 4), (45.4 - i * .35, 11 + i * 4)], 1.1, sm=0) for i in range(9)]
        with t(rot=24, cx=80, cy=50):
            t.shape(rect(74, 22, 7, 30, 1), 'pas', 1.6, hl=.8); t.shape(rect(75.4, 6, 4.2, 18, .5), 'celik', 1, hatch=0, hl=.6, line=1.3)
    kasa(t, 'pas', 'TOOLS', ic, 'krem', 'forged steel')


@item('gd_arms')
def f(t):
    def ic(t):
        for i, x in enumerate((15, 26, 37, 48)):
            y = 14 + (i % 2) * 3; t.shape(f'M{x} {y + 14}C{x} {y + 4} {x + 2} {y} {x + 4.5} {y - 2}C{x + 7} {y} {x + 9} {y + 4} {x + 9} {y + 14}Z', 'pas', 1.6, hatch=0, hl=1, line=1.3); t.shape(rect(x - .4, y + 13, 9.8, 30, .5), 'altin', 2.4, hatch=.5, hl=1.4, line=1.3)
        for x, r in ((66, 4), (78, 10)):
            with t(rot=r, cx=x, cy=50):
                t.shape(rect(x - 5, 14, 11, 40, 1), 'kiremit', 2.6, hl=1.4); t.shape(rect(x - 5, 14, 11, 4, 0), 'krem', 0, hatch=0, hl=0, line=1.1); t.ink([(x, 14), (x + 3, 6), (x - 1, 0)], 1.8)
    kasa(t, 'zeytin', 'AMMO', ic, 'krem', 'keep dry')


@item('gd_lux')
def f(t):
    def ic(t):
        t.shape('M8 50C10 34 24 28 40 32C56 24 80 26 92 50Z', 'mor', 4, hl=2); t.shape(poly((26, 46), (28, 30), (34, 30), (36, 46)), 'altin', 1.6, hatch=0, hl=0, line=1.3); [t.shape(ribbon([(31, 30), (31 + d * .7, 22), (31 + d, 14)], 4), 'altin', 1, hatch=0, hl=0, line=1.3) for d in (-13, 0, 13)]; [(t.shape(rect(31 + d - 2.4, 4, 4.8, 11, 1), 'krem', 1, hatch=0, hl=0, line=1.2), t.fill(ell(31 + d, 0, 2, 3.6), 'altin')) for d in (-13, 0, 13)]
        t.shape('M58 46C52 34 56 24 66 22H72C82 24 86 34 80 46Z', 'deniz', 3, hl=1.8); t.shape(rect(63, 12, 12, 11, 1), 'deniz', 2, hatch=.4, hl=1, line=1.4); t.shape(ell(69, 12, 8, 3), 'altin', 0, hatch=0, hl=0, line=1.3); [t.fill(ell(x, 34, 2.2), 'altin') for x in (61, 69, 77)]; [t.shape(ell(38 + i * 5.2, 47 - 3 * math.sin(i * .7), 2.8), 'beyaz', .8, hatch=0, hl=0, line=1.1) for i in range(6)]
    kasa(t, 'bordo', 'LUXE', ic, 'altin', 'handle with care')


# ------------------------------------------------ fıçılar
def fici(t, c, ad, ic=None, yazi='krem', alt=None, cember='demir'):
    D = 'M16 24C6 42 6 74 16 94C30 101 70 101 84 94C94 74 94 42 84 24Z'; m = t.shape(D, c, 10, hl=4); [t.ink([(50 + q * 27, 26), (50 + q * 36, 60), (50 + q * 27, 97)], 1.3, False, clip=m) for q in (-1, -.62, -.24, .24, .62, 1)]
    for y, k in ((31, 1), (84, 1)):
        t.shape(ribbon([(9 if y > 40 else 12.4, y), (28, y + 6), (50, y + 7.6), (72, y + 6), (91 if y > 40 else 87.6, y)], 7), cember, 2, hatch=.5, hl=1.2, line=1.4, clip=t.maske(tr(D, s=1.03, cx=50, cy=60)))
    t.shape(rect(18, 50, 64, 26, 1), 'krem' if yazi != 'krem' else mix(c, INK, .45), 2, dark=.25, hatch=.5, hl=0, line=1.4); t.text(ad, 50, 60 if alt else 63, 16, yazi, maxw=56); alt and t.text(alt, 50, 71, 7.6, yazi, 'fell', maxw=52); t.shape(ell(50, 24, 34, 10), mix(c, 'krem', .2), 0, hatch=0, hl=0); t.shape(ell(50, 24, 29, 7.4), INK if ic else mix(c, 'krem', .1), 0, hatch=0, hl=0, line=1.2); ic and ic(t)


@item('gd_drink')
def f(t):
    fici(t, 'pas', 'WHISKEY', None, 'krem', 'aged 6 years'); t.inks([[(28, 22), (72, 21)], [(24, 26), (76, 26)]], 1.0); t.shape(ell(50, 24, 5, 2.6), 'altin', 0, hatch=0, hl=0, line=1.3); t.shape(rect(45, 79, 10, 8, 1), 'altin', 1.6, hatch=0, hl=.8, line=1.4); t.shape(poly((47, 87), (53, 87), (52, 94), (48, 94)), 'altin', 1, hatch=0, hl=0, line=1.3)
    t.shape('M46 97C50 102 54 102 54 106C54 111 46 111 46 106C46 103 47 100 46 97Z', 'hardal', 1, hatch=0, hl=.6, line=1.2)


@item('gd_fish')
def f(t):
    def ic(t):
        for x, r, c, h in ((32, -14, 'gok', 0), (68, 13, 'acik', 1), (50, 0, 'deniz', 0)):
            with t(rot=r, cx=x, cy=28):
                t.shape(f'M{x - 9} 30C{x - 10} 16 {x - 6} 4 {x - 2} -4L{x - 11} -15C{x - 4} -13 {x + 4} -13 {x + 11} -15L{x + 2} -4C{x + 6} 4 {x + 10} 16 {x + 9} 30Z', c, 3, hl=1.6); t.inks([[(x - 7, -12), (x - 1, -5)], [(x + 7, -12), (x + 1, -5)]], .9); [t.ink([(x - 5, 6 + i * 6), (x, 9 + i * 6), (x + 5, 6 + i * 6)], .9, False) for i in range(4)]
        m = t.shape('M22 25C30 20 38 22 50 21C62 22 70 20 78 25C74 31 62 32 50 32C38 32 26 31 22 25Z', 'beyaz', 1.4, dark=.25, hatch=0, hl=0, line=1.2); [t.ink([(x, 25), (x + 4, 27)], .9, clip=m) for x in (28, 38, 50, 60, 68)]
    fici(t, 'deniz', 'SALT FISH', ic, 'krem', 'fresh from the bay')


# ------------------------------------------------ çuvallar
def toz(t, x, y, R, m):
    t.fill(ell(x, y, R.uniform(.5, 1.1)), 'celik', clip=m, k=.7)


def tahil(c1, c2, L=3.4):
    def g(t, x, y, R, m):
        t.shape(ell(x, y, L, L * .5, R.uniform(0, 180)), R.choice((c1, c1, c2)), 0, hatch=0, hl=0, line=.9, clip=m)
    return g


@item('gd_flour')
def f(t):
    cuval(t, 'krem', 'FLOUR', lambda t: yigin(t, 'beyaz', toz, 60, tep=15), 'lacivert', 'stone ground', 'lacivert')
    with t(rot=28, cx=72, cy=20):
        t.shape(ribbon([(72, 14), (72, -12)], 5, None, 0), 'deri', 1.4, hatch=.4, hl=.8, line=1.4); t.shape('M62 14H82V28C82 36 62 36 62 28Z', 'acik', 3, hl=1.6)


@item('gd_grain')
def f(t):
    [t.shape(tr(ribbon([(50, 40), (50, 0)], 2.4, None, 0), rot=r, cx=50, cy=40, sy=.8), 'hardal', 0, hatch=0, hl=0, line=1.0) for r in (-26, 0, 26)]
    for r in (-26, 0, 26):
        with t(rot=r, cx=50, cy=40, dy=6, s=.84):
            [t.shape(ell(50 + q * 3.4, -14 + i * 5.4, 4.6, 2.6, q * 58), 'altin', 1, hatch=0, hl=.6, line=1.1) for i in range(4) for q in (-1, 1)]; [t.ink([(50 + q * 3, -14), (50 + q * 8, -26)], .9, sm=0) for q in (-1, 0, 1)]
    cuval(t, 'hardal', 'BARLEY', lambda t: yigin(t, 'altin', tahil('altin', 'hardal'), 110, 4), INK, 'No. 1 malt')


@item('gd_wheat')
def f(t):
    for r, h in ((-34, 4), (-17, -4), (0, -8), (17, -4), (34, 4)):
        with t(rot=r, cx=50, cy=70):
            t.shape(ribbon([(50, 92), (50, h + 20)], 3.4, None, 0), 'hardal', 0, hatch=0, hl=0, line=1.1); [t.shape(ell(50 + q * 3.8, h + 4 + i * 5.8, 5.4, 3, q * 56), 'altin', 1.2, hatch=0, hl=.7, line=1.1) for i in range(5) for q in (-1, 1)]; t.shape(ell(50, h - 2, 5, 2.8, 90), 'altin', 1, hatch=0, hl=0, line=1.1)
    t.shape('M30 56C36 50 64 50 70 56C80 68 88 84 84 94C72 101 28 101 16 94C12 84 20 68 30 56Z', 'deri', 8, hl=3.4); t.text('WHEAT', 50, 79, 17, 'krem', maxw=54); halat(t, [(28, 57), (40, 62), (60, 62), (72, 57)], 4.6, 'krem'); halat(t, [(60, 62), (70, 70), (68, 80)], 3.4, 'krem')


@item('gd_feed')
def f(t):
    def tn(t, x, y, R, m):
        q = R.random(); t.shape(ell(x, y, 2.8, 2.2, R.uniform(0, 180)), 'altin' if q < .6 else 'pas', 0, hatch=0, hl=0, line=.9, clip=m)
    cuval(t, 'deri', 'FEED', lambda t: yigin(t, 'hardal', tn, 120, 5), 'krem', 'horse and mule', 'bordo')


@item('gd_salt')
def f(t):
    def tz(t, x, y, R, m):
        s = R.uniform(1.4, 2.8); t.shape(tr(rect(-s, -s, 2 * s, 2 * s, .3), dx=x, dy=y, rot=R.uniform(0, 90), cx=0, cy=0), 'beyaz', 0, hatch=0, hl=0, line=.8, clip=m)
    cuval(t, 'gok', 'SALT', lambda t: yigin(t, 'beyaz', tz, 60, 7, 14), 'lacivert', 'sea salt')


@item('gd_sugar')
def f(t):
    cuval(t, 'beyaz', 'SUGAR', lambda t: yigin(t, 'krem', toz, 90, 3, 10), 'kiremit', 'refined cane', 'kiremit')
    for x, y, r in ((34, 14, -14), (54, 6, 18), (68, 18, -8)):
        with t(rot=r, cx=x, cy=y):
            t.shape(rect(x - 8, y - 5, 14, 14, 1), 'beyaz', 2, dark=.22, hatch=.5, hl=0, line=1.3); t.shape(poly((x - 8, y - 5), (x - 4, y - 9), (x + 10, y - 9), (x + 6, y - 5)), 'krem', 0, hatch=0, hl=0, line=1.1); t.shape(poly((x + 6, y - 5), (x + 10, y - 9), (x + 10, y + 5), (x + 6, y + 9)), 'acik', 0, hatch=0, hl=0, line=1.1)


@item('gd_coffee')
def f(t):
    def ic(t):
        yigin(t, 'kahve', lambda *a: None, 1); R = random.Random(9); [cekirdek(t, x, y, R.uniform(0, 180), .86) for x, y in ((26, 36), (74, 36), (36, 28), (64, 28), (50, 20), (42, 38), (58, 38), (50, 30), (30, 43), (70, 43), (50, 44), (42, 16), (60, 17))]
    cuval(t, 'deri', 'COFFEE', ic, 'krem', 'San Luis', 'kahve'); cekirdek(t, 94, 94, -24, 1.2); cekirdek(t, 83, 101, 28, 1.1)


@item('gd_coal')
def f(t):
    def ic(t):
        for x, y, r, s in ((26, 34, 11, 1), (74, 34, 11, 4), (40, 24, 13, 2), (62, 24, 13, 6), (50, 34, 14, 3), (51, 12, 11, 5)):
            R = random.Random(s); P = [(x + r * R.uniform(.8, 1.1) * math.cos(a), y + r * .86 * R.uniform(.8, 1.1) * math.sin(a)) for a in np.linspace(0, 6.283, 8)[:-1]]; t.shape(poly(*P), 'siyah', 3, hl=0, light=.4); t.fill(poly((x - r * .5, y - r * .5), (x + r * .1, y - r * .64), (x, y - r * .1)), 'celik'); t.fill(poly((x + r * .2, y - r * .3), (x + r * .6, y - r * .2), (x + r * .3, y + r * .2)), 'demir')
    cuval(t, 'demir', 'COAL', ic, 'krem', 'Hollow Rock')


# ------------------------------------------------ balyalar
@item('gd_cloth')
def f(t):
    for y, c, k in ((78, 'lacivert', 'gok'), (56, 'kiremit', 'krem'), (34, 'yesil', 'altin')):
        t.shape(f'M16 {y - 12}H84C92 {y - 12} 96 {y - 6} 96 {y}C96 {y + 6} 92 {y + 12} 84 {y + 12}H16Z', c, 5, hl=2.6); [t.fill(rect(30 + i * 12, y - 11, 2.4, 22), k) for i in range(5)]; t.shape(ell(16, y, 9, 12), mix(c, 'krem', .2), 0, hatch=0, hl=0); t.ink([(16 + (1 - i / 40) * 7 * math.cos(i * .36), y + (1 - i / 40) * 9.6 * math.sin(i * .36)) for i in range(38)], 1.2, False, sm=0)
    t.shape('M62 24H84V52L78 47L73 53L67 47L62 52Z', 'altin', 3, hl=1.4); [t.fill(ell(x, y, 1.7), 'bordo') for x, y in ((68, 31), (77, 31), (72.6, 38), (68, 44), (78, 43))]


@item('gd_tobac')
def f(t):
    balya(t, 'kahve', lambda t: (t.inks([[(12, 44), (24, 47)], [(32, 54), (48, 56)], [(14, 70), (24, 72)], [(32, 80), (48, 84)], [(58, 50), (68, 52)], [(58, 84), (68, 88)]], 1.2)), 'altin'); [yaprak(t, x, y, L, 12, a, c, sh=3, line=1.3) for x, y, L, a, c in ((48, 34, 42, -128, 'zeytin'), (50, 34, 44, -62, 'hardal'), (49, 36, 46, -94, 'pas'))]; t.shape(rect(43, 30, 14, 9, 2), 'krem', 2, hatch=.5, hl=0, line=1.4)


@item('gd_hide')
def f(t):
    for y, c in ((84, 'kahve'), (70, 'deri'), (56, 'pas'), (42, 'deri')):
        t.shape(f'M8 {y - 9}C24 {y - 15} 72 {y - 14} 92 {y - 9}C98 {y - 4} 98 {y + 8} 92 {y + 11}C70 {y + 15} 26 {y + 15} 8 {y + 11}C2 {y + 7} 2 {y - 4} 8 {y - 9}Z', c, 5, hl=2); t.ink([(90, y - 4), (82, y + 1), (90, y + 6)], 1.3)
    m = t.shape('M4 30C12 18 22 26 32 20C40 12 60 12 68 20C78 26 88 18 96 30C98 40 92 46 86 45C74 50 26 50 14 45C8 46 2 40 4 30Z', 'krem', 4, dark=.3, hl=0); [t.fill([smooth([(x + rx * k * math.cos(a), y + ry * k * math.sin(a)) for k, a in zip((1, .7, 1.1, .8, 1.05, .75, 1), (0, .9, 1.8, 2.7, 3.6, 4.6, 5.5))], 6, True)], 'kahve', clip=m) for x, y, rx, ry in ((22, 33, 12, 8), (52, 24, 13, 7), (80, 34, 13, 8), (50, 43, 9, 4))]; R = random.Random(4); t.strokes([(R.uniform(6, 94), R.uniform(16, 46), R.uniform(60, 120), 4, 0) for _ in range(90)], INK, .7, m, True, .7); [halat(t, [(x, 22), (x - 2, 58), (x, 97)], 4.6, 'krem') for x in (30, 70)]


@item('gd_wear')
def f(t):
    balya(t, 'lacivert', None, 'krem')
    t.shape('M30 26L44 18C50 22 58 22 64 18L78 27L72 38L67 35L66 50H41L42 34L37 37Z', 'kiremit', 4, hl=2); t.shape('M44 18C50 22 58 22 64 18L58 28L54 24L50 28Z', 'krem', 1, hatch=0, hl=0, line=1.2); [t.fill(ell(54, y, 1.3), 'altin') for y in (32, 39, 46)]; t.shape('M34 14C32 8 44 8 54 10C66 8 78 6 76 12C74 18 36 20 34 14Z', 'deri', 2, hl=1); t.shape('M44 11C44 0 50 -2 55 0C60 -3 66 0 66 10C60 14 50 14 44 11Z', 'deri', 2.6, hl=1.4); t.shape('M44 8C50 11 60 11 66 7V10C60 14 50 14 44 11Z', 'koyu', 0, hatch=0, hl=0, line=1)


# ------------------------------------------------ sepet, güğüm, kereste
def sepet(t, c, ic):
    t.fill(ell(50, 46, 44, 11), INK); ic(t); D = 'M6 46H94L86 92C84 98 16 98 14 92Z'; m = t.shape(D, c, 8, hl=0)
    for j in range(5):
        for i in range(12):
            x, y = 4 + i * 8 + (j % 2) * 4, 53 + j * 9.4; t.shape(ribbon([(x, y + 1), (x + 4, y - 1), (x + 8, y + 1)], 7), mix(c, 'krem', .22) if (i + j) % 2 else c, 1.2, hatch=0, hl=0, line=1.1, clip=m)
    t.tara(m, np.clip(gaussian_filter(1 - t._sh(m, -6, -8), 10) * 1.2 - .1, 0, 1)); t.cizgi(D, 1.6); t.shape(rect(2, 41, 96, 10, 4), c, 2.4, hl=1.4); [t.ink([(8 + i * 8, 42), (12 + i * 8, 50)], 1.1, sm=0) for i in range(11)]


@item('gd_veg')
def f(t):
    def ic(t):
        for x, r in ((16, -28), (26, -14)):
            with t(rot=r, cx=x, cy=44):
                [yaprak(t, x, 16, 20, 6, a, 'yesil', line=1.1) for a in (-116, -64, -90)]; t.shape(f'M{x - 7} 18C{x - 6} 12 {x + 6} 12 {x + 7} 18C{x + 7} 32 {x + 4} 46 {x} 54C{x - 4} 46 {x - 7} 32 {x - 7} 18Z', 'pas', 3, hl=1.6); t.inks([[(x - 5, 24), (x, 25)], [(x + 1, 32), (x + 5, 31)]], 1.0)
        t.shape(ell(52, 28, 21, 20), 'yesil', 5, hl=2); [t.ink(q, 1.4) for q in ([(52, 47), (52, 26), (52, 12)], [(52, 34), (42, 24), (38, 16)], [(52, 32), (62, 22), (66, 16)], [(36, 40), (34, 28)], [(68, 40), (70, 28)])]; t.shape(ell(82, 32, 14, 14), 'kiremit', 4, hl=2.4); [yaprak(t, 82, 19, 9, 5, a, 'zeytin', False, line=1.1) for a in (-160, -90, -20, 50, 130)]; t.shape(ell(70, 42, 10, 8), 'hardal', 2, hl=1.2)
    sepet(t, 'hardal', ic)


@item('gd_herbs')
def f(t):
    def ic(t):
        for x, r, c, k in ((20, -24, 'yesil', 'mor'), (80, 24, 'yesil', 'krem'), (38, -8, 'zeytin', 'altin'), (62, 9, 'zeytin', 'mor')):
            with t(rot=r, cx=x, cy=48):
                t.shape(ribbon([(x, 52), (x, 2)], 2.6, None, 0), 'zeytin', 0, hatch=0, hl=0, line=1.1); [yaprak(t, x, 40 - i * 9, 16 - i * 1.4, 7, -90 + q * 48, c, line=1.1) for i in range(4) for q in (-1, 1)]; [t.shape(ell(x + a, b, 3.4), k, .8, hatch=0, hl=0, line=1.1) for a, b in ((0, -3), (-4, 2), (4, 2))]
    sepet(t, 'deri', ic); t.shape('M36 60H64V84H36Z', 'krem', 2, dark=.25, hatch=.5, hl=0, line=1.4); t.text('HERBS', 50, 72, 9, 'yesil', maxw=24)


@item('gd_milk')
def f(t):
    [t.shape(ribbon([(50 + q * 21, 36), (50 + q * 37, 32), (50 + q * 38, 50), (50 + q * 33, 56)], 6), 'celik', 1.6, hatch=.4, hl=1, line=1.5) for q in (-1, 1)]; t.shape('M34 18H66V34C68 42 84 46 84 60V92C84 100 16 100 16 92V60C16 46 32 42 34 34Z', 'acik', 9, hl=5); t.inks([[(17, 60), (50, 66), (83, 60)], [(17, 88), (50, 94), (83, 88)]], 1.4); t.shape(rect(27, 14, 46, 9, 4), 'celik', 2.4, hl=1.4); t.shape('M32 14C34 4 66 4 68 14Z', 'acik', 3, hl=1.6); t.shape(rect(44, 0, 12, 7, 3), 'celik', 1.6, hatch=0, hl=.8); inek(t, 50, 78, .32)


def kutuk(t, x, y, c, L=54, w=16, h=13):
    """uca bakan kalas: alın yüzü, üstü, yanı"""
    dx, dy = L * .62, -L * .38; t.shape(poly((x, y), (x + dx, y + dy), (x + w + dx, y + dy), (x + w, y)), mix(c, 'krem', .22), 0, hatch=0, hl=0); t.shape(poly((x + w, y), (x + w + dx, y + dy), (x + w + dx, y + h + dy), (x + w, y + h)), mix(c, INK, .3), 0, hatch=0, hl=0); t.shape(rect(x, y, w, h, .5), 'krem', 2, dark=.3, hatch=.4, hl=0); [t.cizgi(ell(x + w * .5, y + h * .5, w * k, h * k), .9) for k in (.30, .15)]; t.ink([(x + w * .5 + dx * .2, y + dy * .2), (x + w * .5 + dx * .8, y + dy * .8)], .9); t.ink([(x + w + dx * .3, y + h * .5 + dy * .3), (x + w + dx * .8, y + h * .5 + dy * .8)], .9)


def deste(t, c, w, h, kat, ip):
    for j in range(len(kat)):
        n, x0 = kat[j]
        for i in range(n):
            kutuk(t, x0 + i * (w + .6), 84 - j * (h + .6), c, 58, w, h)
    ip(t)


@item('gd_wood')
def f(t):
    def ip(t):
        for u in (.24, .72):
            dx, dy = 36 * u, -22 * u; ip_(t, [(1 + dx, 57.4 + dy), (61.8 + dx, 57.4 + dy), (61.8 + dx, 97 + dy)], 4)
    deste(t, 'hardal', 14.6, 12.6, ((4, 1), (4, 1), (4, 1)), ip)


@item('gd_ties')
def f(t):
    def ip(t):
        for x, y in ((52, 30), (66, 22)):
            t.shape(poly((x, y), (x + 16, y - 1), (x + 18, y + 5), (x + 2, y + 6)), 'demir', 1.4, hatch=0, hl=.8, line=1.3); t.shape(ribbon([(x + 6, y + 2), (x + 7, y - 9)], 3.6, None, 0), 'celik', 0, hatch=0, hl=0, line=1.2); t.shape(ell(x + 7, y - 10, 4.4, 2.4), 'celik', .8, hatch=0, hl=0, line=1.2)
    deste(t, 'kahve', 22, 17, ((3, 0), (2, 11), (1, 22)), ip)


@item('gd_guns')
def f(t):
    """silah sandığı: samanın içinden dikilen iki tüfek ve bir tabanca kabzası"""
    def ic(t):
        for x, r, c, d in ((28, -13, 'pas', 0), (46, -3, 'kiremit', 1)):
            with t(rot=r, cx=x, cy=52):
                t.shape(rect(x - 2.6, -10, 5.2, 34, .8), 'celik', 1.8, hl=1.2, line=1.4); t.shape(rect(x - 1.3, -13, 2.6, 4, .4), 'demir', 0, hatch=0, hl=0, line=1.2)
                t.shape(poly((x - 4.4, 8), (x + 4.4, 8), (x + 5.4, 30), (x - 5.4, 30)), c, 2.2, hl=1.4, line=1.4); t.shape(rect(x - 5, 5, 10, 4.4, 1), 'altin', 0, hatch=0, hl=.6, line=1.2)
                t.shape(poly((x - 6, 30), (x + 6, 30), (x + 6.6, 56), (x - 6.6, 56)), 'celik' if d else 'altin', 1.8, hatch=.6, hl=1.2, line=1.3)
        with t(rot=16, cx=70, cy=50):
            t.shape('M62 50L64 30C62 24 64 16 70 13C77 11 82 16 81 22L78 50Z', 'pas', 3, hl=1.8); t.shape(ell(72, 25, 2.2, 2.2), 'altin', 0, hatch=0, hl=0, line=1); t.inks([[(67, 33), (77, 33)], [(66.6, 38), (77, 38)], [(66, 43), (77, 43)]], .9)
        for q in range(13):
            x = 14 + q * 5.8; t.ink([(x, 54), (x + (-4 if q % 2 else 4), 42 - q % 3 * 3)], 1.7)
            t.shape(ribbon([(x - 3, 54), (x + (3 if q % 2 else -3), 44 - q % 3 * 2)], 2.2), 'hardal', 0, hatch=0, hl=0, line=.9)
    kasa(t, mix('pas', INK, .42), 'RIFLES', ic, 'krem', 'handle with care')


@item('gd_fuel')
def f(t):
    """benzin fıçısı: kırmızı sac fıçı, tapa ve el pompası"""
    fici(t, 'kiremit', 'GASOLINE', None, 'krem', 'keep from fire', 'celik'); t.shape(ell(34, 23, 5.4, 2.8), 'altin', 0, hatch=0, hl=.6, line=1.3)
    t.shape(rect(60, 2, 5.4, 22, 1), 'celik', 1.6, hl=1, line=1.4); t.shape(rect(52, -3, 22, 5, 2), 'demir', 1, hatch=0, hl=.8, line=1.4); t.cizgi(ribbon([(65, 12), (78, 13), (82, 20), (82, 28)], .1), 3.4)
