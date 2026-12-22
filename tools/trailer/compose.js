#!/usr/bin/env node
'use strict';
/* Kurgu: film.js'in karelerini (cut) yazılarla birleştirip sesle MP4 yapar.
     node tools/trailer/compose.js --frames klasör --audio mix.wav --out fragman.mp4 [--lang tr|en] [--crf 15]
     node tools/trailer/compose.js --frames klasör --stills 6.5,10,67.2 --out klasör     → yalnız denetim kareleri
     --from sn --to sn: yalnız bu aralık (bir anahtar kareden başlatılıp eski videoya `ffmpeg -f concat` ile eklenir)
     --vo vo.json: anlatıcı satırlarının süreleri (voice.py), altyazılar için
     --steam logo.svg: bitiş kartındaki resmî Steam logosu. Logo Valve'ındır, depoda tutulmaz: Valve'ın marka kılavuzundan
       (partner.steamgames.com/doc/marketing/branding, steam_brandGuidelines.pdf, 7. sayfa, koyu zemin için olanı) alınır */
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const { loadPlaywright } = require('../../tests/lib'); const { FPS, END, list, VO } = require('./edl.js');
const ROOT = path.join(__dirname, '..', '..'), a = process.argv.slice(2), o = { lang: 'tr', crf: 15, preset: 'slow' }; for (let i = 0; i < a.length; i += 2) o[a[i].slice(2)] = a[i + 1];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const file = (k) => { const e = [...list].reverse().find(q => q.f0 <= k); if (!e || !e.id) return null; let j = k - e.f0, f; do { f = path.join(o.frames, e.dir, `f${String(j).padStart(4, '0')}.jpg`); } while (!fs.existsSync(f) && --j >= 0); return j >= 0 ? f : null; };
const DUR = () => o.vo ? JSON.parse(fs.readFileSync(o.vo, 'utf8'))[o.lang] : {}; const subs = () => { const d = DUR(); return VO.map(([k, t, tr, en]) => [t, t + (d[k] ? d[k].d : 2), tr, en]); };
(async () => {
  const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = u === '/__steam' ? o.steam : u.startsWith('/__f/') ? file(+u.slice(5)) : path.normalize(path.join(ROOT, u)); if (!f || (!u.startsWith('/__') && !f.startsWith(ROOT)) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const b = await loadPlaywright().chromium.launch(), p = await b.newPage(); p.on('pageerror', e => console.log(e.message));
  await p.goto(`http://127.0.0.1:${srv.address().port}/tools/trailer/compose.html`); console.log('yazı tipleri:', await p.evaluate(() => CP.ready()));
  const V = subs(); const shot = async (k) => { const d = await p.evaluate(([k, s, l, v]) => CP.frame(k, s, l, v), [k, file(k) ? '/__f/' + k : null, o.lang, V]); return Buffer.from(d.slice(d.indexOf(',') + 1), 'base64'); };
  if (o.stills) { fs.mkdirSync(o.out, { recursive: true }); for (const t of o.stills.split(',').map(Number)) fs.writeFileSync(path.join(o.out, `k_${t.toFixed(2).padStart(5, '0')}.jpg`), await shot(Math.round(t * FPS))); }
  else {
    const N = Math.round(END * FPS), args = ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-']; if (o.audio) args.push('-i', o.audio);
    args.push('-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', o.preset, '-crf', String(o.crf), '-profile:v', 'high', '-level', '4.1', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-g', '60'); if (o.audio) args.push('-c:a', 'aac', '-b:a', '320k', '-shortest'); args.push('-movflags', '+faststart', o.out);
    const ff = spawn('ffmpeg', args, { stdio: ['pipe', 'inherit', 'inherit'] }), done = new Promise((r, j) => ff.on('close', c => c ? j(new Error('ffmpeg ' + c)) : r()));
    for (let k = Math.round((o.from || 0) * FPS), z = o.to ? Math.round(o.to * FPS) : N; k < z; k++) if (!ff.stdin.write(await shot(k))) await new Promise(r => ff.stdin.once('drain', r));
    ff.stdin.end(); await done; console.log(`${N} kare → ${o.out}`);
  }
  await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
