#!/usr/bin/env python3
"""Hikâyenin seslendirmesi (Geriye Kalan İsim): ElevenLabs ile, Türkçe ve İngilizce.
   .venv-tts/bin/python tools/vo-eleven.py gen   --lines satir.json --work klasör [--lang tr] [--who S,G] [--only grup] [--take 0]
   .venv-tts/bin/python tools/vo-eleven.py check --lines satir.json --work klasör [--lang tr]      (Whisper: söylenen metin doğru mu)
   .venv-tts/bin/python tools/vo-eleven.py put   --lines satir.json --work klasör [--set "anahtar=1,..."]   → audio/vo/<dil>/<anahtar>.ogg|mp3 + manifest
   satir.json: tools/vo-lines.js oyundan toplar (metin değişirse anahtar değişir, satır yeniden okunur).
   Aynı kişinin aynı konuşmadaki satırları tek istekte okunur: ton konuşma boyunca aynı kalır. Harf zamanlarından satırlara bölünür.
   Kayıtlar kurudur: yankı, oda, müzik eklenmez; sahnedeki doğa sesi oyunda ayrı çalar.
   Anahtar ortamdaki ağ geçidinden ya da ELEVENLABS_API_KEY'den gelir."""
import argparse, base64, hashlib, json, os, re, subprocess, sys
ap = argparse.ArgumentParser(); ap.add_argument('mode', choices=['gen', 'check', 'put']); ap.add_argument('--lines', required=True); ap.add_argument('--work', required=True); ap.add_argument('--lang'); ap.add_argument('--who'); ap.add_argument('--only'); ap.add_argument('--take', type=int, default=0); ap.add_argument('--set', default=''); ap.add_argument('--model', default='eleven_v4'); ap.add_argument('--dry', action='store_true'); ap.add_argument('--new', action='store_true', help='yalnız kaydı olmayan satırlar'); ap.add_argument('--dir', help='kota azken: bütün yönergelerin yerine tek kısa yönerge'); ap.add_argument('--tag', default='', help='--dir ile: satır yönergesi kalacak satırların başı, virgülle'); o = ap.parse_args()
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# kişi → (ses kimliği, genel yönerge, kararlılık[, perde çarpanı]). S: fragmanın anlatıcısı. T: açılıştaki dört yaşındaki çocuk; yetişkin
# bir hazır ses, perdesi ve gırtlak rengi birlikte yükseltilir (süre değişmez)
CAST = {
    'S': ('nPczCjzI2devNBz1zQrb', '[quiet, weathered old man, unhurried]', 0.45),
    'G': ('JBFqnCBsd6RMkjVDRZzb', '[dry, precise old banker, restrained]', 0.45),
    'M': ('XrExE9yKIg1WjnnlVkGX', '[tired, plain-spoken doctor, low voice]', 0.45),
    'R': ('N2lVS1w4EtoT3dr4eOWO', '[gruff, weary sheriff, slow]', 0.45),
    'O': ('pqHfZKP75CvOlQylNhV4', '[frail, gentle old priest, a little lost]', 0.4),
    'Y': ('iP95p4xoKVk53GoZ742B', '[warm, talkative teamster]', 0.4),
    'E': ('pFZP5JQG7iQjIQuC4Bku', '[soft-spoken older woman, polite]', 0.45),
    'K': ('onwK4e9ZLuTAKqWW03F9', '[bored clerk]', 0.5),
    'C': ('cjVigY5qzO86Huf0OWal', '[friendly customer, casual]', 0.45),
    'N': ('EXAVITQu4vr4xnSDxMaL', '[kind neighbour, half laughing]', 0.45),
    'T': ('FGY2WhTYpPnrIDTdsKH5', '[small child, five years old, sleepy, quiet]', 0.4, 1.2),
    'Pm': ('bIHbv24MWmeRgasZH58o', '[quiet, close, a little rough]', 0.45),
    'Pf': ('cgSgspJ2msm6clMCkdW9', '[quiet, close, steady]', 0.45),
}
# konuşmanın yönergesi (kişi → oyunculuk); yoksa CAST'taki genel yönerge
SCENE = {
    ('acilis', 'S'): '[deep, weathered voice, slow]',
    ('acilisA', 'S'): '[younger man, tired, low, close, speaking quietly in the dark]',
    ('acilis', 'R'): '[younger, tense, controlled]',
    ('acilis', 'C'): '[young soldier, tense, calling out at night]',
    ('acilis', 'N'): '[farm woman at her door at dawn, wary, then gentle]',
    ('say', 'S'): '[quiet, murmuring to himself by a small fire, tender]',
    ('cenaze', 'S'): '[grieving, very quiet, close, slow]',
    ('after', 'S'): '[quiet, warm, almost smiling]',
    ('yabanci', 'S'): '[low, casual, tired, talking across a campfire]',
    ('ates', 'S'): '[low, tired, very quiet, talking across a campfire]',
    ('son', 'S'): '[quiet, close, weathered]',
    ('dukkana', 'S'): '[quiet, warm]',
    ('garrick2', 'G'): '[old, tired, controlled, guilt under the surface]',
    ('marsh3', 'M'): '[tired, honest, holding it together]',
    ('marsh1', 'M'): '[tired, low voice]',
    ('uyanis', 'M'): '[close, calm, gentle]',
    ('reddick2', 'R'): '[exhausted, quiet, confessing]',
    ('oakes2', 'O'): '[frail old priest, whispering, confused, confessing]',
    ('reyes2', 'Y'): '[startled at first, then low and ashamed]',
    ('edith2', 'E'): '[holding back tears, very quiet]',
}
# tek satırın yönergesi: metnin başındaki parça → yönerge
LINE = {
    'tr': {'Annem de gelecek mi?': '[hopeful, very small voice]', 'Bir... iki...': '[counting slowly, sleepy]', 'Bize kızdı mı?': '[whispers]', 'Söz mü?': '[small voice, worried]', 'Kıpırdama.': '[whispers]', 'Yok. Korkuyor.': '[whispers]', 'Kimsesi kalmadı.': '[flat, tired]', 'Hasta mı?': '[worried]', 'Uzağa gitmem.': '[softly]',
           'Komutanım!': '[calling out]', 'Yok bir şey. Çakal.': '[calls back, flat]', 'Peki adı?': '[gently]',
           'Otuz bir kişiyi bir gecede': '[whispers]', 'Korktum.': '[long pause]', '“Geldiler” dedim.': '[barely audible]', 'Kim?': '[confused]', 'Şey...': '[softly]', 'Ateş etme!': '[startled, hurried]', 'Patron?': '[surprised]', 'Yer kalır mı?': '[small laugh]',
           'Dört gün bekledi': '[voice almost breaking]', 'O gece ikiniz de': '[slow]', 'Şarkı söyledi.': '[amused]', 'Dön.': '[grave]', 'Yapma.': '[grave, whispering]', 'Buldu.': '[breath out]'},
    'en': {'I killed thirty-one': '[whispers]', 'I was scared.': '[long pause]', '"They came,"': '[barely audible]', 'Who?': '[confused]', 'Well... a good': '[softly]', "Don't shoot!": '[startled, hurried]', 'Boss?': '[surprised]', 'Is there room?': '[small laugh]',
           'Four days, waiting.': '[voice almost breaking]', 'That night you were both': '[slow]', 'Turn back.': '[grave]', "Don't.": '[grave, whispering]'},
}
SAY = {'tr': [('Hollow Rock', 'Holov Rok'), ('Harlow', 'Harlov'), ('Whitlock', 'Vitlok'), ('Thomas', 'Tomas'), ('Garrick', 'Gerrik'), ('Francis', 'Frensis'), ('Frances', 'Frensis'), ('Mateo Reyes', 'Mateo Reyes'), ('Martha', 'Marta'), ('Ellie', 'Elli'), ('Abner', 'Abner'), ('Silas', 'Saylas')], 'en': []}
MAX = 1100
say = lambda t, l: re.sub(r'\s*\bS\.$', '', __import__('functools').reduce(lambda a, p: a.replace(p[0], p[1]), SAY[l], t)).replace('’', "'")


def jobs():
    R = json.load(open(o.lines, encoding='utf-8')); G = {}; M = json.load(open(os.path.join(ROOT, 'audio', 'vo', 'manifest.json'))) if o.new else {}
    for r in R:
        if o.new and r['key'] + ('.' + r['sex'][0] if r['w'] == 'P' else '') in M.get(r['lang'], []): continue
        w = 'P' + r['sex'][0] if r['w'] == 'P' else r['w']
        if (o.lang and r['lang'] != o.lang) or (o.who and w[0] not in o.who.split(',')) or (o.only and r['g'] not in o.only.split(',')): continue
        G.setdefault((r['lang'], w, r['g']), []).append(r)
    out = []
    for (l, w, g), L in G.items():
        part, n = [], 0
        for r in L:
            if part and (n + len(r['t']) > MAX or (g in ('say', 'after') and len(part) >= 12)): out.append((l, w, g, part)); part, n = [], 0
            part.append(r); n += len(r['t'])
        out.append((l, w, g, part))
    return out


def base(l, w, g, L): return os.path.join(o.work, f"{l}_{w}_{g}_{hashlib.md5('|'.join(r['key'] for r in L).encode()).hexdigest()[:6]}_{o.take}")


def gen():
    os.makedirs(o.work, exist_ok=True); tot = 0
    for l, w, g, L in jobs():
        vid, dfl, stab = CAST[w][:3]; d = SCENE.get((g, w), dfl); b = base(l, w, g, L); T = []
        for i, r in enumerate(L):
            q = next((v for k, v in LINE[l].items() if r['t'].startswith(k) and (o.dir is None or k in o.tag.split(','))), None)
            if o.dir is not None: T.append((o.dir + ' ' if i == 0 and o.dir else '') + (q + ' ' if q else '') + say(r['t'], l)); continue
            T.append(((d + ' ') if i == 0 or (i % 4 == 0 and not q) else '') + ((q + ' ') if q else '') + say(r['t'], l))
        text = ('\n\n' if o.dir is None else '\n').join(T); tot += len(text)
        if os.path.exists(b + '.json'): continue
        if o.dry: print(l, w, g, len(L), len(text)); continue
        body = {'text': text, 'model_id': o.model, 'language_code': l, 'seed': 1876 + o.take, 'voice_settings': {'stability': stab, 'similarity_boost': 0.8}}; key = os.environ.get('ELEVENLABS_API_KEY')
        r = subprocess.run(['curl', '-sS', '-m', '180', '-o', b + '.tmp', '-w', '%{http_code} %header{character-cost}', '-X', 'POST', f'https://api.elevenlabs.io/v1/text-to-speech/{vid}/with-timestamps?output_format=mp3_44100_128', '-H', 'content-type: application/json', '-d', json.dumps(body)] + (['-H', '@-'] if key else []), input=f'xi-api-key: {key}' if key else None, capture_output=True, text=True).stdout
        print(l, w, g, len(L), 'satır', len(text), 'harf →', r, flush=True)
        if not r.startswith('200'): sys.exit(open(b + '.tmp').read()[:500] if os.path.exists(b + '.tmp') else 'bağlantı yok')
        os.replace(b + '.tmp', b + '.json')
    print('toplam harf', tot)


def cut(l, w, g, L):
    """tek istekteki kaydı satırlara böl → [(satır, dalga, sr)]"""
    import numpy as np, soundfile as sf
    b = base(l, w, g, L)
    if not os.path.exists(b + '.json'): return []
    A = json.load(open(b + '.json'))
    if not os.path.exists(b + '.wav'):
        open(b + '.mp3', 'wb').write(base64.b64decode(A['audio_base64'])); k = CAST[w][3] if len(CAST[w]) > 3 else 1
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', b + '.mp3', '-ac', '1'] + (['-af', f'asetrate={44100 * k:.0f},aresample=48000,atempo={1 / k:.5f}'] if k != 1 else []) + ['-ar', '48000', b + '.wav'], check=True)
    y, sr = sf.read(b + '.wav'); al = A['alignment']; S = ''.join(al['characters']); t0, t1 = al['character_start_times_seconds'], al['character_end_times_seconds']; pos, sp = 0, []
    for r in L:
        t = say(r['t'], l); i = S.index(t, pos); pos = i + len(t); k = pos - 1
        while k > i and not S[k].isalnum(): k -= 1
        sp.append((r, t0[i], t1[pos - 1], t0[k]))   # t0[k]: son harfin başı (son harfin ve noktanın süresi duraksamayı da içerebilir)
    h = int(sr * .05); e = np.sqrt(np.convolve(y ** 2, np.ones(h) / h, 'same')); h = int(sr * .01); out = []
    # iki satırın sınırı: önceki satırın son harfiyle sonrakinin ilk harfi arasındaki en sessiz an (duraksamanın içi)
    def low(n):
        a, c = int(sp[n - 1][3] * sr), int((sp[n][1] + 0.04) * sr); return a + int(np.argmin(e[a:c])) if c > a + 10 else c
    B = [0] + [low(n) for n in range(1, len(sp))] + [len(y)]
    for n, (r, a, c, _) in enumerate(sp):
        z = y[max(B[n], int((a - 0.25) * sr)):min(B[n + 1], int((c + 0.7) * sr))]; k = np.where(np.sqrt(np.convolve(z ** 2, np.ones(h) / h, 'same')) > 0.006)[0]
        out.append((r, z[max(0, k[0] - int(sr * .05)):k[-1] + int(sr * .09)] if len(k) else z, sr))
    return out


def norm(t, l):
    t = t.replace('I', 'ı').replace('İ', 'i').lower() if l == 'tr' else t.lower(); t = re.sub(r'(\d+)', '', t)
    return re.sub(r"[^a-zçğıöşü ]", '', re.sub(r"['’]", '', t)).split()


def wer(a, b):
    d = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        p, d[0] = d[0], i
        for j in range(1, len(b) + 1): p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] != b[j - 1]))
    return d[-1] / max(1, len(a))


def check():
    import numpy as np
    from faster_whisper import WhisperModel; from scipy.signal import resample_poly
    W = WhisperModel('large-v3-turbo', device='cpu', compute_type='int8'); J = os.path.join(o.work, 'check.json'); C = json.load(open(J)) if os.path.exists(J) else {}
    for l, w, g, L in jobs():
        for r, z, sr in cut(l, w, g, L):
            q = f"{l}:{r['key']}:{w}:{o.take}"
            if q in C: continue
            hyp = ' '.join(s.text for s in W.transcribe(resample_poly(z, 1, 3).astype(np.float32), beam_size=3, language=l)[0]).strip(); e = wer(norm(say(r['t'], l), l), norm(hyp, l)); C[q] = [round(e, 2), round(len(z) / sr, 2), hyp]
            if e > 0.3: print(q, g, round(e, 2), '|', r['t'], '|', hyp, flush=True)
        json.dump(C, open(J, 'w'), ensure_ascii=False)


def master(y, sr):
    """kuru, yakın mikrofon: gürültü altı kesik, boğukluk azaltılmış, ıslıklılar yumuşak, düzey sabit (-19 dB)"""
    import numpy as np
    from scipy.signal import butter, sosfiltfilt
    bp = lambda x, lo, hi: sosfiltfilt(butter(2, [lo, hi], 'band', fs=sr, output='sos'), x)
    y = sosfiltfilt(butter(2, 70, 'high', fs=sr, output='sos'), y.astype('float64')); y = y - 0.15 * bp(y, 280, 480) + 0.12 * bp(y, 3200, 6000); env = lambda x, ms: np.sqrt(np.convolve(x ** 2, np.ones(int(sr * ms / 1000)) / int(sr * ms / 1000), 'same') + 1e-12)
    s = bp(y, 5500, 9500); y = y - s * np.clip(1 - 0.45 * env(y, 8) / np.maximum(env(s, 8), 1e-9), 0, 0.6); lev = lambda x: np.sqrt(np.mean(x[np.abs(x) > 0.03 * np.abs(x).max()] ** 2)); y = y / lev(y) * 0.1
    L = 20 * np.log10(env(y, 30)); g = np.minimum(0, (-22 - L) * (1 - 1 / 2.0)); g = np.convolve(g, np.ones(int(sr * .02)) / int(sr * .02), 'same'); y = y * 10 ** (g / 20); y = y / lev(y) * 10 ** (-19 / 20); y = np.clip(np.where(np.abs(y) > 0.7, np.sign(y) * (0.7 + 0.25 * np.tanh((np.abs(y) - 0.7) / 0.25)), y), -0.97, 0.97)
    f = int(sr * .008); y[:f] *= np.linspace(0, 1, f); y[-f * 5:] *= np.linspace(1, 0, f * 5); return y


def put():
    import soundfile as sf
    V = os.path.join(ROOT, 'audio', 'vo'); M = json.load(open(os.path.join(V, 'manifest.json'))); force = dict(x.split('=') for x in o.set.split(',') if x); n = 0; tk0 = o.take
    for l, w, g, L in jobs():
        o.take = tk0; C = {r['key']: (r, z, sr) for r, z, sr in cut(l, w, g, L)}
        for tk in sorted({int(v) for k, v in force.items() if k in {r['key'] for r in L}}):
            o.take = tk
            for r, z, sr in cut(l, w, g, L):
                if force.get(r['key']) == str(tk): C[r['key']] = (r, z, sr)
        for r, z, sr in C.values():
            k = r['key'] + ('.' + w[1] if w[0] == 'P' else ''); os.makedirs(os.path.join(V, l), exist_ok=True); tmp = os.path.join(o.work, 'son.wav'); sf.write(tmp, master(z, sr), sr); P = os.path.join(V, l, k)
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-map_metadata', '-1', '-c:a', 'libopus', '-b:a', '40k', P + '.ogg', '-map_metadata', '-1', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '64k', P + '.mp3'], check=True); M.setdefault(l, []); n += 1
            if k not in M[l]: M[l].append(k)
    for l in M: M[l] = sorted(set(M[l]))
    json.dump(M, open(os.path.join(V, 'manifest.json'), 'w'), indent=1); print(n, 'kayıt')


{'gen': gen, 'check': check, 'put': put}[o.mode]()
