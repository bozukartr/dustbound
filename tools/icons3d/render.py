"""Simgeleri çeker:  python render.py --out <klasör> [--only a,b] [--part 0/2] [--size 256] [--samples 64] [--threads 2]
Gereken: Python 3.13 ortamında  pip install bpy pillow fonttools brotli numpy"""
import sys, os, time, argparse, importlib, contextlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
A = argparse.ArgumentParser()
A.add_argument('--out', required=True); A.add_argument('--only', default=''); A.add_argument('--part', default='0/1')
A.add_argument('--size', type=int, default=256); A.add_argument('--samples', type=int, default=64); A.add_argument('--threads', type=int, default=0)
A.add_argument('--skip', action='store_true', help='var olan resimleri yeniden çekme'); A.add_argument('--mods', default='')
a = A.parse_args()
import lib
for m in (a.mods.split(',') if a.mods else sorted(f[:-3] for f in os.listdir(os.path.dirname(os.path.abspath(__file__))) if f.startswith('i_') and f.endswith('.py'))):
    importlib.import_module(m)
ids = a.only.split(',') if a.only else list(lib.ITEMS)
k, n = map(int, a.part.split('/'))
os.makedirs(a.out, exist_ok=True)
bad = 0
for i in ids[k::n]:
    p = os.path.join(a.out, i + '.png')
    if a.skip and os.path.exists(p):
        continue
    t = time.time()
    try:
        lib.shoot(i, p, a.size, a.samples, a.threads)
        print(f'§ {i} {time.time() - t:.1f} sn', flush=True)
    except Exception as e:
        bad += 1
        import traceback
        print(f'§ HATA {i}: {e}', flush=True); traceback.print_exc()
print('§ bitti', 'hata', bad)
