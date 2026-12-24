"""Şişeler, kavanozlar, konserveler, ilaçlar"""
from lib import *

CORK = lambda: plain('#b8854e', 0.85, '#7a4e26', 9, 0.5, 26)


def bottle(prof, gl, liq=None, lvl=0.8, lab=None, lz=None, la=(-72, 72), sq=0, sm=5, stop='cork', neck=None, seal=None, thick=0.05, emit=0.1, clear=0.5):
    """prof: dıştan (r, z) noktaları (taban → ağız)"""
    P = catmull([(0.001, prof[0][1])] + prof, sm) if sm else [(0.001, prof[0][1])] + prof
    H = prof[-1][1]
    rn = prof[-1][0]
    inner = [(max(0.001, r - thick), max(z, prof[0][1] + thick * 1.6)) for r, z in P][::-1]
    lathe(P + [(rn - thick * 0.4, H + 0.01)] + inner, glass(gl), sq=sq, sharp=180)
    if liq:
        zt = prof[0][1] + (H - prof[0][1]) * lvl
        Q = [(max(0.001, r - thick * 0.75), max(z, prof[0][1] + thick * 1.3)) for r, z in P if z < zt]
        lathe(Q + [(Q[-1][0], zt), (0.001, zt)], liquid(liq, clear, emit), sq=sq, sharp=60)
    if lab is not None:
        rz = lambda z: float(np.interp(z, [p[1] for p in P], [p[0] for p in P])) * 1.012 + 0.004
        if sq:   # köşeli şişede düz etiket
            w = 2 * rz((lz[0] + lz[1]) / 2) * 0.80
            decal(lab, w, lz[1] - lz[0], (0, -rz((lz[0] + lz[1]) / 2) - 0.012, (lz[0] + lz[1]) / 2))
        else:
            wrap(lab, 1, lz[0], lz[1], la, rz=rz)
    if stop == 'cork':
        cyl(rn * 0.86, 0.26, CORK(), (0, 0, H - 0.09), bev=0.03, r2=rn * 0.98)
    elif stop == 'cap':
        cyl(rn * 1.22, 0.2, steel(), (0, 0, H - 0.08), bev=0.03)
    elif stop == 'glass':
        cyl(rn * 0.7, 0.14, glass(gl), (0, 0, H - 0.06)); lathe([(0.02, 0), (0.12, 0.02), (0.2, 0.14), (0.17, 0.28), (0.02, 0.34)], glass(gl), sm=6, loc=(0, 0, H + 0.06), sharp=180)
    if seal:
        cyl(rn * 1.12, 0.34, plain(seal, 0.35, bump=0.25, bscale=8, coat=0.4), (0, 0, H - 0.2), bev=0.06)
    if neck:
        tor(rn * 1.02, 0.03, tube_mat(neck), (0, 0, H - 0.38))


def tube_mat(c):
    return cloth(c, weave=30)


MED = [(0.44, 0.0), (0.50, 0.05), (0.50, 0.3), (0.50, 0.95), (0.47, 1.10), (0.30, 1.28), (0.20, 1.40), (0.19, 1.62), (0.24, 1.66), (0.24, 1.74), (0.20, 1.78)]
TALL = [(0.40, 0.0), (0.45, 0.05), (0.45, 0.4), (0.45, 1.05), (0.40, 1.28), (0.22, 1.55), (0.17, 1.75), (0.16, 2.12), (0.21, 2.16), (0.21, 2.24), (0.18, 2.28)]


@item('health_cure', el=14)
def f():
    bottle(MED, '#f4e2dc', '#c81e18', 0.70, label([('Dr. Whitlock', 66, None, 'el'), ('HEALTH', 100, None, 'rye'), ('CURE', 100, None, 'rye'), ('-', 14), ('for all ailments', 44)], 560, 470, '#eadbb6', '#5a1410', '#b02a1c'), (0.24, 0.92), sq=3.5, emit=0.35)


@item('stamina_tonic', el=14)
def f():
    bottle(TALL, '#f2ecd0', '#e0a812', 0.72, label([('VIGOR', 120, None, 'rye'), ('TONIC', 84, None, 'rye'), ('-', 14), ('strength & nerve', 50)], 620, 460, '#efe2b8', '#4a3208', '#a8761a'), (0.30, 1.0), emit=0.3)


@item('snake_oil', el=14)
def f():
    im = label([('GENUINE', 48), ('SNAKE', 112, None, 'rye'), ('OIL', 120, None, 'rye'), ('-', 14), ('Prof. Hargrave', 54, None, 'el')], 560, 520, '#e4cf96', '#1e3416', '#8a5a14')
    bottle(MED, '#f0dcae', '#b4650e', 0.72, im, (0.22, 0.98), sq=3.5, emit=0.25)



@item('antidote', el=14)
def f():
    P = [(0.26, 0.0), (0.33, 0.05), (0.34, 0.2), (0.34, 1.35), (0.30, 1.48), (0.22, 1.56), (0.22, 1.70), (0.27, 1.73), (0.27, 1.80), (0.23, 1.84)]
    bottle(P, '#dce8f0', '#1a62b8', 0.70, label([('ANTIDOTE', 100, None, 'rye'), ('-', 14), ('for snake bite', 58), ('one spoonful', 44)], 520, 520, '#ece4cc', '#16305a', '#2a5a94'), (0.34, 1.10), seal='#8a1c14', emit=0.35)


@item('herbal_tonic', el=14)
def f():
    bottle(MED, '#e6eedc', '#4c8a1c', 0.70, label([('HERBAL', 104, None, 'fell'), ('TONIC', 90, None, 'fell'), ('-', 14), ('home made', 64, None, 'el')], 560, 440, '#e2d8b0', '#22400e', '#5a7a24'), (0.26, 0.88), emit=0.3, neck='#8a6a3a')
    with Grp((0.26, -0.30, 1.42), (20, 30, 10)):
        leaf_sprig('#5f8a34', 0.42)


def leaf_sprig(c, L=0.6):
    m = plain(c, 0.55, shade(c, -0.45), 5, 0.25, 20, sss=0.25, sr=(0.3, 0.6, 0.1))
    tube([(0, 0, 0), (0.02, 0, -L * 0.5), (0, 0, -L)], 0.016, m)
    for i in range(5):
        for s in (-1, 1):
            leaf(m, L * 0.42, L * 0.2, (0, 0, -L * (0.15 + i * 0.18)), (20, s * (62 - i * 4), 0))


def leaf(m, L, W, loc=(0, 0, 0), rot=(0, 0, 0), cup=0.25, bend=0.3, serr=0):
    def g(u, v):
        t = v
        w = W * (math.sin(math.pi * min(1, t * 1.02) ** 0.75) ** 0.9 if t < 1 else 0) * (1 + (serr * (0.5 - abs((t * 11) % 1 - 0.5)) if serr else 0))
        x = (u - 0.5) * 2 * w
        return (x, -abs(u - 0.5) * 2 * W * cup + bend * L * t * t * 0.5, L * t)
    return grid(g, 8, 26, m, loc=loc, rot=rot, thick=0.008)


@item('laudanum', el=14)
def f():
    im = label([('LAUDANUM', 92, None, 'fell'), ('-', 14), ('POISON', 96, '#a01c14', 'rye'), ('use with care', 48)], 560, 470, '#e8dcbc', '#2a1a10', '#a01c14')
    bottle(MED, '#7a3a10', '#3a1404', 0.75, im, (0.22, 0.92), emit=0.02, clear=0.2)


@item('sarsaparilla', el=14)
def f():
    bottle(TALL, '#8a4410', '#5a1e06', 0.8, label([('SARSAPARILLA', 80, None, 'rye'), ('-', 14), ('root beer', 66, None, 'el'), ('ICE COLD', 56)], 620, 440, '#e8c070', '#4a1e08', '#8a2a14'), (0.32, 0.98), stop='cap', emit=0.03, clear=0.3)


@item('whiskey', el=14)
def f():
    P = [(0.46, 0.0), (0.52, 0.05), (0.52, 0.4), (0.52, 1.12), (0.46, 1.32), (0.24, 1.52), (0.18, 1.66), (0.18, 1.98), (0.23, 2.02), (0.23, 2.10), (0.20, 2.14)]
    im = label([('OLD', 50, None, 'fell'), ('BRAZOS', 98, None, 'rye'), ('WHISKEY', 80, None, 'rye'), ('-', 14), ('1874', 56)], 600, 540, '#e6d2a0', '#2e1808', '#8a2a14')
    bottle(P, '#f4e8d4', '#b0560c', 0.74, im, (0.24, 1.02), sq=4, seal='#2a1a12', emit=0.25)


@item('cognac', el=16)
def f():
    P = [(0.40, 0.0), (0.62, 0.05), (0.78, 0.22), (0.80, 0.48), (0.66, 0.78), (0.36, 0.98), (0.19, 1.12), (0.16, 1.34), (0.21, 1.38), (0.21, 1.45), (0.18, 1.48)]
    im = label([('COGNAC', 100, None, 'kalin'), ('-', 12), ('V. S. O. P.', 62)], 620, 300, '#efe4c4', '#2a1608', '#a8761a')
    bottle(P, '#f6ecd8', '#9a3e08', 0.62, im, (0.28, 0.66), la=(-44, 44), stop='glass', emit=0.22)
    tor(0.18, 0.035, gold(), (0, 0, 1.13))


@item('champagne', el=14)
def f():
    P = [(0.40, 0.0), (0.46, 0.05), (0.46, 0.4), (0.46, 0.95), (0.40, 1.22), (0.24, 1.58), (0.17, 1.80), (0.165, 2.1), (0.20, 2.13), (0.20, 2.2), (0.17, 2.24)]
    im = label([('CHAMPAGNE', 78, None, 'kalin'), ('-', 12), ('Saint Clement', 74, None, 'el'), ('BRUT', 50)], 640, 440, '#f0e6cc', '#1e2a14', '#b08a2a')
    bottle(P, '#1c4a24', '#0c2a10', 0.8, im, (0.28, 0.86), stop=None, emit=0.02, clear=0.3)
    g = metal('#dcae48', 0.38, '#7a5010', '#fff0b0', hammered=24)
    lathe([(0.215, 1.62), (0.19, 1.80), (0.185, 2.05), (0.225, 2.12), (0.23, 2.22), (0.21, 2.34), (0.10, 2.42), (0.001, 2.43)], g, sm=4)
    tor(0.215, 0.02, g, (0, 0, 1.63))


@item('smelling_salts', el=14)
def f():
    P = [(0.24, 0.0), (0.31, 0.04), (0.31, 0.9), (0.27, 1.02), (0.20, 1.08), (0.20, 1.2)]
    im = label([('SMELLING', 84, None, 'fell'), ('SALTS', 100, None, 'rye')], 520, 340, '#e6ead8', '#1e3a3a', '#3a7a74')
    bottle(P, '#e4f0ee', None, lab=im, lz=(0.22, 0.74), stop=None)
    k = plain('#f4f6f2', 0.6, '#cfd8d6', sss=0.3, sr=(1, 1, 1))
    R = random.Random(4)
    for i in range(46):
        a, r = R.uniform(0, 6.3), 0.21 * math.sqrt(R.random())
        box(0.10, 0.09, 0.08, k, (r * math.cos(a), r * math.sin(a), 0.10 + R.random() * 0.62), (R.uniform(0, 90),) * 3, bev=0.012, seg=1)
    with Grp((0, 0, 1.16)):
        cyl(0.25, 0.26, silver(0.18), bev=0.05); tor(0.25, 0.022, silver(), (0, 0, 0.05)); sph(0.10, silver(0.15), (0, 0, 0.32))


@item('perfume', el=16)
def f():
    P = [(0.44, 0.0), (0.52, 0.06), (0.54, 0.40), (0.46, 0.76), (0.22, 0.92), (0.13, 0.98), (0.13, 1.10), (0.17, 1.12)]
    bottle(P, '#f0e4ee', '#a85a80', 0.62, label([('Rose', 170, None, 'el'), ('de Saint Clement', 48)], 520, 260, '#f2e8e0', '#5a1c3a', '#b08a3a'), (0.24, 0.52), la=(-40, 40), sq=2.4, stop=None, emit=0.35)
    g = gold(0.18)
    cyl(0.18, 0.14, g, (0, 0, 1.10)); tor(0.18, 0.022, g, (0, 0, 1.12))
    sph(0.15, glass('#f0d8e8'), (0, 0, 1.36)); sph(0.05, g, (0, 0, 1.52))
    # tül fıskiye
    tube([(0.16, -0.02, 1.17), (0.40, -0.08, 1.22), (0.66, -0.12, 1.02), (0.70, -0.14, 0.80)], 0.026, cloth('#8a2a4a', weave=20))
    blob(0.20, cloth('#a03058', weave=26), (0.70, -0.14, 0.56), (0.9, 0.9, 1.15), 0.02)
    lathe([(0.02, 0), (0.05, -0.02), (0.06, -0.22), (0.02, -0.34)], cloth('#d8a83a', weave=30), loc=(0.70, -0.14, 0.38))


@item('horse_tonic', el=14)
def f():
    im = label([('HORSE', 112, None, 'rye'), ('TONIC', 92, None, 'rye'), ('-', 14), ('sound & strong', 50)], 560, 480, '#dcd0a0', '#2e3a10', '#6a7a1c')
    P = [(0.54, 0.0), (0.62, 0.06), (0.62, 0.95), (0.56, 1.10), (0.34, 1.26), (0.26, 1.36), (0.26, 1.52), (0.31, 1.55), (0.31, 1.64), (0.27, 1.68)]
    bottle(P, '#e8ecd0', '#7a9a14', 0.70, im, (0.20, 0.90), emit=0.28)


@item('fe_mint_tonic', el=14)
def f():
    bottle(TALL, '#e0f0e4', '#3aa87a', 0.74, label([('MINT', 110, None, 'fell'), ('CORDIAL', 92, None, 'fell')], 600, 340, '#e8ecd4', '#0e4a34', '#2a8a62'), (0.36, 0.86), emit=0.35, neck='#c8b48a')
    m = plain('#3f8f3f', 0.5, '#1c5a20', 5, 0.4, 14, sss=0.2, sr=(0.3, 0.7, 0.1))
    for a in (-40, 10, 55):
        leaf(m, 0.42, 0.13, (0.06, -0.20, 1.62), (30, a, 0), serr=0.25)


@item('fe_red_vial', el=14)
def f():
    P = [(0.24, 0.0), (0.30, 0.04), (0.30, 1.0), (0.26, 1.12), (0.18, 1.18), (0.18, 1.34), (0.22, 1.37), (0.22, 1.42)]
    bottle(P, '#f0e0dc', '#8a0610', 0.78, label([('MADDER', 100), ('DYE', 80)], 420, 260, '#dfd0ac', '#5a0c10', '#8a1a1a', None), (0.36, 0.72), la=(-50, 50), emit=0.25)
    with Grp((0.50, -0.05, 0.02)):
        blob(0.26, cloth('#a01420', weave=12), (0, 0, 0.15), (1.1, 0.9, 0.65), 0.16, 2.2, 5)


@item('milk', el=14)
def f():
    P = [(0.42, 0.0), (0.48, 0.05), (0.48, 0.95), (0.42, 1.20), (0.26, 1.45), (0.22, 1.60), (0.22, 1.76), (0.29, 1.80), (0.29, 1.92), (0.25, 1.95)]
    bottle(P, '#eef4f2', None, stop=None)
    Q = [(max(0.001, r - 0.035), max(0.06, z)) for r, z in catmull([(0.001, 0)] + P, 5) if z < 1.62]
    lathe(Q + [(0.001, 1.62)], plain('#fbf8ee', 0.3, '#f0ead8', bump=0, sss=0.5, sr=(1, 0.9, 0.7), ao=0.2))
    cyl(0.24, 0.05, plain('#e8d8b0', 0.8), (0, 0, 1.88)); tube([(0.0, 0, 1.95), (0.12, -0.02, 2.02), (0.2, -0.06, 1.98)], 0.015, plain('#c8a868'))
    with Grp((0, 0, 0.60)):
        wrap(label([('FRESH MILK', 120, '#8a2418', 'rye'), ('Hollow Dairy', 80, '#8a2418', 'el')], 620, 280, '#f4eedc', '#8a2418', '#8a2418', None, 0.2), 0.492, -0.16, 0.18, (-52, 52))


@item('lemonade', el=20)
def f():
    P = [(0.36, 0.0), (0.42, 0.04), (0.50, 0.8), (0.56, 1.42)]
    H = 1.42
    lathe([(0.001, 0)] + P + [(0.52, 1.43)] + [(r - 0.05, max(z, 0.12)) for r, z in P[::-1]] + [(0.001, 0.12)], glass('#eef4ea'), sharp=60)
    lathe([(0.001, 0.13), (0.38, 0.13), (0.462, 0.8), (0.50, 1.18), (0.001, 1.18)], liquid('#f2cf30', 0.45, 0.4), sharp=60)
    y = plain('#f0c81c', 0.4, '#d8a80c', 12, 0.35, 50, sss=0.3, sr=(1, 0.8, 0.1))
    def slice_(loc, rot, r=0.36):
        with Grp(loc, rot):
            cyl(r, 0.08, y, (0, 0, -0.04), bev=0.02); cyl(r * 0.90, 0.09, plain('#fbf4c8', 0.5), (0, 0, -0.045), bev=0.005)
            for i in range(8):
                with Grp((0, 0, 0.005), (0, 0, i * 45)):
                    poly([(0.05, 0.0), (r * 0.80, -r * 0.26), (r * 0.84, 0), (r * 0.80, r * 0.26)], 0.10, plain('#f6dc48', 0.15, '#eec828', 14, 0.3, sss=0.5, sr=(1, 0.8, 0.1), coat=0.6), 0.02, flat=True)
    slice_((0.52, -0.05, 1.46), (90, 0, 20))
    ice = glass('#ffffff', 0.05, 1.31)
    for i, (x, y_, z, r) in enumerate([(-0.15, -0.12, 1.18, 20), (0.14, 0.05, 1.22, 50), (-0.05, 0.2, 1.16, 70)]):
        box(0.26, 0.26, 0.24, ice, (x, y_, z), (r, r * 0.6, r * 1.5), bev=0.05)
    k = plain('#f6efe0', 0.6); r_ = plain('#c03028', 0.6)
    with Grp((-0.05, 0.05, 0.3), (6, -16, 0)):
        cyl(0.05, 1.75, r_, seg=20); [tor(0.05, 0.012, k, (0, 0, 0.1 + i * 0.15), (24, 0, 0), sec=8, seg=20) for i in range(11)]


@item('beer', el=18)
def f():
    g = glass('#f4efe0')
    lathe([(0.001, 0), (0.52, 0), (0.56, 0.06), (0.52, 0.22), (0.50, 0.3), (0.52, 1.42), (0.47, 1.43), (0.45, 0.2), (0.001, 0.18)], g, sharp=50)
    lathe([(0.001, 0.19), (0.462, 0.21), (0.478, 1.18), (0.001, 1.18)], liquid('#d8860c', 0.45, 0.35), sharp=60)
    for i in range(12):
        a = i * math.pi / 6
        tube([(0.525 * math.cos(a), 0.525 * math.sin(a), 0.34), (0.535 * math.cos(a), 0.535 * math.sin(a), 1.10)], 0.055, g, sm=0, sec=10)
    foam = plain('#fbf3dc', 0.7, '#ead9ae', 7, 0.6, 22, sss=0.5, sr=(1, 0.9, 0.7))
    R = random.Random(3)
    blob(0.50, foam, (0, 0, 1.36), (1.02, 1.02, 0.40), 0.12, 2.6, 2)
    for i in range(16):
        a = R.uniform(0, 6.3); sph(R.uniform(0.10, 0.17), foam, (0.36 * math.cos(a), 0.36 * math.sin(a), 1.44 + R.uniform(-0.03, 0.08)), (1, 1, 0.75), seg=24)
    blob(0.13, foam, (-0.40, -0.36, 1.22), (0.8, 0.6, 1.6), 0.1, 2, 4)
    tube([(0.48, 0, 1.20), (0.80, 0, 1.22), (0.98, 0, 1.0), (0.96, 0, 0.62), (0.80, 0, 0.40), (0.50, 0, 0.42)], 0.075, g, sm=8)


# ------------------------------------------------ konserve, kavanoz, kutu
def can(im, open_=False, cont=None):
    m = steel(0.28, '#b4b6b4')
    prof = [(0.001, 0.02), (0.50, 0.02), (0.53, 0.0), (0.56, 0.03), (0.54, 0.07), (0.53, 0.09)]
    for i in range(3):
        prof += [(0.53, 0.12 + i * 0.03), (0.515, 0.135 + i * 0.03)]
    prof += [(0.53, 0.24), (0.53, 1.20)]
    prof += [(0.54, 1.26), (0.56, 1.30), (0.54, 1.33), (0.50, 1.31), (0.48, 1.285), (0.36, 1.285), (0.34, 1.27), (0.001, 1.27)]
    lathe(prof, m, sharp=50)
    wrap(im, 0.536, 0.23, 1.14, (-100, 100), seg=60)


@item('beans', el=22)
def f():
    def art(d, w, h):
        for i, (x, y) in enumerate([(200, 400), (300, 430), (400, 405), (500, 432), (600, 402), (700, 428), (800, 405)]):
            d.ellipse([x - 38, y - 24, x + 38, y + 24], fill='#8a3a1c' if i % 2 else '#a04a22', outline='#3a140a', width=5)
    can(label([('PRAIRIE', 66, '#f0dcaa', 'fell'), ('BEANS', 140, '#f6e2ac', 'rye'), ('-', 16), (' ', 130)], 1000, 520, '#9a2a18', '#f0d8a0', '#e0b050', age=0.35, art=art))


@item('peaches', el=22)
def f():
    def art(d, w, h):
        for x in (330, 500, 670):
            d.ellipse([x - 70, 320, x + 70, 460], fill='#e87a28', outline='#8a3a0c', width=6); d.arc([x - 30, 310, x + 60, 470], 100, 260, fill='#a84a14', width=6)
            d.ellipse([x + 5, 300, x + 60, 330], fill='#4a7a24')
    can(label([('ORCHARD', 66, '#5a2408', 'fell'), ('PEACHES', 130, '#7a2208', 'rye'), (' ', 170)], 1000, 520, '#f0c060', '#7a2a0c', '#b8521a', age=0.35, art=art))


@item('liniment', el=26)
def f():
    m = metal('#b89a5a', 0.38, '#3a2408', '#e8d090')
    cyl(0.62, 0.42, m, bev=0.04); cyl(0.65, 0.20, m, (0, 0, 0.40), bev=0.05); tor(0.65, 0.018, m, (0, 0, 0.42))
    with Grp((0, 0, 0.606)):
        im = label([('MUSCLE', 92, None, 'rye'), ('LINIMENT', 78, None, 'rye'), ('-', 14), ('with camphor', 60, None, 'el')], 520, 520, '#e6d6a4', '#5a1c10', '#a83a1c', None)
        m2 = image(im)
        n = 60
        v = [(0, 0, 0)] + [(0.52 * math.cos(2 * math.pi * i / n), 0.52 * math.sin(2 * math.pi * i / n), 0) for i in range(n)]
        mesh(v, [(0, i + 1, (i + 1) % n + 1) for i in range(n)], m2, uv=[(p[0] / 1.04 + 0.5, p[1] / 1.04 + 0.5) for p in v])
    wrap(label([('LINIMENT', 110, '#f0dca8', 'fell')], 1100, 170, '#7a2414', '#f0d8a0', '#e0b050', None, 0.4), 0.626, 0.05, 0.36, (-90, 90))
    return dict(el=38)


@item('quinine', el=24)
def f():
    p = plain('#ece6d4', 0.8, '#d4c8a8')
    im = label([('QUININE', 130, '#f2ecda', 'rye'), ('-', 16), ('against fever', 84, '#f2ecda', 'el')], 700, 480, '#24486e', '#e8dcb8', '#c8a850', age=0.4)
    box(1.1, 0.5, 0.78, p, (0, 0, 0.39), bev=0.02)
    decal(im, 1.08, 0.76, (0, -0.254, 0.39))
    decal(label([('QUININE', 200, '#24486e', 'rye')], 900, 400, '#efe6cc', '#24486e', '#24486e'), 1.08, 0.48, (0, 0, 0.784), (-90, 0, 0))
    R = random.Random(5)
    w = plain('#fbfaf2', 0.55, '#e8e4d6', sss=0.3, sr=(1, 1, 0.9))
    for x, y, z, r in [(0.42, -0.52, 0.05, 0), (0.66, -0.40, 0.05, 10), (0.56, -0.60, 0.15, 24), (0.20, -0.58, 0.05, -8)]:
        cyl(0.13, 0.09, w, (x, y, z), (r, r, 0), bev=0.03); 
    return dict(rot=(0, 0, 18))


@item('fe_pear_jar', el=16)
def f():
    P = [(0.46, 0.0), (0.54, 0.06), (0.55, 0.9), (0.50, 1.04), (0.42, 1.10), (0.42, 1.22)]
    bottle(P, '#eef2e6', None, stop=None)
    lathe([(0.001, 0.08), (0.49, 0.08), (0.50, 0.95), (0.001, 0.95)], liquid('#e8c878', 0.7, 0.15), sharp=60)
    pr = plain('#ecd488', 0.35, '#d8b458', sss=0.5, sr=(1, 0.8, 0.3), coat=0.5)
    for x, y, z, r in [(-0.2, -0.24, 0.12, 0), (0.22, -0.22, 0.16, 25), (0.0, -0.26, 0.48, -20), (-0.25, -0.1, 0.55, 30), (0.28, -0.12, 0.56, 10)]:
        lathe([(0.001, 0), (0.14, 0.02), (0.19, 0.13), (0.13, 0.28), (0.07, 0.38), (0.001, 0.41)], pr, sm=5, loc=(x, y, z), rot=(0, r, 0), sharp=180)
    wx = plain('#c8862a', 0.4, bump=0.3, bscale=7, coat=0.5, sss=0.3)
    cyl(0.47, 0.16, wx, (0, 0, 1.14), bev=0.05)
    cloth_top('#b8442e', 0.62, 1.31)


def cloth_top(c, r, z):
    """kavanoz ağzını örten büzgülü bez"""
    m = cloth(c, weave=26, pat=('puan', '#f0e0c0', 9))
    lathe([(0.001, 0.02), (r * 0.6, 0.01), (r * 0.76, -0.04), (r * 0.80, -0.14)], m, sm=3, loc=(0, 0, z), sharp=180)
    n = 120
    def g(u, v):
        a = 2 * math.pi * u
        q = r * (0.79 + 0.32 * v) * (1 + 0.07 * v * math.sin(a * 15))
        return (q * math.cos(a), q * math.sin(a), z - 0.14 - 0.17 * v + 0.02 * v * math.sin(a * 15 + 1))
    grid(g, n, 8, m, closed=True, thick=0.015)
    tor(r * 0.80, 0.025, plain('#c8a868', 0.8), (0, 0, z - 0.14))


@item('fe_honey_nut', el=16)
def f():
    P = [(0.44, 0.0), (0.56, 0.08), (0.60, 0.4), (0.56, 0.78), (0.46, 0.92), (0.42, 0.96), (0.42, 1.06)]
    bottle(P, '#f6ecd4', None, stop=None)
    Q = [(max(0.001, r - 0.05), max(0.07, z)) for r, z in catmull([(0.001, 0)] + P, 5) if z < 0.9]
    lathe(Q + [(0.001, 0.9)], liquid('#d8860a', 0.55, 0.3), sharp=60)
    nut = plain('#8a5a2c', 0.6, '#5a3414', 6, 0.9, 10)
    R = random.Random(8)
    for i in range(15):
        a = R.uniform(math.pi, 2 * math.pi); blob(0.13, nut, (0.40 * math.cos(a), 0.40 * math.sin(a), 0.16 + R.random() * 0.62), (1, 0.8, 0.9), 0.35, 3, i, 4)
    cloth_top('#c89a3a', 0.60, 1.13)


# ------------------------------------------------ diğer ilaç ve tütün
@item('bandage', el=24)
def f():
    c = cloth('#efe8d6', '#d4c8ac', 60, 0.95, 0.6)
    v = []
    with Grp((0, 0, 0.42), (90, 0, 0)):
        P = []
        for i in range(260):
            a = i * 0.24; r = 0.07 + 0.00118 * i + 0.003 * math.sin(i * 0.7)
            P.append((r * 1.0 * math.cos(a), r * math.sin(a)))
        P = [(x, z) for x, z in P]
        def g(u, t):
            i = min(len(P) - 1, int(u * (len(P) - 1)))
            return (P[i][0], P[i][1], (t - 0.5) * 0.62)
        grid(g, 259, 8, c, thick=0.012)
        r = 0.09 + 0.0084 * 259 * 0.14 * 1.15; 
    a = 259 * 0.16
    x0, z0 = P[-1]
    tail = [(x0, z0 + 0.42), (x0 + 0.25 * -math.sin(a), 0.03), (0.75, 0.02), (1.05, 0.05), (1.25, 0.02)]
    def g2(u, t):
        Q = catmull([(0.36, 0.10), (0.55, 0.03), (0.80, 0.04), (1.02, 0.07), (1.24, 0.03)], 8)
        i = min(len(Q) - 1, int(u * (len(Q) - 1)))
        return (Q[i][0], (t - 0.5) * 0.62, Q[i][1])
    grid(g2, 40, 8, c, thick=0.012)
    m = plain('#b8221a', 0.8, '#8a1610', bump=0.3)
    with Grp((-0.03, -0.33, 0.44)):
        poly('M-3 -9 H3 V-3 H9 V3 H3 V9 H-3 V3 H-9 V-3 H-3Z', 0.006, m, 0.002, s=0.022)
    return dict(rot=(0, 0, 26))


@item('tobacco', el=24)
def f():
    lt = leather('#7a4c26', rough=0.55)
    o = lathe([(0.001, 0), (0.46, 0.02), (0.60, 0.22), (0.58, 0.55), (0.40, 0.82), (0.30, 0.94), (0.36, 1.06), (0.46, 1.16)], lt, sm=6, sharp=180)
    warp(o, lambda x, y, z: (x * (1 + 0.05 * math.sin(9 * math.atan2(y, x)) * min(1, max(0, z - 0.4) * 2)), y * 0.8 * (1 + 0.05 * math.cos(9 * math.atan2(y, x)) * min(1, max(0, z - 0.4) * 2)), z))
    solid(o, 0.03)
    for z in (0.92, 0.96):
        tor(0.315, 0.028, cloth('#d0b078', weave=30), (0, 0, z), scale=(1, 0.8, 1))
    tube([(0.1, -0.26, 0.93), (0.2, -0.36, 0.80), (0.12, -0.44, 0.60), (0.18, -0.50, 0.48)], 0.024, cloth('#d0b078', weave=30))
    tube([(0.1, -0.26, 0.95), (0.32, -0.34, 0.84), (0.36, -0.44, 0.66)], 0.024, cloth('#d0b078', weave=30))
    tb = [plain(c, 0.8, shade(c, -0.4), 8, 0.5, 20) for c in ('#8a5a26', '#6a3e18', '#a87434')]
    R = random.Random(2)
    for i in range(70):
        a, r = R.uniform(0, 6.3), 0.36 * math.sqrt(R.random())
        x, y = r * math.cos(a), r * math.sin(a) * 0.8
        tube([(x, y, 1.0), (x + R.uniform(-.1, .1), y + R.uniform(-.1, .1), 1.14), (x + R.uniform(-.2, .2), y + R.uniform(-.2, .2), 1.18 + R.uniform(0, .14))], R.uniform(0.012, 0.024), tb[i % 3], sm=4, sec=6, flat=0.4)
    for i in range(16):
        x, y = R.uniform(0.35, 0.85), R.uniform(-0.62, -0.3)
        tube([(x, y, 0.02), (x + R.uniform(-.1, .1), y + R.uniform(-.1, .1), 0.05), (x + R.uniform(-.18, .18), y + R.uniform(-.12, .12), 0.02)], 0.018, tb[i % 3], sm=4, sec=6, flat=0.4)
    decal(label([('TOBACCO', 130, None, 'rye')], 500, 240, '#dcc894', '#3a200c', '#7a3a14'), 0.52, 0.25, (0, -0.475, 0.40), (12, 0, 0), bend=lambda x, z: x * x * 0.5)


@item('cigarette', el=30)
def f():
    pap = plain('#f2ecde', 0.8, '#ddd4be', 10, 0.2, 60)
    tb = plain('#8a5a28', 0.85, '#4e2e10', 20, 0.9, 40)
    im = label([('GOLDEN', 92, None, 'fell'), ('LEAF', 120, None, 'rye'), ('-', 14), ('CIGARETTES', 50)], 460, 620, '#d0a848', '#3a1808', '#8a2014', age=0.4)
    with Grp((0, 0, 0), (0, 0, 0)):
        box(0.76, 0.28, 0.98, plain('#c8a044', 0.7, '#a88030'), (0, 0, 0.49), bev=0.015)
        decal(im, 0.75, 0.97, (0, -0.146, 0.49))
        for i in range(6):
            z = [0.42, 0.36, 0.50, 0.30, 0.38, 0.28][i]
            cyl(0.052, 0.6, pap, (-0.29 + i * 0.115, -0.03 + 0.06 * (i % 2), 0.98 - 0.6 + z), bev=0.004, seg=24)
            cyl(0.048, 0.012, tb, (-0.29 + i * 0.115, -0.03 + 0.06 * (i % 2), 0.98 + z), bev=0.002, seg=24)
    with Grp((0.05, -0.52, 0.055), (0, 90, -12)):
        cyl(0.055, 0.72, pap, (0, 0, -0.1), bev=0.004, seg=24); cyl(0.05, 0.012, tb, (0, 0, 0.622), seg=24)
    return dict(rot=(0, 0, 20), el=22)


@item('cigar', el=30)
def f():
    w = N('puro'); g = w.wave(9, 3, dirn='X', stretch=(1, 0.5, 0.5)); n = w.noise(8, 6)
    col = w.mixc(0.35, w.ramp(n, (0.3, '#4a2810'), (0.7, '#8a5426')), w.ramp(g, (0.2, '#3a1c0a'), (0.8, '#ffffff')), 'MULTIPLY')
    w.set(Base_Color=w.mixc(0.7, col, w.ao(), 'MULTIPLY'), Roughness=0.6, Normal=w.bump(n, 0.5, 0.02))
    def one(loc, rot, lit=False):
        with Grp(loc, rot):
            lathe([(0.001, -1.0), (0.09, -0.97), (0.14, -0.85), (0.165, -0.5), (0.165, 0.7), (0.155, 0.86), (0.001, 0.87)], w.m, sm=4)
            im = label([('SAINT', 70, '#f6e6b0', 'fell'), ('CLEMENT', 84, '#f6e6b0', 'rye')], 700, 230, '#8a1a14', '#f0d070', '#e8c050', age=0.2)
            with Grp((0, 0, 0), (0, 0, 0)):
                wrap(im, 0.171, -0.62, -0.38, (-180, 180), seg=60)
            for z in (-0.62, -0.38):
                tor(0.170, 0.008, gold(0.2), (0, 0, z), sec=8)
            if lit:
                cyl(0.15, 0.10, plain('#b8b2a8', 0.95, '#6a625a', 9, 1, 18), (0, 0, 0.84), bev=0.03)
                cyl(0.157, 0.02, plain('#ff6a18', 0.8, '#ff3000', emit=4, ao=0), (0, 0, 0.845), bev=0.004)
    one((0, 0.10, 0.16), (0, 90, 40)); one((0.02, -0.10, 0.44), (0, 90, -34), True)
    return dict(el=56)


@item('horse_reviver', el=18)
def f():
    g = glass('#e8f2ee'); s = steel(0.22); b = brass()
    with Grp((0, 0, 0), (0, 52, 0)):
        lathe([(0.20, -0.62), (0.21, -0.6), (0.21, 0.55), (0.17, 0.56), (0.17, -0.6)], g, sharp=60)
        cyl(0.165, 0.80, liquid('#6ac020', 0.4, 0.5), (0, 0, -0.60), bev=0.01)
        for z in (-0.70, 0.52):
            cyl(0.25, 0.12, b, (0, 0, z), bev=0.03)
        lathe([(0.12, -0.70), (0.09, -0.82), (0.05, -0.9), (0.05, -0.98), (0.018, -1.0), (0.012, -1.62)], s, sharp=50)
        for a in range(0, 360, 90):
            cyl(0.022, 1.2, b, (0.225 * math.cos(D(a + 45)), 0.225 * math.sin(D(a + 45)), -0.62), seg=16)
        cyl(0.15, 0.06, plain('#2a2420', 0.6), (0, 0, 0.18)); cyl(0.045, 0.78, s, (0, 0, 0.2)); cyl(0.20, 0.07, b, (0, 0, 0.96), bev=0.025)
        for x in (-1, 1):
            tor(0.13, 0.03, b, (x * 0.33, 0, 0.60), (90, 0, 0), seg=40)
