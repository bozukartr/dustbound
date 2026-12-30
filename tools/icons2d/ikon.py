"""Başarım simgeleri: tek stil. Koyu zemin üstünde krem ve mürekkep, tek vurgu rengi (kiremit). Çizim firca.py iledir;
renkler sonda tek kalıba çekilir: parlaklık mürekkep → krem basamağına, kırmızılar vurguya. Zemin her simgede aynıdır."""
from firca import *

BAS = {}
ZEMIN, VURGU = '#22150e', '#b5472d'
AN, OR, KO, KR = 'krem', '#b08a5a', '#5a3c26', 'kiremit'     # ana, orta, koyu, vurgu
BASAMAK = [(0, INK), (.22, '#4a3120'), (.46, '#a98457'), (.66, '#dcc494'), (.84, '#f3e7c9'), (1, '#fbf3df')]


def basarim(id):
    def d(f):
        BAS[id] = f; return f
    return d


class Ikon(Tuval):
    def esya(s, id, dx=0, dy=0, rot=0, s_=1, **k):
        """hazır eşya çizimi (c_*.py), sahnenin içinde küçülüp döner"""
        with s(rot=rot, s=s_, dx=dx, dy=dy, **k):
            ITEMS[id][0](s)

    def shape(s, S, col, *a, line=1.5, **k):
        if not isinstance(S, Halka):
            return super().shape(S, col, *a, line=line, **k)
        m = super().shape(S, col, *a, line=0, **k); [s.cizgi(q, line) for q in S.kenar]; return m

    def temizle(s, S, w=2.2):
        """biçimin çevresinde zemin kadar boşluk açar: üst üste gelen parçalar ayrılır"""
        m = s._raster(s._pts(S), w * 2); m = np.maximum(m, s._raster(s._pts(S))); s.a *= 1 - m; s.k *= 1 - m; s.c *= (1 - m)[..., None]

    def _kalip(s, c):
        lum = np.clip((c @ np.array([.32, .54, .14]) - .04) * 1.12, 0, 1); x = [b[0] for b in BASAMAK]; R = np.stack([rgb(b[1]) for b in BASAMAK]); o = np.stack([np.interp(lum, x, R[:, i]) for i in range(3)], -1)
        r = np.clip((c[..., 0] / np.maximum(c[..., 1], .02) - 1.85) / .22, 0, 1) * np.clip((c[..., 0] - .16) / .1, 0, 1); v = rgb(VURGU) * np.clip(.42 + lum * 1.75, 0, 1.28)[..., None]; return o * (1 - r[..., None]) + v * r[..., None]

    def bitir(s, size=512):
        """(kare: Steam, saydam: oyun)"""
        from PIL import Image
        a = np.clip(s.a, 0, 1); al = _yum(a); c = s._kalip(s.c); k = (s.k * (1 - np.clip(s.kum, 0, 1) * .2))[..., None]; gr = (s.kum * .10 + s.ince * .06)[..., None]; c = np.clip(c * (1 + gr), 0, 1); c = c * (1 - k) + s.ink_c * k
        z = rgb(ZEMIN) * (1 + s.leke[..., None] * .5 + gr * .9); d = np.clip(np.hypot(s.xx - 50, s.yy - 50) / 74, 0, 1)[..., None]; z = z * (1.34 - .60 * d ** 1.6)
        u, v = int(PAY * U), int((PAY + 100) * U); kes = lambda q: q[u:v, u:v]; kare = Image.fromarray((np.clip(kes(z * (1 - a[..., None]) + c * a[..., None]), 0, 1) * 255 + .5).astype('uint8')).resize((size, size), Image.LANCZOS)
        d2 = distance_transform_edt(gaussian_filter(a, .8) < .5); dis = np.clip((np.clip(1 - (d2 - .8 * U) / 1.6, 0, 1) - .5) * 3 + .5, 0, 1)[..., None]; o = s.ink_c * (1 - a[..., None]) + c * a[..., None]; q = np.concatenate([o, np.maximum(dis, a[..., None])], -1)
        return kare, Image.fromarray((np.clip(kes(q), 0, 1) * 255 + .5).astype('uint8'), 'RGBA').resize((size, size), Image.LANCZOS)


def _yum(a):
    return gaussian_filter(a, .6)


def ayna(S, cx=50):
    """dikey eksende yansıt"""
    S = svg(S) if isinstance(S, str) else S; return [[(2 * cx - x, y) for x, y in p] for p in S]


def cift(t, f, cx=50):
    """aynı parçayı iki yana çizer: f(yön dönüşümü)"""
    f(lambda S: svg(S) if isinstance(S, str) else S)
    f(lambda S: ayna(S, cx))


def yildiz5(x, y, r, ic=.42, rot=-90):
    return poly(*[(x + math.cos(math.radians(rot + i * 36)) * (r if i % 2 == 0 else r * ic), y + math.sin(math.radians(rot + i * 36)) * (r if i % 2 == 0 else r * ic)) for i in range(10)])


def isinlar(t, x, y, r0, r1, n, w=2.2, col='krem', a0=0, a1=360, don=0, uc=.25):
    """uca doğru incelen ışınlar"""
    for i in range(n):
        a = math.radians(a0 + don + (a1 - a0) * i / (n if a1 - a0 == 360 else max(1, n - 1))); R = r1 if i % 2 == 0 else r0 + (r1 - r0) * .62; t.fill(ribbon([(x + math.cos(a) * r0, y + math.sin(a) * r0), (x + math.cos(a) * (r0 + R) / 2, y + math.sin(a) * (r0 + R) / 2), (x + math.cos(a) * R, y + math.sin(a) * R)], w, lambda u: 1 - (1 - uc) * u, 0), col, .15)


class Halka(list):
    """şerit + iç ve dış kenar: konturu ek yeri göstermez"""


def daire(x, y, r, w, ry=None):
    """halka"""
    h = Halka(ribbon([(x + r * math.cos(a), y + (ry or r) * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 60)], w, None, 0)); h.kenar = [ell(x, y, r + k * w / 2, (ry or r) + k * w / 2) for k in (1, -1)]; return h


def dal(P, w, uc=.12):
    """dibinden ucuna incelen boynuz, dal"""
    return ribbon(P, w, lambda u: 1.08 - (1.08 - uc) * u ** 1.3)


def ot(t, x0, x1, y, n, boy=9, col='krem', seed=3, w=1.7):
    R = random.Random(seed); [t.fill(ribbon([(x, y), (x + b * .3, y - h * .55), (x + b, y - h)], w, lambda u: 1 - .85 * u), col, .2) for x, b, h in ((x0 + (x1 - x0) * (i + .5) / n, R.uniform(-4, 4), boy * R.uniform(.6, 1.15)) for i in range(n))]


def genis(t, id, x, y, rot=0, s=.6, ters=False):
    """200 × 100'lük silah çizimini (x, y) ortasına koyar"""
    with t(cx=100, cy=50, rot=rot, sx=-s if ters else s, sy=s, dx=x - 100, dy=y - 50):
        ITEMS[id][0](t)


def ciz_basarim(id, out):
    f = BAS[id]; t = Ikon(100, 100); f(t); kare, say = t.bitir(); return kare, say
