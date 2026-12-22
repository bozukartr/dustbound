#!/usr/bin/env node
'use strict';
/* Sosyal medya görselleri ve dikey tanıtım (YouTube, Instagram). Görüntüler film.js + vertical.js'ten gelir.
     node tools/trailer/film.js still gor_kapak@0.3 --size 2560x1440 --extra tools/trailer/vertical.js --out ham     (gor_kucuk 1920x1080, gor_g1…g6 1080x1350)
     node tools/trailer/film.js cut --edl tools/trailer/edl-reel.js --extra tools/trailer/vertical.js --size 1080x1920 --ss 1.1 --out reel
     node tools/trailer/social.js images --in ham --frames reel --out klasör
     node tools/trailer/social.js reel --frames reel --audio karisim.wav --lang en --out tanitim.mp4      (ses: sound.py, anlatıcısız)  [--stills 48,50,69]
   Ölçüler: YouTube kapağı 2560x1440 (yazı ortadaki 1544x423 içinde: her ekranda görünen bölge), küçük resim 1280x720,
   profil 800x800 (oyun ikonu; yuvarlak kırpmaya uygun), Instagram gönderisi 1080x1350, dikey video 1080x1920. */
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const { loadPlaywright } = require('../../tests/lib'); const E = require('./edl-reel.js');
const ROOT = path.join(__dirname, '..', '..'), mode = process.argv[2], a = process.argv.slice(3), o = { lang: 'en', crf: 17 }; for (let i = 0; i < a.length; i += 2) o[a[i].slice(2)] = a[i + 1];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png' };
const frame = (k) => { const e = [...E.list].reverse().find(q => q.f0 <= k); return path.join(o.frames, e.dir, `f${String(Math.min(k - e.f0, e.n - 1)).padStart(4, '0')}.jpg`); };
/* sayfada çalışır: yazı katmanı */
const page = ({ START, END, CARDS }) => {
  const RYE = '"Rye"', SER = '"Playfair Display SC"', cl = (v) => Math.max(0, Math.min(1, v)), es = (k) => { k = cl(k); return k * k * (3 - 2 * k); };
  const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; return [c, g]; };
  const img = async (u) => createImageBitmap(await (await fetch(u)).blob());
  const cover = (g, im, w, h, zx = 0.5, zy = 0.5) => { const s = Math.max(w / im.width, h / im.height); g.drawImage(im, (w - im.width * s) * zx, (h - im.height * s) * zy, im.width * s, im.height * s); };
  /* oyunun başlığı: Rye, altın geçiş, koyu kalın kenar. Tek ya da iki satır */
  const gold = (g, str, cx, cy, size, al = 1) => { const [c, q] = make(g.canvas.width, Math.round(size * 2)), y = size, f = `${size}px ${RYE}`, n = Math.max(3, Math.round(size / 23)), gr = q.createLinearGradient(0, y - size * 0.42, 0, y + size * 0.40); gr.addColorStop(0, '#fff6dc'); gr.addColorStop(0.46, '#f0dcae'); gr.addColorStop(0.54, '#c9a45c'); gr.addColorStop(1, '#e8cf98');
    q.save(); q.shadowColor = 'rgba(0,0,0,0.8)'; q.shadowBlur = size * 0.32; q.shadowOffsetY = size * 0.07; CP.spaced(str, cx, y, size, 0.035, f, '#2a1208', q); q.restore(); for (let i = n; i > 0; i--) CP.spaced(str, cx, y + i, size, 0.035, f, i > n - 2 ? '#1e0d06' : '#3a1a0e', q); CP.spaced(str, cx, y, size, 0.035, f, gr, q); g.save(); g.globalAlpha *= al; g.drawImage(c, 0, cy - size); g.restore(); };
  const small = (g, str, cx, cy, size, tr = 0.2, col = '#fff3d6') => { g.save(); g.shadowColor = 'rgba(8,4,2,0.9)'; g.shadowBlur = size * 0.45; CP.spaced(str, cx, cy, size, tr, `700 ${size}px ${SER}`, 'rgba(0,0,0,0.35)', g); CP.spaced(str, cx, cy, size, tr, `700 ${size}px ${SER}`, col, g); g.restore(); };
  const rule = (g, cx, y, w) => { for (const s of [-1, 1]) { const q = g.createLinearGradient(cx + s * w / 2, 0, cx, 0); q.addColorStop(0, 'rgba(216,176,104,0)'); q.addColorStop(1, 'rgba(216,176,104,1)'); g.fillStyle = q; g.fillRect(s < 0 ? cx - w / 2 : cx + 14, y, w / 2 - 14, 2); } g.save(); g.translate(cx, y + 1); g.rotate(Math.PI / 4); g.fillStyle = '#d8b068'; g.fillRect(-5, -5, 10, 10); g.restore(); };
  const fit = (g, str, size, tr, max) => { g.font = `700 ${size}px ${SER}`; const w = [...str].reduce((s, c) => s + g.measureText(c).width + size * tr, 0); return w <= max ? [str] : (() => { const W = str.split(' '); let best = null; for (let i = 1; i < W.length; i++) { const p = [W.slice(0, i).join(' '), W.slice(i).join(' ')], d = Math.max(...p.map(s => s.length)); if (!best || d < best[0]) best = [d, p]; } return best[1]; })(); };
  const [rc, rx] = make(1080, 1920);
  window.SO = {
    async reel(t, src, L, q = 0.97) {
      const g = rx, W = 1080, H = 1920, im = await img(src); g.globalAlpha = 1; g.drawImage(im, 0, 0, W, H); im.close();
      for (const [a, b, en, tr, Y = 440] of CARDS) { if (t < a || t > b) continue; const al = es((t - a) / 0.16) * es((b - t) / 0.18), k = (t - a) / (b - a), s = L === 'tr' ? tr : en, size = 76, ln = fit(g, s, size, 0.12, 930); g.save(); g.globalAlpha = al; const v = g.createLinearGradient(0, Y - 260, 0, Y + 280); v.addColorStop(0, 'rgba(6,4,8,0)'); v.addColorStop(0.5, 'rgba(6,4,8,0.34)'); v.addColorStop(1, 'rgba(6,4,8,0)'); g.fillStyle = v; g.fillRect(0, Y - 260, W, 540); ln.forEach((q, i) => small(g, q, W / 2, Y + (i - (ln.length - 1) / 2) * 104, size, 0.12 + k * 0.02)); g.restore(); }
      const T0 = 66.80; if (t >= T0) { const u = t - T0, veil = es((u - 0.6) / 1.4); const v = g.createLinearGradient(0, 0, 0, H); v.addColorStop(0, `rgba(10,8,16,${0.55 * veil})`); v.addColorStop(0.5, `rgba(12,8,12,${0.42 * veil})`); v.addColorStop(0.68, 'rgba(0,0,0,0)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
        const sc = 1 + 0.10 * Math.pow(1 - cl(u / 0.34), 3) + 0.03 * (1 - cl(u / 6)); g.save(); g.globalAlpha = cl(u / 0.07); g.translate(W / 2, 520); g.scale(sc, sc); g.translate(-W / 2, -520); gold(g, "FRONTIER'S", W / 2, 440, 142); gold(g, 'END', W / 2, 612, 142); g.restore();
        const al = es((u - 1.5) / 0.6); if (al > 0) { g.save(); g.globalAlpha = al; rule(g, W / 2, 748, 520); small(g, L === 'tr' ? 'YAKINDA' : 'COMING SOON', W / 2, 826, 62, 0.2); small(g, L === 'tr' ? "STEAM'DE" : 'ON STEAM', W / 2, 910, 44, 0.24, '#ecd9ae'); g.restore(); } }
      const fl = t >= 66.68 && t < 67.5 ? (t < 66.80 ? 0.55 + (t - 66.68) * 3.7 : Math.pow(1 - (t - 66.80) / 0.7, 2.2)) : 0; if (fl > 0) { g.fillStyle = `rgba(255,244,222,${Math.min(1, fl)})`; g.fillRect(0, 0, W, H); }
      const d = es((t - (END - 0.6)) / 0.55); if (d > 0) { g.fillStyle = `rgba(0,0,0,${d})`; g.fillRect(0, 0, W, H); } return rc.toDataURL('image/jpeg', q);
    },
    async banner() { const [c, g] = make(2560, 1440); cover(g, await img('/__in/gor_kapak_0.30.jpg'), 2560, 1440); const v = g.createLinearGradient(420, 0, 1700, 0); v.addColorStop(0, 'rgba(10,6,12,0)'); v.addColorStop(0.35, 'rgba(10,6,12,0.40)'); v.addColorStop(1, 'rgba(10,6,12,0)'); g.fillStyle = v; g.fillRect(0, 0, 2560, 1440); const x = 1080; gold(g, "FRONTIER'S END", x, 668, 112); rule(g, x, 762, 520); small(g, 'COMING SOON ON STEAM', x, 818, 38, 0.2); return c.toDataURL('image/jpeg', 0.95); },
    async thumb(L) { const [c, g] = make(1280, 720); cover(g, await img('/__in/gor_kucuk_1.50.jpg'), 1280, 720); const v = g.createLinearGradient(0, 0, 900, 0); v.addColorStop(0, 'rgba(6,4,10,0.72)'); v.addColorStop(0.6, 'rgba(6,4,10,0.45)'); v.addColorStop(1, 'rgba(6,4,10,0)'); g.fillStyle = v; g.fillRect(0, 0, 1280, 720); const x = 400; gold(g, "FRONTIER'S", x, 235, 98); gold(g, 'END', x, 362, 118); rule(g, x, 462, 420); small(g, L === 'tr' ? 'RESMÎ FRAGMAN' : 'OFFICIAL TRAILER', x, 520, 42, 0.12); return c.toDataURL('image/jpeg', 0.94); },
    async post(f) { const [c, g] = make(1080, 1350); cover(g, await img('/__in/' + f), 1080, 1350); const v = g.createLinearGradient(0, 1080, 0, 1350); v.addColorStop(0, 'rgba(6,4,8,0)'); v.addColorStop(1, 'rgba(6,4,8,0.62)'); g.fillStyle = v; g.fillRect(0, 1080, 1080, 270); gold(g, "FRONTIER'S END", 540, 1276, 40); return c.toDataURL('image/jpeg', 0.95); },
    /* oyun ikonunun çerçevesiz ortası: yuvarlak kırpınca binici ve güneş kalır */
    async avatar() { const [c, g] = make(800, 800), im = await img('/desktop/build/icon.png'); g.drawImage(im, 142, 180, 740, 740, 0, 0, 800, 800); return c.toDataURL('image/png'); },
  };
};
(async () => {
  const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = u.startsWith('/__f/') ? frame(+u.slice(5)) : u.startsWith('/__in/') ? path.join(o.in, path.basename(u)) : path.normalize(path.join(ROOT, u)); if ((!u.startsWith('/__') && !f.startsWith(ROOT)) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const b = await loadPlaywright().chromium.launch(), p = await b.newPage(); p.on('pageerror', e => console.log(e.message));
  await p.goto(`http://127.0.0.1:${srv.address().port}/tools/trailer/compose.html`); await p.evaluate(() => CP.ready()); await p.evaluate(page, { START: E.START, END: E.END, CARDS: E.CARDS });
  const buf = (d) => Buffer.from(d.slice(d.indexOf(',') + 1), 'base64'), shot = async (k) => buf(await p.evaluate(([t, s, l]) => SO.reel(t, s, l), [E.START + k / E.FPS, '/__f/' + k, o.lang]));
  if (mode === 'images') {
    fs.mkdirSync(o.out, { recursive: true }); const w = (n, d) => { fs.writeFileSync(path.join(o.out, n), buf(d)); console.log(n); };
    w('profil-800.png', await p.evaluate(() => SO.avatar())); w('youtube-kapak-2560x1440.jpg', await p.evaluate(() => SO.banner())); for (const l of ['tr', 'en']) w(`youtube-kucuk-resim-${l}.jpg`, await p.evaluate((l) => SO.thumb(l), l));
    let n = 0; for (const f of fs.readdirSync(o.in).filter(f => /^gor_g\d/.test(f)).sort()) w(`instagram-gonderi-${++n}.jpg`, await p.evaluate((f) => SO.post(f), f));
  } else if (o.stills) { fs.mkdirSync(o.out, { recursive: true }); for (const t of o.stills.split(',').map(Number)) fs.writeFileSync(path.join(o.out, `r_${o.lang}_${t.toFixed(2)}.jpg`), await shot(Math.round((t - E.START) * E.FPS))); }
  else {
    const N = Math.round((E.END - E.START) * E.FPS), D = (E.END - E.START).toFixed(3), args = ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(E.FPS), '-c:v', 'mjpeg', '-i', '-', '-ss', String(E.START), '-t', D, '-i', o.audio, '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-af', `afade=t=in:d=0.12,afade=t=out:st=${(D - 0.9).toFixed(2)}:d=0.9`, '-c:v', 'libx264', '-preset', o.preset || 'medium', '-crf', String(o.crf), '-maxrate', '20M', '-bufsize', '30M', '-profile:v', 'high', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', o.out];
    const ff = spawn('ffmpeg', args, { stdio: ['pipe', 'inherit', 'inherit'] }), done = new Promise((r, j) => ff.on('close', c => c ? j(new Error('ffmpeg ' + c)) : r()));
    for (let k = 0; k < N; k++) if (!ff.stdin.write(await shot(k))) await new Promise(r => ff.stdin.once('drain', r)); ff.stdin.end(); await done; console.log(`${N} kare → ${o.out}`);
  }
  await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
