#!/usr/bin/env node
'use strict';
/* ==========================================================
   FRONTIER'S END: fragman çekim aracı
     node tools/trailer/film.js still <çekim>[@sn,sn…] …   → deneme kareleri (JPEG)
     node tools/trailer/film.js shoot <çekim> …            → çekimin bütün kareleri (klasör: <out>/<çekim>/f0000.jpg)
     node tools/trailer/film.js cut --part 1/3             → kurgu listesinin (edl.js) kareleri, üçe bölünmüş işin birincisi
     seçenekler: --out klasör  --ss 1.5 (üst örnekleme)  --fps 30  --size 1920x816  --from kare --to kare  --log  --every 2 (taslak: her ikinci kare)  --extra dosya.js (deneme çekimleri)  --edl liste.js (başka kurgu listesi)
   Oyunun gerçek 3B dünyasında çekilir. Dosyalar değişmez: sunucu js/gl3d.js ve js/view3d.js'i bellekte yamalar
   (patch.js), sayfaya kamera ve film geçişleri (inpage.js) ile sahneler (stage.js, shots.js) eklenir. Oyunun döngüsü
   durdurulur, saat elle ilerletilir: her kare tam 1/fps saniyedir, makinenin hızı sonucu değiştirmez.
   ========================================================== */
const http = require('http'), fs = require('fs'), path = require('path');
const { loadPlaywright, pageHelpers } = require('../../tests/lib');
const patch = require('./patch.js');
const ROOT = path.join(__dirname, '..', '..');
const argv = process.argv.slice(2), mode = argv.shift();
const opt = { out: path.join(process.cwd(), 'trailer-out'), ss: 1, fps: 30, size: [1920, 816], from: 0, to: 1e9, log: false, list: [], q: 0.95, twin: 256, every: 1 };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--out') opt.out = argv[++i]; else if (a === '--ss') opt.ss = +argv[++i]; else if (a === '--fps') opt.fps = +argv[++i];
  else if (a === '--size') opt.size = argv[++i].split('x').map(Number); else if (a === '--from') opt.from = +argv[++i]; else if (a === '--to') opt.to = +argv[++i];
  else if (a === '--q') opt.q = +argv[++i]; else if (a === '--log') opt.log = true; else if (a === '--edl') opt.edl = argv[++i]; else if (a === '--prof') opt.prof = true; else if (a === '--twin') opt.twin = +argv[++i]; else if (a === '--every') opt.every = +argv[++i]; else if (a === '--extra') opt.extra = argv[++i]; else if (a === '--part') opt.part = argv[++i].split('/').map(Number); else opt.list.push(a);
}
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml' };
function serve() {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    const f = path.normalize(path.join(ROOT, p)); if (!f.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
    fs.readFile(f, (err, data) => {
      if (err) { res.writeHead(404); res.end(); return; }
      if (p === '/js/gl3d.js') data = patch.gl3d(data.toString('utf8')); else if (p === '/js/view3d.js') data = patch.view3d(data.toString('utf8')); else if (p === '/js/models3d.js') data = patch.models3d(data.toString('utf8'));
      res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream' }); res.end(data);
    });
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}
(async () => {
  const t0 = Date.now(), { chromium } = loadPlaywright(), srv = await serve();
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--js-flags=--max-old-space-size=6000'] });
  let p = null;
  const open = async () => {
    if (p) await p.context().close();
  p = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'tr-TR' })).newPage();
    p.on('pageerror', (e) => console.log('  sayfa hatası:', e.message)); p.on('console', (m) => { if (opt.log || m.type() === 'error' || /3B|TR:/.test(m.text())) { const s = m.text(); if (!/Failed to load resource/.test(s)) console.log('  ·', s.slice(0, 700)); } });
    await p.addInitScript((twin) => {
      Object.assign(window, { __testNoGuide: true, __testNoIntro: true, __testNoStory: true, __hySoft: true, __d3Soft: true, TR_TWIN: twin });
      window.addEventListener('blur', (e) => { if (e.target === window) e.stopImmediatePropagation(); }, true);
      try { localStorage.setItem('frontiersend_settings_v1', JSON.stringify({ lang: 'tr', gfx: 2 })); } catch (e) {}
    }, opt.twin);
    await p.addInitScript({ path: path.join(__dirname, 'inpage.js') });
    await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`);
    await p.waitForFunction(() => typeof G !== 'undefined' && G.state === 'menu', null, { timeout: 60000 });
    await p.evaluate(pageHelpers);
    await p.addScriptTag({ url: '/tools/trailer/nature.js' }); await p.addScriptTag({ url: '/tools/trailer/physics.js' }); await p.addScriptTag({ url: '/tools/trailer/stage.js' }); await p.addScriptTag({ url: '/tools/trailer/shots.js' }); await p.addScriptTag({ url: '/tools/trailer/shots2.js' });
    if (opt.extra) await p.evaluate(fs.readFileSync(opt.extra, 'utf8'));   // deneme çekimleri
    await p.evaluate((o) => { TR.prof = o.prof ? [] : null; return ST.boot(o); }, { ss: opt.ss, size: opt.size, prof: opt.prof });
  };
  await open();
  console.log(`oyun hazır (${((Date.now() - t0) / 1000).toFixed(1)} sn)`);
  fs.mkdirSync(opt.out, { recursive: true });
  if (mode === 'eval') { const r = await p.evaluate(fs.readFileSync(opt.list[0], 'utf8')); if (r && r.img) { fs.writeFileSync(path.join(opt.out, 'eval.jpg'), Buffer.from(r.img.slice(r.img.indexOf(',') + 1), 'base64')); delete r.img; } console.log(typeof r === 'string' ? r : JSON.stringify(r)); await browser.close(); srv.close(); return; }
  const save = (f, d) => fs.writeFileSync(f, Buffer.from(d.slice(d.indexOf(',') + 1), 'base64'));
  if (mode === 'cut') {
    // iş bölümü: en uzun çekim önce, en az yüklü parçaya; hazır olan kareler yeniden çekilmez (yarım kalan iş sürer)
    const E = require(opt.edl ? path.resolve(opt.edl) : './edl.js').list.filter(e => e.id && (!opt.list.length || opt.list.includes(e.id))), [me, of] = opt.part || [1, 1], load = Array(of).fill(0), mine = [];
    for (const e of [...E].sort((a, b) => b.n - a.n)) { const k = load.indexOf(Math.min(...load)); load[k] += e.n + e.in * 0.2 + 12; if (k === me - 1) mine.push(e); }
    mine.sort((a, b) => a.i - b.i); let dirty = false;
    for (const e of mine) {
      const dir = path.join(opt.out, e.dir), f = (k) => path.join(dir, `f${String(k).padStart(4, '0')}.jpg`); fs.mkdirSync(dir, { recursive: true });
      if (fs.existsSync(path.join(dir, 'sfx.json')) && fs.existsSync(f(e.n - 1))) continue;
      const t1 = Date.now();
      try {
        if (dirty) { await open(); dirty = false; }
        dirty = await p.evaluate((id) => !!ST.shots[id].dirty, e.id);   // dünyayı kalıcı değiştiren çekim: sonra oyun yeniden açılır
        await p.evaluate(([id, fps]) => ST.prepare(id, fps), [e.id, opt.fps]);
        await p.evaluate(([a, b]) => ST.skip(a, b), [0, e.in]);
        for (let k = 0; k < e.n; k++) { if (k % opt.every && k < e.n - 1) { await p.evaluate((k) => ST.skip(k, k + 1), e.in + k); continue; } save(f(k), await p.evaluate(([k, q]) => ST.frame(k, q), [e.in + k, opt.q])); }
        fs.writeFileSync(path.join(dir, 'sfx.json'), JSON.stringify(await p.evaluate((t0) => ST.sfx.map(s => ({ ...s, t: s.t - t0 })), e.in / opt.fps)));
        console.log(`• ${e.dir}: ${e.n} kare, ${((Date.now() - t1) / 1000).toFixed(0)} sn`);
      } catch (er) { console.log(`  HATA ${e.dir}: ${er.message.split('\n').slice(0, 4).join(' | ')}`); process.exitCode = 1; }
    }
    await browser.close(); srv.close(); return;
  }
  for (const it of opt.list) {
    const [id, ts] = it.split('@'), t1 = Date.now();
    try {
      const info = await p.evaluate(([id, fps]) => ST.prepare(id, fps), [id, opt.fps]);
      const N = Math.round(info.dur * opt.fps), prep = ((Date.now() - t1) / 1000).toFixed(1);
      if (mode === 'still') {
        const times = ts ? ts.split(',').map(Number) : [0, 0.5, 1].map(k => k * (info.dur - 1 / opt.fps)); let at = 0;
        for (const t of times) {
          const k = Math.min(N - 1, Math.round(t * opt.fps)), t2 = Date.now();
          await p.evaluate(([a, b]) => ST.skip(a, b), [at, k]); at = k + 1;
          const d = await p.evaluate(([k, q]) => ST.frame(k, q), [k, opt.q]); const ms = Date.now() - t2;
          save(path.join(opt.out, `${id}_${t.toFixed(2)}.jpg`), d); console.log(`• ${id} ${t.toFixed(2)} sn (hazırlık ${prep} sn, kare ${ms} ms, ${await p.evaluate(() => ST.stat())})`);
        }
      } else {
        const dir = path.join(opt.out, id); fs.mkdirSync(dir, { recursive: true });
        await p.evaluate(([a, b]) => ST.skip(a, b), [0, Math.min(opt.from, N)]);
        for (let k = opt.from; k < Math.min(N, opt.to); k++) save(path.join(dir, `f${String(k).padStart(4, '0')}.jpg`), await p.evaluate(([k, q]) => ST.frame(k, q), [k, opt.q]));
        fs.writeFileSync(path.join(dir, 'sfx.json'), JSON.stringify(await p.evaluate(() => ST.sfx)));
        console.log(`• ${id}: ${N} kare, hazırlık ${prep} sn, toplam ${((Date.now() - t1) / 1000).toFixed(0)} sn`);
      }
    } catch (e) { console.log(`  HATA ${id}: ${e.message.split('\n').slice(0, 6).join(' | ')}`); process.exitCode = 1; }
  }
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
