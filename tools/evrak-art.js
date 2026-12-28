'use strict';
/* ==========================================================
   FRONTIER'S END — dükkân menülerinin kâğıtları ve çizimleri (img/evrak/*.webp)
   Hepsi önceden çizilip dosyaya yazılır; oyun menü açarken hiçbir şey çizmez (js/evrak.js, css/style.css .ev).
     node tools/evrak-art.js kagit            → kagit, kagit-kisa, yaprak, belge-*, dugme-*, alt, ince, muhur
     node tools/evrak-art.js bina [tür …]     → bina-<tür>.webp: oyunun kendi dünyasındaki dükkânın cephesi
     node tools/evrak-art.js yuz              → yuz-<sıra>.webp: ödül ilanındaki yüzler (js/evrak.js WANTED_LOOK)
     node tools/evrak-art.js mulk [ad …]      → mulk-<ad>.webp: satılık mülkler (js/data.js PROPERTIES)
   Çizgi ve boya js/inkart.js ile js/inkmodel.js'nindir; dünyanın ham görüntüsü tools/menu-art.js'teki gibi alınır.
   ========================================================== */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'img', 'evrak'), [KIND = 'kagit', ...ONLY] = process.argv.slice(2);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const TYPES = ['general', 'saloon', 'sheriff', 'doctor', 'gunsmith', 'butcher', 'stable', 'hotel', 'station', 'bank', 'land', 'post', 'tailor', 'barber', 'bakery', 'pharmacy', 'smith', 'brewery', 'gambling', 'cantina', 'church', 'county', 'docks', 'warehouse', 'mill', 'laundry', 'mine', 'lumber', 'ranch', 'fence', 'market', 'house', 'club', 'mansion', 'cabin', 'hermit', 'sutler'];
const save = (name, u) => { const f = path.join(OUT, name + '.webp'); fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); console.log(path.relative(ROOT, f), Math.round(fs.statSync(f).size / 102.4) / 10 + ' KB'); };

/* ---------------- sayfada: kâğıtlar ---------------- */
function papers() {
  InkArt.paper(); const s = 2, out = {}, line = (a, b, n = 10) => Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
  /* yıpranmış kenarlı sayfa, gölgesiyle: w × h sayfanın kendisi, dışında 20 nokta pay. Menünün boyuna tek parça gerilir */
  const sheet = (w0, h0, seed, frame, q = 0.8) => {
    const s = 1.6, w = w0 + 40, h = h0 + 40;
    const W = w * s, H = h * s, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), r = PortraitArt.rng(seed * 51), m = 20 * s, N = (v) => InkArt.wave(v), P = [], x1 = W - m, y1 = H - m, nick = (d) => (r() < 0.045 ? d * s : 0);
    for (let x = m; x < x1; x += 14) P.push([x, m + N(x * 0.013 + seed) * 1.6 * s + nick(2.6)]); for (let y = m; y < y1; y += 14) P.push([x1 + N(y * 0.013 + seed * 2) * 1.6 * s - nick(2.8), y]); for (let x = x1; x > m; x -= 14) P.push([x, y1 + N(x * 0.012 + seed * 3) * 1.7 * s - nick(2.8)]); for (let y = y1; y > m; y -= 14) P.push([m + N(y * 0.013 + seed * 4) * 1.6 * s + nick(2.6), y]);
    g.beginPath(); P.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.save(); g.shadowColor = 'rgba(8,4,2,.62)'; g.shadowBlur = 15 * s; g.shadowOffsetY = 6 * s; g.fillStyle = '#e6d3a8'; g.fill(); g.restore(); g.save(); g.clip(); g.fillStyle = g.createPattern(InkArt._sheet, 'repeat'); g.fillRect(0, 0, W, H);
    // eskimiş kenar: içe doğru solan ton (dilimlere düzgün dağılır)
    for (const [x, y, u, v] of [[0, 0, 1, 0], [W, 0, -1, 0], [0, 0, 0, 1], [0, H, 0, -1]]) { const d = 82 * s, f = g.createLinearGradient(x, y, x + u * d, y + v * d); f.addColorStop(0, 'rgba(146,94,42,.55)'); f.addColorStop(0.28, 'rgba(146,94,42,.34)'); f.addColorStop(0.6, 'rgba(150,98,44,.12)'); f.addColorStop(1, 'rgba(150,98,44,0)'); g.fillStyle = f; g.fillRect(0, 0, W, H); }
    g.restore(); const p = InkArt.pen(W, H, s); p.ribbon(Object.assign(P.slice(), { closed: true }), 0.9 * p.pw, { whole: true, jit: 0.1, al: 0.85 });
    const box = (d, wd, o) => { const a = m + d * s, b = W - a, e = a, f = H - a; for (const L of [line([a, e], [b, e], 30), line([b, e], [b, f], 30), line([b, f], [a, f], 30), line([a, f], [a, e], 30)]) p.ribbon(L, wd * p.pw, Object.assign({ flat: true, jit: 0.45 }, o)); };
    if (frame) { box(9, 1.0); box(13.5, 0.55, { al: 0.8 }); } g.drawImage(p.I.canvas, 0, 0); return c.toDataURL('image/webp', q);
  };
  out.kagit = sheet(516, 600, 1, true); out['kagit-kisa'] = sheet(516, 320, 4, true); out.yaprak = sheet(660, 640, 2, false);
  /* belgenin örgülü kenarı: 26 nokta kalınlık; kenar dilimi tam iki dalga boyu, köşede çark. border-image ile döşenir */
  const belge = (col) => {
    const K = 26, L = 60, n = 2, W = (K * 2 + L) * s, c = document.createElement('canvas'); c.width = c.height = W; const p = InkArt.pen(W, W, s), k = K * s, l = L * s, mid = k / 2, am = 6.2 * s;
    const H = (y, flip) => { for (const [t, wd] of [[1.8 * s, 1.35], [k - 2 * s, 0.95]]) p.ribbon(line([0, y + (flip ? k - t : t)], [W, y + (flip ? k - t : t)], 24), wd * p.pw, { flat: true, jit: 0, col }); for (let q = 0; q < 4; q++) { const Q = []; for (let i = 0; i <= n * 24; i++) { const u = i / (n * 24), a = Math.sin(u * n * 2 * Math.PI + q * Math.PI / 2) * am * (q % 2 ? 0.62 : 1); Q.push([k + l * u, y + mid + a]); } p.ribbon(Q, 0.62 * p.pw, { flat: true, jit: 0, col }); } };
    H(0, false); H(W - k, true); const g = c.getContext('2d'); g.drawImage(p.I.canvas, 0, 0); g.save(); g.translate(W, 0); g.rotate(Math.PI / 2); g.drawImage(p.I.canvas, 0, 0); g.restore();
    // köşeler temizlenir, çark çizilir
    for (const x of [0, W - k]) for (const y of [0, W - k]) { g.clearRect(x, y, k, k); const e = InkArt.pen(k, k, s), o = mid; for (let i = 0; i < 4; i++) { e.beginPath(); e.ellipse(o, o, (12 - i * 3) * s, (12 - i * 3) * s, 0, 0, 6.29); e.k = 1; e.ribbon(Object.assign(e.subs[0].map(q => [q[0] * 1, q[1] * 1]), { closed: true }), (i ? 0.7 : 1.25) * e.pw, { whole: true, jit: 0.05, col }); } for (let i = 0; i < 8; i++) { const t = i * Math.PI / 4; e.ribbon(line([o + Math.cos(t) * 3.6 * s, o + Math.sin(t) * 3.6 * s], [o + Math.cos(t) * 11 * s, o + Math.sin(t) * 11 * s], 3), 0.7 * e.pw, { flat: true, jit: 0.05, col }); } g.drawImage(e.I.canvas, x, y); }
    return c.toDataURL('image/webp', 0.9);
  };
  for (const [k, col] of [['yesil', '#2f5a40'], ['mavi', '#27406a'], ['kizil', '#8c2a1a'], ['kahve', '#5a3a22']]) out['belge-' + k] = belge(col);
  for (const [k, col] of [['yesil', '#2f5a40'], ['mavi', '#2b4775'], ['kizil', '#a5281c'], ['kahve', '#6b4527']]) out['dugme-' + k] = InkArt.plate(180 * s, 50 * s, { col, s: s * 0.9, pad: 3 }).toDataURL('image/webp', 0.86);
  const stroke = (w, h, wd, o) => { const p = InkArt.pen(w * s, h * s, s), L = []; for (let i = 0; i <= 40; i++) { const u = i / 40; L.push([4 * s + (w - 8) * s * u, h * s * 0.5 + Math.sin(u * 5 + 1) * 1.1 * s - u * 1.2 * s]); } p.ribbon(L, wd * p.pw, Object.assign({ jit: 0.5 }, o)); return p.I.canvas.toDataURL('image/webp', 0.9); };
  out.alt = stroke(420, 10, 2.6, { col: '#a5281c' }); out.ince = stroke(420, 6, 0.9, { al: 0.75, flat: true });
  { const w = 92 * s, p = InkArt.pen(w, w, s), c = w / 2, ring = (f) => { p.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, q = f(i); i ? p.lineTo(c + Math.cos(a) * q, c + Math.sin(a) * q) : p.moveTo(c + Math.cos(a) * q, c + Math.sin(a) * q); } p.closePath(); }; ring(i => (37 + InkArt.wave(i % 40 * 0.9) * 3.4) * s); p.k = 1; p.paint('#a3261c'); p.form(5 * s, 0.55); p.line(1.7, { whole: true }); ring(() => 25 * s); p.paint('#8c1d15'); p.form(-3.5 * s, 0.5); p.line(1, { whole: true });
    p.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = (i % 2 ? 7.2 : 17) * s; i ? p.lineTo(c + Math.cos(a) * q, c + Math.sin(a) * q) : p.moveTo(c + Math.cos(a) * q, c + Math.sin(a) * q); } p.closePath(); p.paint('#c4493a'); p.line(1.1, { whole: true }); p.k = s; out.muhur = InkArt.finish(p, { slip: 0.4, wob: 2 }).toDataURL('image/webp', 0.88); }
  return out;
}

/* ---------------- sayfada: aranan yüzler ---------------- */
function faces() {
  return WANTED_LOOK.map((l) => { const W = 400, H = 340, c = InkModel.figure(l, null, W, H, { k: 23, x: 0, y: l.hat === 'none' ? 19.6 : 20.4 }), g = c.getContext('2d'), f = g.createLinearGradient(0, H * 0.74, 0, H * 0.99); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, '#000'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = f; g.fillRect(0, 0, W, H); return c.toDataURL('image/webp', 0.78); });
}

/* ---------------- sayfada: bir binanın çekimi ---------------- */
/* o türden, önü en açık bina seçilir; kamera cephenin çaprazında, arada ağaç ve direk yok */
function shoot(kind, key) {
  const W = G.world, south = (b) => b.door && b.door.y >= (b.y + b.h) * 16 - 24, L = W.buildings.filter(b => !b.shut && (kind === 'mulk' ? b.prop === key : b.type === key && b.prop === undefined) && south(b)); if (!L.length) return null;
  const free = (x, y) => { let d = 0; for (; d < 170; d += 8) if (W.buildingAtPx(x, y + 14 + d)) break; return d; };
  // yüksek binada kadraj açılır (tabela, çan kulesi sığsın); n: en açık binadan sonraki kaçıncı
  const tall = { church: 1.7, county: 1.42, bank: 1.42, pharmacy: 1.32, stable: 1.18, mill: 1.18 }[key] || 1, nth = { saloon: 1 }[key] || 0, R = [];
  let best = null; for (const b of L) for (const s of [-1, 1]) { const fw = b.w * 16, cx = (b.x + b.w / 2) * 16, y = (b.y + b.h) * 16, d = Math.min(free(cx + s * fw * 0.42, y), free(cx + s * fw * 0.2, y) + 16, free(cx, y) + 30), v = Math.min(d, fw * 0.9 + 26) / fw + (b.town === 'harlow' ? 0.08 : 0); R.push({ b, s, d, v, fw, cx, y }); }
  R.sort((p, q) => q.v - p.v); best = R[0]; for (let i = 0; i < nth; i++) best = R.find(q => q.v < best.v && q.b !== best.b) || best;
  const { b, s, fw, cx, y } = best, D = Math.max(46, Math.min(best.d - 2, fw * 0.9 + 26)), ex = cx + s * fw * 0.42, name = 'evrak-' + key;
  if (kind === 'mulk') { Film.add(name, (S) => { const m = Math.max(b.w, b.h) * 16, e = { cabin: 0.6 }[key] || -0.55, z = S.z(b.door.x, b.door.y); S.enter = S.exit = 'black'; S.noCam = true; S.amb = {}; S.at = [cx, y]; S.radius = 800; S.hour = 15.5; S.shot(9, () => ({ eye: [cx + m * e * 1.35, z + 36, b.door.y + m * 1.12], at: [cx, z + 17, y - b.h * 8 + 8], fov: 42, near: 4, look: { dof: 0, focus: 200 } }), { look: Object.assign({}, FILM_LIGHT.dusk, { sun: [225, 32], fogD: 9000, cloud: 0, exposure: 1 }) }); }); window.__err = null; Film.play(name, {}).catch(e => { window.__err = String(e && e.stack || e); }); return [b.name]; }   // çiti ve kuyusuyla
  Film.add(name, (S) => { S.enter = S.exit = 'black'; S.noCam = true; S.amb = {}; S.at = [cx, y]; S.radius = 620; S.hour = 15.5; S.clearLine([ex, y + D], [cx, y + 10], Math.max(34, fw * 0.45)); S.clear(cx, y + 26, fw * 0.62); const z = S.z(cx, y), hf = Math.max(fw * 0.80, 74) * tall / 2.2, dist = Math.hypot(ex - cx, D);
    S.shot(9, () => ({ eye: [ex, z + 27, y + D], at: [cx + s * fw * 0.04, z + 23 + (tall - 1) * 30, y - 8], fov: 2 * Math.atan(hf / dist) * 180 / Math.PI, near: 4, look: { dof: 0, focus: 200 } }), { look: Object.assign({}, FILM_LIGHT.dusk, { sun: [s < 0 ? 222 : 140, 34], fogD: 9000, cloud: 0, exposure: 1 }) }); });
  window.__err = null; Film.play(name, {}).catch(e => { window.__err = String(e && e.stack || e); }); return [b.name, b.town, Math.round(D), fw];
}
/* ham görüntü → kenarı suya bulanmış gibi dağılan çizim (saydam) */
function paint(W, H) {
  Film.seek(1, 0.2); Film.seek(1.02, 0.02); const R = __grab(), A = __world(R, { haze: [238, 224, 192], fog: 700, air: 0.5, det: 900 }), c = document.createElement('canvas'), g = c.getContext('2d'), T = InkArt.tile(), Q = InkArt.tile(1); c.width = W; c.height = H; g.imageSmoothingQuality = 'high';
  const k = Math.max(W / A.width, H / A.height); g.drawImage(A, (W - A.width * k) / 2, (H - A.height * k) / 2, A.width * k, A.height * k); const D = g.getImageData(0, 0, W, H), d = D.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = (x / W - 0.5) / 0.5, v = (y / H - 0.5) / 0.5, n = (Q[(y & 255) * 256 + (x & 255)] - 0.5) * 0.30 + (T[(y & 255) * 256 + (x & 255)] - 0.5) * 0.16, r = Math.pow(Math.pow(Math.abs(u), 2.6) + Math.pow(Math.abs(v), 2.6), 1 / 2.6) + n * 0.5, a = Math.max(0, Math.min(1, (0.93 - r) / 0.20)); d[(y * W + x) * 4 + 3] *= a * a * (3 - 2 * a); }
  g.putImageData(D, 0, 0); return c.toDataURL('image/webp', 0.66);
}

(async () => {
  const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; fs.readFile(path.join(ROOT, p), (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(d); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1000, height: 460 } });
  p.on('pageerror', e => console.log('sayfa hatası:', String(e.stack || e).slice(0, 300)));
  await p.addInitScript(() => { window.__d3Soft = true; window.__filmTier = 2; window.__testNoCine = true; window.__testNoIntro = true; window.__testNoGuide = true; try { localStorage.setItem('frontiersend_settings_v1', JSON.stringify({ lang: 'tr', gfx: 2 })); } catch (e) { /* depolama yok */ } });
  await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForFunction(() => typeof G !== 'undefined' && G.state === 'menu', null, { timeout: 60000 });
  if (KIND === 'yuz') (await p.evaluate(faces)).forEach((u, i) => save('yuz-' + i, u)); else if (KIND === 'kagit') { const o = await p.evaluate(papers); for (const k in o) if (!ONLY.length || ONLY.includes(k)) save(k, o[k]); } else {
    const ma = fs.readFileSync(path.join(__dirname, 'menu-art.js'), 'utf8'), mp = fs.readFileSync(path.join(__dirname, 'menu-art-paint.js'), 'utf8'), grab = ma.slice(ma.indexOf('function grab()'), ma.indexOf('/* ---------------- sayfada: resim')), world = mp.slice(mp.indexOf('const world ='), mp.indexOf('/* gökyüzü, uzak tepeler'));
    await p.evaluate(() => { UI.closeAll(); document.querySelector('#mainmenu').classList.add('hidden'); UI.showCreate(1); for (let k = 0; k < 8 && document.querySelector('#cr-go'); k++) document.querySelector('#cr-go').click(); });
    await p.waitForFunction(() => G.state === 'play', null, { timeout: 200000 }); await p.evaluate(`window.__grab=${grab}; window.__world=(()=>{${world} return world;})(); window.__shoot=${shoot}; window.__paint=${paint};`);
    await p.evaluate(() => { UI.closeAll(); G.godMode = true; Object.assign(G.settings, { gfx: 2, gfxAuto: false, shadows: 3 }); G.applySettings(); window.__testNoCine = false; });
    for (const k of ONLY.length ? ONLY : KIND === 'mulk' ? ['shack', 'cabin', 'ranch', 'estate'] : TYPES) {
      const i = await p.evaluate(([a, k]) => __shoot(a, k), [KIND, k]); if (!i) { console.log(k, 'yok'); continue; }
      await p.waitForFunction(() => window.__err || (Film.cur && Film.cur.phase === 'play'), null, { timeout: 120000 }); const er = await p.evaluate(() => window.__err); if (er) { console.log(k, er.slice(0, 200)); continue; }
      save(`${KIND}-${k}`, await p.evaluate(([w, h]) => __paint(w, h), [600, 280])); console.log(' ', JSON.stringify(i));
      await p.evaluate(() => { const S = Film.cur; S.t = S.total + 1; }); await p.waitForFunction(() => !Film.on && !Film.handing, null, { timeout: 60000 });
    }
  }
  await b.close(); srv.close();
})().catch(e => { console.error(String(e.stack || e).slice(0, 800)); process.exit(1); });
