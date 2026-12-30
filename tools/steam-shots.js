#!/usr/bin/env node
'use strict';
/* ==========================================================
   FRONTIER'S END — Steam mağaza görüntüleri (1920×1080)
     node tools/steam-shots.js                    → bütün anlar: steam/screenshots/<ad>.png
     node tools/steam-shots.js sokak ayi          → yalnız adı geçenler
     node tools/steam-shots.js sokak@0.6,1.1      → denemek için başka saniyeler (<ad>@<sn>.png)
     --out klasör   --jpg   --en 960 (taslak)   --duz (oyunun kendi ışığı)
   Gerçek oyun ekranıdır: yer, saat ve kişiler kurulur, oyun kendi kurallarıyla ilerler (oyuncu gerçek tuşlarla yürür, nişan alır,
   ateş eder), kare oyuncunun kamerasından, arayüzüyle alınır. Zaman elle ilerletilir: makinenin hızı sonucu değiştirmez.
   Işık oyununkinden zengindir (tools/steam-light.js, yalnız bu araçta); --duz oyunun kendi ışığıyla çeker.
   Anlar tools/steam-scenes.js içindedir.
   ========================================================== */
const http = require('http'), fs = require('fs'), path = require('path');
const { loadPlaywright, pageHelpers } = require('../tests/lib'), light = require('./steam-light.js');
const ROOT = path.join(__dirname, '..'), argv = process.argv.slice(2), opt = { out: path.join(ROOT, 'steam', 'screenshots'), en: 1920, jpg: false, ray: true, list: [] };
for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a === '--out') opt.out = path.resolve(argv[++i]); else if (a === '--en') opt.en = +argv[++i]; else if (a === '--duz') opt.ray = false; else if (a === '--jpg') opt.jpg = true; else opt.list.push(a.split('@')); }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg' };

(async () => {
  const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.normalize(path.join(ROOT, p)); if (!f.startsWith(ROOT)) { r.writeHead(403); r.end(); return; } fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } if (p === '/js/film3d.js') d = light.film3d(d.toString('utf8')); else if (p === '/js/view3d.js') d = light.view3d(d.toString('utf8')); r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const t0 = Date.now(), say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + ' sn', ...a);
  const b = await loadPlaywright().chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-watchdog', '--js-flags=--max-old-space-size=6000'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: opt.en / 1280 });
  p.on('pageerror', e => say('sayfa hatası:', String(e.stack || e).slice(0, 300))); p.on('console', m => { if (/^ŞOT/.test(m.text())) say(m.text()); });
  await p.addInitScript(() => { window.__d3Soft = true; window.__filmTier = 2; window.__testNoCine = window.__testNoIntro = window.__testNoGuide = true; try { localStorage.setItem('frontiersend_settings_v1', JSON.stringify({ lang: 'en', gfx: 2 })); } catch (e) {} });
  await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForFunction(() => typeof G !== 'undefined' && G.state === 'menu', null, { timeout: 90000 });
  await p.evaluate(pageHelpers); await p.addScriptTag({ url: '/tools/steam-scenes.js' });
  await p.evaluate(() => SHOT.boot()); fs.mkdirSync(opt.out, { recursive: true }); say('oyun hazır');
  const all = await p.evaluate(() => Object.keys(SHOT.list)), jobs = opt.list.length ? opt.list : all.map(k => [k]); let bad = 0;
  for (const [k, at] of jobs) {
    try {
      const [T, ad] = await p.evaluate(k => SHOT.prepare(k), k), ts = at ? at.split(',').map(Number) : [T];
      for (const t of ts) {
const u = { info: await p.evaluate(([t, r]) => SHOT.take(t, r), [t, opt.ray]) }, f = path.join(opt.out, ad + (at ? '@' + t : '') + (opt.jpg ? '.jpg' : '.png')); await p.screenshot(opt.jpg ? { path: f, type: 'jpeg', quality: 92, timeout: 240000 } : { path: f, timeout: 240000 }); say(path.relative(process.cwd(), f), u.info);
      }
    } catch (e) { bad++; say(k, 'HATA', String(e.message).slice(0, 700).replace(/\n\s*/g, ' | ')); }
  }
  await b.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(String(e.stack || e).slice(0, 800)); process.exit(1); });
