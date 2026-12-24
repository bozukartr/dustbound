"""Çevrimiçi rehberin çizimleri (tools/wiki-art.js çağırır).
Girdi: oyunun 3B modelinin pozlanmış üçgenleri. Çıktı: eşya çizimleriyle (tools/icons2d) aynı dilde hayvan ve at portreleri:
mat boya + sert kenarlı gölge + biçimi izleyen gravür taraması + kürk vuruşları + eli titreyen mürekkep kontur; zemin saydam."""
import argparse, os, sys, glob
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, binary_dilation, distance_transform_edt, maximum_filter, zoom

W0, H0, SS = 720, 560, 2                       # çıktının iki katında çizilir
INK = np.array([0x1c, 0x11, 0x0a]) / 255
KESIM = 12.6                                  # portrenin alt sınırı (modelin birimi; göz 22)
KAGIT = np.array([0xe2, 0xcf, 0x9f]) / 255


def noise(h, w, cell, seed):
    r = np.random.default_rng(seed)
    a = r.random((int(h / cell) + 3, int(w / cell) + 3))
    return zoom(a, cell, order=3)[:h, :w] * 2 - 1


def raster(V, w, h, pad=.07):
    """üçgenleri derinlik tamponuyla tarar: normal, renk, derinlik ve maske"""
    P = V[:, :3].copy(); lo, hi = P.min(0), P.max(0)
    s = min(w * (1 - 2 * pad) / (hi[0] - lo[0]), h * (1 - 2 * pad) / (hi[1] - lo[1]))
    X = (P[:, 0] - (lo[0] + hi[0]) / 2) * s + w / 2
    Y = h * (1 - pad) - (P[:, 1] - lo[1]) * s
    Z = P[:, 2] * s
    zb = np.full((h, w), -1e9, np.float32); buf = np.zeros((h, w, 6), np.float32)
    T = np.arange(len(V)).reshape(-1, 3)
    for a, b, c in T:
        x0, x1 = int(max(0, np.floor(min(X[a], X[b], X[c])))), int(min(w - 1, np.ceil(max(X[a], X[b], X[c]))))
        y0, y1 = int(max(0, np.floor(min(Y[a], Y[b], Y[c])))), int(min(h - 1, np.ceil(max(Y[a], Y[b], Y[c]))))
        if x1 < x0 or y1 < y0: continue
        d = (Y[b] - Y[c]) * (X[a] - X[c]) + (X[c] - X[b]) * (Y[a] - Y[c])
        if abs(d) < 1e-9: continue
        xx, yy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
        u = ((Y[b] - Y[c]) * (xx - X[c]) + (X[c] - X[b]) * (yy - Y[c])) / d
        v = ((Y[c] - Y[a]) * (xx - X[c]) + (X[a] - X[c]) * (yy - Y[c])) / d
        q = 1 - u - v; ok = (u >= -.001) & (v >= -.001) & (q >= -.001)
        if not ok.any(): continue
        z = u * Z[a] + v * Z[b] + q * Z[c]; sub = zb[y0:y1 + 1, x0:x1 + 1]; ok &= z > sub
        if not ok.any(): continue
        sub[ok] = z[ok]
        val = u[..., None] * V[a, 3:9] + v[..., None] * V[b, 3:9] + q[..., None] * V[c, 3:9]
        buf[y0:y1 + 1, x0:x1 + 1][ok] = val[ok]
    n = buf[..., :3]; n = n / np.maximum(1e-6, np.linalg.norm(n, axis=-1, keepdims=True))
    return n, buf[..., 3:], zb, zb > -1e8


def egri(V, L=3):
    """köşeli ağı yumuşatır: her üçgen köşe normallerine göre kavisli küçük üçgenlere bölünür (PN üçgenleri)"""
    T = V.reshape(-1, 3, 9); T = T[np.linalg.norm(np.cross(T[:, 1, :3] - T[:, 0, :3], T[:, 2, :3] - T[:, 0, :3]), axis=1) > 1e-9]
    P, N = T[:, :, :3], T[:, :, 3:6]; N = N / np.maximum(1e-6, np.linalg.norm(N, axis=2, keepdims=True))
    w = lambda i, j: ((P[:, j] - P[:, i]) * N[:, i]).sum(1, keepdims=True)
    b = lambda i, j: (2 * P[:, i] + P[:, j] - w(i, j) * N[:, i]) / 3
    b210, b120, b021, b012, b102, b201 = b(0, 1), b(1, 0), b(1, 2), b(2, 1), b(2, 0), b(0, 2)
    E = (b210 + b120 + b021 + b012 + b102 + b201) / 6; b111 = E + (E - P.mean(1)) / 2
    def at(u, v):
        q = 1 - u - v
        p = P[:, 0] * q ** 3 + P[:, 1] * u ** 3 + P[:, 2] * v ** 3 + 3 * (b210 * q * q * u + b120 * q * u * u + b201 * q * q * v + b021 * u * u * v + b102 * q * v * v + b012 * u * v * v) + 6 * b111 * u * v * q
        r = T[:, 0, 3:] * q + T[:, 1, 3:] * u + T[:, 2, 3:] * v
        return np.concatenate([p, r], 1)
    G = {(i, j): at(i / L, j / L) for i in range(L + 1) for j in range(L + 1 - i)}; O = []
    for i in range(L):
        for j in range(L - i):
            O.append(np.stack([G[i, j], G[i + 1, j], G[i, j + 1]], 1))
            if i + j < L - 1: O.append(np.stack([G[i + 1, j], G[i + 1, j + 1], G[i, j + 1]], 1))
    return np.concatenate(O).reshape(-1, 9).astype(np.float32)


def warp(a, dx, dy):
    h, w = a.shape[:2]; yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); c = [yy + dy, xx + dx]
    if a.ndim == 2: return map_coordinates(a, c, order=1, mode='nearest')
    return np.stack([map_coordinates(a[..., i], c, order=1, mode='nearest') for i in range(a.shape[2])], -1)


def smooth(a, lo, hi): t = np.clip((a - lo) / (hi - lo), 0, 1); return t * t * (3 - 2 * t)


def ciz(job):
    src, dst, name = job
    V = np.fromfile(src, np.float32).reshape(-1, 9); seed = sum(map(ord, name)); kisi = name.startswith('p-'); W, H = (560, 640) if kisi else (W0, H0); w, h = W * SS, H * SS
    if kisi:                                 # göğüs portresi: omuzların altı alınmaz
        T = V.reshape(-1, 3, 9); V = T[T[:, :, 1].max(1) > KESIM].reshape(-1, 9); V[:, 1] = np.maximum(V[:, 1], KESIM)
    fur = name.startswith('a-') and not any(k in name for k in ('gator', 'snake', 'turkey', 'chicken', 'whorse'))
    n, col, z, m = raster(egri(V, 1 if 'rabbit' in name else 3), w, h)
    M = m.astype(np.float32); k = SS
    # el titremesi: bütün katmanlar aynı yavaş gürültüyle kayar
    jx, jy = noise(h, w, 46 * k, seed) * 1.7 * k + noise(h, w, 13 * k, seed + 1) * .5 * k, noise(h, w, 46 * k, seed + 2) * 1.7 * k + noise(h, w, 13 * k, seed + 3) * .5 * k
    # ışık: sol üst ön
    L = np.array([-.52, .66, .54]); L = L / np.linalg.norm(L)
    lam = (n * L).sum(-1)
    zf = np.where(m, z, np.nan); zs = np.where(m, z, z[m].min())
    # kapanma: çevresinden geride kalan yüzey koyulaşır (karın altı, bacak arası)
    wsum = gaussian_filter(M, 16 * k); occ = np.clip((gaussian_filter(np.where(m, z, 0), 16 * k) / np.maximum(wsum, 1e-3) - zs) / (34 * k), 0, 1) * m
    ton = np.clip(.5 + .5 * lam, 0, 1) - .34 * occ
    nz = noise(h, w, 9 * k, seed + 4) * .035 + noise(h, w, 30 * k, seed + 5) * .03
    # boya: renk biraz sıcak ve kâğıda yakın; üç ton (ışık, yerel, gölge), kenarları sert
    c = np.clip(col, 0, 1) ** .84; g = c.mean(-1, keepdims=True); c = np.clip(g + (c - g) * 1.12, 0, 1)
    c = c * .9 + KAGIT * .1; c = np.clip(c, .11, .94)
    sh = 1 - smooth(ton + nz, .47, .505); deep = 1 - smooth(ton + nz, .27, .30); hi = smooth(ton + nz * 1.4, .895, .925)
    dark = c * np.array([.60, .54, .55]); vdark = c * np.array([.40, .34, .36])
    p = c * (1 - sh[..., None] * .62) + dark * sh[..., None] * .62
    p = p * (1 - deep[..., None] * .6) + vdark * deep[..., None] * .6
    p = p + (np.minimum(1, c * 1.25 + .13) - p) * hi[..., None] * .55
    p *= (1 + noise(h, w, 22 * k, seed + 6) * .045 + noise(h, w, 4 * k, seed + 7) * .025)[..., None]
    ink = np.zeros((h, w), np.float32)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    # gravür taraması: çizgiler yüzeyin dönüşüyle bükülür, tonla kalınlaşır
    nx, ny = gaussian_filter(n[..., 0] * m, 3 * k), gaussian_filter(n[..., 1] * m, 3 * k)
    st = 4.6 * k
    f1 = (xx * .62 + yy * .78 + (nx * 26 - ny * 20) * k) / st; t1 = np.abs(f1 - np.floor(f1) - .5) * 2
    th1 = np.clip((.56 - ton - nz) * 1.7, 0, .62)
    ink = np.maximum(ink, smooth(t1, 1 - th1, 1 - th1 + .22) * (th1 > .03) * .92)
    f2 = (xx * -.55 + yy * .83 + (nx * 20 + ny * 24) * k) / (st * 1.05); t2 = np.abs(f2 - np.floor(f2) - .5) * 2
    th2 = np.clip((.31 - ton - nz) * 1.9, 0, .5)
    ink = np.maximum(ink, smooth(t2, 1 - th2, 1 - th2 + .22) * (th2 > .03) * .85)
    # kürk: gövde boyunca kısa, ucu incelen vuruşlar
    if fur:
        r = np.random.default_rng(seed + 9); ys, xs = np.nonzero(m & (np.abs(n[..., 2]) > .22)); N = min(3400, len(ys) // 130); I = r.choice(len(ys), N, False)
        F = np.zeros((h, w), np.float32)
        for q in I:
            y, x = float(ys[q]), float(xs[q]); a0 = ny[ys[q], xs[q]]; b0 = nx[ys[q], xs[q]]
            if r.random() > .25 + .9 * np.clip(.8 - ton[ys[q], xs[q]], 0, 1): continue
            ln = r.uniform(7, 15) * k; dx, dy = -.86 - .3 * b0, .30 - .75 * a0 * .4; q2 = np.hypot(dx, dy); dx, dy = dx / q2, dy / q2
            for t in np.linspace(0, 1, int(ln)):
                X, Y = x + dx * ln * t, y + dy * ln * t + 3 * k * t * t; rr = (1.05 * (1 - t) + .15) * k * .62
                x0, y0 = int(X - 2), int(Y - 2)
                if x0 < 0 or y0 < 0 or x0 + 5 > w or y0 + 5 > h: break
                g_ = np.hypot(np.arange(x0, x0 + 5)[None] - X, np.arange(y0, y0 + 5)[:, None] - Y)
                F[y0:y0 + 5, x0:x0 + 5] = np.maximum(F[y0:y0 + 5, x0:x0 + 5], np.clip(rr - g_ + .6, 0, 1))
        ink = np.maximum(ink, F * M * .8)
    # iç çizgiler: derinlik basamağı, sert kıvrım ve renk sınırı
    dz = np.maximum(np.abs(np.roll(zs, 1, 0) - zs), np.abs(np.roll(zs, 1, 1) - zs)); slope = np.hypot(*np.gradient(gaussian_filter(zs, 1.2 * k)))
    e = (dz > np.maximum(5.5 * k, slope * 0 + 5.5 * k)) & m
    e &= ~binary_dilation(~m, iterations=2 * k)
    lum = gaussian_filter(col.mean(-1), 1.0 * k); gl = np.hypot(*np.gradient(lum)); ec = (gl > .055 / k) & m & ~binary_dilation(~m, iterations=2 * k)
    D = distance_transform_edt(~e); var = 1 + .45 * noise(h, w, 34 * k, seed + 11)
    ink = np.maximum(ink, np.clip(1.15 * k * var - D + .5, 0, 1) * M)
    if ec.any(): ink = np.maximum(ink, np.clip(.45 * k * var - distance_transform_edt(~ec) + .5, 0, 1) * M * .55)
    # dış kontur: gölge tarafında kalın
    d_in = distance_transform_edt(m); d_out = distance_transform_edt(~m); ed = np.where(m, -d_in, d_out)
    gx, gy = np.gradient(gaussian_filter(M, 5 * k)); side = np.clip((-(gx) * .75 - gy * .55) * 26 * k * -1, -1, 1)
    lw = (2.0 + .75 * side + .5 * noise(h, w, 40 * k, seed + 12)) * k
    out = np.clip(lw - np.abs(ed + .2 * k) + .5, 0, 1)
    ink = np.maximum(ink, out)
    A = np.clip(M + out, 0, 1)
    img = np.where(m[..., None], p, INK) * (1 - ink[..., None]) + INK * ink[..., None]
    img, A = warp(img, jx, jy), warp(A, jx, jy)
    if kisi: return portre(img, A, dst, name, seed)
    # yer: ayakların altında yatay taramalı gölge ve birkaç ot
    G = np.zeros((h, w), np.float32); r = np.random.default_rng(seed + 20); base = np.nonzero(m.any(1))[0].max(); cols = np.nonzero(m[int(base - 30 * k):base + 1].any(0))[0]
    x0, x1 = cols.min() - 22 * k, cols.max() + 34 * k; cx, hw = (x0 + x1) / 2, (x1 - x0) / 2
    for i in range(9):
        y = base - 13 * k + i * 4.4 * k; u = (i - 3.4) / 5.4; half = hw * np.sqrt(max(0, 1 - u * u)) * r.uniform(.9, 1.05); xs0 = cx - half + r.uniform(-9, 9) * k; X = xs0
        while X < cx + half:
            seg = r.uniform(34, 120) * k; xe = min(X + seg, cx + half)
            for px in np.arange(X, xe, 1.0):
                t = (px - X) / max(1, xe - X); rr = (.95 * np.sin(np.pi * min(1, .08 + t * .92)) + .12) * k * .8; yy_ = y + np.sin(px * .02 / k + i) * 1.0 * k; a, b = int(yy_ - 2), int(px)
                if 0 <= b < w and 0 <= a < h - 5: G[a:a + 5, b] = np.maximum(G[a:a + 5, b], np.clip(rr - np.abs(np.arange(a, a + 5) - yy_) + .5, 0, 1))
            X = xe + r.uniform(5, 16) * k
    for _ in range(16):
        bx = r.uniform(x0 - 6 * k, x1 + 10 * k); by = base + r.uniform(-2, 13) * k
        for _b in range(r.integers(3, 6)):
            an = r.uniform(-.55, .55); ln = r.uniform(9, 21) * k
            for t in np.linspace(0, 1, int(ln)):
                X, Y = bx + np.sin(an) * ln * t * (1 + .5 * t), by - np.cos(an) * ln * t; rr = (1.0 * (1 - t) + .15) * k * .75; a, b = int(Y - 2), int(X - 2)
                if 0 <= a < h - 5 and 0 <= b < w - 5: G[a:a + 5, b:b + 5] = np.maximum(G[a:a + 5, b:b + 5], np.clip(rr - np.hypot(np.arange(b, b + 5)[None] - X, np.arange(a, a + 5)[:, None] - Y) + .5, 0, 1))
    G *= .8
    a2 = A + G * (1 - A); rgb = (img * A[..., None] + INK * (G * (1 - A))[..., None]) / np.maximum(a2, 1e-4)[..., None]
    im = np.concatenate([np.clip(rgb, 0, 1), a2[..., None]], -1)
    sz, b = kucult(im, dst, W, H)
    return name, sz, b


def kucult(im, dst, W, H, ust=14, alt=10):
    pm = im.copy(); pm[..., :3] *= pm[..., 3:]
    pm = pm.reshape(H, SS, W, SS, 4).mean((1, 3)); al = pm[..., 3:]; pm[..., :3] = pm[..., :3] / np.maximum(al, 1e-4)
    I = Image.fromarray((np.clip(pm, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA')
    bb = I.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox(); I = I.crop((0, max(0, bb[1] - ust), W, min(H, bb[3] + alt)))
    I.save(dst, 'WEBP', quality=86, method=6, alpha_quality=88)
    return I.size, os.path.getsize(dst)


def portre(img, A, dst, name, seed):
    """göğüs portresi: aşağıda boya biter, omuzlar gravür çizgileriyle kâğıda karışır"""
    h, w = A.shape; k = SS; yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    u = yy / h - .16 * ((xx / w - .5) * 2) ** 2 * -1 + noise(h, w, 60 * k, seed + 30) * .018       # kenarlarda daha erken biter
    boya = 1 - smooth(u, .80, .93)
    f = (yy * .94 + xx * .34 + noise(h, w, 50 * k, seed + 31) * 3 * k) / (5.0 * k); t = np.abs(f - np.floor(f) - .5) * 2
    kal = np.clip(1 - smooth(u, .80, 1.04), 0, 1); cizgi = smooth(t, 1 - .52 * kal, 1 - .52 * kal + .2) * (kal > .02) * A
    a2 = np.maximum(A * boya, cizgi * .9 * (u > .78)); mix = np.where(a2 > 1e-4, np.clip(A * boya / np.maximum(a2, 1e-4), 0, 1), 0)[..., None]
    sz, b = kucult(np.concatenate([np.clip(img * mix + INK * (1 - mix), 0, 1), a2[..., None]], -1), dst, w // SS, h // SS)
    return name, sz, b


def main():
    A = argparse.ArgumentParser(); A.add_argument('--in', dest='src'); A.add_argument('--out'); A.add_argument('--icons'); A.add_argument('--no-items', action='store_true'); a = A.parse_args()
    J = [(f, os.path.join(a.out, 'canli', os.path.basename(f)[:-4] + '.webp'), os.path.basename(f)[:-4]) for f in sorted(glob.glob(os.path.join(a.src, '*.bin')))]
    with ProcessPoolExecutor(min(4, os.cpu_count() or 1)) as ex:
        for nm, sz, b in ex.map(ciz, J): print(f'  {nm} {sz[0]}×{sz[1]} {b / 1024:.0f} KB', flush=True)
    if not a.no_items:
        # eşya ve silahlar: büyük çizim olduğu gibi, küçük boy 96 px yüksekliğinde
        os.makedirs(os.path.join(a.out, 'esya'), exist_ok=True); os.makedirs(os.path.join(a.out, 'k'), exist_ok=True); n = 0
        for f in sorted(glob.glob(os.path.join(a.icons, 'b', '*.webp'))):
            im = Image.open(f).convert('RGBA'); b = os.path.basename(f)
            with open(f, 'rb') as s, open(os.path.join(a.out, 'esya', b), 'wb') as d: d.write(s.read())
            k = 96 / im.height; im.resize((max(1, round(im.width * k)), 96), Image.LANCZOS).save(os.path.join(a.out, 'k', b), 'WEBP', quality=84, method=6); n += 1
        print(f'  {n} eşya çizimi')


if __name__ == '__main__':
    main()
