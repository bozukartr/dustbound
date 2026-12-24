"""Şişe, kavanoz, konserve, ilaç, tütün"""
from firca import *

SIL = {  # dış cam, sıvı, etiket kutusu (x, y, w, h), ağız y, ağız genişliği
    'kare': ('M39 24H61V34C61 40 78 42 78 54V90Q78 96 72 96H28Q22 96 22 90V54C22 42 39 40 39 34Z', 'M25 58C27 49 38 46 41 41H59C62 46 73 49 75 58V88Q75 93 70 93H30Q25 93 25 88Z', (28, 57, 44, 29), 24, 28),
    'uzun': ('M42 20H58V36C58 44 71 48 71 60V90Q71 96 65 96H35Q29 96 29 90V60C29 48 42 44 42 36Z', 'M32 62C33 53 42 50 45 43H55C58 50 67 53 68 62V88Q68 93 64 93H36Q32 93 32 88Z', (31, 62, 38, 25), 20, 21),
    'mat': ('M41 22H59V34C61 42 88 48 88 70C88 86 78 95 66 95H34C22 95 12 86 12 70C12 48 39 42 41 34Z', 'M16 68C18 60 28 54 40 50H60C72 54 82 60 84 68C85 82 76 91 65 91H35C24 91 15 82 16 68Z', (27, 62, 46, 22), 22, 25),
    'tup': ('M37 20H63V30H66V86C66 98 34 98 34 86V30H37Z', 'M37 42H63V86C63 94 37 94 37 86Z', (34, 50, 32, 28), 20, 30),
}


def etiket(t, x, y, w, h, lab, labc='krem', line=1.25):
    """lab: (metin, yükseklik, renk?, yazı?) satırları; '-' ince çizgi, '' boşluk"""
    if labc:
        t.shape(rect(x, y, w, h, 1), labc, 0, hatch=0, hl=0, line=line)
    q = y + (h - sum(r[1] for r in lab)) / 2
    for s_, z, *o in lab:
        q += z / 2
        if s_ == '-':
            t.ink([(x + 5, q), (x + w - 5, q)], .8, False)
        elif s_:
            t.text(s_, x + w / 2, q, z * .92, o[0] if o and o[0] else INK, o[1] if len(o) > 1 else 'rye', maxw=w - 5)
        q += z / 2


def sise(t, kind, liq, lab=(), glass='cam', stop='mantar', labc='krem', seal=None):
    D, L, (x, y, w, h), top, nw = SIL[kind]; cx = 50
    if stop == 'mantar':
        t.shape(f'M{cx - nw * .33} {top - 19}H{cx + nw * .33}L{cx + nw * .27} {top - 3}H{cx - nw * .27}Z', 'deri', 4, hl=1.5); [t.fill(ell(cx - 5 + i * 4, top - 14 + (i * 5) % 7, .8), 'koyu') for i in range(4)]
    t.shape(D, glass, 6, hl=0, line=0, hatch=.8, dark=.35)
    if liq:
        m = t.shape(L, liq, 7, hl=0, line=0, step=2.4); lx = {'kare': 28, 'uzun': 35, 'mat': 19, 'tup': 39}[kind]; ly = {'kare': 60, 'uzun': 62, 'mat': 70, 'tup': 46}[kind]; t.fill(ribbon([(lx, 88), (lx - .5, ly + 8), (lx + 5, ly - 5)], 3.4, lambda u: .4 + math.sin(math.pi * u) * .8), mix(liq, 'krem', .5), clip=m)
    t.cizgi(D, 1.7)
    if stop == 'kapak':
        t.shape(rect(cx - nw * .5, top - 7, nw, 10, 2.5), 'celik', 3, hl=1.5); [t.ink([(cx - nw * .4 + i * nw * .16, top - 4), (cx - nw * .4 + i * nw * .16, top + 1)], .8, False) for i in range(6)]
    elif stop == 'cam':
        t.shape(ell(cx, top - 11, 8.5, 9), glass, 4, hl=2); t.shape(rect(cx - 6, top - 5, 12, 6, 1), glass, 1, hatch=0, hl=0)
    else:
        t.shape(rect(cx - nw * .52, top - 4, nw * 1.04, 7.5, 3), seal or glass, 2, hl=1.4)
    t.fill(rect(cx - nw * .26, top + 5, 3.4, 8, 1.5), 'beyaz')
    if seal:
        t.shape(f'M{cx - nw * .42} {top - 17}Q{cx} {top - 22} {cx + nw * .42} {top - 17}V{top + 2}Q{cx + nw * .3} {top + 7} {cx + nw * .2} {top + 2}Q{cx} {top + 6} {cx - nw * .2} {top + 3}Q{cx - nw * .34} {top + 10} {cx - nw * .42} {top + 2}Z', seal, 3, hl=1.6)
    if lab:
        etiket(t, x, y, w, h, lab, labc)


def yaprak(t, x, y, L, W, a, c, damar=True, sh=2.2, line=1.1):
    """kökü (x, y), a° yönünde yaprak"""
    m = t.shape(tr([smooth([(0, 0), (L * .3, -W * .5), (L * .65, -W * .42), (L, 0), (L * .65, W * .42), (L * .3, W * .5), (0, 0)], 6)], dx=x, dy=y, rot=a, cx=0, cy=0), c, sh, hl=W * .16, hatch=.7, line=line, step=2)
    if damar:
        t.ink(tr([[(L * .05, 0), (L * .5, .3), (L * .86, 0)]], dx=x, dy=y, rot=a, cx=0, cy=0)[0], .8)
    return m


def kafa(t, x, y, s, c=INK, g='krem'):
    with t(dx=x - 50, dy=y - 50, s=s):
        t.fill('M50 8C24 8 14 28 16 46C17 58 26 62 30 66V84H70V66C74 62 83 58 84 46C86 28 76 8 50 8Z', c); t.fill(ell(35, 44, 11, 12), g); t.fill(ell(65, 44, 11, 12), g); t.fill('M50 56L43 68H57Z', g); [t.fill(rect(38 + i * 8, 74, 4, 12), g) for i in range(4)]


@item('health_cure')
def f(t):
    sise(t, 'kare', 'bordo', [('Dr. Whitlock', 7, 'bordo', 'el'), ('CURE', 12), ('-', 2), ('for all ailments', 5, 'koyu', 'serif')])


@item('stamina_tonic')
def f(t):
    sise(t, 'uzun', 'hardal', [('VIGOR', 9.5), ('TONIC', 8, 'pas'), ('-', 2)], 'ada'); t.shape('M54 26L42 46H49L45 61L61 40H53L58 26Z', 'altin', 1.6, hl=1)


@item('snake_oil')
def f(t):
    sise(t, 'kare', 'hardal', [('GENUINE', 5, 'koyu', 'fell'), ('SNAKE', 11, 'yesil'), ('OIL', 10, 'yesil')], 'ada')
    R = ribbon([(90, 95), (97, 84), (88, 73), (72, 50), (60, 44), (36, 48), (18, 42), (14, 28), (26, 18), (38, 24)], 7.5, lambda u: .25 + .95 * min(1, u * 4) - .1 * u); m = t.shape(R, 'yesil', 3, hl=1.6); [t.fill(ell(*q, 1.6, 2.4, r), 'hardal', clip=m) for q, r in (((95, 80), 0), ((84, 67), 40), ((76, 55), 40), ((66, 47), 60), ((52, 45), 90), ((40, 47), 90), ((28, 46), 100), ((18, 40), 150), ((15, 30), 0), ((20, 21), 50))]
    t.shape('M36 17C44 16 50 21 50 26C49 31 41 32 35 29C32 26 32 20 36 17Z', 'yesil', 2.5, hl=1.4); t.fill(ell(43, 22.5, 1.4), INK); t.ink([(50, 26), (56, 27), (60, 24)], 1.1); t.ink([(56, 27), (60, 30)], 1.0)


@item('antidote')
def f(t):
    sise(t, 'tup', 'lacivert', [('ANTI', 9), ('DOTE', 9), ('-', 2), ('snake bite', 5, 'koyu', 'serif')], 'gok', seal='kiremit')


@item('herbal_tonic')
def f(t):
    sise(t, 'mat', 'yesil', [('HERBAL', 9, 'yesil', 'fell'), ('TONIC', 8)], 'ada'); t.ink([(62, 34), (76, 28), (88, 16)], 1.4); [yaprak(t, x, y, 15, 6, a, 'zeytin') for x, y, a in ((70, 31, -80), (76, 28, 20), (82, 22, -85), (87, 17, -30))]


@item('laudanum')
def f(t):
    sise(t, 'kare', 'koyu', [('LAUDANUM', 6.5, None, 'fell'), ('', 13), ('POISON', 7.5, 'kiremit')], 'pas'); kafa(t, 50, 71, .155)


@item('sarsaparilla')
def f(t):
    sise(t, 'uzun', 'koyu', [('SARSA', 8.5, 'bordo'), ('PARILLA', 7, 'bordo'), ('-', 2), ('ice cold', 5.5, 'koyu', 'el')], 'pas', 'kapak', 'hardal')


@item('whiskey')
def f(t):
    sise(t, 'kare', 'pas', [('OLD', 5, 'koyu', 'fell'), ('BRAZOS', 10.5), ('WHISKEY', 7, 'bordo')], 'hardal', seal='siyah')


@item('cognac')
def f(t):
    sise(t, 'mat', 'pas', [('COGNAC', 9, None, 'kalin'), ('V.S.O.P.', 6, 'pas', 'fell')], 'ada', 'cam'); t.shape(rect(36, 31, 28, 5, 2), 'altin', 1.5, hl=1)


@item('champagne')
def f(t):
    with t(rot=16):
        t.shape('M43 26H57V40C57 50 70 54 70 66V92Q70 98 64 98H36Q30 98 30 92V66C30 54 43 50 43 40Z', 'yesil', 7, hl=3); t.shape('M41 6Q50 1 59 6L60 40Q55 46 50 41Q45 46 40 40Z', 'altin', 4, hl=2); [t.ink([(41 + i * 4.4, 14 + (i * 7) % 9), (44 + i * 4, 22 + (i * 5) % 11)], .9) for i in range(5)]; t.ink([(41, 14), (50, 17), (59, 14)], 1.1)
        t.shape(rect(31, 64, 38, 24, 1), 'krem', 0, hatch=0, hl=0, line=1.2); t.text('Clement', 50, 71, 9, 'bordo', 'el'); t.text('BRUT', 50, 81, 9, INK, 'kalin')


@item('smelling_salts')
def f(t):
    sise(t, 'tup', None, (), 'gok', None); [t.shape(tr(rect(-4, -4, 8, 8, 1), dx=x, dy=y, rot=r, cx=0, cy=0), 'beyaz', 1.5, dark=.25, hatch=0, hl=0, line=.9) for x, y, r in ((42, 86, 10), (52, 88, 40), (60, 85, 20), (44, 77, 60), (54, 78, 15), (61, 74, 50), (40, 68, 30), (49, 69, 0), (57, 65, 35), (44, 60, 20), (53, 58, 55))]
    t.shape(rect(33, 12, 34, 14, 3), 'celik', 4, hl=2); t.shape(ell(50, 8, 6, 5), 'celik', 2, hl=1); etiket(t, 28, 50, 44, 22, [('SMELLING', 7, None, 'fell'), ('SALTS', 10, 'deniz')])


@item('perfume')
def f(t):
    t.shape('M28 50Q10 60 12 78Q14 95 34 95H58Q78 95 80 78Q82 60 64 50Z', 'pembe', 8, hl=4, step=2.4); t.shape('M20 68Q46 62 72 68L73 78Q70 90 57 90H35Q22 90 19 78Z', 'mor', 4, hl=0, line=1); t.shape(rect(32, 38, 28, 13, 2), 'altin', 4, hl=2); [t.ink([(36 + i * 5, 41), (36 + i * 5, 48)], .9, False) for i in range(5)]; t.shape(ell(46, 27, 11, 11), 'gok', 4, hl=2.4); t.shape(rect(28, 69, 36, 14, 1), 'krem', 0, hatch=0, hl=0, line=1); t.text('Rose', 46, 76, 13, 'bordo', 'el')
    t.shape(ribbon([(60, 43), (74, 38), (82, 46), (84, 58)], 4), 'mor', 1, hatch=0, hl=.8); t.shape(ell(86, 71, 9.5, 13), 'bordo', 4, hl=2); [t.ink([(80 + i * 4, 60), (79 + i * 5, 71), (81 + i * 3.6, 83)], .8) for i in range(4)]; t.shape('M83 83H89L92 97H80Z', 'altin', 2, hl=0)


@item('horse_tonic')
def f(t):
    sise(t, 'kare', 'zeytin', [('HORSE', 11), ('TONIC', 8, 'pas'), ('-', 2)], 'ada')


@item('fe_mint_tonic')
def f(t):
    sise(t, 'uzun', 'deniz', [('MINT', 10, 'deniz', 'fell'), ('CORDIAL', 7)], 'cam'); [yaprak(t, 58, 38, 22, 11, a, 'yesil') for a in (-62, -18, 28)]


@item('fe_red_vial')
def f(t):
    with t(rot=-10):
        sise(t, 'tup', 'bordo', [('MADDER', 6.5, 'bordo'), ('DYE', 9)], 'pembe')
    t.shape('M66 88C70 80 82 78 90 82C98 86 96 97 86 98H68C62 97 62 92 66 88Z', 'kiremit', 3, hl=1.6); t.ink([(72, 88), (80, 86), (88, 90)], .9)


def inek(t, x, y, s):
    with t(dx=x - 50, dy=y - 50, s=s):
        t.fill('M20 40C10 36 6 26 10 22C18 22 24 28 30 30H70C76 28 82 22 90 22C94 26 90 36 80 40C82 56 74 80 62 88H38C26 80 18 56 20 40Z', 'koyu'); t.fill('M38 66H62C66 72 62 86 50 86C38 86 34 72 38 66Z', 'pembe'); t.fill(ell(36, 48, 4.5), 'krem'); t.fill(ell(64, 48, 4.5), 'krem'); t.fill('M44 30H56L53 58H47Z', 'krem'); t.fill(ell(45, 76, 2.4), 'koyu'); t.fill(ell(55, 76, 2.4), 'koyu')


@item('milk')
def f(t):
    D = 'M38 14H62V32C62 42 78 46 78 60V88Q78 96 70 96H30Q22 96 22 88V60C22 46 38 42 38 32Z'; t.shape(D, 'gok', 6, hl=0, line=0); t.shape('M41 28H59C60 44 75 48 75 62V87Q75 93 69 93H31Q25 93 25 87V62C25 48 40 44 41 28Z', 'beyaz', 7, dark=.26, hl=0, line=0, hatch=.7); t.cizgi(D, 1.7); t.shape(rect(34, 8, 32, 9, 4), 'gok', 2, hl=1.4); t.shape(ell(50, 8, 13, 4), 'kagit', 1, hatch=0, hl=0, line=1.1); inek(t, 50, 64, .40); t.text('FRESH', 50, 86, 8, 'bordo')


def limon(t, x, y, r):
    t.shape(ell(x, y, r), 'hardal', 2.5, hl=0); t.shape(ell(x, y, r * .82), 'krem', 0, hatch=0, hl=0, line=.8)
    for i in range(8):
        t.fill(tr([smooth([(r * .10, 0), (r * .66, -r * .22), (r * .72, 0), (r * .66, r * .22), (r * .10, 0)], 5)], dx=x, dy=y, rot=i * 45, cx=0, cy=0), 'altin')


@item('lemonade')
def f(t):
    t.shape(ribbon([(38, 92), (52, 40), (60, 6), (74, 4)], 6, None, 6), 'kiremit', 1.5, hl=1); D = 'M18 24H82L74 90Q73 96 67 96H33Q27 96 26 90Z'
    t.shape(D, 'gok', 5, hl=0, line=0, hatch=.6, dark=.3); m = t.shape('M21 38H79L72 88Q71 93 66 93H34Q29 93 28 88Z', 'altin', 7, hl=0, line=0); t.fill('M25 42H33L37 86H31Z', mix('altin', 'beyaz', .55), clip=m); [t.shape(tr(rect(-8, -8, 16, 16, 3), dx=x, dy=y, rot=r, cx=0, cy=0), mix('gok', 'beyaz', .5), 3, dark=.25, hatch=0, hl=1.5, line=1) for x, y, r in ((36, 41, 14), (56, 44, -20), (46, 57, 38))]; t.cizgi(D, 1.7); limon(t, 80, 26, 17)


@item('beer')
def f(t):
    t.cizgi(ribbon([(70, 42), (90, 40), (94, 58), (86, 76), (70, 78)], .1), 8.5); t.shape(ribbon([(69, 42), (89, 41), (92, 58), (85, 75), (69, 78)], 7), 'gok', 2, hl=1.4, line=0)
    t.shape('M16 28H72L70 92Q70 96 65 96H23Q18 96 18 92Z', 'hardal', 8, hl=0); [t.shape(rect(24 + i * 15, 44, 10, 42, 5), mix('hardal', 'krem', .22), 3, hl=1.5, line=1.1, hatch=.6) for i in range(3)]
    t.shape('M12 34C4 30 6 18 16 18C18 8 32 4 40 11C48 3 64 6 68 15C80 14 84 26 76 32C74 38 66 38 62 34C58 42 50 42 46 36C40 50 30 48 30 38C24 42 16 40 12 34Z', 'beyaz', 5, dark=.25, hl=0); t.ink([(24, 20), (30, 17), (36, 20)], 1.1); t.ink([(50, 18), (57, 16), (62, 21)], 1.1); [t.fill(ell(x, y, 1.2), 'krem') for x, y in ((28, 54), (45, 60), (60, 52), (44, 78), (29, 74), (60, 72))]


# ------------------------------------------------ konserve, kavanoz, kutu
def teneke(t, c, ad, art, c2='krem'):
    t.shape('M20 20V84C20 92 80 92 80 84V20Z', 'acik', 7, hl=0); t.shape('M20 31C34 38 66 38 80 31V75C66 82 34 82 20 75Z', c, 9, hl=3); t.shape(ell(50, 20, 30, 9), 'acik', 0, hatch=0, hl=0); t.shape(ell(50, 20, 23, 6), 'celik', 2, hatch=.6, hl=0, line=1.0); t.ink([(20, 26), (35, 32.5), (65, 32.5), (80, 26)], .9, False); t.ink([(20, 80), (35, 87), (65, 87), (80, 80)], .9, False); t.text(ad, 50, 49, 15, c2, 'rye', maxw=48); t.fill(ribbon([(24, 38), (50, 42), (76, 38)], 1.0), c2); art(t)


@item('beans')
def f(t):
    teneke(t, 'kiremit', 'BEANS', lambda t: [t.shape(ell(35 + i * 10, 65 + (i % 2) * 3, 5.2, 3.5, -20 + i * 14), 'pas' if i % 2 else 'hardal', 1.4, hatch=0, hl=.8, line=1.1) for i in range(4)])


@item('peaches')
def f(t):
    def a(t):
        yaprak(t, 50, 60, 15, 7, -30, 'yesil'); yaprak(t, 50, 60, 14, 7, 205, 'yesil'); [t.shape(ell(x, 67.5, 8, 7.5), 'pas', 3, hl=1.6, line=1.2) for x in (41, 59)]; [t.ink([(x, 60), (x - 2.5, 66), (x, 73)], .9) for x in (42, 60)]
    teneke(t, 'altin', 'PEACHES', a, 'bordo')


@item('liniment')
def f(t):
    t.shape('M8 56V74C8 98 92 98 92 74V56Z', 'hardal', 7, hl=0); t.shape('M8 60V67C8 90 92 90 92 67V60C92 84 8 84 8 60Z', 'bordo', 0, hatch=0, hl=0); t.shape(ell(50, 50, 43, 26), 'altin', 5, hl=3); t.shape(ell(50, 49, 36, 21), 'krem', 0, hatch=0, hl=0, line=1.2); t.text('MUSCLE', 50, 42, 10, 'bordo', maxw=50); t.text('LINIMENT', 50, 53, 9.5, INK, maxw=58); t.text('with camphor', 50, 62.5, 6.5, 'koyu', 'el')


@item('quinine')
def f(t):
    t.shape('M8 30L60 38V88L8 78Z', 'lacivert', 6, hl=0); D = 'M60 38L88 28V74L60 88Z'; t.shape(D, mix('lacivert', INK, .35), 0, hatch=0, hl=0); t.tara(t.maske(D), .55 + 0 * t.xx, 60); t.shape('M8 30L36 20L88 28L60 38Z', 'krem', 0, hatch=0, hl=0)
    with t(rot=9, cx=34, cy=58):
        etiket(t, 13, 42, 42, 28, [('QUININE', 13, 'lacivert'), ('against fever', 8, 'koyu', 'el')])
    [t.shape(ell(x, y, 8, 5), 'beyaz', 2.4, dark=.28, hatch=.6, hl=0) for x, y in ((74, 90), (90, 86), (83, 80))]


ARMUT = 'M0 -14C5 -14 6 -6 8 0C12 8 8 15 0 15C-8 15 -12 8 -8 0C-6 -6 -5 -14 0 -14Z'


@item('fe_pear_jar', 'fe_honey_nut')
def f(t, id):
    a = id == 'fe_pear_jar'; D = 'M24 36H76C86 46 86 60 85 88Q84 96 76 96H24Q16 96 15 88C14 60 14 46 24 36Z'; t.shape(D, 'gok', 5, hl=0, line=0); t.shape('M20 48H80C82 60 82 72 81 87Q80 92 75 92H25Q20 92 19 87C18 72 18 60 20 48Z', 'altin' if a else 'pas', 8, hl=0, line=0)
    if a:
        [t.shape(tr(ARMUT, dx=x, dy=y, rot=r, cx=0, cy=0), 'ada', 4, hl=1.8, line=1.1) for x, y, r in ((34, 68, -14), (56, 64, 24), (68, 78, -30), (44, 82, 80))]
    else:
        [(t.shape(ell(x, y, 8, 6.5, r), 'deri', 3, hl=1.5, line=1.1), t.ink([(x - 5, y), (x, y - 2), (x + 5, y + 1)], .8)) for x, y, r in ((32, 62, 10), (52, 58, -20), (69, 66, 30), (40, 78, -12), (60, 82, 14), (28, 84, 0), (74, 82, 40))]
    t.cizgi(D, 1.7); c = 'kiremit' if a else 'hardal'; t.shape('M18 30C16 38 10 42 8 48C16 46 20 52 26 46C32 53 38 46 44 51C50 46 56 53 62 47C68 52 76 46 82 50C84 44 92 46 92 44C88 40 84 38 82 30Z', c, 4, hl=0); t.shape('M20 30C20 16 34 10 50 10C66 10 80 16 80 30C66 36 34 36 20 30Z', c, 5, hl=3); [t.fill(ell(x, y, 2), 'krem') for x, y in ((34, 20), (48, 16), (62, 21), (42, 27), (56, 28), (70, 27), (28, 28), (22, 42), (38, 43), (54, 43), (70, 42))]; t.shape(ribbon([(17, 31), (50, 38), (83, 31)], 3.4), 'krem', 0, hatch=0, hl=0, line=1); t.ink([(62, 37), (70, 46), (66, 56)], 1.4); t.ink([(62, 37), (76, 40), (78, 50)], 1.4)


@item('bandage')
def f(t):
    t.shape('M46 84C60 90 74 80 88 88C94 92 98 88 98 88V72C90 76 84 70 74 70C64 70 56 74 46 70Z', 'krem', 4, dark=.3, hl=0); [t.ink([(56 + i * 9, 72 + (i % 2)), (57 + i * 9, 84 + (i % 2) * 2)], .8) for i in range(4)]
    t.shape('M30 14H62C78 14 82 32 82 50C82 68 78 86 62 86H30Z', 'krem', 7, dark=.32, hl=0); t.shape(ell(30, 50, 22, 36), 'krem', 3, dark=.25, hl=0); [t.cizgi(ell(30, 50, 22 * k, 36 * k, 0, 60, 20, 380), .9) for k in (.80, .60, .40)]; t.fill(ell(30, 50, 4.4, 7.5), INK); t.shape('M56 34H66V44H76V55H66V65H56V55H46V44H56Z', 'kiremit', 2, hl=0, line=1.3)


@item('tobacco')
def f(t):
    R = random.Random(4); [t.shape(ribbon([(50 + R.uniform(-14, 14), 34), (50 + R.uniform(-22, 22), 20), (50 + R.uniform(-32, 32), R.uniform(4, 14))], 3.6, lambda u: 1.1 - .7 * u), R.choice(['deri', 'pas', 'hardal']), .8, hatch=0, hl=0, line=.8) for _ in range(16)]
    t.shape('M30 34C24 28 26 24 32 26C38 30 62 30 68 26C74 24 76 28 70 34C72 44 90 54 90 74C90 90 74 96 50 96C26 96 10 90 10 74C10 54 28 44 30 34Z', 'deri', 9, hl=4); [t.ink([(34 + i * 8, 42), (28 + i * 11, 52), (24 + i * 13, 60)], 1.0) for i in range(5)]; t.shape(ribbon([(29, 36), (50, 41), (71, 36)], 5), 'krem', 1, hatch=0, hl=0, line=1.1); etiket(t, 26, 64, 48, 20, [('TOBACCO', 13, 'bordo')])


@item('cigarette')
def f(t):
    [(t.shape(rect(26 + i * 9.4, 8 + (i * 5) % 9, 7.6, 40, 1), 'beyaz', 2, dark=.25, hatch=.5, hl=0, line=1.1), t.shape(ell(29.8 + i * 9.4, 9 + (i * 5) % 9, 3.6, 1.8), 'deri', 0, hatch=0, hl=0, line=.9)) for i in range(5)]; t.shape(rect(20, 30, 58, 66, 2), 'altin', 7, hl=3); etiket(t, 25, 38, 48, 50, [('GOLDEN', 9, 'bordo'), ('LEAF', 14), ('', 16)]); yaprak(t, 34, 78, 30, 12, -12, 'zeytin')
    with t(rot=-24, cx=80, cy=88):
        t.shape(rect(52, 84, 40, 7, 1), 'beyaz', 1.6, dark=.25, hatch=0, hl=0, line=1.1); t.shape(rect(88, 84, 7, 7, 1), 'demir', 0, hatch=0, hl=0, line=.9); t.fill(rect(87, 84.6, 2.4, 6), 'kiremit')


@item('cigar')
def f(t):
    with t(rot=-32):
        t.shape('M4 50C6 40 16 38 24 38H88V62H24C16 62 6 60 4 50Z', 'kahve', 7, hl=3); [t.ink([(50 + i * 11, 39), (57 + i * 11, 50), (53 + i * 11, 61)], 1.0) for i in range(4)]; t.shape(rect(26, 36.5, 17, 27, 1), 'bordo', 4, hl=0); t.shape(rect(24, 36.5, 3.4, 27), 'altin', 1, hatch=0, hl=0, line=1); t.shape(rect(41, 36.5, 3.4, 27), 'altin', 1, hatch=0, hl=0, line=1); t.shape(ell(34.4, 50, 6, 8), 'altin', 1, hatch=0, hl=0, line=1); t.text('S', 34.4, 50, 9, 'bordo', 'kalin'); t.shape('M86 38L96 40Q99 50 96 60L86 62Q90 50 86 38Z', 'acik', 2, hl=0); t.fill('M84 38H88Q92 50 88 62H84Q88 50 84 38Z', 'pas')
    t.ink([(86, 18), (92, 10), (84, 4), (90, -3)], 2.0, k=.9)


@item('horse_reviver')
def f(t):
    with t(rot=40):
        t.ink([(50, 78), (50, 100)], 1.8, False); t.shape('M44 70H56L53 80H47Z', 'celik', 1.5, hatch=0, hl=0); t.shape(rect(38, 24, 24, 48, 3), 'gok', 4, hl=0); t.shape(rect(40.5, 38, 19, 31, 1), 'yesil', 5, hl=2, line=1); [t.ink([(40, 34 + i * 7), (46, 34 + i * 7)], 1.0, False) for i in range(5)]; t.shape(rect(34, 19, 32, 7, 2), 'altin', 2, hl=1); t.shape(rect(34, 68, 32, 6, 2), 'altin', 2, hl=1); t.shape(rect(47.5, 2, 5, 18), 'celik', 1.4, hatch=0, hl=0); t.shape(rect(39, 32, 22, 5, 1), 'siyah', 0, hatch=0, hl=0); t.shape(rect(38, -4, 24, 7, 3), 'altin', 2, hl=1); [t.cizgi(ell(x, 22, 7, 6), 3) for x in (27, 73)]


@item('soap_bar')
def f(t):
    t.shape('M10 54C10 44 18 42 26 40L70 30C80 28 90 32 90 42V66C90 76 82 78 74 80L30 90C18 92 10 88 10 76Z', 'ada', 8, hl=4)
    with t(rot=-13):
        etiket(t, 24, 46, 44, 30, [('OLIVE', 9, 'yesil', 'fell'), ('SOAP', 14)])
    [(t.shape(ell(x, y, r), mix('gok', 'beyaz', .45), r * .35, dark=.25, hatch=0, hl=r * .2, line=1.2), t.fill(ell(x - r * .35, y - r * .35, r * .2), 'beyaz')) for x, y, r in ((76, 20, 11), (90, 27, 6), (62, 14, 5), (92, 11, 4.5))]
