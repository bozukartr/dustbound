"""Fragmanın ses karışımı: müzik + oyunun kendi sesleri (audio/sfx) + sentezlenen vurgu sesleri.
   python tools/trailer/sound.py müzik.wav çıktı.wav [--vo vo.json --lang tr|en]     (numpy, scipy, ffmpeg ve node ister)
   --vo: voice.py'nin yazdığı anlatıcı kayıtları; zamanları edl.js'teki VO listesinden, altında müzik kısılır.
   Zamanlar kurgu listesiyle (edl.js) aynıdır: silah, şimşek, balta gibi olaylar görüntüdeki kareye oturur."""
import subprocess, sys, os, json
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
SR = 48000; END = 75.8; N = int(END * SR); ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); rng = np.random.default_rng(1890)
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

def motor(t0, t1, g=0.2, f=26, p0=0.0, p1=0.0, drop=0.0, prox=None):  # eski dört silindirli: egzoz patlamaları, yatak uğultusu
    m = int((t1 - t0) * SR); k = np.arange(m) / SR; u = k / k[-1]; fr = f * (1 - drop * u) * (1 + 0.015 * np.sin(2 * np.pi * 1.7 * k)); ph = np.cumsum(fr) / SR; x = ph % 1; amp = 0.78 + 0.22 * np.sin(2 * np.pi * np.floor(ph) * 0.37 + 1)
    a = amp * np.exp(-x * 9) * (np.sin(2 * np.pi * 92 * x / f) + 0.6 * np.sin(2 * np.pi * 211 * x / f) + 0.3 * np.sin(2 * np.pi * 430 * x / f)) + 0.22 * filt(noise(t1 - t0), 200, 1600)[:m, 0] * np.exp(-x * 5); a = np.stack([a, a], 1); a /= np.abs(a).max(); e = np.minimum(1, k / 0.12) * np.minimum(1, (k[-1] - k) / 0.15)
    if prox is not None: e = e / (1 + ((k - prox) / 0.75) ** 2) + 0.12 * e
    pan = p0 + (p1 - p0) * u; put(fx, a * e[:, None] * np.stack([np.minimum(1, 1 - pan), np.minimum(1, 1 + pan)], 1), t0, g)
def splash(t, g=0.4, pan=0):  # suya düşen ağırlık: boğuk vuruş, köpük, damlalar
    n = int(1.7 * SR); k = np.arange(n)[:, None] / SR; a = filt(noise(1.7), 220, 5200) * (1 - np.exp(-k * 90)) * np.exp(-k * 3.6); a /= np.abs(a).max(); put(fx, a, t, g, pan); put(wet, a, t, g * 0.5, pan); boom(t, g * 0.7, 96, 38, 0.8)
    for q in range(22): d = 0.35 + rng.random() * 1.2; n2 = int(0.05 * SR); f = 700 + rng.random() * 1900; kk = np.arange(n2) / SR; b = np.sin(2 * np.pi * f * kk * (1 + kk * 6)) * np.exp(-kk * 90); put(fx, np.stack([b, b], 1), t + d, g * 0.10 * rng.random(), pan + rng.random() * 0.6 - 0.3)
def dig(t, g=0.2, pan=0):  # kürek: çeliğin toprağa girişi, savrulan toprak
    a = filt(noise(0.30), 900, 6500); k = np.arange(len(a))[:, None] / SR; put(fx, a / np.abs(a).max() * np.minimum(1, k / 0.02) * np.exp(-k * 13), t, g * 0.55, pan); ev('step_dirt_02', t + 0.02, g, pan, 0.8); b = filt(noise(0.5), 300, 3200); k = np.arange(len(b))[:, None] / SR; put(fx, b / np.abs(b).max() * np.minimum(1, k / 0.05) * np.exp(-k * 9) * (0.6 + 0.4 * rng.random((len(b), 1))), t + 0.66, g * 0.7, pan)
def creak(t, d=0.9, g=0.12, f0=190, f1=95):  # devrilen gövdenin gıcırtısı
    n = int(d * SR); k = np.arange(n) / SR; f = f0 + (f1 - f0) * (k / d) + 14 * np.sin(2 * np.pi * 7 * k); x = (np.cumsum(f) / SR) % 1; a = np.exp(-x * 7) * np.sin(2 * np.pi * 620 * x / 150) * (0.4 + 0.6 * k / d); a = filt(np.stack([a, a], 1), 140, 2400); put(fx, a / np.abs(a).max(), t, g); put(wet, a / np.abs(a).max(), t, g * 0.4)
def cloth(t, g=0.05, d=0.28): a = filt(noise(d), 1400, 7000); k = np.arange(len(a)) / len(a); put(fx, a / np.abs(a).max() * (np.sin(np.pi * k) ** 2 * (0.6 + 0.4 * np.sin(k * 40)))[:, None], t, g)
def hum(t0, t1, g=0.02):  # elektrik telleri
    m = int((t1 - t0) * SR); k = np.arange(m) / SR; a = sum(np.sin(2 * np.pi * 60 * h * k) / h for h in (1, 2, 3, 5)); put(amb, np.stack([a, a], 1) * (np.minimum(1, k / 0.2) * np.minimum(1, (k[-1] - k) / 0.2))[:, None], t0, g)

# ---------- 1. perde: toprak ve keşif ----------
bed('amb_wind_strong_01', 0.1, 4.95, 0.13, 1.2, 0.5, hi=2600); ev('hawk_01', 0.95, 0.10, 0.45, w=0.9); walk(2.3, 4.5, 0.045, 'sand', 0.29)
whoosh(5.28, 0.62, 0.16, 1100); boom(5.28, 0.42); bed('amb_wind_01', 5.28, 9.1, 0.10, 0.3, 0.3); ev('bird_01', 6.2, 0.06, -0.5, w=0.5); ev('bird_02', 8.5, 0.05, 0.55, w=0.5); walk(5.3, 7.6, 0.06, 'grass', 0.29)
gallop(9.09, 10.43, 0.16, 'dirt'); bed('amb_wind_strong_01', 10.43, 12.38, 0.10, 0.1, 0.1, hi=1700)
[ev(f'hoof_wood_0{1 + i % 5}', 10.50 + i * 0.235, 0.17 * (0.8 + 0.4 * rng.random()), 0.1, 0.94 + 0.1 * rng.random(), w=0.35, dur=0.3) for i in range(8)]; ev('hawk_02', 11.3, 0.07, -0.5, w=1.2)
rumble(12.2, 14.35, 0.32, 200, 0.4); ev('train_whistle_01', 12.45, 0.17, 0.1, w=0.7, dur=1.8); bed('amb_river_01', 12.38, 14.23, 0.08, 0.1, 0.1)
bed('amb_wind_01', 14.23, 15.52, 0.08, 0.05, 0.1); walk(14.25, 15.5, 0.10, 'sand', 0.2); bed('amb_wind_strong_01', 15.52, 17.44, 0.07, 0.1, 0.1, hi=1500); bed('amb_river_01', 15.52, 17.44, 0.05, 0.1, 0.1, lo=300, r=0.8); ev('horse_neigh_02', 16.6, 0.05, -0.2, 0.9, w=0.8, dur=0.7)
bed('amb_wind_01', 17.44, 18.73, 0.06, 0.05, 0.1); ev('bird_03', 17.5, 0.11, -0.4, w=0.6); ev('bird_01', 18.05, 0.08, 0.5, w=0.6); bed('amb_wind_strong_01', 18.73, 20.32, 0.16, 0.05, 0.1); ev('saloon_door_02', 19.3, 0.07, 0.4, 0.7, w=0.9); walk(18.8, 20.3, 0.06, 'dirt', 0.27)
# ---------- 2. perde: hayat, devir ----------
bed('amb_wind_01', 20.32, 25.77, 0.05); ev('hit_wood_01', 20.66, 0.34, w=0.35); ev('hit_wood_03', 21.27, 0.36, w=0.35); creak(21.30, 0.95, 0.15); whoosh(22.36, 0.6, 0.10, 1500); ev('thud_01', 22.36, 0.50, r=0.62, w=0.3); ev('hit_wood_04', 22.37, 0.30, r=0.55, w=0.3); boom(22.36, 0.40, 70, 30, 1.0); ev('hit_dirt_02', 22.40, 0.2, r=0.6)
for i, t in enumerate((22.60, 22.74, 22.90, 23.02, 23.20)): ev(f'hit_wood_0{1 + i % 4}', t, 0.17, 0.2 * (i % 3 - 1), 1.05 + 0.1 * (i % 2), w=0.2)
for i, t in enumerate((23.20, 23.86, 24.50)): ev(f'thud_0{1 + i % 3}', t, 0.20, 0.1 * (i - 1), 0.9, w=0.2); ev('hit_wood_02', t + 0.07, 0.12, -0.2, 1.2); whoosh(t, 0.22, 0.05, 2600)
bed('amb_crickets_01', 25.11, 25.77, 0.09, 0.1, 0.05); whoosh(25.80, 0.55, 0.14, 1600); boom(25.80, 0.46)
bed('amb_crowd_01', 25.77, 28.31, 0.09, 0.05, 0.3); walk(25.8, 26.4, 0.10, 'dirt', 0.13); ev('horse_neigh_02', 25.95, 0.06, 0.3, w=0.3, dur=0.5)
for t in (26.39, 27.01, 27.63): whoosh(t, 0.20, 0.08, 3200); boom(t, 0.24, 62, 34, 0.7)
motor(26.40, 27.05, 0.09, 23, -0.4, 0.4); motor(27.0, 28.4, 0.13, 27, 0.5, -0.5); motor(27.6, 28.5, 0.10, 31, -0.6, 0.6); hum(27.0, 28.4, 0.012)
bed('amb_crickets_01', 28.31, 31.5, 0.11, 0.3, 0.4); bed('amb_wind_01', 28.31, 31.5, 0.05); motor(28.35, 31.6, 0.30, 25, 0.75, -0.75, 0.10, prox=1.95); ev('horse_neigh_02', 30.75, 0.05, 0.05, 0.85, w=0.4, dur=0.6); ev('owl_01', 28.9, 0.05, -0.5, w=0.8)
# ---------- 3. perde: örtülen yüz, saklanan sır ----------
bed('amb_crickets_01', 31.52, 33.43, 0.08, 0.2, 0.1); boom(31.52, 0.20, 52, 28, 2.0); cloth(31.62, 0.05); cloth(31.98, 0.12, 0.42); cloth(32.6, 0.05)
whoosh(33.43, 0.5, 0.12, 1400); gallop(33.43, 36.0, 0.13, 'sand', 0.40); gallop(33.43, 36.0, 0.10, 'sand', 0.413, -0.4, 0.11); rumble(33.43, 36.0, 0.13, 320)
for t in (33.95, 34.62, 35.12, 35.7): ev('gun_pistol_01', t, 0.20, -0.45, 1.03, w=0.5)
ev('ricochet_01', 34.75, 0.10, 0.4); ev('gun_rifle_01', 36.10, 0.44, -0.3, w=0.7); boom(36.10, 0.22); cloth(36.35, 0.08, 0.5); ev('thud_01', 36.78, 0.42, r=0.75, w=0.3); ev('hit_dirt_02', 36.80, 0.24, r=0.7)
for i, t in enumerate((37.34, 37.84, 38.34)): ev(f'gun_pistol_0{1 + i % 4}', t, 0.44, -0.15, w=0.5); ev(f'thud_0{1 + i % 3}', t + 0.55, 0.15, 0.3, 0.9, w=0.3)
for i, t in enumerate((37.55, 37.98, 38.18)): ev(['gun_repeater_01', 'gun_pistol_04', 'gun_repeater_02'][i], t, 0.16, 0.45, 0.95, w=0.5)
ev('ricochet_02', 38.05, 0.12, -0.5)
bed('amb_crickets_01', 38.55, 43.68, 0.12, 0.3, 0.1); bed('amb_wind_01', 38.55, 43.68, 0.05); [ev(f'step_grass_0{1 + i % 5}', 38.70 + i * 0.40, 0.17, -0.1, 0.82, w=0.1) for i in range(6)]; ev('owl_01', 39.0, 0.07, 0.5, w=1.0)
dig(41.20, 0.26, -0.1); dig(42.46, 0.28, -0.1); ev('wolf_howl_01', 42.0, 0.05, -0.6, w=1.4); ev('coyote_howl_01', 43.0, 0.04, 0.6, w=1.4)
bed('amb_river_01', 43.68, 46.23, 0.06, 0.1, 0.1, hi=1800, r=0.8); bed('amb_crickets_01', 43.68, 46.23, 0.05); cloth(43.95, 0.07, 0.4); ev('hit_wood_04', 44.1, 0.06, r=0.6); splash(44.62, 0.44)
bed('amb_wind_01', 46.23, 48.16, 0.06); walk(46.25, 48.15, 0.09, 'dirt', 0.24, -0.2); walk(46.3, 48.15, 0.06, 'dirt', 0.26, 0.4); ev('bird_02', 47.2, 0.05, 0.5, w=0.6); bed('amb_crickets_01', 48.16, 48.79, 0.08, 0.03, 0.05); cloth(48.20, 0.12, 0.34)
# ---------- bedeli ----------
for i in range(3): gallop(48.79, 50.71, 0.095, 'grass', 0.40 + i * 0.012, (i - 1) * 0.4, i * 0.09)
whoosh(48.79, 0.3, 0.09, 2000); ev('whistle_01', 49.3, 0.10, -0.4, w=0.6); bed('amb_crickets_01', 48.79, 50.71, 0.04)
a = filt(noise(0.62), 2500, 9000); put(fx, a, 50.73, 0.018); whoosh(50.94, 0.28, 0.16, 2400); whoosh(51.36, 0.35, 0.12, 2600); ev('explosion_02', 51.42, 0.70, w=0.4); boom(51.42, 0.60, 80, 27, 1.9); [ev(f'hit_wood_0{1 + i % 4}', 52.2 + i * 0.13 + 0.05 * rng.random(), 0.10, rng.random() - 0.5, 0.9 + 0.4 * rng.random(), w=0.2) for i in range(6)]
rumble(53.27, 54.87, 0.30, 200, 0.4, 0.16); gallop(53.27, 54.87, 0.15, 'grass', 0.405); ev('train_whistle_01', 53.35, 0.15, -0.3, w=0.6, dur=1.4)
bed('amb_wind_strong_01', 54.87, 55.83, 0.15, 0.04, 0.05); ev('growl_01', 54.92, 0.22, 0.3); ev('gun_rifle_01', 55.02, 0.40, w=0.6); ev('growl_bear_01', 55.80, 0.46, w=0.2, dur=0.8); [ev(f'thud_0{1 + i % 3}', 55.88 + i * 0.19, 0.13, r=0.8) for i in range(3)]
bed('amb_crowd_01', 56.47, 57.43, 0.13, 0.03, 0.05); ev('coins_01', 56.62, 0.16, 0.1); ev('coins_02', 57.0, 0.13, -0.2); motor(57.43, 58.42, 0.30, 38, 0.1, -0.2); motor(57.43, 58.42, 0.14, 35, -0.4, 0.2); rumble(57.43, 58.39, 0.10, 400)
gallop(58.39, 59.02, 0.15, 'grass'); ev('lasso_01', 58.42, 0.17, 0.15, dur=0.6); bed('amb_river_01', 59.02, 59.67, 0.12, 0.03, 0.04); ev('step_water_01', 59.2, 0.13); bed('amb_crowd_01', 59.67, 60.32, 0.10, 0.03, 0.04); walk(59.7, 60.3, 0.08, 'stone', 0.17, 0.3)
bed('amb_rain_01', 60.32, 60.95, 0.22, 0.03, 0.05); ev('thunder_01', 60.55, 0.42, w=0.3, dur=1.3); rumble(60.95, 61.62, 0.34, 210, 0.45, 0.15); ev('train_whistle_01', 60.97, 0.20, w=0.4, dur=0.65); ev('horse_neigh_01', 61.62, 0.34, w=0.7); boom(61.60, 0.36, 66, 30, 1.6)
# ---------- düello ----------
bed('amb_wind_strong_01', 62.3, 66.6, 0.15, 0.4, 0.25, hi=1900); ev('step_sand_01', 62.72, 0.16, -0.2); ev('step_sand_03', 63.12, 0.13, 0.25); ev('reload_pistol_01', 65.13, 0.20, w=0.25, dur=0.22); ev('step_sand_04', 64.3, 0.08)
ev('gun_pistol_04', 66.70, 0.85, w=1.3); ev('gun_rifle_02', 66.70, 0.42, r=0.82, w=0.8); boom(66.71, 0.60, 82, 27, 2.2)
bed('amb_wind_01', 67.0, 75.7, 0.10, 1.6, 1.8); ev('hawk_02', 72.7, 0.06, 0.4, w=1.2); boom(69.28, 0.18, 58, 32, 1.4); boom(70.30, 0.14, 54, 30, 1.2)

# uzak yankı: sönümlü gürültüden mekân izi
d = 2.6; ir = noise(d) * np.exp(-np.arange(int(d * SR)) / SR * 2.7)[:, None]; ir = filt(ir, 180, 3800); ir /= np.sqrt((ir ** 2).sum(0)); rev = np.stack([fftconvolve(wet[:, c], ir[:, c])[:N] for c in (0, 1)], 1); rev = np.roll(rev, int(0.045 * SR), 0)
A = sys.argv[1:]; opt = {A[k][2:]: A[k + 1] for k in range(len(A) - 1) if A[k].startswith('--')}
m = load(A[0])[:N]; m = np.pad(m, ((0, N - len(m)), (0, 0))); m /= np.abs(m).max()
# büyük olaylarda müzik hafifçe çekilir, silah ve patlama okunur
duck = np.ones(N)
for t, k, r in ((25.80, 0.25, 0.35), (51.40, 0.32, 0.5), (66.70, 0.18, 0.4)):
    i = int(t * SR); n = int(r * SR); duck[i:i + n] *= 1 - k * np.linspace(1, 0, n)
vo = np.zeros((N, 2)); vd = np.zeros(N); bg = m * 0.80 * duck[:, None] + (fx * 0.80 + amb * 0.85 + rev * 0.42) * 0.86; vx = np.ones(N)
if 'vo' in opt:
    J = json.load(open(opt['vo']))[opt.get('lang', 'tr')]; V = json.loads(subprocess.run(['node', '-e', "console.log(JSON.stringify(require('./edl.js').VO))"], cwd=os.path.dirname(os.path.abspath(__file__)), capture_output=True, text=True, check=True).stdout)
    for q in V:
        a = load(os.path.join(os.path.dirname(os.path.abspath(opt['vo'])), J[q[0]]['f'])) * 1.10; i0, i1 = int((q[1] - 0.10) * SR), int((q[1] + J[q[0]]['d'] + 0.10) * SR); vd[max(0, i0):i1] = 1
        # konuşma bandında (300–3500 Hz) ses arkadan en az 10,5 dB yukarıda kalsın: gereken satırda arka plan 7,5 dB'e kadar iner, yetmezse ses 6 dB'e kadar yükselir
        sp = lambda z: np.sqrt((filt(z, 300, 3500, 4) ** 2).mean()); ratio = 20 * np.log10(sp(a) / sp(bg[i0:i1] * 0.58)); up = float(np.clip(10.5 - 7.5 - ratio, 0, 6)); ratio += up; vx[max(0, i0):i1] = np.clip(10 ** ((ratio - 10.5) / 20), 0.42, 1); put(vo, a * 10 ** (up / 20), q[1]); print(q[0], 'ses +%.1f dB, ses/arka %.1f dB, ek kısma %.1f dB → %.1f' % (up, ratio, 20 * np.log10(vx[i0 + 10]), ratio - 20 * np.log10(vx[i0 + 10])))
    from scipy.ndimage import uniform_filter1d as uf
    vd = np.clip(uf(vd, int(0.30 * SR)), 0, 1); vx = uf(vx, int(0.34 * SR))      # konuşma altında müzik ve efekt yumuşakça geri çekilir
    d2 = 0.9; ir2 = noise(d2) * np.exp(-np.arange(int(d2 * SR)) / SR * 7.0)[:, None]; ir2 = filt(ir2, 260, 5200); ir2 /= np.sqrt((ir2 ** 2).sum(0)); room = np.stack([fftconvolve(vo[:, c], ir2[:, c])[:N] for c in (0, 1)], 1); vo = vo + np.roll(room, int(0.022 * SR), 0) * 0.075
mix = (m * 0.80 * duck[:, None] * (1 - 0.46 * vd)[:, None] + (fx * 0.80 + amb * 0.85 + rev * 0.42) * 0.86 * (1 - 0.30 * vd)[:, None]) * vx[:, None] + vo * float(opt.get('vg', 1.0))
fo = int(1.1 * SR); mix[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 1.5
# tepe sınırlayıcı: 5 ms ileri bakış, yumuşak bırakma, tavan -1,2 dB
from scipy.ndimage import maximum_filter1d, uniform_filter1d
g = float(opt.get('gain', 1.0)); mix *= g; ce = 10 ** (-1.2 / 20); pk = maximum_filter1d(np.abs(mix).max(1), int(0.010 * SR)); need = np.minimum(1, ce / np.maximum(pk, 1e-9)); gr = uniform_filter1d(np.minimum(need, 1 - uniform_filter1d(1 - need, int(0.12 * SR)) * 0.9), int(0.005 * SR)); gr = np.minimum(gr, need); mix = np.clip(mix * gr[:, None], -ce, ce)
print('sınırlayıcı en çok %.1f dB, sfx/müzik RMS %.1f dB' % (20 * np.log10(gr.min()), 20 * np.log10(np.sqrt(((fx + amb) ** 2).mean()) / np.sqrt((m ** 2).mean()))))
raw = (mix * 32767).astype('<i2').tobytes(); subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', A[1]], input=raw, check=True)
