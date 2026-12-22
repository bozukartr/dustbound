#!/usr/bin/env python3
"""Fragmanın anlatıcısı (Türkçe ve İngilizce).
   .venv-tts/bin/python tools/trailer/voice.py gen  --lang tr --ref okur.wav --out klasör [--takes 4] [--only a,b]
   .venv-tts/bin/python tools/trailer/voice.py eleven --lang tr --out klasör [--voice kimlik] [--takes 2] [--first 1] [--stab 0.5]     (ElevenLabs; fragmandaki ses)
   .venv-tts/bin/python tools/trailer/voice.py pick --out klasör [--set "tr:c=1,g=1 en:j=2"]      → klasör/vo.json + işlenmiş kayıtlar
   Ses: Chatterbox (Resemble AI, MIT). Türkçe satırlar çok dilli modelle, İngilizceler asıl modelle. Örnek kayıtlar (yalnız
   açık lisanslı veri kümelerinin okurları): Türkçe Google FLEURS tr_tr (CC BY 4.0), İngilizce LibriTTS-R (CC BY 4.0,
   tools/vo-ref). Her satır birkaç kez üretilir; Whisper metni aynen duymalı, UTMOS doğallık puanı en yüksek olan kalır.
   Kurulum: tools/vo-tts.py ile aynı ortam. Zamanlar ve altyazılar edl.js'teki VO listesindedir.
   ElevenLabs: metnin tamamı tek istekte okunur (ton baştan sona aynı kalır), harf zamanlarından satırlara bölünür; pick'e --chest 0.10
   verilir (ses zaten derin). "att" yazımı bilerek: "at" müziğin altında "ad" diye duyuluyordu."""
import argparse, json, os, re, sys, time
import numpy as np
ap = argparse.ArgumentParser(); ap.add_argument('mode', choices=['gen', 'eleven', 'pick']); ap.add_argument('--lang', default='tr'); ap.add_argument('--ref'); ap.add_argument('--out', required=True); ap.add_argument('--takes', type=int, default=4); ap.add_argument('--only'); ap.add_argument('--set', default=''); ap.add_argument('--voice', default='nPczCjzI2devNBz1zQrb'); ap.add_argument('--model', default='eleven_v4'); ap.add_argument('--stab', type=float, default=0.4); ap.add_argument('--first', type=int, default=0); ap.add_argument('--chest', type=float, default=0.42); o = ap.parse_args()
LINES = {
    'tr': {'a': 'Bu topraklar kimseye söz vermez.', 'b': 'Sana bir at verir... bir de isim.', 'c': 'Ufkun ardında, kimsenin anlatmadığı yerler var.', 'd': 'Gerisini, sen kurarsın.', 'e': 'Sonra devir değişir. Peki ya sen?', 'f': 'Bazı işler, yüzünü saklamanı ister.',
           'g': 'Bazı sırlar, toprağın altında kalmalı.', 'h': 'Ama hiçbir şey, sonsuza dek gömülü kalmaz.', 'i': 'Onlar geldiğinde, kaçabilirsin. Ya da, durursun.', 'j': 'Günün sonunda, geriye bir isim kalır.', 'k': "Yakında, Stiim'de."},
    'en': {'a': 'This land makes no promises.', 'b': 'It gives you a horse... and a name.', 'c': 'And past the horizon, places no one speaks of.', 'd': 'The rest, you build.', 'e': 'Then the times change. Will you?', 'f': 'Some work asks you to hide your face.',
           'g': 'Some secrets belong under the ground.', 'h': 'But nothing stays buried forever.', 'i': 'When they come, you can run. Or, you can stand.', 'j': "At the end of the day, all that's left is a name.", 'k': 'Coming soon. On Steam.'},
}
# ElevenLabs okuması: metnin tamamı tek istekte, oyunculuk yönergeleriyle; [ ] içindekiler okunmaz
PLAY = {
    'tr': [('a', '[deep, weathered voice] Bu topraklar... kimseye söz vermez.'), ('b', 'Sana bir att verir... bir de isim.'), ('c', 'Ufkun ardında... kimsenin anlatmadığı yerler var.'), ('d', 'Gerisini... sen kurarsın.'), ('e', 'Sonra devir değişir... Peki ya sen?'),
           ('f', 'Bazı işler... yüzünü saklamanı ister.'), ('g', '[grave] Bazı sırlar... toprağın altında kalmalı.'), ('h', 'Ama hiçbir şey... sonsuza dek gömülü kalmaz.'), ('i', '[firm] Onlar geldiğinde... kaçabilirsin. Ya da... durursun.'), ('j', '[solemn] Günün sonunda... geriye bir isim kalır.'), ('k', "Yakında... Steam'de.")],
    'en': [('a', '[deep, weathered voice] This land... makes no promises.'), ('b', 'It gives you a horse... and a name.'), ('c', 'And past the horizon... places no one speaks of.'), ('d', 'The rest... you build.'), ('e', 'Then the times change... Will you?'),
           ('f', 'Some work... asks you to hide your face.'), ('g', '[grave] Some secrets... belong under the ground.'), ('h', 'But nothing... stays buried forever.'), ('i', '[firm] When they come... you can run. Or... you can stand.'), ('j', "[solemn] At the end of the day... all that's left is a name."), ('k', 'Coming soon... on Steam.')],
}
os.makedirs(o.out, exist_ok=True)


def norm(t):
    t = t.replace('I', 'ı').replace('İ', 'i').lower() if o.lang == 'tr' else t.lower().replace('1st', 'first')
    return re.sub(r'[^a-zçğıöşü0-9 ]', '', t.replace("'", '').replace('’', '').replace('steam', 'stiim' if o.lang == 'tr' else 'steam').replace('1 mart', 'bir mart')).split()


def wer(a, b):
    a, b = norm(a), norm(b); d = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        p, d[0] = d[0], i
        for j in range(1, len(b) + 1): p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] != b[j - 1]))
    return d[-1] / max(1, len(a))


def scorer():
    import torch, librosa, parselmouth
    from faster_whisper import WhisperModel
    W = WhisperModel('large-v3-turbo', device='cpu', compute_type='int8'); U = torch.jit.load(os.path.expanduser('~/.cache/frontiers-end-voices/utmos_cpu.jit'), map_location='cpu').eval()

    def score(y, sr, t):
        y16 = librosa.resample(y.astype('float32'), orig_sr=sr, target_sr=16000); hyp = ' '.join(s.text for s in W.transcribe(y16, beam_size=3, language=o.lang)[0]).strip()
        with torch.no_grad(): mos = float(U(torch.tensor((y16 / np.abs(y16).max() * .7 * 32767).astype(np.int16)).unsqueeze(0)).item())
        f0 = parselmouth.Sound(y.astype('float64'), sr).to_pitch(None, 55, 260).selected_array['frequency']; f0 = f0[f0 > 0]
        return dict(d=round(len(y) / sr, 2), wer=round(wer(t, hyp), 2), mos=round(mos, 2), f0=round(float(np.median(f0))), hyp=hyp)
    return score


def eleven():
    import base64, subprocess, soundfile as sf
    J = os.path.join(o.out, o.lang + '.json'); out = json.load(open(J)) if os.path.exists(J) else []; score = None; gap = '\n\n'; text = gap.join(t for _, t in PLAY[o.lang])
    for tk in range(o.first, o.first + o.takes):
        if any(r['tk'] == tk for r in out): continue
        base = f'{o.out}/{o.lang}_tam_{tk}'; body = {'text': text, 'model_id': o.model, 'language_code': o.lang, 'seed': 1890 + tk, 'voice_settings': {'stability': o.stab, 'similarity_boost': 0.8}}
        if not os.path.exists(base + '.json'):   # anahtar: ortam ağ geçidi ekler ya da ELEVENLABS_API_KEY'den gelir
            key = os.environ.get('ELEVENLABS_API_KEY'); cmd = ['curl', '-sS', '-m', '180', '-o', base + '.tmp', '-w', '%{http_code} %header{character-cost}', '-X', 'POST', f'https://api.elevenlabs.io/v1/text-to-speech/{o.voice}/with-timestamps?output_format=mp3_44100_128', '-H', 'content-type: application/json', '-d', json.dumps(body)] + (['-H', '@-'] if key else [])
            r = subprocess.run(cmd, input=f'xi-api-key: {key}' if key else None, capture_output=True, text=True).stdout; print(tk, r, flush=True)
            if not r.startswith('200'): sys.exit(open(base + '.tmp').read()[:400])
            os.replace(base + '.tmp', base + '.json')
        A = json.load(open(base + '.json')); open(base + '.mp3', 'wb').write(base64.b64decode(A['audio_base64'])); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', base + '.mp3', '-ac', '1', '-ar', '48000', base + '.wav'], check=True)
        y, sr = sf.read(base + '.wav'); al = A['alignment']; S = ''.join(al['characters']); t0, t1 = al['character_start_times_seconds'], al['character_end_times_seconds']; pos = 0; spans = []
        for k, t in PLAY[o.lang]: t = re.sub(r'\[[^]]*\]\s*', '', t); i = S.index(t, pos); pos = i + len(t); spans.append((k, t, t0[i], t1[pos - 1]))
        score = score or scorer()
        for n, (k, t, a, b) in enumerate(spans):
            hi = min(b + 0.5, spans[n + 1][2] - 0.10 if n + 1 < len(spans) else len(y) / sr); z = y[int(max(0, a - 0.08) * sr):int(hi * sr)]; sf.write(f'{o.out}/{o.lang}_{k}_{tk}.wav', z, sr); r = dict(k=k, tk=tk, **score(z, sr, LINES[o.lang][k])); out.append(r); print(r, flush=True)
        json.dump(out, open(J, 'w'), ensure_ascii=False)


def gen():
    import torch, soundfile as sf, librosa
    tl = torch.load; torch.load = lambda *a, **k: tl(*a, **{**k, 'map_location': 'cpu'})
    if o.lang == 'tr': from chatterbox.mtl_tts import ChatterboxMultilingualTTS as T; kw = {'language_id': 'tr'}
    else: from chatterbox.tts import ChatterboxTTS as T; kw = {}
    m = T.from_pretrained('cpu'); m.prepare_conditionals(o.ref, exaggeration=0.45)
    score = scorer()
    J = os.path.join(o.out, o.lang + '.json'); out = json.load(open(J)) if os.path.exists(J) else []; only = o.only.split(',') if o.only else None
    for tk in range(o.takes):
        for k, t in LINES[o.lang].items():
            if (only and k not in only) or any(r['k'] == k and r['tk'] == tk for r in out): continue
            torch.manual_seed((500 if o.lang == 'tr' else 900) + tk * 31 + ord(k)); y = m.generate(t, exaggeration=0.42 + 0.06 * (tk % 3), cfg_weight=[0.4, 0.3, 0.5][tk % 3], temperature=0.72, **kw).squeeze().numpy()
            y, _ = librosa.effects.trim(y, top_db=42, frame_length=1024, hop_length=256); sf.write(f'{o.out}/{o.lang}_{k}_{tk}.wav', y, m.sr); y16 = librosa.resample(y, orig_sr=m.sr, target_sr=16000)
            r = dict(k=k, tk=tk, **score(y, m.sr, t)); out.append(r); print(r, flush=True); json.dump(out, open(J, 'w'), ensure_ascii=False)


def master(y, sr):
    """Film anlatıcısı: 48 kHz, göğüs tonu, ıslıklı harf yumuşatma, iki kademeli sıkıştırma, hafif bant doygunluğu, −20 dB konuşma düzeyi"""
    from scipy.signal import butter, sosfiltfilt, resample_poly, iirpeak, lfilter
    y = resample_poly(np.concatenate([np.zeros(int(sr * .05)), y, np.zeros(int(sr * .12))]), 48000 // 1000, sr // 1000).astype('float64'); sr = 48000
    bp = lambda x, lo, hi: sosfiltfilt(butter(2, [lo, hi], 'band', fs=sr, output='sos'), x)
    y = sosfiltfilt(butter(2, 58, 'high', fs=sr, output='sos'), y); y = y + o.chest * bp(y, 85, 210) - 0.22 * bp(y, 300, 520) + 0.20 * bp(y, 3600, 6500)
    env = lambda x, ms: np.sqrt(np.convolve(x ** 2, np.ones(int(sr * ms / 1000)) / int(sr * ms / 1000), 'same') + 1e-12)
    s = bp(y, 5200, 9500); es, ey = env(s, 8), env(y, 8); y = y - s * np.clip(1 - 0.42 * ey / np.maximum(es, 1e-9), 0, 0.7)
    for thr, ratio, ms in ((-24, 2.2, 40), (-18, 3.2, 12)):
        y = y / np.sqrt(np.mean(y[np.abs(y) > 0.02 * np.abs(y).max()] ** 2)) * 10 ** (-20 / 20); L = 20 * np.log10(env(y, ms)); g = np.minimum(0, (thr - L) * (1 - 1 / ratio)); g = np.convolve(g, np.ones(int(sr * .02)) / int(sr * .02), 'same'); y = y * 10 ** (g / 20)
    y = np.tanh(y * 2.4) / 2.4; y = y / np.sqrt(np.mean(y[np.abs(y) > 0.02 * np.abs(y).max()] ** 2)) * 10 ** (-17.5 / 20); return np.clip(y, -0.98, 0.98), sr


def pick():
    import soundfile as sf
    force = {}
    for part in o.set.split():
        l, q = part.split(':'); force[l] = {a.split('=')[0]: int(a.split('=')[1]) for a in q.split(',')}
    vo = {}
    for lang in ('tr', 'en'):
        J = os.path.join(o.out, lang + '.json')
        if not os.path.exists(J): continue
        R = json.load(open(J)); vo[lang] = {}
        for k in LINES[lang]:
            C = [r for r in R if r['k'] == k]; C.sort(key=lambda r: (r['wer'] > 0, -(r['mos'] - max(0, r['f0'] - 104) * 0.012))); b = next((r for r in C if r['tk'] == force.get(lang, {}).get(k)), C[0]); y, sr = sf.read(f"{o.out}/{lang}_{k}_{b['tk']}.wav"); print(lang, k, b['tk'], b['d'], 'wer', b['wer'], 'mos', b['mos'], 'f0', b['f0'], b['hyp'])
            z, sr2 = master(y, sr); parts = {k: z}
            if k == 'e':   # iki cümle ayrı ayrı yerleşir: ikinci cümlenin ilk sözcüğünden (Whisper) hemen önceki en sessiz yerden böl
                from faster_whisper import WhisperModel; from scipy.signal import resample_poly
                w16 = resample_poly(z, 1, 3).astype(np.float32); ws = [w for g in WhisperModel('large-v3-turbo', device='cpu', compute_type='int8').transcribe(w16, language=lang, word_timestamps=True)[0] for w in g.words]
                n2 = next(q for q in ws if re.sub(r'[^a-z]', '', q.word.lower()) in ('peki', 'will')); a0 = [q for q in ws if q.end <= n2.start + 0.05][-1]; w = int(sr2 * .02); lo, hi = int((a0.end - 0.12) * sr2), int((n2.start + 0.10) * sr2)
                c = min(range(lo, hi, w // 2), key=lambda i: np.mean(z[i:i + w] ** 2)) + w // 2; parts = {'e1': z[:c], 'e2': z[c:]}; print('   ayrıldı:', round(c / sr2, 2), 'sn', a0.word, a0.end, n2.word, n2.start)
            for n, p in parts.items():
                a = np.where(np.abs(p) > 0.012)[0]; w = int(sr2 * .04); e = np.sqrt(np.convolve(p ** 2, np.ones(w) / w, 'same')); z1 = min(a[-1] + int(sr2 * .10), np.where(e > 10 ** (-31 / 20))[0][-1] + int(sr2 * .26)); p = p[max(0, a[0] - int(sr2 * .03)):z1].copy();   # sondaki nefes atılır
                f = int(sr2 * .012); p[:f] *= np.linspace(0, 1, f); p[-f * 3:] *= np.linspace(1, 0, f * 3); fn = f'vo_{lang}_{n}.wav'; sf.write(f'{o.out}/{fn}', p, sr2); vo[lang][n] = {'f': fn, 'd': round(len(p) / sr2, 2)}
    json.dump(vo, open(os.path.join(o.out, 'vo.json'), 'w'), indent=1); print(json.dumps(vo))


{'gen': gen, 'eleven': eleven, 'pick': pick}[o.mode]()
