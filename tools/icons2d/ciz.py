"""Eşya görsellerini çizer:  python ciz.py --out <klasör> [--only a,b] [--jobs 4] [--size 256]
Gereken: pip install skia-python numpy scipy pillow fonttools brotli  (Linux'ta libegl1, libgl1)"""
import sys, os, argparse, importlib
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
A = argparse.ArgumentParser(); A.add_argument('--out', required=True); A.add_argument('--only', default=''); A.add_argument('--part', default='0/1'); A.add_argument('--jobs', type=int, default=1); A.add_argument('--size', type=int, default=256); a = A.parse_args()
if a.jobs > 1:
    import subprocess
    P = [subprocess.Popen([sys.executable, __file__, '--out', a.out, '--only', a.only, '--size', str(a.size), '--part', f'{k}/{a.jobs}']) for k in range(a.jobs)]; sys.exit(max(p.wait() for p in P))
import firca
for f in sorted(os.listdir(H)):
    if f.startswith('c_') and f.endswith('.py'):
        importlib.import_module(f[:-3])
k, n = map(int, a.part.split('/')); os.makedirs(a.out, exist_ok=True); bad = 0
for i in (a.only.split(',') if a.only else list(firca.ITEMS))[k::n]:
    try:
        firca.ciz(i, os.path.join(a.out, i + '.png'), a.size)
    except Exception as e:
        import traceback
        bad += 1; print('HATA', i, repr(e)[:120], '|', traceback.extract_tb(e.__traceback__)[-2].lineno, flush=True)
print(len(firca.ITEMS), 'kayıtlı,', bad, 'hata', flush=True)
sys.exit(bad > 0)
