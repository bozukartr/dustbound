"""Oyun masalarının destesi ve fişleri (poker, yirmi bir):  python kart.py [--root ../..] [--only J1,K0]
Çıktı: img/icons/kart.webp — 13 sütun × 4 sıra kart (A 2 … K; sıra: maça, kupa, sinek, karo; js/cards.js ile aynı) ve altta kart sırtı, altı fiş, dağıtıcı düğmesi.
Figürler iki yönlüdür: üst yarı çizilir, 180° döndürülüp altına eklenir. J genç kovboy, Q hanımefendi, K sığır baronu; giysi rengi takıma göre değişir."""
import os, sys, argparse
from firca import *
from PIL import Image

H = 140                       # kart 100 × 140 birim
CW, CH = 150, 210             # tabakadaki hücre
SUIT = {
    0: 'M50 6C58 24 88 40 88 62C88 76 77 84 66 82C60 81 56 78 54 74C55 84 59 91 66 96H34C41 91 45 84 46 74C44 78 40 81 34 82C23 84 12 76 12 62C12 40 42 24 50 6Z',
    1: 'M50 92C40 76 10 58 10 34C10 18 21 9 32 9C41 9 47 14 50 23C53 14 59 9 68 9C79 9 90 18 90 34C90 58 60 76 50 92Z',
    2: 'M50 6C61 6 69 14 69 25C69 31 67 35 63 39C67 37 71 36 75 36C86 36 94 44 94 55C94 66 86 74 75 74C66 74 59 70 55 63C55 78 58 89 66 96H34C42 89 45 78 45 63C41 70 34 74 25 74C14 74 6 66 6 55C6 44 14 36 25 36C29 36 33 37 37 39C33 35 31 31 31 25C31 14 39 6 50 6Z',
    3: 'M50 4C58 22 70 38 86 50C70 62 58 78 50 96C42 78 30 62 14 50C30 38 42 22 50 4Z',
}
COL = ['#231a16', '#a32a1c', '#231a16', '#b4321f']
GIY = [('#3d5670', '#c9a24a'), ('#8f2c20', '#e0c078'), ('#5c6a34', '#d29a38'), ('#a8642a', '#3d5a5c')]   # takımın giysi ve süs rengi
R = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']


def pip(t, s, x, y, k, rot=0, line=True):
    """takım işareti; k: boy (birim)"""
    S = tr(svg(SUIT[s]), dx=x - 50, dy=y - 50, s=k / 100, rot=rot)
    if line and k > 11:
        t.shape(S, COL[s], k * .06, dark=.42, hatch=.5 if k > 30 else 0, hl=k * .05 if k > 14 else 0, light=.4, line=.9 if k > 14 else .6, step=1.9)
    else:
        t.fill(S, COL[s], wob=.12)


def kose(t, r, s):
    """köşe yazısı: sayı ve takım (iki uçta)"""
    for rot in (0, 180):
        with t(rot=rot, cx=50, cy=70):
            t.text(R[r], 14.5 if r != 9 else 15.5, 17.5, 25 if r != 9 else 23, COL[s], 'rye', maxw=21 if r == 9 else 19); pip(t, s, 14.5, 37, 14.5, line=False)


def zemin(t):
    t.shape(rect(0, 0, 100, H, 7), '#f3e9d0', 1.6, dark=.16, hatch=0, hl=0, line=.9, wob=.12, leke=.07)


YER = {   # sayı kartlarında işaretlerin yeri (x: 0-1, y: 0-1)
    2: [(.5, 0), (.5, 1)], 3: [(.5, 0), (.5, .5), (.5, 1)], 4: [(0, 0), (1, 0), (0, 1), (1, 1)], 5: [(0, 0), (1, 0), (.5, .5), (0, 1), (1, 1)],
    6: [(0, 0), (1, 0), (0, .5), (1, .5), (0, 1), (1, 1)], 7: [(0, 0), (1, 0), (.5, .25), (0, .5), (1, .5), (0, 1), (1, 1)],
    8: [(0, 0), (1, 0), (.5, .25), (0, .5), (1, .5), (.5, .75), (0, 1), (1, 1)], 9: [(0, 0), (1, 0), (0, .333), (1, .333), (.5, .5), (0, .667), (1, .667), (0, 1), (1, 1)],
    10: [(0, 0), (1, 0), (.5, .167), (0, .333), (1, .333), (0, .667), (1, .667), (.5, .833), (0, 1), (1, 1)],
}


def yildiz(x, y, r, k=.44, n=5, a0=-90):
    return poly(*[(x + (r if i % 2 == 0 else r * k) * math.cos(math.radians(a0 + i * 180 / n)), y + (r if i % 2 == 0 else r * k) * math.sin(math.radians(a0 + i * 180 / n))) for i in range(n * 2)])


# ------------------------------------------------------------------ figürler (üst yarı: y 10-72)
TEN = '#dcae84'


def yuz(t, x, y, k=1.0, ten=TEN, bayan=False, yasli=False):
    """önden, hafif yana dönük yüz: çene, burun, göz çukurları, kaş; k ölçek"""
    with t(dx=x - 50, dy=y - 50, s=k):
        t.shape('M39 38C38 52 40 60 45 65C48 68 53 68 56 65C61 60 62 52 61 38C58 32 42 32 39 38Z' if not bayan else 'M40 38C39 52 42 60 47 65C49 67 52 67 54 65C59 60 61 52 60 38C57 32 43 32 40 38Z', ten, 3.4, dark=.34, hatch=.5, hl=1.4, line=1.05, step=1.7)
        for q, a in ((-1, 44.4), (1, 55.4)):
            t.ink([(a - 3.2, 47.2), (a, 45.7), (a + 3.0, 47.0)], 1.35 if not bayan else 1.5, sm=6); t.fill(ell(a + .2, 47.7, 1.35, 1.25), INK); t.fill(ell(a - .3, 47.2, .42), 'beyaz', wob=0)
            t.ink([(a - 3.6, 43.0 + (.4 if q < 0 else 0)), (a, 41.4), (a + 3.8, 42.8)], 1.5 if not bayan else .9, sm=6)
        t.ink([(50.6, 46), (52.4, 53), (50.0, 54.6), (48.4, 54.2)], .95, sm=6)
        if bayan:
            t.fill('M46.2 59.2C48 57.8 49.4 58.2 50.2 58.8C51 58.2 52.4 57.8 54.2 59.2C52.6 61.8 48 61.8 46.2 59.2Z', '#a8372a'); t.ink([(46.2, 59.2), (50.2, 59.7), (54.2, 59.2)], .6, sm=6)
            t.fill(ell(43.2, 54, 2.3, 1.5), '#cf8468', k=.45); t.fill(ell(57.0, 54, 2.0, 1.5), '#cf8468', k=.45)
        elif not yasli:
            t.ink([(46.4, 59.6), (50, 60.4), (54, 59.2)], 1.05, sm=6); t.ink([(48.6, 62.6), (51.6, 62.6)], .6, sm=0)


def sapka(t, x, y, k, c, serit, dik=1.0, egim=-4):
    """kovboy şapkası: tepe çukuru, bant, kıvrık siper"""
    with t(dx=x - 50, dy=y - 50, s=k, rot=egim):
        t.shape(f'M33 52C32 {40 - 8 * dik} 36 {27 - 9 * dik} 42 {27 - 9 * dik}C46 {27 - 9 * dik} 47 {31 - 9 * dik} 50 {31 - 9 * dik}C53 {31 - 9 * dik} 54 {27 - 9 * dik} 58 {27 - 9 * dik}C64 {27 - 9 * dik} 68 {40 - 8 * dik} 67 52Z', c, 5, hatch=.9, hl=2.2, line=1.25, step=1.9)
        t.shape('M33 47C42 51 58 51 67 47L67 53C58 57 42 57 33 53Z', serit, 1.6, hatch=0, hl=0, line=.9)
        t.shape('M14 47C20 57 34 60 50 60C66 60 80 57 86 47C84 58 70 66.5 50 66.5C30 66.5 16 58 14 47Z', c, 3.4, hatch=.8, hl=1.6, line=1.25, step=1.9)


def kovboy(t, s):
    A, B = GIY[s]
    t.shape('M18 76C18 62 26 55 38 52L62 52C74 55 82 62 82 76Z', '#e6d6b0', 5, hatch=.7, hl=2, line=1.3, step=2.1)                 # gömlek
    t.shape('M18 76C18 62 26 55 37 52.4L44 76Z', A, 5, hatch=.9, hl=2, line=1.2, step=2.1); t.shape('M82 76C82 62 74 55 63 52.4L56 76Z', A, 5, hatch=.9, hl=2, line=1.2, step=2.1)   # yelek
    for y in (62, 69):
        t.fill(ell(50, y, 1.1), INK)
    t.shape(rect(44.5, 44, 11, 12), TEN, 3, dark=.4, hatch=.6, hl=0, line=1)
    yuz(t, 50, 44, .74)
    t.shape('M39 34C37 38 37.6 42 38.6 45C39.8 43 40.4 39 41 35Z', '#6b4122', 1, hatch=0, hl=0, line=.8); t.shape('M61 34C63 38 62.4 42 61.4 45C60.2 43 59.6 39 59 35Z', '#6b4122', 1, hatch=0, hl=0, line=.8)
    sapka(t, 50, 25, .80, '#a47a4a', A)
    t.shape('M36 52C42 57 58 57 64 52C64 58 58 61 53 62L50 71L46 62C41 61 36 58 36 52Z', B, 3, hatch=.7, hl=1.4, line=1.15, step=1.8)       # boyun bağı
    for x, y in ((43, 57.4), (50, 59), (57, 57.2), (49.4, 65)):
        t.fill(ell(x, y, .8), '#f3e9d0', wob=0)
    t.shape(yildiz(71, 66, 5.2), B, 1.2, hatch=0, hl=.8, line=.8)


def hanim(t, s):
    A, B = GIY[s]
    t.shape('M16 76C18 64 24 58 34 55C40 52 42 50 43 46H57C58 50 60 52 66 55C76 58 82 64 84 76Z', TEN, 4, dark=.34, hatch=.5, hl=1.6, line=1.1, step=1.8)
    t.shape('M14 76C15 66 19 60 27 57.5C31 65 40 68.5 50 68.5C60 68.5 69 65 73 57.5C81 60 85 66 86 76Z', A, 5, hatch=.9, hl=2, line=1.25, step=2.1)
    for i in range(11):                                                                    # dantel yaka
        a = math.pi * (.08 + .84 * i / 10); t.shape(ell(50 - 24.5 * math.cos(a), 57.2 + 11.6 * math.sin(a), 3.0, 2.5), '#f3e9d0', .6, dark=.2, hatch=0, hl=0, line=.6)
    t.shape('M34 38C28 30 31 16 42 13C52 9 66 13 68 24C70 31 68 38 64 42C62 36 60 32 56 30H44C40 32 38 38 38 44C36 43 35 41 34 38Z', '#5a2f1a', 4, hatch=.9, hl=2.2, line=1.15, step=1.8)
    yuz(t, 50, 42, .74, bayan=True)
    t.shape('M37.6 36C37 28 42 24.5 50 24.5C58 24.5 63 28 62.4 36C59 31 56 29.4 50 29.4C44 29.4 41 31 37.6 36Z', '#6b3a20', 2, hatch=.7, hl=1.6, line=1, step=1.7)
    for x in (37.4, 62.6):
        t.shape(ell(x, 45.4, 1.25, 1.9), B, .5, hatch=0, hl=0, line=.6)
    t.shape('M43.6 53.2C47 55 53 55 56.4 53.2V56.4C53 58.2 47 58.2 43.6 56.4Z', INK, 0, hatch=0, hl=0, line=.5); t.shape(ell(50, 57.6, 1.7, 2.1), B, .5, hatch=0, hl=.4, line=.7)
    with t(rot=-9, cx=50, cy=22):                                                           # küçük şapka ve tüyler
        t.shape('M66 18C76 8 86 8 90 14C86 14 84 16 85 19C80 18 77 20 77 23C73 21 69 21 66 22Z', B, 2.4, hatch=.6, hl=1.2, line=1, step=1.7); t.ink([(66, 20), (76, 15), (87, 13)], .8)
        t.shape('M36 21C38 12 44 9 51 9C59 9 65 12 67 21Z', A, 3, hatch=.8, hl=1.6, line=1.1, step=1.8); t.shape('M29 20C38 24.6 64 24.6 73 20C71 27 62 28.6 51 28.6C40 28.6 31 27 29 20Z', A, 2, hatch=.7, hl=1.2, line=1.1, step=1.8)
        t.shape(ell(60, 19, 3.6), '#c4503a' if s != 1 else '#e6d6b0', 1, hatch=0, hl=.8, line=.8); t.ink([(58.6, 19), (60, 17.6), (61.4, 19), (60, 20.2)], .6)
    # elinde gül
    t.ink([(24, 74), (27, 66), (28.4, 60)], 1.4); t.shape(ell(28.6, 56.6, 4.4, 4.0), '#b23a28' if s != 1 else '#e6d6b0', 1.4, hatch=0, hl=1, line=.9); t.ink([(26.4, 56.6), (28.6, 54.4), (30.8, 56.6), (28.8, 58.4), (27.6, 57)], .7)


def baron(t, s):
    A, B = GIY[s]
    t.shape('M12 76C13 62 22 55 36 52H64C78 55 87 62 88 76Z', A, 5, hatch=.95, hl=2.2, line=1.3, step=2.1)                               # palto
    t.shape('M42 52H58L55 76H45Z', '#ece0c2', 2, dark=.3, hatch=0, hl=0, line=.9)
    t.shape('M36 51.5C32 58 31 66 33 76H44C42 68 42 60 44 53Z', '#5a3a24', 3, hatch=0, hl=0, line=1.15); t.shape('M64 51.5C68 58 69 66 67 76H56C58 68 58 60 56 53Z', '#5a3a24', 3, hatch=0, hl=0, line=1.15)   # kürk yaka
    t.strokes([(37 + (i % 3) * 2.2, 54 + i * 1.8, 100, 3.6, .4) for i in range(12)] + [(63 - (i % 3) * 2.2, 54 + i * 1.8, 80, 3.6, -.4) for i in range(12)], '#8a6038', .8)
    yuz(t, 50, 42.5, .77, ten='#d3a077', yasli=True)
    t.shape('M38.4 42C36.6 52 39 61 45 66C48 69 52 69 55 66C61 61 63.4 52 61.6 42C60.6 46 59.4 48.6 57 49.6C53 47.4 47 47.4 43 49.6C40.6 48.6 39.4 46 38.4 42Z', '#d9cfbb', 3.4, dark=.38, hatch=.5, hl=1.6, line=1.1, step=1.6)   # sakal
    t.shape('M50 48.4C46 46.8 41 48.4 38.6 52.6C42 53.6 47.6 53 50 50.8C52.4 53 58 53.6 61.4 52.6C59 48.4 54 46.8 50 48.4Z', '#ece4d2', 1.4, dark=.3, hatch=0, hl=.8, line=.95)
    t.strokes([(42 + i * 2.3, 55 + (i % 2), 94 - i * 1.4, 7, .3) for i in range(8)], INK, .55, ink=True, k=.8)
    sapka(t, 50, 23, .92, '#4a3526' if s in (1, 3) else '#8d8576', B, dik=1.15, egim=3)
    t.shape(yildiz(51, 21.5, 4.6), B, 1, hatch=0, hl=.8, line=.8)
    t.ink([(57, 62), (62, 66), (71, 67.5)], 1.0); t.ink([(56.6, 63.4), (62, 68), (71, 69)], .7)                                    # saat zinciri
    t.shape(ell(74, 68, 3.6), B, 1, hatch=0, hl=.8, line=.8)


FIG = {10: kovboy, 11: hanim, 12: baron}


def figurlu(t, r, s):
    A, B = GIY[s]
    x0, y0, w, h = 25.5, 11, 49 + 0, H - 22
    t.shape(rect(x0, y0, w, h, 2), mix(A, '#f3e9d0', .80), 0, hatch=0, hl=0, line=.9, wob=.15, leke=.10); pen = t.maske(rect(x0 + .4, y0 + .4, w - .8, h - .8, 1.6))
    L = Tuval(100, H)
    with L(dx=0, dy=1.5, s=.86, cx=50, cy=70, ):
        FIG[r](L, s)
    # üst yarı + 180° dönmüşü; arada eğik bir kuşak
    e = (L.yy - 70) + (L.xx - 50) * .30; ust = np.clip(-e * U + .5, 0, 1); a, k, c = L.a * ust, L.k * ust, L.c
    for c, a, k in ((c, a, k), (c[::-1, ::-1], a[::-1, ::-1], k[::-1, ::-1])):
        a = a * pen; k = k * pen; t.c = t.c * (1 - a[..., None]) + c * a[..., None]; t.k = t.k * (1 - a) + k
    ks = lambda o: (75.4 - 24.2, 70 + o)
    q = 24.4
    serit = poly((50 - q, 70 + q * .30 - 2.3), (50 + q, 70 - q * .30 - 2.3), (50 + q, 70 - q * .30 + 2.3), (50 - q, 70 + q * .30 + 2.3)); t.shape(serit, B, 0, hatch=0, hl=0, line=.9, wob=.1, clip=pen)
    for i in range(-4, 5):
        t.fill(ell(50 + i * 5.2, 70 - i * 5.2 * .30, .95), INK, wob=0, clip=pen)
    t.cizgi(rect(x0, y0, w, h, 2), 1.0)
    for rot in (0, 180):
        with t(rot=rot, cx=50, cy=70):
            pip(t, s, 34, 21, 12.5)


def kart(r, s):
    t = Tuval(100, H); zemin(t); n = r + 1
    if r == 0:
        k = 58 if s == 0 else 46
        if s == 0:                                                                          # maça ası: basımcının süsü
            for a in range(0, 360, 15):
                x, y = 50 + 34 * math.cos(math.radians(a)), 70 + 34 * math.sin(math.radians(a)); t.ink([(x, y), (50 + 38 * math.cos(math.radians(a)), 70 + 38 * math.sin(math.radians(a)))], .8, sm=0)
            t.cizgi(ell(50, 70, 33), .9); t.cizgi(ell(50, 70, 39.5), .7)
        pip(t, s, 50, 70, k)
        if s == 0:
            t.shape(yildiz(50, 71, 9.5), '#c9a24a', 1.4, hatch=0, hl=1, line=.9)
    elif n <= 10:
        x0, x1, y0, y1 = 34.5, 65.5, 26 if n > 3 else 30, H - (26 if n > 3 else 30)
        for u, v in YER[n]:
            pip(t, s, x0 + (x1 - x0) * u, y0 + (y1 - y0) * v, 20.5 if n < 9 else 18.5, 180 if v > .55 else 0)
    else:
        figurlu(t, r, s)
    kose(t, r, s); return t


def sirt():
    t = Tuval(100, H); zemin(t); c = '#7c2219'
    t.shape(rect(6, 6, 88, H - 12, 4), c, 0, hatch=0, hl=0, line=1.1, wob=.12, leke=.16); m = t.maske(rect(8.5, 8.5, 83, H - 17, 2.6)); K = '#ead9ae'
    for i in range(-14, 24):                                                                # baklava ağ
        for d in (1, -1):
            t.ink([(50 + (i - 5) * 9 - d * 80, -10), (50 + (i - 5) * 9 + d * 80, 150)], .55, False, sm=0, clip=m, k=.55)
    t.cizgi(rect(8.5, 8.5, 83, H - 17, 2.6), .8)
    t.shape(ell(50, 70, 27), c, 0, hatch=0, hl=0, line=1.1, wob=.1, leke=.16); t.fill(ell(50, 70, 25.6) + ell(50, 70, 24.2), K, wob=.08); t.fill(ell(50, 70, 9.4) + ell(50, 70, 8.0), K, wob=.08)
    for a in range(0, 360, 30):                                                             # araba tekerleği
        q = math.radians(a); t.fill(ribbon([(50 + 9 * math.cos(q), 70 + 9 * math.sin(q)), (50 + 24.6 * math.cos(q), 70 + 24.6 * math.sin(q))], 1.7, None, 0), K, wob=.08)
        q += math.radians(15); t.fill(ell(50 + 20.4 * math.cos(q), 70 + 20.4 * math.sin(q), 1.25), K, wob=0)
    t.fill(yildiz(50, 70, 6.2), K, wob=.08)
    for x, y in ((21, 24), (79, 24), (21, H - 24), (79, H - 24)):
        t.shape(ell(x, y, 8.4), c, 0, hatch=0, hl=0, line=.8, wob=.1, leke=.16); t.fill(ell(x, y, 7.2) + ell(x, y, 6.2), K, wob=.05); t.fill(yildiz(x, y, 4.6), K, wob=.05)
    for y in (24, H - 24):
        t.fill(poly((50, y - 6), (60, y), (50, y + 6), (40, y)) + poly((50, y - 3.4), (55.6, y), (50, y + 3.4), (44.4, y)), K, wob=.08)
    for x in (18, 82):
        t.fill(poly((x, 70 - 14), (x + 5.4, 70), (x, 70 + 14), (x - 5.4, 70)) + poly((x, 70 - 8), (x + 3, 70), (x, 70 + 8), (x - 3, 70)), K, wob=.08)
    return t


FIS = [('#e9dfc6', '#7c2219', INK), ('#a63222', '#f0e3c4', '#f0e3c4'), ('#33557a', '#f0e3c4', '#f0e3c4'), ('#4a7040', '#f0e3c4', '#f0e3c4'), ('#2b2422', '#d9a94a', '#d9a94a'), ('#6b2a52', '#e6c35c', '#e6c35c')]
FISN = ['5', '25', '1', '5', '25', '100']   # ilk ikisi sent, ötekiler dolar


def fis(i):
    """hafif yukarıdan görünen fiş (üst üste dizilir)"""
    c, d, yz = FIS[i]; t = Tuval(100, 100); ry, e = 32, 11
    t.shape(f'M4 46V{46 + e}A46 {ry} 0 0 0 96 {46 + e}V46Z'.replace(f'A46 {ry} 0 0 0 96 {46 + e}', 'C4 ' + f'{46 + e + 42} 96 {46 + e + 42} 96 {46 + e}'), c, 4, hatch=.8, hl=0, line=1.5, step=2.2)
    for a in range(20, 180, 40):
        q = math.radians(a); x = 50 + 46 * math.cos(q); y = 46 + ry * math.sin(q); t.fill(poly((x - 5 * abs(math.sin(q)) - 1, y), (x + 5 * abs(math.sin(q)) + 1, y), (x + 5 * abs(math.sin(q)) + 1, y + e), (x - 5 * abs(math.sin(q)) - 1, y + e)), d)
    t.shape(ell(50, 46, 46, ry), c, 3, dark=.3, hatch=.4, hl=2.4, line=1.5)
    for a in range(0, 360, 45):
        w = 9; P = [(50 + rr * math.cos(math.radians(a + z)), 46 + rr * ry / 46 * math.sin(math.radians(a + z))) for rr, z in ((45, -w), (45, w), (34, w * 1.15), (34, -w * 1.15))]; t.fill(poly(*P), d)
    t.cizgi(ell(50, 46, 33, 33 * ry / 46), 1.0); t.cizgi(ell(50, 46, 29, 29 * ry / 46), .7)
    t.text(FISN[i], 50, 46, 27 if len(FISN[i]) < 3 else 21, yz, 'rye'); return t


def dugme():
    t = Tuval(100, 100); t.shape('M8 47V55C8 92 92 92 92 55V47Z', '#c9a24a', 4, hatch=.6, hl=0, line=1.5); t.shape(ell(50, 47, 42, 30), '#ecdcae', 3, dark=.25, hatch=.4, hl=2, line=1.5); t.cizgi(ell(50, 47, 35, 25), 1.0); t.text('D', 50, 47, 36, '#7c2219', 'rye'); return t


def uret(ad):
    if ad == 'sirt':
        return sirt()
    if ad[0] == 'f':
        return fis(int(ad[1:]))
    if ad == 'D':
        return dugme()
    s = int(ad[-1]); return kart(R.index(ad[:-1]), s)


if __name__ == '__main__':
    A = argparse.ArgumentParser(); A.add_argument('--root', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); A.add_argument('--tmp', default=''); A.add_argument('--only', default=''); A.add_argument('--jobs', type=int, default=4); A.add_argument('--part', default=''); A.add_argument('--q', type=int, default=80)
    a = A.parse_args(); HEP = [r + str(s) for s in range(4) for r in R] + ['sirt'] + [f'f{i}' for i in range(6)] + ['D']; tmp = a.tmp or TMP; os.makedirs(tmp, exist_ok=True); L = a.only.split(',') if a.only else HEP
    if a.part or a.jobs == 1:
        k, n = map(int, (a.part or '0/1').split('/'))
        for ad in L[k::n]:
            im = uret(ad).bitir(.5); im.crop(im.getchannel('A').point(lambda v: 255 * (v > 24)).getbbox()).save(os.path.join(tmp, ad + '.png'))
        if a.part or a.only:
            sys.exit(0)
    else:
        import subprocess
        P = [subprocess.Popen([sys.executable, __file__, '--tmp', tmp, '--only', ','.join(L), '--part', f'{k}/{a.jobs}']) for k in range(a.jobs)]
        if max(p.wait() for p in P) or a.only:
            sys.exit(0)
    sh = Image.new('RGBA', (13 * CW, 5 * CH), (0, 0, 0, 0))
    for i, ad in enumerate(HEP):
        im = Image.open(os.path.join(tmp, ad + '.png')); x, y = i % 13 * CW, i // 13 * CH
        if i <= 52:
            sh.paste(im.resize((CW, CH), Image.LANCZOS), (x, y))
        else:
            k = (CW - 6) / im.width; q = im.resize((CW - 6, round(im.height * k)), Image.LANCZOS); sh.paste(q, (x + 3, y + 3))
    p = os.path.join(a.root, 'img', 'icons', 'kart.webp'); sh.save(p, 'WEBP', quality=a.q, method=6, alpha_quality=85); print(p, sh.size, os.path.getsize(p) // 1024, 'KB')
