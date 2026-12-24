#!/usr/bin/env python3
"""FRONTIER'S END — "Frontier Hand": oyunun kendi el yazısı (yalnız karakter yaratma belgesinde kullanılır).

1890'ların defter tutan kâtibi: kesik uçlu kalem, kalın inen ve ince çıkan darbeler, dar ve eğik harf,
bir sonrakine uzanan bağ. Her harf burada kalemin izlediği yol olarak yazılı; program o yolun üstünden
kalem ucunu geçirir, izi eğriye çevirir, yazı tipini kurar. Dışarıdan hiçbir yazı tipi kullanılmaz.

  pip install fonttools brotli skia-python numpy potracer
  python tools/font/elyazisi.py [çıktı.woff2]

Ölçüler (em 1000): taban 0, küçük harf 400, büyük harf 660, uzun harf 705, kuyruk -245.
Yol yazımı:  "x y, x y, ..."  yumuşak eğri;  "!" köşe;  "|" kalem kalkar;  "~" sondaki bağ (y = 215'te biter, sonraki harfe değer).
"""
import math, random, sys, os
from concurrent.futures import ProcessPoolExecutor
import numpy as np

EGIM = 0.205                       # tan(11,6 derece)
UC, KALIN = 67, 24                 # kalem ucunun eni ve kalınlığı
ACI = math.radians(37)             # ucun kâğıda duruşu
GIRIS = '12 326, 52 402!, '        # inen darbeden önceki küçük kanca
BAS = '18 632, 58 706!, '          # uzun harflerin başı
BAG = lambda x: f'{x} 112, {x + 13} 24, {x + 52} 5, {x + 118} 78, {x + 184} 215 ~'
KASE = '238 350, 174 402, 82 348, 36 196, 52 58, 104 4, 178 74, 238 250'
KUYRUK = '241 100, 230 -84, 190 -208, 106 -245, 18 -200'

H = {
 'a': KASE + ' | 246 404, ' + BAG(241),
 'b': BAS + '53 350, 48 92, 98 8, 180 30, 238 156, 230 304, 168 392, 102 330, 52 184',
 'c': '214 338, 156 402, 74 342, 36 186, 62 42, 122 3, 196 62, 264 215 ~',
 'd': KASE + ' | 214 634, 254 706!, 246 350, ' + BAG(241),
 'e': '40 190, 134 226, 212 306, 196 388, 134 401, 60 330, 36 180, 66 40, 126 3, 200 60, 268 215 ~',
 'f': '254 640, 202 706, 142 650, 116 480, 98 200, 78 -60, 38 -206, -34 -236 | 14 392, 106 402, 214 416',
 'g': KASE + ' | 246 404, ' + KUYRUK,
 'h': BAS + '54 350, 50 0 | 50 112, 110 292, 188 397, 246 350, ' + BAG(247),
 'ı': GIRIS + BAG(50),
 'ȷ': GIRIS + '48 100, 36 -90, -8 -218, -84 -236',
 'k': BAS + '54 350, 50 0 | 236 398, 154 268, 56 188!, 134 200, 188 74, 238 5, 298 78, 354 215 ~',
 'l': BAS + '54 350, ' + BAG(50),
 'm': GIRIS + '50 0 | 50 112, 104 292, 176 397, 230 350, 232 0 | 232 112, 286 292, 358 397, 412 350, ' + BAG(413),
 'n': GIRIS + '50 0 | 50 112, 110 292, 188 397, 246 350, ' + BAG(247),
 'o': '156 402, 68 342, 36 190, 70 42, 142 1, 222 68, 250 222, 210 356, 142 402',
 'p': GIRIS + '50 100, 46 -246 | 50 112, 110 300, 186 397, 248 330, 250 172, 192 30, 122 6, 58 66',
 'q': KASE + ' | 246 404, 240 100, 236 -226!, 298 -176',
 'r': GIRIS + '50 0 | 50 130, 102 300, 164 392, 228 366',
 's': '204 338, 146 402, 78 376, 66 298, 122 226, 184 150, 174 46, 100 2, 14 48',
 't': '70 548, 58 350, ' + BAG(54) + ' | -26 390, 70 402, 188 418',
 'u': GIRIS + '50 130, 70 22, 128 8, 196 110, 246 290 | 250 404, ' + BAG(246),
 'v': '8 326, 46 402!, 86 180, 124 4!, 196 170, 242 340, 222 406',
 'w': '8 326, 46 402!, 76 170, 112 4!, 178 170, 216 364!, 242 170, 282 4!, 352 170, 398 340, 376 406',
 'x': '22 342, 68 400, 116 326, 166 70, 212 4, 270 74, 326 215 ~ | 254 398, 140 200, 10 2',
 'y': GIRIS + '50 130, 70 22, 128 8, 196 110, 246 290 | 250 404, ' + KUYRUK,
 'z': '26 346, 88 398, 160 382, 236 398!, 130 198, 12 6!, 88 32, 160 -4, 250 34',
 'æ': KASE + ' | 240 330, 238 160 | 244 190, 336 226, 414 306, 398 388, 336 401, 262 330, 238 180, 268 40, 328 3, 402 60, 470 215 ~',
 'ø': '156 402, 68 342, 36 190, 70 42, 142 1, 222 68, 250 222, 210 356, 142 402 | 280 448, 150 200, 6 -46',
 'ß': '-20 -200, 30 -236, 56 -60, 62 300, 96 600, 176 704, 246 640, 226 520, 142 410!, 236 340, 268 180, 210 24, 116 20',
 'A': '-28 60, 16 0, 104 190, 248 664!, 282 300, 300 52, 334 3, 392 60 | 52 214, 186 232, 336 220',
 'B': '94 640, 86 300, 78 4 | 8 540, 104 654, 256 664, 322 560, 250 398, 108 350!, 262 346, 352 226, 286 40, 144 -4, 18 44',
 'C': '372 530, 300 664, 170 612, 62 404, 54 172, 148 10, 268 14, 396 136',
 'D': '98 640, 90 300, 80 8 | 8 540, 108 654, 268 642, 394 484, 402 258, 288 58, 136 -4, 22 40',
 'E': '336 566, 250 664, 138 620, 114 492, 224 366!, 98 326, 44 178, 108 20, 222 0, 356 118',
 'F': '46 560, 120 642, 232 640, 400 676 | 238 640, 220 300, 180 60, 102 -5, 14 58 | 108 330, 222 342, 336 374',
 'G': '372 530, 300 664, 170 612, 62 404, 54 172, 148 10, 262 20, 352 140, 372 300! | 238 288, 372 298, 456 316',
 'H': '26 566, 96 664!, 82 300, 74 0 | 378 664, 358 300, 350 48, 382 3, 440 60 | 34 312, 200 342, 430 366',
 'I': '148 656, 130 300, 118 4 | 34 606, 140 654, 262 672 | 6 8, 118 2, 224 24',
 'J': '56 598, 176 652, 340 672 | 240 652, 220 200, 184 -60, 100 -168, -16 -122',
 'K': '26 566, 96 664!, 82 300, 74 0 | 372 656, 262 484, 92 332!, 204 332, 292 120, 360 3, 442 70',
 'L': '44 566, 116 664!, 100 300, 74 64, 12 6!, 118 42, 232 -4, 364 70',
 'M': '-26 56, 14 2, 78 190, 122 664!, 188 340, 228 92!, 334 384, 424 664!, 420 300, 424 48, 456 3, 514 60',
 'N': '-26 56, 14 2, 78 190, 118 664!, 200 360, 310 6!, 352 340, 398 620, 466 668',
 'O': '236 662, 98 572, 46 320, 98 80, 214 -4, 344 90, 394 330, 332 570, 214 664, 152 640',
 'P': '92 640, 82 300, 70 0 | 4 530, 108 654, 260 666, 342 540, 290 380, 178 310, 80 336',
 'Q': '236 662, 98 572, 46 320, 98 80, 214 -4, 344 90, 394 330, 332 570, 214 664, 152 640 | 176 128, 286 34, 452 -74',
 'R': '92 640, 82 300, 70 0 | 4 530, 108 654, 260 666, 334 552, 268 402, 104 344!, 214 322, 292 110, 354 3, 440 70',
 'S': '338 554, 268 664, 156 640, 106 520, 188 382, 282 240, 250 58, 136 -5, 8 78',
 'T': '10 560, 84 646, 220 636, 402 682 | 224 636, 208 300, 192 0',
 'U': '10 566, 78 664!, 62 300, 84 60, 172 -4, 272 90, 328 330, 348 664!, 334 300, 332 52, 366 3, 424 60',
 'V': '0 566, 66 664!, 112 330, 162 4!, 274 340, 344 600, 416 670',
 'W': '0 566, 66 664!, 98 330, 152 4!, 244 300, 290 566!, 314 300, 364 4!, 476 340, 538 600, 610 670',
 'X': '36 584, 104 660, 172 540, 262 120, 324 3, 402 70 | 388 666, 224 350, 6 0',
 'Y': '0 566, 66 664!, 94 450, 174 346, 292 446 | 384 668, 300 420, 226 180, 172 -4',
 'Z': '40 566, 116 658, 240 638, 372 666!, 202 340, 18 6!, 134 44, 260 -6, 404 62',
 '0': '190 592, 80 502, 44 290, 84 70, 178 -4, 288 80, 320 300, 282 502, 176 592',
 '1': '56 430, 148 512, 198 598!, 188 300, 180 0',
 '2': '56 456, 108 570, 210 592, 280 492, 238 330, 128 160, 18 8!, 122 42, 232 -4, 346 58',
 '3': '66 496, 140 590, 250 560, 250 432, 140 330!, 268 302, 302 150, 210 8, 96 -3, 10 74',
 '4': '226 596, 130 382, 22 178!, 166 176, 346 204 | 272 390, 252 180, 242 0',
 '5': '330 610, 214 582, 118 586!, 100 450, 82 326!, 190 364, 292 290, 294 138, 198 6, 88 2, 10 74',
 '6': '296 588, 166 484, 62 262, 68 82, 160 -4, 272 70, 286 212, 202 302, 112 262, 62 156',
 '7': '34 480, 74 582, 186 568, 334 596!, 224 340, 150 130, 118 -4',
 '8': '274 506, 202 592, 98 552, 88 432, 190 310, 288 190, 260 40, 158 -4, 54 60, 58 200, 178 310, 270 420, 278 516',
 '9': '292 490, 210 590, 98 540, 68 400, 140 288, 242 332, 298 480!, 288 250, 240 90, 140 -6',
 '.': '34 26, 66 12', ',': '56 24, 60 -34, 6 -94', ':': '34 26, 66 12 | 38 300, 70 286', ';': '56 24, 60 -34, 6 -94 | 38 300, 70 286', '·': '34 226, 66 212', '…': '34 26, 66 12 | 180 26, 212 12 | 326 26, 358 12',
 '•': '40 236, 100 208 | 48 260, 108 232', '!': '86 700, 78 420, 62 176 | 40 26, 72 12', '?': '40 560, 110 688, 228 690, 286 590, 236 466, 150 372, 138 184 | 114 26, 146 12',
 '-': '30 196, 118 206, 212 222', '–': '30 196, 200 208, 400 226', '—': '30 196, 340 212, 680 232', '_': '0 -60, 230 -56, 460 -50',
 '/': '-20 -60, 120 300, 270 720', '\\': '40 720, 170 320, 300 -60', '|': '80 740, 76 300, 70 -140',
 '(': '196 740, 92 570, 58 310, 92 50, 186 -110', ')': '40 740, 136 570, 162 310, 116 50, 14 -110', '[': '210 734, 84 728!, 80 310, 76 -108!, 200 -102', ']': '30 734, 156 728!, 152 310, 148 -108!, 22 -102',
 '+': '30 262, 170 270, 320 286 | 184 410, 176 270, 168 130', '=': '30 330, 170 338, 320 352 | 24 188, 164 196, 314 210', '×': '60 390, 170 270, 296 150 | 300 396, 176 270, 50 150', '÷': '30 262, 170 270, 320 286 | 164 420, 196 406 | 150 142, 182 128',
 '<': '300 440, 170 350, 50 264!, 180 190, 306 90', '>': '50 440, 180 352, 300 270!, 170 184, 44 96', '*': '150 700, 142 590, 134 480 | 56 646, 142 590, 236 540 | 236 652, 142 590, 50 536',
 '#': '190 600, 154 300, 116 0 | 330 604, 294 300, 256 4 | 40 392, 210 404, 400 420 | 24 196, 200 208, 384 224', '%': '134 592, 62 540, 54 440, 122 380, 194 430, 200 536, 128 592 | 420 600, 240 300, 60 0 | 372 214, 300 160, 296 62, 362 0, 434 50, 440 156, 366 214',
 '&': '452 250, 384 84, 240 -4, 100 26, 66 144, 156 290, 274 416, 288 566, 208 660, 128 600, 146 460, 260 210, 380 60, 484 20',
 '@': '414 280, 350 340, 266 306, 232 200, 280 116, 358 146, 410 280, 436 146, 510 130, 566 260, 526 440, 390 540, 216 506, 90 360, 72 160, 174 -14, 350 -62, 490 -14', '$': '330 470, 256 552, 142 530, 96 440, 168 342, 264 250, 262 100, 172 26, 32 100 | 236 660, 188 300, 140 -80',
 '¢': '260 330, 190 392, 96 350, 50 200, 74 60, 150 14, 250 90 | 226 500, 170 200, 114 -80', '°': '112 640, 52 596, 54 520, 112 484, 170 524, 170 600, 108 640', '~': '30 220, 100 290, 186 246, 270 206, 350 272',
 "'": '74 712, 66 630, 52 556', '"': '74 712, 66 630, 52 556 | 180 716, 172 634, 158 560', '’': '78 716, 80 650, 26 580', '‘': '86 716, 32 660, 34 584', '“': '86 716, 32 660, 34 584 | 196 720, 142 664, 144 588', '”': '78 716, 80 650, 26 580 | 188 720, 190 654, 136 584',
 '✓': '30 250, 100 160, 146 30!, 250 330, 420 620', '½': '60 520, 130 600!, 120 440, 112 300 | 380 610, 220 300, 60 -6 | 290 226, 344 286, 414 260, 396 170, 280 2!, 370 20, 470 14',
}
# işaretler: x = 0 harfin ortası; küçük harfin üstüne göre yazılı
KANCA = {
 'nokta': '-18 552, 20 532', 'iki': '-82 542, -46 524 | 48 554, 84 536', 'kisa': '-70 604, -34 534, 22 530, 88 616', 'sapka': '-78 516, 4 604!, 76 512', 'akut': '-26 510, 58 616', 'grave': '-60 616, 26 512',
 'dalga': '-86 524, -36 574, 24 542, 88 592', 'halka': '4 612, -46 572, -40 516, 8 494, 54 532, 48 590, 0 612', 'ters': '-78 604, -4 516!, 82 612', 'sedil': '10 0, -10 -62!, 48 -92, 34 -160, -52 -184',
}
B = {'i': ('ı', 'nokta', 56), 'j': ('ȷ', 'nokta', 56), 'ğ': ('g', 'kisa', 142), 'ş': ('s', 'sedil', 104), 'ç': ('c', 'sedil', 128), 'ö': ('o', 'iki', 142), 'ü': ('u', 'iki', 146),
     'â': ('a', 'sapka', 142), 'î': ('ı', 'sapka', 54), 'û': ('u', 'sapka', 146), 'á': ('a', 'akut', 142), 'à': ('a', 'grave', 142), 'ä': ('a', 'iki', 142), 'ã': ('a', 'dalga', 142), 'å': ('a', 'halka', 142),
     'é': ('e', 'akut', 134), 'è': ('e', 'grave', 134), 'ê': ('e', 'sapka', 134), 'ë': ('e', 'iki', 134), 'í': ('ı', 'akut', 54), 'ì': ('ı', 'grave', 54), 'ï': ('ı', 'iki', 54),
     'ñ': ('n', 'dalga', 146), 'ó': ('o', 'akut', 142), 'ò': ('o', 'grave', 142), 'ô': ('o', 'sapka', 142), 'õ': ('o', 'dalga', 142), 'ú': ('u', 'akut', 146), 'ù': ('u', 'grave', 146), 'ý': ('y', 'akut', 146), 'ÿ': ('y', 'iki', 146),
     'š': ('s', 'ters', 132), 'ž': ('z', 'ters', 140), 'č': ('c', 'ters', 140),
     'İ': ('I', 'nokta', 146), 'Ğ': ('G', 'kisa', 236), 'Ş': ('S', 'sedil', 150), 'Ç': ('C', 'sedil', 214), 'Ö': ('O', 'iki', 222), 'Ü': ('U', 'iki', 206),
     'Â': ('A', 'sapka', 236), 'Î': ('I', 'sapka', 146), 'Û': ('U', 'sapka', 206), 'Á': ('A', 'akut', 236), 'À': ('A', 'grave', 236), 'Ä': ('A', 'iki', 236), 'Å': ('A', 'halka', 236),
     'É': ('E', 'akut', 226), 'È': ('E', 'grave', 226), 'Ê': ('E', 'sapka', 226), 'Ë': ('E', 'iki', 226), 'Í': ('I', 'akut', 146), 'Ñ': ('N', 'dalga', 236), 'Ó': ('O', 'akut', 222), 'Ô': ('O', 'sapka', 222), 'Ú': ('U', 'akut', 206),
     'Š': ('S', 'ters', 226), 'Ž': ('Z', 'ters', 220), 'Č': ('C', 'ters', 226)}
YUKARI = 250
# bağı olmayan harflerden sonra kalan boşluk
BOSLUK = {'b': 62, 'f': -24, 'g': 108, 'ȷ': 108, 'o': 62, 'p': 62, 'q': 104, 'r': 26, 's': 68, 'v': 26, 'w': 26, 'y': 108, 'z': 46, 'ø': 54, 'ß': 60}


def yollar(metin):
    """-> [(noktalar, köşeler, bağ mı)]"""
    out = []
    for s in filter(None, (q.strip() for q in metin.split('|'))):
        bag = s.endswith('~'); pts, kose = [], []
        for i, q in enumerate(s.rstrip('~ ').split(',')):
            q = q.strip(); k = q.endswith('!'); x, y = q.rstrip('!').split(); pts.append((float(x), float(y)))
            if k: kose.append(i)
        out.append((pts, kose, bag))
    return out


def egri(pts, adim=4.0):
    """merkezcil Catmull-Rom: noktalardan geçen yumuşak yol"""
    if len(pts) == 2: pts = [pts[0], ((pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2), pts[1]]
    p = [np.array(q, float) for q in pts]; p = [2 * p[0] - p[1]] + p + [2 * p[-1] - p[-2]]; out = []
    if np.hypot(*(p[1] - p[-2])) < 16: p[0], p[-1] = p[-3], p[2]          # kapalı yol
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1:i + 3]; t = [0]
        for u, v in ((a, b), (b, c), (c, d)): t.append(t[-1] + max(1e-3, np.hypot(*(v - u))) ** 0.5)
        n = max(3, int(np.hypot(*(c - b)) / adim))
        for q in np.linspace(t[1], t[2], n, endpoint=False):
            A1 = (t[1] - q) / (t[1] - t[0]) * a + (q - t[0]) / (t[1] - t[0]) * b; A2 = (t[2] - q) / (t[2] - t[1]) * b + (q - t[1]) / (t[2] - t[1]) * c; A3 = (t[3] - q) / (t[3] - t[2]) * c + (q - t[2]) / (t[3] - t[2]) * d
            B1 = (t[2] - q) / (t[2] - t[0]) * A1 + (q - t[0]) / (t[2] - t[0]) * A2; B2 = (t[3] - q) / (t[3] - t[1]) * A2 + (q - t[1]) / (t[3] - t[1]) * A3
            out.append((t[2] - q) / (t[2] - t[1]) * B1 + (q - t[1]) / (t[2] - t[1]) * B2)
    return np.array(out + [p[-2]])


def harf(ad, tohum=0):
    """yollar; bileşik harf açılır, ikinci el (tohum) noktaları birkaç birim oynatır"""
    if ad in B:
        taban, im, x = B[ad]; dy = 0 if im == 'sedil' or not taban.isupper() else YUKARI
        return harf(taban, tohum) + [([(q + x, w + dy) for q, w in p], k, b) for p, k, b in yollar(KANCA[im])]
    y0 = yollar(H[ad]); r = random.Random(f'{ad}{tohum}')
    if tohum: y0 = [([(x + r.gauss(0, 4), y + r.gauss(0, 4)) if not (b and i == len(p) - 1) else (x, y) for i, (x, y) in enumerate(p)], k, b) for p, k, b in y0]
    return y0


ALT, UST, SOL, EN = -300, 1060, 200, 1240      # çizim tablosu
def ciz(is_):
    """kalem ucu yolun üstünden geçer; inerken biraz bastırılır, bağın ucunda kâğıttan kalkar"""
    import skia, potrace
    ad, tohum = is_; K = int(os.environ.get('INCELIK', 2)); yuz = skia.Surface(EN * K, (UST - ALT) * K); c = yuz.getCanvas(); c.clear(skia.ColorWHITE); c.scale(K, -K); c.translate(SOL, -UST)
    r = random.Random(f'm{ad}{tohum}'); yon = np.array([math.cos(ACI), math.sin(ACI)])
    for pts, kose, bag in harf(ad, tohum):
        sinir = [0] + kose + [len(pts) - 1]; yol = np.concatenate([egri(pts[a:b + 1]) for a, b in zip(sinir, sinir[1:]) if b > a]); yol[:, 0] += yol[:, 1] * EGIM
        d = np.gradient(yol, axis=0); boy = np.hypot(d[:, 0], d[:, 1]) + 1e-6; inis = np.clip(-d[:, 1] / boy, 0, 1); inis = np.convolve(np.pad(inis, 9, 'edge'), np.ones(19) / 19, 'valid')
        L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(yol, axis=0).T))]); f = r.random() * 9; kis = L[-1] < 60      # nokta: kısa darbe
        n = UC * (0.84 + 0.20 * inis) * (1 + 0.03 * np.sin(L / 61 + f)); t = KALIN * (1 + 0.05 * np.sin(L / 23 + f))
        if not kis:
            son = np.clip((L[-1] - L) / (150 if bag else 46), 0, 1); n = n * ((0.16 + 0.84 * son) if bag else (0.72 + 0.28 * son)); t = t * ((0.80 + 0.20 * son) if bag else 1); n = n * (0.70 + 0.30 * np.clip(L / 40, 0, 1))
        else: n, t = n * 0.92, t * 1.45
        a, b = yol - yon * n[:, None] / 2, yol + yon * n[:, None] / 2; dolu = skia.Paint(AntiAlias=True, Color=skia.ColorBLACK)
        for i in range(len(yol)):
            ks = skia.Paint(AntiAlias=True, Color=skia.ColorBLACK, Style=skia.Paint.kStroke_Style, StrokeWidth=float(t[i]), StrokeCap=skia.Paint.kRound_Cap); c.drawLine(*map(float, a[i]), *map(float, b[i]), ks)
            if i:
                p = skia.Path(); p.moveTo(*map(float, a[i - 1])); p.lineTo(*map(float, b[i - 1])); p.lineTo(*map(float, b[i])); p.lineTo(*map(float, a[i])); p.close(); c.drawPath(p, dolu)
                for q in (a, b): c.drawLine(*map(float, q[i - 1]), *map(float, q[i]), ks)
    im = yuz.makeImageSnapshot().toarray()[:, :, 0] < 128
    iz = potrace.Bitmap(~im).trace(turdsize=20, alphamax=1.0, opttolerance=0.55); T = lambda p: (p.x / K - SOL, UST - p.y / K); out = []
    for e in iz:
        q = [('m', T(e.start_point))]
        for s in e.segments: q.append(('l', T(s.c), T(s.end_point)) if s.is_corner else ('c', T(s.c1), T(s.c2), T(s.end_point)))
        out.append(q)
    kn = {}         # her 25 birimde harfin sol ve sağ kenarı (eğim düşülmüş)
    for y in range(-225, 760, 25):
        s = np.where(im[int((UST - y) * K)])[0]
        if len(s): kn[y] = (s[0] / K - SOL - y * EGIM, s[-1] / K - SOL - y * EGIM)
    return ad, tohum, out, kn


def kur(cikti):
    from fontTools.fontBuilder import FontBuilder
    from fontTools.pens.ttGlyphPen import TTGlyphPen
    from fontTools.pens.cu2quPen import Cu2QuPen
    from fontTools.agl import UV2AGL
    harfler = list(H) + list(B); el2 = [h for h in harfler if h.isalpha()]; isler = [(h, 0) for h in harfler] + [(h, 1) for h in el2]
    with ProcessPoolExecutor() as ex: S = {(a, t): (o, k) for a, t, o, k in ex.map(ciz, isler, chunksize=6)}
    ad = lambda h, t=0: UV2AGL.get(ord(h), 'uni%04X' % ord(h)) + ('.iki' if t else ''); kok = lambda h: B[h][0] if h in B else h
    sira, gl, hm, cm, kenar = ['.notdef', 'space'], {}, {}, {32: 'space', 0xA0: 'space'}, {}
    gl['.notdef'] = gl['space'] = TTGlyphPen(None).glyph(); hm['.notdef'] = (400, 0); hm['space'] = (246, 0)
    for (h, t), (yol, _) in S.items():
        g = ad(h, t); sira.append(g); k = kok(h); kn = S[(k, t)][1]; bant = lambda a, b: [v for y, v in kn.items() if a <= y <= b] or list(kn.values()); kucuk = k.isalpha() and k.islower()
        bagli = [p for p, _, b in yollar(H[k]) if b]
        if kucuk: sol = min(v[0] for v in bant(100, 350)); en = (bagli[0][-1][0] + 4 if bagli else max(v[1] for v in bant(0, 400)) + BOSLUK[k]) - sol; dx = -sol
        elif k.isalpha(): sol = min(v[0] for v in bant(0, 660)); dx = 34 - sol; en = max(v[1] for v in bant(0, 420)) + dx + 40
        else: sol = min(v[0] for v in bant(-100, 720)); dx = 46 - sol; en = max(v[1] for v in bant(-100, 720)) + dx + 44
        if h.isdigit(): w = 318 if h == '1' else 412; dx += (w - en) / 2; en = w
        dx, en = round(dx), round(en); q = TTGlyphPen(None); pen = Cu2QuPen(q, 0.9, reverse_direction=True)
        for e in yol:
            for s in e:
                p = [(x + dx, y) for x, y in s[1:]]
                if s[0] == 'm': pen.moveTo(p[0])
                elif s[0] == 'l': pen.lineTo(p[0]); pen.lineTo(p[1])
                else: pen.curveTo(*p)
            pen.closePath()
        gl[g] = q.glyph(); hm[g] = (en, 0); kenar[g] = {y: (v[0] + dx, en - v[1] - dx) for y, v in kn.items()}
        if not t: cm[ord(h)] = g
    # aralık: bağlı küçük harfler kendi bağıyla dizilir; büyük harf, noktalama ve bağsız harfte karşılıklı boşluk ölçülür
    KH = [h for h in harfler if h.isalpha() and (ord(h) < 0x7F or h in 'çğıöşüâîûÇĞİÖŞÜé')]; NK = list(".,’'-:;!?”)"); ara = {}
    def bosluk(a, b):
        A_, B_ = kenar[ad(a)], kenar[ad(b)]; ys = range(0, 651, 25) if b.isupper() else range(-100, 401, 25) if b in ',;' else range(0, 401, 25)
        v = [min((A_[y][1] if y in A_ else 230) + (B_[y][0] if y in B_ else 60), 200) for y in ys]; yak = min([A_[y][1] + B_[y][0] for y in A_ if y in B_] or [160]); return sum(v) / len(v), yak
    for a in KH:
        for b in KH + NK:
            bagli = '~' in H[kok(a)]
            if a.isupper(): k = (108 - bosluk(a, b)[0]) * 0.7; k = min(k, 30)
            elif b in NK: k = -66 if bagli and b in '.,' else -44 if bagli else (84 - bosluk(a, b)[0]) * 0.6; k = min(k, 0)
            else: continue
            k = max(k, 34 - bosluk(a, b)[1], -130)
            if abs(k) >= 8: ara[(a, b)] = round(k)
    fb = FontBuilder(1000, isTTF=True); fb.setupGlyphOrder(sira); fb.setupCharacterMap(cm); fb.setupGlyf(gl)
    fb.setupHorizontalMetrics({g: (hm[g][0], getattr(gl[g], 'xMin', 0) or 0) for g in sira}); fb.setupHorizontalHeader(ascent=930, descent=-290)
    fb.setupNameTable({'familyName': 'Frontier Hand', 'styleName': 'Regular', 'uniqueFontIdentifier': 'FrontierHand-2', 'fullName': 'Frontier Hand', 'psName': 'FrontierHand-Regular', 'version': 'Version 2.0', 'copyright': "Frontier's End"})
    fb.setupOS2(sTypoAscender=930, sTypoDescender=-290, sTypoLineGap=0, usWinAscent=1060, usWinDescent=300, sxHeight=400, sCapHeight=660); fb.setupPost(italicAngle=-11.6)
    iki = [ad(h) for h in el2]; es = lambda h: f'[{ad(h)} {ad(h)}.iki]' if h in el2 else ad(h)
    fea = 'languagesystem DFLT dflt; languagesystem latn dflt; languagesystem latn TRK;\n@BIR=[%s];\n@IKI=[%s];\n' % (' '.join(iki), ' '.join(g + '.iki' for g in iki))
    fea += "feature calt { lookup el { sub @BIR @BIR' by @IKI; } el; } calt;\n"      # yan yana aynı harf birbirinin kopyası olmasın
    fea += 'feature kern { lookup ara {\n' + '\n'.join(f'pos {ad(a)} {x} {k};' for (a, b), k in ara.items() for x in ([ad(b)] + ([ad(b) + '.iki'] if b in el2 else []))) + '\n} ara; } kern;\n'
    fb.addOpenTypeFeatures(fea); fb.font.flavor = 'woff2'; fb.save(cikti); print(cikti, os.path.getsize(cikti), 'bayt', len(sira), 'şekil', len(ara), 'ara çifti')


if __name__ == '__main__':
    kur(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'fonts', 'frontier-hand.woff2'))
