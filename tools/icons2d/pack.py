"""Çizilen simgeleri oyuna paketler:
  python ciz.py --out <klasör>          (birkaç süreçle: --part 0/4 … 3/4)
  python pack.py <klasör> [--root ../..]
Çıktı: img/icons/esya.webp (128 px kare hücreler), img/icons/silah.webp (256×128), img/icons/b/<kimlik>.webp (256 px, büyük görünüm), js/iconart.js (hücre haritası)"""
import os, argparse, json
from PIL import Image, ImageFilter
A = argparse.ArgumentParser(); A.add_argument('dir'); A.add_argument('--root', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); A.add_argument('--q', type=int, default=76)
a = A.parse_args()
WPN = ['fists', 'knife', 'cattleman', 'schofield', 'repeater', 'winchester', 'rifle', 'shotgun', 'bow', 'dynamite', 'lasso', 'torch', 'molotov']
BOTH = {'dynamite', 'torch', 'molotov'}   # hem çantada hem silah çarkında: geniş çizimi w_<kimlik>


def halo(im, r, k):
    """çizimin altına yumuşak gölge"""
    al = im.getchannel('A'); w, h = im.size; s = Image.new('L', im.size, 0); s.paste(al, (0, max(1, round(h * .012)))); s = s.filter(ImageFilter.GaussianBlur(r)); s = s.point(lambda v: min(255, int(v * k)))
    o = Image.new('RGBA', im.size, (10, 6, 3, 0)); o.putalpha(s); o.alpha_composite(im); return o


def cell(im, w, h, pad):
    im = im.resize((w - pad * 2, h - pad * 2), Image.LANCZOS); im = im.filter(ImageFilter.UnsharpMask(.7, 60, 2)); o = Image.new('RGBA', (w, h), (0, 0, 0, 0)); o.paste(im, (pad, pad)); return halo(o, h / 64, .5)


L = sorted(f[:-4] for f in os.listdir(a.dir) if f.endswith('.png'))
wp = [w for w in WPN if ('w_' + w if w in BOTH else w) in L]
it = [i for i in L if i not in WPN or i in BOTH]; it = [i for i in it if i[:2] != 'w_']
out = os.path.join(a.root, 'img', 'icons'); os.makedirs(os.path.join(out, 'b'), exist_ok=True)
src = lambda i: Image.open(os.path.join(a.dir, i + '.png')).convert('RGBA')
C, S = 16, 128; rows = -(-len(it) // C); sh = Image.new('RGBA', (C * S, rows * S), (0, 0, 0, 0)); M = {}
for n, i in enumerate(it):
    im = src(i); sh.paste(cell(im, S, S, 3), (n % C * S, n // C * S)); M[i] = n
    halo(im, 3, .45).save(os.path.join(out, 'b', i + '.webp'), 'WEBP', quality=a.q, method=6, alpha_quality=80)
sh.save(os.path.join(out, 'esya.webp'), 'WEBP', quality=a.q, method=6, alpha_quality=80)
WC, WW, WH = 4, 256, 128; wr = -(-len(wp) // WC); ws = Image.new('RGBA', (WC * WW, wr * WH), (0, 0, 0, 0)); W = {}
for n, i in enumerate(wp):
    im = src('w_' + i if i in BOTH else i); ws.paste(cell(im, WW, WH, 3), (n % WC * WW, n // WC * WH)); W[i] = n
    halo(im, 3, .45).save(os.path.join(out, 'b', 'w_' + i + '.webp'), 'WEBP', quality=a.q, method=6, alpha_quality=80)
ws.save(os.path.join(out, 'silah.webp'), 'WEBP', quality=a.q, method=6, alpha_quality=80)
live = {i + '.webp' for i in it} | {'w_' + i + '.webp' for i in wp}
old = [f for f in os.listdir(os.path.join(out, 'b')) if f not in live]
if old:
    print('haritada olmayan eski resimler:', ' '.join(old))
yol = os.path.join(a.root, 'js', 'iconart.js'); ach = [l for l in open(yol, encoding='utf-8') if l.startswith('const ACH_ART')] if os.path.exists(yol) else []   # başarım haritası basarim.py'nindir
with open(os.path.join(a.root, 'js', 'iconart.js'), 'w', encoding='utf-8') as f:
    f.write("'use strict';\n/* tools/icons2d/pack.py üretir, elle değiştirilmez: eşya ve silah görsellerinin tabakadaki yeri (soldan sağa, yukarıdan aşağı).\n   img/icons/esya.webp, img/icons/silah.webp; büyük görünüm img/icons/b/<kimlik>.webp */\n")
    f.write('const ICON_ART = {\n  item: { cols: %d, rows: %d, ids: %s },\n  wpn: { cols: %d, rows: %d, ids: %s },\n};\n' % (C, rows, json.dumps(' '.join(it)) + ".split(' ')", WC, wr, json.dumps(' '.join(wp)) + ".split(' ')"))
    f.writelines(ach)
kb = lambda p: os.path.getsize(p) // 1024
print(len(it), 'eşya,', len(wp), 'silah; tabaka', kb(os.path.join(out, 'esya.webp')), '+', kb(os.path.join(out, 'silah.webp')), 'KB; büyükler', sum(kb(os.path.join(out, 'b', f)) for f in live), 'KB')
