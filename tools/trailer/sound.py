"""Fragmanın ses karışımı: müzik + oyunun kendi sesleri (audio/sfx) + sentezlenen vurgu sesleri.
   python tools/trailer/sound.py müzik.wav çıktı.wav      (numpy, scipy ve ffmpeg ister)
   Zamanlar kurgu listesiyle (edl.js) aynıdır: silah, şimşek, balta gibi olaylar görüntüdeki kareye oturur."""
import subprocess, sys, os
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
SR = 48000; END = 73.24; N = int(END * SR); ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); rng = np.random.default_rng(1890)
def load(f):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(r, np.float32).reshape(-1, 2).astype(np.float64)
cache = {}
def sfx(n):
    if n not in cache:
        a = load(os.path.join(ROOT, 'audio', 'sfx', n + '.ogg')); cache[n] = a / max(1e-6, np.abs(a).max())
    return cache[n]
def filt(a, lo=None, hi=None, order=2):
    if lo: a = sosfilt(butter(order, lo, 'high', fs=SR, output='sos'), a, axis=0)
    if hi: a = sosfilt(butter(order, hi, 'low', fs=SR, output='sos'), a, axis=0)
    return a
def rate(a, r):
    n = int(len(a) / r); i = np.linspace(0, len(a) - 1, n); return np.stack([np.interp(i, np.arange(len(a)), a[:, c]) for c in (0, 1)], 1)
fx = np.zeros((N, 2)); wet = np.zeros((N, 2)); amb = np.zeros((N, 2))
def put(bus, a, t, g=1.0, pan=0.0):
    i = int(t * SR); a = a * g * np.array([min(1, 1 - pan), min(1, 1 + pan)]);
    if i < 0: a = a[-i:]; i = 0
    a = a[:max(0, N - i)]; bus[i:i + len(a)] += a
def ev(n, t, g=0.3, pan=0, r=1.0, w=0.0, dur=None, lo=None, hi=None, at=0.0):
    a = sfx(n)[int(at * SR):]; a = rate(a, r) if r != 1 else a
    if dur: a = a[:int(dur * SR)].copy(); k = min(len(a), int(0.12 * SR)); a[-k:] *= np.linspace(1, 0, k)[:, None]
    if lo or hi: a = filt(a, lo, hi)
    put(fx, a, t, g, pan)
    if w: put(wet, a, t, g * w, pan)
def bed(n, t0, t1, g=0.1, fi=0.25, fo=0.3, lo=None, hi=None, r=1.0):
    a = sfx(n); a = rate(a, r) if r != 1 else a; m = int((t1 - t0) * SR); a = np.tile(a, (m // len(a) + 1, 1))[:m].copy(); a = filt(a, lo, hi) if lo or hi else a
    i, o = min(m, int(fi * SR)), min(m, int(fo * SR)); a[:i] *= np.linspace(0, 1, i)[:, None]; a[-o:] *= np.linspace(1, 0, o)[:, None]; put(amb, a, t0, g)
def gallop(t0, t1, g=0.16, ground='dirt', per=0.415, pan=0, ph=0.0):
    t = t0 + ph; k = 0
    while t < t1 - 0.03:
        for j, d in enumerate((0, 0.085, 0.17)):
            if t + d < t1 - 0.02: ev(f'hoof_{ground}_0{1 + (k * 3 + j) % (5 if ground == "snow" else 6)}', t + d, g * (1.0 if j == 2 else 0.72) * (0.88 + 0.24 * rng.random()), pan, 0.94 + 0.12 * rng.random(), dur=0.3)
        t += per * (0.98 + 0.04 * rng.random()); k += 1
def walk(t0, t1, g=0.12, ground='dirt', step=0.27, pan=0):
    t = t0; k = 0
    while t < t1 - 0.05: ev(f'hoof_{ground}_0{1 + k % 5}', t, g * (0.8 + 0.4 * rng.random()), pan, 0.95 + 0.1 * rng.random(), dur=0.3); t += step * (0.96 + 0.08 * rng.random()); k += 1
def noise(d): return rng.standard_normal((int(d * SR), 2))
def whoosh(t, d=0.5, g=0.10, f=1400):   # kesmeden önce yükselen hava
    n = int(d * SR); e = np.linspace(0, 1, n)[:, None] ** 2.4; put(fx, filt(noise(d), 260, f) * e, t - d, g)
def boom(t, g=0.5, f0=74, f1=31, d=1.5):  # alt perdede düşen vuruş
    n = int(d * SR); k = np.arange(n) / SR; f = f1 + (f0 - f1) * np.exp(-k * 7); s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-k * 3.1); s[:96] *= np.linspace(0, 1, 96); put(fx, np.stack([s, s], 1), t, g)
def rumble(t0, t1, g=0.2, hi=170, chuff=0.0, per=0.19):  # tren
    m = int((t1 - t0) * SR); a = filt(noise(t1 - t0), 28, hi, 3)[:m]; a /= np.abs(a).max(); k = np.arange(m) / SR
    if chuff: b = filt(noise(t1 - t0), 180, 1500)[:m]; b /= np.abs(b).max(); a = a + b * chuff * (np.exp(-((k % per) / per) * 5))[:, None]
    e = np.minimum(1, k / 0.25) * np.minimum(1, (k[-1] - k) / 0.2); put(amb, a * e[:, None], t0, g)

# ---------- 1. perde ----------
bed('amb_wind_strong_01', 0.1, 4.95, 0.13, 1.2, 0.5, hi=2600); ev('hawk_01', 0.95, 0.10, 0.45, w=0.9); walk(2.3, 4.5, 0.045, 'sand', 0.29)
whoosh(5.28, 0.62, 0.16, 1100); boom(5.28, 0.42); bed('amb_wind_01', 5.28, 9.1, 0.10, 0.3, 0.3); ev('bird_01', 6.5, 0.07, -0.5, w=0.5); ev('bird_02', 7.7, 0.06, 0.55, w=0.5); walk(5.3, 7.6, 0.06, 'grass', 0.29)
gallop(9.1, 11.05, 0.15, 'dirt'); rumble(10.7, 12.98, 0.30, 190, 0.35); ev('train_whistle_01', 11.0, 0.20, 0.1, w=0.7, dur=1.95)
bed('amb_river_01', 12.95, 14.23, 0.11); ev('step_water_01', 13.2, 0.13); ev('step_water_03', 13.85, 0.11); bed('amb_wind_01', 14.23, 15.52, 0.05); ev('bird_03', 14.3, 0.10, -0.4, w=0.4); [ev(f'hoof_grass_0{i + 1}', 14.78 + i * 0.075, 0.07, 0.3, 1.25, dur=0.25) for i in range(7)]
bed('amb_crowd_01', 15.52, 18.73, 0.11); walk(15.55, 17.44, 0.09, 'dirt', 0.27); walk(17.45, 18.73, 0.10, 'dirt', 0.17); rumble(17.45, 18.73, 0.07, 260); ev('horse_neigh_02', 17.7, 0.07, 0.4, w=0.4)
bed('amb_crickets_01', 18.73, 20.32, 0.07); bed('amb_crowd_01', 18.73, 20.32, 0.07); walk(18.8, 20.3, 0.05, 'stone', 0.2, 0.3)
# ---------- 2. perde ----------
bed('amb_wind_01', 20.32, 23.86, 0.05); ev('hit_wood_01', 20.64, 0.34, w=0.35); ev('hit_wood_03', 21.32, 0.38, w=0.35); ev('hit_wood_04', 21.42, 0.10, r=0.6); ev('thud_01', 22.21, 0.34, r=0.8, w=0.2); ev('hit_dirt_02', 22.23, 0.16, r=0.7)
for i, t in enumerate((22.56, 22.86, 23.18)): ev(f'hit_wood_0{i + 1}', t, 0.18, 0.2 * (i - 1), 1.12, w=0.2); ev('hit_wood_02', t + 0.12, 0.09, -0.2, 1.25)
gallop(23.86, 25.11, 0.14, 'grass'); ev('lasso_01', 23.9, 0.17, 0.15, dur=1.2); whoosh(25.75, 0.6, 0.10, 2400); ev('rope_01', 25.12, 0.10, r=0.8, dur=0.55); ev('gun_bow_01', 25.74, 0.22)
ev('gun_pistol_02', 25.80, 0.52, w=0.7); boom(25.79, 0.40); bed('amb_wind_strong_01', 25.8, 28.3, 0.07, hi=2200); ev('gun_pistol_03', 27.06, 0.42, w=0.7)
bed('amb_fire_01', 28.31, 31.5, 0.17, 0.5, 0.4); bed('amb_crickets_01', 28.31, 31.5, 0.10, 0.5, 0.4); ev('coyote_howl_01', 29.35, 0.10, 0.5, w=1.2); ev('owl_01', 28.8, 0.05, -0.5, w=0.7)
# ---------- 3. perde ----------
bed('amb_wind_strong_01', 31.5, 33.43, 0.12, hi=1500); boom(31.52, 0.22, 52, 28, 2.0); whoosh(33.43, 0.5, 0.12, 1000)
for i in range(4): gallop(33.43, 36.0, 0.07 + 0.012 * i, 'sand', 0.40 + i * 0.013, (i - 1.5) * 0.35, i * 0.07)
bed('amb_crowd_01', 36.0, 38.5, 0.06, hi=1800); ev('saloon_door_01', 36.85, 0.22, -0.15, w=0.4); ev('step_wood_01', 36.35, 0.12, -0.2); ev('step_wood_02', 36.72, 0.14, -0.2); whoosh(38.55, 0.5, 0.12, 1800)
for i, t in enumerate((38.60, 39.23, 39.87, 40.51)): ev(f'gun_pistol_0{1 + i % 4}', t, 0.42, -0.15, w=0.45)
for i, t in enumerate((38.93, 39.32, 39.68, 40.09, 40.33, 40.74)): ev(['gun_repeater_01', 'gun_pistol_04', 'gun_repeater_02'][i % 3], t, 0.17, 0.45, 0.95, w=0.5)
ev('ricochet_01', 39.42, 0.12, 0.5); ev('ricochet_02', 40.42, 0.12, -0.5)
gallop(41.1, 43.68, 0.13, 'sand', 0.40); gallop(41.1, 43.68, 0.10, 'sand', 0.413, -0.4, 0.11); rumble(41.1, 43.68, 0.12, 320)
for t in (41.55, 42.22, 42.72, 43.3): ev('gun_pistol_01', t, 0.19, -0.45, 1.03, w=0.5)
ev('ricochet_01', 42.35, 0.10, 0.4); rumble(43.68, 46.23, 0.30, 200, 0.4, 0.16); gallop(43.68, 46.23, 0.15, 'grass', 0.405); ev('train_whistle_01', 43.75, 0.19, -0.3, w=0.6, dur=2.0)
bed('amb_wind_strong_01', 46.23, 48.79, 0.15, 0.05, 0.1); ev('growl_01', 46.35, 0.16, 0.3); ev('gun_rifle_01', 46.88, 0.42, w=0.6); ev('gun_rifle_02', 47.52, 0.42, w=0.6); ev('growl_02', 48.17, 0.36); [ev(f'step_snow_0{1 + i % 5}', 48.18 + i * 0.1, 0.13, r=1.15) for i in range(6)]
bed('amb_rain_01', 48.79, 50.71, 0.20, 0.05, 0.1); walk(48.85, 50.7, 0.09, 'mud', 0.27); ev('thunder_01', 49.40, 0.44, w=0.3, dur=2.6)
a = filt(noise(0.62), 2500, 9000); put(fx, a, 50.73, 0.018); ev('whistle_01', 50.98, 0.02); whoosh(51.36, 0.35, 0.12, 2600); ev('explosion_02', 51.36, 0.66, w=0.35); boom(51.37, 0.55, 80, 27, 1.9)
for i in range(3): gallop(52.64, 54.57, 0.085, 'grass', 0.40 + i * 0.012, (i - 1) * 0.4, i * 0.09)
ev('whistle_01', 53.0, 0.10, -0.4, w=0.6); bed('amb_crickets_01', 52.64, 54.57, 0.04); ev('growl_bear_01', 54.58, 0.42, w=0.2, dur=1.7); [ev(f'thud_0{1 + i % 3}', 54.7 + i * 0.19, 0.13, r=0.8) for i in range(6)]; ev('gun_repeater_01', 55.90, 0.46, w=0.5)
ev('punch_01', 56.62, 0.46); ev('thud_02', 56.92, 0.20); [ev(f'hoof_water_0{1 + i}', 57.13 + i * 0.11, 0.22) for i in range(6)]; rumble(57.75, 59.02, 0.32, 210, 0.45, 0.15); ev('train_whistle_01', 57.76, 0.20, w=0.4, dur=0.75)
gallop(58.39, 59.02, 0.15, 'grass'); gallop(59.02, 59.67, 0.15, 'sand', 0.38); ev('gun_pistol_02', 59.3, 0.20, -0.3, w=0.4); ev('gun_repeater_02', 59.75, 0.40, w=0.4); ev('gun_repeater_01', 60.1, 0.26, 0.3, w=0.4); gallop(60.32, 60.95, 0.19, 'sand', 0.36); ev('gun_rifle_03', 61.0, 0.44, w=0.5); bed('amb_wind_strong_01', 60.95, 61.6, 0.13, 0.03, 0.05)
ev('horse_neigh_01', 61.62, 0.34, w=0.7); boom(61.60, 0.36, 66, 30, 1.6)
# ---------- düello ----------
bed('amb_wind_strong_01', 62.3, 66.6, 0.15, 0.4, 0.25, hi=1900); ev('step_sand_01', 62.72, 0.16, -0.2); ev('step_sand_03', 63.12, 0.13, 0.25); ev('reload_pistol_01', 65.13, 0.20, w=0.25, dur=0.22); ev('step_sand_04', 64.3, 0.08)
ev('gun_pistol_04', 66.70, 0.85, w=1.3); ev('gun_rifle_02', 66.70, 0.42, r=0.82, w=0.8); boom(66.71, 0.60, 82, 27, 2.2)
bed('amb_wind_01', 67.0, 73.1, 0.10, 1.6, 1.4); ev('hawk_02', 70.3, 0.07, 0.4, w=1.2); boom(69.28, 0.20, 58, 32, 1.4)

# uzak yankı: sönümlü gürültüden mekân izi
d = 2.6; ir = noise(d) * np.exp(-np.arange(int(d * SR)) / SR * 2.7)[:, None]; ir = filt(ir, 180, 3800); ir /= np.sqrt((ir ** 2).sum(0)); rev = np.stack([fftconvolve(wet[:, c], ir[:, c])[:N] for c in (0, 1)], 1); rev = np.roll(rev, int(0.045 * SR), 0)
m = load(sys.argv[1])[:N]; m = np.pad(m, ((0, N - len(m)), (0, 0))); m /= np.abs(m).max()
# büyük olaylarda müzik hafifçe çekilir, silah ve patlama okunur
duck = np.ones(N)
for t, k, r in ((25.80, 0.25, 0.35), (51.36, 0.32, 0.5), (66.70, 0.18, 0.4)):
    i = int(t * SR); n = int(r * SR); duck[i:i + n] *= 1 - k * np.linspace(1, 0, n)
mix = m * 0.80 * duck[:, None] + (fx * 0.80 + amb * 0.85 + rev * 0.42) * 0.86
fo = int(1.1 * SR); mix[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 1.5
# tepe sınırlayıcı: 5 ms ileri bakış, yumuşak bırakma, tavan -1,2 dB
from scipy.ndimage import maximum_filter1d, uniform_filter1d
g = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0; mix *= g; ce = 10 ** (-1.2 / 20); pk = maximum_filter1d(np.abs(mix).max(1), int(0.010 * SR)); need = np.minimum(1, ce / np.maximum(pk, 1e-9)); gr = uniform_filter1d(np.minimum(need, 1 - uniform_filter1d(1 - need, int(0.12 * SR)) * 0.9), int(0.005 * SR)); gr = np.minimum(gr, need); mix = np.clip(mix * gr[:, None], -ce, ce)
print('sınırlayıcı en çok %.1f dB, sfx/müzik RMS %.1f dB' % (20 * np.log10(gr.min()), 20 * np.log10(np.sqrt(((fx + amb) ** 2).mean()) / np.sqrt((m ** 2).mean()))))
raw = (mix * 32767).astype('<i2').tobytes(); subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', sys.argv[2]], input=raw, check=True)
