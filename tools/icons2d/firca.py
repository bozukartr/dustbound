"""Çizim atölyesi: arayüzdeki bütün eşya görselleri burada elle çizilmiş gibi üretilir (dönemin renkli taş baskısı ve ucuz roman kapakları).
Bir eşya = @item ile kayıtlı işlev. Tuval 100 × 100 birimdir (geniş silahlar 200 × 100), y aşağı. Her biçim için motor kendisi:
  mat boya (hafif lekeli) + sağ alta sert kenarlı gölge + gölgede ucu incelen gravür taraması + sol üstte kırık fırça ışığı + eli titreyen mürekkep kontur çeker."""
import math, os, random, re, tempfile, atexit, shutil
import numpy as np
import skia
from scipy.ndimage import gaussian_filter, shift as _shift, zoom, distance_transform_edt

ITEMS = {}
U = 5.12                      # birim başına piksel (512'lik tuval)
PAY = 22                      # tuvalin çevresindeki boşluk (kontur ve kâğıt kenarı kesilmesin)
INK = '#1c110a'
TMP = tempfile.mkdtemp(prefix='cizim_'); atexit.register(shutil.rmtree, TMP, True)
# palet: mat, sıcak, sınırlı
P = dict(krem='#f0e3c4', kagit='#e2cf9f', hardal='#d29a38', altin='#dfa93f', pas='#b5562b', kiremit='#a63f28', bordo='#7d2419', deri='#93602f', kahve='#6b4122', koyu='#40271a', siyah='#2b211c',
         zeytin='#7c7f3d', yesil='#54713a', ada='#a3ab7c', cam='#5d8579', deniz='#3d6a70', lacivert='#31496a', gok='#86a3a8', celik='#8d979b', acik='#c6cbc4', demir='#565b5e', pembe='#cf8f7e', ten='#d9a06c', mor='#7a5a78', beyaz='#f7f0de')


def item(*ids, **o):
    def d(f):
        for i in ids:
            ITEMS[i] = (f, o)
        return f
    return d


def rgb(c):
    if isinstance(c, str):
        c = P.get(c, c).lstrip('#')
        return np.array([int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)])
    return np.array(c, float)


def mix(a, b, t):
    return rgb(a) * (1 - t) + rgb(b) * t


# ------------------------------------------------------------------ yollar (nokta dizileri)
def svg(d, n=14):
    """SVG yolunu kapalı/açık nokta dizilerine açar"""
    tok = re.findall(r'[MmLlHhVvQqTtCcSsZz]|-?\d*\.?\d+', d)
    out, cur, i, x, y, sx, sy, px, py, cmd = [], [], 0, 0, 0, 0, 0, 0, 0, None

    def g():
        nonlocal i
        i += 1
        return float(tok[i - 1])
    while i < len(tok):
        if tok[i].isalpha():
            cmd = tok[i]; i += 1
            if cmd in 'Zz':
                if cur:
                    out.append(cur + [cur[0]]); cur = []
                x, y = sx, sy
                continue
        r, c = cmd.islower(), cmd.upper()
        if c == 'M':
            if cur:
                out.append(cur)
            a, b = g(), g(); x, y = (x + a, y + b) if r else (a, b); sx, sy = x, y; cur = [(x, y)]; cmd = 'l' if r else 'L'; px, py = x, y
        elif c in 'LHV':
            a = g() if c != 'V' else (0 if r else x); b = g() if c != 'H' else (0 if r else y)
            nx, ny = (x + a, y + b) if r else (a, b); k = max(1, int(math.hypot(nx - x, ny - y) / 4))
            cur += [(x + (nx - x) * j / k, y + (ny - y) * j / k) for j in range(1, k + 1)]; x, y = nx, ny; px, py = x, y
        else:
            if c == 'Q':
                a, b, nx, ny = g(), g(), g(), g()
                if r:
                    a, b, nx, ny = a + x, b + y, nx + x, ny + y
                q = [(a, b)]
            elif c == 'T':
                a, b = 2 * x - px, 2 * y - py; nx, ny = g(), g(); nx, ny = (nx + x, ny + y) if r else (nx, ny); q = [(a, b)]
            elif c == 'C':
                v = [g() for _ in range(6)]; v = [w + (x if k % 2 == 0 else y) for k, w in enumerate(v)] if r else v; q = [(v[0], v[1]), (v[2], v[3])]; nx, ny = v[4], v[5]
            else:
                v = [g() for _ in range(4)]; v = [w + (x if k % 2 == 0 else y) for k, w in enumerate(v)] if r else v; q = [(2 * x - px, 2 * y - py), (v[0], v[1])]; nx, ny = v[2], v[3]
            for j in range(1, n + 1):
                t = j / n
                if len(q) == 1:
                    cur.append(((1 - t) ** 2 * x + 2 * (1 - t) * t * q[0][0] + t * t * nx, (1 - t) ** 2 * y + 2 * (1 - t) * t * q[0][1] + t * t * ny))
                else:
                    cur.append(tuple((1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3 * p3 for p0, p1, p2, p3 in ((x, q[0][0], q[1][0], nx), (y, q[0][1], q[1][1], ny))))
            px, py = q[-1]; x, y = nx, ny
    if cur:
        out.append(cur)
    return out


def ell(x, y, rx, ry=None, rot=0, n=48, a0=0, a1=360):
    ry = rx if ry is None else ry; c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot)); o = []
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n); u, v = rx * math.cos(a), ry * math.sin(a); o.append((x + u * c - v * s, y + u * s + v * c))
    return [o]


def rect(x, y, w, h, r=0):
    r = min(r, w / 2, h / 2)
    if r <= 0:
        return svg(f'M{x} {y}H{x + w}V{y + h}H{x}Z')
    return svg(f'M{x + r} {y}H{x + w - r}Q{x + w} {y} {x + w} {y + r}V{y + h - r}Q{x + w} {y + h} {x + w - r} {y + h}H{x + r}Q{x} {y + h} {x} {y + h - r}V{y + r}Q{x} {y} {x + r} {y}Z', 6)


def poly(*q):
    """düz kenarlı kapalı biçim"""
    return svg('M' + 'L'.join(f'{x} {y}' for x, y in q) + 'Z')


def smooth(Q, n=8, closed=False):
    Q = [tuple(map(float, q)) for q in Q]; m = len(Q)
    if m < 3:
        return Q
    o = []
    for i in range(m if closed else m - 1):
        a, b, c, d = (Q[(i - 1) % m], Q[i], Q[(i + 1) % m], Q[(i + 2) % m]) if closed else (Q[max(0, i - 1)], Q[i], Q[i + 1], Q[min(m - 1, i + 2)])
        for k in range(n):
            t = k / n; o.append(tuple(.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t ** 3) for p, q, r, s in zip(a, b, c, d)))
    o.append(Q[0] if closed else Q[-1]); return o


def ribbon(Q, w, prof=None, sm=8):
    """yol boyunca şerit (sap, ip, namlu, kol): w kalınlık, prof(t) → çarpan"""
    Q = smooth(Q, sm) if sm else [tuple(q) for q in Q]; n = len(Q); L, R = [], []
    for i, (x, y) in enumerate(Q):
        a, b = Q[max(0, i - 1)], Q[min(n - 1, i + 1)]; dx, dy = b[0] - a[0], b[1] - a[1]; l = math.hypot(dx, dy) or 1; k = w / 2 * (prof(i / (n - 1)) if prof else 1)
        L.append((x - dy / l * k, y + dx / l * k)); R.append((x + dy / l * k, y - dx / l * k))
    o = L + R[::-1]; return [o + [o[0]]]


def tr(S, dx=0, dy=0, rot=0, s=1, cx=50, cy=50, sx=None, sy=None):
    """döndür, ölçekle, taşı (merkez cx, cy)"""
    S = svg(S) if isinstance(S, str) else S
    c, q = math.cos(math.radians(rot)), math.sin(math.radians(rot)); sx = s if sx is None else sx; sy = s if sy is None else sy
    return [[(cx + ((x - cx) * sx * c - (y - cy) * sy * q) + dx, cy + ((x - cx) * sx * q + (y - cy) * sy * c) + dy) for x, y in p] for p in S]


# ------------------------------------------------------------------ tuval
def _noise(h, w, cell, seed):
    R = np.random.default_rng(seed); a = R.random((int(h / cell) + 3, int(w / cell) + 3)); return zoom(a, cell, order=3)[:h, :w]


_DOKU = {}


def _doku(h, w):
    """kâğıt, leke ve el titremesi dokuları (tuval boyu başına bir kez)"""
    if (h, w) not in _DOKU:
        _DOKU[h, w] = dict(leke=(_noise(h, w, 60, 5) * .6 + _noise(h, w, 17, 6) * .4) - .5, kum=_noise(h, w, 2.2, 7) - .5, titrek=[_noise(h + 80, w + 80, 38, 11 + i) - .5 for i in range(2)], kuru=_noise(h, w, 5, 9), ince=_noise(h, w, 1.3, 21) - .5)
    return _DOKU[h, w]


class Tuval:
    def __init__(self, W=100, H=100):
        s = self; s.h, s.w = int(round((H + 2 * PAY) * U)), int(round((W + 2 * PAY) * U)); s.c = np.zeros((s.h, s.w, 3)); s.a = np.zeros((s.h, s.w)); s.k = np.zeros((s.h, s.w)); s.M = []
        d = _doku(s.h, s.w); s.leke, s.kum, s.titrek, s.kuru, s.ince = d['leke'], d['kum'], d['titrek'], d['kuru'], d['ince']
        yy, xx = np.mgrid[0:s.h, 0:s.w]; s.xx, s.yy = xx / U - PAY, yy / U - PAY; s.ink_c = rgb(INK)

    # ---- dönüşüm yığını:  with t(rot=20, s=.5, dx=10): ...
    def __call__(self, **k):
        self.M.append(k); return self

    def __enter__(self):
        return self

    def __exit__(self, *a):
        self.M.pop()

    def _pts(s, S, wob=.32):
        S = svg(S) if isinstance(S, str) else S
        for k in reversed(s.M):
            S = tr(S, **k)
        S = [[(x + PAY, y + PAY) for x, y in p] for p in S]
        if not wob:
            return S
        o = []
        for p in S:
            q = []
            for x, y in p:
                i, j = int(min(s.h + 79, max(0, y * U + 40))), int(min(s.w + 79, max(0, x * U + 40))); q.append((x + s.titrek[0][i, j] * wob * 2, y + s.titrek[1][i, j] * wob * 2))
            o.append(q)
        return o

    # skia diziyi sahiplenmez: çizim okunana kadar s._bel tutar
    def _yuz(s):
        s._bel = np.zeros((s.h, s.w, 4), dtype=np.uint8); surf = skia.Surface(s._bel); return surf, surf.getCanvas(), skia.Paint(AntiAlias=True, Color=skia.ColorWHITE)

    def _al(s, surf):
        return surf.makeImageSnapshot().toarray()[..., 3].astype('f') / 255

    def _raster(s, S, width=0, cap=True):
        surf, cv, pt = s._yuz(); pa = skia.Path(); pa.setFillType(skia.PathFillType.kEvenOdd)
        for p in S:
            if len(p) < 2:
                continue
            pa.moveTo(p[0][0] * U, p[0][1] * U)
            for x, y in p[1:]:
                pa.lineTo(x * U, y * U)
        if width:
            pt.setStyle(skia.Paint.kStroke_Style); pt.setStrokeWidth(width * U); pt.setStrokeCap(skia.Paint.kRound_Cap if cap else skia.Paint.kButt_Cap); pt.setStrokeJoin(skia.Paint.kRound_Join)
        cv.drawPath(pa, pt); return s._al(surf)

    def _sh(s, m, dx, dy):
        return _shift(m, (dy * U, dx * U), order=1, mode='constant')

    def _rough(s, L, k=.42):
        """mürekkep kenarı: hafif pürüzlü"""
        return np.clip((gaussian_filter(L, .9) + s.kum * k * .5 - .36) * 4.2, 0, 1)

    def _ink(s, L, k=1.0):
        s.k = np.maximum(s.k, L * k); s.a = np.maximum(s.a, L * k)

    def maske(s, S):
        """biçimin maskesi (desen kırpmak için)"""
        return s._raster(s._pts(S))

    # ---- biçim
    def shape(s, S, col, sh=5.0, dark=.50, hatch=1.0, hl=2.6, light=.45, line=1.5, ang=None, step=2.5, wob=.32, leke=.16, clip=None):
        """sh: gölge genişliği (birim), hatch: tarama gücü, hl: ışık genişliği, ang: tarama açısı"""
        Q = s._pts(S, wob); m = s._raster(Q); m = m if clip is None else m * clip; c = rgb(col); C = np.broadcast_to(c, (s.h, s.w, 3)) * (1 + s.leke[..., None] * leke * 2)
        if sh:
            d1 = m * (1 - s._sh(m, -sh * .75, -sh)); d2 = m * (1 - s._sh(m, -sh * .30, -sh * .42))
            dc = c * (1 - dark) * np.array([1.02, .94, .92]) + rgb('#2a1830') * dark * .16; C = C * (1 - d1[..., None]) + dc * d1[..., None]; dd = dc * .66; C = C * (1 - d2[..., None] * .85) + dd * d2[..., None] * .85
        if hl:
            h = np.clip(m * s._sh(m, 1.5, 1.7) * (1 - s._sh(m, 1.5 + hl * .8, 1.7 + hl)) * (s.kuru > .30), 0, 1); h = gaussian_filter(h, .7)[..., None]; C = C * (1 - h) + (c * (1 - light) + rgb('beyaz') * light) * h
        s.c = s.c * (1 - m[..., None]) + C * m[..., None]; s.a = np.maximum(s.a, m); s.k = s.k * (1 - m)
        if hatch and sh:
            s.tara(m, (gaussian_filter(1 - s._sh(m, -sh * .9, -sh * 1.2), 2.2 * U) * 1.25 - .12) * hatch, ang, step)
        if line:
            s.kontur(Q, line, clip)
        return m

    def tara(s, m, t, ang=None, step=2.5):
        """gravür taraması: t tonu (0-1) çizgi kalınlığını belirler"""
        a = math.radians(-52 if ang is None else ang); ph = (s.xx * math.cos(a) + s.yy * math.sin(a)) / step + s.titrek[0][40:40 + s.h, 40:40 + s.w] * .55; w = np.abs((ph % 1) - .5) * 2
        k = np.clip(t, 0, 1) * .62; s._ink(np.clip((k - w) * step * U * .42 + .5, 0, 1) * (k > .05) * m, .88)

    def kontur(s, S, line=1.5, clip=None):
        """ışık tarafında ince, gölge tarafında kalın (S: _pts'ten geçmiş noktalar)"""
        L = s._raster(S, line); L = s._rough(np.maximum(L, s._sh(L, line * .26, line * .36))); s._ink(L if clip is None else L * clip)

    def cizgi(s, S, line=1.5, clip=None):
        """biçimin yalnız konturu"""
        s.kontur(s._pts(S), line, clip)

    def ink(s, Q, w=1.1, taper=True, sm=8, wob=.32, k=1.0, clip=None):
        """serbest mürekkep çizgisi; Q nokta dizisi ya da SVG yolu"""
        for p in (svg(Q) if isinstance(Q, str) else [Q]):
            if len(p) < 2:
                continue
            R = ribbon(p, w, (lambda t: max(.12, math.sin(math.pi * (.06 + .90 * t)) ** .6)) if taper else None, sm if not isinstance(Q, str) else 0); L = s._raster(s._pts(R, wob)); L = L if clip is None else L * clip; s._ink(s._rough(L, .3), k)

    def inks(s, L, w=1.0, **k):
        for q in L:
            s.ink(q, w, **k)

    def fill(s, S, col, wob=.32, k=1.0, clip=None):
        """gölgesiz, kontursuz düz leke (desen, parlaklık)"""
        m = s._raster(s._pts(S, wob)) * k; m = m if clip is None else m * clip; s.c = s.c * (1 - m[..., None]) + rgb(col) * (1 + s.leke[..., None] * .2) * m[..., None]; s.a = np.maximum(s.a, m); s.k = s.k * (1 - m); return m

    def strokes(s, L, col=INK, w=.9, clip=None, ink=False, k=1.0):
        """çok sayıda incelen fırça darbesi (kürk, ot): L = [(x, y, açı°, boy, kıvrım)]"""
        S = []
        for x, y, a, l, b in L:
            a = math.radians(a); dx, dy = math.cos(a) * l, math.sin(a) * l; nx, ny = -math.sin(a), math.cos(a); S.append(ribbon([(x, y), (x + dx * .5 + nx * b, y + dy * .5 + ny * b), (x + dx, y + dy)], w, lambda t: max(.08, 1 - t), 4)[0])
        surf, cv, pt = s._yuz()
        for p in s._pts(S, 0):
            q = skia.Path(); q.moveTo(p[0][0] * U, p[0][1] * U); [q.lineTo(x * U, y * U) for x, y in p[1:]]; cv.drawPath(q, pt)
        m = s._al(surf); m = m if clip is None else m * clip
        if ink:
            s._ink(m, k)
        else:
            m = m * k; s.c = s.c * (1 - m[..., None]) + rgb(col) * m[..., None]; s.a = np.maximum(s.a, m); s.k = s.k * (1 - m * .9)

    def text(s, t, x, y, size, col=INK, face='rye', rot=0, clip=None, maxw=None):
        """dönem yazısı, ortası (x, y)"""
        for k in reversed(s.M):
            (x, y), = tr([[(x, y)]], **k)[0]; rot += k.get('rot', 0); q = k.get('s', 1); size *= q; maxw = maxw * q if maxw else None
        x, y = x + PAY, y + PAY; f = skia.Font(_face(face), size * U)
        while maxw and f.measureText(t) > maxw * U and f.getSize() > 4:
            f.setSize(f.getSize() * .96)
        surf, cv, pt = s._yuz(); cv.translate(x * U, y * U); cv.rotate(rot); cv.drawString(t, -f.measureText(t) / 2, f.getSize() * .34, f, pt); m = s._al(surf)
        m = np.clip((gaussian_filter(m, .5) + s.kum * .35 - .3) * 2.4, 0, 1); m = m if clip is None else m * clip; s.c = s.c * (1 - m[..., None]) + rgb(col) * m[..., None]; s.k = s.k * (1 - m)

    # ---- bitiş
    def bitir(s, kenar=1.35):
        """renk kalıbı mürekkepten azıcık kayık basılır; dışta kalın kontur ve ince kâğıt kenarı"""
        from PIL import Image
        a = np.clip(s.a, 0, 1); d = distance_transform_edt(gaussian_filter(a, .8) < .5); hal = lambda r: np.clip((np.clip(1 - (d - r * U) / 1.6, 0, 1) - .5) * 3 + .5, 0, 1); dis, kg = hal(.95), hal(.95 + kenar)
        c = np.stack([s._sh(s.c[..., i], .35, .28) for i in range(3)], -1); full = np.clip(s._sh(s.a, .35, .28), 0, 1)[..., None]; c = c + (1 - full) * rgb('kagit')
        grain = (s.kum * .10 + s.ince * .07)[..., None]; c = np.clip(c * (1 + grain), 0, 1); k = (s.k * (1 - np.clip(s.kum, 0, 1) * .25))[..., None]; c = c * (1 - k) + s.ink_c * k
        o = np.broadcast_to(rgb('krem') * .97, c.shape) * (1 + grain * .6); o = o * (1 - dis[..., None]) + s.ink_c * dis[..., None]; o = o * (1 - a[..., None]) + c * a[..., None]
        return Image.fromarray((np.clip(np.concatenate([o, np.maximum(kg, a)[..., None]], -1), 0, 1) * 255 + .5).astype('uint8'), 'RGBA')


FACE = {'serif': 'old-standard-tt-normal-400-latin', 'rye': 'rye-normal-latin', 'fell': 'im-fell-english-sc-normal-latin', 'kalin': 'playfair-display-sc-normal-700-latin', 'el': 'pinyon-script-normal-400-latin', 'daktilo': 'special-elite-normal-latin'}
_F = {}


def _face(k):
    """oyunun kendi yazı tipleri (fonts/*.woff2); oyunda artık kullanılmayan el yazısı bu aracın yanında durur (font/)"""
    if k not in _F:
        from fontTools.ttLib import TTFont
        d = os.path.dirname(os.path.abspath(__file__)); p = os.path.join(d, 'font', FACE[k] + '.woff2'); t = TTFont(p if os.path.exists(p) else os.path.join(d, '..', '..', 'fonts', FACE[k] + '.woff2')); t.flavor = None; p = os.path.join(TMP, k + '.ttf'); t.save(p); _F[k] = skia.Typeface.MakeFromFile(p)
    return _F[k]


def ciz(id, out, size=256):
    """çizer, kareye oturtur, kaydeder"""
    from PIL import Image
    f, o = ITEMS[id]; wide = o.get('wide'); t = Tuval(200 if wide else 100, 100); f(t, id) if f.__code__.co_argcount > 1 else f(t)
    im = t.bitir(); im = im.crop(im.getchannel('A').point(lambda v: 255 * (v > 24)).getbbox()); W, H = size * (2 if wide else 1), size; k = min(W * .955 / im.width, H * .955 / im.height); q = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS); r = Image.new('RGBA', (W, H), (0, 0, 0, 0)); r.paste(q, ((W - q.width) // 2, (H - q.height) // 2)); r.save(out)
