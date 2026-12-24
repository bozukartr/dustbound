#!/usr/bin/env node
'use strict';
/* ==========================================================
   Çevrimiçi rehber (wiki, bozukartr/frontiersend) için yolculuk ve yaşam alanı verisi.

   Oyunu başsız Chromium'da açar, tek dünyayı (js/world.json) yükler ve iki şeyi yazar (assets/data/routes.js):
   - routes: her iki kasaba arasındaki yol (oyunun kendi rotası, js/nav.js), uzunluğu; posta arabası ve tren
     ücretleriyle süreleri. Wiki haritası yolu çizer, "Harlow'dan Longhorn'a ne kadar sürer" sorusunu buradan cevaplar.
   - biomes: dünyanın kaba arazi haritası (kenarı N hücre). Hayvan sayfaları yaşam alanını bununla boyar.
   Dünya ya da ücretler değişince yeniden çalıştırılır:  node tools/wiki-routes.js [--root <wiki klasörü>]
   ========================================================== */
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const i = process.argv.indexOf('--root');
const WIKI = path.resolve(i > 0 ? process.argv[i + 1] : path.join(ROOT, '..', 'frontiersend'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };

/* global FixedWorld, TS, WW, G, Nav, CARRIAGE_SPD, MIN_PER_SEC, dist */
async function pageRun() {
  const w = await FixedWorld.load();
  G.world = w;
  const T = w.towns, out = [];
  const len = (p) => { let s = 0; for (let k = 1; k < p.length; k++) s += Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]); return s; };
  // sadeleştirme (Ramer-Douglas-Peucker), karo cinsinden
  const rdp = (p, e) => {
    const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1; const st = [[0, p.length - 1]];
    while (st.length) {
      const [a, b] = st.pop(); let bi = -1, bd = e; const dx = p[b][0] - p[a][0], dy = p[b][1] - p[a][1], L = Math.hypot(dx, dy) || 1;
      for (let k = a + 1; k < b; k++) { const d = Math.abs((p[k][0] - p[a][0]) * dy - (p[k][1] - p[a][1]) * dx) / L; if (d > bd) { bd = d; bi = k; } }
      if (bi > 0) { keep[bi] = 1; st.push([a, bi], [bi, b]); }
    }
    return p.filter((_, k) => keep[k]);
  };
  for (let a = 0; a < T.length; a++) for (let b = a + 1; b < T.length; b++) {
    const A = T[a], C = T[b], r = Nav.route(A.cx, A.cy, C.cx, C.cy), d = dist(A.cx, A.cy, C.cx, C.cy);
    const rail = A.station && C.station;
    out.push({
      a: A.id, b: C.id, mi: len(r.pts) / 502.8, fly: d / 502.8,
      stage: [G.stagePrice(A, C), Math.max(1, Math.round(d * 1.3 / CARRIAGE_SPD * MIN_PER_SEC / 60)), d < 14000 ? 1 : 0],
      train: rail ? [G.trainPrice(A, C), G.trainMins(A, C)] : null,
      pts: rdp(r.pts, 26).map(p => [Math.round(p[0] / TS), Math.round(p[1] / TS)]),
    });
  }
  return out;
}

(async () => {
  const { chromium } = require('playwright');
  const srv = http.createServer((q, s) => {
    let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    const f = path.normalize(path.join(ROOT, p));
    if (!f.startsWith(ROOT)) { s.writeHead(403); s.end(); return; }
    fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); s.end(d); });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 800, height: 600 }, locale: 'tr-TR' });
  await page.addInitScript(() => Object.assign(window, { __testNoGuide: true, __testNoStory: true, __testNoCine: true, __testNoIntro: true, __testNoSfx: true, __testNoMenuVid: true }));
  await page.goto(`http://127.0.0.1:${srv.address().port}/index.html`);
  await page.waitForFunction(() => typeof G !== 'undefined' && G.state === 'menu', null, { timeout: 60000 });
  {
    const N = 192;
    const routes = await page.evaluate(pageRun);
    const r2 = (v) => Math.round(v * 100) / 100;
    // hücrenin arazisi: dokuz noktanın çoğunluğu (oyunun kendi arazi sorgusu)
    const bio = await page.evaluate((n) => {
      const w = G.world, step = WW * TS / n, names = [], cells = [], cnt = {};
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const c = {}; let best = null;
        for (let k = 0; k < 9; k++) { const b = w.biomeAt((x + (k % 3 + 0.5) / 3) * step, (y + (((k / 3) | 0) + 0.5) / 3) * step); c[b] = (c[b] || 0) + 1; if (best === null || c[b] > c[best]) best = b; }
        if (!names.includes(best)) names.push(best);
        const v = names.indexOf(best); cells.push(v); cnt[v] = (cnt[v] || 0) + 1;
      }
      return { cells, names, cnt };
    }, N);
    // hücreler: harf + tekrar sayısı (satır satır, dünyanın sol üstünden)
    const ids = [...new Set(bio.cells)].sort((a, b) => a - b), ch = 'abcdefghijklmnopqrstuvwxyz';
    let rle = '';
    for (let k = 0; k < bio.cells.length;) { let j = k; while (j < bio.cells.length && bio.cells[j] === bio.cells[k]) j++; rle += ch[ids.indexOf(bio.cells[k])] + (j - k > 1 ? j - k : ''); k = j; }
    const L = ['/* OTOMATİK ÜRETİLDİ — elle düzenlemeyin.', "   Kaynak: Frontier's End, bozukartr/dustbound: node tools/wiki-routes.js",
      '   Kasabalar arası yollar (karo cinsinden kırık çizgi, mil), posta arabası ve tren (ücret, süre); kaba arazi haritası. */',
      '(function (root) {', "  'use strict';", '  const D = {', '    routes: ['];
    for (const r of routes) L.push('      ' + JSON.stringify({ a: r.a, b: r.b, mi: r2(r.mi), fly: r2(r.fly), stage: [r2(r.stage[0]), r.stage[1], r.stage[2]], train: r.train && [r2(r.train[0]), Math.round(r.train[1])], pts: r.pts.flat() }) + ',');
    L.push('    ],', `    biomes: { n: ${N}, key: ${JSON.stringify(Object.fromEntries(ids.map((v, k) => [ch[k], bio.names[v]])))}, rle: ${JSON.stringify(rle)} },`, '  };',
      "  if (typeof module === 'object' && module.exports) module.exports = D;", '  else root.WIKI_ROUTES = D;', "})(typeof self !== 'undefined' ? self : this);", '');
    const f = path.join(WIKI, 'assets', 'data', 'routes.js');
    fs.writeFileSync(f, L.join('\n'));
    console.log(`Yazıldı: ${f} (${routes.length} yol, ${(L.join('\n').length / 1024).toFixed(0)} KB); arazi: ${ids.map(v => bio.names[v] + ' ' + bio.cnt[v]).join(', ')}`);
  }
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
