'use strict';
/* HİKÂYE FİLMİ — kurgu: sahneleri keser, sesleri ve tema müziğini karıştırır, altyazı ve bölümleri yazar (run.js kur) */
const fs = require('fs'), path = require('path');

const CARD_EN = { 'Temmuz': 'July', 'On dört yıl sonra': 'Fourteen years later', 'Trenle Yolculuk': 'By train', 'Posta Arabası': 'By stagecoach' };
const r3 = (v) => Math.round(v * 1000) / 1000, ts = (t) => { const ms = Math.max(0, Math.round(t * 1000)), p = (v, n = 2) => String(v).padStart(n, '0'); return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)}.${p(ms % 1000, 3)}`; };
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/* uzun söz okunur parçalara bölünür: en çok iki satır, satır başına ~44 harf; süre harf sayısına göre paylaşılır */
function wrap(s, n = 44) { const out = ['']; for (const w of s.split(' ')) { const l = out[out.length - 1]; if (l && (l + ' ' + w).length > n) out.push(w); else out[out.length - 1] = l ? l + ' ' + w : w; } if (out.length === 2 && out[1].length < out[0].length * 0.4) { const all = s.split(' '); let a = '', i = 0; while (i < all.length - 1 && (a + ' ' + all[i]).length <= s.length / 2 + 4) a = a ? a + ' ' + all[i++] : all[i++]; return [a, all.slice(i).join(' ')]; } return out; }
function cues(t, d, x, fmt) {
  const parts = []; let cur = ''; for (const q of x.match(/[^.!?…]+(?:[.!?…]+[”"’]?|$)\s*/g) || [x]) { if (cur && wrap((cur + q).trim()).length > 2) { parts.push(cur.trim()); cur = q; } else cur += q; } if (cur.trim()) parts.push(cur.trim());
  const out = [], all = parts.reduce((a, p) => a + p.length, 0); let at = t; for (const p of parts) { const L = wrap(p); const k = Math.ceil(L.length / 2); for (let i = 0; i < k; i++) { const q = L.slice(i * 2, i * 2 + 2), dd = d * p.length / all / k; out.push({ t: at, e: at + dd, x: fmt(q.map(esc).join('\n')) }); at += dd; } } return out;
}
const voKey = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16).padStart(8, '0'); };

function timeline({ EDIT, F, FPS }) {
  const at = (v, sh, d) => { if (v === undefined) return d; if (typeof v === 'number') return v; const i = +v.slice(1); return sh.shots[i < 0 ? sh.shots.length + i : i][0]; };
  let t = 0; const L = [];
  for (const it of EDIT) {
    const s = JSON.parse(fs.readFileSync(fs.existsSync(F(it.id, '.gor.json')) ? F(it.id, '.gor.json') : F(it.id, '.ses.json'), 'utf8')), a = Math.round(at(it.in, s, 0) * FPS), b = Math.min(s.n, Math.round(at(it.out, s, s.n / FPS) * FPS));
    L.push({ it, s, a, b, t, d: (b - a) / FPS }); t += (b - a) / FPS;
  }
  return { L, total: t };
}

module.exports = function assemble(X) {
  const { OUT, ROOT, F, FPS, execFileSync } = X, { L, total } = timeline(X), args = ['-y', '-loglevel', 'error', '-stats'], fc = []; let n = 0;
  const vo = JSON.parse(fs.readFileSync(path.join(ROOT, 'audio/vo/manifest.json'), 'utf8')).tr, subs = { tr: [], en: [] }, music = [];
  const silent = process.env.STORYFILM_AUDIO === '1';   // yalnız ses ve altyazı (kurgu denemesi)
  if (!silent) for (const q of L) { args.push('-i', F(q.it.id, '.mp4')); const f = [`trim=start_frame=${q.a}:end_frame=${q.b}`, 'setpts=PTS-STARTPTS']; if (q.it.fi) f.push(`fade=t=in:st=0:d=${q.it.fi}`); if (q.it.fo) f.push(`fade=t=out:st=${r3(q.d - q.it.fo)}:d=${q.it.fo}`); fc.push(`[${n++}:v]${f.join(',')}[v${n - 1}]`); }
  if (!silent) fc.push(L.map((q, i) => `[v${i}]`).join('') + `concat=n=${L.length}:v=1:a=0,format=yuv420p[v]`);
  const au = [], add = (file, chain) => { args.push('-i', file); fc.push(`[${n++}:a]aresample=48000,aformat=channel_layouts=stereo,${chain}[a${au.length}]`); au.push(`[a${au.length}]`); }, dl = (t) => `adelay=${Math.round(t * 1000)}:all=1`;
  L.forEach((q, i) => {
    const a = q.a / FPS, tail = i === L.length - 1 ? 0 : q.it.tail === undefined ? 0.7 : q.it.tail, fo = q.it.fo ? Math.max(q.it.fo, 0.8) : 0.9; add(F(q.it.id, '.wav'), `atrim=${r3(a)}:${r3(q.b / FPS + tail)},asetpts=PTS-STARTPTS,afade=t=in:d=${q.a ? 0.5 : 0.12},afade=t=out:st=${r3(Math.max(0, q.d + tail - fo))}:d=${fo},${dl(q.t)}`);
    for (const m of q.s.music) music.push({ t: q.t + m.t - a, id: q.it.id });
    const line = (t, d, x, en, who) => { en = en && en.replace(/\{([^{}|]*)\|([^{}]*)\}/g, '$1'); const f = who === 'P' ? (s) => '– ' + s : who === null ? (s) => `<i>${s}</i>` : (s) => s, e = Math.min(t + d, q.t + q.d + 0.3); if (e - t < 0.3) return; subs.tr.push(...cues(t, e - t, x, f)); if (en) subs.en.push(...cues(t, e - t, en, f)); };
    if (q.it.vo) { const [t, k] = q.it.vo, w = JSON.parse(fs.readFileSync(path.join(OUT, 'say.json'), 'utf8'))[k], key = voKey(w[0]); if (!vo.includes(key)) throw new Error('kayıt yok: ' + k); const f = path.join(ROOT, 'audio/vo/tr', key + '.ogg'), d = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]); add(f, `volume=0.85,${dl(q.t + t)}`); subs.tr.push(...cues(q.t + t, d + 0.4, w[0], s => `<i>${s}</i>`)); subs.en.push(...cues(q.t + t, d + 0.4, w[1], s => `<i>${s}</i>`)); }
    for (const l of q.s.lines) { const t = q.t + l.t - a; if (l.t < a - 0.2 || l.t > q.b / FPS) continue; line(Math.max(q.t, t), l.d, l.x, l.en, l.who); }
    for (const c of q.s.cards) { if (c.t < a - 0.2 || c.t > q.b / FPS - 0.5) continue; const en = c.x.split(' · ').map(p => CARD_EN[p] || p.replace('Amerika', 'America')).join(' '); if (en !== c.x.replace(' · ', ' ')) subs.en.push({ t: q.t + c.t - a + 0.3, e: q.t + Math.min(c.t + c.d, q.b / FPS) - a, x: esc(en), top: 1 }); }
    if (q.it.kagit) { const w = JSON.parse(fs.readFileSync(path.join(OUT, 'say.json'), 'utf8'))['@' + q.it.kagit], P = w[1].split(/(?:<br>)+/).filter(Boolean), g = [P.slice(0, 2).join(' '), P.slice(2).join(' · ')].filter(Boolean); g.forEach((x, i) => { const dd = (q.d - 1.2) / g.length; subs.en.push({ t: q.t + 0.7 + dd * i, e: q.t + 0.7 + dd * (i + 1) - 0.1, x: wrap(x, 64).map(esc).join('\n'), top: 1 }); }); }
  });
  /* tema: kapanış bölümünde yeniden; her girişin sonu kurguda */
  const T = (id, k = 0) => { const q = L.find(e => e.it.id === id); return q.t + k * q.d; }, theme = path.join(ROOT, 'audio/main-theme.mp3'), MUS = X.MUS || require('./edit').MUSIC(T, music);
  for (const m of MUS) add(theme, `atrim=${m.from}:${r3(m.from + m.to - m.t)},asetpts=PTS-STARTPTS,volume=${m.vol},afade=t=in:d=${m.in},afade=t=out:st=${r3(m.to - m.t - m.out)}:d=${m.out},${dl(m.t)}`);
  fc.push(`${au.join('')}amix=inputs=${au.length}:normalize=0:dropout_transition=0,apad,atrim=0:${r3(total)}[mix]`);
  const wav = path.join(OUT, 'film.wav'), mp4 = path.join(OUT, 'film-ham.mp4');
  const fo = path.join(OUT, 'fc.txt'); fs.writeFileSync(fo, fc.join(';\n')); args.push('-filter_complex_script', fo); if (!silent) args.push('-map', '[v]', '-c:v', 'libx264', '-preset', 'fast', '-crf', '13', mp4); args.push('-map', '[mix]', '-c:a', 'pcm_s16le', wav);
  execFileSync('ffmpeg', args, { stdio: ['ignore', 'inherit', 'inherit'] });
  /* ses: -16 LUFS, tepe -1,5 dB (iki geçiş, doğrusal) */
  const m = JSON.parse(require('child_process').spawnSync('ffmpeg', ['-hide_banner', '-i', wav, '-af', 'loudnorm=I=-17:TP=-1.5:LRA=20:print_format=json', '-f', 'null', '-'], { encoding: 'utf8' }).stderr.match(/\{[^{}]*\}\s*$/)[0]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-af', `volume=${r3(Math.min(14, -17 - +m.input_i))}dB,alimiter=limit=0.84:attack=3:release=80:level=0`, '-ar', '48000', '-c:a', 'aac', '-b:a', '112k', path.join(OUT, 'film.m4a')]); console.log('ses:', m.input_i, 'LUFS →', -17);
  /* altyazılar, bölümler */
  for (const l of ['tr', 'en']) { const S = subs[l].sort((a, b) => a.t - b.t); for (let i = 0; i < S.length - 1; i++) if (!S[i].top) { const nx = S.slice(i + 1).find(q => !q.top); if (nx && S[i].e > nx.t) S[i].e = nx.t; } fs.writeFileSync(path.join(OUT, `film.${l}.vtt`), 'WEBVTT\n\n' + S.filter(q => q.e - q.t > 0.2).map(q => `${ts(q.t)} --> ${ts(q.e)}${q.top ? ' line:6%' : ''}\n${q.x}\n`).join('\n')); }
  const ch = L.filter(q => q.it.bol).map(q => ({ t: Math.round(q.t), ad: q.it.bol.split('|') })); fs.writeFileSync(path.join(OUT, 'film.json'), JSON.stringify({ d: Math.round(total), ch }, null, 1));
  console.log('süre', ts(total)); for (const q of L) console.log(ts(q.t).slice(3, 8), q.it.id, r3(q.d));
  if (silent) return;
  /* yayın: iPhone dahil her yerde açılan H.264 + AAC; başı önde (hemen oynar) */
  const kb = Math.round(+(process.env.STORYFILM_KBPS || 560)), log = path.join(OUT, '2pass'), v = ['-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-level', '4.0', '-tune', 'film', '-b:v', kb + 'k', '-maxrate', Math.round(kb * 3.2) + 'k', '-bufsize', kb * 6 + 'k', '-g', '96', '-pix_fmt', 'yuv420p', '-passlogfile', log];
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', mp4, ...v, '-pass', '1', '-an', '-f', 'null', '-'], { stdio: 'inherit' });
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', mp4, '-i', path.join(OUT, 'film.m4a'), '-map', '0:v', '-map', '1:a', ...v, '-pass', '2', '-c:a', 'copy', '-movflags', '+faststart', path.join(OUT, 'film.mp4')], { stdio: 'inherit' });
  console.log('film.mp4', (fs.statSync(path.join(OUT, 'film.mp4')).size / 1048576).toFixed(1) + ' MB');
};
module.exports.timeline = timeline;
