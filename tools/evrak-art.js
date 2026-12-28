'use strict';
/* ==========================================================
   FRONTIER'S END — dükkân menülerinin kâğıtları ve çizimleri (img/evrak/*.webp)
   Hepsi önceden çizilip dosyaya yazılır; oyun menü açarken hiçbir şey çizmez (js/evrak.js, css/style.css .ev).
     node tools/evrak-art.js kagit            → kagit, kagit-kisa, yaprak, belge-*, dugme-*, alt, ince, muhur
     node tools/evrak-art.js bina [tür …]     → bina-<tür>.webp: oyunun kendi dünyasındaki dükkânın cephesi
     node tools/evrak-art.js yuz              → yuz-<sıra>.webp, yuz-yok: ödül ilanındaki gravürler (js/evrak.js WANTED_LOOK)
     node tools/evrak-art.js ilan             → ilan, civi, el, baski, cizgi: aranıyor ilanının kâğıdı ve süsleri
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

/* ---------------- sayfada: aranıyor ilanı ---------------- */
/* yüzler tek mürekkeple basılmış gravür gibidir: yüzeyin biçimini izleyen çizgiler koyulukla kalınlaşır, en koyu yerde ikinci
   yönde tarama gelir; arkada düz çizgili zemin, kemerli çerçeve. Sonuncusu yüzü bilinmeyen kişinin karaltısı (yuz-yok) */
function faces() {
  const W = 330, H = 375, T = InkArt.tile(), Q = InkArt.tile(1), sm = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
  const print = (l, blank) => {
    const k = 27.6, D = 112, y0 = l.hat === 'none' ? 20.0 : 20.7, ss = 8 / 3, part = InkModel.human(l, null, -Math.PI / 2 + 0.42), cam = { eye: [0, y0 + 0.4, D], at: [0, y0, 0], fov: 2 * Math.atan(H / k / 2 / D) * 180 / Math.PI, mid: [0, 16, 0], box: 13 };
    const R = InkModel.shoot([part], cam, W * ss, H * ss, [-0.62, 0.55, 0.62]), fig = InkModel.draw(R, ss * 0.95, { pen: 1, sat: 1, lines: [0, 0.6, 1.05, 2.0] }).getContext('2d').getImageData(0, 0, R.w, R.h).data;
    const c = document.createElement('canvas'); c.width = W * ss; c.height = H * ss; const g = c.getContext('2d'), I = g.createImageData(c.width, c.height), d = I.data, P = 5.1 * ss / 2;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
      const i = y * c.width + x, u = x / c.width - 0.5, v = y / c.height, n = T[(y & 255) * 256 + (x & 255)] - 0.5, n2 = Q[(y & 255) * 256 + (x & 255)] - 0.5, rx = x - R.x, ry = y - R.y, j = rx >= 0 && ry >= 0 && rx < R.w && ry < R.h ? ry * R.w + rx : -1, on = j >= 0 && fig[j * 4 + 3] > 40;
      let dark, ph, ph2, edge = 0;
      if (on) {
        const o = j * 4, m = R.C[o + 3] - 1, skin = m >= 23 && m <= 25 || m === 13, L0 = (fig[o] * 0.32 + fig[o + 1] * 0.56 + fig[o + 2] * 0.12) / 255, L = skin ? Math.min(1, 0.22 + L0 * 0.86) : L0, lit = R.N[o + 3] / 255, ink = sm(0.30, 0.17, L0); dark = blank ? 0.96 : Math.pow(1 - L, 1.15) * 0.92 + (1 - lit) * (skin ? 0.16 : 0.26); edge = blank ? 0 : ink; const z = (R.Z[j] - D) * 5.2 * ss; ph = (y * 0.96 + z * 0.62 - x * 0.10) / P; ph2 = (x * 0.80 + y * 0.52 + z * 0.4) / (P * 0.94);
      } else { dark = 0.20 + 0.30 * sm(0.1, 0.95, v) + 0.16 * sm(0.15, 0.5, Math.abs(u)); ph = y / P; ph2 = 0; }
      const w = Math.abs(ph - Math.floor(ph) - 0.5) * 2, w2 = Math.abs(ph2 - Math.floor(ph2) - 0.5) * 2, soft = 0.24, t = Math.max(0, Math.min(1, dark + n2 * 0.10)), a1 = t < 0.07 ? 0 : 1 - sm(t * 1.02 - soft, t * 1.02 + soft, w), a2 = on && t > 0.52 ? 1 - sm((t - 0.50) * 1.7 - soft, (t - 0.50) * 1.7 + soft, w2) : 0;
      d[i * 4] = 38; d[i * 4 + 1] = 24; d[i * 4 + 2] = 17; d[i * 4 + 3] = 255 * Math.max(a1, a2, edge) * (0.94 + n * 0.12);
    }
    g.putImageData(I, 0, 0);
    // kemerli çerçeve: dışı silinir, iki çizgi
    const F = (m) => { const r = c.width / 2 - m, p = new Path2D(); p.moveTo(m, c.height - m); p.lineTo(m, m + r * 0.52); p.ellipse(c.width / 2, m + r * 0.52, r, r * 0.52, 0, Math.PI, Math.PI * 2); p.lineTo(c.width - m, c.height - m); p.closePath(); return p; };
    g.globalCompositeOperation = 'destination-in'; g.fill(F(15 * ss / 2)); g.globalCompositeOperation = 'source-over'; g.strokeStyle = '#261811'; g.lineWidth = 5.4 * ss / 2; g.stroke(F(4.5 * ss / 2)); g.lineWidth = 1.7 * ss / 2; g.stroke(F(15 * ss / 2));
    const o = document.createElement('canvas'); o.width = W; o.height = H; const q = o.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(c, 0, 0, W, H);
    // saydamlık az basamaklı: dosya küçük kalır
    const E = q.getImageData(0, 0, W, H), e = E.data; for (let i = 0; i < e.length; i += 4) { e[i] = 38; e[i + 1] = 24; e[i + 2] = 17; e[i + 3] = Math.round(e[i + 3] / 36.4) * 36.4; } q.putImageData(E, 0, 0); return o.toDataURL('image/webp', 0.4);
  };
  return [...WANTED_LOOK.map(l => print(l)), print({ sex: 'm', skin: '#a8734c', hair: '#1a1410', hairStyle: 0, beard: 0, hat: 'cowboy', hatCol: '#2a2422', coat: '#28303a', shirt: '#2a272b', pants: '#2a2a30', eyes: '#3a2a1a', coatLen: 0.7, outfit: 'jacket' }, true)];
}
/* ilanın kâğıdı (duvarda kalmış: kat izi, su lekesi, yırtık köşe), çivisi, işaret eden eli, baskı izi ve süslü çizgisi */
function wanted() {
  InkArt.paper(); const out = {}, s = 1.7, r = PortraitArt.rng(771), N = (v) => InkArt.wave(v);
  { const w0 = 540, h0 = 600, pad = 20, W = Math.round((w0 + pad * 2) * s), H = Math.round((h0 + pad * 2) * s), m = pad * s, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), P = [], x1 = W - m, y1 = H - m, bite = (d) => (r() < 0.07 ? d * s * r() : 0);
    for (let x = m; x < x1 - 46 * s; x += 11) P.push([x, m + N(x * 0.02) * 2.2 * s + bite(5)]);
    // sağ üst köşe yırtık
    P.push([x1 - 40 * s, m + 3 * s], [x1 - 33 * s, m + 12 * s], [x1 - 24 * s, m + 14 * s], [x1 - 19 * s, m + 23 * s], [x1 - 9 * s, m + 27 * s], [x1 - 3 * s, m + 37 * s]);
    for (let y = m + 46 * s; y < y1; y += 11) P.push([x1 + N(y * 0.017 + 2) * 2.0 * s - bite(5), y]); for (let x = x1; x > m + 24 * s; x -= 11) P.push([x, y1 + N(x * 0.019 + 3) * 2.4 * s - bite(7)]); P.push([m + 17 * s, y1 - 5 * s], [m + 9 * s, y1 - 13 * s], [m + 3 * s, y1 - 15 * s]); for (let y = y1 - 26 * s; y > m; y -= 11) P.push([m + N(y * 0.018 + 4) * 2.0 * s + bite(5), y]);
    g.beginPath(); P.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.save(); g.shadowColor = 'rgba(8,4,2,.66)'; g.shadowBlur = 16 * s; g.shadowOffsetY = 7 * s; g.fillStyle = '#e2cb98'; g.fill(); g.restore(); g.save(); g.clip(); g.fillStyle = g.createPattern(InkArt._sheet, 'repeat'); g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#f8ebc8'; g.fillRect(0, 0, W, H);
    // güneşte sararmış ve nem çekmiş yerler
    for (let i = 0; i < 26; i++) { const x = r() * W, y = r() * H, q = (40 + r() * 170) * s, f = g.createRadialGradient(x, y, q * 0.1, x, y, q); f.addColorStop(0, `rgba(196,150,84,${0.06 + r() * 0.09})`); f.addColorStop(1, 'rgba(196,150,84,0)'); g.fillStyle = f; g.fillRect(0, 0, W, H); }
    for (const [x, y, u, v] of [[0, 0, 1, 0], [W, 0, -1, 0], [0, 0, 0, 1], [0, H, 0, -1]]) { const d = 92 * s, f = g.createLinearGradient(x, y, x + u * d, y + v * d); f.addColorStop(0, 'rgba(120,72,30,.78)'); f.addColorStop(0.3, 'rgba(138,86,38,.42)'); f.addColorStop(0.65, 'rgba(150,98,44,.13)'); f.addColorStop(1, 'rgba(150,98,44,0)'); g.fillStyle = f; g.fillRect(0, 0, W, H); }
    // su lekesi: kenarı koyu halka
    for (const [x, y, q] of [[0.90, 0.82, 74], [0.98, 0.70, 46], [0.06, 0.30, 52]]) { g.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * TAU, d = q * s * (1 + N(i * 0.31 + q) * 0.13); i ? g.lineTo(x * W + Math.cos(a) * d, y * H + Math.sin(a) * d) : g.moveTo(x * W + Math.cos(a) * d, y * H + Math.sin(a) * d); } g.closePath(); g.fillStyle = 'rgba(150,100,48,.13)'; g.fill(); g.lineWidth = 2.6 * s; g.strokeStyle = 'rgba(110,64,26,.20)'; g.stroke(); g.lineWidth = 1 * s; g.strokeStyle = 'rgba(92,50,20,.26)'; g.stroke(); }
    // benekler
    for (let i = 0; i < 190; i++) { const q = r() * r() * 2.6 * s; g.beginPath(); g.ellipse(r() * W, r() * H, q, q * (0.6 + r() * 0.5), r() * 3, 0, TAU); g.fillStyle = `rgba(86,48,20,${0.14 + r() * 0.30})`; g.fill(); }
    g.globalCompositeOperation = 'source-over';
    // dörde katlanmış: açık sırt, koyu dip; ortada aşınmış
    const fold = (a, b, v) => { for (const [o, col, w] of [[-1.2, 'rgba(255,248,222,.34)', 1.5], [0.6, 'rgba(84,46,18,.20)', 1.1], [5, 'rgba(84,46,18,.055)', 9]]) { g.beginPath(); for (let i = 0; i <= 40; i++) { const t = i / 40, q = N(t * 9 + a) * 2.2 * s + N(t * 47 + a) * 0.5 * s + o * s; v ? (i ? g.lineTo(a + q, t * H) : g.moveTo(a + q, 0)) : (i ? g.lineTo(t * W, a + q) : g.moveTo(0, a + q)); } g.strokeStyle = col; g.lineWidth = w * s; g.stroke(); } }; fold(W * 0.505, 0, true); fold(H * 0.335, 0, false); fold(H * 0.668, 0, false);
    // buruşukluk
    for (let i = 0; i < 26; i++) { const x = r() * W, y = r() * H, a = r() * 6.3, l = (24 + r() * 90) * s; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + 0.3) * l * 0.5, y + Math.sin(a + 0.3) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.lineWidth = 1.2 * s; g.strokeStyle = 'rgba(92,54,22,.13)'; g.stroke(); g.translate(1.3 * s, 1.3 * s); g.strokeStyle = 'rgba(255,248,220,.26)'; g.stroke(); g.setTransform(1, 0, 0, 1, 0, 0); }
    g.restore(); const p = InkArt.pen(W, H, s); p.ribbon(Object.assign(P.slice(), { closed: true }), 0.9 * p.pw, { whole: true, jit: 0.14, al: 0.8 }); g.drawImage(p.I.canvas, 0, 0); out.ilan = c.toDataURL('image/webp', 0.78); }
  { const w = 34 * 2, c = document.createElement('canvas'); c.width = c.height = w; const g = c.getContext('2d'), o = w / 2; g.save(); g.shadowColor = 'rgba(20,8,2,.75)'; g.shadowBlur = 7; g.shadowOffsetX = 5; g.shadowOffsetY = 8; const f = g.createRadialGradient(o - 5, o - 6, 1, o, o, 15); f.addColorStop(0, '#b9b2a8'); f.addColorStop(0.35, '#6d6660'); f.addColorStop(1, '#2b2623'); g.fillStyle = f; g.beginPath(); for (let i = 0; i <= 9; i++) { const a = i / 9 * TAU, q = 13.5 + N(i % 9 * 2.3) * 1.6; g.lineTo(o + Math.cos(a) * q, o + Math.sin(a) * q); } g.fill(); g.restore(); g.lineWidth = 2; g.strokeStyle = '#1a1210'; g.stroke(); g.beginPath(); g.moveTo(o - 6, o + 2); g.lineTo(o + 4, o - 4); g.lineWidth = 1.6; g.strokeStyle = 'rgba(20,14,12,.55)'; g.stroke(); out.civi = c.toDataURL('image/webp', 0.9); }
  // işaret eden el: kol yeni, dört kıvrık parmak, uzanan işaret parmağı; tek mürekkep
  { const w = 150 * 2, h = 70 * 2, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.scale(2, 2); g.lineJoin = g.lineCap = 'round'; const INK = '#261811', S = (d, lw, fill) => { const p = new Path2D(d); if (fill) { g.fillStyle = fill; g.fill(p); } g.lineWidth = lw; g.strokeStyle = INK; g.stroke(p); };
    S('M4 17 L30 14 L31 57 L4 54 Z', 2.2, INK); S('M31 13 L41 12 L42 58 L31 58 Z', 2.2, '#e9d5a4');
    S('M42 17 C54 10 66 9 78 14 C84 11 92 11 96 15 L138 17 C146 18 146 28 138 28 L98 29 C101 33 100 38 96 40 C98 45 95 50 90 50 C90 55 86 58 81 57 C66 60 52 58 42 54 Z', 2.4, '#e9d5a4');
    for (const d of ['M98 29 L82 29 C77 29 76 38 82 39 L96 40', 'M82 39 C77 40 77 49 82 49 L90 50', 'M82 49 C78 50 78 56 81 57', 'M78 14 C74 18 68 20 62 20', 'M96 15 C92 19 88 20 84 20', 'M131 18 C129 21 129 25 131 27']) S(d, 1.7);
    for (let i = 0; i < 8; i++) S(`M${46 + i * 3.6} ${52 - i * 0.5} L${50 + i * 3.6} ${43 + i * 0.4}`, 1.0); for (let i = 0; i < 7; i++) S(`M${100 + i * 5} 27 L${103 + i * 5} 24`, 0.9); for (let i = 0; i < 4; i++) { g.strokeStyle = '#e9d5a4'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(8, 23 + i * 9); g.lineTo(27, 21 + i * 9.6); g.stroke(); }
    out.el = c.toDataURL('image/webp', 0.9); }
  // baskı izi: mürekkebin tutmadığı benekler (yazının maskesi)
  { const w = 512, c = document.createElement('canvas'); c.width = c.height = w; const g = c.getContext('2d'), I = g.createImageData(w, w), T = InkArt.tile(), Q = InkArt.tile(1); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const n = Q[(y & 255) * 256 + (x & 255)], m = T[(y & 255) * 256 + (x & 255)], z = r(), v = m * 0.62 + n * 0.38, q = Math.max(0, Math.min(1, (v - 0.27) / 0.16)); I.data[(y * w + x) * 4 + 3] = 255 * Math.round((0.70 + 0.28 * q - (z < 0.012 ? 0.4 : z * 0.05)) * 12) / 12; } g.putImageData(I, 0, 0); out.baski = c.toDataURL('image/webp', 0.6); }
  // çizgi: iki yandan incelen, ortası süslü
  { const w = 440 * 2, h = 18 * 2, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.scale(2, 2); g.fillStyle = '#261811'; const cx = 220, cy = 9; g.fillRect(0, cy - 3.2, 182, 2.4); g.fillRect(0, cy + 1.6, 182, 0.9); g.fillRect(258, cy - 3.2, 182, 2.4); g.fillRect(258, cy + 1.6, 182, 0.9); const D = (x, a) => { g.beginPath(); g.moveTo(x - a * 1.5, cy); g.lineTo(x, cy - a); g.lineTo(x + a * 1.5, cy); g.lineTo(x, cy + a); g.fill(); }; D(cx, 6.4); D(cx - 19, 3.8); D(cx + 19, 3.8); D(cx - 32, 2.2); D(cx + 32, 2.2); out.cizgi = c.toDataURL('image/webp', 0.9); }
  return out;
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
  if (KIND === 'yuz') (await p.evaluate(faces)).forEach((u, i, L) => save('yuz-' + (i === L.length - 1 ? 'yok' : i), u)); else if (KIND === 'ilan') { const o = await p.evaluate(wanted); for (const k in o) save(k, o[k]); } else if (KIND === 'kagit') { const o = await p.evaluate(papers); for (const k in o) if (!ONLY.length || ONLY.includes(k)) save(k, o[k]); } else {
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
