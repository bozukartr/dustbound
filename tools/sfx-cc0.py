#!/usr/bin/env python3
"""FRONTIER'S END — CC0 ses efektleri
   audio/sfx/ altındaki ses dosyalarını CC0 (kamu malı) kaynaklardan yeniden üretir:
     - Freesound: yalnızca CC0 filtresiyle aranır; her sesin lisansı kendi sayfasından ayrıca
       doğrulanır (CC0 değilse betik durur). Herkese açık yüksek kaliteli önizleme indirilir.
     - Kenney (kenney.nl): bütün paketler CC0.
     - OpenGameArt: sayfasında CC0 yazan paketler (OGA tablosu; Kenney'nin ve rubberduck'ın kendi yükledikleri).
   Her ses kırpılır, gerekirse tekil darbelere bölünür (adım, toynak), döngüler dikişsiz
   bağlanır, çeşitler aynı algılanan yükseklikte eşitlenir ve mono ogg'a çevrilir.
   audio/sfx/KAYNAKLAR.md: her dosyanın kaynağı, yazarı ve lisansı.

     pip install numpy scipy imageio-ffmpeg
     python3 tools/sfx-cc0.py              # hepsi (önbellek: .sfx-cache/)
     python3 tools/sfx-cc0.py gun_pistol   # yalnızca bir ses
     python3 tools/sfx-cc0.py search "horse neigh" 4   # CC0 aday ara (en çok 4 sn)
   Sonra: node tools/sfx-manifest.js
   Ses düzeyleri tools/sfx-manifest.js (vol) ve js/audio.js (LOOPGAIN) içinde ayarlanır. """
import os, sys, json, glob, subprocess, re, html, urllib.parse
import numpy as np
from scipy import signal

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, '.sfx-cache')
OUT = os.path.join(ROOT, 'audio', 'sfx')
SR = 44100
FF = subprocess.run([sys.executable, '-c', 'import imageio_ffmpeg as f; print(f.get_ffmpeg_exe())'], capture_output=True, text=True).stdout.strip() or 'ffmpeg'
K = os.path.join(CACHE, 'kenney')
OGA = {   # OpenGameArt paketleri (sayfa, dosya, yazar): hepsinin sayfasında lisans CC0
    'rpg': ('50-rpg-sound-effects', 'RPGsounds_Kenney.zip', 'Kenney'), 'casino': ('54-casino-sound-effects-cards-dice-chips', 'kenney_casino-audio.zip', 'Kenney'),
    'sfx1': ('100-cc0-sfx', '100-CC0-SFX_0.zip', 'rubberduck'), 'sfx2': ('100-cc0-sfx-2', 'sfx_100_v2.zip', 'rubberduck'), 'rpg2': ('80-cc0-rpg-sfx', '80-CC0-RPG-SFX_0.zip', 'rubberduck'),
    'water': ('40-cc0-water-splash-slime-sfx', 'water-splash-slime-sfx.zip', 'rubberduck'), 'wood': ('100-cc0-metal-and-wood-sfx', '100-CC0-wood-metal-SFX.zip', 'rubberduck'), 'loops': ('30-cc0-sfx-loops', 'sfx_loops.zip', 'rubberduck'),
}
OGA_USER = {'forest-bird-sounds': 'PauliuW', 'beach-ocean-waves': 'jasinski (qubodup)', 'frog-croaks': 'ezduzziteh', 'birdcricketfrog-and-mosquito-sounds': 'AJ', 'crow-caw': 'zeroisnotnull', 'ambient-bird-sounds': 'isaiah658', 'park-ambiences': 'Thimras', 'steamboat-engine-sound': ''}   # tek dosyalar: 'f:sayfa/dosya'
KENNEY = ['impact-sounds', 'rpg-audio', 'interface-sounds', 'ui-audio', 'casino-audio']

# ---------------- Freesound (CC0) ----------------
import sys, re, json, urllib.parse, subprocess, os, html
def fetch(url):
    r = subprocess.run(['curl', '-sL', '-m', '40', url], capture_output=True)
    return r.stdout.decode('utf8', 'replace')
def search(q, maxdur=None, mindur=None, page=1):
    f = 'license:"Creative Commons 0"'
    if maxdur or mindur: f += f' duration:[{mindur or 0} TO {maxdur or 9999}]'
    url = 'https://freesound.org/search/?' + urllib.parse.urlencode({'q': q, 'f': f, 'page': page})
    s = fetch(url)
    out = []
    for blk in s.split('class="bw-search__result"')[1:]:
        g = lambda k: (re.search(k + r'="([^"]*)"', blk) or [None, None])[1]
        rating = re.search(r'Average rating of ([\d.]+)', blk)
        nr = re.search(r'\((\d+) ratings?\)', blk)
        out.append({'id': g('data-sound-id'), 'user': g('data-username'), 'title': html.unescape(g('data-title') or ''),
                    'dur': round(float(g('data-duration') or 0), 2), 'dl': int(g('data-num-downloads') or 0),
                    'rating': float(rating.group(1)) if rating else 0, 'sr': g('data-samplerate'),
                    'mp3': (g('data-mp3') or '').replace('-lq.mp3', '-hq.mp3'), 'wave': g('data-waveform'), 'spec': g('data-spectrum')})
    return out
def get(sid, user=None, dest=None):
    __import__('time').sleep(7)      # siteyi yormadan, sırayla
    page = fetch(f'https://freesound.org/s/{sid}/')
    for _ in range(6):                    # site yavaşlatıyorsa (kısa ret sayfası) bekle, sonra yeniden dene
        if len(page) > 5000: break
        __import__('time').sleep(75); page = fetch(f'https://freesound.org/s/{sid}/')
    um = re.search(r'href="/people/([^/"]+)/sounds/' + sid + r'/"', page) or re.search(r'data-username="([^"]+)"', page)
    user = um.group(1) if um else (user or '?')
    lic = re.search(r'creativecommons\.org/(publicdomain/zero|licenses/[a-z-]+)/[\d.]+', page)
    lic = lic.group(0) if lic else 'BİLİNMİYOR'
    if 'publicdomain/zero' not in lic: return {'id': sid, 'license': lic, 'ok': False}
    m = re.search(r'https://cdn\.freesound\.org/previews/\d+/' + sid + r'_\d+-hq\.mp3', page)
    url = m.group(0) if m else None
    if not url:
        m = re.search(r'https://cdn\.freesound\.org/previews/\d+/' + sid + r'_\d+-lq\.mp3', page); url = m and m.group(0).replace('-lq', '-hq')
    title = re.search(r'<title>([^<]*)</title>', page)
    dest = dest or os.path.join(CACHE, 'fs', f'{sid}.mp3')
    subprocess.run(['curl', '-sL', '-m', '60', url, '-o', dest])
    return {'id': sid, 'user': user, 'license': lic, 'ok': True, 'url': f'https://freesound.org/people/{user}/sounds/{sid}/', 'file': dest, 'title': html.unescape(title.group(1).strip()) if title else ''}

def oga(pack):
    """OpenGameArt paketini bir kez indir ve aç; sayfasında CC0 yazmıyorsa dur"""
    page, fn, user = OGA[pack]; d = os.path.join(CACHE, 'oga', fn[:-4])
    if os.path.isdir(d): return d
    os.makedirs(d, exist_ok=True); h = fetch('https://opengameart.org/content/' + page)
    if "license-name'>CC0" not in h: raise SystemExit('OpenGameArt sayfasında CC0 yok: ' + page)
    z = d + '.zip'; subprocess.run(['curl', '-sL', '-m', '180', 'https://opengameart.org/sites/default/files/' + fn, '-o', z], check=True); subprocess.run(['unzip', '-qo', z, '-d', d], check=True)
    return d

def kenney(pack):
    """Kenney paketini (CC0) bir kez indir ve aç"""
    d = os.path.join(K, pack)
    if os.path.isdir(d): return
    os.makedirs(K, exist_ok=True)
    page = fetch('https://kenney.nl/assets/' + pack)
    m = re.search(r'https://kenney\.nl/media/pages/assets/' + pack + r'/[^\'"]+\.zip', page)
    if not m or 'CC0' not in page: raise SystemExit('Kenney paketi bulunamadı ya da CC0 değil: ' + pack)
    z = os.path.join(K, pack + '.zip')
    subprocess.run(['curl', '-sL', '-m', '180', m.group(0), '-o', z], check=True)
    subprocess.run(['unzip', '-qo', z, '-d', d], check=True)

META = {}          # kaynak anahtarı -> {title, user, url, license}
CREDITS = []       # (çıktı dosyası, kaynak anahtarları)

def load(path):
    r = subprocess.run([FF, '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True)
    return np.frombuffer(r.stdout, dtype=np.float32).astype(np.float64)

def src(key):
    """'fs:123' ya da 'k:paket/desen' -> [(anahtar, dizi)]"""
    if key.startswith('fs:'):
        sid = key[3:]
        os.makedirs(os.path.join(CACHE, 'fs'), exist_ok=True)
        f = os.path.join(CACHE, 'fs', sid + '.mp3')
        mf = os.path.join(CACHE, 'fs', sid + '.json')
        if not os.path.exists(mf):
            r = get(sid)
            if not r.get('ok'): raise SystemExit(f'LİSANS CC0 DEĞİL: {sid} {r}')
            json.dump(r, open(mf, 'w'), ensure_ascii=False)
        m = json.load(open(mf))
        META[key] = {'title': re.sub(r'^Freesound - ', '', m['title']), 'url': m['url'], 'user': m['user'], 'license': 'CC0 1.0'}
        return [(key, load(f))]
    if key.startswith('f:'):
        page, fn = key[2:].split('/', 1); f = os.path.join(CACHE, 'oga', page + '__' + fn)
        if not os.path.exists(f):
            os.makedirs(os.path.dirname(f), exist_ok=True); h = fetch('https://opengameart.org/content/' + page); __import__('time').sleep(10)
            if "license-name'>CC0" not in h or re.search(r"license-name'>(?!CC0)", h): raise SystemExit('OpenGameArt sayfasında CC0 yok: ' + page)
            subprocess.run(['curl', '-sfL', '-m', '180', 'https://opengameart.org/sites/default/files/' + fn, '-o', f], check=True); __import__('time').sleep(10)
        META[key] = {'title': page, 'url': 'https://opengameart.org/content/' + page, 'user': OGA_USER.get(page) or 'OpenGameArt', 'license': 'CC0 1.0'}; return [(key, load(f))]
    if key.startswith('o:'):
        pack, pat = key[2:].split('/', 1); files = sorted(glob.glob(os.path.join(oga(pack), '**', pat), recursive=True)); out = []
        if not files: raise SystemExit('OpenGameArt dosyası yok: ' + key)
        for f in files: kk = 'o:' + pack + '/' + os.path.basename(f); META[kk] = {'title': os.path.basename(f), 'url': 'https://opengameart.org/content/' + OGA[pack][0], 'user': OGA[pack][2], 'license': 'CC0 1.0'}; out.append((kk, load(f)))
        return out
    if key.startswith('k:'):
        pack, pat = key[2:].split('/', 1)
        kenney(pack)
        files = sorted(glob.glob(os.path.join(K, pack, '**', pat), recursive=True))
        if not files: raise SystemExit('Kenney dosyası yok: ' + key)
        out = []
        for f in files:
            kk = 'k:' + pack + '/' + os.path.basename(f)
            META[kk] = {'title': os.path.basename(f), 'url': 'https://kenney.nl/assets/' + pack, 'user': 'Kenney', 'license': 'CC0 1.0'}
            out.append((kk, load(f)))
        return out
    raise ValueError(key)

# ---------------- işlemler ----------
def db(x): return 20 * np.log10(max(x, 1e-12))
def envelope(x, ms=5):
    n = max(1, int(SR * ms / 1000)); return np.convolve(np.abs(x), np.ones(n) / n, mode='same')
def trim(x, head_db=-40, tail_db=-55, pre=0.004, fade=0.03):
    if not len(x): return x
    e = envelope(x, 3); pk = e.max()
    on = np.where(e > pk * 10 ** (head_db / 20))[0]
    if not len(on): return x
    a = max(0, on[0] - int(pre * SR))
    tl = np.where(e > pk * 10 ** (tail_db / 20))[0]
    b = min(len(x), tl[-1] + int(0.02 * SR))
    y = x[a:b].copy()
    nf = min(len(y) // 3, int(fade * SR))
    if nf > 0: y[-nf:] *= np.linspace(1, 0, nf) ** 2
    ni = min(len(y) // 10, int(0.002 * SR))
    if ni > 0: y[:ni] *= np.linspace(0, 1, ni)
    return y
def onsets(x, min_gap=0.12, rel_db=-18):
    e = envelope(x, 4)
    d = np.diff(e, prepend=0)
    pk = e.max(); idx = []
    thr = pk * 10 ** (rel_db / 20)
    gap = int(min_gap * SR); last = -gap
    above = e > thr
    for i in range(1, len(e)):
        if above[i] and not above[i - 1] and i - last >= gap:
            idx.append(i); last = i
    return idx
def slices(x, n=None, length=0.25, min_gap=0.12, rel_db=-18, fade=0.04, iso=0):
    """tekil darbeleri ayır (adım, toynak, çoklu atış dosyası).
       iso: önündeki ve ardındaki darbeye en az bu kadar (sn) uzak olanlar — üst üste binmiş vuruşlar alınmaz"""
    out = []
    ons = onsets(x, min_gap, rel_db)
    if iso:
        g = int(iso * SR)
        ons = [o for i, o in enumerate(ons) if (i == 0 or o - ons[i - 1] >= g) and (i + 1 == len(ons) or ons[i + 1] - o >= g)]
    for i, o in enumerate(ons):
        a = max(0, o - int(0.006 * SR)); b = min(len(x), a + int(length * SR))
        if i + 1 < len(ons): b = min(b, ons[i + 1] - int(0.004 * SR))
        y = x[a:b].copy()
        if len(y) < int(0.05 * SR): continue
        nf = min(len(y) // 2, int(fade * SR)); y[-nf:] *= np.linspace(1, 0, nf) ** 2
        out.append(y)
    # en güçlü ve birbirine benzeyen darbeler
    out.sort(key=lambda y: -np.sqrt(np.mean(y ** 2)))
    if n: out = out[:n]
    return out
def first_event(x, maxlen, rel_db=-5, min_gap=0.45):
    """dosyada birden çok atış varsa yalnızca ilki (kuyruğuyla)"""
    x = trim(x)
    ons = onsets(x, min_gap, rel_db)
    end = len(x)
    if len(ons) > 1: end = ons[1] - int(0.01 * SR)
    y = x[:min(end, int(maxlen * SR))].copy()
    nf = min(len(y) // 3, int(0.08 * SR)); y[-nf:] *= np.linspace(1, 0, nf) ** 2
    return y
def pitch(x, r):
    """perde (ve süre) oranı: r>1 tiz"""
    if abs(r - 1) < 1e-3: return x
    n = int(len(x) / r)
    return signal.resample(x, n)
def filt(x, kind, f, order=2):
    b, a = signal.butter(order, f / (SR / 2), btype=kind); return signal.lfilter(b, a, x)
def loop(x, length, xf=1.5, start=1.0):
    """döngü: [start, start+length] arası; sonu başına eşit güçte örtüşerek bağlanır"""
    a = int(start * SR); L = int(length * SR); X = int(xf * SR)
    if a + L + X > len(x): a = max(0, len(x) - L - X)
    seg = x[a:a + L + X].copy()
    body, tail = seg[:L].copy(), seg[L:L + X]
    t = np.linspace(0, np.pi / 2, len(tail))
    body[:len(tail)] = body[:len(tail)] * np.sin(t) + tail * np.cos(t)
    return body
def norm_peak(x, peak_db):
    m = np.abs(x).max(); return x / m * 10 ** (peak_db / 20) if m > 0 else x
def norm_rms(x, rms_db=-20, ceil=-3):
    r = np.sqrt(np.mean(x ** 2)); y = x / r * 10 ** (rms_db / 20)
    m = np.abs(y).max(); lim = 10 ** (ceil / 20)
    if m > lim: y = np.tanh(y / lim) * lim
    return y
def dc(x): return filt(x, 'high', 25, 2)
def loud(x, win=0.1):
    W = int(win * SR)
    if len(x) <= W: return np.sqrt(np.mean(x ** 2))
    c = np.cumsum(np.concatenate([[0], x ** 2]))
    return np.sqrt(((c[W:] - c[:-W]) / W).max())
def norm_group(ys, target_db, ceil_db=-3.0):
    """çeşitler aynı algılanan yükseklikte (en yüksek 100 ms RMS); tepe tavanı aşılırsa yumuşak sınır"""
    out = []
    lim = 10 ** (ceil_db / 20)
    for y in ys:
        y = dc(y); y = y / max(loud(y), 1e-9) * 10 ** (target_db / 20)
        m = np.abs(y).max()
        # tavan: hafif aşımda yumuşak sınır (tanh asla tavanı geçmez), çok aşımda önce kıs
        if m > lim * 2: y = y / m * lim * 2
        if np.abs(y).max() > lim * 0.7:
            k = lim * 0.7; a = np.abs(y); over = a > k
            y[over] = np.sign(y[over]) * (k + (lim - k) * np.tanh((a[over] - k) / (lim - k)))
        out.append(y)
    return out

def write(name, k, y, keys, quality=4):
    os.makedirs(OUT, exist_ok=True)
    fn = f'{name}_{k:02d}.ogg'
    p = subprocess.run([FF, '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libvorbis', '-q:a', str(quality), os.path.join(OUT, fn)],
                       input=y.astype(np.float32).tobytes())
    if p.returncode: raise SystemExit('ffmpeg hata ' + fn)
    # Safari .ogg açamaz: aynı adla mp3 yedeği (oyun hangisini açabiliyorsa onu yükler)
    mp = fn[:-4] + '.mp3'
    p = subprocess.run([FF, '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-q:a', '5' if quality >= 4 else '6', os.path.join(OUT, mp)],
                       input=y.astype(np.float32).tobytes())
    if p.returncode: raise SystemExit('ffmpeg hata ' + mp)
    CREDITS.append((fn, keys))

# ---------- tarif ----------
LV = {  # tepe seviyeleri (dBFS) — eski ses tasarımıyla aynı (manifestteki vol ayarları buna göre)
    'gun_': -0.8, 'gun_bow': -3, 'reload_pistol': -6, 'reload_repeater': -5, 'reload_shotgun': -5, 'explosion': -0.5, 'ricochet': -6,
    'hit_flesh': -6, 'hit_dirt': -7, 'hit_wood': -6, 'step_': -3, 'hoof_': -3, 'horse_neigh': -3, 'wolf_howl': -5, 'coyote_howl': -5,
    'growl': -3, 'growl_bear': -3, 'cougar': -4, 'bird': -9, 'owl': -8, 'hawk': -9, 'thunder': -2, 'train_whistle': -6, 'punch': -2,
    'thud': -3, 'door_open': -4, 'saloon_door': -4, 'coins': -6, 'drink': -6, 'eat': -7, 'lasso': -6, 'rope': -6, 'skin': -6,
    'whistle': -4, 'gun_far': -3, 'car_crash': -1, 'ui_move': -14, 'ui_ok': -10, 'ui_back': -12, 'ui_error': -10, 'ui_pick': -12, 'chime': -6, 'discover': -7,
}
TL = {  # hedef algılanan yükseklik (en yüksek 100 ms RMS, dBFS)
    'gun_': -10, 'gun_bow': -18, 'reload_': -22, 'explosion': -9, 'ricochet': -20, 'hit_': -18, 'punch': -14, 'thud': -15,
    'step_': -20, 'hoof_': -18, 'horse_neigh': -16, 'whistle': -16, 'growl': -16, 'growl_bear': -16, 'cougar': -16,
    'wolf_howl': -18, 'coyote_howl': -18, 'bird': -24, 'owl': -22, 'hawk': -24, 'thunder': -16, 'train_whistle': -18,
    'door_open': -20, 'saloon_door': -20, 'coins': -22, 'drink': -22, 'eat': -22, 'lasso': -20, 'rope': -24, 'skin': -20,
    'ui_': -26, 'ui_move': -30, 'chime': -20, 'discover': -20,
    'gun_far': -16, 'gun_dry': -24, 'gun_draw': -22, 'gun_handle': -25, 'casing': -30, 'swing': -24, 'axe': -15, 'tree_fall': -15, 'hammer': -18, 'crate': -18, 'chest': -21, 'door_knock': -18, 'body_fall': -16, 'splash': -17,
    'plop': -24, 'pour': -26, 'cloth': -26, 'cup': -24, 'paper': -25, 'pen': -28, 'lock_pin': -26, 'lock_open': -21, 'chip': -26, 'card': -26, 'coin_tick': -32, 'pool_hit': -22, 'pool_pot': -22, 'anvil': -20, 'debris': -18,
    'car_crash': -12, 'car_horn': -16, 'bell_small': -22, 'sting': -16, 'focus_in': -18, 'focus_out': -22, 'heart': -18, 'retch': -20, 'crow': -22, 'rooster': -22, 'shovel': -20, 'harmonica': -20, 'reel': -26,
}
def target(name):
    if name in TL: return TL[name]
    for k, v in TL.items():
        if k.endswith('_') and name.startswith(k): return v
    return -20
def level(name):
    if name in LV: return LV[name]
    for k, v in LV.items():
        if k.endswith('_') and name.startswith(k): return v
    return -6

def one(name, keys, prep=lambda x: trim(x), maxn=None):
    """her kaynak dosyadan bir çeşit"""
    got = []
    for key in keys:
        for kk, x in src(key):
            y = prep(x)
            if y is None or not len(y): continue
            got.append((kk, y))
    if maxn: got = got[:maxn]
    for k, ((kk, _), y) in enumerate(zip(got, norm_group([y for _, y in got], target(name))), 1): write(name, k, y, [kk])
def hits(name, keys, n_each=4, length=0.25, prep=lambda x: x, post=lambda y: y, total=8, rel_db=-18, min_gap=0.12, iso=0, fade=0.04):
    """kaynaklardan tekil darbeleri ayır"""
    pool = []
    for key in keys:
        for kk, x in src(key):
            for y in slices(prep(x), n_each, length, min_gap, rel_db, fade, iso): pool.append((kk, post(y)))
    pool = pool[:total]
    for k, ((kk, _), y) in enumerate(zip(pool, norm_group([y for _, y in pool], target(name))), 1): write(name, k, y, [kk])
def amb(name, key, length=20, start=1.0, prep=lambda x: x, rms=-20, ceil=-3):
    for kk, x in src(key):
        y = loop(prep(x), length, 1.5, start)
        write(name, 1, dc(norm_rms(y, rms, ceil)), [kk], quality=3)
        return

def mix(name, takes, quality=4):
    """katmanlı ses: her çeşit [(kaynak, başlama sn, düzey dB, perde, işlem)] listesidir; parçalar üst üste konur"""
    got = []
    for take in takes:
        parts, keys = [], []
        for key, at, g, pt, *fx in take:
            kk, x = src(key)[0]; x = pitch(trim(x, -24), pt); x = fx[0](x) if fx else x; x = x / max(np.abs(x).max(), 1e-9) * 10 ** (g / 20); parts.append((int(at * SR), x)); keys.append(kk)
        y = np.zeros(max(a + len(x) for a, x in parts))
        for a, x in parts: y[a:a + len(x)] += x
        got.append((keys, y))
    for k, ((keys, _), y) in enumerate(zip(got, norm_group([y for _, y in got], target(name))), 1): write(name, k, y, sorted(set(keys)), quality)
def scatter(length, layers, seed=7):
    """dikişsiz ortam: tekil kayıtlar halkaya serpilir (sondan taşan başa döner). layers: [(kaynaklar, adet, dB alt, dB üst, perde alt, perde üst, alçak geçiren alt, üst)]"""
    rg = np.random.default_rng(seed); N = int(length * SR); y = np.zeros(N); used = []
    for keys, n, g0, g1, p0, p1, f0, f1 in layers:
        S = [src(k)[0] for k in keys]; used += [k for k, _ in S]
        for i in range(n):
            x = S[int(rg.integers(len(S)))][1]; x = trim(x); x = pitch(x, rg.uniform(p0, p1)); x = filt(x, 'low', rg.uniform(f0, f1)) if f1 < 18000 else x; x = x / max(np.abs(x).max(), 1e-9) * 10 ** (rg.uniform(g0, g1) / 20); a = int((i + rg.uniform(0, 0.9)) / n * N)
            for k in range(0, len(x), N): z = x[k:k + N]; ix = (a + np.arange(len(z))) % N; y[ix] += z
    return y, sorted(set(used))
def bed(name, y, keys, rms=-20, ceil=-3): write(name, 1, dc(norm_rms(y, rms, ceil)), keys, quality=3)
def fade(y, a=0.01, b=0.08):
    y = y.copy(); n, m = min(int(a * SR), len(y) // 4), min(int(b * SR), len(y) // 2); y[:n] *= np.linspace(0, 1, n); y[-m:] *= np.linspace(1, 0, m) ** 2; return y

def build(only=None):
    T = lambda nm: only is None or nm in only
    gun = lambda ml: (lambda x: first_event(x, ml))
    # silahlar
    if T('gun_pistol'): one('gun_pistol', ['fs:683186', 'fs:683175', 'fs:392229', 'fs:645316'], gun(1.3))
    if T('gun_repeater'): one('gun_repeater', ['fs:49513', 'fs:46655'], gun(1.6))
    if T('gun_rifle'): one('gun_rifle', ['fs:450853', 'fs:411567', 'fs:484036'], gun(1.9))
    if T('gun_shotgun'): one('gun_shotgun', ['fs:473846', 'fs:405504', 'fs:660299'], gun(1.6))
    if T('gun_bow'): one('gun_bow', ['fs:394179', 'fs:536068'], lambda x: trim(x)[:int(0.6 * SR)])
    if T('reload_pistol'): one('reload_pistol', ['fs:177863', 'fs:722902'], lambda x: trim(x)[:int(2.4 * SR)])
    if T('reload_repeater'): one('reload_repeater', ['fs:523402', 'fs:523401'], lambda x: trim(x))
    if T('reload_shotgun'): one('reload_shotgun', ['fs:200966', 'fs:266105'], lambda x: trim(x)[:int(1.8 * SR)])
    if T('explosion'): one('explosion', ['fs:609587', 'fs:516914', 'fs:398283'], lambda x: trim(x)[:int(4.5 * SR)])
    if T('ricochet'): one('ricochet', ['fs:392975', 'fs:148840'], lambda x: trim(x)[:int(1.2 * SR)])
    # isabet ve dövüş
    if T('hit_flesh'): one('hit_flesh', ['fs:511194', 'fs:528263', 'k:impact-sounds/impactPunch_medium_00[01].ogg'], lambda x: trim(x)[:int(0.6 * SR)])
    if T('hit_dirt'): one('hit_dirt', ['fs:789388', 'k:impact-sounds/impactSoft_medium_00[012].ogg'], lambda x: trim(x)[:int(0.6 * SR)])
    if T('hit_wood'): one('hit_wood', ['k:impact-sounds/impactWood_medium_00[012].ogg', 'k:impact-sounds/impactPlank_medium_000.ogg'])
    if T('punch'): one('punch', ['k:impact-sounds/impactPunch_heavy_00[0-3].ogg'])
    if T('thud'): one('thud', ['k:impact-sounds/impactSoft_heavy_00[0-2].ogg'])
    # ayak sesleri
    if T('step_grass'): one('step_grass', ['k:impact-sounds/footstep_grass_00[0-4].ogg'])
    if T('step_snow'): one('step_snow', ['k:impact-sounds/footstep_snow_00[0-4].ogg'])
    if T('step_wood'): one('step_wood', ['k:impact-sounds/footstep_wood_00[0-4].ogg'])
    if T('step_stone'): one('step_stone', ['k:impact-sounds/footstep_concrete_00[0-4].ogg'])
    if T('step_dirt'): hits('step_dirt', ['fs:353799'], n_each=6, length=0.3, total=6)
    if T('step_mud'): hits('step_mud', ['fs:488069', 'fs:488068'], n_each=3, length=0.4, total=6)
    if T('step_sand'): hits('step_sand', ['fs:725875'], n_each=6, length=0.35, total=6)
    if T('step_water'): hits('step_water', ['fs:861369'], n_each=6, length=0.45, total=6, min_gap=0.2)
    # toynaklar: yürüyüş kayıtlarındaki yalıtılmış tekil vuruşlar (dörtnala kayıtlarında vuruşlar iç içe geçer);
    # kısa (≈0,15 sn) ve hızlı sönen kesitler: oyundaki yürüyüş ritmi (adım, tırıs, eşkin, dörtnala) bunlardan kurulur
    HOOF = dict(n_each=10, length=0.16, total=8, iso=0.18, fade=0.06, rel_db=-20)
    if T('hoof_dirt'): hits('hoof_dirt', ['fs:581833'], **HOOF)
    if T('hoof_stone'): hits('hoof_stone', ['fs:479689'], **HOOF)
    if T('hoof_grass'): hits('hoof_grass', ['fs:581833'], post=lambda y: filt(pitch(y, 0.94), 'low', 2800), **HOOF)
    if T('hoof_sand'): hits('hoof_sand', ['fs:581833'], post=lambda y: filt(pitch(y, 0.85), 'low', 2200), **HOOF)
    if T('hoof_wood'): hits('hoof_wood', ['k:impact-sounds/impactWood_heavy_00[0-4].ogg'], n_each=1, length=0.2, total=5, fade=0.06, post=lambda y: filt(pitch(y, 0.8), 'low', 2500))
    if T('hoof_snow'): hits('hoof_snow', ['k:impact-sounds/footstep_snow_00[0-4].ogg'], n_each=1, length=0.22, total=5, fade=0.06, post=lambda y: pitch(y, 0.72))
    if T('hoof_mud'): hits('hoof_mud', ['fs:488069'], n_each=6, length=0.22, total=6, fade=0.06, post=lambda y: pitch(y, 0.82))
    if T('hoof_water'): hits('hoof_water', ['fs:861369'], n_each=6, length=0.3, total=6, min_gap=0.2, fade=0.08, post=lambda y: pitch(y, 0.85))
    # at ve hayvanlar
    if T('horse_neigh'): one('horse_neigh', ['fs:269571', 'fs:826753'])
    if T('whistle'): one('whistle', ['fs:320140', 'fs:617012'])
    if T('growl'): one('growl', ['fs:13789', 'fs:342204'], lambda x: trim(x)[:int(2.5 * SR)])
    if T('growl_bear'): one('growl_bear', ['fs:410343', 'fs:77634'], lambda x: trim(x)[:int(3.5 * SR)])
    if T('cougar'): one('cougar', ['fs:516829', 'fs:270383'], lambda x: pitch(trim(x)[:int(3.2 * SR)], 1.18))
    if T('wolf_howl'): one('wolf_howl', ['fs:398430'], lambda x: trim(x))
    if T('coyote_howl'): one('coyote_howl', ['fs:558725', 'fs:398430'], lambda x: pitch(trim(x), 1.3) if len(x) > 6 * SR else trim(x))
    if T('bird'): one('bird', ['fs:233255', 'fs:233254', 'fs:511094'], lambda x: trim(x)[:int(1.6 * SR)])
    if T('owl'): one('owl', ['fs:465697', 'fs:398734'])
    if T('hawk'): one('hawk', ['fs:381200', 'fs:774252'])
    if T('thunder'): one('thunder', ['fs:581124', 'fs:21733', 'fs:38250'], lambda x: trim(x, tail_db=-50, fade=0.8)[:int(9 * SR)])
    if T('train_whistle'): one('train_whistle', ['fs:71778'])
    # ortam döngüleri (RMS -20 dBFS)
    if T('amb_wind'): amb('amb_wind', 'fs:726319', 10, 1.0)
    if T('amb_wind_strong'): amb('amb_wind_strong', 'fs:459981', 20, 4.0)
    if T('amb_rain'): amb('amb_rain', 'fs:595717', 18, 1.5)
    if T('amb_fire'): amb('amb_fire', 'fs:350757', 20, 3.0, ceil=-8)
    if T('amb_river'): amb('amb_river', 'fs:415151', 18, 3.0)
    if T('amb_crickets'): amb('amb_crickets', 'fs:734642', 20, 3.0)
    if T('amb_crowd'): amb('amb_crowd', 'fs:634880', 20, 3.0)
    # hikâye ve gerçek kayıtlı el işleri (eskiden kodla üretilen "bip"ler)
    lo = lambda f: (lambda y: filt(y, 'low', f)); hi = lambda f: (lambda y: filt(y, 'high', f))
    if T('paper'): one('paper', ['o:rpg/bookFlip*.ogg'])
    if T('pen'): one('pen', ['fs:337091', 'fs:154431'], lambda x: fade(trim(x)[:int(1.5 * SR)]))
    if T('cloth'): one('cloth', ['o:rpg/cloth[1-4].ogg'])
    if T('cup'): mix('cup', [[('o:rpg/metalPot1.ogg', 0, 0, 1.45)], [('o:rpg/metalPot2.ogg', 0, 0, 1.25)]])
    if T('gun_handle'): mix('gun_handle', [[('o:rpg/handleSmallLeather.ogg', 0, -2, 1), ('o:rpg/metalClick.ogg', 0.03, -12, 0.9)], [('o:rpg/handleSmallLeather2.ogg', 0, -2, 0.9), ('o:rpg/metalLatch.ogg', 0.05, -15, 0.8)]])
    if T('gun_draw'): mix('gun_draw', [[('o:rpg/dropLeather.ogg', 0, -5, 1.25), ('o:rpg/clothBelt.ogg', 0.02, -6, 1.1), ('o:rpg/metalClick.ogg', 0.16, -5, 0.8)], [('o:rpg/handleSmallLeather.ogg', 0, -4, 0.85), ('o:rpg/clothBelt2.ogg', 0.02, -6, 1.1), ('o:rpg/metalLatch.ogg', 0.17, -8, 0.75)]])
    if T('gun_dry'): mix('gun_dry', [[('o:rpg/metalClick.ogg', 0, 0, 1.5), ('o:rpg/metalLatch.ogg', 0.01, -6, 1.3)], [('o:rpg/metalLatch.ogg', 0, 0, 1.45), ('o:rpg/metalClick.ogg', 0.012, -8, 1.7)]])
    if T('gun_far'): one('gun_far', ['fs:541164', 'fs:385812'], lambda x: fade(trim(x, -20)[:int(2.8 * SR)], 0.002, 0.6))
    if T('casing'): hits('casing', ['o:rpg2/item_coins_01.ogg', 'o:rpg2/item_coins_02.ogg', 'o:rpg/handleCoins.ogg'], n_each=2, length=0.22, total=5, min_gap=0.05, fade=0.12, post=lambda y: hi(1800)(pitch(y, 1.55)))
    if T('swing'): mix('swing', [[('o:sfx2/sfx100v2_air_03.ogg', 0, 0, 0.62, lo(2600))], [('o:sfx2/sfx100v2_air_03.ogg', 0, 0, 0.74, lo(3000))]])
    if T('axe'): mix('axe', [[('fs:421929', 0, 0, 1), ('o:rpg/chop.ogg', 0, -5, 0.8)], [('fs:421928', 0, 0, 1), ('o:rpg/chop.ogg', 0, -6, 0.86)], [('fs:421929', 0, 0, 0.92), ('o:wood/wood_hit_04.ogg', 0.004, -8, 0.8)]])
    if T('tree_fall'): one('tree_fall', ['fs:139952'], lambda x: trim(x, fade=0.6))
    if T('hammer'): mix('hammer', [[('o:wood/hammer_02.ogg', 0, 0, 0.92, lo(5200)), ('o:wood/wood_hammer_02.ogg', 0, -5, 1), ('o:wood/hammer_04.ogg', 0.34, -1, 0.95, lo(5200)), ('o:wood/wood_hammer_02.ogg', 0.34, -6, 1.04)], [('o:wood/hammer_03.ogg', 0, 0, 0.9, lo(5200)), ('o:wood/wood_hammer_01.ogg', 0, -5, 1)]])
    if T('crate'): mix('crate', [[('o:wood/wood_falling_03.ogg', 0, 0, 0.9), ('o:sfx1/slam_04.ogg', 0, -6, 0.8, lo(700))], [('o:wood/wood_falling_04.ogg', 0, 0, 0.88), ('o:sfx1/slam_03.ogg', 0, -7, 0.9, lo(700))], [('o:wood/wood_close_01.ogg', 0, 0, 0.85), ('o:sfx1/slam_04.ogg', 0.01, -7, 0.72, lo(700))]])
    if T('chest'): mix('chest', [[('o:rpg/creak1.ogg', 0, -4, 1.1), ('o:sfx1/wooded_box_open.ogg', 0.1, 0, 0.9)], [('o:rpg/metalLatch.ogg', 0, -8, 0.8), ('o:sfx1/wooded_box_open.ogg', 0.09, 0, 0.82)]])
    if T('door_knock'): mix('door_knock', [[('o:wood/wood_hit_07.ogg', 0, 0, 1), ('o:wood/wood_hit_07.ogg', 0.2, -2, 1.02), ('o:wood/wood_hit_07.ogg', 0.42, -0.5, 0.98)], [('o:wood/wood_hit_08.ogg', 0, 0, 1.2), ('o:wood/wood_hit_08.ogg', 0.19, -1.5, 1.22)]])
    if T('body_fall'): mix('body_fall', [[('o:sfx1/slam_04.ogg', 0, 0, 0.62, lo(520)), ('o:rpg/cloth1.ogg', 0.01, -7, 0.8), ('o:sfx1/slam_04.ogg', 0.13, -8, 0.72, lo(420))], [('o:sfx1/slam_03.ogg', 0, 0, 0.7, lo(480)), ('o:rpg/cloth3.ogg', 0.02, -7, 0.75), ('o:sfx1/slam_04.ogg', 0.17, -9, 0.6, lo(420))]])
    if T('splash'): one('splash', ['o:water/splash_04.ogg', 'o:water/splash_05.ogg', 'o:water/splash_02.ogg'], lambda x: pitch(trim(x), 0.78))
    if T('plop'): one('plop', ['o:sfx1/plop_0[12].ogg', 'o:water/splash_03.ogg'])
    if T('pour'): one('pour', ['o:water/loop_water_02.ogg'], lambda x: fade(np.tile(x, 3)[:int(2.4 * SR)], 0.08, 0.6))
    if T('lock_pin'): mix('lock_pin', [[('o:rpg/metalClick.ogg', 0, 0, 1.25)], [('o:rpg/metalLatch.ogg', 0, 0, 1.1)]])
    if T('lock_open'): mix('lock_open', [[('o:wood/lock_open_01.ogg', 0, 0, 0.9), ('o:rpg/metalLatch.ogg', 0.28, -6, 0.7)]])
    if T('chip'): one('chip', ['o:casino/chips-collide-[1-4].ogg'])
    if T('card'): one('card', ['o:casino/card-place-[1-4].ogg'])
    if T('coin_tick'): one('coin_tick', ['o:casino/chip-lay-[1-3].ogg'], lambda x: fade(trim(x)[:int(0.06 * SR)], 0.001, 0.03))
    if T('pool_hit'): mix('pool_hit', [[('o:rpg2/item_stone_02.ogg', 0, 0, 1.35), ('o:wood/wood_hit_06.ogg', 0, -8, 1.9)], [('o:rpg2/item_stone_04.ogg', 0, 0, 1.3, lambda y: fade(y[:int(0.09 * SR)], 0.0005, 0.05)), ('o:wood/wood_hit_06.ogg', 0, -9, 2.0)]])
    if T('pool_pot'): mix('pool_pot', [[('o:wood/wood_hit_05.ogg', 0, 0, 0.9), ('o:loops/rolling.ogg', 0.05, -14, 1.2, lambda y: fade(y[:int(0.6 * SR)], 0.02, 0.4))]])
    if T('anvil'): one('anvil', ['o:wood/metal_hit_01.ogg', 'o:wood/metal_hit_02.ogg', 'o:wood/metal_hit_03.ogg'], lambda x: pitch(trim(x), 0.9))
    if T('debris'): mix('debris', [[('o:rpg2/stones_03.ogg', 0, 0, 0.8), ('o:wood/wood_falling_05.ogg', 0.18, -4, 0.8), ('o:rpg2/stones_02.ogg', 0.55, -7, 0.75)], [('o:rpg2/stones_02.ogg', 0, 0, 0.75), ('o:wood/wood_falling_01.ogg', 0.12, -4, 0.7), ('o:rpg2/stones_03.ogg', 0.4, -8, 0.9)]])
    if T('car_crash'): mix('car_crash', [[('o:wood/metal_slam_01.ogg', 0, 0, 0.8), ('o:sfx1/slam_03.ogg', 0, -2, 0.7, lo(700)), ('o:wood/metal_falling_01.ogg', 0.1, -9, 0.9), ('o:wood/wood_cracking_03.ogg', 0.02, -7, 0.8)], [('o:wood/metal_slam_01.ogg', 0, 0, 0.68), ('o:sfx1/slam_02.ogg', 0, -3, 0.8, lo(700)), ('o:wood/metal_falling_02.ogg', 0.12, -9, 0.8)]])
    if T('bell_small'): one('bell_small', ['o:sfx1/bell_01.ogg'])
    if T('sting'): mix('sting', [[('o:sfx1/gong_02.ogg', 0, 0, 0.5, lo(900)), ('o:sfx1/slam_04.ogg', 0, -2, 0.4, lo(260)), ('o:sfx1/gong_01.ogg', 0.02, -12, 0.42, lo(1200))]])
    if T('focus_in'): mix('focus_in', [[('o:sfx1/slam_04.ogg', 0, 0, 0.36, lo(220)), ('o:sfx2/sfx100v2_air_02.ogg', 0.03, -7, 0.6, lo(900))]])
    if T('focus_out'): mix('focus_out', [[('o:sfx2/sfx100v2_air_02.ogg', 0, 0, 0.95, lambda y: fade(lo(1100)(y[::-1].copy())[-int(0.6 * SR):], 0.15, 0.05))]])
    if T('ui_tok'): one('ui_tok', ['o:sfx1/wooden_01.ogg'])
    if T('heart'): one('heart', ['fs:276578'], lambda x: lo(260)(trim(x)))
    if T('retch'): one('retch', ['fs:446001', 'fs:399290'], lambda x: fade(trim(x)[:int(1.9 * SR)], 0.005, 0.2))
    if T('crow'): one('crow', ['f:crow-caw/crow_caw.wav'] * 3, lambda x, n=[0]: (n.__setitem__(0, n[0] + 1), np.concatenate([np.concatenate([pitch(trim(x), [1.0, 0.93, 1.06][n[0] - 1] * (1 - 0.02 * k)), np.zeros(int([0.16, 0.22, 0.12][n[0] - 1] * SR))]) for k in range([2, 1, 3][n[0] - 1])]))[1])
    if T('rooster'): one('rooster', ['fs:435508', 'fs:477106'])
    if T('car_horn'): one('car_horn', ['fs:480002'], lambda x: fade(trim(x, -12)[:int(1.6 * SR)], 0.004, 0.12))
    if T('car_engine'): amb('car_engine', 'fs:149193', 6, 3.0)
    if T('car_skid'): y, k = scatter(1.8, [(['o:sfx2/sfx100v2_stones_01.ogg', 'o:sfx2/sfx100v2_stones_02.ogg', 'o:sfx2/sfx100v2_stones_03.ogg', 'o:rpg2/stones_04.ogg'], 110, -16, -2, 0.8, 1.7, 2500, 9000), (['o:sfx2/sfx100v2_air_01.ogg'], 3, -10, -6, 0.7, 0.9, 1500, 2600)], 13); bed('car_skid', y, k)
    if T('shovel'): hits('shovel', ['fs:353907', 'fs:503672'], n_each=3, length=0.9, total=5, min_gap=0.8, fade=0.2)
    if T('train_run'): amb('train_run', 'fs:387871', 14, 12.0)
    if T('amb_train'): amb('amb_train', 'fs:133099', 22, 20.0)
    if T('harmonica'): one('harmonica', ['fs:369292'], lambda x: fade(trim(x), 0.005, 0.3))
    if T('reel'):
        c = pitch(trim(src('o:rpg/metalClick.ogg')[0][1], -20), 2.0)[:int(0.03 * SR)]; y = np.zeros(int(1.6 * SR)); rg = np.random.default_rng(4)
        for i in range(40): a = int(i * 0.04 * SR); y[a:a + len(c)] += c * rg.uniform(0.7, 1.0)      # mandalın düzenli tıkırtısı
        bed('reel', filt(y, 'low', 7000), ['o:rpg/metalClick.ogg'], -24)
    if T('fish_cast'): mix('fish_cast', [[('o:sfx2/sfx100v2_air_03.ogg', 0, 0, 0.8, lo(4200))] + [('o:rpg/metalClick.ogg', 0.16 + 0.045 * i + 0.0016 * i * i, -17 - i * 0.7, 1.9) for i in range(15)]])
    if T('dog'): one('dog', ['fs:485962', 'fs:54545'], lambda x: fade(trim(x)[:int(4 * SR)], 0.01, 0.4))
    if T('cow'): one('cow', ['fs:59245', 'fs:700380'], lambda x: filt(trim(x), 'low', 3200))
    if T('church_bell'): mix('church_bell', [[('o:sfx1/bell_03.ogg', 0, -4, 0.17, lo(2600)), ('o:sfx1/gong_01.ogg', 0, 0, 0.62, lo(1800)), ('o:sfx1/gong_02.ogg', 0, -6, 0.45, lo(900))]])
    if T('cart_roll'):   # tahta tekerlek ve demir çember: yuvarlanma, taş üstünde tıkırtı, dingil gıcırtısı
        kk, b = src('o:loops/rolling.ogg')[0]; b = pitch(b, 0.82); y0 = np.tile(b, int(np.ceil(6 * SR / len(b)))); L = len(y0) / SR; c, k2 = scatter(L, [(['o:wood/wood_hit_05.ogg', 'o:wood/wood_hit_08.ogg', 'o:wood/wood_hit_09.ogg'], 34, -22, -9, 0.7, 1.1, 900, 2600), (['o:wood/wood_squeak_01.ogg', 'o:wood/wood_squeak_02.ogg'], 5, -24, -14, 0.6, 0.85, 1800, 3400), (['o:rpg2/stones_04.ogg'], 14, -26, -15, 0.7, 1.0, 2000, 4500)], 9)
        n = min(len(y0), len(c)); bed('cart_roll', y0[:n] / np.abs(y0).max() * 0.8 + c[:n], [kk] + k2)
    if T('amb_meadow'):   # çayır: kuşlar, arada uzak cırcır
        kk, b = src('f:ambient-bird-sounds/birds-isaiah658.ogg')[0]; b = loop(b, 26, 1.5, 1.0); c, k2 = scatter(26, [(['f:birdcricketfrog-and-mosquito-sounds/cricket.ogg'], 150, -34, -20, 0.8, 1.05, 3000, 6500)], 11); bed('amb_meadow', b / np.abs(b).max() + c, [kk] + k2)
    if T('amb_frogs'): y, k = scatter(22, [(['f:frog-croaks/croak_02.mp3', 'f:birdcricketfrog-and-mosquito-sounds/frog.ogg'], 70, -26, -6, 0.7, 1.05, 1200, 4200), (['f:frog-croaks/croak_03.mp3'], 9, -18, -6, 0.8, 1.0, 1400, 3600)], 5); bed('amb_frogs', y, k)
    if T('amb_ocean'): y, k = scatter(30, [([f'f:beach-ocean-waves/wave_0{i}_cc0-18363__jasinski__alkaibeach.flac' for i in (1, 2, 3, 4)], 13, -9, 0, 0.62, 0.95, 3500, 8000)], 3); bed('amb_ocean', y, k)
    if T('amb_roof'):
        kk, b = src('o:water/loop_rain*.ogg')[0]; bed('amb_roof', filt(filt(np.tile(b, max(1, int(np.ceil(12 * SR / len(b))))), 'low', 1700), 'high', 90), [kk])
    if T('amb_forest'): amb('amb_forest', 'fs:490846', 26, 20.0)
    if T('amb_cave'):   # maden: seyrek damlalar, taşın dibinde alçak uğultu
        y, k = scatter(24, [(['o:sfx1/plop_01.ogg', 'o:sfx1/plop_02.ogg', 'o:water/splash_10.ogg'], 17, -20, -5, 0.8, 1.5, 2500, 7000)], 21); w = src('fs:726319')[0][1] if os.path.exists(os.path.join(CACHE, 'fs', '726319.json')) else np.random.default_rng(2).normal(size=len(y)); w = filt(np.resize(w, len(y)), 'low', 160, 2); bed('amb_cave', y + w / np.abs(w).max() * 0.10, k)
    # eylemler
    if T('door_open'): one('door_open', ['k:rpg-audio/doorOpen_[12].ogg', 'k:rpg-audio/doorClose_[12].ogg'])
    if T('saloon_door'): one('saloon_door', ['k:rpg-audio/creak[12].ogg'])
    if T('drink'): one('drink', ['fs:445970', 'fs:133977'])
    if T('eat'): one('eat', ['fs:275015', 'fs:584290'])
    if T('lasso'): one('lasso', ['fs:719638', 'fs:841835'], lambda x: trim(x)[:int(1.6 * SR)])
    if T('rope'): one('rope', ['fs:450849'])
    if T('skin'): one('skin', ['k:rpg-audio/knifeSlice*.ogg', 'fs:30931'], lambda x: trim(x)[:int(0.9 * SR)])
    if T('coins'): one('coins', ['k:rpg-audio/handleCoins*.ogg'])
    # arayüz
    if T('ui_move'): one('ui_move', ['k:interface-sounds/tick_00[12].ogg'])
    if T('ui_ok'): one('ui_ok', ['k:interface-sounds/select_00[12].ogg'])
    if T('ui_back'): one('ui_back', ['k:interface-sounds/back_00[12].ogg'])
    if T('ui_error'): one('ui_error', ['k:interface-sounds/error_00[45].ogg'])
    if T('ui_pick'): one('ui_pick', ['k:interface-sounds/drop_00[12].ogg'])
    if T('chime'): one('chime', ['k:interface-sounds/confirmation_002.ogg'])
    if T('discover'): one('discover', ['k:interface-sounds/maximize_006.ogg'])

def credits():
    by = {}
    for fn, keys in CREDITS:
        for k in keys: by.setdefault(k, []).append(fn)
    L = ['# Ses dosyalarının kaynakları', '',
         'Bu klasördeki bütün ses dosyaları **CC0 1.0 (kamu malı)** lisanslı kaynaklardan üretildi: ticari kullanım serbest, isim belirtmek gerekmez (yine de aşağıda kayıtlı).',
         'Freesound sesleri yalnızca CC0 filtresiyle seçildi ve her birinin lisansı kendi sayfasından ayrıca doğrulandı. Kenney paketlerinin hepsi CC0\'dır.',
         'Dosyalar kırpıldı, tekil darbelere bölündü, perdesi/süzgeci ayarlandı, seviyesi eşitlendi ve mono ogg\'a çevrildi.', '',
         '| Dosya(lar) | Kaynak | Yazar | Lisans |', '|---|---|---|---|']
    def k_sort(k): return (0 if k.startswith('fs:') else 1, k)
    for k in sorted(by, key=k_sort):
        m = META[k]; fns = by[k]
        names = sorted(set(re.sub(r'_\d+\.ogg$', '', f) for f in fns))
        L.append(f"| {', '.join(f'`{n}`' for n in names)} ({len(fns)}) | [{m['title']}]({m['url']}) | {m['user']} | {m['license']} |")
    open(os.path.join(OUT, 'KAYNAKLAR.md'), 'w').write('\n'.join(L) + '\n')

def credits_add():
    """yalnızca bazı sesler yeniden üretildiyse: o seslerin satırlarını KAYNAKLAR.md'de yenile, gerisine dokunma"""
    F = os.path.join(OUT, 'KAYNAKLAR.md'); L = open(F, encoding='utf-8').read().rstrip('\n').split('\n'); nm = {re.sub(r'_\d+\.ogg$', '', fn) for fn, _ in CREDITS}
    L = [l for l in L if not (l.startswith('| `') and set(re.findall(r'`([a-z_]+)`', l.split('|')[1])) <= nm)]; by = {}
    for fn, keys in CREDITS:
        for k in keys: m = META[k]; g = (m['url'], m['user']); e = by.setdefault(g, [set(), 0, m['title'] if k[1] != ':' or k[0] not in 'of' else 'OpenGameArt: ' + m['url'].rsplit('/', 1)[1]]); e[0].add(re.sub(r'_\d+\.ogg$', '', fn)); e[1] += 1
    for (url, user), (names, n, title) in by.items(): L.append(f"| {', '.join(f'`{x}`' for x in sorted(names))} ({n}) | [{title}]({url}) | {user} | CC0 1.0 |")
    open(F, 'w', encoding='utf-8').write('\n'.join(L) + '\n')

if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1] == 'search':
        r = search(sys.argv[2], float(sys.argv[3]) if len(sys.argv) > 3 else None)
        r.sort(key=lambda x: -(x['dl'] * (0.5 + x['rating'] / 5)))
        for x in r[:12]: print(f"{x['id']:>7} {x['user'][:16]:16} {x['dur']:6.2f}s indirme={x['dl']:6} puan={x['rating']:.1f}  {x['title'][:60]}")
        sys.exit(0)
    only = set(sys.argv[1:]) or None
    if only is None:
        for f in glob.glob(os.path.join(OUT, '*.ogg')) + glob.glob(os.path.join(OUT, '*.mp3')): os.remove(f)
    build(only)
    credits() if only is None else credits_add()
    print('yazıldı:', len(CREDITS), 'dosya')
