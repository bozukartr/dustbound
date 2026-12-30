"""Başarım simgeleri (ikon.py ile tek stil, b_*.py içinde her başarıma ayrı çizim):
  python basarim.py --out <klasör> [--only bear,cold] [--part 0/4]     → <id>.png (512, koyu zemin: Steam), s_<id>.png (saydam: oyun)
  python basarim.py --out <klasör> --paket                             → desktop/steam/achievement-icons/ACH_*.jpg (256, kazanılmış + kilitli),
                                                                        img/icons/basarim.webp (128 px hücreler) ve js/iconart.js'teki ACH_ART"""
import sys, os, re, argparse, importlib, traceback
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
A = argparse.ArgumentParser(); A.add_argument('--out', required=True); A.add_argument('--only', default=''); A.add_argument('--part', default='0/1'); A.add_argument('--paket', action='store_true'); a = A.parse_args()
KOK = os.path.join(H, '..', '..')


def paket():
    from PIL import Image, ImageEnhance, ImageFilter, ImageOps
    s = open(os.path.join(KOK, 'js', 'data.js'), encoding='utf-8').read(); i = s.index('const ACHIEVEMENTS = ['); L = re.findall(r"\{ id: '(\w+)'", s[i:s.index('\n];', i)])
    yok = [k for k in L if not os.path.exists(os.path.join(a.out, k + '.png'))]
    if yok:
        sys.exit('çizimi olmayan başarım: ' + ' '.join(yok))
    D = os.path.join(KOK, 'desktop', 'steam', 'achievement-icons'); os.makedirs(D, exist_ok=True); C, S = 8, 128; R = -(-len(L) // C); T = Image.new('RGBA', (C * S, R * S), (0, 0, 0, 0))
    for n, k in enumerate(L):
        q = Image.open(os.path.join(a.out, k + '.png')).convert('RGB').resize((256, 256), Image.LANCZOS).filter(ImageFilter.UnsharpMask(.8, 60, 2)); q.save(os.path.join(D, f'ACH_{k.upper()}.jpg'), quality=92)
        g = ImageOps.grayscale(q); g = ImageEnhance.Contrast(g).enhance(.62); g = ImageEnhance.Brightness(g).enhance(.52); ImageOps.colorize(g, '#121212', '#d6d6d6').save(os.path.join(D, f'ACH_{k.upper()}_locked.jpg'), quality=90)
        T.paste(Image.open(os.path.join(a.out, 's_' + k + '.png')).resize((S - 4, S - 4), Image.LANCZOS), (n % C * S + 2, n // C * S + 2))
    p = os.path.join(KOK, 'img', 'icons', 'basarim.webp'); T.save(p, 'WEBP', quality=78, method=6, alpha_quality=80)
    y = os.path.join(KOK, 'js', 'iconart.js'); s = open(y, encoding='utf-8').read(); s = re.sub(r"\nconst ACH_ART = .*\n", '', s).rstrip('\n') + '\n'; s += "const ACH_ART = { cols: %d, rows: %d, ids: '%s'.split(' ') };   // img/icons/basarim.webp (tools/icons2d/basarim.py --paket)\n" % (C, R, ' '.join(L)); open(y, 'w', encoding='utf-8').write(s)
    print(len(L), 'başarım; tabaka', os.path.getsize(p) // 1024, 'KB')


if a.paket:
    paket(); sys.exit(0)
for f in sorted(os.listdir(H)):
    if f.startswith('c_') and f.endswith('.py'):
        importlib.import_module(f[:-3])
import ikon
for f in sorted(os.listdir(H)):
    if f.startswith('b_') and f.endswith('.py'):
        importlib.import_module(f[:-3])
k, n = map(int, a.part.split('/')); os.makedirs(a.out, exist_ok=True); bad = 0
for i in (a.only.split(',') if a.only else list(ikon.BAS))[k::n]:
    try:
        q, s = ikon.ciz_basarim(i, a.out); q.save(os.path.join(a.out, i + '.png')); s.save(os.path.join(a.out, 's_' + i + '.png'))
    except Exception as e:
        bad += 1; print('HATA', i, repr(e)[:160], '|', [f.lineno for f in traceback.extract_tb(e.__traceback__)][-3:], flush=True)
print(len(ikon.BAS), 'simge,', bad, 'hata', flush=True); sys.exit(bad > 0)
