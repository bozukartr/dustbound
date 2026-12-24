"""Değerli eşya, Ashcombe yadigârları, yol hatıraları (fe_)"""
from lib import *
from i_silah import twist, fine, rope_mat

G, S, B_ = gold, silver, brass
DK = lambda: plain('#120c08', .8, ao=0)
IV = lambda c='#efe2c4': plain(c, .32, shade(c, -.28), 4, .2, 12, sss=.3, sr=(1, .8, .6), coat=.4)
STAR = 'M0 -26 L6 -8 L25 -8 L10 4 L15 22 L0 11 L-15 22 L-10 4 L-25 -8 L-6 -8Z'


def disc(im, r, loc=(0, 0, 0), rot=(0, 0, 0), n=72, **k):
    """yuvarlak resim (kadran, para yüzü); xy düzleminde"""
    v = [(0, 0, 0)] + [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), 0) for i in range(n)]
    return mesh(v, [(0, i + 1, (i + 1) % n + 1) for i in range(n)], image(im, **k), loc=loc, rot=rot, uv=[(p[0] / r / 2 + .5, p[1] / r / 2 + .5) for p in v])


def chain(P, m, r=.055, w=.016, n=None):
    """halka halka zincir"""
    V = [Vector(p) for p in catmull(P, 24)]; L = sum((b - a).length for a, b in zip(V, V[1:])); n = n or int(L / (r * 1.35)); acc = [0]
    for a, b in zip(V, V[1:]):
        acc.append(acc[-1] + (b - a).length)
    for i in range(n):
        q = L * i / (n - 1); j = min(len(V) - 2, max(0, int(np.searchsorted(acc, q)) - 1)); p = V[j].lerp(V[j + 1], min(1, max(0, (q - acc[j]) / (acc[j + 1] - acc[j] + 1e-9)))); d = (V[j + 1] - V[j]).normalized()
        e = Vector((1, 0, 0)).rotation_difference(d).to_euler()
        with Grp(tuple(p), [math.degrees(x) for x in e]):
            tor(r * .62, w, m, (0, 0, 0), (90 * (i % 2) + 20, 0, 0), seg=20, sec=8, scale=(1.35, 1, 1))


def dial(rom=True, bg='#f2ead6', star=False):
    from PIL import ImageDraw
    im = canvas(600, 600, bg, .35, 4); d = ImageDraw.Draw(im); c = 300
    for i in range(60):
        a = i * math.pi / 30; q = 262 if i % 5 else 248; d.line([c + q * math.cos(a), c + q * math.sin(a), c + 276 * math.cos(a), c + 276 * math.sin(a)], fill='#1a1410', width=7 if i % 5 == 0 else 3)
    if rom:
        f = font(66, 'serif')
        for i, t in enumerate('XII I II III IV V VI VII VIII IX X XI'.split()):
            a = i * math.pi / 6 - math.pi / 2; w = d.textlength(t, font=f); d.text((c + 205 * math.cos(a) - w / 2, c + 205 * math.sin(a) - 40), t, fill='#1a1410', font=f)
    if star:
        for k in range(8):
            a = k * math.pi / 4 - math.pi / 2; q = 215 if k % 2 == 0 else 130; d.polygon([(c + q * math.cos(a), c + q * math.sin(a)), (c + 40 * math.cos(a + .4), c + 40 * math.sin(a + .4)), (c, c), (c + 40 * math.cos(a - .4), c + 40 * math.sin(a - .4))], fill='#2a4a6a' if k % 2 else '#1a1410')
        f = font(76, 'kalin')
        for t, a in (('N', -90), ('E', 0), ('S', 90), ('W', 180)):
            w = d.textlength(t, font=f); d.text((c + 180 * math.cos(D(a)) * 1.0 - w / 2, c + 180 * math.sin(D(a)) - 50), '', font=f)
    return im


def watch(m, lid=None, face=True, chainm=None, y=0):
    """izleyiciye bakan köstekli saat, r=1"""
    with Grp((0, 0, 0), (90, 0, 0)):
        lathe([(.001, -.17), (.70, -.16), (.95, -.08), (1.0, .02), (.98, .09), (.90, .13), (.86, .12), (.84, .08), (.001, .08)], m, sm=0, sharp=40)
        for r in (.99, .95):
            tor(r, .018, m, (0, 0, .055))
        if face:
            disc(dial(), .85, (0, 0, .085), rough=.35)
            h = plain('#101420', .2, ao=0)
            for a, L, w in ((60, .42, .040), (-54, .64, .028)):
                with Grp((0, 0, .11), (0, 0, a)):
                    poly([(-w * .5, -.08), (w * .5, -.08), (w, L * .55), (0, L), (-w, L * .55)], .012, h, .002, flat=True)
            cyl(.045, .03, m, (0, 0, .10)); lathe([(.80, .13), (.55, .185), (.001, .20)], glass('#ffffff', 0), sm=5, sharp=180)
    cyl(.105, .16, m, (0, 0, .98), bev=.03); lathe([(.10, 0), (.13, .02), (.13, .13), (.10, .15), (.001, .16)], m, loc=(0, 0, 1.13), sharp=40)
    tor(.21, .032, m, (0, 0, 1.34), (90, 0, 0))
    chain([(.18, 0, 1.44), (.62, .02, 1.56), (1.08, .02, 1.20), (1.22, 0, .62), (1.10, -.02, .10), (1.30, -.02, -.42), (1.12, -.02, -.86)], chainm or m, .10, .025)


@item('pocket_watch', el=8, rot=(0, 0, 14))
def f():
    watch(G(.18))


def crest(m, red, s=1.0):
    """Ashcombe arması: kalkan, haç, dal"""
    P = [(-.34, .36), (0, .42), (.34, .36), (.34, .02), (.20, -.26), (0, -.42), (-.20, -.26), (-.34, .02)]; P = [(x * s, z * s) for x, z in P]
    poly(P, .05, m, .018, flat=True); poly([(x * .78, z * .78) for x, z in P], .062, red, .010, flat=True)
    box(.05 * s, .50 * s, .04, m, (0, .0, .035), bev=.01); box(.36 * s, .05 * s, .04, m, (0, .06 * s, .035), bev=.01)
    for q in (-1, 1):
        for i in range(7):
            a = D(-100 + i * 26); sph(.055 * s, m, (q * .50 * s * math.cos(a), .50 * s * math.sin(a), .0), (1.5, .6, .4), (0, 0, q * (math.degrees(a) + 60)), seg=14)


@item('hl_watch', el=8, rot=(0, 0, 14))
def f():
    m = G(.16, '#eebc50'); watch(m, face=False)
    with Grp((0, 0, 0), (90, 0, 0)):
        lathe([(.90, .12), (.80, .16), (.40, .235), (.001, .25)], metal('#e6b248', .24, '#7a5010', '#fff0b0', hammered=0), sm=5, sharp=180)
        for i in range(36):
            with Grp((0, 0, 0), (0, 0, i * 10)):
                sph(.030, m, (.78, 0, .165), (1.6, .8, .7), seg=12)
        with Grp((0, 0, .225)):
            crest(m, plain('#8a1420', .15, '#4a0810', coat=1), 1.02)


@item('gold_ring', el=26, rot=(0, 0, 20))
def f():
    g = G(.10, '#f0c058'); lathe([(.80, -.17), (.86, -.18), (.93, -.10), (.95, 0), (.93, .10), (.86, .18), (.80, .17), (.78, 0), (.80, -.17)], g, sm=4, rot=(90, 0, 0), sharp=180, seg=120)
    gem((0, 0, 1.10), .34, '#ffffff', g)


def gem(loc, r, c, m, claws=6):
    with Grp(loc):
        k = N('tas'); k.set(Base_Color=rgb(c), Roughness=0, Transmission_Weight=.85, IOR=2.2, Specular_IOR_Level=1, Emission_Color=rgb(c), Emission_Strength=.06); n = 10
        v = [(0, 0, -r * .75)]; f_ = []
        R_ = [(r, 0, 0), (r * .98, .10 * r, 0), (r * .74, .34 * r, .5), (r * .50, .46 * r, 0)]
        for q, z, o in R_:
            v += [(q * math.cos(2 * math.pi * (i + o) / n), q * math.sin(2 * math.pi * (i + o) / n), z) for i in range(n)]
        for i in range(n):
            j = (i + 1) % n; a = lambda k_, q: 1 + k_ * n + q % n
            f_ += [(0, a(0, j), a(0, i)), (a(0, i), a(0, j), a(1, j), a(1, i)), (a(1, i), a(1, j), a(2, i)), (a(2, i), a(1, j), a(2, j)), (a(2, i), a(3, j), a(3, i)), (a(2, i), a(2, j), a(3, j))]
        f_.append(tuple(1 + 3 * n + i for i in range(n))); mesh(v, f_, k.m, sharp=5)
        for i in range(claws):
            a = 2 * math.pi * i / claws + .2; tube([(r * .25 * math.cos(a), r * .25 * math.sin(a), -r * .9), (r * .86 * math.cos(a), r * .86 * math.sin(a), -r * .30), (r * 1.03 * math.cos(a), r * 1.03 * math.sin(a), .05 * r), (r * .88 * math.cos(a), r * .88 * math.sin(a), r * .20)], r * .085, m, sm=6, sec=10)
        tor(r * .55, r * .08, m, (0, 0, -r * .55))


@item('necklace', el=10)
def f():
    p = N('inci'); p.set(Base_Color=(.86, .80, .72), Roughness=.16, Coat_Weight=1, Subsurface_Weight=.35, Subsurface_Radius=(1, .8, .7), Subsurface_Scale=.1, Sheen_Weight=.4, Sheen_Tint=(1, .8, .85, 1)); g = G(.16)
    P = catmull([(-.62, .3, 1.10), (-.98, .1, .55), (-.92, -.05, -.10), (-.52, -.10, -.60), (0, -.12, -.78), (.52, -.10, -.60), (.92, -.05, -.10), (.98, .1, .55), (.62, .3, 1.10), (0, .45, 1.28)], 20, True); V = [Vector(q) for q in P]; acc = [0]
    for a, b in zip(V, V[1:] + V[:1]):
        acc.append(acc[-1] + (b - a).length)
    n = 41
    for i in range(n):
        q = acc[-1] * i / n; j = min(len(V) - 1, int(np.searchsorted(acc, q, 'right')) - 1); a, b = V[j], V[(j + 1) % len(V)]; c = a.lerp(b, (q - acc[j]) / (acc[j + 1] - acc[j])); r = .070 + .040 * max(0, min(1, (.8 - c.z) / 1.6)); sph(r, p.m, c, seg=24)
    lathe([(.02, 0), (.05, -.04), (.03, -.08)], g, loc=(0, -.13, -.88)); 
    with Grp((0, -.15, -1.14), (90, 0, 0)):
        o = lathe([(.17, .0), (.205, .03), (.21, 0), (.17, -.03)], g, scale=(1, 1.25, 1)); k = N('safir'); k.set(Base_Color=(.05, .22, .62), Roughness=0, Transmission_Weight=.5, IOR=1.77, Emission_Color=(.05, .25, .8), Emission_Strength=.15, Coat_Weight=1); sph(.175, k.m, scale=(1, 1.25, .5), seg=12)


@item('gold_bar', el=26, rot=(0, 0, 28))
def f():
    g = metal('#f2bc44', .2, '#9a6010', '#fff2b8', dirt_a=.4)
    def bar(loc, r=0, st=True):
        with Grp(loc, (0, 0, r)):
            v = [(-1, -.42, 0), (1, -.42, 0), (1, .42, 0), (-1, .42, 0), (-.88, -.30, .42), (.88, -.30, .42), (.88, .30, .42), (-.88, .30, .42)]; o = mesh(v, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], g, sharp=20); bevel(o, .05, 4)
            if st:
                im = label([('FRONTIER ASSAY', 120, '#6a4208', 'rye'), ('999 FINE', 100, '#6a4208', 'fell')], 1200, 420, '#e8b440', '#6a4208', '#8a5a10', 'cift', .15); decal(im, 1.45, .46, (0, 0, .424), (-90, 0, 0), rough=.25, metal_=.95)
    bar((0, -.46, 0)); bar((0, .46, 0)); bar((.04, -.02, .43), -7)


def coin(im, m, r=1.0, loc=(0, 0, 0), rot=(0, 0, 0), t=.12, col=.95):
    with Grp(loc, rot):
        lathe([(.001, 0), (r * .96, 0), (r, .02), (r, t - .02), (r * .96, t), (r * .90, t), (r * .88, t - .03), (.001, t - .03)], m, seg=96, sharp=40)
        for i in range(72):
            a = i * math.pi / 36; box(.012, .03, t * .8, m, (r * math.cos(a), r * math.sin(a), t / 2), (0, 0, math.degrees(a) + 90), bev=0)
        disc(im, r * .875, (0, 0, t - .026), rough=.3, metal_=col)


def coinface(bg, fg, big, top, art=None, sub=''):
    from PIL import ImageDraw, Image
    im = canvas(600, 600, bg, .8, 6); d = ImageDraw.Draw(im); d.ellipse([24, 24, 576, 576], outline=fg, width=6)
    f = font(58, 'kalin'); n = len(top)
    for i, ch in enumerate(top):
        a = -math.pi / 2 + (i - (n - 1) / 2) * min(.30, 4.6 / n); g = Image.new('RGBA', (90, 90), (0, 0, 0, 0)); ImageDraw.Draw(g).text((45, 45), ch, fill=fg, font=f, anchor='mm'); g = g.rotate(-math.degrees(a) - 90, resample=Image.BICUBIC); im.paste(g, (int(300 + 232 * math.cos(a) - 45), int(300 + 232 * math.sin(a) - 45)), g)
    if art:
        art(d)
    else:
        d.text((300, 305), big, fill=fg, font=font(230 if len(big) < 3 else 150, 'rye'), anchor='mm')
    if sub:
        d.text((300, 445), sub, fill=fg, font=font(64, 'serif'), anchor='mm')
    return im


@item('old_coin', el=16, rot=(62, 0, 0))
def f():
    m = metal('#b8924a', .32, '#3a2408', '#ecd090', dirt_a=.75)
    def art(d):
        k = '#4a300c'; d.rectangle([270, 170, 330, 440], fill=k); d.rectangle([190, 250, 410, 310], fill=k)
        for x, y in ((215, 195), (385, 195), (215, 380), (385, 380)):
            d.ellipse([x - 26, y - 26, x + 26, y + 26], outline=k, width=10)
    coin(coinface('#c49a50', '#4a300c', '', 'REX HISPANIARVM 1742', art), m, rot=(0, 0, 10)); coin(coinface('#b08a48', '#4a300c', '8', 'PHILIPPVS'), m, .92, (.55, .75, -.16), (0, 0, -20))


@item('cig_card', el=10, rot=(-6, 0, 10))
def f():
    from PIL import ImageDraw
    im = canvas(560, 860, '#e8dab4', .7, 4); d = ImageDraw.Draw(im); d.rectangle([34, 34, 526, 700], fill='#6a94a0', outline='#7a2418', width=12)
    d.ellipse([150, 120, 410, 380], fill='#e8c878'); d.polygon([(46, 688), (46, 540), (200, 430), (330, 540), (440, 470), (514, 540), (514, 688)], fill='#a86a3a')
    d.polygon([(110, 688), (140, 520), (230, 460), (330, 460), (420, 520), (450, 688)], fill='#3a2a22'); d.polygon([(240, 460), (280, 540), (320, 460)], fill='#e8dcc0'); d.rectangle([250, 380, 310, 470], fill='#c8946a'); d.ellipse([215, 260, 345, 420], fill='#d8a478')
    d.polygon([(225, 370), (335, 370), (320, 430), (240, 430)], fill='#4a2c18'); d.ellipse([140, 250, 420, 310], fill='#4a2e1c'); d.pieslice([205, 170, 355, 340], 180, 360, fill='#5a3a24'); d.rectangle([205, 250, 355, 272], fill='#a82a1c')
    f1, f2 = font(66, 'rye'), font(44, 'el'); d.text((280, 748), 'GUNSLINGERS', fill='#7a2418', font=f1, anchor='mm') if d.textlength('GUNSLINGERS', font=f1) < 520 else d.text((280, 748), 'GUNSLINGERS', fill='#7a2418', font=font(52, 'rye'), anchor='mm'); d.text((280, 808), 'No. 7 of 12', fill='#3a2010', font=f2, anchor='mm')
    im2 = label([('GOLDEN', 90, None, 'rye'), ('LEAF', 110, None, 'rye')], 560, 860, '#d8bc7a', '#5a2010', '#8a2a18')
    with Grp((.34, .10, -.05), (0, 16, 0)):
        decal(im2, 1.1, 1.68, thick=.018)
    decal(im, 1.1, 1.68, (0, -.02, 0), thick=.018, bend=lambda x, z: -.03 * (z / .84) ** 2)


# ------------------------------------------------ yadigârlar
@item('hl_spyglass', el=14, rot=(0, -34, 12))
def f():
    b = G(.2, '#d8a448'); l = leather('#4a1c16', rough=.4, wear='#8a4a34', coat=.3)
    with Grp((-1.3, 0, 0), (0, 90, 0)):
        lathe([(.001, .05), (.12, .04), (.17, 0), (.22, .02), (.22, .14), (.17, .20), (.17, .78), (.20, .80), (.20, .90), (.17, .92)], b, sharp=40)
        lathe([(.23, .86), (.25, .88), (.25, .98), (.23, 1.0), (.23, 1.55), (.26, 1.57), (.26, 1.67), (.24, 1.69)], b, sharp=40)
        lathe([(.30, 1.62), (.33, 1.64), (.33, 1.72), (.305, 1.74), (.305, 2.40), (.35, 2.43), (.36, 2.60), (.32, 2.62), (.30, 2.56), (.001, 2.55)], b, sharp=40); lathe([(.318, 1.78), (.322, 1.80), (.322, 2.34), (.318, 2.36)], l, sharp=40)
        for z in (1.78, 2.36):
            tor(.322, .018, b, (0, 0, z))
        sph(.29, plain('#1a3a5a', .03, '#3a2a5a', 1, 0, coat=1, ao=0), (0, 0, 2.56), (1, 1, .16))
    for i, x in enumerate((.72, .86, 1.0)):
        pass


@item('hl_ring', el=24, rot=(0, 0, 24))
def f():
    g = G(.12, '#ecb84c'); lathe([(.74, -.15), (.80, -.17), (.88, -.10), (.90, 0), (.88, .10), (.80, .17), (.74, .15), (.72, 0), (.74, -.15)], g, sm=4, rot=(90, 0, 0), sharp=180, seg=110)
    o = lathe([(.30, -.30), (.52, -.12), (.66, .06), (.68, .14), (.64, .20), (.001, .20)], g, loc=(0, 0, .86), scale=(1, .80, 1), sharp=40, sq=1.2)
    for q in (-1, 1):
        for i in range(3):
            tube([(q * (.60 - i * .04), -.20 + i * .10, .74 - i * .02), (q * .80, -.12 + i * .08, .40), (q * .88, -.06 + i * .05, .02)], .045, g, sm=6, radii=[1, .8, .2])
    with Grp((0, 0, 1.085), (0, 0, 0)):
        crest(g, plain('#a01420', .12, '#5a0810', coat=1), .98)


@item('hl_compass', el=40)
def f():
    s = S(.18); lathe([(.001, 0), (.92, 0), (1.0, .05), (1.0, .24), (.96, .28), (.90, .28), (.88, .20), (.001, .19)], s, sharp=40); tor(1.0, .020, s, (0, 0, .14))
    disc(dial(False, '#f0e8d4', True), .885, (0, 0, .205), rough=.5)
    with Grp((0, 0, .26), (0, 0, 32)):
        poly([(0, .70), (.085, 0), (-.085, 0)], .025, plain('#b01a16', .2, coat=.8), .006, flat=True); poly([(0, -.70), (.085, 0), (-.085, 0)], .025, plain('#28486a', .2, coat=.8), .006, flat=True); cyl(.06, .05, G(.15), (0, 0, -.01))
    with Grp((0, 1.0, .20), (78, 0, 0)):   # açık kapak
        with Grp((0, .98, 0)):
            lathe([(.001, .10), (.60, .07), (.92, .02), (1.0, -.02), (.98, -.06), (.90, -.03), (.001, .02)], s, sm=0, sharp=50)
            with Grp((0, 0, .115), (0, 0, 0)):
                e = plain('#1c3a6a', .15, '#0e1e3a', coat=1); lathe([(.001, .02), (.62, .015), (.64, 0)], e); 
                for k in range(8):
                    with Grp((0, 0, .035), (0, 0, k * 45)):
                        poly([(0, .54 if k % 2 == 0 else .34), (.085, .08), (0, 0), (-.085, .08)], .03, G(.15), .008, flat=True)
    cyl(.05, .30, s, (-.15, 1.0, .20), (0, 90, 0)); tor(.15, .03, s, (0, -1.12, .14)); cyl(.07, .10, s, (0, -1.05, .14), (90, 0, 0))


@item('hl_derringer', el=8, rot=(0, -8, 16))
def f():
    m = metal('#c8ccd0', .16, '#4a4038', '#ffffff', dirt_a=.35); g = G(.18); mo = N('sedef'); n = mo.noise(3, 5, .6, dist=2); mo.set(Base_Color=mo.mixc(.6, mo.ramp(n, (.3, '#c8b8cc'), (.45, '#f4ece0'), (.6, '#cfe0dc'), (.75, '#f0dcd0')), mo.ao(), 'MULTIPLY'), Roughness=.12, Coat_Weight=1)
    from i_silah import rbarrel
    for z in (.10, .36):
        rbarrel(1.30, .125, m, (-.10, 0, z), .115)
    box(1.26, .10, .14, m, (.54, 0, .23), bev=.02); poly('M-40 -34 L10 -34 L10 14 L-6 24 L-24 24 L-44 4 L-50 -18Z', .28, m, .05, (.0, 0, 0), s=.0135)
    poly('M-42 -24 C-60 -20 -70 -4 -74 14 C-80 34 -78 52 -64 58 C-46 64 -36 50 -34 34 C-32 20 -28 14 -22 8Z', .30, mo.m, .10, (0, 0, 0), s=.0135, seg=6)
    poly('M0 0 C2 -8 -2 -16 -12 -20 L-22 -16 C-20 -10 -14 -8 -12 0 L-10 8 L0 6Z', .11, m, .02, (-.50, 0, .42), s=.0145); poly('M0 0 L10 4 L6 26 L-4 22Z', .08, g, .02, (-.02, 0, -.22), s=.0135)
    sph(.03, g, (1.10, 0, .52), seg=14); cyl(.055, .32, g, (-.06, .16, .52), (90, 0, 0), bev=.015); screw(g, DK(), .045, (-.80, -.145, -.34)); screw(g, DK(), .04, (-.22, -.145, -.05))
    for x, z, s in ((-.30, .20, 1.0), (-.36, -.12, .7)):
        tube([(x - .12 * s, -.143, z), (x, -.145, z + .10 * s), (x + .11 * s, -.143, z), (x, -.145, z - .09 * s), (x - .04 * s, -.143, z)], .009, g, sm=8, sec=6)
    for i in range(3):
        x = .30 + i * .32; tube([(x - .13, -.124, .36), (x, -.125, .43), (x + .13, -.124, .36), (x, -.125, .30), (x - .13, -.124, .36)], .008, g, sm=8, sec=6)


@item('hl_deed', el=10, rot=(-10, -6, 8))
def f():
    from i_alet import sheet, seal_wax
    def art(d, w, h):
        for i in range(5):
            d.line([90, 360 + i * 42, w - 90, 360 + i * 42], fill='#6a5438', width=6)
        d.line(catmull([(110, 690), (180, 640), (230, 700), (300, 645), (360, 690)], 10), fill='#1c1a3a', width=7)
    im = label([('Ashcombe', 130, '#5a1410', 'el'), ('ESTATE DEED', 78, None, 'kalin'), ('-', 16), ('1849', 70, None, 'serif'), (' ', 380)], 640, 800, '#ecdcae', '#3a2410', '#a8761a', 'cift', .95, 9, art)
    sheet(im, 1.45, 1.8, .16); rb = cloth('#5a1014', weave=40, sheen=.7)
    for q in (-1, 1):
        poly([(.36 + q * .02, -.64), (.36 + q * .22 - .07, -1.12), (.36 + q * .22, -1.03), (.36 + q * .22 + .08, -1.10), (.36 + q * .12, -.60)], .018, rb, .004, (0, -.08, 0))
    seal_wax((.36, -.12, -.58), .25)


@item('hl_locket', el=10)
def f():
    g = G(.16, '#ecb84c'); chain([(-.10, 0, 1.30), (-.62, .05, 1.55), (-1.05, .05, 1.20), (-1.12, .02, .65)], g, .075, .019); chain([(.10, 0, 1.30), (.62, .05, 1.60), (1.0, .05, 1.35)], g, .075, .019)
    from PIL import ImageDraw
    im = canvas(500, 600, '#c8a880', .9, 3); d = ImageDraw.Draw(im); d.ellipse([150, 90, 350, 330], fill='#4a2c1c'); d.ellipse([180, 130, 320, 320], fill='#e8c8a4'); d.polygon([(60, 600), (110, 420), (210, 360), (290, 360), (390, 420), (440, 600)], fill='#5a3a4a'); d.rectangle([222, 300, 278, 390], fill='#dcb894'); d.ellipse([150, 100, 220, 300], fill='#4a2c1c'); d.ellipse([280, 100, 350, 300], fill='#4a2c1c'); d.pieslice([160, 90, 340, 240], 180, 360, fill='#4a2c1c')
    for x in (225, 275):
        d.ellipse([x - 8, 210, x + 8, 222], fill='#3a2014')
    d.line([236, 276, 264, 276], fill='#a04a40', width=7)
    with Grp((0, 0, 0), (90, 0, 0)):
        with Grp((0, 0, 0), (0, 0, 0), (.80, 1.0, 1)):
            lathe([(.001, -.12), (.80, -.10), (1.0, 0), (.98, .08), (.90, .10), (.84, .04), (.001, .04)], g, sharp=40)
            v = [(0, 0, .05)] + [(.85 * math.cos(i * math.pi / 36), .85 * math.sin(i * math.pi / 36), .05) for i in range(72)]; mesh(v, [(0, i + 1, (i + 1) % 72 + 1) for i in range(72)], image(im, .5), uv=[(p[0] / 1.7 + .5, p[1] / 1.7 + .5) for p in v])
            for i in range(40):
                a = i * math.pi / 20; sph(.040, g, (.94 * math.cos(a), .94 * math.sin(a), .095), seg=12)
        with Grp((-.80, 0, .02), (0, 0, 0)):
            with Grp((0, 0, 0), (0, -112, 0)):
                with Grp((.80, 0, 0), (0, 0, 0), (.80, 1.0, 1)):
                    lathe([(.001, -.04), (.84, -.04), (.90, -.10), (.98, -.08), (1.0, 0), (.80, .10), (.001, .14)], g, sharp=40)
    cyl(.09, .14, g, (0, 0, .98)); tor(.13, .032, g, (0, 0, 1.22), (90, 0, 0))


@item('hl_musicbox', el=26, rot=(0, 0, 26))
def f():
    w = wood('#7a4422', '#2e140a', 'x', 1.1, .25, '#a8744a', coat=.6); g = G(.2); v = cloth('#6a1420', weave=70, sheen=.8)
    box(1.9, 1.25, .75, w, (0, 0, .375), bev=.04); box(2.0, 1.35, .10, w, (0, 0, .05), bev=.03); box(1.66, 1.02, .06, v, (0, 0, .745), bev=.01)
    with Grp((0, .62, .76), (-72, 0, 0)):
        with Grp((0, -.62, .0)):
            box(1.9, 1.25, .16, w, (0, 0, .10), bev=.04); box(1.62, .98, .02, v, (0, 0, .015), bev=.004)
    with Grp((-.12, -.05, .86), (0, 90, 0)):     # silindir + tarak
        cyl(.17, .95, g, (0, 0, -.55)); R = random.Random(3)
        for i in range(120):
            a = R.uniform(0, 6.28); sph(.014, steel(), (.175 * math.cos(a), .175 * math.sin(a), R.uniform(-.5, .36)), seg=8)
    for i in range(18):
        box(.035, .26, .018, steel(.2), (-.62 + i * .052, -.34, .86), bev=.002)
    box(1.0, .10, .05, g, (-.16, -.48, .85), bev=.01); lathe([(.001, .02), (.17, .0), (.17, .05), (.12, .08)], g, loc=(.58, .10, .78)); 
    k = plain('#efe6d6', .3, coat=.6); lathe([(.12, 0), (.10, .06), (.045, .20), (.04, .30), (.001, .31)], k, sm=4, loc=(.58, .10, .86), sharp=180); sph(.05, k, (.58, .10, 1.21)); tube([(.55, .08, 1.12), (.46, .05, 1.24), (.52, .06, 1.38)], .016, k); tube([(.61, .08, 1.12), (.72, .05, 1.22), (.66, .06, 1.36)], .016, k)
    with Grp((0, -.632, .40), (90, 0, 0)):
        crest(g, plain('#8a1420', .2, coat=1), .55)
    for x in (-.60, .60):
        for s in (-1, 1):
            tube([(x - s * .16, -.632, .40), (x - s * .06, -.64, .52), (x + s * .06, -.64, .42), (x + s * .16, -.632, .52)], .013, g, sm=8, sec=6)
    tube([(.96, 0, .38), (1.14, 0, .38), (1.14, 0, .58), (1.24, 0, .58)], .024, g, sm=0); sph(.045, w, (1.27, 0, .58))


@item('hl_brooch', el=10, rot=(-6, 0, 0))
def f():
    g = G(.15, '#ecb84c'); k = N('yakut'); k.set(Base_Color=(.55, .004, .02), Roughness=0, Transmission_Weight=.45, IOR=1.77, Emission_Color=(.8, .01, .03), Emission_Strength=.10, Coat_Weight=1); d = N('elmas'); d.set(Base_Color=(1, 1, 1), Roughness=0, Transmission_Weight=.8, IOR=2.3, Emission_Color=(1, 1, 1), Emission_Strength=.1)
    p = plain('#f2e8da', .14, coat=1, sss=.4)
    with Grp((0, 0, 0), (90, 0, 0)):
        with Grp((0, 0, 0), (0, 0, 0), (1.15, .95, 1)):
            lathe([(.50, .10), (.56, .16), (.62, .10), (.66, .0), (.40, -.04)], g, sharp=60); sph(.50, k.m, (0, 0, .10), (1, 1, .42), seg=14)
            for i in range(20):
                a = i * math.pi / 10; sph(.052, d.m, (.70 * math.cos(a), .70 * math.sin(a), .05), (1, 1, .7), seg=8); tor(.056, .012, g, (.70 * math.cos(a), .70 * math.sin(a), .03), sec=6, seg=16)
            for i in range(12):
                with Grp((0, 0, 0), (0, 0, i * 30 + 15)):
                    tube([(.76, -.10, 0), (.98, -.16, .02), (1.08, 0, .02), (.98, .16, .02), (.76, .10, 0)], .030, g, sm=8); 
                    if i % 3 == 1:
                        sph(.095, p, (1.02, 0, .05), seg=20)
                    else:
                        sph(.040, g, (.94, 0, .03), seg=12)


@item('hl_cufflinks', el=18)
def f():
    g = G(.14, '#ecb84c'); r = plain('#8a1420', .14, '#4a0810', coat=1)
    def one(loc, rot):
        with Grp(loc, rot):
            lathe([(.001, 0), (.52, 0), (.60, .04), (.60, .12), (.55, .16), (.50, .13), (.001, .13)], g, sharp=40)
            for i in range(28):
                a = i * math.pi / 14; sph(.026, g, (.555 * math.cos(a), .555 * math.sin(a), .155), seg=10)
            with Grp((0, 0, .15)):
                crest(g, r, .88)
            tube([(0, 0, 0), (0, 0, -.42)], .05, g, sm=0); lathe([(.001, 0), (.16, .02), (.18, .08), (.16, .14), (.001, .16)], g, scale=(1.9, .75, 1), loc=(0, 0, -.55))
    one((-.52, -.30, .10), (66, 0, -16)); one((.62, .25, .28), (52, 0, 24))


@item('tale_horse', el=12, rot=(0, 0, 14))
def f():
    w = wood('#b07c44', '#6a3f1c', 'x', 1.0, .55, '#d8ac74'); dk = wood('#5a341a', '#2a1408', 'x', 1.2, .6)
    d = 'M-52 -34 C-60 -30 -64 -24 -62 -16 C-56 -12 -48 -14 -42 -18 C-38 -8 -38 0 -34 8 L-38 34 L-36 58 L-22 58 L-20 34 L-14 20 C0 24 16 24 28 18 L34 36 L32 58 L46 58 L50 32 L48 8 C52 -4 46 -14 36 -16 C18 -20 0 -14 -14 -20 C-18 -34 -22 -44 -30 -48 L-34 -58 L-40 -48 C-46 -46 -50 -40 -52 -34Z'
    o = poly(d, .46, w, .13, s=.0150, seg=5)
    o2 = poly('M-22 20 L-12 22 L-10 40 L-8 58 L-20 58 L-24 38Z M20 22 L32 18 L26 40 L24 58 L12 58 L14 38Z'.split(' M')[0], .20, w, .05, (0, .16, 0), s=.0150); poly('M20 22 L32 18 L26 40 L24 58 L12 58 L14 38Z', .20, w, .05, (0, .16, 0), s=.0150)
    for i in range(9):
        t = i / 8; x, z = -.50 + .34 * t, .80 - .56 * t; tube([(x, 0, z), (x + .10, -.04, z + .02), (x + .16, -.06, z - .12)], .055, dk, sm=6, radii=[1, .9, .2])
    tube([(.72, 0, .12), (.92, 0, .02), (.98, 0, -.30), (.92, 0, -.62)], .085, dk, sm=8, radii=[.8, 1, .8, .1])
    sph(.034, plain('#120804', .2, coat=1), (-.62, -.215, .52), seg=16)
    gl = plain('#e8c878', .3, '#c89a48', coat=.6); tor(.125, .014, gl, (.60, -.02, -.52), (0, 14, 0), scale=(1, 1.3, 1)); th = cloth('#8a2a1e', weave=40); tor(.135, .016, th, (.60, -.02, -.46), (0, 8, 0), scale=(1, 1.4, 1))
    box(1.75, .72, .10, dk, (-.02, .04, -.92), bev=.03)


# ------------------------------------------------ yol hatıraları (fe_)
@item('fe_pilot_glass', el=14, rot=(0, -30, 10))
def f():
    b = metal('#a8843c', .4, '#2e6a52', '#e0c078', dirt_a=.85, dscale=4)
    with Grp((-1.1, 0, 0), (0, 90, 0)):
        lathe([(.001, .04), (.14, .03), (.19, 0), (.24, .03), (.24, .16), (.18, .22), (.18, .92), (.24, .94), (.24, 1.04), (.27, 1.06), (.28, 1.98), (.34, 2.02), (.34, 2.18), (.30, 2.20), (.28, 2.14), (.001, 2.13)], b, sharp=40); sph(.27, plain('#1a3a4a', .05, coat=1, ao=0), (0, 0, 2.13), (1, 1, .16)); lathe([(.292, 1.14), (.300, 1.16), (.300, 1.90), (.292, 1.92)], cloth('#c8b48a', weave=26))


@item('fe_sea_token', el=16, rot=(62, 0, 0))
def f():
    i = IV(); coin(coinface('#efe2c4', '#4a2c18', '3', 'HOLD  TALLY', sub=''), i, col=0, rot=(0, 0, 8)); 


def bell(m, s=1.0, clapper=True):
    lathe([(.001, 1.30), (.12, 1.29), (.30, 1.22), (.42, 1.04), (.47, .70), (.56, .34), (.76, .06), (.84, 0), (.82, -.05), (.76, -.02), (.52, .32), (.42, .70), (.36, 1.02), (.001, 1.16)], m, sm=4, sharp=60)
    for z, r in ((.26, .605), (.18, .655), (1.06, .425)):
        tor(r, .020, m, (0, 0, z))


@item('fe_brass_bell', el=10)
def f():
    m = metal('#b8883a', .3, '#2a5a48', '#f0cc80', dirt_a=.7, dscale=2.5); bell(m); tor(.17, .05, m, (0, 0, 1.44), (90, 0, 0)); c = cloth('#d8c8a0', weave=22, bump=.8); blob(.20, c, (0, 0, -.10), (1, 1, 1.1), .1, 3, 2); tor(.13, .03, rope_mat(), (0, 0, .05)); twist(fine([(0, 0, -.28), (.06, -.04, -.46), (-.02, -.02, -.70)], 14), .034, rope_mat())


@item('fe_reef_chart', el=12, rot=(-14, 6, -6))
def f():
    from PIL import ImageDraw
    from i_alet import rolled
    im = canvas(900, 640, '#d0c8a4', 1.0, 7); d = ImageDraw.Draw(im); R = random.Random(5); d.rectangle([24, 24, 876, 616], outline='#2a4a5a', width=6)
    for i in range(7):
        d.line(catmull([(60 + i * 20, 120 + i * 62), (300, 90 + i * 70), (560, 150 + i * 60), (850, 110 + i * 66)], 10), fill='#6a94a4', width=4)
    for i in range(34):
        x, y = R.uniform(260, 660), R.uniform(80, 560); 
        if abs(y - 320 - 60 * math.sin(x / 90)) > 60:
            d.polygon([(x, y - 14), (x + 14, y + 12), (x - 14, y + 12)], fill='#5a3a24')
    P = catmull([(200, 330), (330, 300), (450, 260), (560, 330), (700, 350)], 10); [d.line([P[i], P[i + 1]], fill='#a81a10', width=9) for i in range(0, len(P) - 1, 2)]
    d.text((450, 575), 'THE SHOALS', fill='#2a3a44', font=font(62, 'fell'), anchor='mm'); rolled(im, 1.9, 1.25)


@item('fe_widow_pin', el=12, rot=(0, 28, 0))
def f():
    j = plain('#0c0a0c', .06, '#1a161a', coat=1, spec=.8); s = S(.25); tube([(0, .05, -1.5), (0, .05, 1.1)], .026, s, sm=0, radii=[.2, 1]); 
    with Grp((0, 0, .82), (90, 0, 0)):
        sph(.36, j, scale=(1, 1.25, .5), seg=12); tor(.40, .035, s, scale=(1, 1.25, 1)); [sph(.075, j, (.52 * math.cos(a), .64 * math.sin(a), 0), seg=10) for a in np.linspace(0, 6.283, 14, endpoint=False)]
    tube([(-.22, .10, .40), (-.26, .10, -.60), (-.12, .10, -.78), (.0, .10, -.55)], .022, S(.3), sm=8); lathe([(.05, 0), (.06, .10), (.03, .14)], s, loc=(0, .05, -1.42))


@item('fe_pearl_button', el=20, rot=(56, 0, 14))
def f():
    mo = N('sedef'); n = mo.noise(2.4, 5, .6, dist=2.5); mo.set(Base_Color=mo.mixc(.6, mo.ramp(n, (.28, '#b8a8c4'), (.42, '#f4ece0'), (.55, '#b8dcd4'), (.66, '#f6e4d4'), (.8, '#d8c0d4')), mo.ao(), 'MULTIPLY'), Roughness=.1, Coat_Weight=1)
    o = lathe([(.001, 0), (.80, 0), (.96, .06), (1.0, .14), (.96, .22), (.84, .24), (.70, .17), (.001, .14)], mo.m, sm=4, sharp=180); T = [cyl(.10, .6, mo.m, (x, y, -.2)) for x in (-.18, .18) for y in (-.18, .18)]; cut(o, *T)
    th = cloth('#28406a', weave=30); [tube([(-.18, s, .10), (-.10, s, .21), (.10, s, .21), (.18, s, .10)], .045, th, sm=6) for s in (-.18, .18)]; tor(1.0, .020, G(.2), (0, 0, .13))


@item('fe_ore_dial', el=18)
def f():
    b = B_(.28); w = wood('#5a3018', '#28120a', 'x', 1.1, .3, coat=.4); box(1.5, .62, .12, w, (0, 0, .06), bev=.03); lathe([(.20, .12), (.10, .20), (.05, .34), (.045, 1.45), (.07, 1.50), (.03, 1.62), (.001, 1.66)], b, sm=0, sharp=50)
    with Grp((0, 0, 1.40), (0, 9, 0)):
        tube([(-.82, 0, 0), (-.4, 0, .06), (0, 0, .02), (.4, 0, .06), (.82, 0, 0)], .035, b, radii=[.6, 1, 1.4, 1, .6]); 
    for q, z in ((-1, 1.54), (1, 1.28)):
        x = q * .81; [tube([(x, 0, z - .01), (x + .30 * math.cos(a), .30 * math.sin(a), z - .74)], .008, b, sm=0, sec=6) for a in (0.5, 2.6, 4.7)]
        lathe([(.001, -.14), (.18, -.12), (.31, 0), (.33, .01), (.30, .01), (.17, -.10), (.001, -.11)], b, loc=(x, 0, z - .74), sharp=50)
    blob(.14, metal('#e8b040', .25, '#8a5208'), (.80, 0, .50), (1.2, 1, .7), .3, 2, 3, 4); cyl(.085, .14, b, (-.80, 0, .69)); blob(.07, plain('#4a4e54', .5), (-.80, 0, .64), (1.4, 1.4, .5), .2, 2, 3, 3)


@item('fe_copper_tag', el=14, rot=(-8, -10, 8))
def f():
    m = metal('#b06a3c', .32, '#2a5a48', '#f0b080', dirt_a=.6, dscale=2.5); d = [[(-.60, -.85), (.60, -.85), (.70, -.75), (.70, .55), (.45, .85), (-.45, .85), (-.70, .55), (-.70, -.75)], [(.12 * math.cos(a), .60 + .12 * math.sin(a)) for a in np.linspace(0, 6.283, 24, endpoint=False)]]
    poly(d, .09, m, .02); im = label([('SHIFT', 110, '#3a1a08', 'fell'), ('17', 330, '#3a1a08', 'rye')], 560, 560, '#b87448', '#3a1a08', '#5a2a10', 'cift', .7); decal(im, 1.1, 1.05, (0, -.050, -.22), rough=.35, metal_=.85); chain([(0, -.03, .60), (.20, -.10, .95), (.65, -.05, 1.10), (.95, 0, .78)], steel(.3), .10, .025)


@item('fe_opal', el=16)
def f():
    k = N('opal'); vo = k.n('TexVoronoi'); vo.inputs['Scale'].default_value = 4.2; k.l(k.co(), vo.inputs['Vector']); n = k.noise(2.4, 5, .6, dist=1.5); hs = k.ramp(n, (.25, '#1a5ac8'), (.38, '#20b88a'), (.48, '#e8a020'), (.58, '#e83a18'), (.70, '#d81a6a'), (.82, '#3a6ae0')); c = k.mixc(.35, hs, vo.outputs[1], 'OVERLAY')
    k.set(Base_Color=k.mixc(.25, c, '#f0c8a0'), Roughness=.06, Coat_Weight=1, Emission_Color=c, Emission_Strength=.22, Subsurface_Weight=.2, Subsurface_Scale=.1); sph(.92, k.m, (0, 0, .62), (1.05, .72, .80), seg=64)
    v = cloth('#1c1a2a', weave=60, sheen=.9); o = blob(1.1, v, (0, .05, -.02), (1.25, .95, .22), .16, 2.2, 5)


@item('fe_lamp_hook', el=10)
def f():
    m = metal('#3a3634', .5, '#5a2e16', '#9a948c', dirt_a=.65); b = B_(.3); tube([(0, 0, 1.35), (0, 0, .75), (0, 0, .45), (.38, 0, .20), (.62, 0, -.20), (.44, 0, -.68), (-.02, 0, -.84), (-.44, 0, -.62), (-.52, 0, -.28)], .095, m, sm=10, radii=[.9, 1, 1.1, 1.05, 1.1, 1.05, .9, .6, .25])
    tor(.22, .06, m, (0, 0, 1.55), (90, 0, 0)); [tor(.12, .022, m, (0, 0, .60 + i * .08), (12, 0, 0)) for i in range(5)]; tube([(-.48, 0, -.42), (-.66, 0, -.22), (-.56, 0, -.04), (-.44, 0, -.12)], .045, m, sm=8, radii=[1, .9, .7, .4])
    im = label([('bring me up', 130, '#e8d09a', 'el')], 900, 220, '#3a3230', '#e8d09a', '#c8a050', 'cift', .3)
    poly('M-30 -14 L30 -14 L36 0 L30 14 L-30 14 L-36 0Z', .05, b, .012, (0, -.10, 1.02), s=.0125); decal(im, .72, .22, (0, -.128, 1.02))


@item('fe_pine_knife', el=8, rot=(0, -28, 0))
def f():
    b = metal('#8a8478', .42, '#5a3218', '#dcd8d0', dirt_a=.75, dscale=4); poly([(0, .17), (.75, .20), (1.10, .10), (1.28, -.06), (1.0, -.16), (.5, -.19), (0, -.17)], .045, b, .018); poly([(-.03, -.22), (.05, -.22), (.05, .22), (-.03, .22)], .16, B_(.35), .02)
    from i_doga import HORN
    o = tube([(-.02, 0, 0), (-.45, 0, .03), (-.90, 0, -.03), (-1.22, 0, -.10)], .19, HORN('#c8a070', '#5a3a20'), sm=8, radii=[.95, 1.0, 1.1, .75], flat=.7); disp(o, .03, 5, 2); [cyl(.035, .02, B_(), (x, -.145, 0), (90, 0, 0), bev=.006) for x in (-.3, -.8)]
    r = plain('#c8761a', .12, '#7a3a08', coat=1, sss=.3); blob(.10, r, (.55, -.03, -.17), (1.6, .4, .7), .2, 2, 2, 4); blob(.06, r, (.84, -.03, -.13), (1.2, .4, 1), .2, 2, 4, 3)


@item('fe_tin_flute', el=14, rot=(0, -36, 8))
def f():
    m = metal('#a8acaa', .32, '#5a3a22', '#f0f2f2', dirt_a=.65, dscale=4); dk = DK()
    with Grp((-1.4, 0, 0), (0, 90, 0)):
        lathe([(.10, 0), (.135, .02), (.14, .30), (.13, .34), (.115, .36), (.105, 2.75), (.115, 2.78), (.10, 2.80), (.001, 2.78)], m, sharp=40)
        for z in (.34, .60, 2.70):
            tor(.125, .018, B_(.3), (0, 0, z))
    box(.16, .10, .05, dk, (-1.20, -.10, .08), (45, 0, 0), bev=.01)
    for i in range(7):
        x = -.45 + i * .245; cyl(.040, .012, dk, (x, -.082, .076), (46, 0, 0), bev=.002, seg=20); tor(.044, .008, m, (x, -.084, .078), (46, 0, 0), sec=6, seg=20)


@item('fe_survey_chain', el=26)
def f():
    m = metal('#7a7672', .45, '#6a3418', '#c8c4be', dirt_a=.75, dscale=4); P = []
    for i in range(70):
        a = i * .30; r = .62 + .14 * math.sin(i * .7) + .006 * i; P.append((r * math.cos(a), r * .72 * math.sin(a), .10 + .011 * i))
    chain(P, m, .15, .030); b = B_(.3)
    for q, (x, y) in ((1, (.95, -.62)), (-1, (-1.0, -.5))):
        with Grp((x, y, .14), (0, 0, q * 40)):
            tor(.20, .045, b, scale=(1.35, .8, 1)); tube([(-.26, 0, 0), (-.40, 0, .05)], .035, b, sm=0)
    im = coinface('#c8a050', '#3a2008', '50', ''); coin(im, b, .20, (.05, -.78, .52), (58, 0, 0), .04)


@item('fe_boundary_seal', el=14)
def f():
    b = B_(.28); w = wood('#5e2e16', '#24100a', 'z', 1.1, .25, coat=.6); lathe([(.001, 2.0), (.18, 1.97), (.30, 1.78), (.28, 1.52), (.15, 1.30), (.13, 1.10), (.20, .98), (.22, .86)], w, sm=5, sharp=180); lathe([(.24, .92), (.26, .86), (.26, .74), (.22, .70), (.24, .62), (.52, .50), (.58, .44), (.58, .26), (.54, .22), (.001, .22)], b, sharp=40)
    r = plain('#8a1410', .25, '#4a0a08', coat=.8); 
    with Grp((.80, -.42, .02), (0, 0, 0)):
        o = blob(.46, r, (0, 0, .05), (1, 1, .20), .10, 2, 4); tor(.29, .022, r, (0, 0, .13)); poly('M-3 -22 H3 V-3 H20 V3 H3 V22 H-3 V3 H-20 V-3 H-3Z', .05, r, .01, (0, 0, .13), s=.010, flat=True)


@item('fe_ivory_rook', el=14)
def f():
    i = IV('#ecdcb8'); lathe([(.001, 0), (.52, 0), (.56, .05), (.56, .16), (.46, .24), (.48, .30), (.40, .38), (.29, .62), (.26, 1.05), (.30, 1.22), (.42, 1.28), (.42, 1.36), (.38, 1.40), (.42, 1.44), (.44, 1.80), (.34, 1.80), (.33, 1.58), (.001, 1.56)], i, sharp=50); o = i
    for k in range(6):
        with Grp((0, 0, 0), (0, 0, k * 60)):
            grid(lambda u, v: ((.345 + .095 * v) * math.cos(D(38 * (u - .5))), (.345 + .095 * v) * math.sin(D(38 * (u - .5))), 1.98), 8, 2, i); [grid(lambda u, v, q=q: (q * math.cos(D(38 * (u - .5))), q * math.sin(D(38 * (u - .5))), 1.78 + .20 * v), 8, 2, i) for q in (.345, .44)]; [mesh([(.345 * math.cos(D(s)), .345 * math.sin(D(s)), 1.78), (.44 * math.cos(D(s)), .44 * math.sin(D(s)), 1.78), (.44 * math.cos(D(s)), .44 * math.sin(D(s)), 1.98), (.345 * math.cos(D(s)), .345 * math.sin(D(s)), 1.98)], [(0, 1, 2, 3)], i) for s in (-19, 19)]
    ck = plain('#b8854e', .85, '#7a4e26', 9, .5, 26); cyl(.13, .20, ck, (.72, -.42, .10), (90, 20, 0), bev=.02); tor(.52, .014, plain('#8a6a3a', .8), (0, 0, .11))


@item('fe_rail_key', el=8, rot=(0, 40, 0))
def f():
    m = metal('#5a5450', .5, '#6a3216', '#b8b2aa', dirt_a=.7, dscale=3); poly([[(.38 * math.cos(a), 1.10 + .38 * math.sin(a)) for a in np.linspace(0, 6.283, 40, endpoint=False)], [(.20 * math.cos(a), 1.14 + .20 * math.sin(a)) for a in np.linspace(0, 6.283, 30, endpoint=False)]], .13, m, .035); lathe([(.09, -1.2), (.10, -1.18), (.10, .60), (.15, .64), (.15, .74), (.10, .78)], m, sharp=40); poly([(0, -.62), (.46, -.62), (.46, -.84), (.34, -.84), (.34, -.92), (.46, -.92), (.46, -1.14), (0, -1.14)], .11, m, .02); tor(.13, .03, m, (0, 0, -.42))
    im = label([('R.R.', 220, '#2a1a10', 'rye')], 400, 260, '#7a6a5c', '#2a1a10', '#2a1a10', None, .6); decal(im, .30, .16, (0, -.072, .80), rough=.4, metal_=.7); im2 = coinface('#b8904a', '#3a2008', '12', ''); chain([(0, 0, 1.40), (.22, -.05, 1.62), (.55, -.05, 1.60)], B_(), .08, .02); coin(im2, B_(), .24, (.74, -.02, 1.44), (90, 0, 0), .04)


@item('fe_silver_comb', el=10, rot=(0, -14, 0))
def f():
    s = metal('#d0d0d0', .2, '#2a2624', '#ffffff', dirt_a=.55); poly('M-70 10 C-72 -20 -46 -40 0 -42 C46 -40 72 -20 70 10 L66 16 L-66 16Z', .10, s, .025, (0, 0, .25), s=.0150)
    for i in range(25):
        x = -.96 + i * .08; tube([(x, 0, .05), (x, 0, -.55), (x * 1.0, 0, -.86)], .024, s, sm=0, sec=8, radii=[1.1, 1, .3])
    r = plain('#1a4a8a', .1, '#0c2448', coat=1); sph(.10, r, (0, -.06, .52), (1, .5, 1), seg=20); tor(.115, .018, s, (0, -.06, .52), (90, 0, 0))
    for q in (-1, 1):
        tube([(q * .16, -.058, .50), (q * .36, -.062, .68), (q * .56, -.058, .52), (q * .44, -.062, .36), (q * .32, -.058, .48)], .020, s, sm=8, sec=8); tube([(q * .56, -.058, .46), (q * .74, -.06, .50), (q * .84, -.058, .32), (q * .74, -.06, .22)], .018, s, sm=8, sec=8); sph(.035, r, (q * .62, -.06, .30), seg=12)


@item('fe_blue_ribbon', el=8)
def f():
    m = cloth('#2a4a8a', '#16284e', 70, .55, .3, .8); im = coinface('#d8c89a', '#1c2c54', '7', 'FIRST PRIZE', sub='')
    with Grp((0, 0, .42), (90, 0, 0)):
        for r0, r1, n, z in ((.30, .80, 44, 0), (.24, .62, 36, .07)):
            grid(lambda u, v: ((r0 + (r1 - r0) * v) * math.cos(6.283 * u), (r0 + (r1 - r0) * v) * math.sin(6.283 * u), z + .055 * math.sin(6.283 * u * n) * v + .03 * v), 360, 6, m, closed=True, thick=.008)
        cyl(.40, .05, G(.3), (0, 0, .12), bev=.02); disc(im, .375, (0, 0, .175), rough=.7)
    for q in (-1, 1):
        grid(lambda u, v: (q * (.13 + .22 * v) + (u - .5) * .34, .02 - .04 * math.sin(v * 6 + q), .10 - 1.25 * v + (abs(u - .5) * -.26 + .13) * (v > .97) + .06 * (u - .5) * q), 12, 40, m, thick=.010)


@item('fe_black_lens', el=12, rot=(-8, 0, 0))
def f():
    b = B_(.28)
    with Grp((0, 0, .35), (90, 0, 0)):
        lathe([(.72, -.08), (.82, -.10), (.88, -.04), (.88, .06), (.82, .12), (.76, .10), (.72, .04)], b, sharp=40); k = N('is'); n = k.noise(1.6, 5); k.set(Base_Color=k.ramp(n, (.3, '#07060a'), (.7, '#241c22')), Roughness=k.ramp(n, (.4, .03), (.7, .35)), Coat_Weight=.8); sph(.75, k.m, scale=(1, 1, .16), seg=64)
        [cyl(.035, .03, b, (.85 * math.cos(a), .85 * math.sin(a), .09), seg=16) for a in np.linspace(0, 6.283, 8, endpoint=False)]
    tube([(0, 0, -.52), (0, 0, -.72)], .07, b, sm=0); lathe([(.09, 0), (.12, -.05), (.10, -.35), (.13, -.75), (.09, -.86), (.001, -.88)], wood('#3a1c10', '#160a06', 'z', 1, .25, coat=.6), sm=5, loc=(0, 0, -.70), sharp=180)
    sph(.12, plain('#ff9a30', .8, '#ffd060', emit=5, ao=0), (.22, -.115, .55), (1, .12, 1)); tor(.135, .012, plain('#ffe0a0', .8, emit=9, ao=0), (.22, -.12, .55), (90, 0, 0))


@item('fe_dry_plate', el=10, rot=(-8, -8, 14))
def f():
    from PIL import ImageDraw
    im = canvas(760, 600, '#8a8478', .5, 5); d = ImageDraw.Draw(im); d.rectangle([0, 0, 760, 600], fill='#4a443c'); d.polygon([(0, 600), (0, 430), (180, 150), (300, 330), (420, 130), (620, 420), (760, 360), (760, 600)], fill='#b8b0a0'); d.polygon([(180, 150), (230, 230), (150, 230)], fill='#2a2622'); d.polygon([(420, 130), (470, 210), (380, 200)], fill='#2a2622'); d.ellipse([560, 70, 640, 150], fill='#161412'); [d.line([x, 600, x + 10, 520], fill='#e0d8c8', width=6) for x in range(20, 760, 46)]; d.rectangle([0, 0, 759, 599], outline='#1a1614', width=26)
    k = image(im, .08, coat=1); decal(im, 1.7, 1.34, (0, 0, 0), mat=k, thick=.05); g = glass('#d8e8e0'); box(1.78, .03, 1.42, g, (0, -.045, 0), bev=.008); w = wood('#5a3018', '#28120a', 'x', 1.2, .35)
    for z in (-.76, .76):
        box(1.98, .14, .12, w, (0, .01, z), bev=.02)
    for x in (-.94, .94):
        box(.12, .14, 1.46, w, (x, .01, 0), bev=.02)



@item('fe_deputy_star', el=8, rot=(-6, -10, 0))
def f():
    m = metal('#c8c4b8', .22, '#4a3828', '#ffffff', dirt_a=.6, dscale=2.5); P = []
    for i in range(10):
        a = math.pi / 2 + i * math.pi / 5; r = 1.0 if i % 2 == 0 else .44
        if i == 8:
            P += [(.70 * math.cos(a - .10), .70 * math.sin(a - .10)), (.74 * math.cos(a + .12), .74 * math.sin(a + .12))]
        else:
            P.append((r * math.cos(a), r * math.sin(a)))
    poly(P, .10, m, .03)
    for i in range(10):
        if i % 2 == 0 and i != 8:
            a = math.pi / 2 + i * math.pi / 5; sph(.10, m, (1.02 * math.cos(a), 0, 1.02 * math.sin(a)), seg=24)
    im = coinface('#c8c0b0', '#2a1c14', '', 'DEPUTY', lambda d: d.text((300, 330), 'MARSHAL', fill='#2a1c14', font=font(104, 'rye'), anchor='mm'), sub='No. 9'); cyl(.43, .03, m, (0, -.045, 0), (90, 0, 0)); disc(im, .40, (0, -.080, 0), (90, 0, 0), rough=.3, metal_=.8)


@item('fe_bail_receipt', el=10, rot=(-10, 6, -8))
def f():
    from i_alet import sheet
    def art(d, w, h):
        for i in range(4):
            d.line([80, 330 + i * 44, w - 80 - i * 30, 330 + i * 44], fill='#4a4a6a', width=6)
        d.ellipse([430, 470, 600, 640], fill='#2a2a48'); d.ellipse([470, 440, 560, 520], fill='#3a3a5a'); d.line(catmull([(90, 590), (150, 540), (200, 600), (270, 545), (330, 590)], 10), fill='#1c1a3a', width=8); d.rectangle([90, 640, 330, 700], outline='#a02a1c', width=8); d.text((210, 670), 'PAID', fill='#a02a1c', font=font(56, 'rye'), anchor='mm')
    im = label([('BAIL RECEIPT', 84, None, 'rye'), ('-', 14), ('$ 250', 110, None, 'daktilo'), (' ', 420)], 700, 760, '#dcd0ac', '#2a2018', '#6a5a3a', None, 1.0, 11, art); sheet(im, 1.65, 1.75, .20)


@item('fe_bone_die', el=30, rot=(0, 0, 34))
def f():
    i = IV('#e8d8b4'); dk = plain('#1a120c', .5, ao=0); box(1.3, 1.3, 1.3, i, bev=.17, seg=6)
    def pips(n, ax):
        L = {5: [(-1, -1), (1, -1), (0, 0), (-1, 1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)]}[n]
        for a, b in L:
            p = (a * .33, b * .33); q = {'x': (.645, p[0], p[1]), 'y': (p[0], -.645, p[1]), 'z': (p[0], p[1], .645)}[ax]; sph(.105, dk, q, {'x': (.22, 1, 1), 'y': (1, .22, 1), 'z': (1, 1, .22)}[ax], seg=24)
    pips(5, 'y'); pips(5, 'z'); pips(3, 'x')
    return dict(rot=(0, 0, -36))


@item('fe_red_chip', el=30)
def f():
    r = plain('#a81e18', .35, '#6e100c', coat=.4); i = IV(); im = coinface('#a8221a', '#f4e4c0', '$5', 'LAST NIGHT HOUSE')
    def chip(loc, rot):
        with Grp(loc, rot):
            cyl(.80, .15, r, bev=.035)
            for k in range(6):
                with Grp((0, 0, .075), (0, 0, k * 60)):
                    grid(lambda u, v: (.803 * math.cos(D(20 * (u - .5))), .803 * math.sin(D(20 * (u - .5))), -.05 + .10 * v), 8, 2, i, thick=.004); grid(lambda u, v: ((.62 + .16 * v) * math.cos(D(20 * (u - .5))), (.62 + .16 * v) * math.sin(D(20 * (u - .5))), .077), 8, 2, i, thick=.004)
            disc(im, .60, (0, 0, .153), rough=.4)
    chip((0, .10, 0), (0, 0, 10)); chip((.06, .08, .16), (0, 0, 44)); chip((-.02, .12, .32), (0, 0, 80)); chip((.42, -.86, .52), (60, 0, 14))


@item('fe_bronze_spur', el=20, rot=(0, 0, -30))
def f():
    m = metal('#a87840', .32, '#2a3a2a', '#e8c080', dirt_a=.6, dscale=2.5); s = S(.25)
    P = [(-.60, -1.05, 0), (-.62, -.4, 0), (-.50, .22, 0), (0, .55, 0), (.50, .22, 0), (.62, -.4, 0), (.60, -1.05, 0)]; tube(P, .085, m, sm=10, flat=1.8); [sph(.13, m, (x, -1.08, 0), (.6, 1, 1.2), seg=24) for x in (-.60, .60)]
    tube([(0, .52, 0), (0, .85, .04), (0, 1.10, -.02)], .08, m); [box(.035, .42, .16, m, (x, 1.30, -.05), (-8, 0, 0), bev=.012) for x in (-.07, .07)]
    im = coinface('#c8c4b8', '#3a3028', '', 'UNITED STATES', lambda d: d.regular_polygon((300, 310, 130), 5, fill='#3a3028'))
    with Grp((0, 1.42, -.06), (90, 0, 90)):
        coin(im, s, .34, (0, 0, -.03), t=.06)
    l = leather('#5a3018'); tube([(-.62, -1.10, 0), (-.40, -1.45, .10), (0, -1.58, .14), (.40, -1.45, .10), (.62, -1.10, 0)], .10, l, sm=8, flat=.28); tor(.10, .025, B_(), (.2, -1.56, .13), (60, 0, 20))


@item('fe_race_card', el=10, rot=(-8, -5, 8))
def f():
    from i_alet import sheet
    def art(d, w, h):
        d.polygon([(130, 420), (200, 340), (330, 330), (420, 290), (470, 250), (520, 270), (500, 320), (440, 360), (430, 400), (500, 450), (480, 470), (390, 420), (260, 410), (160, 480), (120, 470)], fill='#4a2414'); d.ellipse([300, 250, 360, 330], fill='#8a2a1c'); d.ellipse([335, 225, 370, 262], fill='#e0b890')
        for i, t in enumerate(('1  COPPER', '2  DUSTY', '3  BELLE')):
            d.text((130, 520 + i * 60), t, fill='#2a1a10', font=font(54, 'daktilo'))
        d.line([110, 552, 420, 540], fill='#a81a10', width=8); d.text((470, 520), '1!', fill='#a81a10', font=font(80, 'el'))
    im = label([('RACE DAY', 110, '#7a1c14', 'rye'), ('-', 14), ('Win Ticket', 60, None, 'el'), (' ', 480)], 640, 800, '#e4d4a0', '#3a2010', '#7a1c14', 'cift', .9, 6, art); sheet(im, 1.42, 1.78, .14)


@item('fe_med_case', el=30, rot=(0, 0, 20))
def f():
    l = leather('#2e1c14', rough=.45, wear='#7a4a30', coat=.2); v = cloth('#5a1a2a', weave=70, sheen=.8); s = steel(.18, '#c8ccce'); b = B_(.25); box(1.8, 1.05, .34, l, (0, 0, .17), bev=.06); box(1.62, .88, .06, v, (0, 0, .335), bev=.02)
    with Grp((0, .50, .34), (-66, 0, 0)):
        with Grp((0, -.50, 0)):
            box(1.8, 1.05, .20, l, (0, 0, .10), bev=.06); box(1.62, .88, .03, v, (0, 0, -.0), bev=.01)
    dk = cloth('#38101a', weave=70)
    for i, y in enumerate((-.28, -.06)):
        box(1.35, .12, .02, dk, (0, y, .37), bev=.008)
    with Grp((-.62, -.28, .41), (0, 0, 0)):
        tube([(0, 0, 0), (.62, 0, 0)], .035, s, sm=0); poly([(.60, -.04), (1.05, -.05), (1.24, .03), (.60, .045)], .02, s, .006, flat=True)
    with Grp((-.60, .22, .41)):
        for q in (-1, 1):
            tor(.09, .022, s, (.0, q * .10, 0)); tube([(.08, q * .08, 0), (.55, 0, 0), (1.05, -q * .05, 0)], .024, s, sm=6, radii=[1, 1, .4])
        cyl(.035, .03, b, (.55, 0, .01))
    [box(.16, .05, .12, b, (x, -.54, .30), bev=.015) for x in (-.5, .5)]


@item('fe_glass_eye', el=12)
def f():
    k = N('goz'); sp = k.n('SeparateXYZ'); k.l(k.co(), sp.inputs[0]); r = k.math('SQRT', k.math('ADD', k.math('POWER', sp.outputs[0], 2), k.math('POWER', sp.outputs[2], 2))); fr = k.noise(12, 3, .6, (1, 1, 1)); vn = k.noise(3, 7, .8, dist=2)
    c = k.ramp(k.math('ADD', r, k.math('MULTIPLY', k.math('SUBTRACT', fr, .5), .10)), (0, '#040404'), (.165, '#040404'), (.18, '#7ab0c0'), (.32, '#2a6a8a'), (.40, '#12303e'), (.43, '#f0ebe0'), (1.0, '#e8e0d2')); c = k.mixc(k.math('MULTIPLY', k.ramp(vn, (.60, 0.0), (.64, 1.0)), k.ramp(r, (.55, 0.0), (.85, .8))), c, '#b83a30')
    k.set(Base_Color=c, Roughness=.04, Coat_Weight=1, Subsurface_Weight=.1); sph(.95, k.m, seg=96, rot=(4, 0, -12)); v = cloth('#4a1420', weave=60, sheen=.9); blob(1.05, v, (0, .06, -.86), (1.25, 1.1, .28), .15, 2.4, 3); lathe([(.70, 0), (.80, .04), (.82, .10), (.76, .10)], B_(.25), loc=(0, 0, -.66))


@item('fe_ivory_pick', el=12, rot=(-6, 16, 0))
def f():
    i = IV('#ecdcb4'); P = catmull([(0, -1.0), (.42, -.42), (.74, .20), (.68, .60), (.30, .80), (-.30, .80), (-.68, .60), (-.74, .20), (-.42, -.42)], 10, True); poly(P, .14, i, .06, seg=5); dk = plain('#5a3414', .7, ao=0)
    P = [(-.42, .26), (-.18, .44), (.02, .30), (.26, .46), (.46, .30)]; tube([(x, -.078, z) for x, z in P], .034, dk, sm=8, sec=8, radii=[.2, 1, 1.4, 1, .2]); tube([(.02, -.078, .30), (0, -.078, .06), (-.10, -.078, -.10)], .050, dk, sm=6, radii=[1.2, 1, .1]); tube([(.02, -.078, .30), (.08, -.078, .40), (.14, -.078, .38)], .030, dk, sm=6, radii=[1, 1, .2])


@item('fe_music_roll', el=22, rot=(0, 0, 24))
def f():
    from PIL import ImageDraw
    im = canvas(700, 900, '#e0d0a4', .7, 3); d = ImageDraw.Draw(im); R = random.Random(4)
    for i in range(130):
        x, y = 50 + R.randrange(26) * 24, R.uniform(20, 860); d.rounded_rectangle([x, y, x + 11, y + R.uniform(14, 60)], 5, fill='#2a1a10')
    w = wood('#3a1a10', '#160a06', 'x', 1.2, .25, coat=.6); p = image(im, .85); r = .30
    with Grp((0, .35, .32), (0, 90, 0)):
        cyl(r, 1.7, plain('#dccc9e', .85, '#b8a470'), (0, 0, -.85), bev=.01); [cyl(.36, .06, w, (0, 0, z)) for z in (-.94, .88)]; [cyl(.09, .20, B_(), (0, 0, z)) for z in (-1.10, .92)]
    def g(u, v):
        t = v * 2.35; x = (u - .5) * 1.68
        if t < .85:
            a = D(100) - t / r * .55; return (x, .35 - (r + .015) * math.sin(t / .85 * 1.571), .32 + (r + .015) * math.cos(t / .85 * 1.571))
        q = (t - .85) / 1.5; return (x, .03 - 1.15 * q, .32 - .30 * min(1, q * 2.4) + .02 * math.sin(q * 9) + .10 * max(0, q - .85) * 3)
    grid(g, 20, 90, p, thick=.008)


@item('fe_river_coin', el=16, rot=(62, 0, 0))
def f():
    b = metal('#c89a48', .28, '#3a2a10', '#f4d48a', dirt_a=.6)
    def art(d):
        k = '#3e2608'; d.polygon([(110, 340), (490, 340), (450, 400), (150, 400)], fill=k); d.rectangle([180, 270, 420, 336], fill=k); d.rectangle([220, 220, 380, 266], fill=k); [d.rectangle([x, 140, x + 26, 220], fill=k) for x in (240, 330)]; d.ellipse([400, 290, 510, 400], outline=k, width=14); [d.line([90, 420 + i * 22, 510, 420 + i * 22], fill=k, width=6) for i in range(2)]
    coin(coinface('#d0a450', '#3e2608', '', 'RIVER PACKET CO', art), b, rot=(0, 0, -8))


@item('fe_ferry_stamp', el=16)
def f():
    w = wood('#8a4e26', '#3e1c0c', 'z', 1.1, .3, coat=.5); b = B_(.3); lathe([(.001, 1.62), (.16, 1.60), (.26, 1.42), (.22, 1.20), (.12, 1.04), (.12, .86), (.18, .80)], w, sm=5, sharp=180); box(1.15, .62, .16, w, (0, 0, .72), bev=.03); box(1.08, .56, .12, b, (0, 0, .58), bev=.02); rb = plain('#2a1c1c', .8); box(1.06, .54, .06, rb, (0, 0, .49), bev=.01)
    im = label([('LAST FERRY', 120, '#4a2a6a', 'rye'), ('14 OCT 1889', 96, '#4a2a6a', 'daktilo')], 900, 420, '#e4d8b4', '#4a2a6a', '#4a2a6a', 'cift', .7); decal(im, 1.45, .72, (.16, -.62, .02), (-90, 0, 12), thick=.01)


@item('fe_doll', el=6)
def f():
    sk = cloth('#e8cfa8', weave=40); dr = cloth('#5a7a9a', weave=40, pat=('serit', '#e8e0cc', 3.4, 'X')); hr = cloth('#8a4a22', weave=14, bump=1); wh = cloth('#efe6d2', weave=40); sh = cloth('#3a2418', weave=40)
    blob(.40, sk, (0, 0, .98), (1, .82, 1.04), .02, 2, 2); loft([(0, 0, -.62, .66, .42), (0, 0, -.30, .52, .34), (0, 0, .20, .30, .22), (0, 0, .50, .24, .18), (0, 0, .62, .12, .10)], dr, exp=2.1, fold=lambda a, t: 1 + .08 * (1 - t) ** 1.5 * math.sin(a * 9)); loft([(0, -.04, -.58, .40, .40), (0, -.04, -.2, .30, .32), (0, -.03, .20, .20, .215)], wh, arc=(215, 325), caps=False)
    for q in (-1, 1):
        tube([(q * .22, 0, .46), (q * .48, -.03, .26), (q * .66, -.08, .02)], .115, dr, sm=8, radii=[1, 1, .85]); tube([(q * .66, -.08, .02), (q * .74, -.10, -.12)], .085, sk, sm=4, radii=[1, 1.1]); sph(.09, sk, (q * .745, -.10, -.14)); tube([(q * .20, 0, -.55), (q * .22, 0, -.95)], .105, wh, sm=4); blob(.13, sh, (q * .23, -.05, -1.03), (1, 1.4, .8), .02, 2, 2)
        [tube([(q * .33, -.05 + .02 * k, 1.12), (q * .46, -.06, .92), (q * .44, -.08, .70), (q * .50, -.08, .52)], .055, hr, sm=8, radii=[1, 1, .9, .5]) for k in range(3)]; tor(.06, .022, cloth('#a82a1e'), (q * .445, -.07, .68)); cyl(.052, .02, plain('#1a120c', .2, coat=1), (q * .13, -.325, 1.02), (90, 0, 0)); sph(.05, plain('#d88a78', .9), (q * .21, -.285, .90), (1, .2, .8))
    R = random.Random(2)
    for i in range(30):
        a = math.pi * (.02 + .96 * i / 29); tube([(.40 * math.cos(a), -.10, .98 + .42 * math.sin(a)), (.30 * math.cos(a), -.28, .99 + .33 * math.sin(a)), (.24 * math.cos(a) + R.uniform(-.02, .02), -.34, 1.00 + .24 * math.sin(a))], .040, hr, sm=5, sec=8, radii=[1, 1, .3])
    blob(.40, hr, (0, .06, 1.05), (1.03, .85, 1.02), .06, 6, 2); tube([(-.09, -.33, .86), (0, -.345, .82), (.09, -.33, .86)], .012, cloth('#a83a30'), sm=6); grid(lambda u, v: ((u - .5) * .56, -.20 - .05 * math.cos((u - .5) * 3), .56 + .10 * v - .05 * abs(u - .5) * 2), 20, 4, wh, thick=.02)


@item('fe_wire_reel', el=18, rot=(0, 0, 24))
def f():
    s = metal('#dcdcd8', .14, '#5a5650', '#ffffff', dirt_a=.3); w = wood('#7a4a28', '#38200e', 'x', 1.1, .4)
    with Grp((0, 0, .62), (0, 90, 0)):
        for z in (-.62, .54):
            cyl(.62, .10, w, (0, 0, z), bev=.025)
        cyl(.13, 1.5, w, (0, 0, -.75)); P = []
        for l_, r in enumerate((.34, .39, .44)):
            for i in range(520):
                t = i / 520; z = -.50 + 1.02 * (t if l_ % 2 == 0 else 1 - t); a = t * 2 * math.pi * 22; P.append((r * math.cos(a), r * math.sin(a), z))
        tube(P, .026, s, sm=0, sec=8)
    tube([(.45, -.30, .92), (.75, -.62, .70), (.62, -.86, .30), (.30, -.92, .12), (.60, -1.05, .06), (.95, -.92, .05)], .022, s, sm=10); im = label([('NEWS', 200, None, 'daktilo')], 400, 260, '#e8dcb8', '#2a1a10', '#2a1a10', None, .6); decal(im, .42, .26, (.84, -.46, .62), (0, 0, 20), thick=.01)


@item('fe_loom_shuttle', el=24, rot=(0, -20, 16))
def f():
    w = wood('#7a4824', '#2e160a', 'x', 1.0, .22, '#b0804e', coat=.6); s = steel(.2); P = catmull([(-1.35, 0), (-.95, .22), (0, .30), (.95, .22), (1.35, 0), (.95, -.22), (0, -.30), (-.95, -.22)], 10, True); H = catmull([(-.62, 0), (-.50, .13), (.50, .13), (.62, 0), (.50, -.13), (-.50, -.13)], 8, True); poly([P, H], .34, w, .09, flat=True, seg=5)
    [lathe([(.10, 0), (.06, .12), (.012, .22)], s, loc=(q * 1.28, 0, 0), rot=(0, q * 90, 0)) for q in (-1, 1)]; y = cloth('#b0341e', weave=20)
    with Grp((0, 0, .02), (0, 90, 0)):
        lathe([(.03, -.50), (.10, -.38), (.125, 0), (.10, .38), (.03, .50)], y, sm=4, sharp=180); tube([(.02, 0, -.60), (.02, 0, .60)], .018, s, sm=0); [tor(.105 + .02 * math.cos(z * 3), .010, y, (0, 0, z), (0, 6, 0), sec=6) for z in np.linspace(-.36, .36, 20)]
    tube([(.15, -.05, .12), (.35, -.30, .30), (.75, -.46, .08), (1.15, -.55, -.10), (1.45, -.42, -.16)], .014, y, sm=10)


@item('fe_bone_whistle', el=12, rot=(0, -36, 0))
def f():
    k = IV('#e8d8b0'); o = tube([(-1.2, 0, 0), (-.8, 0, .02), (0, 0, .05), (.8, 0, .02), (1.2, 0, -.03)], .15, k, sm=8, radii=[1.25, .95, .85, .95, 1.3], sec=30); disp(o, .015, 5, 2); dk = DK()
    [sph(.052, dk, (x, -.115, .06), (1, .5, 1), seg=18) for x in (-.25, .10, .45)]; box(.13, .06, .10, dk, (-.72, -.115, .07), bev=.02); cyl(.11, .02, dk, (1.215, 0, -.03), (0, 90, 0)); s = cloth('#a83a24', weave=26); [tor(.145, .018, s, (x, 0, .035), (0, 90, 0)) for x in (-.50, -.46, -.42, .68, .72, .76)]
    from i_sise import leaf
    c = leather('#6a3a1e'); tube([(.72, -.12, 0), (.90, -.18, -.30), (.80, -.18, -.62)], .018, c); [leaf(plain(q, .7, shade(q, -.5)), .62, .10, (.80 + dx, -.19, -.60), (178, a, 0), bend=.2) for q, dx, a in (('#5a3a22', 0, 8), ('#e8dcc4', .05, -10))]; [sph(.045, plain(q, .2, coat=1), (.85, -.18, z), seg=16) for q, z in (('#2a8a8a', -.38), ('#c83a20', -.48))]


@item('fe_falcon_hood', el=12, rot=(0, 0, 34))
def f():
    l = leather('#7a4424', rough=.42, wear='#c08a5c', coat=.2); d = leather('#3a1c10'); g = G(.25); th = plain('#e8d0a0', .7); o = loft([(0, 0, -.40, .52, .60), (0, 0, -.15, .60, .70), (0, 0, .20, .62, .72), (0, 0, .52, .50, .58), (0, 0, .72, .28, .32), (0, 0, .80, .06, .07)], l, exp=2.1); sph(.12, d, (0, -.70, -.10), (1.3, .5, 1.0)); tor(.14, .025, th, (0, -.735, -.10), (90, 0, 0), scale=(1.3, 1, 1))
    for q in (-1, 1):
        sph(.24, d, (q * .52, -.28, .16), (.40, 1, 1), (0, 0, q * 28)); tor(.235, .016, th, (q * .60, -.31, .16), (0, 90, q * -28 + 0), sec=8)
    tor(.55, .035, d, (0, 0, -.38), scale=(1, 1.15, 1)); tube([(0, 0, .78), (0, .02, .98)], .035, d, sm=0); sph(.07, g, (0, .02, 1.0)); from i_sise import leaf
    [leaf(plain(c, .7, shade(c, -.5)), L, .09, (0, .02, 1.02), (a, b, 0), bend=.3) for c, L, a, b in (('#a83420', .62, -14, -14), ('#e8dcc4', .70, -10, 6), ('#2a4a5a', .56, -18, 24))]; [tube([(q * .12, .60, -.36), (q * .24, .90, -.60), (q * .20, 1.05, -.95)], .035, d, sm=8, flat=.4) for q in (-1, 1)]


@item('fe_chime', el=8)
def f():
    w = wood('#7a4c2a', '#3a200e', 'x', 1.1, .45); s = metal('#b8b4aa', .28, '#5a4030', '#f4f0e8', dirt_a=.5); c = metal('#a8683c', .3, '#2a4a40', '#eab488', dirt_a=.5); th = plain('#d8c8a0', .7, ao=0); cyl(.62, .10, w, (0, 0, .95), bev=.03); [tube([(.45 * math.cos(a), .45 * math.sin(a), 1.02), (0, 0, 1.55)], .012, th, sm=0, sec=6) for a in (.4, 2.5, 4.6)]; tor(.09, .022, s, (0, 0, 1.62), (90, 0, 0))
    for i, (a, L) in enumerate(((3.4, 1.15), (4.25, 1.40), (5.1, 1.0), (5.95, 1.28))):
        x, y = .48 * math.cos(a), .48 * math.sin(a); tube([(x, y, .95), (x, y, .62)], .010, th, sm=0, sec=6)
        if i == 2:
            poly([(-.09, 0), (.09, 0), (.06, -L), (-.06, -L)], .05, rusty(), .012, (x, y, .64))
        else:
            lathe([(.085, 0), (.09, .01), (.09, L), (.085, L + .01), (.07, L), (.07, 0)], (s, c, None, s)[i], loc=(x, y, .62 - L), sharp=40)
    tube([(0, 0, .95), (0, 0, -.35)], .010, th, sm=0, sec=6); sph(.13, w, (0, 0, .02), (1, 1, .6)); from i_sise import leaf; poly([(0, .22), (.17, 0), (0, -.36), (-.17, 0)], .03, c, .01, (0, -.02, -.72)); tube([(0, 0, -.35), (0, 0, -.52)], .010, th, sm=0)


@item('fe_bell_mold', el=20, rot=(0, 0, 22))
def f():
    st = plain('#c89a64', .95, '#8a6236', 6, .9, 30); o = box(1.55, .72, 1.7, st, (0, .10, .85), bev=.06); disp(o, .02, 3, 2)
    with Grp((0, -.27, .28)):
        sc = plain('#6a4826', .95, '#4a3018', 5, .8, 26); P = [(-.62, 0), (.62, 0), (.60, .10), (.44, .34), (.36, .70), (.30, .94), (.12, 1.06), (-.12, 1.06), (-.30, .94), (-.36, .70), (-.44, .34), (-.60, .10)]; b = poly(P, .30, sc, .03, (0, 0, 0)); cut(o, b); poly([(x * 1.0, z) for x, z in P], .02, sc, .004, (0, .13, 0)); poly([(-.08, 1.0), (.08, 1.0), (.14, 1.45), (-.14, 1.45)], .30, sc, .02)
    im = label([('SNEVETS', 150, '#3a200c', 'kalin')], 760, 200, '#8a6236', '#3a200c', '#3a200c', None, .4); decal(im, .66, .17, (0, -.147, .54))
"""toptan mallar: i_mal.py"""
