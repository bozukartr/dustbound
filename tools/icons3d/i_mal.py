"""Toptan mallar: sandık, fıçı, çuval, balya, küfe; içindekiler üstünde görünür. Kimlik: gd_<mal>"""
from lib import *
from i_silah import twist, fine, rope_mat, stick
import i_yemek as Y, i_deger as V, i_doga as N_, i_sise as Z

PL = lambda ax='x', c='#a87444', c2='#5e3a1c': wood(c, c2, ax, 1.0, .7, '#c89a68')


def stamp(t, c='#3a1c0c', w=900, h=330, f='rye'):
    """tahtaya basılmış yazı: saydam zemin"""
    from PIL import Image, ImageDraw
    im = Image.new('RGBA', (w, h), tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) + (0,)); d = ImageDraw.Draw(im); s = h * .74; q = font(int(s), f)
    while d.textlength(t, font=q) > w * .96:
        s -= 6; q = font(int(s), f)
    d.text((w / 2, h / 2), t, fill=c, font=q, anchor='mm'); R = np.random.default_rng(3); a = np.asarray(im).copy(); n = np.asarray(Image.fromarray((R.random((h // 9, w // 9)) * 255).astype('uint8')).resize((w, h), Image.BICUBIC), float) / 255
    a[..., 3] = (a[..., 3] * np.clip((n - .18) * 3.5, .15, .95)).astype('uint8'); return Image.fromarray(a)


def crate(txt, fill=None, band='#3a3634', c=None, open_=True):
    """üstü açık tahta sandık 1.9 × 1.2 × 1.0"""
    w = PL() if not c else PL('x', *c); wz = PL('z') if not c else PL('z', *c); m = iron(.5)
    for s in (-1, 1):
        for i in range(3):
            box(1.86, .07, .29, w, (0, s * .565, .17 + i * .305), bev=.014, jitter=.006, seed=i + s); box(.07, 1.06, .29, PL('y'), (s * .895, 0, .17 + i * .305), bev=.014, jitter=.006, seed=i + 4 + s)
        for x in (-1, 1):
            box(.17, .07, .96, wz, (x * .845, s * .63, .48), bev=.014)
            for z in (.17, .475, .78):
                sph(.020, m, (x * .845, s * .668, z), seg=10)
    box(1.75, 1.08, .06, w, (0, 0, .06), bev=.01)
    if txt:
        decal(stamp(txt), 1.40, .50, (0, -.606, .475), rough=.9, alpha=True)
    if not open_:
        [box(1.94, .285, .07, w, (0, -.45 + i * .30, .99), bev=.014, jitter=.006, seed=i) for i in range(4)]
    return dict(rot=(0, 0, 28), el=27)


def straw(n=700, z=.80, c='#d8b460', seed=2, spread=(.82, .50), up=.35):
    R = np.random.default_rng(seed); P = np.stack([R.uniform(-spread[0], spread[0], n), R.uniform(-spread[1], spread[1], n), R.uniform(z - .10, z + .03, n)], 1); d = R.normal(size=(n, 3)); d[:, 2] = np.abs(d[:, 2]) * up; a, b = np.array(rgb(c)), np.array(rgb('#8a6420')); strands(P, d, R.uniform(.16, .40, n), b + (a - b) * R.random((n, 1)), r=.010, k=5, curl=.25, taper=False, seed=seed); box(1.70, 1.04, .10, plain('#a88030', 1, '#6a4a18', 8, 1, 20), (0, 0, z - .10), bev=.03)


OPT = dict(el=27, rot=(0, 0, 28))


@item('gd_dry', **OPT)
def f():
    crate('GROCERY'); straw(500, .72)
    im = label([('PRAIRIE', 66, '#f0dcaa', 'fell'), ('BEANS', 150, '#f6e2ac', 'rye')], 1000, 520, '#9a2a18', '#f0d8a0', '#e0b050', age=.35); im2 = label([('ORCHARD', 66, '#5a2408', 'fell'), ('PEACHES', 130, '#7a2208', 'rye')], 1000, 520, '#f0c060', '#7a2a0c', '#b8521a', age=.35)
    for x, y, i in ((-.55, -.22, im), (-.02, -.28, im2), (-.30, .22, im2)):
        with Grp((x, y, .66), (0, 0, -20), .52):
            Z.can(i)
    sk = cloth('#d8c8a0', weave=26); o = loft([(0, 0, 0, .24, .18), (0, 0, .30, .28, .22), (0, 0, .52, .16, .13), (0, 0, .58, .09, .08), (0, 0, .70, .17, .13)], sk, loc=(.52, .10, .70), fold=lambda a, t: 1 + .05 * math.sin(a * 7)); tor(.09, .02, rope_mat(), (.52, .10, 1.28)); 


def barrel(c=None, open_=False, hoops=None, h=1.7):
    k = N('fici'); sp = k.n('SeparateXYZ'); k.l(k.co(), sp.inputs[0]); an = k.math('ARCTAN2', sp.outputs[1], sp.outputs[0]); fr = k.math('PINGPONG', k.math('MULTIPLY', an, 20 / 6.283), .5); g = k.noise(1.6, 7, .62, (5, 5, .4), dist=.6); pl = k.n('TexWhiteNoise', noise_dimensions='1D'); k.l(k.math('FLOOR', k.math('ADD', k.math('MULTIPLY', an, 20 / 6.283), .5)), pl.inputs['W'])
    a, b = c or ('#9a6434', '#4e2a12'); col = k.mixc(k.math('MULTIPLY', pl.outputs[0], .35), k.ramp(g, (.3, b), (.7, a)), b); col = k.mixc(k.ramp(fr, (.44, 0.0), (.485, 1.0)), col, '#1a0e06'); k.set(Base_Color=k.mixc(.85, col, k.ao(), 'MULTIPLY'), Roughness=.6, Normal=k.bump(k.ramp(fr, (.42, 1.0), (.49, 0.0)), .7, .04, k.bump(g, .3, .02)))
    P = catmull([(.60, 0), (.72, h * .25), (.76, h * .5), (.72, h * .75), (.60, h)], 8); SET['fici'] = lathe([(.001, .05), (.55, .05), (.56, 0)] + P + [(.55, h), (.54, h - .10)] + ([(.54, .3), (.001, .3)] if open_ else [(.001, h - .10)]), k.m, sharp=40); m = hoops or iron(.42); rz = lambda z: float(np.interp(z, [p[1] for p in P], [p[0] for p in P]))
    for z in (.10, .42, h - .42, h - .10):
        lathe([(rz(z - .055) + .003, z - .055), (rz(z - .055) + .020, z - .055), (rz(z + .055) + .020, z + .055), (rz(z + .055) + .003, z + .055)], m, sharp=30); sph(.022, m, (rz(z) * math.cos(-1.9), rz(z) * math.sin(-1.9) - .02, z), seg=10)


@item('gd_drink', el=20)
def f():
    barrel(); o = SET['fici']; onto(o, stamp('XXX', '#1e0c04'), .80, .36, 0, 1.02, .012, rough=.9, alpha=True); onto(o, stamp('WHISKEY', '#1e0c04'), .92, .28, 0, .70, .012, rough=.9, alpha=True)
    b = B(.28); tube([(0, -.70, .27), (0, -.98, .27)], .055, b, sm=0); tube([(0, -.93, .27), (0, -.95, .15), (0, -.95, .10)], .040, b); tube([(-.12, -.88, .37), (.12, -.88, .37)], .022, b, sm=0); cyl(.03, .10, b, (0, -.88, .29))


B = brass


@item('gd_fish', el=30)
def f():
    barrel(('#8a7a64', '#46382a'), True, h=1.35); s = plain('#f4f2ea', .5, '#d8d4c4', sss=.3); lathe([(.001, 1.08), (.53, 1.05)], s); R = random.Random(3)
    [box(.05, .05, .045, s, (R.uniform(-.4, .4), R.uniform(-.4, .4), 1.09), (R.uniform(0, 90),) * 3, bev=.006, seg=1) for _ in range(70)]
    for i, (x, y, r, t) in enumerate([(-.18, .05, 62, -8), (.16, -.02, 78, 14), (.0, -.20, 52, 40), (.05, .22, 66, -30)]):
        with Grp((x, y, 1.34), (r * .0 - 14, 0, t), .56):
            with Grp((0, 0, 0), (0, 58 + i * 5, 0)):
                N_.fish('#3a4a54', '#a8b4b8', '#ecebe4', H=.30, dors=(.4, .56, .18), fins='#5a666c', line=('#7a8a90', .1))


def sack(c, txt=None, tc='#4a2a14', open_=False, fill=None, im=None, seed=1):
    b = cloth(c, shade(c, -.38), 24, .96, .9)
    if open_:
        o = loft([(0, 0, 0, .52, .40), (0, 0, .08, .68, .52), (0, 0, .5, .72, .56), (0, 0, .95, .62, .49), (0, 0, 1.16, .56, .45), (0, 0, 1.30, .60, .48), (0, 0, 1.24, .68, .55), (0, 0, 1.08, .68, .55)], b, exp=2.5, caps=False, fold=lambda a, t: 1 + .03 * math.sin(a * 7 + seed) * t); disp(o, .035, 2.0, seed); solid(o, .03)
    else:
        o = loft([(0, 0, 0, .50, .38), (0, 0, .08, .70, .54), (0, 0, .5, .76, .60), (0, 0, .98, .62, .50), (0, 0, 1.22, .28, .24), (0, 0, 1.32, .17, .15), (0, 0, 1.42, .22, .19), (0, 0, 1.62, .36, .26)], b, exp=2.4, caps=False, fold=lambda a, t: 1 + (.02 + .22 * max(0, t - .72)) * math.sin(a * 8 + seed)); disp(o, .04, 1.8, seed); solid(o, .025); lathe([(.001, 1.5), (.28, 1.55)], b)
        rp = rope_mat('#a8804a'); [twist([Vector((.185 * math.cos(a), .165 * math.sin(a), 1.30 + k * .05)) for a in np.linspace(0, 6.283, 50)], .024, rp) for k in range(3)]; twist(fine([(.05, -.18, 1.32), (.18, -.32, 1.22), (.24, -.42, 1.00)], 14), .024, rp)
    y = -.60 if not open_ else -.565
    if im is not None:
        onto(o, im, .84, .66, 0, .52, .02)
    elif txt:
        for i, t in enumerate(txt if isinstance(txt, (list, tuple)) else [txt]):
            onto(o, stamp(t, tc), .98 if i == 0 else .74, .32 if i == 0 else .22, 0, .66 - i * .27, .010, rough=.95, alpha=True)
    if fill:
        lathe([(.001, 1.16), (.54, 1.08)], fill, scale=(1, .8, 1))
    return b


def grains(col, n=900, r=.030, sc=(1.7, .8, .7), z=1.12, spill=True):
    m = [plain(c, .6, shade(c, -.35), ao=.5) for c in col]; R = random.Random(4); T = None
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r); me = bpy.data.meshes.new('t'); bm.to_mesh(me); bm.free(); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); M_ = []
    for x in m:
        q = me.copy(); q.materials.append(x); M_.append(q)
    import lib
    for i in range(n):
        a, k = R.uniform(0, 6.283), math.sqrt(R.random()); p = (.52 * k * math.cos(a), .42 * k * math.sin(a), z + .14 * (1 - k * k) + R.uniform(-.01, .015))
        if spill and i % 9 == 0:
            p = (R.uniform(.35, 1.05), R.uniform(-.95, -.55), r * .6)
        o = bpy.data.objects.new('t', M_[i % len(M_)]); o.location = p; o.rotation_euler = (R.uniform(0, 6), R.uniform(-.6, .6), R.uniform(0, 6)); o.scale = sc; bpy.context.scene.collection.objects.link(o); o.parent = lib._stack[-1]


def sackitem(id, *a, **k):
    g = k.pop('extra', None)
    def f():
        sack(*a, **k)
        if g:
            g()
    item(id, el=20)(f)


def powder(c, r=.55):
    def g():
        m = plain(c, .95, shade(c, -.08), 6, .5, 40, sss=.3, sr=(1, 1, 1)); blob(r, m, (0, 0, 1.12), (1, .80, .30), .06, 3, 2); blob(.26, m, (.62, -.72, .02), (1.4, 1, .40), .08, 3, 5)
        with Grp((.10, .02, 1.22), (0, -38, 20)):   # kepçe
            s = steel(.3); lathe([(.001, 0), (.15, .02), (.17, .30), (.16, .30), (.14, .03), (.001, .015)], s, rot=(0, 90, 0)); tube([(0, 0, 0), (-.34, 0, 0)], .035, wood(), sm=0)
    return g


sackitem('gd_flour', '#e2d8c0', ['FLOUR', 'fine milled'], tc='#8a2a1c', open_=True, extra=powder('#f8f4e8'))
sackitem('gd_grain', '#b89a68', ['BARLEY'], open_=True, extra=lambda: grains(['#c8a058', '#b0863c', '#dcb870']))
sackitem('gd_feed', '#a88a5c', ['FEED', 'for stock'], tc='#2a3a1c', open_=True, extra=lambda: grains(['#8a6a38', '#c89a3a', '#5e4020', '#d8b060'], 700, .036, (1.3, 1, .8)))
sackitem('gd_wheat', '#c8a868', ['WHEAT'], open_=True, extra=lambda: (grains(['#d8a040', '#c88a2a', '#e8bc60']), ears()))
sackitem('gd_salt', '#e0dccc', ['SALT'], tc='#24486e', open_=True, extra=powder('#fbfbf8'))
sackitem('gd_sugar', '#e8dcc4', ['SUGAR'], tc='#a83a5a', open_=True, extra=powder('#fdf8ee'))
sackitem('gd_coal', '#4a4440', None, open_=True, seed=4, extra=lambda: coal())


def ears():
    g = plain('#d8a848', .6, '#a87420'); 
    for i in range(7):
        with Grp((-.30 + i * .03, .0, 1.05), (-10 + i * 3, -36 + i * 9, 0)):
            tube([(0, 0, 0), (0, 0, .62)], .012, g, sm=0, sec=6)
            for j in range(8):
                for s in (-1, 1):
                    sph(.045, g, (s * .035, 0, .60 + j * .055), (.62, .6, 1.3), (0, s * 22, 0), seg=10); tube([(s * .04, 0, .64 + j * .055), (s * .12, 0, .92 + j * .055)], .004, g, sm=0, sec=4)


def coal():
    k = N('komur'); n = k.noise(3, 7, .7); k.set(Base_Color=k.ramp(n, (.3, '#08080a'), (.7, '#24242a')), Roughness=.28, Coat_Weight=.5, Normal=k.bump(k.noise(7, 6), .6, .04)); R = random.Random(5); lathe([(.001, 1.12), (.54, 1.06)], k.m, scale=(1, .8, 1))
    for i in range(52):
        a, q = R.uniform(0, 6.283), math.sqrt(R.random()); blob(R.uniform(.09, .16), k.m, (.48 * q * math.cos(a), .38 * q * math.sin(a), 1.14 + .20 * (1 - q)), (1, .9, .85), .42, 1, i, 3, facet=1.3, sharp=30)
    for x, y, r in ((.70, -.62, .15), (.92, -.48, .11), (.52, -.78, .10), (-.72, -.62, .12)):
        blob(r, k.m, (x, y, r * .7), (1, .9, .85), .42, 1, int(x * 90), 3, facet=1.3, sharp=30)


@item('gd_coffee', el=20)
def f():
    sack('#b08a56', None, open_=True, im=label([('SAN LUIS', 110, None, 'rye'), ('-', 14), ('COFFEE', 100, None, 'fell')], 560, 440, '#ead9ac', '#3a1c0c', '#8a2a18')); grains(['#4a2410', '#3a1a0a', '#5e3016'], 620, .042, (1.35, .95, .7))


def bale(m, tie=None, label_=None, w=1.75, d=1.05, h=1.05, wood_=False, amp=.05):
    o = box(w, d, h, m, (0, 0, h / 2), bev=.12, seg=5); subsurf(o, 0); rp = tie or rope_mat('#8a6434')
    for x in (-.46, .46):
        q = .03; twist(fine([(x, -d / 2 - q, 0), (x, -d / 2 - q, h * .5), (x, -d / 2 - q + .03, h), (x, 0, h + q), (x, d / 2 + q, h), (x, d / 2 + q, 0)], 10), .036, rp)
    if label_ is not None:
        decal(label_, .62, .48, (0, -d / 2 - .035, h * .5))


@item('gd_cloth', **OPT)
def f():
    P = [('#7a3040', None), ('#2e4a6e', ('serit', '#d8c8a0', 2.4, 'X')), ('#5a7a4a', None), ('#c89a4a', ('ekose', '#7a2a1c', '#3a2a1c', 1.6)), ('#8a6a8a', ('puan', '#efe2d0', 7)), ('#d8c8ac', None)]
    pos = [(-.0, -.30, .24), (0, .32, .24), (0, -.30, .72), (0, .32, .72), (0, 0, 1.18)]
    for i, (x, y, z) in enumerate(pos):
        c, pt = P[i]; m = cloth(c, weave=44, pat=pt); Q = [((.05 + .0045 * j) * math.cos(j * .25), (.05 + .0045 * j) * math.sin(j * .25)) for j in range(48)]
        with Grp((0, y, z)):
            grid(lambda u, v: (lambda q: ((v - .5) * 1.75, q[0] * 1.10, q[1] * .92))(Q[min(47, int(u * 47 + .5))]), 47, 14, m, thick=.03); cyl(.045, 1.9, wood(), (-.95, 0, 0), (0, 90, 0)); grid(lambda u, v: ((v - .5) * 1.75, -.27 - .02 * u, .02 - .22 * u), 6, 14, m, thick=.02)


@item('gd_tobac', **OPT)
def f():
    k = N('tutun'); n = k.noise(3.5, 8, .7, (1, 1, 3), dist=1); k.set(Base_Color=k.mixc(.85, k.ramp(n, (.3, '#3e2210'), (.7, '#9a6430')), k.ao(), 'MULTIPLY'), Roughness=.8, Normal=k.bump(n, 1.0, .10)); bale(k.m, label_=label([('BURLEY', 120, None, 'rye'), ('LEAF', 96, None, 'fell')], 560, 430, '#e0d0a0', '#3a200c', '#7a3a14')); R = random.Random(3); lf = [plain(c, .7, shade(c, -.5), 5, .7, 14) for c in ('#8a5a28', '#a87434', '#6a401c')]
    from i_sise import leaf
    for i in range(16):
        leaf(lf[i % 3], R.uniform(.5, .8), .17, (R.uniform(-.7, .7), R.uniform(-.40, .30), 1.05), (R.uniform(70, 100), R.uniform(-90, 90), R.uniform(0, 360)), bend=.2)


@item('gd_hide', **OPT)
def f():
    cs = ['#8a5228', '#b07c44', '#6a3c1e', '#c89a60', '#7a4a28', '#a0683a']; R = random.Random(2)
    for i in range(7):
        c = cs[i % 6]; z = .08 + i * .145; m = leather(c, rough=.7, grain=22); o = box(1.7 + R.uniform(-.1, .1), 1.1 + R.uniform(-.1, .1), .13, m, (R.uniform(-.04, .04), R.uniform(-.04, .04), z), (0, 0, R.uniform(-4, 4)), bev=.055, seg=4); disp(o, .05, 2.2, i)
        if i % 2 == 0:
            tube([(-.86, -.55, z), (0, -.60, z + .02), (.86, -.55, z)], .062, m, sm=8)
    m = plain('#6a3c1e', 1); o = box(1.7, 1.1, .12, m, (0, 0, 1.10), bev=.05); fur(o, 26000, .09, '#a06a38', '#5a3216', flow=(.6, -.5, -.4), lift=.35, r=.008); rp = rope_mat('#a8804a'); [twist(fine([(x, -.62, 0), (x, -.63, .6), (x, -.60, 1.14), (x, 0, 1.21), (x, .6, 1.14), (x, .62, 0)], 10), .034, rp) for x in (-.46, .46)]


@item('gd_wear', **OPT)
def f():
    bale(cloth('#b89a6c', '#7a603a', 22, .96, .9), label_=label([('CLOTHING', 92, None, 'rye'), ('assorted', 80, None, 'el')], 560, 430, '#e8dcb8', '#2a2a3a', '#4a5a7a'), h=.85); 
    with Grp((-.38, 0, .90)):
        [box(.80, .74, .10, cloth(c, weave=46, pat=p), (0, 0, .06 + i * .11), (0, 0, i * 3 - 4), bev=.045, seg=4) for i, (c, p) in enumerate((('#3a4a6a', None), ('#a83a2a', ('ekose', '#2a1a14', '#e0c890', 2.2)), ('#e4d8bc', None)))]
    with Grp((.46, -.05, .88), (4, 0, 10), .52):
        import i_giysi; i_giysi.hat(i_giysi.felt('#5e4028'), 1.0, .68, .30, .42, .36, .12, crease=.20, pinch=.36, band='#2a180e')


def basket(m=None):
    w = m or plain('#b08448', .75, '#6e4a20', 6, .7, 18); R = 22
    for j in range(9):
        z = .05 + j * .078; r = .72 + .20 * (z / .75); P = [((r + .035 * (1 if (i + j) % 2 else -1)) * math.cos(2 * math.pi * i / (R * 2) * 1.0), (r + .035 * (1 if (i + j) % 2 else -1)) * .72 * math.sin(2 * math.pi * i / (R * 2)), z) for i in range(R * 2)]; tube(P, .042, w, sm=3, closed=True, sec=8)
    for i in range(R * 2):
        a = 2 * math.pi * i / (R * 2); tube([(.71 * math.cos(a), .71 * .72 * math.sin(a), 0), (.93 * math.cos(a), .93 * .72 * math.sin(a), .76)], .026, w, sm=0, sec=8)
    P = [(.95 * math.cos(a), .95 * .72 * math.sin(a), .78 + .015 * math.sin(a * 22)) for a in np.linspace(0, 6.283, 90, endpoint=False)]; tube(P, .062, w, sm=0, closed=True, sec=10); lathe([(.001, .62), (.88, .62)], plain('#5a3a1a', 1), scale=(1, .72, 1)); [tor(.17, .045, w, (q * .98, 0, .82), (0, 0, 0), scale=(.8, 1.1, 1)) for q in (-1, 1)]


@item('gd_veg', el=28)
def f():
    basket(); g = N_.GR('#5a8a34', '#2e5a1c'); lg = N_.GR('#a8c070', '#5e8a3a'); o_ = plain('#d8701c', .5, '#b04e10', 6, .4, 12, sss=.25); t = plain('#b8201a', .15, '#8a100e', coat=.8, sss=.2); pt = plain('#b89458', .8, '#8a6430', 7, .5, 16); on = plain('#c87a34', .3, '#8a4418', 3, .3, 8, coat=.4)
    from i_sise import leaf
    with Grp((-.36, .10, .84)):    # lahana
        blob(.30, lg, amp=.05, freq=2); [grid(lambda u, v, a=a, s=s: ((.33 + .06 * v) * math.sin(math.pi * v * .80 + .1) * math.cos(D(a + 80 * (u - .5))) * s, (.33 + .06 * v) * math.sin(math.pi * v * .80 + .1) * math.sin(D(a + 80 * (u - .5))) * s, -.30 * math.cos(math.pi * v * .80) * s + .015 * math.sin(u * 30) * v), 24, 16, g if a % 120 else lg, thick=.012) for a, s in ((0, 1.05), (72, 1.1), (144, 1.05), (216, 1.1), (288, 1.08), (250, 1.18), (300, 1.20))]
    for x, y, r, a in ((.10, -.40, 24, 0), (.24, -.44, 14, 1), (.36, -.34, 6, 2)):
        with Grp((x, y, .92), (-28, 118 + r, 0)):
            tube([(0, 0, -.30), (0, 0, 0), (0, 0, .30), (0, 0, .50)], .085, o_, sm=6, radii=[1.1, 1, .6, .08]); [leaf(g, .42, .07, (0, 0, -.30), (180 + q * 9, q * 14, 0), bend=.2) for q in (-1, 0, 1)]
    [sph(.165, t, p, (1, 1, .84)) for p in ((.05, .10, .90), (.36, .18, .90), (.20, -.10, .98))]; [blob(.15, pt, p, (1.25, 1, .9), .10, 2, i, 4) for i, p in enumerate(((-.10, -.34, .84), (.62, .05, .86), (-.55, -.24, .82)))]; lathe([(.001, -.16), (.13, -.12), (.17, 0), (.12, .13), (.04, .20), (.03, .30)], on, sm=5, loc=(.55, -.22, .92), sharp=180)
    with Grp((-.08, .30, .80), (-14, 12, 0), .55):
        k = plain('#e2ae22', .3, '#c07c0c', 5, .1, sss=.3, coat=.4); lathe([(.001, 0), (.22, .05), (.24, .6), (.10, 1.2), (.001, 1.25)], k, sm=5); [sph(.055, k, ((.235 - .11 * max(0, j / 14 - .5)) * math.cos(a), (.235 - .11 * max(0, j / 14 - .5)) * math.sin(a), .1 + j * .075), seg=10) for j in range(14) for a in np.linspace(0, 6.283, 12, endpoint=False)]; [leaf(lg, 1.1, .20, (0, 0, -.05), (r, s, 0), bend=.5) for r, s in ((20, 20), (-10, -24), (40, 0))]


@item('gd_herbs', el=26)
def f():
    basket(); from i_sise import leaf; R = random.Random(5); K = [('#7a9a54', '#4a6a30'), ('#9aa88c', '#6a7a64'), ('#5a8a3a', '#2e5a20'), ('#8a9a4a', '#5a6a2a')]; M_ = [N_.GR(a, b) for a, b in K]; st = N_.GR('#6a6a38'); F_ = [plain(c, .6, shade(c, -.3)) for c in ('#8a6ab8', '#f2ecd8', '#d8a83a', '#c87a98')]
    for i in range(30):
        a = R.uniform(0, 6.283); q = .55 * math.sqrt(R.random()); x, y = q * math.cos(a), q * .7 * math.sin(a); L = R.uniform(.65, 1.0); m = M_[i % 4]
        with Grp((x, y, .60), (y * -46, x * 46, R.uniform(0, 360))):
            tube([(0, 0, 0), (0, 0, L)], .013, st, sm=0, sec=6); [leaf(m, .24, .065, (0, 0, L * (.3 + .10 * j)), (0, (52 if s else -52), j * 70), bend=-.3) for j in range(7) for s in (0, 1)]
            if i % 2 == 0:
                [sph(.028, F_[(i // 2) % 4], (R.uniform(-.06, .06), R.uniform(-.06, .06), L + R.uniform(-.06, .10)), seg=8) for _ in range(12)]


@item('gd_milk', el=16)
def f():
    s = metal('#c4c8c8', .26, '#4a4038', '#f4f6f6', dirt_a=.5, dscale=2); lathe([(.001, 0), (.60, 0), (.64, .04), (.64, .10), (.61, .14), (.61, 1.02), (.56, 1.16), (.36, 1.36), (.34, 1.42), (.34, 1.60), (.40, 1.63), (.40, 1.68), (.001, 1.68)], s, sharp=40); lathe([(.43, 1.60), (.45, 1.64), (.45, 1.76), (.40, 1.80), (.12, 1.84), (.10, 1.90), (.16, 1.94), (.15, 1.98), (.001, 1.99)], s, sharp=40); [tor(.622, .020, s, (0, 0, z)) for z in (.40, .98)]
    for q in (-1, 1):
        tube([(q * .54, 0, 1.14), (q * .72, 0, 1.24), (q * .70, 0, 1.44), (q * .46, 0, 1.44), (q * .34, 0, 1.40)], .035, s, sm=8)
    b = B(.28); im = label([('HOLLOW', 80, '#3a2008', 'fell'), ('DAIRY', 110, '#3a2008', 'rye')], 600, 340, '#c89a48', '#3a2008', '#5a3410', 'cift', .4); wrap(im, .620, .50, .84, (-38, 38), rough=.3, metal_=.85)


@item('gd_wood', 'gd_ties', el=30, rot=(0, 0, 32))
def f(id):
    t = id == 'gd_ties'; a = ('#5e4430', '#2a1a10') if t else ('#c8965a', '#8a5a2a'); R = random.Random(3); e = N('uc'); w = e.wave(3.2, 2.5, kind='RINGS', dirn='X', detail=3); q = ('#4a3222', '#7a5a40') if t else ('#a87438', '#e4bc80'); e.set(Base_Color=e.mixc(.7, e.ramp(w, (.2, q[0]), (.8, q[1])), e.ao(), 'MULTIPLY'), Roughness=.85)
    rows = 3 if t else 5; h = .30 if t else .145; n = 3 if t else 3
    for j in range(rows):
        for i in range(n):
            W_ = .36; y = (i - (n - 1) / 2) * (W_ + .02) + R.uniform(-.01, .01); L = 2.1 + R.uniform(-.08, .08); z = h * (j + .5) + j * .012; x = R.uniform(-.05, .05); m = wood(mix(a[0], a[1], R.uniform(0, .25)), a[1], 'x', 1.0, .75, None); box(L, W_, h - .01, m, (x, y, z), bev=.014, jitter=.006, seed=j * 9 + i); [box(.008, W_ - .03, h - .04, e.m, (x + s * (L / 2 + .001), y, z), bev=.002) for s in (-1, 1)]
    H = rows * (h + .012); rp = rope_mat('#a8804a') if not t else None; l = iron(.45)
    for x in (-.62, .62):
        P = [(x, -.60, -.01), (x, -.605, H * .5), (x, -.59, H + .02), (x, 0, H + .035), (x, .59, H + .02), (x, .60, -.01)]
        twist(fine(P, 10), .034, rp) if rp else [box(.10, 1.17, .015, l, (x, 0, H + .008), bev=.004), box(.10, .015, H, l, (x, -.583, H / 2), bev=.004)]


@item('gd_meat', **OPT)
def f():
    crate('MEAT'); straw(420, .70); 
    with Grp((-.40, -.06, .92), (-24, 0, -10), .52):
        with Grp((0, 0, 0), (-60, 0, 0)):
            Y.tbone(False)
    with Grp((.36, .08, 1.00), (0, 8, 24), .52):
        Y.haunch(False)
    m = plain('#8e3a1e', .28, '#54180c', 7, .4, 26, coat=.5); tube([(-.72, -.40, .86), (-.40, -.46, .96), (.0, -.42, .92), (.32, -.44, .94), (.66, -.36, .86)], .085, m, sm=10, radii=[.3, 1, .9, 1, .3])


@item('gd_iron', **OPT)
def f():
    crate('IRON', c=('#8a6440', '#48301a')); i = metal('#5e6064', .42, '#5a2e18', '#b0b4b8', dirt_a=.7); R = random.Random(4)
    for k in range(9):
        with Grp((-.55 + (k % 5) * .26, -.22 + .22 * (k // 5) + .14 * (k % 2), .84 + .12 * (k // 5)), (R.uniform(-8, 8), R.uniform(-10, 10), 82 + R.uniform(-14, 14))):
            o = box(.90, .20, .13, i, bev=.03)
    with Grp((.52, .02, 1.05), (64, 0, -30), .42):
        tor(.62, .13, i, (0, 0, 0), scale=(1, 1.1, 1.4))
    [box(1.5, .07, .07, i, (0, .34 + k * .06, .90 + k * .05), (0, 3 * k, 4 - 3 * k), bev=.012) for k in range(3)]


@item('gd_meds', **OPT)
def f():
    crate('MEDICINE', c=('#b89064', '#6e4a2a')); straw(520, .66); C = ['#c81e18', '#1a62b8', '#4c8a1c', '#e0a812', '#7a3a10']
    for i, (x, y) in enumerate([(-.62, -.24), (-.30, -.28), (.04, -.24), (-.46, .16), (.36, -.26), (-.08, .18)]):
        with Grp((x, y, .58), (0, 0, 0), .42):
            Z.bottle(Z.MED, '#eef0e6', C[i % 5], .72, label([('Dr. W', 150, None, 'el'), ('CURE', 160, None, 'rye')], 420, 360, '#ece0bc', '#3a1810', '#a83a2a'), (.26, .86), emit=.3)
    with Grp((.58, .14, .92), (90, 0, 24), .40):
        c = cloth('#efe8d6', weave=50); lathe([(.12, -.34), (.50, -.34), (.50, .34), (.12, .34)], c, sharp=40); r = plain('#b8221a', .8); poly('M-3 -9 H3 V-3 H9 V3 H3 V9 H-3 V3 H-9 V-3 H-3Z', .02, r, .004, (0, 0, .345), s=.026, flat=True)


@item('gd_soap', **OPT)
def f():
    crate('SOAP', c=('#b0946c', '#6a5030')); C = [('#e4dcb8', '#b8ac80'), ('#a8c4b8', '#7a9a8e'), ('#dcb8a8', '#b08a7a')]; im = label([('OLIVE', 100, None, 'fell'), ('SOAP', 140, None, 'rye')], 560, 330, '#efe6cc', '#1e4a3a', '#2a7a5a')
    for i in range(12):
        c = C[(i + i // 4) % 3]; x, y, z = -.60 + (i % 4) * .40, -.26 + (i % 8 // 4) * .50 if i < 8 else 0, .78 if i < 8 else 1.00; s = plain(c[0], .35, c[1], 4, .1, sss=.35, sr=(1, 1, .8), coat=.3)
        if i >= 8 and i % 4 in (0, 3):
            continue
        with Grp((x, y, z), (0, 0, (i * 7) % 9 - 4)):
            box(.36, .46, .20, s, bev=.06, seg=5)
            if i % 2 == 0:
                box(.375, .22, .212, plain('#efe6cc', .8), bev=.01); decal(im, .34, .20, (0, 0, .108), (-90, 0, 0))


@item('gd_tools', **OPT)
def f():
    crate('TOOLS'); w = wood('#a8743c', '#6a4018', 'z', 1.2, .45); s = metal('#7a8086', .34, '#3a2c22', '#d0d6da', dirt_a=.6); box(1.70, 1.04, .06, plain('#5a3a1c', 1), (0, 0, .55))
    with Grp((-.52, .02, .62), (8, -16, 0)):   # çekiç
        tube([(0, 0, 0), (0, 0, .82)], .052, w, sm=0); box(.42, .14, .14, s, (0, 0, .86), bev=.03); [poly([(-.21, .92), (-.21, .80), (-.42, .76)], .10, s, .015)]
    with Grp((-.10, .16, .62), (-6, 6, 0)):    # testere
        poly([(-.20, 0), (.20, 0), (.12, .92), (-.02, .92)], .02, s, .004); [poly([(.20 - .0088 * k, .06 * k), (.235 - .0088 * k, .03 + .06 * k), (.195 - .0088 * k, .055 + .06 * k)], .02, s, .002) for k in range(14)]
    with Grp((.34, .0, .62), (4, 14, 0)):      # balta
        tube([(0, 0, 0), (0, 0, .92)], .048, w, sm=0); o = poly([(-.12, .72), (.14, .70), (.34, .58), (.38, .96), (.14, .90), (-.12, .90)], .12, s, .02); warp(o, lambda x, y, z: (x, y * max(.1, 1 - max(0, x - .05) * 2.6), z))
    with Grp((.66, -.18, .60), (0, 10, 30)):   # pense
        [tube([(q * .10, 0, 0), (q * .12, 0, .34), (0, 0, .52), (-q * .06, 0, .74)], .036, s, sm=8, radii=[1, 1, 1.1, .7]) for q in (-1, 1)]; cyl(.06, .10, s, (0, .05, .52), (90, 0, 0))
    tube([(-.74, -.40, .64), (-.3, -.42, .90), (.2, -.44, .74), (.60, -.42, .92)], .030, rope_mat(), sm=10)


@item('gd_arms', **OPT)
def f():
    crate('AMMUNITION', c=('#6e6a44', '#3a3a22')); b = metal('#d8a040', .2, '#6a420c', '#ffe0a0', dirt_a=.35); c = metal('#b8683c', .28, '#4a2410', '#f0b088'); bx = label([('.45 CAL', 130, '#f0e2b8', 'rye'), ('50 CARTRIDGES', 60, '#f0e2b8', 'fell')], 640, 380, '#7a2418', '#e8d090', '#c89a3a', 'cift', .4); m = plain('#6e2016', .7); box(1.70, 1.04, .06, plain('#5a3a1c', 1), (0, 0, .55))
    for i, (x, y, z, r) in enumerate(((-.50, .18, .74, 4), (.02, .20, .74, -3), (-.24, .18, 1.02, 8))):
        with Grp((x, y, z), (0, 0, r)):
            box(.50, .52, .27, m, bev=.015); decal(bx, .49, .26, (0, -.262, 0)); decal(bx, .49, .50, (0, 0, .137), (-90, 0, 0))
    R = random.Random(3)
    def rd(p, r):
        with Grp(p, r, .62):
            lathe([(.001, 0), (.105, 0), (.11, .02), (.09, .04), (.09, .06), (.10, .07), (.10, .46), (.09, .50)], b, seg=28, sharp=40); lathe([(.09, .48), (.09, .58), (.06, .70), (.001, .75)], c, seg=28, sm=4, sharp=180)
    for i in range(34):
        rd((R.uniform(-.72, .72), R.uniform(-.46, -.18), .64 + R.uniform(0, .10)), (R.uniform(60, 120), 0, R.uniform(0, 360)))
    for i in range(12):
        rd((.42 + (i % 4) * .105, .05 + (i // 4) * .11, .60), (0, 0, 0))


@item('gd_lux', **OPT)
def f():
    crate('FINE GOODS', c=('#7a3a24', '#34140a')); v = cloth('#5a1424', weave=60, sheen=.9); g = gold(.16); o = box(1.72, 1.06, .16, v, (0, 0, .82), bev=.06, seg=4); disp(o, .10, 2.2, 3)
    with Grp((-.52, .06, .84), (0, 0, 10), .52):
        P = [(.40, 0), (.46, .05), (.46, .95), (.40, 1.22), (.24, 1.58), (.17, 1.80), (.165, 2.1), (.20, 2.2)]; lathe([(.001, 0)] + catmull(P, 5) + [(.001, 2.2)], glass('#2e5a34')); lathe([(.001, .03)] + [(r * .9, z) for r, z in P[1:4]], plain('#1c3a1e', .1, coat=1)); wrap(label([('BRUT', 200, None, 'kalin')], 500, 380, '#f0e6cc', '#1e2a14', '#b08a2a'), .468, .28, .84, (-70, 70)); lathe([(.215, 1.62), (.19, 1.80), (.185, 2.05), (.23, 2.20), (.10, 2.42), (.001, 2.43)], g, sm=4)
    with Grp((.34, .10, .96)):    # şamdan
        lathe([(.001, 0), (.20, 0), (.20, .03), (.07, .08), (.05, .30), (.08, .36), (.05, .42), (.12, .50), (.12, .54), (.001, .54)], g, sm=0, sharp=50); cyl(.05, .30, plain('#f4ead0', .4, sss=.4), (0, 0, .52))
    P = catmull([(-.30, -.40, .96), (-.02, -.44, 1.0), (.26, -.36, .97), (.52, -.40, .98), (.74, -.24, .96)], 10); p = plain('#f4ece2', .12, coat=1, sss=.4); [sph(.048, p, q, seg=16) for q in P[::2]]
    with Grp((.70, .16, 1.02), (60, 0, -20), .30):
        lathe([(.001, -.17), (.95, -.08), (1.0, .02), (.90, .13), (.84, .08), (.001, .08)], g, sharp=40); V.disc(V.dial(), .85, (0, 0, .085))
