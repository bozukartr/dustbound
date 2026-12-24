"""Denetim baskısı: python sheet.py <klasör> <çıktı.png> [--only a,b] [--cell 160] [--cols 8]: resimleri oyunun koyu hücre zemininde yan yana koyar"""
import sys, os, argparse
from PIL import Image, ImageDraw
A = argparse.ArgumentParser(); A.add_argument('dir'); A.add_argument('out'); A.add_argument('--only', default=''); A.add_argument('--cell', type=int, default=160); A.add_argument('--cols', type=int, default=8); A.add_argument('--small', action='store_true')
a = A.parse_args()
L = a.only.split(',') if a.only else sorted(f[:-4] for f in os.listdir(a.dir) if f.endswith('.png'))
L = [i for i in L if os.path.exists(os.path.join(a.dir, i + '.png'))]
c = a.cell; rows = -(-len(L) // a.cols)
im = Image.new('RGB', (a.cols * c, rows * (c + 14)), '#1c1510'); d = ImageDraw.Draw(im)
for n, i in enumerate(L):
    x, y = n % a.cols * c, n // a.cols * (c + 14)
    d.rectangle([x + 2, y + 2, x + c - 3, y + c - 3], fill='#2a2019', outline='#4a3a28')
    p = Image.open(os.path.join(a.dir, i + '.png')).convert('RGBA'); p.thumbnail((c - 10, c - 10), Image.LANCZOS)
    im.paste(p, (x + (c - p.width) // 2, y + (c - p.height) // 2), p)
    if a.small:
        q = p.copy(); q.thumbnail((26, 26), Image.LANCZOS); im.paste(q, (x + 4, y + c - 32), q)
    d.text((x + 4, y + c - 1), i, fill='#a89878')
im.save(a.out); print(len(L), 'resim')
