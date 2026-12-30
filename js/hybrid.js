'use strict';
/* ==========================================================
   FRONTIER'S END — melez çizim (varsayılan grafik)
   Düz 2D bakış korunur; dünya iki kat piksel yoğunluğuyla çizilir ve her piksel iki tuvale yazılır:
     renk (FC) ve geometri (FG: kırmızı = yükseklik×3, yeşil/mavi = yüzey normali; 255/255 gece yanan cam,
     254/255 hep yanan ateş). Statik dünya (zemin, nesneler, iç mekânlar) 256 pikselik parçalarda bir kez
     pişirilir; bina cepheleri ve çatıları bina başına ayrı tuvaldedir (içeri girince soluklaşır).
   Son geçiş WebGL'dedir: yükseklik haritasında güneşe doğru yürünerek gölge, köşelerde ortam gölgesi,
   duvarda duran nokta ışıklar (fener, pencere, iç mekân), pencerelerden içeri vuran güneş, gece yanan
   camlar, parlama ve Bayer dither ile piksel kademesi. Ardından bugünkü 2D üst katmanlar çizilir.
   WebGL yoksa ya da Ayarlar > Grafik > Klasik seçiliyse oyun eski 2D çizimle sürer.
   ========================================================== */
const HY = (() => {
  const S = 2;                 // dünya pikseli başına tuval pikseli
  const HC = 256, HB = HC * S; // pişirme parçası (dünya px) ve tampon boyu
  const UP = [0, 0, 1], SOUTH = [0, 1, 0], ROOFN = [0, 0.4, 0.9];
  const E_WIN = 1, E_FIRE = 2;

  /* ---------------- renk yardımcıları ---------------- */
  const CC = new Map();
  const rgb = (h) => {
    let c = CC.get(h);
    if (!c) {
      if (h[0] === 'r') { const m = h.match(/[\d.]+/g); c = [m[0] / 255, m[1] / 255, m[2] / 255]; }
      else { let x = h.slice(1); if (x.length === 3) x = x[0] + x[0] + x[1] + x[1] + x[2] + x[2]; const n = parseInt(x, 16); c = [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
      CC.set(h, c);
    }
    return c;
  };
  const sh = (c, k) => k < 0 ? [c[0] * (1 + k), c[1] * (1 + k), c[2] * (1 + k)] : [c[0] + (1 - c[0]) * k, c[1] + (1 - c[1]) * k, c[2] + (1 - c[2]) * k];
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  /* Geçici renk (shT, mixT): piksel başına çağrılan sh/mix her seferinde yeni dizi açıyor, yürürken pişirme saniyede
     onlarca MB çöp üretip sık çöp toplama duraklamasına yol açıyordu. Sonuç 64 dizilik halkaya yazılır; put ya da
     çağıran onu hemen okur (piksel başına en çok birkaç ara renk). Saklanacak renk (sprite parçası, döngü boyu sabit)
     için sh/mix kullanılır. */
  const TMP = []; for (let i = 0; i < 64; i++) TMP.push([0.5, 0.5, 0.5]);
  let tmpI = 0;
  const shT = (c, k) => {
    const o = TMP[tmpI = (tmpI + 1) & 63];
    if (k < 0) { o[0] = c[0] * (1 + k); o[1] = c[1] * (1 + k); o[2] = c[2] * (1 + k); }
    else { o[0] = c[0] + (1 - c[0]) * k; o[1] = c[1] + (1 - c[1]) * k; o[2] = c[2] + (1 - c[2]) * k; }
    return o;
  };
  const mixT = (a, b, t) => { const o = TMP[tmpI = (tmpI + 1) & 63]; o[0] = a[0] + (b[0] - a[0]) * t; o[1] = a[1] + (b[1] - a[1]) * t; o[2] = a[2] + (b[2] - a[2]) * t; return o; };
  // put'a verilen geçici normal ve 2D'den okunan piksel rengi (put değerleri hemen kopyalar)
  const NT = [0.5, 0.5, 0.5], SC = [0.5, 0.5, 0.5];
  const hex = (c) => '#' + c.map(v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');
  const hs = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;

  /* ---------------- raster hedefi ----------------
     TG: { c, g (Uint8ClampedArray RGBA), w, h, ox, oy (dünya kökeni), o: üst katman {c, g} ya da null }
     LAYER: 0 alt, 1 üst, 2 kendiliğinden (yükseklik > 6 üst katmana) */
  let TG = null, LAYER = 0;
  const bx = (wx) => Math.round((wx - TG.ox) * S), by = (wy) => Math.round((wy - TG.oy) * S);
  const wyOf = (y) => TG.oy + (y + 0.5) / S, wxOf = (x) => TG.ox + (x + 0.5) / S;
  function put(x, y, c, h, n, em) {
    if (x < 0 || y < 0 || x >= TG.w || y >= TG.h) return;
    const over = TG.o && (LAYER === 1 || (LAYER === 2 && h > 6));
    const tc = over ? TG.o.c : TG.c, tg = over ? TG.o.g : TG.g, i = (y * TG.w + x) * 4;
    tc[i] = c[0] * 255; tc[i + 1] = c[1] * 255; tc[i + 2] = c[2] * 255; tc[i + 3] = 255;
    tg[i] = h * 3; tg[i + 3] = 255;
    if (em) { tg[i + 1] = em === E_WIN ? 255 : 254; tg[i + 2] = 255; }
    else { tg[i + 1] = (n[0] * 0.5 + 0.5) * 249; tg[i + 2] = (n[1] * 0.5 + 0.5) * 249; }
  }
  function rect(x0, y0, w, h, c, ht, n = UP, em = 0) {
    // hedefin dışına düşen pikseller hiç hesaplanmaz (put onları zaten atar): parça sınırına taşan bina yarı yarıya ucuzlar
    const ya = y0 < 0 ? y0 + Math.ceil(-y0) : y0, yb = Math.min(y0 + h, TG.h), xa = x0 < 0 ? x0 + Math.ceil(-x0) : x0, xb = Math.min(x0 + w, TG.w);
    for (let y = ya; y < yb; y++) for (let x = xa; x < xb; x++) {
      const cc = typeof c === 'function' ? c(x, y) : c;
      if (!cc) continue;
      put(x, y, cc, typeof ht === 'function' ? ht(x, y) : ht, n, typeof em === 'function' ? em(x, y) : em);
    }
  }
  const facadeH = (baseW) => (x, y) => Math.max(0, baseW - wyOf(y));     // dikey yüz: tabandan yukarı yükselir
  // 2D çizimi geçici tuvale iki kat ölçekte çizip keskin kenarlı piksellere çevirir; step verilirse satır satır adım verir
  // geçici tuval boyuta göre yeniden kullanılır (kaktüs, mezar, mobilya... her nesnede yeni tuval açılıp çöpe gitmesin);
  // reset() pikselleri ve çizim durumunu (dönüşüm, stiller, yol) yeni açılmış tuvaldeki gibi sıfırlar
  const SCV = new Map();
  function* stampSteps(draw, ox, oy, w, h, hFn, n, filter, step, emFn) {
    const cw = Math.ceil(w * S), chh = Math.ceil(h * S), key = cw * 8192 + chh, free = SCV.get(key);
    let cv = free && free.pop(), g;
    if (cv) { g = cv.getContext('2d', { willReadFrequently: true }); g.reset(); }
    else { cv = makeCanvas(cw, chh); g = cv.getContext('2d', { willReadFrequently: true }); }
    g.scale(S, S); g.translate(-ox, -oy); draw(g);
    const d = g.getImageData(0, 0, cw, chh).data, x0 = bx(ox), y0 = by(oy);
    if (g.reset) { let L = SCV.get(key); if (!L) SCV.set(key, L = []); if (L.length < 2) L.push(cv); }
    for (let y = 0; y < chh; y++) {
      for (let x = 0; x < cw; x++) {
        const k = (y * cw + x) * 4; if (d[k + 3] < 150) continue;
        SC[0] = d[k] / 255; SC[1] = d[k + 1] / 255; SC[2] = d[k + 2] / 255; if (filter && !filter(SC)) continue;
        put(x0 + x, y0 + y, SC, hFn(x0 + x, y0 + y), typeof n === 'function' ? n(x0 + x, y0 + y) : n, emFn ? emFn(SC, x0 + x, y0 + y) : 0);
      }
      if (step) yield* step();
    }
  }
  function stamp(draw, ox, oy, w, h, hFn, n, filter, emFn) { for (const _ of stampSteps(draw, ox, oy, w, h, hFn, n, filter, null, emFn)); }
  function signText(txt, x0, y0, w, h, bg, fg, baseW) {
    rect(x0, y0, w, h, (x, y) => (x === x0 || x === x0 + w - 1 || y === y0 || y === y0 + h - 1) ? shT(bg, -0.45) : bg, facadeH(baseW), SOUTH);
    const fc = signText.c || (signText.c = makeCanvas(256, 32)), c = fc.getContext('2d', { willReadFrequently: true });
    c.clearRect(0, 0, 256, 32); c.font = 'bold 12px monospace'; c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillStyle = '#fff';
    for (let px = 12; px > 6 && c.measureText(txt).width > w - 4; px--) c.font = `bold ${px}px monospace`;   // uzun dükkân adı levhaya sığana dek küçülür
    c.fillText(txt, 128, 16);
    const d = c.getImageData(0, 0, 256, 32).data, tw = c.measureText(txt).width, sx0 = Math.round(128 - tw / 2), ox = x0 + Math.round((w - tw) / 2), oy = y0 + Math.round(h / 2) - 16;
    for (let y = 0; y < 32; y++) for (let x = Math.max(0, sx0 - 1); x < Math.min(256, sx0 + tw + 1); x++) if (d[(y * 256 + x) * 4 + 3] > 120) {
      const X = ox + x - sx0, Y = oy + y; if (X < x0 + 1 || X >= x0 + w - 1 || Y < y0 + 1 || Y >= y0 + h - 1 || X < 0 || Y < 0 || X >= TG.w || Y >= TG.h) continue;
      const i = (Y * TG.w + X) * 4, tc = TG.c; tc[i] = fg[0] * 255; tc[i + 1] = fg[1] * 255; tc[i + 2] = fg[2] * 255;
    }
  }

  /* Pişirme adım adım: bir adım World.STEP'i (~0.75 ms) geçince sıra kareye döner (144 Hz'de bir kare ~7 ms). Dönüşte
     çizim hedefi yeniden kurulur, araya giren eşzamanlı pişirme (görünür parça, bina örtüsü) onu değiştirmiş olabilir. */
  function pacer(tg) {
    let t0 = performance.now();
    return function* (force) {
      if (!force && performance.now() - t0 < World.STEP) return;
      yield 0; if (tg) { TG = tg; LAYER = 0; } t0 = performance.now();
    };
  }
  /* Büyük ara tamponlar havuzu: parça pişirme başına ~5 MB, bina örtüsü başına 1-3 MB dizi açılıp atılınca yürürken
     sık büyük çöp toplama olur. Pişirme bitince tampon havuza döner (putImageData veriyi kopyalar), sonraki pişirme onu
     kullanır; yarıda bırakılan pişirmenin tamponu çöpe gider. Aynı boyuttan en çok 4, toplam en çok 48 MB tutulur. */
  const POOL = new Map();
  let poolBytes = 0;
  const CVP = [];   // parça pişirmenin geçici 2D tuvalleri
  function take(C, n, zero) {
    const L = POOL.get(C.name + n), a = L && L.pop();
    if (!a) return new C(n);
    poolBytes -= a.byteLength;
    if (zero) a.fill(0);
    return a;
  }
  function give(a) {
    const k = a.constructor.name + a.length;
    let L = POOL.get(k); if (!L) POOL.set(k, L = []);
    if (L.length >= 4 || poolBytes + a.byteLength > 48e6) return;
    L.push(a); poolBytes += a.byteLength;
  }
  // büyük dikdörtgen 8 satırlık şeritler hâlinde: sonuç aynı, şeritlerin arasına adım girer (geniş cephede 16 satır birkaç ms)
  function* bands(x0, y0, w, h, c, ht, n, step) {
    for (let y = y0; y < y0 + h; y += 8) { rect(x0, y, w, Math.min(8, y0 + h - y), c, ht, n); yield* step(); }
  }

  /* ---------------- zemin (parça) ---------------- */
  function* ground(W, ox, oy, base, wout) {
    // groundPixels her pikseli yazar: havuzdan gelen tamponun sıfırlanması gerekmez
    const M = 16, ww = HC + 2 * M, img = take(Uint8ClampedArray, ww * ww * 4), cls = take(Int16Array, ww * ww), rel = take(Float32Array, ww * ww * 3);
    // rel: kabartma (yüzey normali ve yükseklik; uçurum yüzü, yayla, yamaç, teras) ışık geçişine gider
    yield* W.groundPixels(ox - M, oy - M, ww, ww, img, cls, rel, wout);
    const at = (x, y) => (Math.max(0, Math.min(ww - 1, y)) * ww + Math.max(0, Math.min(ww - 1, x))), step = pacer(null);
    for (let y = 0; y < HB; y++) {
      for (let x = 0; x < HB; x++) {
        const gx = M + x / S, gy = M + y / S, sx = Math.floor(gx), sy = Math.floor(gy), qx = (x & 1), qy = (y & 1);
        const p = at(sx, sy), A = at(sx, sy - 1), Bq = at(sx + 1, sy), Cq = at(sx - 1, sy), D = at(sx, sy + 1);
        let src = p;
        // EPX (Scale2x): sınıf eşitliğine göre köşe pikseli komşudan → merdiven kenarlar yumuşar
        if (!qx && !qy && cls[Cq] === cls[A] && cls[Cq] !== cls[D] && cls[A] !== cls[Bq]) src = A;
        else if (qx && !qy && cls[A] === cls[Bq] && cls[A] !== cls[Cq] && cls[Bq] !== cls[D]) src = Bq;
        else if (!qx && qy && cls[D] === cls[Cq] && cls[D] !== cls[Bq] && cls[Cq] !== cls[A]) src = Cq;
        else if (qx && qy && cls[Bq] === cls[D] && cls[Bq] !== cls[A] && cls[D] !== cls[Cq]) src = D;
        const t = cls[src];
        let r = img[src * 4], g = img[src * 4 + 1], b = img[src * 4 + 2];
        const wx = ox + x / S, wy = oy + y / S, n = hs(Math.round(wx * 2), Math.round(wy * 2), 5);
        let k = 0;
        if (t === T.GRASS || t === T.FOREST) {
          const bl = hs(Math.floor(wx * 2), Math.floor(wy * 2 / 3), 11);
          if (bl > 0.82) k = 0.12; else if (bl < 0.16) k = -0.14;
          if (n > 0.985) k = 0.25;
        } else if (t === T.TOWN || t === T.ROAD || t === T.DRY || t === T.DESERT || t === T.SAND || t === T.GRAVEL) {
          if (n > 0.97) k = 0.16; else if (n < 0.03) k = -0.2;
          const pb = hs(Math.floor(wx / 1.5), Math.floor(wy / 1.5), 7);
          if (pb > 0.992) k = -0.25; else if (pb > 0.985) k = 0.22;
          if (t === T.ROAD && hs(Math.floor(wx / 6), Math.floor(wy / 3), 9) > 0.8 && n > 0.5) k -= 0.06;
        } else if (t === T.PLANK) {
          const pl = Math.floor(wx / 5), u = wx - pl * 5, sv = Math.floor(wy + hs(pl, 0, 3) * 16), seam = (sv & 15) === 15;
          const c = shT(rgb('#7a5a3a'), (hs(pl, sv >> 4, 4) - 0.5) * 0.18); r = c[0] * 255; g = c[1] * 255; b = c[2] * 255;
          if (u < 0.5) k = -0.42; else if (seam) k = -0.35;
          else if (Math.abs(u - 1) < 0.3 && ((Math.floor(wy * 2) % 32) === 3)) k = -0.3;
          else if (hs(Math.floor(wx * 2), Math.floor(wy / 2), 12) > 0.8) k = 0.07;
        } else if (t !== T.WATER && t !== T.DEEP) { if (n > 0.975) k = 0.1; else if (n < 0.025) k = -0.12; }
        // çimen kenarı: toprağa taşan ot uçları
        if (t !== T.GRASS && t !== T.PLANK && t !== T.WATER && t !== T.DEEP) { const gi = at(Math.floor(gx), Math.floor(gy - 1)); if (cls[gi] === T.GRASS && n > 0.45) { r = r * 0.15 + img[gi * 4] * 0.85; g = g * 0.15 + img[gi * 4 + 1] * 0.85; b = b * 0.15 + img[gi * 4 + 2] * 0.85; } }
        if (k < 0) { r *= 1 + k; g *= 1 + k; b *= 1 + k; } else if (k > 0) { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; }
        const i = (y * HB + x) * 4;
        base.c[i] = r; base.c[i + 1] = g; base.c[i + 2] = b; base.c[i + 3] = 255;
        const ri = src * 3;
        base.g[i] = rel[ri + 2] * 3; base.g[i + 1] = (rel[ri] * 0.5 + 0.5) * 249; base.g[i + 2] = (rel[ri + 1] * 0.5 + 0.5) * 249; base.g[i + 3] = 255;
      }
      yield* step();
    }
    give(img); give(cls); give(rel);
  }

  /* ---------------- ağaçlar ve nesneler ---------------- */
  const AUT = typeof AUTUMN_PAL !== 'undefined' ? AUTUMN_PAL : [['#7a3416', '#a84e1c', '#d07a2a']];
  const SNOW = rgb('#eef2f6');
  // yaprak taç: kümelenmiş tümsekler (Spr.canopyPx, Klasik'le ortak: 5 ton, tümsek gölgesi, dış hat, yaprak dokusu);
  // cy taç merkezi (ekran), baseY ağacın dibi: yükseklik ve normal ışık geçişine
  function canopy(x, cy, baseY, r, cols, h, snowy, lumps = 6) {
    const C = Spr.canopyPx(r, cols, h, lumps, S, snowy), n = C.n, x0 = bx(x) - C.half, y0 = by(cy) - C.half, col = [0, 0, 0];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i; if (!C.c[k * 4 + 3]) continue;
      const nx = C.nx[k], ny = C.ny[k], nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)), l = Math.hypot(nx, ny, nz * 1.3) || 1;
      NT[0] = nx / l; NT[1] = ny / l; NT[2] = nz * 1.3 / l;
      col[0] = C.c[k * 4] / 255; col[1] = C.c[k * 4 + 1] / 255; col[2] = C.c[k * 4 + 2] / 255;
      put(x0 + i, y0 + j, col, Math.max(7, baseY - wyOf(y0 + j)) + C.z[k] * 0.4, NT, 0);
    }
  }
  function trunk(x, y0w, y1w, w, col) {
    const c = rgb(col);
    rect(bx(x - w / 2), by(y0w), Math.max(2, Math.round(w * S)), by(y1w) - by(y0w), (xx) => xx === bx(x - w / 2) ? shT(c, 0.18) : (xx - bx(x - w / 2)) % 3 === 2 ? shT(c, -0.2) : c, facadeH(y1w), SOUTH);
  }
  function pine(x, cy, baseY, r, cols, h, snowy) {
    for (let layer = 0; layer < 3; layer++) {
      const rr = r * (1 - layer * 0.28), ly = cy - layer * 2.2, col = rgb(cols[layer]);
      for (let yy = by(ly - rr); yy <= by(ly + rr); yy++) for (let xx = bx(x - rr); xx <= bx(x + rr); xx++) {
        const dx = wxOf(xx) - x, dy = (wyOf(yy) - ly) / 0.92, a = Math.atan2(dy, dx) - (h * 3 + layer);
        const m = 0.5 + 0.5 * Math.cos(a * 9);                    // dokuz uçlu yıldız
        const R = rr * (0.62 + 0.38 * m), d = Math.hypot(dx, dy) / R;
        if (d > 1) continue;
        const nz = Math.sqrt(1 - d * d * 0.8), lit = -dx / rr * 0.5 - dy / rr * 0.6 + nz * 0.3;
        let c = lit > 0.35 ? shT(col, 0.14) : lit < -0.3 ? shT(col, -0.2) : col;
        if (hs(xx, yy, 33) > 0.9) c = shT(c, -0.15);
        if (snowy && (dy < -rr * 0.15 || lit > 0.2) && hs(xx >> 1, yy >> 1, 4 + layer) > 0.3) c = lit > 0.35 ? SNOW : shT(SNOW, -0.12);
        NT[0] = dx / rr * 0.7; NT[1] = dy / rr * 0.7; NT[2] = nz;
        put(xx, yy, c, Math.max(7, baseY - wyOf(yy)) + nz * 3 + layer * 2, NT, 0);
      }
    }
  }
  // elle çizilen nesneler; true dönmezse 2D çizimi keskinleştirilerek kullanılır
  function object(o, x, y, hh, W, tx, ty) {
    const P = bx, Q = by, season = W.season, snowy = season === 3 && W.snowyTile(tx, ty);
    switch (o) {
      case O.PINE: case O.SNOWPINE: {
        const r = 7 + hh * 3.5; LAYER = 2;
        trunk(x, y - 5, y + 3, 2.4, '#4a3322');
        pine(x, y - 7, y + 3, r, ['#20361f', '#2c4a28', '#3a5d33'], hh, o === O.SNOWPINE || snowy);
        return true;
      }
      case O.OAK: case O.APPLE: case O.BIRCH: {
        const birch = o === O.BIRCH, r = birch ? 6 + hh * 3 : 8 + hh * 3.5; LAYER = 2;
        trunk(x, y - 6, y + 3, birch ? 2.4 : 3.2, birch ? '#e8e4d8' : '#4e3826');
        if (W.bareTree(tx, ty)) return false;
        let cs = birch ? ['#4a6a2a', '#5e8436', '#7a9e48'] : season === 1 ? ['#2e4a1e', '#3c5c26', '#4f7030'] : ['#314d22', '#3f6129', '#557a35'];
        if (season === 2) cs = birch ? ['#b8902a', '#d8b040', '#f0d060'] : AUT[Math.floor(hh * AUT.length)];
        canopy(x, y - 8, y + 3, r, cs, hh, snowy, birch ? 5 : 6);
        if (o === O.APPLE && season !== 3) for (let k = 0; k < 7; k++) { const a = k * 1.9 + hh * 7; rect(P(x + Math.cos(a) * r * 0.55) - 1, Q(y - 8 + Math.sin(a) * r * 0.5) - 1, 3, 3, (xx, yy) => (xx + yy) % 3 ? rgb('#c0302a') : rgb('#e85a4a'), 16, UP); }
        return true;
      }
      case O.CYPRESS: {
        const r = 8 + hh * 3; LAYER = 2;
        trunk(x, y - 6, y + 1, 3.4, '#5a4a3a');
        canopy(x, y - 8, y + 2, r, ['#2e3a22', '#3a4a2a', '#4d5e36'], hh, snowy, 7);
        return true;
      }
      case O.SEQUOIA: {
        LAYER = 2;
        trunk(x, y - 16, y + 2, 14, '#7a4028');
        canopy(x, y - 26, y + 6, 30, ['#1f3a1c', '#2a4a24', '#3a5e30'], hh, snowy, 9);
        return true;
      }
      case O.BUSH: {
        LAYER = 0;
        const c = season === 2 ? (hh > 0.5 ? ['#7a4a1e', '#9a6026', '#b87a30'] : ['#6a5a26', '#8a7230', '#a88a3a']) : season === 3 ? ['#4a4a36', '#5a5a42', '#6a6a50'] : hh > 0.5 ? ['#3a5a26', '#4a6e30', '#5e8440'] : ['#40562a', '#506a34', '#688246'];
        canopy(x, y - 1, y + 3, 5.2, c, hh, snowy, 5);
        return true;
      }
      case O.LAMP: {
        LAYER = 0; rect(P(x - 1), Q(y - 10), 4, Q(y + 2) - Q(y - 10), (xx) => xx === P(x - 1) ? rgb('#4a4440') : rgb('#1e1a18'), facadeH(y + 2), SOUTH);
        LAYER = 1;
        rect(P(x - 3), Q(y - 17), 12, 16, (xx, yy) => { const u = xx - P(x - 3), v = yy - Q(y - 17); if (v < 3 || v > 13 || u < 2 || u > 9) return rgb('#1e1a18'); return mixT(rgb('#e8e0c0'), rgb('#9aa8a8'), v / 14); }, facadeH(y + 2), SOUTH, (xx, yy) => { const u = xx - P(x - 3), v = yy - Q(y - 17); return v >= 3 && v <= 13 && u >= 2 && u <= 9 ? E_WIN : 0; });
        rect(P(x - 3.5), Q(y - 18), 14, 2, rgb('#2a2622'), 21, UP);
        return true;
      }
      case O.ELAMP: {
        // elektrikli sokak lambası: döküm ayak, ince direk, tepede gece ışıyan süt camı küre. Yüksekliği 21'de kalır:
        // ışığın gölge denetimi 22'den alçak engeli saymaz, küre kendi ışığını kesmesin
        const post = (xx) => xx === P(x - 1) ? rgb('#46524a') : rgb('#1c241f'), fh = facadeH(y + 2), hc = (xx, yy) => Math.min(21, fh(xx, yy));
        LAYER = 0; rect(P(x - 1), Q(y - 10), 4, Q(y + 2) - Q(y - 10), post, fh, SOUTH);
        rect(P(x - 2), Q(y - 1), 8, Q(y + 2) - Q(y - 1), rgb('#1c241f'), fh, SOUTH);
        LAYER = 1; rect(P(x - 1), Q(y - 20), 4, Q(y - 10) - Q(y - 20), post, hc, SOUTH);
        const gx = P(x), gy = Q(y - 22.4), R = 5.6, inG = (xx, yy) => Math.hypot(xx + 0.5 - gx, yy + 0.5 - gy) <= R;
        rect(gx - 6, gy - 6, 12, 12, (xx, yy) => inG(xx, yy) ? mixT(rgb('#fffcf2'), rgb('#c4c8c8'), (yy - gy + R) / (R * 2)) : null, hc, SOUTH, (xx, yy) => inG(xx, yy) ? E_WIN : 0);
        return true;
      }
      case O.UPOLE: {
        // elektrik direği (2D çizimin aynısı); yüksekliği 21'de kalır: lambaların ışığını kesip merdiven gölge düşürmesin
        const fh = facadeH(y + 2), hc = (xx, yy) => Math.min(21, fh(xx, yy)), wood = (xx) => xx === P(x - 1) ? rgb('#6a5038') : rgb('#4a3828');
        LAYER = 0; rect(P(x - 1), Q(y - 6), 4, Q(y + 2) - Q(y - 6), wood, fh, SOUTH);
        LAYER = 1; rect(P(x - 1), Q(y - 31), 4, Q(y - 6) - Q(y - 31), wood, hc, SOUTH);
        rect(P(x - 6), Q(y - 27), 24, 3, (xx, yy) => yy === Q(y - 27) ? rgb('#6e5440') : rgb('#4e3a2a'), hc, SOUTH);
        for (const dx of [-5.2, 3.8]) rect(P(x + dx), Q(y - 28.6), 3, 3, rgb('#86a898'), hc, SOUTH);
        return true;
      }
      case O.REFINERY: {
        // rafineri: her parça kendi taban çizgisinden yükselir (2D çizimin aynısı, parça parça keskinleştirilir)
        for (const [part, b] of REF_PARTS) {
          const hF = (xx, yy) => Math.max(0, Math.min(60, y + b - wyOf(yy)));
          LAYER = 2; stamp((g) => Spr.refinery(g, x, y, part, hh), x - 30, y - 64, 60, 80, hF, (xx, yy) => (hF(xx, yy) > 2 ? SOUTH : UP));
        }
        LAYER = 0;
        return true;
      }
      case O.HITCH: {
        LAYER = 0;
        for (const px of [x - 8, x + 6.5]) rect(P(px), Q(y - 6), 3, Q(y + 2) - Q(y - 6), (xx) => xx === P(px) ? rgb('#7a5838') : rgb('#4a3220'), facadeH(y + 2), SOUTH);
        rect(P(x - 8), Q(y - 7), P(x + 8) - P(x - 8), 3, (xx, yy) => yy === Q(y - 7) ? rgb('#9a7650') : rgb('#6a4a2e'), 8, SOUTH);
        return true;
      }
      case O.TROUGH: {
        LAYER = 0;
        rect(P(x - 10), Q(y - 4), 40, 8, (xx, yy) => { const u = xx - P(x - 10), v = yy - Q(y - 4); if (u < 3 || u > 36 || v < 2) return rgb('#7a5636'); const w = mixT(rgb('#4a7a8a'), rgb('#2a4a5a'), v / 8); return (u + v * 3) % 11 === 0 ? shT(w, 0.4) : w; }, 5, UP);
        rect(P(x - 10), Q(y), 40, 6, (xx) => (xx - P(x - 10)) % 8 === 7 ? rgb('#4a3220') : rgb('#6a4a2e'), facadeH(y + 3), SOUTH);
        return true;
      }
      case O.BENCH: {
        LAYER = 0;
        rect(P(x - 8), Q(y - 6), 32, 4, (xx, yy) => yy === Q(y - 6) ? rgb('#7a5838') : rgb('#5a3e26'), facadeH(y), SOUTH);
        rect(P(x - 8), Q(y - 3), 32, 6, (xx, yy) => (yy - Q(y - 3)) % 3 === 2 ? rgb('#5a3e26') : rgb('#8a6640'), 4, UP);
        rect(P(x - 7), Q(y), 3, 4, rgb('#3a2818'), facadeH(y + 2), SOUTH); rect(P(x + 6), Q(y), 3, 4, rgb('#3a2818'), facadeH(y + 2), SOUTH);
        return true;
      }
      case O.CRATE: {
        LAYER = 0;
        rect(P(x - 5), Q(y - 6), 20, 6, (xx, yy) => { const u = xx - P(x - 5), v = yy - Q(y - 6); return u < 2 || u > 17 || v < 1 ? rgb('#7a5a34') : (u + v) % 9 === 0 ? rgb('#7a5a34') : rgb('#b08a56'); }, 8, UP);
        rect(P(x - 5), Q(y), 20, 8, (xx, yy) => { const u = xx - P(x - 5), v = yy - Q(y); return u < 2 || u > 17 || v > 6 || Math.abs(u - v * 2.4) < 1.5 ? rgb('#5a4226') : rgb('#8a6a40'); }, facadeH(y + 4), SOUTH);
        return true;
      }
      case O.BARREL: {
        LAYER = 0;
        for (let yy = -4; yy <= 4; yy++) for (let xx = -8; xx <= 8; xx++) { const d = Math.hypot(xx / 8, yy / 4); if (d > 1) continue; put(P(x) + xx, Q(y - 6) + yy, d > 0.8 ? rgb('#5a3a20') : d > 0.5 ? rgb('#946640') : rgb('#7a5230'), 10, UP, 0); }
        rect(P(x - 4), Q(y - 6), 16, Q(y + 3) - Q(y - 6), (xx, yy) => { const v = yy - Q(y - 6), u = xx - P(x - 4); if (v === 6 || v === 7 || v === 14 || v === 15) return rgb('#3e3e40'); return u < 3 ? rgb('#8a5e36') : u > 12 ? rgb('#5a3a20') : u % 4 === 0 ? rgb('#6a4628') : rgb('#7a5230'); }, facadeH(y + 3), SOUTH);
        return true;
      }
      case O.WELL: {
        LAYER = 0;
        for (let yy = -14; yy <= 14; yy++) for (let xx = -14; xx <= 14; xx++) { const r = Math.hypot(xx, yy * 1.05); if (r > 13.5) continue; const c = r > 9 ? (hs(Math.floor(Math.atan2(yy, xx) * 4), Math.floor(r / 3), 2) > 0.5 ? rgb('#8a847a') : rgb('#6e6860')) : r > 7.5 ? rgb('#4a4640') : mixT(rgb('#2e4450'), rgb('#101a20'), r / 8); put(P(x) + xx, Q(y) + yy, c, r > 7.5 ? 6 : 1, UP, 0); }
        LAYER = 1;
        for (const px of [x - 6, x + 4.5]) rect(P(px), Q(y - 14), 3, Q(y - 1) - Q(y - 14), rgb('#5a3e26'), facadeH(y + 11), SOUTH);
        for (let k = 0; k < 16; k++) { const half = Math.round(k * 18 / 16); rect(P(x) - half, Q(y - 20) + k, half * 2, 1, (xx) => (xx + k) % 5 === 0 ? rgb('#4a2a18') : xx < P(x) ? rgb('#7a4428') : rgb('#5a3420'), 20 - k * 0.3, [0, 0.4, 0.9]); }
        return true;
      }
      case O.GASPUMP: LAYER = 0; rect(P(x - 3), Q(y - 14), 12, 32, rgb('#b23226'), facadeH(y + 2), SOUTH); return true;
      case O.PUMP: {
        LAYER = 0;
        rect(P(x - 2), Q(y - 8), 8, 20, (xx) => xx - P(x - 2) < 2 ? rgb('#6a7078') : rgb('#3a4048'), facadeH(y + 2), SOUTH);
        rect(P(x + 2), Q(y - 6), 8, 3, rgb('#3a4048'), 8, SOUTH);
        for (let k = 0; k < 8; k++) put(P(x - 2) - k, Q(y - 8) - Math.round(k * 0.75), rgb('#2a2e34'), 11, UP, 0);
        return true;
      }
      case O.BOARD: {
        LAYER = 2;
        for (const px of [x - 5, x + 3.6]) rect(P(px), Q(y - 10), 3, Q(y + 2) - Q(y - 10), rgb('#4a3422'), facadeH(y + 2), SOUTH);
        rect(P(x - 6), Q(y - 17), 24, 18, (xx, yy) => { const u = xx - P(x - 6), v = yy - Q(y - 17); if (u < 1 || u > 22 || v < 1 || v > 16) return rgb('#4a3020'); if (u > 2 && u < 10 && v > 2 && v < 12) return (v % 2 && u > 3 && u < 9) ? rgb('#8a8070') : rgb('#e8dcc0'); if (u > 11 && u < 20 && v > 4 && v < 15) return (v % 2 && u > 12 && u < 19) ? rgb('#8a8070') : rgb('#d8ccb0'); return rgb('#6a4a2e'); }, facadeH(y + 2), SOUTH);
        return true;
      }
      case O.FENCEH: {
        LAYER = 0;
        rect(P(x - 1), Q(y - 5), 4, Q(y + 1.5) - Q(y - 5), (xx) => xx === P(x - 1) ? rgb('#7a5838') : rgb('#4a3220'), facadeH(y + 1.5), SOUTH);
        for (const [ry, c] of [[y - 3.6, '#8a6a46'], [y - 0.6, '#6a4a2e']]) rect(P(x - 8), Q(ry), P(x + 8) - P(x - 8), 3, (xx, yy) => yy === Q(ry) ? shT(rgb(c), 0.2) : rgb(c), facadeH(y + 1.5), SOUTH);
        return true;
      }
      case O.FENCEV: {
        LAYER = 0;
        for (const [rx, c] of [[x - 1.5, '#8a6a46'], [x + 1, '#6a4a2e']]) rect(P(rx), Q(y - 8), 3, P(16), rgb(c), 3, UP);
        rect(P(x - 1.5), Q(y - 4), 5, 9, (xx) => xx === P(x - 1.5) ? rgb('#7a5838') : rgb('#4a3220'), facadeH(y + 1), SOUTH);
        return true;
      }
      case O.ROCK: case O.BOULDER: {
        LAYER = 0;
        const r = o === O.ROCK ? 2.5 + hh * 2 : 6 + hh * 3, ry = r * 0.8, cy = y - (o === O.BOULDER ? 1 : 0), base = rgb(o === O.ROCK ? '#8a8278' : '#77706a');
        for (let yy = by(cy - ry); yy <= by(cy + ry); yy++) for (let xx = bx(x - r); xx <= bx(x + r); xx++) {
          const dx = (wxOf(xx) - x) / r, dy = (wyOf(yy) - cy) / ry, a = Math.atan2(dy, dx), wob = 1 + 0.12 * Math.sin(a * 5 + hh * 9), d = Math.hypot(dx, dy) / wob;
          if (d > 1) continue;
          const nz = Math.sqrt(1 - d * d), facet = Math.floor((a + Math.PI) / (TAU / 7));
          let c = shT(base, (hs(facet, Math.floor(d * 2), 3) - 0.5) * 0.2 + (-dx * 0.25 - dy * 0.3 + nz * 0.1));
          if (hs(xx, yy, 8) > 0.93) c = shT(c, -0.18);
          if (snowy && dy < -0.1) c = SNOW;
          NT[0] = dx * 0.8; NT[1] = dy * 0.8; NT[2] = nz;
          put(xx, yy, c, nz * r * 1.1, NT, 0);
        }
        return true;
      }
      case O.TUFT: {
        LAYER = 0; if (snowy) return true;
        const gc = season === 2 ? ['#6e5020', '#a88a40'] : season === 3 ? ['#504632', '#7a6a4a'] : ['#3e5a24', '#8aa850'];
        for (let k = 0; k < 7; k++) { const sx = P(x - 3) + k * 2, len = 3 + Math.round(hs(k, x, 3) * 3); for (let v = 0; v < len; v++) put(sx + (v > 2 ? (k % 2 ? 1 : -1) : 0), Q(y + 2) - v, v === len - 1 ? rgb(gc[1]) : rgb(gc[0]), v * 0.5, UP, 0); }
        return true;
      }
    }
    return false;
  }
  // 2D nesne çizimi yedek: alt (g) ve üst (o) katmanlar ayrı ayrı keskinleştirilir
  function objectFallback(o, x, y, hh, W) {
    const ox = x - 48, oy = y - 70, w = 96, h = 86, base = y + 3;
    const hF = (xx, yy) => Math.max(0, Math.min(60, base - wyOf(yy)));
    LAYER = 0; stamp((g) => Spr.object(g, NOPCTX, o, x, y, hh, W), ox, oy, w, h, hF, (xx, yy) => (hF(xx, yy) > 2 ? SOUTH : UP));
    LAYER = 1; stamp((g) => Spr.object(NOPCTX, g, o, x, y, hh, W), ox, oy, w, h, (xx, yy) => Math.max(7, hF(xx, yy)), [0, 0.3, 0.95]);
    LAYER = 0;
  }

  /* ---------------- binalar: cephe + çatı (bina başına örtü tuvali) ---------------- */
  const WESTERN_SKIP = new Set(['station', 'barn', 'hermit', 'cabin', 'house', 'property', 'ranch']);
  function windowGlass(x0, y0, w, hh, id, k, framed, lit) {
    rect(x0, y0, w, hh, (x, y) => {
      const u = x - x0, v = y - y0;
      if (u === 0 || u === w - 1 || v === 0 || v === hh - 1) return rgb('#2e2014');
      if (u === 1 || u === w - 2 || v === 1 || v === hh - 2) return framed;
      if (u === (w >> 1) - 1 || u === (w >> 1) || v === (hh >> 1) - 1) return shT(framed, -0.06);
      const sky = mixT(rgb('#9ab8cc'), rgb('#2c3e52'), Math.min(1, v / (hh * 0.55) + u * 0.03));
      if ((u + v) % 7 === 0 && v < hh / 2) return shT(sky, 0.35);
      if (hs(id, k, 9) > 0.5 && (u < 4 || u > w - 5) && v > 2) return rgb('#8a3a2a');
      return sky;
    }, facadeH(TG.base), SOUTH, (x, y) => { const u = x - x0, v = y - y0; return lit && u > 1 && u < w - 2 && v > 1 && v < hh - 2 && !(u === (w >> 1) - 1 || u === (w >> 1) || v === (hh >> 1) - 1) ? E_WIN : 0; });
  }
  // tahta perde (gerileyen kasabada kapanan bina): karanlık boşluğa aralıklı yatay tahtalar, üstünde çapraz bir tahta
  // (kapıda iki çapraz: X), uçlarında çivi
  const BOARD = [0.55, 0.42, 0.28], GAP = [0.08, 0.055, 0.04], NAIL = [0.2, 0.19, 0.18];
  function planks(x0, y0, w, hh, id, k, base, door) {
    const off = Math.floor(hs(id, k, 5) * 4), L = Math.hypot(w, hh), dir = hs(id, k, 7) < 0.5 ? 1 : -1;
    rect(x0, y0, w, hh, (x, y) => {
      const u = x - x0, v = y - y0;
      // çapraz tahta(lar): köşeden köşeye 5 piksel kalınlık
      for (const s of door ? [1, -1] : [dir]) {
        const px = s > 0 ? u : w - 1 - u, d = Math.abs(px * hh - v * w) / L;
        if (d < 2.6) return d > 1.9 ? shT(BOARD, -0.32) : (px < 3 || px > w - 4) && d < 1 ? NAIL : shT(BOARD, 0.06 + (hs(id, k, 8) - 0.5) * 0.2);
      }
      const vv = v + off, row = Math.floor(vv / 7), r = vv % 7;
      if (r >= 5) return GAP;
      const c = shT(BOARD, (hs(row, id * 31 + k, 6) - 0.5) * 0.32 + ((u + row * 5) % 11 === 0 ? -0.12 : 0) - 0.08);
      if (r === 0) return shT(c, 0.14);
      if (r === 4) return shT(c, -0.3);
      if ((u === 2 || u === w - 3) && r === 2) return NAIL;
      return c;
    }, facadeH(base), SOUTH);
  }
  function* western(b, W, step) {
    const d = b.def, X = b.x * TS, Y = b.y * TS, Wd = b.w * TS, Hd = b.h * TS, base = Y + Hd, id = b.id;
    const FW = d.tall ? 30 : 22, wy = base - FW, h = bHash(b, 5), C = bCol(b);
    const wall = rgb(C.wall), roof = rgb(C.roof), trim = C.trim && rgb(C.trim), snowy = W.season === 3 && W.snowyTile(b.x + (b.w >> 1), b.y + (b.h >> 1));
    const xL = bx(X), xR = bx(X + Wd), yTop = by(wy), yBase = by(base);
    TG.base = base;
    // ön cephe: dikey tahtalar, ton farkı, damar, süpürgelik, korniş. Oyuncunun tasarladığı evde malzemesi (C.x.fa):
    // bindirme tahta, kütük, tuğla, taş, kerpiç
    const fm = C.x ? C.x.fa : 'plank', wood = fm === 'plank' || fm === 'paint';
    yield* bands(xL, yTop, xR - xL, yBase - yTop, (x, y) => {
      const u0 = x - xL, v0 = y - yTop;
      let c;
      if (fm === 'paint') {
        const r = v0 % 6;
        c = shT(wall, (hs(Math.floor(v0 / 6), id, 2) - 0.5) * 0.06);
        if (r === 0) c = shT(c, 0.12); else if (r === 5) c = shT(wall, -0.3);
      } else if (fm === 'log') {
        const row = Math.floor(v0 / 8), r = v0 % 8, k = Math.abs(r - 3.5) / 3.5;
        c = shT(wall, 0.12 - k * 0.3 + (hs(row, Math.floor(u0 / 23), id) - 0.5) * 0.12);
        if (r === 7) c = shT(wall, -0.45);
        if ((u0 < 3 || x >= xR - 3) && r < 7) c = shT(wall, 0.2 - k * 0.25);   // köşede kütük başları
      } else if (fm === 'brick') {
        const row = Math.floor(v0 / 6), uu = u0 + (row % 2) * 6;
        c = shT(wall, (hs(Math.floor(uu / 12), row, id) - 0.5) * 0.16);
        if (v0 % 6 === 5 || uu % 12 === 11) c = mixT(wall, rgb('#b8ac98'), 0.45);
      } else if (fm === 'stone') {
        const row = Math.floor(v0 / 8), bw = 14 + Math.floor(hs(row, 0, id) * 7), uu = u0 + (row % 2) * 7;
        c = shT(wall, (hs(Math.floor(uu / bw), row, id + 3) - 0.5) * 0.24);
        if (v0 % 8 === 7 || uu % bw === bw - 1) c = shT(wall, -0.32);
      } else if (fm === 'adobe') {
        c = shT(wall, (hs(Math.floor(u0 / 5), Math.floor(v0 / 4), id) - 0.5) * 0.08);
        if (u0 < 2 || x >= xR - 2) c = shT(c, -0.12);
        if (y >= yBase - 10) c = shT(wall, -0.26);
      } else {
        const pl = Math.floor(u0 / 7), u = u0 % 7, k = (hs(pl, id, 1) - 0.5) * (C.worn ? 0.3 : 0.14);
        c = shT(wall, k);
        if (u === 6) c = shT(wall, -0.38); else if (u === 0) c = shT(c, 0.08);
        if (hs(x, Math.floor(y / 3), id) > (C.worn ? 0.86 : 0.93)) c = shT(c, -0.1);
        if (C.worn && hs(pl, Math.floor(y / 9), id + 7) > 0.88) c = shT(c, -0.2);   // ekonomik: boyasız, yer yer çürümüş tahta
      }
      if (y >= yBase - 4) c = shT(wall, -0.32);
      if (y < yTop + 3) c = shT(wall, y === yTop ? 0.2 : -0.12);
      if (trim && wood && (x < xL + 4 || x >= xR - 4 || y < yTop + 3)) c = x < xL + 4 || x >= xR - 4 ? shT(trim, x === xL || x === xR - 1 ? -0.2 : 0) : shT(trim, y === yTop ? 0.1 : -0.06);   // gelişmiş: beyaz pervaz
      return c;
    }, facadeH(base), SOUTH, step);
    // kapı
    const dx = bx(b.door.x), barn = b.type === 'stable' || b.type === 'barn';
    if (barn) {
      const w = 40, x0 = dx - w / 2, y0 = yBase - 32;
      rect(x0, y0, w, 32, (x) => { const u = (x - x0) % 8, c = rgb('#5a3a22'); return u === 7 ? shT(c, -0.4) : shT(c, (hs(Math.floor((x - x0) / 8), 3, id) - 0.5) * 0.15); }, facadeH(base), SOUTH);
      for (let k = 0; k <= 32; k++) { const a = Math.round(k * w / 32 / 2); for (const xx of [x0 + a, x0 + w / 2 - 1 - a, x0 + w / 2 + a, x0 + w - 1 - a]) put(xx, y0 + k, rgb('#c8b090'), base - wyOf(y0 + k), SOUTH, 0); }
      rect(x0 - 2, y0 - 2, w + 4, 2, rgb('#3a2616'), facadeH(base), SOUTH);
    } else {
      const x0 = dx - 9, y0 = yBase - 29, swing = b.type === 'saloon' || b.type === 'cantina' || b.type === 'gambling';
      rect(x0 - 1, y0 - 2, 20, 31, rgb('#3a2414'), facadeH(base), SOUTH);
      rect(x0 + 1, y0, 16, 29, (x, y) => {
        if (swing) { const inner = rgb('#1a120c'); if (y < y0 + 8 || y > y0 + 22) return inner; const c = rgb('#8a6038'); return (x === x0 + 8) ? inner : (y % 3 === 0 ? shT(c, -0.25) : shT(c, x < x0 + 9 ? 0.05 : -0.05)); }
        const c = rgb('#6a4628'), u = x - x0 - 1, v = y - y0;
        if (u === 0 || u === 15 || v === 0 || v === 13 || v === 28) return shT(c, -0.3);
        if ((u === 3 || u === 12) && v > 2 && v < 26 && v !== 13) return shT(c, -0.18);
        return shT(c, v < 13 ? 0.04 : -0.02);
      }, facadeH(base), SOUTH);
      if (!swing) { put(x0 + 13, y0 + 15, rgb('#e0b040'), base - wyOf(y0 + 15), SOUTH, 0); put(x0 + 13, y0 + 16, rgb('#a07820'), base - wyOf(y0 + 16), SOUTH, 0); }
    }
    if (b.shut) { if (barn) planks(dx - 20, yBase - 32, 40, 32, id, 99, base, true); else planks(dx - 9, yBase - 29, 18, 29, id, 99, base, true); }
    yield* step();
    // pencereler (gece içeriden yanar; bazı evlerin ışığı kapalıdır)
    const nWin = Math.max(1, Math.floor(b.w / 3)), lit = !b.shut && (b.type === 'saloon' || b.type === 'hotel' || b.type === 'sheriff' || hs(id, 7, 3) > 0.3);
    const rows = d.tall ? [wy + FW - 16, wy + 3] : [wy + FW - 16];
    for (let k = 0; k < nWin; k++) {
      const cxw = X + (k + 0.5) * Wd / nWin;
      if (Math.abs(cxw - b.door.x) < 10) continue;
      for (const ry of rows) { const x0 = bx(cxw - 4), y0 = by(ry); windowGlass(x0, y0, 16, 18, id, k, C.x ? trim : rgb('#e0d4b8'), lit); rect(x0 - 1, y0 + 18, 18, 2, rgb('#c8b898'), facadeH(base), SOUTH); if (b.shut) planks(x0 - 1, y0, 18, 18, id, k, base); }
      yield* step();
    }
    // veranda: ince saçak ve direkler (tasarlanmış evde yok, saçak ya da korkuluklu veranda)
    if (!d.ruin && b.type !== 'station' && b.type !== 'barn' && b.type !== 'hermit' && (!C.x || C.x.po > 0)) {
      const deep = !!C.x && C.x.po === 2, y0 = by(base - 3), yb = by(base + (deep ? 4 : 2));
      rect(bx(X - 1), y0, bx(X + Wd + 1) - bx(X - 1), yb - y0, (x, y) => { const v = y - y0, c = snowy ? SNOW : shT(roof, -0.08); return v === yb - y0 - 1 ? shT(c, -0.4) : (x % 6 === 0 ? shT(c, -0.18) : shT(c, v < 3 ? 0.1 : 0)); }, 15, [0, 0.5, 0.86]);
      if (deep) {
        // direkler pervaz renginde; aralarında üst ve alt kuşak, parmaklıklar (kapının önü açık)
        const n = Math.max(3, Math.round(b.w / 3) + 1), tc = trim || rgb('#e0d8c8'), td = shT(tc, -0.25), dx0 = b.door.x - 7, dx1 = b.door.x + 7;
        for (let i = 0; i < n; i++) { const px = X + 1 + i * (Wd - 3.6) / (n - 1); rect(bx(px), yb, 4, by(base + 14) - yb, (x) => x === bx(px) ? tc : td, facadeH(base + 14), SOUTH); }
        for (const [u0, u1] of [[X + 1, dx0], [dx1, X + Wd - 1]]) {
          if (u1 - u0 < 2) continue;
          rect(bx(u0), by(base + 7), bx(u1) - bx(u0), 2, tc, facadeH(base + 7), SOUTH);
          rect(bx(u0), by(base + 12), bx(u1) - bx(u0), 2, td, facadeH(base + 12), SOUTH);
          for (let x = u0 + 2; x < u1 - 1; x += 2.5) rect(bx(x), by(base + 8), 1, 8, td, facadeH(base + 12), SOUTH);
        }
      } else for (const px of [X + 1, X + Wd - 2.6]) rect(bx(px), yb, 3, by(base + 14) - yb, (x) => x === bx(px) ? rgb('#5a4028') : rgb('#3e2a18'), facadeH(base + 14), SOUTH);
    }
    yield* step();
    yield* roofGable(X, Y, Wd, wy, FW, roof, id, h, snowy, b.type !== 'station', step, C.x ? C.x.ro : 'shingle');
    yield* step();
    // sahte cephe ve tabela
    const txt = signOf(b);
    if (!d.church && !WESTERN_SKIP.has(b.type) && !d.ruin) {
      const fh = 12 + (d.tall ? 6 : 0), top = wy - fh;
      yield* bands(xL, by(top), xR - xL, yTop - by(top), (x, y) => {
        const wyy = wyOf(y), side = x < bx(X + Wd * 0.2) || x >= bx(X + Wd * 0.8);
        if (side && wyy < top + 4) return null;
        const pl = Math.floor((x - xL) / 7), u = (x - xL) % 7; let c = shT(wall, (hs(pl, id, 1) - 0.5) * 0.14 + 0.03);
        if (u === 6) c = shT(wall, -0.38);
        const capY = side ? top + 4 : top;
        if (wyy < capY + 1.5) c = trim ? trim : shT(wall, 0.3); else if (wyy < capY + 3) c = shT(wall, -0.3);
        return c;
      }, facadeH(base), SOUTH, step);
      if (txt) { const sw = Math.min(Wd - 8, txt.length * 4.6 + 6); signText(txt, bx(X + Wd / 2 - sw / 2), by(top + 1), Math.round(sw * S), 18, rgb(d.sign || '#c9a45c'), rgb('#1a120c'), base); }
    } else if (txt) { const sw = Math.min(Wd + 4, txt.length * 4.6 + 6); signText(txt, bx(X + Wd / 2 - sw / 2), by(wy - 9), Math.round(sw * S), 16, rgb(d.sign || '#c9a45c'), rgb('#1a120c'), base); }
    yield* step();
    if (d.church) {
      const cx = X + Wd / 2, ry0 = Y - 8;
      rect(bx(cx - 7), by(ry0 - 26), 28, 60, (x) => (x - bx(cx - 7)) % 6 === 5 ? rgb('#c8c0b0') : rgb('#ece6da'), facadeH(ry0 + 30 + FW), SOUTH);
      for (let k = 0; k < 32; k++) { const half = Math.round(k * 18 / 32); rect(bx(cx) - half, by(ry0 - 42) + k, half * 2, 1, (x) => x < bx(cx) ? rgb('#5a4a44') : rgb('#3a2e2a'), 70 - k, [0, 0.5, 0.86]); }
      windowGlass(bx(cx - 3), by(ry0 - 18), 12, 16, id, 99, rgb('#c8c0b0'), false);
      rect(bx(cx - 0.8), by(ry0 - 50), 3, 18, rgb('#d8c080'), 76, SOUTH); rect(bx(cx - 3), by(ry0 - 47), 12, 3, rgb('#d8c080'), 76, SOUTH);
    }
    if (b.type === 'station') {
      rect(bx(X - 30), by(base - 2), bx(X + Wd + 30) - bx(X - 30), 12, (x, y) => (y - by(base - 2)) < 2 ? rgb('#5a6a7a') : ((x >> 2) % 3 === 0 ? rgb('#2e3a46') : rgb('#3a4a5a')), 14, [0, 0.5, 0.86]);
      for (let xx = X - 28; xx < X + Wd + 30; xx += 24) rect(bx(xx), by(base + 3), 4, by(base + 15) - by(base + 3), rgb('#4a3422'), facadeH(base + 15), SOUTH);
    }
    if (b.type === 'property' && !b.owned) { rect(bx(X + Wd + 4), by(base - 2), 3, 20, rgb('#5a3e26'), facadeH(base + 8), SOUTH); rect(bx(X + Wd), by(base - 8), 20, 12, (x, y) => (y === by(base - 8) ? rgb('#c8b888') : rgb('#e0d0a0')), 10, SOUTH); }
  }
  // beşik çatı: kaydırmalı kiremit sıraları, ton farkı, mahya, saçak gölgesi, yosun
  // rm: çatı malzemesi (oyuncunun evinde HOME_ROOFS: padavra, teneke, kiremit, arduvaz)
  function* roofGable(X, Y, Wd, wy, FW, roof, id, h, snowy, chimney, step, rm = 'shingle') {
    const ry0 = Y - 8, xr0 = bx(X - 2), xr1 = bx(X + Wd + 2), yr0 = by(ry0), yr1 = by(wy), ym = (yr0 + yr1) / 2;
    for (let y = yr0; y < yr1; y++) {
      const north = y < ym, nn = north ? [0, -0.5, 0.87] : [0, 0.5, 0.87], ht = FW + 10 * (1 - Math.abs((y - ym) / ((yr1 - yr0) / 2)));
      for (let x = xr0; x < xr1; x++) {
        let c = shT(roof, north ? 0.06 : -0.06);
        const dy = y - yr0, dx = x - xr0;
        if (rm === 'tin') {
          const uu = dx % 4;
          c = shT(c, uu === 0 ? 0.12 : uu === 2 ? -0.1 : 0);
          if (dx % 20 === 19) c = shT(c, -0.22);
        } else if (rm === 'tile') {
          const rr = Math.floor(dy / 6), vv = dy % 6, k = Math.sin(((dx + (rr % 2) * 3) % 6) / 6 * Math.PI);
          c = shT(c, (k - 0.55) * 0.3 + (hs(Math.floor((dx + (rr % 2) * 3) / 6), rr, id) - 0.5) * 0.08);
          if (vv >= 5 - Math.round(k)) c = shT(c, -0.28);
        } else if (rm === 'slate') {
          const rr = Math.floor(dy / 5), vv = dy % 5, uu = (dx + (rr % 2) * 5) % 10;
          c = shT(c, (hs(Math.floor((dx + (rr % 2) * 5) / 10), rr, id) - 0.5) * 0.18);
          if (vv === 4 || uu === 9) c = shT(c, -0.3);
        } else {
          const row = Math.floor(dy / 4), off = (row % 2) * 4, col = Math.floor((dx + off) / 8), v = dy % 4, u = (dx + off) % 8;
          c = shT(c, (hs(col, row, id) - 0.5) * 0.16);
          if (v === 3) c = shT(c, -0.28); else if (v === 0) c = shT(c, 0.08);
          if (u === 0 && v < 3) c = shT(c, -0.16);
        }
        if (Math.abs(y - ym) < 2) c = shT(roof, 0.28);
        if (y >= yr1 - 2) c = shT(roof, -0.45);
        if (x < xr0 + 2 || x >= xr1 - 2) c = shT(c, -0.22);
        if (snowy && y < yr1 - 3 && hs(x >> 2, y >> 1, 3) > 0.12) c = shT(SNOW, (hs(x, y, 4) - 0.5) * 0.06);
        else if (hs(x >> 1, y >> 1, id + 3) > 0.985) c = mixT(c, rgb('#6a7a48'), 0.4);
        put(x, y, c, ht, nn, 0);
      }
      yield* step();
    }
    if (chimney && h > 0.3) {
      const cx = bx(X + Wd * (0.2 + h * 0.5)), cy = by(ry0 + 2);
      rect(cx, cy, 10, 18, (x, y) => { const v = y - cy; if (v < 3) return rgb('#2a2220'); return ((v >> 1) % 2 && (x - cx) % 4 === 0) || (v % 3 === 0) ? rgb('#4a3430') : rgb('#7a4a3e'); }, FW + 18, [0, 0.3, 0.95]);
    }
  }
  // zengin şehrin binaları: tuğla ya da kesme taş, iki kat, kornişler, beyaz çerçeveli pencereler, tente, düz çatı
  function* modern(b, W, step) {
    const d = b.def, X = b.x * TS, Y = b.y * TS, Wd = b.w * TS, Hd = b.h * TS, base = Y + Hd, id = b.id, h = bHash(b, 5);
    const FW = d.tall ? 40 : 32, wy = base - FW, mid = wy + FW - 19;
    const MW = modernWall(b, MODERN_WALLS[Math.floor(bHash(b, 7) * MODERN_WALLS.length)]), wall = rgb(MW.c), brick = MW.brick;
    const snowy = W.season === 3 && W.snowyTile(b.x + (b.w >> 1), b.y + (b.h >> 1)), xL = bx(X), xR = bx(X + Wd), yTop = by(wy), yBase = by(base), trim = rgb('#e4dccb');
    TG.base = base;
    yield* bands(xL, yTop, xR - xL, yBase - yTop, (x, y) => {
      const u = (x - xL) / S, v = (y - yTop) / S;
      let c = shT(wall, (hs(Math.floor(u / (brick ? 3 : 5)) + (Math.floor(v / (brick ? 1.5 : 2.5)) % 2) * 7, Math.floor(v / (brick ? 1.5 : 2.5)), id) - 0.5) * 0.12);
      if (brick) { const row = Math.floor(v / 1.5), uu = u + (row % 2) * 1.5; if (v % 1.5 < 0.5 || uu % 3 < 0.5) c = shT(wall, -0.24); }
      else { const row = Math.floor(v / 2.5), uu = u + (row % 2) * 2.5; if (v % 2.5 < 0.5 || uu % 5 < 0.5) c = shT(wall, -0.14); }
      const wyy = wyOf(y);
      if ((wyy >= mid && wyy < mid + 2) || wyy < wy + 3) c = wyy < wy + 1 || (wyy >= mid && wyy < mid + 0.6) ? shT(trim, 0.1) : trim;
      if (wyy >= mid + 2 && wyy < mid + 3) c = shT(wall, -0.35);
      if (wyy >= base - 3) c = rgb('#6a645c');
      return c;
    }, facadeH(base), SOUTH, step);
    // kapı: çift kanat, camlı tepe penceresi
    const dx = b.door.x;
    rect(bx(dx - 6), by(base - 17), 24, by(base) - by(base - 17), (x, y) => {
      const u = (x - bx(dx - 6)) / S, v = (y - by(base - 17)) / S;
      if (u < 1 || u > 11 || v < 2) return trim;
      if (v < 4.5) return mixT(rgb('#9ac0d8'), rgb('#4a6a80'), (v - 2) / 2.5);
      if (Math.abs(u - 6) < 0.5) return rgb('#1a120c');
      return (u < 2 || u > 10 || (v > 6 && v < 7)) ? rgb('#3a2414') : (v > 9.5 && v < 10.5 && Math.abs(u - 6) < 1.4) ? rgb('#d8b850') : rgb('#4a2e1c');
    }, facadeH(base), SOUTH);
    if (b.shut) planks(bx(dx - 5), by(base - 15), 20, by(base) - by(base - 15), id, 98, base, true);
    yield* step();
    // pencereler: üstte kemerli dar, altta vitrin
    const shop = MODERN_SHOP.has(b.type), nWin = Math.max(2, Math.floor(b.w / 2.5)), lit = !b.shut && (hs(id, 7, 3) > 0.25 || b.type === 'hotel');
    for (let k = 0; k < nWin; k++) {
      const cx = X + (k + 0.5) * Wd / nWin;
      const x0 = bx(cx - 3.5), y0 = by(wy + 5), w = 14, hh = 22;
      rect(x0, y0, w, hh, (x, y) => { const u = x - x0, v = y - y0; const arch = v < 4 && Math.hypot(u - 6.5, 4 - v) > 6.8; if (arch) return null; if (u < 2 || u > 11 || v > 19) return trim; if (u === 6 || u === 7) return trim; const sky = mixT(rgb('#9ab8cc'), rgb('#26384a'), Math.min(1, v / 12 + u * 0.03)); return (u + v) % 6 === 0 && v < 10 ? shT(sky, 0.3) : sky; }, facadeH(base), SOUTH, (x, y) => { const u = x - x0, v = y - y0; return lit && u >= 2 && u <= 11 && v <= 19 && u !== 6 && u !== 7 && !(v < 4 && Math.hypot(u - 6.5, 4 - v) > 6.8) ? E_WIN : 0; });
      if (Math.abs(cx - dx) < 11) continue;
      if (shop) {
        const sx0 = bx(cx - 6), sy0 = by(base - 15), sw = 24, shh = 22;
        rect(sx0, sy0, sw, shh, (x, y) => { const u = x - sx0, v = y - sy0; if (u < 2 || u > 21 || v < 2 || v > 19) return trim; if (u === 11 || u === 12) return trim; if (v > 13 && v < 18 && (u % 6 === 3 || u % 6 === 4)) return rgb(['#c8a040', '#a0402a', '#d8d0c0'][(k + (u / 6 | 0)) % 3]); const sky = mixT(rgb('#a8c4d4'), rgb('#2a3e52'), Math.min(1, v / 14 + u * 0.02)); return (u - v) % 7 === 0 && v < 10 ? shT(sky, 0.3) : sky; }, facadeH(base), SOUTH, (x, y) => { const u = x - sx0, v = y - sy0; return lit && u >= 2 && u <= 21 && v >= 2 && v <= 13 && u !== 11 && u !== 12 ? E_WIN : 0; });
      } else windowGlass(bx(cx - 3.5), by(base - 15), 14, 20, id, k + 10, trim, lit);
      if (b.shut) { if (shop) planks(bx(cx - 5), by(base - 14), 20, 18, id, k + 20, base); else planks(bx(cx - 2.5), by(base - 14), 10, 16, id, k + 20, base); }
      yield* step();
    }
    yield* step();
    // tente ya da saçak
    if (shop) {
      const ac = rgb(MODERN_AWN[Math.floor(h * MODERN_AWN.length)]), ay = base - 18, y0 = by(ay);
      rect(bx(X - 1), y0, bx(X + Wd + 1) - bx(X - 1), 14, (x, y) => { const k = Math.floor((x - bx(X - 1)) / 8), v = y - y0, u = (x - bx(X - 1)) % 8; const c = snowy && v < 4 ? SNOW : k % 2 ? rgb('#efe8da') : ac; if (v >= 10) return Math.hypot(u - 3.5, v - 10) < 4 ? shT(c, -0.1) : null; return v === 9 ? shT(c, -0.3) : shT(c, v < 2 ? 0.12 : 0); }, 22, [0, 0.55, 0.83]);
    } else rect(bx(X - 1), by(base - 3), bx(X + Wd + 1) - bx(X - 1), 6, rgb('#5a5650'), 14, [0, 0.5, 0.86]);
    // düz çatı: katran kaplama, açık renk korkuluk, tuğla baca
    const ry0 = Y - 8, xr0 = bx(X - 2), xr1 = bx(X + Wd + 2), yr0 = by(ry0), yr1 = yTop;
    yield* step();
    yield* bands(xr0, yr0, xr1 - xr0, yr1 - yr0, (x, y) => {
      const u = (x - xr0) / S, v = (y - yr0) / S, e = Math.min(u, v, (xr1 - x) / S, (yr1 - y) / S);
      if (e < 2.5) return e < 0.6 ? rgb('#e8e0d0') : rgb('#d4ccbb');
      if (snowy) return shT(SNOW, (hs(x >> 1, y >> 1, 2) - 0.5) * 0.05);
      let c = shT(rgb('#4e5058'), (hs(Math.floor(u / 2), Math.floor(v / 2), id) - 0.5) * 0.08);
      if (v % 6 < 0.5) c = shT(c, -0.18);
      return c;
    }, (x, y) => { const e = Math.min((x - xr0) / S, (y - yr0) / S, (xr1 - x) / S, (yr1 - y) / S); return e < 2.5 ? FW + 3 : FW; }, UP, step);
    const chx = bx(X + Wd * (0.18 + h * 0.6));
    rect(chx, by(ry0 + 3), 14, 22, (x, y) => (y - by(ry0 + 3)) < 4 ? rgb('#3a2420') : (((y >> 1) + ((x >> 2) % 2)) % 2 ? rgb('#7a3e2e') : rgb('#6a3426')), FW + 12, [0, 0.3, 0.95]);
    if (d.tall) rect(bx(X + Wd / 2 - 10), by(ry0 - 6), 40, 14, (x, y) => (y - by(ry0 - 6) < 3 || y - by(ry0 - 6) > 11) ? trim : rgb('#4e5058'), FW + 6, SOUTH);
    // tabela: kapının üstünde koyu levha
    const txt = signOf(b);
    if (txt) { const sw = Math.min(Wd - 6, txt.length * 4.6 + 8); signText(txt, bx(X + Wd / 2 - sw / 2), by(mid - 9), Math.round(sw * S), 16, rgb('#1e2a24'), rgb('#ead490'), base); }
    // malikanenin revaklı girişi, kulübün kapı saçağı ve fenerleri (klasik çizimden keskinleştirilir; fener camları gece yanar)
    if (b.type === 'mansion' || b.type === 'club') {
      yield* step();
      stamp((g) => Spr.estateFront(g, b, wy), b.door.x - 32, wy - 16, 64, FW + 24, facadeH(base), SOUTH, null, (c) => (c[0] > 0.95 && c[1] > 0.85 && c[2] < 0.7 ? E_WIN : 0));
    }
  }
  /* Bina örtüsü (cephe, çatı, tabela): büyük bir bina 15-60 ms sürer. Görüş alanına yaklaşan binanınki kare bütçesinden
     adım adım önceden pişer (coverJobs); pişmemişken görünürse kalanı hemen bitirilir. */
  const coverJobs = new Map();
  function* coverGen(b, W) {
    const X = b.x * TS, Y = b.y * TS, Wd = b.w * TS, Hd = b.h * TS, gen = W._hyGen;
    const ox = X - 44, oy = Y - 64, w = (Wd + 88) * S, h = (Hd + 84) * S;
    const tc = take(Uint8ClampedArray, w * h * 4, true), tg = take(Uint8ClampedArray, w * h * 4, true);
    const T = { c: tc, g: tg, w, h, ox, oy, o: null }, step = pacer(T);
    TG = T; LAYER = 0;
    const d = b.def, special = b.type === 'mineentrance' || b.type === 'lighthouse' || b.type === 'market' || d.ruin || b.stage !== undefined && b.stage < 1;
    if (special) {
      // seyrek yapılar: 2D çizimi keskinleştirilir (cephe dikey, üst kısım çatı)
      const base = Y + Hd, hF = (x, y) => Math.max(0, Math.min(40, base - wyOf(y)));
      yield* stampSteps((g) => Spr.building(g, g, b, W), ox, oy, w / S, h / S, hF, (x, y) => (wyOf(y) < base - (d.tall ? 30 : 22) ? ROOFN : SOUTH), null, step);
    } else if (modernB(b)) yield* modern(b, W, step);
    else yield* western(b, W, step);
    yield* step(true);
    TG = null;
    const mk = (arr) => { const cv = makeCanvas(w, h); cv.getContext('2d').putImageData(new ImageData(arr, w, h), 0, 0); return cv; };
    const r = { c: mk(tc), g: mk(tg), x: ox, y: oy, gen };
    give(tc); give(tg);
    return r;
  }
  function cover(b, W) {
    if (b._hy && b._hy.gen === W._hyGen) return b._hy;
    const j = coverJobs.get(b) || { gen: coverGen(b, W), spent: 0 }; coverJobs.delete(b);
    const t0 = performance.now();
    let r; do { r = j.gen.next(); } while (!r.done);
    TG = null; learn('cover', j.spent + performance.now() - t0);
    return (b._hy = r.value);
  }
  /* Arka ofisin çatısı (js/world.js b.off): ayrı örtü, oyuncu yalnızca ofisteyken kalkar. Kuzeye eğik tek yöne bakan çatı,
     ana binanın çatısından alçak (ana binanın arka saçağının altına girer); kiremit sıraları, saçak gölgesi, kar */
  function annexCover(b, W) {
    const a = b.off;
    if (b._hya && b._hya.gen === W._hyGen && b._hya.a === a) return b._hya;
    const X = a.x * TS, Wd = a.w * TS, ox = X - 12, oy = a.y * TS - 20, w = (Wd + 24) * S, h = ((b.y - a.y) * TS + 24) * S;
    const tc = take(Uint8ClampedArray, w * h * 4, true), tg = take(Uint8ClampedArray, w * h * 4, true);
    TG = { c: tc, g: tg, w, h, ox, oy, o: null }; LAYER = 0;
    const roof = rgb(bCol(b).roof), id = b.id + 7001, snowy = W.season === 3 && W.snowyTile(a.x + (a.w >> 1), a.y + 1);   // rgb önbellekli (shT geçici dizi döndürür)
    const xr0 = bx(X - 2), xr1 = bx(X + Wd + 2), yr0 = by(a.y * TS - 6), yr1 = by(b.y * TS - 6), N = [0, -0.3, 0.95];
    for (let y = yr0; y < yr1; y++) {
      const f = (y - yr0) / Math.max(1, yr1 - yr0), ht = 15 + 5 * f;
      for (let x = xr0; x < xr1; x++) {
        const row = Math.floor((y - yr0) / 4), off = (row % 2) * 4, col = Math.floor((x - xr0 + off) / 8), v = (y - yr0) % 4, u = (x - xr0 + off) % 8;
        let c = shT(roof, -0.12 + (hs(col, row, id) - 0.5) * 0.16);   // ana binanın çatısından koyu (alçak, gölgede)
        if (v === 3) c = shT(c, -0.28); else if (v === 0) c = shT(c, 0.08);
        if (u === 0 && v < 3) c = shT(c, -0.16);
        if (y < yr0 + 3) c = shT(roof, y === yr0 ? -0.5 : -0.3);   // kuzey saçağı
        if (y >= yr1 - 5) c = shT(c, -0.3);                         // ana binanın saçağının gölgesi
        if (x < xr0 + 2 || x >= xr1 - 2) c = shT(c, -0.22);
        if (snowy && y > yr0 + 2 && y < yr1 - 5 && hs(x >> 2, y >> 1, 3) > 0.12) c = shT(SNOW, (hs(x, y, 4) - 0.5) * 0.06);
        put(x, y, c, ht, N, 0);
      }
    }
    TG = null;
    const mk = (arr) => { const cv = makeCanvas(w, h); cv.getContext('2d').putImageData(new ImageData(arr, w, h), 0, 0); return cv; };
    const r = { c: mk(tc), g: mk(tg), x: ox, y: oy, gen: W._hyGen, a };
    give(tc); give(tg);
    return (b._hya = r);
  }

  /* ---------------- iç mekân (parçaya pişer) ---------------- */
  /* Döşeme, halılar ve arka duvar ortak desenden (IntDeco, klasik çizimle aynı tasarım) iki kat çözünürlükte örneklenir;
     otel kendi döşemesini korur (tahta, ortada halı, üst katta koridor yolluğu, desenli kâğıt). */
  // otelin döşemesi: yatay tahtalar, kaydırmalı ekler, damar, çivi, kapı önünde aşınma
  function* hotelBase(b, tg, step, up) {
    const X = b.x * TS, Y = b.y * TS, Wd = b.w * TS, Hd = b.h * TS, id = b.id, L = hotelLook(b);
    const fl = rgb(L.fl), x0 = bx(X), y0 = by(Y), x1 = bx(X + Wd), y1 = by(Y + Hd);
    const floor = (x, y) => {
      const wx = wxOf(x), wy = wyOf(y), row = Math.floor((wy - Y) / 5), v = (wy - Y) - row * 5;
      const off = (row * 11) % 23, seg = Math.floor((wx - X + off) / 23), u = (wx - X + off) - seg * 23;
      let c = shT(fl, (hs(row, seg, id) - 0.5) * 0.2);
      if (v < 0.5) c = shT(fl, -0.4); else if (u < 0.5) c = shT(fl, -0.32);
      else { const gr = Math.sin((wx * 0.9 + hs(row, seg, 3) * 40) * 0.7 + v * 0.3); if (gr > 0.85) c = shT(c, -0.08); else if (gr < -0.9) c = shT(c, 0.06); }
      if (Math.abs(u - 1.5) < 0.4 && Math.abs(v - 2.5) < 0.4) c = shT(c, -0.45);
      const dd = Math.hypot(wx - b.door.x, (wy - Y - Hd) * 1.6); if (dd < 22) c = shT(c, 0.1 * (1 - dd / 22));
      return c;
    };
    // döşeme şerit şerit; hedefin dışındaki şeritler atlanır
    for (let y = Math.max(y0, 0); y < Math.min(y1, tg.h); y += 8) { rect(x0, y, x1 - x0, Math.min(8, y1 - y), floor, 0, UP); yield* step(); }
    // halı (üst katta koridor boyunca uzun yolluk; ekonomik otelde yok)
    if (L.rug) {
      const rw = up ? Wd - 48 : Math.min(Wd - 40, 64), rh = up ? 20 : Math.min(Hd - 40, 34), rx = X + Wd / 2 - rw / 2, ry = up ? Y + 54 : Y + Hd / 2 - rh / 2 + 6, rc = rgb(L.rug);
      rect(bx(rx), by(ry), Math.round(rw * S), Math.round(rh * S), (x, y) => {
        const u = (x - bx(rx)) / S, v = (y - by(ry)) / S, e = Math.min(u, v, rw - u, rh - v);
        if (e < 1) return shT(rc, -0.25);
        if (e < 3.2 && e > 2.2) return shT(rc, 0.45);
        if (e < 5 && ((Math.floor(u) + Math.floor(v)) % 3 === 0)) return shT(rc, 0.25);
        const dm = Math.abs(((u - rw / 2) % 8 + 8) % 8 - 4) + Math.abs(((v - rh / 2) % 8 + 8) % 8 - 4);
        return dm < 1.2 ? shT(rc, 0.3) : dm < 2 ? shT(rc, -0.12) : rc;
      }, 0.3, UP);
      for (let x = bx(rx); x < bx(rx + rw); x += 2) { put(x, by(ry) - 1, shT(rc, 0.4), 0.2, UP, 0); put(x, by(ry + rh), shT(rc, 0.4), 0.2, UP, 0); }
      yield* step();
    }
    // arka duvar: desenli kâğıt, lambri, kiriş
    const wp = rgb(L.wp);
    rect(x0, y0, x1 - x0, by(Y + 16) - y0, (x, y) => {
      const u = wxOf(x) - X, v = wyOf(y) - Y;
      if (v < 2) return rgb('#1e140c');
      if (v >= 11) { const q = u % 12; let c = shT(wp, -0.3); if (q < 0.6 || v < 11.6 || v > 15.4) c = shT(wp, -0.48); else if (q > 2 && q < 10 && v > 12.4 && v < 14.6) c = shT(wp, -0.22); return c; }
      const dm = Math.abs(((u % 6) + 6) % 6 - 3) + Math.abs(((v - 2) % 6 + 6) % 6 - 3);
      let c = wp; if (dm < 0.9) c = shT(wp, 0.22); else if (Math.abs(dm - 2.4) < 0.3) c = shT(wp, -0.12);
      if (v > 10 && v < 11) c = shT(wp, -0.4);
      return c;
    }, facadeH(Y + 16), SOUTH);
    yield* step();
    stamp((g) => Spr.wallDecor(g, b, X, Y, Wd), X, Y, Wd, 16, facadeH(Y + 16), SOUTH, (c) => !(Math.abs(c[0] - wp[0]) < 0.06 && Math.abs(c[1] - wp[1]) < 0.06 && Math.abs(c[2] - wp[2]) < 0.06));
    yield* step();
  }
  // adım adım: büyük bir saloonun döşemesi tek seferde ~20 ms sürer
  function* interiorBase(b, tg, step, W) {
    const X = b.x * TS, Y = b.y * TS, Wd = b.w * TS, Hd = b.h * TS, t = b.type;
    const x0 = bx(X), y0 = by(Y), x1 = bx(X + Wd), y1 = by(Y + Hd), dxs = bx(b.door.x);
    LAYER = 0;
    const up = !!upPlan(b) && b.floor === 1, cel = b.floor === -1;   // cel: harabenin mahzeni (js/ruins.js): kapı ve pencere yok
    if (t === 'hotel') yield* hotelBase(b, tg, step, up);
    else {
      const st = IntDeco.style(b);
      for (let y = Math.max(y0, 0); y < Math.min(y1, tg.h); y += 8) { rect(x0, y, x1 - x0, Math.min(8, y1 - y), (x, yy) => IntDeco.floor(st, wxOf(x) - X, wyOf(yy) - Y), 0, UP); yield* step(); }
      // halılar (saçaklar kısa kenarlardan taşar)
      for (const r of st.rugs) { rect(bx(X + r.x - 2), by(Y + r.y - 2), Math.round((r.w + 4) * S), Math.round((r.h + 4) * S), (x, y) => IntDeco.rugAt(st, r, wxOf(x) - X, wyOf(y) - Y), 0.3, UP); yield* step(); }
      rect(x0, y0, x1 - x0, by(Y + 16) - y0, (x, y) => IntDeco.wall(st, wxOf(x) - X, wyOf(y) - Y), facadeH(Y + 16), SOUTH);
      yield* step();
      stamp((g) => Spr.wallDecor(g, b, X, Y, Wd, W), X, Y, Wd, 16, facadeH(Y + 16), SOUTH, null);
      // aplik camları gece yanar
      for (const sx of b._sc || []) rect(bx(sx - 1.5), by(Y + 4), 3 * S, by(Y + 9) - by(Y + 4), (x, y) => (wyOf(y) > Y + 5.5 && wyOf(y) < Y + 7.5 && Math.abs(wxOf(x) - sx) < 0.6 ? rgb('#ffd070') : rgb('#f4ead0')), facadeH(Y + 16), SOUTH, E_WIN);
      yield* step();
    }
    // yan ve ön duvarların tepesi (kesit), kapı eşiği, pencere camları
    const wd = rgb('#3a2818');
    const wallTop = (x, y) => { const wx = wxOf(x), wy = wyOf(y); const inner = (wx > X + 4 && wx < X + 5) || (wx > X + Wd - 5 && wx < X + Wd - 4) || (wy > Y + Hd - 4 && wy < Y + Hd - 3); return inner ? shT(wd, 0.35) : (Math.floor(wy / 3) % 2 ? wd : shT(wd, -0.12)); };
    rect(x0, y0, bx(X + 5) - x0, y1 - y0, wallTop, 20, UP);
    rect(bx(X + Wd - 5), y0, x1 - bx(X + Wd - 5), y1 - y0, wallTop, 20, UP);
    if (up || cel) rect(x0, by(Y + Hd - 4), x1 - x0, y1 - by(Y + Hd - 4), wallTop, 20, UP);   // üst katta ve mahzende kapı yok
    else {
      rect(x0, by(Y + Hd - 4), dxs - 16 - x0, y1 - by(Y + Hd - 4), wallTop, 20, UP);
      rect(dxs + 16, by(Y + Hd - 4), x1 - dxs - 16, y1 - by(Y + Hd - 4), wallTop, 20, UP);
      rect(dxs - 16, by(Y + Hd - 3), 32, by(Y + Hd) - by(Y + Hd - 3), (x) => ((x >> 1) % 4 === 0 ? rgb('#6a4a2c') : rgb('#8a6a44')), 0.5, UP);
    }
    // iç duvarlar (üst katın oda duvarları, zemin kattaki ara duvar): karo kenarındaki ince bantlar (çarpışma maskesiyle aynı
    // yer; kapılar ayrı çizilir)
    const IW = floorWalls(b);
    if (IW.length) {
      const pw = (x, y) => { const wy = wyOf(y); return Math.floor(wy / 3) % 2 ? shT(wd, 0.06) : wd; };
      for (const [lx, ly, v] of IW) {
        const x = X + lx * TS, y = Y + ly * TS, r = v === 1 ? [x, y, 16, 6] : v === 2 ? [x, y + 12, 16, 4] : v === 4 ? [x, y, 5, 16] : [x + 11, y, 5, 16];
        rect(bx(r[0]), by(r[1]), r[2] * S, r[3] * S, pw, 20, UP);
      }
      yield* step();
    }
    // oyuncunun evi (js/homestead.js): kasalı kapılar (eşik, iki dikme, açık kanat) ve yapımı süren bölmelerin iskeleti
    const DR = floorDoors(b), FR = floorFrames(b);
    if (DR.length || FR.length) {
      const sill = rgb('#8a6a44'), leaf = rgb('#6a4428'), raw = rgb('#b8925a');
      const band = (lx, ly, v) => { const x = X + lx * TS, y = Y + ly * TS; return v === 1 ? [x, y, 16, 6] : [x + 11, y, 5, 16]; };
      for (const [lx, ly, v] of DR) {
        const [x, y, w, h] = band(lx, ly, v);
        rect(bx(x), by(y), w * S, h * S, sill, 0.5, UP);
        if (v === 1) { rect(bx(x), by(y), 2 * S, h * S, wd, 20, UP); rect(bx(x + 14), by(y), 2 * S, h * S, wd, 20, UP); rect(bx(x + 2), by(y + h), Math.round(1.5 * S), 8 * S, leaf, 18, UP); }
        else { rect(bx(x), by(y), w * S, 2 * S, wd, 20, UP); rect(bx(x), by(y + 14), w * S, 2 * S, wd, 20, UP); rect(bx(x - 8), by(y + 2), 8 * S, Math.round(1.5 * S), leaf, 18, UP); }
      }
      for (const r of FR) {
        const [x, y, w, h] = band(r.x, r.y, r.v);
        rect(bx(x), by(y), w * S, h * S, (px, py) => { const u = r.v === 1 ? wxOf(px) - x : wyOf(py) - y; return ((u % 7) + 7) % 7 < 1.3 ? shT(raw, -0.4) : raw; }, 6, UP);
      }
      yield* step();
    }
    const nWin = Math.max(1, Math.floor(b.w / 3));
    // arka ofisin ön kenarı ana binanın arka duvarıdır: orada pencere yok; ofisin yan pencereleri küçük
    const off = t === 'office', wins = cel || off ? [] : up ? upWins(b).map(x => X + x) : Array.from({ length: nWin }, (_, k) => X + (k + 0.5) * Wd / nWin);   // üst katta öndeki odaların ortasında
    for (const cx of wins) { if (!up && Math.abs(cx - b.door.x) < 14) continue; rect(bx(cx - 5), by(Y + Hd - 4), 20, by(Y + Hd - 1) - by(Y + Hd - 4), (x, y) => (y === by(Y + Hd - 4) ? rgb('#c8e0f0') : rgb('#7a9ab0')), 8, UP); }
    if ((b.h >= 6 || off) && !cel) for (const sx of [X + 1, X + Wd - 4]) rect(bx(sx), by(Y + Hd / 2 + (off ? 2 : -4)), 6, off ? 14 : 16, rgb('#8ab0c8'), 8, UP);
    // otelin üst katı: kilitli odaların içi görünmez, üstleri duvar boyunda karanlık bir tavanla örtülü (kapılar üstüne basılır)
    if (up) {
      const c0 = rgb('#181009'), c1 = rgb('#1c130d');
      for (const [x, y, w, h] of hotelShut(b)) rect(bx(X + x), by(Y + y), w * S, h * S, (px, py) => (Math.floor((wyOf(py) - Y) / 6) % 2 ? c1 : c0), 20, UP);
      yield* step();
    }
  }
  /* aranmış eşya (js/ruins.js): kendi çizimi olan eşyada (tezgâh, masa, piyano, soba, raf) açık hâli ayrıca basılır;
     öbürleri Spr.furn'den geçer ve açık hâli onda */
  const OWN = new Set([O.BAR, O.COUNTER, O.TICKET, O.TABLE, O.CARDTABLE, O.PIANO, O.STOVE, O.SHELF]);
  function furniture(o, cx, cy, i, b, W) {
    furniture0(o, cx, cy, i, b, W);
    if (OWN.has(o) && W.searched && W.searched.size && W.searched.has(searchKey(b, i))) { LAYER = 0; stamp((g) => Spr.furnOpen(g, o, cx, cy, i), cx - 16, cy - 16, 40, 32, () => 0.5, UP, (c) => c[0] + c[1] + c[2] > 0.05); }
  }
  function furniture0(o, cx, cy, i, b, W) {
    const h = hash2(cx >> 4, cy >> 4, 17), same = (dd) => W.obj[i + dd] === o, lux = richB(b) && b.type !== 'hotel';   // zengin şehir ya da lüks kademe (otel kendi eşyasını korur)
    const top = (x0, y0, w, hh, c, ht, em) => rect(bx(x0), by(y0), Math.round(w * S), by(y0 + hh) - by(y0), c, ht, UP, em || 0);
    const front = (x0, y0, w, hh, c, base, em) => rect(bx(x0), by(y0), Math.round(w * S), by(y0 + hh) - by(y0), c, facadeH(base), SOUTH, em || 0);
    const wood = (base, x, y, k = 4) => shT(rgb(base), ((hs(Math.floor(x / k), Math.floor(y / 9), 5) - 0.5) * 0.16) + (Math.sin(x * 0.9 + y * 0.05) > 0.9 ? -0.08 : 0));
    LAYER = 0;
    switch (o) {
      case O.BAR: case O.COUNTER: case O.TICKET: {
        // zengin şehirde mermer tezgâh üstü ve maun ön yüz (pano çerçeveli), bar koyu maun
        const rich = lux && o !== O.TICKET, marble = rich && o === O.COUNTER;
        const tc = o === O.BAR ? (rich ? '#3a1a0e' : '#5a3220') : o === O.TICKET ? '#6a5236' : marble ? '#d8d2c8' : b.type === 'bank' ? '#5a3a22' : '#9a7048';
        const dark = rich ? (o === O.BAR ? '#2e140a' : '#4a2416') : hex(sh(rgb(tc), -0.28)), edge = rich ? sh(rgb(dark), -0.3) : sh(rgb(tc), -0.45);
        front(cx - 8, cy + 1, 16, 7, (x, y) => {
          const u = (x - bx(cx - 8)) / S, v = (y - by(cy + 1)) / S, c = wood(dark, x, y);
          if (rich && (u % 8 > 1.5 && u % 8 < 6.5) && v > 1.4 && v < 4.6) return (u % 8 < 2.1 || v < 2) ? shT(c, 0.22) : (u % 8 > 5.9 || v > 4) ? shT(c, -0.3) : shT(c, 0.08);
          return (u % 8 < 0.7) ? shT(c, -0.35) : (o === O.BAR && y >= by(cy + 5) && y < by(cy + 6)) ? rgb('#d8b048') : c;
        }, cy + 8);
        top(cx - 8, cy - 5, 16, 6, (x, y) => {
          if (marble) { const wx = wxOf(x), wy = wyOf(y), vein = Math.sin(wx * 0.5 + Math.sin(wy * 0.9 + wx * 0.13) * 2.4); return y < by(cy - 4.5) ? rgb('#f0ece6') : vein > 0.94 ? rgb('#a8a49c') : shT(rgb(tc), (hs(Math.floor(wx), Math.floor(wy), 3) - 0.5) * 0.05); }
          const c = wood(tc, x, y, 8); return y < by(cy - 4.5) ? shT(c, 0.3) : c;
        }, 10);
        if (!same(-1)) front(cx - 8, cy - 5, 1.5, 13, edge, cy + 8);
        if (!same(1)) front(cx + 6.5, cy - 5, 1.5, 13, edge, cy + 8);
        if (o === O.BAR) {
          if (h < 0.5) top(cx - 3 + h * 6, cy - 3.5, 2, 2.5, (x, y) => (x + y) % 3 ? rgb('#d8e4ea') : rgb('#a8bcc8'), 11);
          if (h > 0.6) front(cx + 2, cy - 7, 2, 5, (x, y) => y < by(cy - 6) ? rgb('#c8a040') : rgb('#5a2a14'), cy - 2);
          if (h > 0.3 && h < 0.45) top(cx - 6, cy - 3, 3, 2, rgb('#e0c060'), 11);
        } else if (b.type === 'bank' || o === O.TICKET) { const br = rgb(rich ? '#d8b850' : '#c8b060'); for (let x = cx - 7; x < cx + 8; x += 3) front(x, cy - 12, 0.8, 8, br, cy - 4); front(cx - 8, cy - 12, 16, 1, br, cy - 4); }
        else if (h < 0.3) top(cx - 3, cy - 4, 5, 4, rgb('#c8b890'), 12);
        return;
      }
      case O.TABLE: case O.CARDTABLE: {
        // iki yanda sandalye (yan karo boş, odanın içinde ve kapı yolunda değilse); zenginde döşemeli sandalye, örtülü masa
        const rich = lux, lx = (i % WW) - b.x, ly = Math.floor(i / WW) - b.y;
        const room = (x) => x >= 1 && x <= b.w - 2 && !W.obj[i + x - lx] && !(x === b.w >> 1 && ly >= b.h - 3);
        const chair = (x, flip) => { top(x - 2.5, cy - 1, 5, 4, (xx, yy) => (rich ? shT(rgb('#7a2430'), (hs(xx >> 1, yy >> 1, 3) - 0.5) * 0.1) : wood('#6a4428', xx, yy)), 5); front(x - 2.5, cy + 3, 5, 2, rgb('#3a2416'), cy + 5); front(x - 2.5 + (flip ? 4 : 0), cy - 5, 1, 4, rgb('#4a2e1a'), cy - 1); };
        if (room(lx - 1)) chair(cx - 11, false);
        if (room(lx + 1)) chair(cx + 11, true);
        const RS = 13, cloth = rich && o === O.TABLE;
        for (let yy = -RS; yy <= RS; yy++) for (let xx = -RS; xx <= RS; xx++) {
          const dd = Math.hypot(xx, yy) / RS; if (dd > 1) continue;
          let c;
          if (o === O.CARDTABLE) c = dd > 0.86 ? rgb(rich ? '#c8a040' : '#4a2e1a') : shT(rgb(rich ? '#1e5a34' : '#2e6a3a'), (hs(xx, yy, 4) - 0.5) * 0.08);
          else if (cloth) c = dd > 0.93 ? rgb('#d8d2c4') : dd > 0.84 && ((Math.atan2(yy, xx) * 6 / Math.PI + 12) % 1 < 0.5) ? rgb('#e4dccc') : shT(rgb('#f4f0e8'), (hs(xx >> 1, yy >> 1, 4) - 0.5) * 0.04);
          else { c = dd > 0.88 ? rgb('#4a2e1a') : wood('#7a5232', xx + 100, yy + 100, 3); if (dd > 0.8 && dd <= 0.88) c = shT(c, 0.18); }
          put(bx(cx) + xx, by(cy - 1) + yy, c, 8, UP, 0);
        }
        for (let yy = 0; yy < 4; yy++) for (let xx = -12; xx <= 12; xx++) put(bx(cx) + xx, by(cy - 1) + Math.round(RS * Math.sqrt(1 - (xx / RS) ** 2)) + yy, rgb('#2e1c10'), 7, SOUTH, 0);
        if (o === O.CARDTABLE) { for (const [qx, qy] of [[-3, -2], [1, -1], [-1, 2]]) top(cx + qx, cy - 1 + qy, 2, 2.6, (xx, yy) => (yy === by(cy - 1 + qy)) ? rgb('#c83030') : rgb('#f4f0e4'), 8.3); top(cx + 3, cy - 4, 1.6, 1.6, rgb('#c83030'), 8.4); top(cx - 4.6, cy, 1.6, 1.6, rgb('#3050c0'), 8.4); }
        else if (cloth) { top(cx - 2.6, cy - 2.4, 2.4, 2.4, rgb('#4a6a8a'), 10); top(cx - 2.8, cy - 3.6, 2.6, 1.8, rgb('#c83a4a'), 11); top(cx + 1.2, cy - 4.4, 1, 2.6, rgb('#f4ecd8'), 12); }
        else { if (h < 0.6) top(cx - 2.5, cy - 3, 2, 2.6, (xx, yy) => yy < by(cy - 2.4) ? rgb('#f4f0e4') : rgb('#d8a840'), 9.5); if (h > 0.4) top(cx + 1.5, cy - 4, 1.6, 3.6, rgb('#4a2a14'), 11); }
        // masada gaz lambası: gece yanar
        if (hs(cx, cy, 9) > 0.45) top(cx - 0.8, cy - 1.8, 1.6, 1.6, rgb('#f8e8b0'), 12, E_WIN);
        return;
      }
      case O.PIANO: {
        top(cx - 8, cy - 7, 16, 6, (x, y) => { const c = wood('#2e1c12', x, y, 16); return y < by(cy - 6.4) ? shT(c, 0.35) : c; }, 16);
        front(cx - 8, cy - 1, 16, 2, rgb('#1e120c'), cy + 1);
        top(cx - 7, cy + 1, 14, 3, (x) => ((x - bx(cx - 7)) % 4 === 0 ? rgb('#1a1a1a') : rgb('#f2eee2')), 9);
        front(cx - 8, cy + 4, 16, 3, rgb('#2a1a12'), cy + 7);
        top(cx + 4, cy - 10, 1.5, 3, rgb('#f0d880'), 18, E_WIN);
        return;
      }
      case O.STOVE: {
        top(cx - 5, cy - 5, 10, 4, (x, y) => (x + y) % 5 === 0 ? rgb('#4a4a50') : rgb('#2e2e34'), 10);
        front(cx - 5, cy - 1, 10, 6, (x, y) => { const v = (y - by(cy - 1)) / S; return v > 1.5 && v < 4 && Math.abs(x - bx(cx)) < 3 * S ? rgb(b.type === 'ruin' ? '#0e0c0a' : '#ff8a30') : rgb('#1e1e22'); }, cy + 5, (x, y) => { const v = (y - by(cy - 1)) / S; return v > 1.5 && v < 4 && Math.abs(x - bx(cx)) < 3 * S ? E_FIRE : 0; });
        front(cx - 1.5, cy - 16, 3, 11, (x) => x === bx(cx - 1.5) ? rgb('#5a5a5e') : rgb('#34343a'), cy + 11);
        if (lux) { top(cx - 5, cy - 5, 10, 0.6, rgb('#c8ccd0'), 10.5); front(cx - 5.5, cy + 4, 11, 1, rgb('#c8ccd0'), cy + 5); }   // nikel süsler
        top(cx + 2, cy - 7, 2.4, 2, rgb('#5a3a2a'), 12); top(cx + 4.2, cy - 6.6, 1, 0.6, rgb('#3a2416'), 12);   // cezve
        return;
      }
      case O.SHELF: {
        const fr = rgb(lux ? '#3a2014' : '#4a2e1a');
        front(cx - 7, cy - 7, 14, 13, (x, y) => {
          const u = (x - bx(cx - 7)) / S, v = (y - by(cy - 7)) / S; if (u < 1 || u > 13 || v < 0.8) return lux && v < 0.5 ? rgb('#c8a040') : fr;
          const r = Math.floor((v - 0.8) / 4), rv = (v - 0.8) - r * 4; if (rv > 3.2) return rgb('#6a4428');
          const k = Math.floor((u - 1) / 3), cols = ['#c8402c', '#e0c060', '#4a7aa8', '#6a9a4a', '#d8d0c0', '#8a5a2a'];
          const hc = hs(i, r * 4 + k, 5); if (rv < (1 - hc) * 1.2) return rgb('#2a1a10');
          const c = rgb(cols[Math.floor(hc * cols.length)]); return (u - 1) % 3 > 2.2 ? rgb('#2a1a10') : ((u - 1) % 3 < 0.6 ? shT(c, 0.25) : c);
        }, cy + 6);
        return;
      }
    }
    const tall = (x, y) => Math.max(0, (by(cy + 6) - y) / S);
    // ocaklı eşyalar: ateş renkli pikseller hep yanar; ayaklı lambanın abajuru gece yanar
    if (o === O.FIREPLACE || o === O.FORGE || o === O.OVEN) {
      stamp((g) => Spr.furn(g, o, cx, cy, W, i, b, h), cx - 16, cy - 16, 40, 32, tall, SOUTH, (c) => c[0] + c[1] + c[2] > 0.05, (c) => ((c[0] > 0.9 && c[2] < 0.5) || (c[0] > 0.62 && c[1] < 0.56 && c[2] < 0.3 && c[0] - c[1] > 0.25)) ? E_FIRE : 0);
      return;
    }
    if (o === O.LAMPSTAND) {
      stamp((g) => Spr.furn(g, o, cx, cy, W, i, b, h), cx - 16, cy - 16, 40, 32, tall, SOUTH, (c) => c[0] + c[1] + c[2] > 0.05, (c, x, y) => (wyOf(y) > cy - 14.2 && wyOf(y) < cy - 8.6 && Math.abs(wxOf(x) - cx) < 4.6 && c[0] > 0.6 ? E_WIN : 0));
      return;
    }
    // masalar ve vitrin: üstü düz (yukarı bakar), önü dikey
    if (o === O.BILLIARD || o === O.ROULETTE || o === O.DISPLAY) {
      const lip = o === O.DISPLAY ? cy + 0.5 : cy + 4, ht = o === O.DISPLAY ? 7 : 8;
      stamp((g) => Spr.furn(g, o, cx, cy, W, i, b, h), cx - 16, cy - 16, 40, 32, (x, y) => (wyOf(y) > lip ? Math.max(0, ht - (wyOf(y) - lip) * ht / 6) : ht), (x, y) => (wyOf(y) > lip ? SOUTH : UP), (c) => c[0] + c[1] + c[2] > 0.05);
      return;
    }
    // iki katlı yapının merdiveni yan duvara kadar uzanır (geniş kutu; js/world.js STAIR); yükseklik: zemin katta sahanlık
    // ve balkon üst kat hizasında, kol kuzeye doğru yükselir; üst katta döşeme hizasında. Kapı kanadı ve kanepe kendi boyunda
    if (o === O.STAIRS || o === O.STAIRSD || o === O.SOFA || o === O.RDOOR) {
      const SB = (x, y) => { const q = stairUV(b, wxOf(x), wyOf(y)); return q && q.u >= STAIR.FL && q.v >= STAIR.LAND ? 16 * clamp01((STAIR.V1 - q.v) / (STAIR.V1 - STAIR.LAND)) : 16; };
      const hf = o === O.STAIRS ? SB : o === O.STAIRSD ? () => 0.5 : o === O.SOFA ? (x, y) => (wyOf(y) > cy ? 7 : 4) : () => 10;
      stamp((g) => Spr.furn(g, o, cx, cy, W, i, b, h), cx - 20, cy - 16, 44, 32, hf, o === O.STAIRSD ? UP : SOUTH, (c) => c[0] + c[1] + c[2] > 0.05);
      return;
    }
    stamp((g) => Spr.furn(g, o, cx, cy, W, i, b, h), cx - 16, cy - 16, 40, 32, (x, y) => Math.max(0, (by(cy + 6) - y) / S), SOUTH, (c) => c[0] + c[1] + c[2] > 0.05);
  }
  // iç mekân: döşeme, duvar, mobilya (büyük bir saloon tek adımda onlarca ms sürerdi)
  function* interior(b, W, tg) {
    const step = pacer(tg);
    TG = tg; yield* interiorBase(b, tg, step, W);
    for (let ly = 1; ly < b.h; ly++) {
      for (let lx = 0; lx < b.w; lx++) {
        const tx = b.x + lx, ty = b.y + ly, i = ty * WW + tx, o = W.obj[i]; if (!o) continue;
        const cx = tx * TS + 8, cy = ty * TS + 8;
        if (isFurnO(o)) furniture(o, cx, cy, i, b, W);
        else if (!object(o, cx, cy, hash2(tx, ty, 77), W, tx, ty)) objectFallback(o, cx, cy, hash2(tx, ty, 77), W);
        LAYER = 0;
        yield* step();
      }
    }
  }

  /* ---------------- parça pişirme ---------------- */
  function* bake(W, cx, cy) {
    const ox = cx * HC, oy = cy * HC, n = HB * HB * 4;
    // alt katman zeminle baştan sona yazılır; üst katman boş (saydam) başlar
    const base = { c: take(Uint8ClampedArray, n), g: take(Uint8ClampedArray, n) }, over = { c: take(Uint8ClampedArray, n, true), g: take(Uint8ClampedArray, n, true) };
    const wout = { x0: ox, y0: oy, x1: ox + HC, y1: oy + HC };   // kıyı canlandırması (FX.water)
    yield* ground(W, ox, oy, base, wout);
    // raylar ve yassı süsler (ot, çiçek, ekin, kemik...) 2D çizimle, iki kat ölçekte; geçici tuval havuzdan (yol sıfırlanır,
    // çizim durumu save/restore ile hep varsayılana döner, pikseller putImageData ile baştan yazılır)
    const cv = CVP.pop() || makeCanvas(HB, HB), gc = cv.getContext('2d', { willReadFrequently: true });
    gc.beginPath();
    gc.putImageData(new ImageData(base.c, HB, HB), 0, 0);
    let step = pacer(null);
    yield* step(true);
    // 2D çizim tuvalde birikir, asıl maliyet okumada ödenir: 1 piksellik okuma birikeni o adımda çizdirir
    const flushDraw = () => gc.getImageData(0, 0, 1, 1);
    gc.save(); gc.scale(S, S); gc.translate(-ox, -oy);
    for (const r of W.rails) W.drawRail(gc, r, ox - 128, oy - 128);
    flushDraw(); yield* step();
    const tx0 = (ox >> 4) - 3, ty0 = (oy >> 4) - 3, tx1 = ((ox + HC) >> 4) + 3, ty1 = ((oy + HC) >> 4) + 4;
    const tall = [];
    for (let ty = ty0; ty < ty1; ty++) {
      let drawn = false;
      for (let tx = tx0; tx < tx1; tx++) {
        if (!W.inb(tx, ty)) continue;
        const i = ty * WW + tx, o = W.obj[i];
        if (!o || isHerbO(o) || o === O.ARTIFACT || (W.flags[i] & 16)) continue;
        if (o === O.TUFT || o === O.FLOWERS || o === O.REED || o === O.CROP || o === O.DRYBUSH || o === O.BONES || o === O.CAMPFIRE || o === O.FLOWERBED || o === O.BIGBONES || o === O.SEEP) { if (o !== O.TUFT) { Spr.object(gc, gc, o, tx * TS + 8, ty * TS + 8, hash2(tx, ty, 77), W); drawn = true; } else tall.push([ty, tx, o]); }
        else tall.push([ty, tx, o]);
      }
      if (drawn) flushDraw();
      yield* step();
    }
    gc.restore();
    yield* step(true);
    base.c.set(gc.getImageData(0, 0, HB, HB).data);
    if (CVP.length < 3) CVP.push(cv);
    yield* step(true);
    // çizim hedefi her adımda yeniden kurulur: araya eşzamanlı başka bir pişirme (görünür parça, bina örtüsü) girebilir
    const tg = { c: base.c, g: base.g, w: HB, h: HB, ox, oy, o: over };
    // iç mekânlar (döşeme, duvar, mobilya): içeri girince cephe kalkar, bunlar görünür
    for (const b of W.buildings) {
      if (!b.enter) continue;
      const X = b.x * TS, Y = b.y * TS;
      if (!(X + b.w * TS < ox || X > ox + HC || Y + b.h * TS < oy || Y > oy + HC)) { tg.o = null; yield* interior(b, W, tg); tg.o = over; yield 0; }
      // arka ofisin içi (çizim kaydı ofisin kendi sıralarıyla: annexB(b, true))
      const A = annexOn(b) && annexB(b, true);
      if (A && !((A.x + A.w) * TS < ox || A.x * TS > ox + HC || Y < oy || A.y * TS > oy + HC)) { tg.o = null; yield* interior(A, W, tg); tg.o = over; yield 0; }
    }
    // nesneler: kuzeyden güneye
    tall.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    step = pacer(tg);
    for (const [ty, tx, o] of tall) {
      const x = tx * TS + 8, y = ty * TS + 8, hh = hash2(tx, ty, 77);
      TG = tg; LAYER = 0;
      if (!object(o, x, y, hh, W, tx, ty)) objectFallback(o, x, y, hh, W);
      yield* step();
    }
    LAYER = 0; TG = null;
    // atılan parçaların tuvalleri yeniden kullanılır (putImageData bütün pikselleri yazar)
    const mk = (arr) => { const c = FREE.pop() || makeCanvas(HB, HB); c.getContext('2d').putImageData(new ImageData(arr, HB, HB), 0, 0); return c; };
    const bc = mk(base.c); yield 0;
    const bg = mk(base.g); yield 0;
    // üst katman boşsa (ağaçsız, çatısız parça) tuval açılmaz: bellek yarıya iner
    let any = false; for (let i = 3; i < n; i += 4) if (over.c[i]) { any = true; break; }
    const oc = any ? mk(over.c) : null; if (any) yield 0;
    const og = any ? mk(over.g) : null;
    give(base.c); give(base.g); give(over.c); give(over.g);
    return { bc, bg, oc, og, used: 0, w: wout.n || (wout.dash && wout.dash.length) ? wout : null };
  }
  const chunks = new Map(), jobs = new Map();
  let world = null;
  /* Önbellek görünen parçaları ve çevresindeki halkayı her zaman tutar: sığa (cap) bu alanın parça sayısına göre büyür.
     Sabit 28 parçada büyük ekranda ya da küçük piksel ölçeğinde halka (6x5 = 30 parça ve üstü) sığmıyor, yeni pişen
     parça halkadakini hatta görüneni atıyor, aynı parçalar durmadan yeniden pişiyordu. Gerekince en uzaktaki parça atılır;
     tuvalleri bir sonraki karede yeni parçalarda yeniden kullanılır (yeni tuval açılıp eskisi çöpe gitmez). */
  let cap = 28;
  const NEED = [0, 0, -1, -1], FREE = [], FREE_NEXT = [];
  function chunk(W, cx, cy, sync) {
    const key = cy * 1024 + cx;
    let c = chunks.get(key);
    if (c) { c.used = performance.now(); return c; }
    let j = jobs.get(key);
    if (!sync) { if (!j) jobs.set(key, { gen: bake(W, cx, cy), spent: 0 }); return null; }
    if (!j) j = { gen: bake(W, cx, cy), spent: 0 };
    const t0 = performance.now();
    let r; do { r = j.gen.next(); } while (!r.done);
    jobs.delete(key); learn('chunk', j.spent + performance.now() - t0); stat.sync++;
    return store(key, r.value);
  }
  function store(key, c) {
    c.used = performance.now(); chunks.set(key, c);
    if (chunks.size > cap) {
      let ok = -1, od = -1, ot = Infinity;
      for (const [k, v] of chunks) {
        const kx = k % 1024, ky = (k - kx) / 1024, d = Math.max(0, kx - NEED[2], NEED[0] - kx) + Math.max(0, ky - NEED[3], NEED[1] - ky);
        if (d > od || (d === od && v.used < ot)) { od = d; ot = v.used; ok = k; }
      }
      const old = chunks.get(ok); chunks.delete(ok);
      for (const cv of [old.bc, old.bg, old.oc, old.og]) if (cv && FREE.length + FREE_NEXT.length < 12) FREE_NEXT.push(cv);
    }
    return c;
  }
  /* Arka plan işleri (parça ve bina örtüsü pişirme). Ortalama süreleri biten işlerden ölçülür. */
  const cost = { chunk: 60, cover: 15 };
  const learn = (kind, ms) => { cost[kind] += (ms - cost[kind]) * 0.25; };
  // bekleyen işler, görünür olacakları sıraya göre: [görüş alanına uzaklık (piksel), tür, anahtar, iş]
  function queue(x0, y0, x1, y1) {
    const gap = (ax, ay, bx2, by2) => Math.max(0, ax - x1, x0 - bx2, ay - y1, y0 - by2), q = [];
    for (const [k, j] of jobs) { const cx = k % 1024, cy = (k - cx) / 1024; q.push([gap(cx * HC, cy * HC, (cx + 1) * HC, (cy + 1) * HC), 'chunk', k, j]); }
    for (const [b, j] of coverJobs) { const X = b.x * TS, Y = b.y * TS; q.push([gap(X - 50, Y - 80, X + b.w * TS + 50, Y + b.h * TS + 30), 'cover', b, j]); }
    return q.sort((a, b) => a[0] - b[0]);
  }
  /* Bütçe: kare aralığının küçük bir payı (base). Görüş alanına yaklaşan bir iş bu payla yetişmeyecekse (görününce tek
     seferde pişer, kare donar: yavaş cihazda dörtnala giderken), kalan işi görünür olana kadarki karelere yayılır;
     en çok bir kare süresi. */
  let camV = 0, camLX = null, camLY = null;
  function jobBudget(q, base, C, dt, fm) {
    if (camLX !== null && dt > 0) camV += (Math.min(2000, Math.hypot(C.x - camLX, C.y - camLY) / dt) - camV) * 0.2;
    camLX = C.x; camLY = C.y;
    const step = Math.max(0.25, camV * fm / 1000);   // kameranın kare başına ilerlediği piksel
    let need = 0, acc = 0;
    for (const [d, kind, , j] of q) { acc += Math.max(cost[kind] * 0.25, cost[kind] - j.spent); need = Math.max(need, acc / Math.max(1, d / step)); }
    return Math.max(base, Math.min(need, fm));
  }
  function runJobs(ms, q) {
    const t0 = performance.now();
    for (const [, kind, k, j] of q) {
      const map = kind === 'chunk' ? jobs : coverJobs;
      if (map.get(k) !== j) continue;   // bu arada eşzamanlı bitirildi
      while (true) {
        const ts = performance.now(), r = j.gen.next(); j.spent += performance.now() - ts;
        if (r.done) {
          map.delete(k); learn(kind, j.spent);
          if (kind === 'chunk') store(k, r.value); else { k._hy = r.value; TG = null; }
          break;
        }
        if (performance.now() - t0 > ms) return;
      }
      if (performance.now() - t0 > ms) return;
    }
  }
  function flush(W) {
    chunks.clear(); jobs.clear(); coverJobs.clear();
    if (W) { W._hyGen = (W._hyGen || 0) + 1; }
    SPR.clear(); sprCount = 0;
  }

  /* ---------------- canlılar: şekil değerlendirici, önbellekli sprite ----------------
     parça: { e: [cx, cy, rx, ry] elips | c: [x0, y0, x1, y1, r] kapsül, col (renk ya da (lx, ly) => renk), h, dome,
     tex ((lx, ly) => ışık sapması) } (yerel: x ileri, y sağ). Her pikselde en üstteki parça; normali sol üstten gelen ışıkla
     5 tonlu basamağa dökülür (gölge mora, ışık sarıya kayar; sınırlar sıralı titreşimli), daha yüksek parçanın gölgesi
     alttakine düşer, belirgin yükseklik farkında iç çizgi (baş omuzdan, kol gövdeden ayrı okunur), dış hat siyah değil
     komşu rengin koyusu. dens: dünya pikseli başına piksel (Melez 2, Klasik 1); inner: iç çizginin yükseklik eşiği. */
  const SHD = [46 / 255, 36 / 255, 66 / 255], HIL = [1, 244 / 255, 210 / 255], INK = [16 / 255, 10 / 255, 8 / 255];
  const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
  const SLX = -0.45, SLY = -0.585, SLZ = 0.675;
  let LO = false;
  // değer gürültüsü (yumuşak, 0-1): giysi dokusu, saç telleri
  const vn = (x, y, s) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hs(xi, yi, s), b = hs(xi + 1, yi, s), c = hs(xi, yi + 1, s), d = hs(xi + 1, yi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  // rengin k'inci tonu (0 en koyu, 2 kendisi, 4 en açık) d'ye yazılır; ink > 0 ise mürekkeple karışır (çizgiler)
  function toneTo(d, o, r, g, b, k, ink) {
    if (k !== 2) {
      const lum = 0.3 * r + 0.59 * g + 0.11 * b;
      if (k < 2) {
        const t = k ? 0.16 : 0.42;
        let R = r + (SHD[0] - r) * t, Gr = g + (SHD[1] - g) * t, B = b + (SHD[2] - b) * t;
        const l2 = 0.3 * R + 0.59 * Gr + 0.11 * B, lim = lum * (k ? 0.93 : 0.8);
        if (l2 > lim) { const f = l2 > 0 ? lim / l2 : 0; R *= f; Gr *= f; B *= f; }   // koyu renkte de gölge koyu kalır
        r = R; g = Gr; b = B;
      } else {
        const t = (k === 3 ? 0.2 : 0.42) * (0.55 + 0.45 * Math.min(1, lum * 1.6));   // koyu renkte ışık ölçülü
        r += (HIL[0] - r) * t; g += (HIL[1] - g) * t; b += (HIL[2] - b) * t;
      }
    }
    if (ink) { r += (INK[0] - r) * ink; g += (INK[1] - g) * ink; b += (INK[2] - b) * ink; }
    d[o] = r * 255; d[o + 1] = g * 255; d[o + 2] = b * 255; d[o + 3] = 255;
  }
  function sprite(parts, ang, dens = S, inner = 2.2, water = 0) {
    let R = 0; for (const p of parts) { const q = p.e ? Math.hypot(p.e[0], p.e[1]) + Math.max(p.e[2], p.e[3]) : p.b ? Math.hypot(p.b[0], p.b[1]) + Math.hypot(p.b[2], p.b[3]) : Math.max(Math.hypot(p.c[0], p.c[1]), Math.hypot(p.c[2], p.c[3])) + p.c[4]; R = Math.max(R, q); }
    const half = Math.ceil((R + 1.5) * dens), size = half * 2, n = size * size, ca = Math.cos(ang), sa = Math.sin(ang), texK = dens < 2 ? 0.35 : 1;
    if (dens < 2) inner = Math.max(inner, 4.5);   // 1x'te kol-gövde çizgisi kalın düşer: yalnız baş ve şapka omuzdan ayrılır
    const id = new Int16Array(n).fill(-1), hh = new Float32Array(n), NX = new Float32Array(n), NY = new Float32Array(n), DD = new Float32Array(n);
    // parça parça tarama: her parça yalnız kendi sınır kutusundaki pikselleri dener (yükseklik tamponu; eşitlikte önceki
    // parça kalır). Piksel başına bütün parçaları denemekten kat kat hızlı: atın 30 parçası çoğunlukla küçük.
    for (let pi = 0; pi < parts.length; pi++) {
      const p = parts[pi], dome = p.dome || 0;
      let ax0, ax1, ay0, ay1;
      if (p.e) { ax0 = p.e[0] - p.e[2]; ax1 = p.e[0] + p.e[2]; ay0 = p.e[1] - p.e[3]; ay1 = p.e[1] + p.e[3]; }
      else if (p.b) { ax0 = p.b[0] - p.b[2]; ax1 = p.b[0] + p.b[2]; ay0 = p.b[1] - p.b[3]; ay1 = p.b[1] + p.b[3]; }
      else { const K = p.c; ax0 = Math.min(K[0], K[2]) - K[4]; ax1 = Math.max(K[0], K[2]) + K[4]; ay0 = Math.min(K[1], K[3]) - K[4]; ay1 = Math.max(K[1], K[3]) + K[4]; }
      // yerel kutunun köşeleri sprite eksenine (dünya = döndürülmüş yerel)
      let X0 = 1e9, X1 = -1e9, Y0 = 1e9, Y1 = -1e9;
      for (let k = 0; k < 4; k++) { const lx = k & 1 ? ax1 : ax0, ly = k & 2 ? ay1 : ay0, wx = lx * ca - ly * sa, wy = lx * sa + ly * ca; if (wx < X0) X0 = wx; if (wx > X1) X1 = wx; if (wy < Y0) Y0 = wy; if (wy > Y1) Y1 = wy; }
      const px0 = Math.max(0, Math.floor(X0 * dens + half - 0.5)), px1 = Math.min(size - 1, Math.ceil(X1 * dens + half - 0.5));
      const py0 = Math.max(0, Math.floor(Y0 * dens + half - 0.5)), py1 = Math.min(size - 1, Math.ceil(Y1 * dens + half - 0.5));
      for (let y = py0; y <= py1; y++) {
        const wy = (y + 0.5 - half) / dens;
        for (let x = px0; x <= px1; x++) {
          const wx = (x + 0.5 - half) / dens, lx = wx * ca + wy * sa, ly = -wx * sa + wy * ca;
          let dd, nx, ny;
          if (p.e) { const E = p.e, ux = (lx - E[0]) / E[2], uy = (ly - E[1]) / E[3]; dd = ux * ux + uy * uy; if (dd > 1) continue; nx = ux; ny = uy; }
          else if (p.b) {   // kutu (sandık, kâğıt): düz üst, kenarda pah
            const B = p.b, ux = (lx - B[0]) / B[2], uy = (ly - B[1]) / B[3], ax = Math.abs(ux), ay = Math.abs(uy); if (ax > 1 || ay > 1) continue;
            dd = Math.max(ax, ay) ** 6; nx = ax >= ay ? Math.sign(ux) * dd : 0; ny = ay > ax ? Math.sign(uy) * dd : 0;
          }
          else { const K = p.c, kx = K[0], ky = K[1], vx = K[2] - kx, vy = K[3] - ky, r = K[4], t = clamp01(((lx - kx) * vx + (ly - ky) * vy) / (vx * vx + vy * vy || 1)), qx = lx - kx - vx * t, qy = ly - ky - vy * t; dd = (qx * qx + qy * qy) / (r * r); if (dd > 1) continue; nx = qx / r; ny = qy / r; }
          const h = p.h - dome * dd, i = y * size + x;
          if (id[i] >= 0 && h <= hh[i]) continue;
          id[i] = pi; hh[i] = h; NX[i] = nx; NY[i] = ny; DD[i] = dd;
        }
      }
    }
    // ışık ve renk: yalnız kazanan parçanın normali ve rengi
    const lit = new Float32Array(n), col = new Float32Array(n * 3);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const i = y * size + x, pi = id[i]; if (pi < 0) continue;
      const p = parts[pi], wx = (x + 0.5 - half) / dens, wy = (y + 0.5 - half) / dens, lx = wx * ca + wy * sa, ly = -wx * sa + wy * ca;
      const s = Math.min(1.1, Math.max(0.12, (p.dome || 0) / 2.6)), nz = Math.sqrt(Math.max(0.04, 1 - DD[i])), nx = NX[i] * s, ny = NY[i] * s, nl = Math.hypot(nx, ny, nz);
      let L = ((nx * ca - ny * sa) * SLX + (nx * sa + ny * ca) * SLY + nz * SLZ) / nl;
      if (p.tex) L += p.tex(lx, ly) * texK;
      const c = typeof p.col === 'function' ? p.col(lx, ly) : p.col;
      lit[i] = L; col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
    }
    const cv = makeCanvas(size, size), g = cv.getContext('2d'), img = g.createImageData(size, size), d = img.data;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const i = y * size + x, o = i * 4, me = id[i];
      if (me < 0) {
        // seçici dış hat: komşu parçanın en koyu tonu
        const nb = x + 1 < size && id[i + 1] >= 0 ? i + 1 : x > 0 && id[i - 1] >= 0 ? i - 1 : y + 1 < size && id[i + size] >= 0 ? i + size : y > 0 && id[i - size] >= 0 ? i - size : -1;
        if (nb >= 0) toneTo(d, o, col[nb * 3], col[nb * 3 + 1], col[nb * 3 + 2], 0, 0.55);
        continue;
      }
      const lo = hh[i] - inner;
      if ((x + 1 < size && id[i + 1] >= 0 && id[i + 1] !== me && hh[i + 1] < lo) || (x > 0 && id[i - 1] >= 0 && id[i - 1] !== me && hh[i - 1] < lo) ||
        (y + 1 < size && id[i + size] >= 0 && id[i + size] !== me && hh[i + size] < lo) || (y > 0 && id[i - size] >= 0 && id[i - size] !== me && hh[i - size] < lo)) {
        toneTo(d, o, col[i * 3], col[i * 3 + 1], col[i * 3 + 2], 0, 0.35); continue;
      }
      let L = lit[i] + (BAY[((y & 3) << 2) | (x & 3)] - 0.5) * 0.04;
      // daha yüksek komşu parçanın sol üstten düşen gölgesi
      if (x > 0 && y > 0) { const u = i - size - 1; if (id[u] >= 0 && id[u] !== me && hh[u] > hh[i] + 1.1) L -= 0.32; }
      toneTo(d, o, col[i * 3], col[i * 3 + 1], col[i * 3 + 2], L < 0.12 ? 0 : L < 0.36 ? 1 : L < 0.72 ? 2 : L < 0.88 ? 3 : 4, 0);
    }
    // Yükseklik tamponundaki su altı piksellerini sığda renklendir, derinde gizle.
    if (water) for (let i = 0; i < n; i++) {
      const sub = water - hh[i], o = i * 4;
      if (sub <= 0 || !d[o + 3]) continue;
      const f = Math.min(1, sub / 3);
      d[o] += (62 - d[o]) * f; d[o + 1] += (122 - d[o + 1]) * f;
      d[o + 2] += (133 - d[o + 2]) * f; d[o + 3] *= 1 - f;
    }
    g.putImageData(img, 0, 0);
    return { c: cv, h: half, d: dens };
  }
  // ışık sapması dokuları: giysi, saç telleri, kıvırcık, at kuyruğu ve yelesi
  const cloth = (lx, ly) => (vn(lx * 1.2 + 40, ly * 1.2 + 40, 7) - 0.5) * 0.07;
  const strands = (lx, ly) => Math.sin(ly * 2.6 + vn(lx * 2 + 40, ly * 2 + 40, 5) * 3) * 0.16;
  const curls = (lx, ly) => (vn(lx * 1.9 + 40, ly * 1.9 + 40, 3) - 0.5) * 0.42;
  const HNOSE = rgb('#1a100a'), HEYE = rgb('#140c08'), HWHITE = rgb('#efe9dc');
  const BOOT = rgb('#3b2818'), LEATHER = rgb('#5c3c24'), GRIP = rgb('#2c2018'), IRON = rgb('#2a2a2e'), WOOD = rgb('#5a3e26'), ROPE = rgb('#c8a870'), RED = rgb('#a8281f');
  const armCol = (coat) => mix(coat, SHD, 0.06);
  function humanParts(L, st) {
    const coat = rgb(L.coat), pants = rgb(L.pants), skin = rgb(L.skin), shirt = rgb(L.shirt);
    if (st.ground) return groundParts(L,st.ground,coat,pants,shirt,skin);
    if (st.sit !== undefined || st.kneel) return lowParts(L, st);
    if (st.lying) return lyingParts(L, st);
    const mv = st.riding ? 0 : st.mv, sw = Math.sin(st.walk || 0) * 2.7 * mv, P = [];
    // bacaklar ve çizmeler: yürürken öne arkaya
    if (!st.riding) for (const sd of [-1, 1]) {
      const f = -sd * sw;
      P.push({ c: [-0.6, sd * 1.65, f + 0.4, sd * 1.85, 1.05], col: pants, h: 7, dome: 1.2, tex: cloth });
      P.push({ e: [f + 1.3, sd * 1.85, 1.35, 0.95], col: BOOT, h: 8, dome: 1 });
    }
    if (L.coatLen) P.push({ e: [-2.4, 0, 2.6 + L.coatLen * 1.6, 4.3], col: sh(coat, -0.08), h: 13, dome: 2.4, tex: cloth });
    // gövde: geniş omuzlar; önde açık ceketin arasından gömlek
    P.push({ e: [-0.3, 0, 2.8, 4.4], col: (x, y) => (x > 0.9 && Math.abs(y) < 0.75 + (x - 0.9) * 0.4) ? shirt : coat, h: 18, dome: 3.2, tex: cloth });
    if (st.backGun) P.push({ c: [-3.4, -3.4, -1.3, 4.2, 0.62], col: rgb('#4a3020'), h: 18.4, dome: 0.5 });   // sırtta tüfek
    if (st.reload) reloadParts(P, L, st, coat, skin);
    else if (st.act) actParts(P, L, st, coat, skin, sw);
    else if (st.ropeH) {
      // kement ipi elde: sağ el ipin yönüne uzanır (ip arkadaysa geride sürükler; fırlatışta baş üstünden öne iner);
      // ip tam bu elden çıkar (Rope.holdLocal). Sol kol serbest, binerken dizginde
      const h = st.ropeH;
      armPart(P, coat, skin, 1, h[0], h[1], h[3]);
      if (st.riding) armPart(P, coat, skin, -1, 4.8, -2.4, 18.6); else hangArm(P, coat, skin, -1, sw);
    } else if (st.aim && (st.wk === 'fists' || st.wk === 'knife')) {
      // yumruk ya da bıçakla saldırı duruşu: iki el önde (silah yok), vuruşta öndeki el uzanır
      const s3 = st.swing > 0.2 ? 3 : 0;
      armPart(P, coat, skin, -1, 4.5 + s3, -2, 19); armPart(P, coat, skin, 1, 4.5, 2.5, 19);
      if (st.wk === 'knife') P.push({ c: [5.4 + s3, -2.1, 9 + s3, -2.1, 0.5], col: rgb('#c8ccd0'), h: 19.8, dome: 0.3 });
    } else if (st.aim && (st.wk === 'throw' || st.wk === 'lasso') && st.thr !== undefined) {
      // fırlatış: kol arkadan (kementte baş üstünden) öne savrulur
      const [hx, hy] = Juice.throwHand(st.wk, st.thr);
      armPart(P, coat, skin, 1, hx, hy, st.wk === 'lasso' && st.thr < 0.3 ? 30 : 19); downArm(P, coat, skin, -1, 0);
    } else if (st.aim && st.wk === 'lasso') {
      // ilmeği başın üstünde çevirir: el başın üstünde (ilmek dünyada, Juice.throwOver)
      armPart(P, coat, skin, 1, 1.2, 2.4, 30); downArm(P, coat, skin, -1, 0);
    } else if (st.aim && st.wk === 'throw') {
      // dinamit: kol geride, elde fitili yanan çubuk (kıvılcım çizimde ayrı)
      armPart(P, coat, skin, 1, -2, 7, 18.6); downArm(P, coat, skin, -1, 0);
      P.push({ c: [-3, 7.7, 0, 7.7, 0.7], col: rgb('#c03020'), h: 19.2, dome: 0.5 });
    } else if (st.aim && st.wk) {   // Klasik'teki gibi: silahsız doğrultma (soygun) kolları değiştirmez
      const lng = st.wk === 'long', bow = st.wk === 'bow';
      if (bow) {
        // yay yayı ve geriye çekilen kiriş
        const d = st.draw || 0, bw = rgb('#6a4a28');
        armPart(P, coat, skin, -1, 7.8, -0.2, 19); armPart(P, coat, skin, 1, 2 - d * 2, 0.6, 19.2);
        P.push({ c: [7.6, -5.6, 8.8, -2.4, 0.6], col: bw, h: 19.8, dome: 0.4 }); P.push({ c: [8.8, -2.4, 8.8, 2.4, 0.6], col: bw, h: 19.8, dome: 0.4 }); P.push({ c: [8.8, 2.4, 7.6, 5.6, 0.6], col: bw, h: 19.8, dome: 0.4 });
        P.push({ c: [7.6, -5.4, 2 - d * 2, 0, 0.25], col: rgb('#d8d0c0'), h: 20 }); P.push({ c: [7.6, 5.4, 2 - d * 2, 0, 0.25], col: rgb('#d8d0c0'), h: 20 });
      } else if (lng) {
        // tüfek omuzda: dipçik sağ omuzda, sol el namluda
        armPart(P, coat, skin, -1, 7.2, -0.2, 19.2); armPart(P, coat, skin, 1, 3.4, 1.6, 19.2, 1.8, 4.6);
        P.push({ c: [-0.6, 1.1, 6.2, 0.8, 1.0], col: WOOD, h: 19.6, dome: 0.6 }); P.push({ c: [6, 0.8, 15, 0.8, 0.55], col: IRON, h: 20.2, dome: 0.4 });
      } else {
        // tabanca iki elle önde
        armPart(P, coat, skin, -1, 6.4, -0.5, 19); armPart(P, coat, skin, 1, 6.4, 0.5, 19);
        P.push({ c: [7.2, 0, 11.8, 0, 0.62], col: IRON, h: 19.9, dome: 0.4 }); P.push({ e: [8, 0, 0.95, 0.85], col: rgb('#3a3a40'), h: 20.1, dome: 0.5 });
      }
    } else if (st.riding) {
      // Eller eyer kaşının iki yanında.
      armPart(P, coat, skin, -1, 3.45, -0.9, 17.4); armPart(P, coat, skin, 1, 3.45, 0.9, 17.4);
    } else {
      const swg = st.swing || 0;
      if (!swg && !st.hold && st.anim && gestureParts(P, st, coat, skin, sw)) { /* jest (Klasik'te de elinde yük varken jest yok) */ }
      else if (!swg && !st.hold && st.gait === 'cane') {
        // baston: sol kol sallanır, sağ el önde bastona dayanır
        hangArm(P, coat, skin, -1, sw);
        const tip = 6.2 + Math.max(0, sw) * 0.6;
        armPart(P, coat, skin, 1, 3, 5.2, 18.2);
        P.push({ c: [3, 5.2, tip, 6.2, 0.45], col: rgb('#4a3220'), h: 9, dome: 0.3 });
      } else if (st.hold === 'rod') {
        // olta: iki eli önde, sap sağ elde (kamış ve misina dünyada, Juice.fishDraw)
        armPart(P, coat, skin, -1, 4.6, -0.6, 18.6); armPart(P, coat, skin, 1, 5.8, 1.4, 18.6);
      } else if (st.hold === 'crate') {
        // iki eliyle önünde sandık taşır
        armPart(P, coat, skin, -1, 3.7, -3.3, 18.6); armPart(P, coat, skin, 1, 3.7, 3.3, 18.6);
        P.push({ b: [6.1, 0, 2.7, 3.6], col: (x, y) => Math.abs(y) < 0.35 || Math.abs(x - 6.1) < 0.3 ? rgb('#6a4626') : rgb('#9a6e40'), h: 21, dome: 0.8 });
      } else {
        hangArm(P, coat, skin, -1, sw);
        if (swg) {
          // vuruş: sağ kol öne uzanır (bıçakla kesik)
          const hx = 5.2 + swg * 2.2, hy = 1.3;
          armPart(P, coat, skin, 1, hx, hy, 18.8);
          if (st.wk === 'knife') P.push({ c: [hx + 0.6, hy - 0.4, hx + 4.4, hy - 0.4, 0.5], col: rgb('#c8ccd0'), h: 19.6, dome: 0.3 });
        } else hangArm(P, coat, skin, 1, sw);
        if (st.hasGun) { P.push({ e: [-0.7, 4.25, 1.5, 0.85], col: LEATHER, h: 16.4, dome: 0.8 }); P.push({ e: [0.35, 4.35, 0.62, 0.5], col: GRIP, h: 17, dome: 0.4 }); }   // belde kılıf
        if (st.hold === 'broom') { P.push({ c: [1.9, 3.9, 9, 7, 0.45], col: rgb('#8a6a44'), h: 9, dome: 0.3 }); P.push({ e: [9.6, 7.2, 1.4, 2.4], col: rgb('#c8a860'), h: 8, dome: 0.8, tex: strands }); }
        else if (st.hold === 'paper') P.push({ b: [0.4, 5.6, 2.3, 1.3], col: (x, y) => Math.abs(y - 5.35) < 0.18 || Math.abs(y - 6.0) < 0.18 ? rgb('#8a8478') : rgb('#d8d0bc'), h: 19.2, dome: 0.3 });
      }
    }
    headParts(P, L, 0, st);
    return P;
  }
  /* Yerde yatan beden (ölü, yaralı, bağlı, uyuyan): gövde, bacaklar ve çizmeler, kollar yanda, baş */
  function lyingParts(L, st) {
    const coat = rgb(L.coat), pants = rgb(L.pants), skin = rgb(L.skin), shirt = rgb(L.shirt), hair = rgb(L.hairNow || L.hair), P = [];
    const bnd = st.tied || st.lasso, ak = bnd ? 0.88 : 1;   // ipli: kollar gövdeye bağlı
    for (const sd of [-1, 1]) {
      P.push({ c: [-3.6, sd * 1.45 * (st.tied ? 0.8 : 1), -8.2, sd * 1.7 * (st.tied ? 0.7 : 1), 1.0], col: pants, h: 3, dome: 1, tex: cloth });
      P.push({ e: [-9, sd * 1.75 * (st.tied ? 0.7 : 1), 1.0, 0.95], col: BOOT, h: 3.6, dome: 0.8 });
      P.push({ c: [2.4, sd * 3.5 * ak, -1.2, sd * 4.5 * ak, 0.95], col: armCol(coat), h: 4.6, dome: 0.9, tex: cloth });
      P.push({ e: [-1.8, sd * 4.65 * ak, 0.8, 0.78], col: skin, h: 4.8, dome: 0.6 });
    }
    P.push({ e: [0, 0, 5.2, 3.3], col: (x, y) => (x > 1.4 && Math.abs(y) < 0.7 + (x - 1.4) * 0.25) ? shirt : coat, h: 5, dome: 2.2, tex: cloth });
    // başın arkası saç, yüzü yukarı (şapkası düşmüş)
    P.push({ e: [5.7, 0, 2.3, 2.25], col: (x, y) => x > 6.7 - Math.abs(y) * 0.45 || Math.abs(y) > 1.75 ? hair : skin, h: 5.6, dome: 1.6, tex: (x, y) => x > 6.7 - Math.abs(y) * 0.45 ? strands(x, y) : 0 });
    P.push({ e: [5.5, 0, 0.45, 0.4], col: mix(skin, SHD, 0.1), h: 7.3, dome: 0.3 });
    if (bnd) {
      // ip gövdeyi sarar: göğüste kolların üstünden iki sargı; bağlıysa ayak bileklerinde de iki sargı (bükümlü, iki ton)
      const tw = (lx, ly) => (Math.floor((lx + ly) * 1.5) & 1) ? ROPE : sh(ROPE, -0.24);
      for (const x of [1.3, -0.1]) P.push({ c: [x, -5.1, x - 0.15, 5.1, 0.5], col: tw, h: 6.4, dome: 0.5 });
      if (st.tied) for (const x of [-7.95, -7.15]) P.push({ c: [x, -2.6, x, 2.6, 0.42], col: tw, h: 4.4, dome: 0.4 });
    }
    if (st.sleep !== undefined) {
      // uyku: başı eyerde, battaniye ayaklardan göğse (göğüs nefesle kabarır), şapka yüzünde
      const bc = rgb(st.blanket || '#6a3a2a'), bd = sh(bc, -0.22), b = st.sleep;
      P.push({ e: [8.2, 0, 1.9, 3.4], col: (x) => x > 7.8 ? rgb('#7a5430') : rgb('#5a3a20'), h: 3.5, dome: 1.5 });
      P.push({ e: [-4, 0, 6.6, 4.1], col: (x) => (Math.abs(x + 7) < 0.45 || Math.abs(x + 3) < 0.45) ? bd : bc, h: 6, dome: 2.5, tex: cloth });
      P.push({ e: [0.6, 0, 2.6 + b * 0.25, 3.7 + b * 0.3], col: sh(bc, 0.08), h: 6.4 + b * 0.6, dome: 2, tex: cloth });
      if (L.hat && L.hat !== 'none') { const hc = rgb(hatColor(L.hat, L.hatCol)); P.push({ e: [6, 0, 2.3, 3.2], col: (x, y) => Math.hypot((x - 6.2) / 1.3, y / 1.9) < 1 ? sh(hc, -0.15) : hc, h: 6.8, dome: 1.2 }); }
    }
    return P;
  }
  /* Baş: maske, şapka ya da saç (tel tel, kıvırcık; uzun saç, at kuyruğu, topuz, örgü), kulak, burun, sakal. hx başın
     gövdeye göre öne/arkaya kayması (diz çökerken öne eğik, otururken doğrulan); st.head baş çevirme, st.hatK şapka düzeltme */
  function headParts(P, L, hx, st) {
    const skin = rgb(L.skin), hair = rgb(L.hairNow || L.hair), hk = (st && st.hatK) || 0, hr = (st && st.head) || 0;
    // baş, gövdeden bağımsız döner (boşta etrafa bakma, birine bakma): başın yerel noktası gövdeye, gövde noktası başa
    const cr = Math.cos(hr), sr = Math.sin(hr);
    const R = (x, y) => [hx + x * cr - y * sr, x * sr + y * cr];
    const loc = (x, y) => { const X = x - hx; return [X * cr + y * sr, -X * sr + y * cr]; };
    const F = (f) => typeof f === 'function' ? (x, y) => { const q = loc(x, y); return f(q[0], q[1]); } : f;
    const E = (x, y, rx, ry, col, h, dome, tex) => { const a = R(x, y); P.push({ e: [a[0], a[1], rx, ry], col: F(col), h, dome, tex: tex ? F(tex) : null }); };
    const hs = L.hairStyle | 0, fem = L.sex === 'f', dk = sh(hair, -0.18), lift = hk * 1.5;
    const long = fem ? [0, 1, 4, 5, 7].includes(hs) : [1, 4, 7].includes(hs);
    if (L.mask !== 'sack') {
      // başın arkasında ve omuzda kalan saç: uzun saç, at kuyruğu, ense topuzu, örgüler (şapkanın altından da görünür)
      if (long) E(fem ? -2.5 : -2.1, 0, fem ? 2.3 : 1.9, fem ? 2.6 : 2.4, hair, 22.6, 1.2, strands);
      if (!fem && hs === 2) E(-3.4, 0, 1.3, 0.8, dk, 22.2, 0.8, strands);
      if (fem && hs === 3) E(-3, 0, 1.3, 1.3, dk, 23.4, 1, curls);
      const brd = hs === 8 ? [-1] : fem && hs === 9 ? [-1, 1] : [];
      for (const k of brd) for (let i = 0; i < 3; i++) E(-1.6 + i * 1.3, k * (2.4 + i * 0.5), 0.8, 0.8, i % 2 ? dk : hair, 19.6 - i * 0.2, 0.7);
    }
    if (L.mask === 'sack') {
      // çuval: arkada bağı, önde göz delikleri, dikişler
      E(-4.2, 0, 1.7, 1.0, rgb('#b89860'), 24.6, 0.8);
      E(0, 0, 3.3, 3.3, (x, y) => (x > 1.5 && x < 2.9 && Math.abs(Math.abs(y) - 1.15) < 0.55) ? rgb('#1a1008') : (Math.abs(x + 1.4) < 0.28 && Math.abs(y) < 1.2) || (Math.abs(y + 1.6) < 0.28 && Math.abs(x) < 0.6) ? rgb('#9a7a48') : rgb('#c8a870'), 26.8, 2.2, curls);
    } else if (L.hat && L.hat !== 'none') {
      const hat = L.hat, Sx = LOOKS.hatShape[hat] || LOOKS.hatShape.cowboy, hc = rgb(hatColor(hat, L.hatCol));
      const band = hat === 'straw' ? rgb('#8a3a2a') : mix(hc, INK, 0.55), weave = hat === 'straw' && !LO ? (x, y) => (((Math.floor(x * 2.2) + Math.floor(y * 2.2)) & 1) ? 0.07 : -0.07) : null;
      if (L.mask === 'bandana') E(3, 0, 1.7, 2.1, RED, 23.8, 0.6);   // mendil burnun altından öne sarkar
      if (hat === 'bonnet') { E(-0.8, 0, 3.6, 3.3, hc, 27, 2, cloth); E(1.4, 0, 1.3, 2.9, sh(hc, 0.18), 27.5, 0.6); }
      else if (hat === 'cloche') {
        // çan şapka: dar kenar, başa oturan yuvarlak tepe, yanda kurdele fiyonku
        E(0.3 + hk * 0.8, 0, 3.3 * (1 + hk * 0.14), 3.15 * (1 + hk * 0.14), sh(hc, -0.18), 25.4 + lift, 0.5);
        E(-0.2, 0, 2.9, 2.75, hc, 27.4 + lift, 1.8, cloth); E(0.4, 2.3, 0.9, 0.55, sh(hc, -0.42), 27.7 + lift, 0.4);
      } else if (hat === 'flat') {
        // kasket: yumuşak tepe, önde siper
        E(-0.3, 0, 2.9, 2.75, hc, 26.4 + lift, 1.4, cloth); E(2.3 + hk * 0.6, 0, 1.7, 2.4, sh(hc, -0.2), 25.6 + lift, 0.4);
      } else if (hat === 'fur') {
        // kürk başlık: kabarık tepe, çevresinde tüy demetleri
        E(-0.2, 0, 3.0, 2.9, sh(hc, 0.12), 27 + lift, 1.6, curls);
        for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; E(Math.cos(a) * 2.85 - 0.2, Math.sin(a) * 2.75, 0.8, 0.8, i % 2 ? sh(hc, -0.2) : sh(hc, 0.1), 26.2 + lift, 0.6); }
      } else {
        // kenarlı şapka: kenar ucu açık, tepede bant ve çukur (kovboy, ova, geniş kenar, hasır, fötr, melon, silindir)
        const br = Sx.br * 0.86 * (1 + hk * 0.14), bx = 0.1 + hk * 0.8, top = hat === 'top', bowl = hat === 'bowler', cw = hat === 'cowboy' || hat === 'wide' || hat === 'straw' || hat === 'boss';
        const crR = top ? 2.45 : bowl ? 2.55 : hat === 'boss' ? 2.5 : 2.4;
        E(bx, 0, br, br * 0.96, (x, y) => Math.hypot(x - bx, y) > br * 0.86 ? mix(hc, HIL, 0.12) : hc, 25 + lift, 0.5, weave);
        E(-0.2, 0, crR, crR * 0.94, (x, y) => {
          if (LO) return hc;
          const r = Math.hypot(x + 0.2, y);
          if (r > crR - (top ? 0.45 : 0.55)) return band;
          if (cw && Math.abs(y) < 0.25 && x > -1.6 && x < 1.2) return mix(hc, SHD, 0.25);
          if (hat === 'fedora' && Math.abs(y) < 0.3 && x > -1.7 && x < 1.3) return mix(hc, SHD, 0.4);
          return hc;
        }, (top ? 30.5 : 27.6) + lift, top ? 0.6 : bowl ? 2.2 : 1.3, weave);
      }
      if (hk > 0.15) { const hp = R(2.4, -3.2); P.push({ e: [hp[0], hp[1], 1.0, 0.95], col: skin, h: 32.5, dome: 0.6 }); }   // şapkayı düzelten el
    } else {
      // açık baş: saç arkada ve tepede (tel tel ya da kıvırcık), alın ve burun önde, kulaklar; mendil yüzü örter
      const curly = hs === 7, fx0 = hs === 9 && !fem ? 0.7 : 1.4, face = (x, y) => x > fx0 + Math.abs(y) * 0.3;
      const fc = L.mask === 'bandana' ? (x, y) => x > fx0 + 0.7 + Math.abs(y) * 0.3 ? ((Math.floor(x * 2.4) + Math.floor(y * 2.4)) % 3 === 0 ? rgb('#e8d8c0') : RED) : skin : () => skin;
      if (L.mask === 'bandana') E(3, 0, 1.7, 2.1, RED, 23.8, 0.6);
      if (curly) for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.45; if (Math.cos(a) < 0.45) E(Math.cos(a) * 2.25 + 0.1, Math.sin(a) * 2.2, 0.95, 0.95, i % 2 ? dk : hair, 24.3, 0.8, curls); }
      E(0.3, 0, 2.4, 2.3, (x, y) => face(x, y) ? fc(x, y) : hair, 25, 2.2, (x, y) => face(x, y) ? 0 : curly ? curls(x, y) : strands(x, y));
      if (fem && (hs === 2 || hs === 6)) E(-0.4, 0, hs === 6 ? 1.6 : 1.3, hs === 6 ? 1.6 : 1.3, dk, 26.6, 1, curls);   // tepede topuz
      if (!(fem && long)) for (const sd of [-1, 1]) E(0.35, sd * 2.35, 0.55, 0.45, skin, 23.6, 0.5);
      E(2.65, 0, 0.5, 0.48, mix(skin, SHD, 0.1), 25.2, 0.4);   // burun ucu
      const bd = L.beard | 0, bc = sh(hair, -0.1);
      if (bd && !L.mask) {
        if (bd === 1 || bd === 6) E(2.75, 0, 0.35, bd === 6 ? 1.3 : 1.0, bc, 24.9, 0.3);   // bıyık
        else if (bd === 5) for (const sd of [-1, 1]) E(1.3, sd * 2.1, 0.7, 0.4, bc, 24.4, 0.4);   // favori
        else E(2.3, 0, 1.0, bd === 3 ? 1.7 : 1.5, bd === 3 ? mix(bc, skin, 0.45) : bc, 23.7, 0.6);   // sakal
      }
    }
  }
  /* Kol: omuzdan (sd -1 sol, 1 sağ) ele kapsül, dirsek verilirse oradan kırılır; elde ten rengi; h kolun yüksekliği
     (ağza giden el başın üstünde kalır) */
  function armPart(P, coat, skin, sd, hx, hy, h, ex, ey) {
    const ac = armCol(coat);
    if (ex !== undefined) { P.push({ c: [-0.2, sd * 3.7, ex, ey, 1.05], col: ac, h, dome: 1.1, tex: cloth }); P.push({ c: [ex, ey, hx, hy, 1.0], col: ac, h, dome: 1.1, tex: cloth }); }
    else P.push({ c: [-0.2, sd * 3.7, hx, hy, 1.05], col: ac, h, dome: 1.1, tex: cloth });
    P.push({ e: [hx, hy, 0.9, 0.86], col: skin, h: h + 0.4, dome: 0.7 });
  }
  /* Yanda sarkan kol: omuzdan gövdeye yaslanıp iner, el yanda biraz önde; yürürken adımın tersine salınır */
  function hangArm(P, coat, skin, sd, sw) {
    const a = sd * sw * 0.55, hx = 1.1 + a, hy = sd * 3.95;
    P.push({ c: [-0.4, sd * 3.6, hx, hy, 1.0], col: armCol(coat), h: 18.5, dome: 1.2, tex: cloth });
    P.push({ e: [hx + 0.75, hy, 0.8, 0.78], col: skin, h: 18.9, dome: 0.7 });
  }
  /* Eklenen parçaları x'te kaydırır (oturan gövdenin omzu biraz önde); renk işlevleri de kayar */
  function shiftParts(P, from, dx) {
    for (let i = from; i < P.length; i++) {
      const p = P[i];
      if (p.e) p.e[0] += dx; else { p.c[0] += dx; p.c[2] += dx; }
      if (typeof p.col === 'function') { const f = p.col; p.col = (x, y) => f(x - dx, y); }
    }
  }
  /* NPC jestlerinin karesi: zamanla değişen el hareketleri birkaç kareye nicemlenir (önbellek anahtarı) */
  const GEST = new Set(['smoke', 'drink', 'watch', 'wave', 'cross', 'hips', 'scratch', 'stretch', 'handsup', 'shrug', 'point', 'gesture', 'laugh', 'fan', 'rub', 'read', 'tie', 'hurry', 'pat', 'horn', 'drum', 'fiddle']);
  const cycQ = (t, per, up) => { const u = t % per; return u < up ? Math.sin(u / up * Math.PI) : 0; };
  function gestFrame(k, t) {
    switch (k) {
      case 'smoke': { if (t < 1.3) return Math.sin(t * 40) > -0.3 ? 'L1' : 'L0'; const r = cycQ(t, 6, 1.3); return r < 0.2 ? 0 : r < 0.6 ? 1 : 2; }
      case 'drink': { const r = cycQ(t, 6.5, 1.5); return r < 0.2 ? 0 : r < 0.6 ? 1 : 2; }
      case 'wave': { const q = Math.sin(t * 13); return q < -0.33 ? 0 : q < 0.33 ? 1 : 2; }
      case 'gesture': return Math.floor(t * 3) % 3;
      case 'scratch': case 'rub': return Math.sin(t * 18) > 0 ? 1 : 0;
      case 'stretch': return Math.sin(t * 2.2) > 0 ? 1 : 0;
      case 'fan': return Math.sin(t * 14) > 0 ? 1 : 0;
      case 'tie': return Math.sin(t * 9) > 0 ? 1 : 0;
      case 'pat': return Math.sin(t * 7) > 0 ? 1 : 0;
      case 'drum': return Math.sin(t * 13) > 0 ? 1 : 0;
      case 'fiddle': return Math.sin(t * 5) > 0 ? 1 : 0;
      default: return 0;
    }
  }
  /* Kolu aşağıda sallanan (jestte kullanılmayan) yan */
  function downArm(P, coat, skin, sd, sw) { hangArm(P, coat, skin, sd, sw); }
  /* Jest kolları ve elindekiler; çizildiyse true (yoksa olağan kollar) */
  function gestureParts(P, st, coat, skin, sw) {
    const f = st.animF, up = 27.5;
    switch (st.anim) {
      case 'smoke': {
        if (typeof f === 'string') { armPart(P, coat, skin, -1, 4.6, -0.8, up); armPart(P, coat, skin, 1, 4.6, 0.8, up); if (f === 'L1') P.push({ e: [5.7, -0.1, 0.5, 0.5], col: rgb('#ffd060'), h: up + 1 }); return true; }
        const r = [0, 0.5, 1][f], hx = 2.2 + r * 2.4, hy = 4.6 - r * 3.6, h = r >= 0.35 ? up : 18;
        downArm(P, coat, skin, -1, sw); armPart(P, coat, skin, 1, hx, hy, h);
        P.push({ c: [hx + 0.7, hy, hx + 2.2, hy, 0.3], col: rgb('#e8e0d0'), h: h + 0.6 }); P.push({ e: [hx + 2.5, hy, 0.4, 0.4], col: rgb(r > 0.8 ? '#ffb040' : '#d0602a'), h: h + 0.7 });
        return true;
      }
      case 'drink': {
        const r = [0, 0.5, 1][f], hx = 1.4 + r * 3, hy = 5.4 - r * 4.6, h = r >= 0.35 ? up : 18;
        downArm(P, coat, skin, -1, sw); armPart(P, coat, skin, 1, hx, hy, h);
        P.push({ e: [hx + 1.4, hy, 1.3, 0.85], col: rgb('#6a4a2a'), h: h + 0.6 }); P.push({ e: [hx + 2.7, hy, 0.35, 0.45], col: rgb('#c8a040'), h: h + 0.7 });
        return true;
      }
      case 'watch': armPart(P, coat, skin, -1, 5.4, -1.2, 19); armPart(P, coat, skin, 1, 5.4, 1.2, 19); P.push({ e: [6.3, 0, 1.3, 1.3], col: (x, y) => Math.hypot(x - 6.3, y) > 0.8 ? rgb('#d8b048') : rgb('#f4ecd8'), h: 19.6 }); return true;
      case 'wave': { const q = [-1, 0, 1][f]; downArm(P, coat, skin, -1, sw); armPart(P, coat, skin, 1, 4 + q * 1.1, 7.6, 21, 1.5, 6.4); return true; }
      case 'cross': armPart(P, coat, skin, -1, 5.2, 2.2, 19, 2.5, -4.6); armPart(P, coat, skin, 1, 5.2, -2.2, 19.2, 2.5, 4.6); P.push({ e: [5.3, 0, 1, 3], col: coat, h: 19.5 }); return true;
      case 'hips': armPart(P, coat, skin, -1, -1.4, -5.4, 17, 0.8, -7.6); armPart(P, coat, skin, 1, -1.4, 5.4, 17, 0.8, 7.6); return true;
      case 'scratch': downArm(P, coat, skin, -1, sw); armPart(P, coat, skin, 1, -0.4 + (f ? 0.6 : -0.6), 3.2, up); return true;
      case 'stretch': { const q = f ? 1 : 0.7; armPart(P, coat, skin, -1, 1.4, -9.8 * q, 21); armPart(P, coat, skin, 1, 1.4, 9.8 * q, 21); return true; }
      case 'handsup': armPart(P, coat, skin, -1, 2.2, -4.4, 22, 0.6, -7.2); armPart(P, coat, skin, 1, 2.2, 4.4, 22, 0.6, 7.2); return true;
      case 'shrug': armPart(P, coat, skin, -1, 3.6, -7.6, 19, 0.8, -6.8); armPart(P, coat, skin, 1, 3.6, 7.6, 19, 0.8, 6.8); return true;
      case 'point': downArm(P, coat, skin, -1, sw); armPart(P, coat, skin, 1, 10.5, 2.6, 19); return true;
      case 'gesture': { const a = [[1, 0, 0, 1], [0, 1, 1, 0], [-1, -1, -1, 0]][f]; armPart(P, coat, skin, 1, 5.4 + a[0] * 1.3, 3.4 + a[1] * 1.1, 19); armPart(P, coat, skin, -1, 5 + a[2] * 1.1, -3.3 + a[3] * 0.8, 19); return true; }
      case 'laugh': armPart(P, coat, skin, -1, 4.8, -1.7, 19); armPart(P, coat, skin, 1, 4.8, 1.7, 19); return true;
      case 'fan': downArm(P, coat, skin, -1, sw); armPart(P, coat, skin, 1, 5.2, 1.4 + (f ? 1.6 : -1.6), up); return true;
      case 'rub': { const j = f ? 0.5 : -0.5; armPart(P, coat, skin, -1, 5.3, -0.9 + j, 19); armPart(P, coat, skin, 1, 5.3, 0.9 + j, 19); return true; }
      case 'read': armPart(P, coat, skin, -1, 5.4, -2.9, 19); armPart(P, coat, skin, 1, 5.4, 2.9, 19); P.push({ e: [6.5, 0, 1.3, 3.6], col: (x, y) => Math.abs(((y + 4) % 1.4) - 0.7) < 0.2 && Math.abs(x - 6.5) < 0.9 ? rgb('#8a8478') : rgb('#d8d0bc'), h: 19.8 }); return true;
      case 'tie': armPart(P, coat, skin, -1, 6.2, -1.3 + (f ? 0.4 : -0.4), 15); armPart(P, coat, skin, 1, 6.2, 1.3, 15); return true;
      case 'hurry': armPart(P, coat, skin, -1, 0.6, -3.5, 21); armPart(P, coat, skin, 1, 0.6, 3.5, 21); return true;
      // bando çalgıları (js/bizfirm.js bandTick)
      case 'horn': armPart(P, coat, skin, -1, 5.2, -0.9, up); armPart(P, coat, skin, 1, 6.2, 0.9, up); P.push({ c: [3.6, 0, 9.4, 0, 0.55], col: rgb('#d8a83a'), h: up + 0.8 }); P.push({ e: [10, 0, 1.1, 1.9], col: (x) => rgb(x > 10.4 ? '#8a6420' : '#e8bc50'), h: up + 0.9, dome: 0.6 }); return true;
      case 'drum': P.push({ e: [6.6, 0, 3.1, 3.1], col: (x, y) => Math.hypot(x - 6.6, y) > 2.4 ? rgb('#c89a3a') : rgb('#efe6d2'), h: 17 }); armPart(P, coat, skin, -1, 4.6, -3.2, 18.5); armPart(P, coat, skin, 1, 4.6, 3.2, 18.5);
        P.push({ c: [4.8, -3, 7 + (f ? 0.6 : 0), -0.9, 0.3], col: rgb('#8a5a2a'), h: 19.5 }); P.push({ c: [4.8, 3, 7 + (f ? 0 : 0.6), 0.9, 0.3], col: rgb('#8a5a2a'), h: 19.5 }); return true;
      case 'fiddle': P.push({ e: [4, -2.6, 2.2, 1.4], col: rgb('#9a5424'), h: 24 }); P.push({ c: [5.4, -3.2, 9, -4.8, 0.4], col: rgb('#2a1a10'), h: 24.2 }); armPart(P, coat, skin, -1, 8.2, -4.6, 22, 3, -6.6); armPart(P, coat, skin, 1, 4.6, 1.6 + (f ? 0.9 : -0.9), 24.6); P.push({ c: [4.2, 3.4 + (f ? 0.9 : -0.9), 4.8, -5 + (f ? 0.9 : -0.9), 0.28], col: rgb('#e8dcc0'), h: 25.4 }); return true;
      case 'pat': downArm(P, coat, skin, -1, sw); armPart(P, coat, skin, 1, 7.4 + (f ? 0.9 : -0.9), 1.8, 19); return true;
    }
    return false;
  }
  /* Yere yakın duruşlar (iki çizici): sit (0-1) yerde ya da sandalyede oturuş, kneel diz çökmüş */
  function groundParts(L,f,coat,pants,shirt,skin) {
    const P=[], hip=f.hip, chest=hip+Math.sin(f.lean)*4.3, sleeve=armCol(coat);
    for (const side of [-1,1]) {
      const foot=side<0 ? f.front : f.back, z=side*1.85;
      const knee=(hip+foot)*.5+3.4*f.bend;
      P.push({ e:[foot+1.25,z,1.4,.96], col:BOOT,h:4,dome:1 });
      P.push({ c:[foot,z,knee,z,1.05], col:pants,h:6,dome:1,tex:cloth });
      P.push({ c:[knee,z,hip,z,1.2], col:pants,h:8,dome:1,tex:cloth });
    }
    if (L.coatLen) P.push({ e:[hip-2.1,0,2.6+L.coatLen*1.3,4.25],col:sh(coat,-.12),h:11,dome:2,tex:cloth });
    P.push({ e:[(hip+chest)*.5-.3,0,2.8+Math.abs(chest-hip)*.55,4.35],
      col:(x,y)=>x>chest+.9 && Math.abs(y)<.82 ? shirt : coat,h:17,dome:3.4,tex:cloth });
    for (const side of [-1,1]) {
      const goal=side<0 ? f.left : f.right;
      const hx=lerp(hip+.6,goal[0],f.grip), hz=lerp(4.55*side,goal[2],f.grip);
      const elbow=lerp(chest,hx,.43)-.8*f.grip;
      const ez=side*(4.25+.7*f.grip), h=goal[1]>14 && f.grip>.7 ? 22 : 15;
      P.push({ c:[chest-.2,side*3.65,elbow,ez,1.1],col:sleeve,h:16,dome:1,tex:cloth });
      P.push({ c:[elbow,ez,hx,hz,1],col:sleeve,h,dome:1,tex:cloth });
      P.push({ e:[hx,hz,.97,.9],col:skin,h:h+.9,dome:.9 });
    }
    headParts(P,L,chest+.55+.25*f.bend);
    return P;
  }
  function lowParts(L, st) {
    const coat = rgb(L.coat), pants = rgb(L.pants), skin = rgb(L.skin), shirt = rgb(L.shirt), hair = rgb(L.hairNow || L.hair), boot = BOOT, P = [];
    if (st.sit !== undefined) {
      const lower = st.lower === undefined ? 1 : st.lower;
      const q = clamp01(st.sit), lr = (a, b) => a + (b - a) * q, ch = st.chair && q > 0.8, gs = q > 0.8 && !!st.anim;
      // bankta ya da sandalyede dizler kırık (uyluklar öne, baldırlar aşağıda): oturak yüksekliğinde
      if (ch && lower === 1) for (const sd of [-1, 1]) { P.push({ c: [2.6, sd * 1.55, 6.4, sd * 1.55, 0.95], col: pants, h: 9, dome: 1 }); P.push({ e: [6.9, sd * 1.55, 0.8, 0.95], col: boot, h: 8, dome: 1 }); }
      else if (lower < 1) for (const sd of [-1, 1]) {
        const x = 1.3 + (ch ? 5.6 : 7.8) * lower;
        P.push({ c: [2.6 * lower, sd * 1.55, x - 0.5, sd * 1.65, 1], col: pants, h: 7, dome: 1 });
        P.push({ e: [x, sd * 1.65, 1.1, 0.95], col: boot, h: 8, dome: 1 });
      }
      else for (const sd of [-1, 1]) { P.push({ c: [3.4, sd * 1.5, 8.6, sd * 1.5, 0.95], col: pants, h: 3, dome: 1 }); P.push({ e: [9.1, sd * 1.5, 0.95, 1], col: boot, h: 3.5, dome: 1 }); }
      if (L.coatLen) P.push({ e: [lr(-1, -0.6), 0, lr(5.4, 3.6) + L.coatLen, lr(3.3, 4.6)], col: sh(coat, -0.15), h: lr(3.5, 9), dome: 2 });
      // eller geride yere dayalı (kollar omuzdan iner)
      const backArms = () => { for (const sd of [-1, 1]) { P.push({ c: [lr(-0.6, 0.5), sd * 3.4, lr(-3.4, -1.6), sd * 4.7, 0.95], col: armCol(coat), h: lr(4.4, 13.5), dome: 0.9, tex: cloth }); P.push({ e: [lr(-3.4, -1.6), sd * 4.7, 0.9, 0.86], col: skin, h: lr(4.8, 13.9), dome: 0.6 }); } };
      if (!ch && !gs) backArms();
      P.push({ e: [lr(0, 1), 0, lr(5.5, 3.1), lr(3.2, 4.5)], col: (x, y) => q > 0.55 && x > 2.1 && Math.abs(y) < 0.75 + (x - 2.1) * 0.4 ? shirt : coat, h: lr(4, 15), dome: lr(2, 4), tex: cloth });
      let gd = false;
      if (gs) { const n0 = P.length; gd = gestureParts(P, st, coat, skin, 0); if (gd) shiftParts(P, n0, 0.9); }
      if (!gd && ch) { armPart(P, coat, skin, -1, 4.6, -2.3, 14); armPart(P, coat, skin, 1, 4.6, 2.3, 14); }   // eller dizlerde
      else if (!gd && gs) backArms();
      const hx = lr(-5.5, 0.9) + Math.sin(Math.PI * lower) * 1.55;
      if (q < 0.45) P.push({ e: [hx, 0, 2.3, 2.25], col: (x, y) => x < hx - 0.7 + Math.abs(y) * 0.3 ? hair : skin, h: 5, dome: 1.6 });   // sırtüstü: yüz yukarı
      else headParts(P, L, hx, { head: st.head });
      return P;
    }
    const K = st.kneel, lean = K === 'work' || K === 'loot' || K === 'mouth' || K === 'lift' ? 1 : K === 'clutch' ? 0.8 : K === 'pray' ? 0.6 : 0.3;
    for (const sd of [-1, 1]) {
      P.push({ e: [-5.2, sd * 2.25, 1.2, 0.95], col: boot, h: 3, dome: 1 });
      P.push({ c: [-4.4, sd * 2.2, 2.8, sd * 2.2, 1.1], col: pants, h: 6, dome: 1.5 });
      P.push({ e: [3.1, sd * 2.15, 1.3, 1.25], col: sh(pants, 0.1), h: 7, dome: 1 });
    }
    if (L.coatLen) P.push({ e: [-2.6, 0, 2.6 + L.coatLen * 1.2, 4.4], col: sh(coat, -0.15), h: 10, dome: 2.5 });
    const tx = -0.4 + lean * 0.5;
    P.push({ e: [tx, 0, 3.0, 4.5], col: (x, y) => x > tx + 1.2 && Math.abs(y) < 0.75 + (x - tx - 1.2) * 0.4 ? shirt : coat, h: 16, dome: 3.6, tex: cloth });
    if (K === 'loot') {
      const q = st.kneelQ || 0, pull = ActorMotion.ease((q - 0.68) / 0.28);
      armPart(P, coat, skin, -1, 6.1 + Math.sin(q * 13), -2, 14, 3.4, -4.3);
      armPart(P, coat, skin, 1, 7.4 - 6 * pull - Math.sin(q * 13), 1.4 + 2 * pull, 14 + 3 * pull, 3.4, 4.3);
    }
    else if (K === 'work') { const j = st.kneelJ || 0; armPart(P, coat, skin, -1, 6.9 + j, -2, 14, 3.4, -4.3); armPart(P, coat, skin, 1, 6.9 - j, 2, 14, 3.4, 4.3); }
    else if (K === 'look') { armPart(P, coat, skin, -1, 3.2, -2.7, 14); armPart(P, coat, skin, 1, 7.3, 1.3, 14, 3.6, 4.2); }
    else if (K === 'mouth') { const q = clamp01(st.kneelQ || 0), hx = 7 + (4.4 - 7) * q; armPart(P, coat, skin, -1, hx, -0.9, q > 0.5 ? 27.5 : 14, 3, -4.3); armPart(P, coat, skin, 1, hx, 0.9, q > 0.5 ? 27.5 : 14, 3, 4.3); }
    else if (K === 'pray') { armPart(P, coat, skin, -1, 4.4, -0.7, 17, 2.4, -3.6); armPart(P, coat, skin, 1, 4.4, 0.7, 17, 2.4, 3.6); }
    else if (K === 'lift') { armPart(P, coat, skin, -1, 7.2, -2.4, 14, 3.4, -4.3); armPart(P, coat, skin, 1, 7.2, 2.4, 14, 3.4, 4.3); }   // yükü iki eliyle kavrar
    else if (K === 'clutch') { armPart(P, coat, skin, -1, 3.4, -1.3, 17, 1.8, -4); armPart(P, coat, skin, 1, 3.6, 0.7, 17, 1.8, 4); }   // ölürken eller karnında
    else { armPart(P, coat, skin, -1, 1.4, -6.2, 14); armPart(P, coat, skin, 1, 3.3, 2.5, 14); }
    headParts(P, L, 0.6 + lean * 1.1);
    return P;
  }
  /* Yeme, içme, sigara (st.act; q elin ağza yakınlığı) ve silah doldurma (st.reload; u elin silaha yakınlığı) kolları */
  function actParts(P, L, st, coat, skin, sw) {
    const A = st.act, k = A.k, q = clamp01(A.q);
    if (k === 'subdue') {
      for (const side of [-1,1]) armPart(P,coat,skin,side,1.5+5.5*q,side*(4.6-2.5*q),16+4*q,2+q,side*4.8);
      return;
    }
    if (k === 'bandage' || k === 'rub') {
      if (k === 'bandage') { armPart(P, coat, skin, -1, 4.6, -2.9, 19, 2.4, -4.6); P.push({ e: [3.7, -3.5, 1.2, 0.8], col: rgb('#e8e4d8'), h: 20 }); armPart(P, coat, skin, 1, 3.8, -2.2, 20.5, 2.4, 2.4); }
      else { hangArm(P, coat, skin, -1, sw); armPart(P, coat, skin, 1, 1, -3.3, 21, 3, 1.5); }
      return;
    }
    if (st.riding) armPart(P, coat, skin, -1, 4.8, -2.4, 18.6);
    else hangArm(P, coat, skin, -1, sw);
    const hx = 1.6 + 2.7*q + 4.6*q*(1-q), hy = 5 - 4.1*q, h = 15 + 12.5*q;
    armPart(P, coat, skin, 1, hx, hy, h);
    const col = rgb(A.col || (k === 'eat' ? '#c68a55' : '#4a5a3a'));
    if (k === 'drink') {
      P.push({ c:[hx+.2,hy,hx+.45+2.95*q,hy+.3*(1-q),1.1-.3*q], col, h:h+.5, dome:.5 });
    } else if (k === 'canteen' || k === 'cup') {
      const jar = k === 'canteen', cx = hx + (jar ? .5+.9*q : .4+.6*q), r = jar ? 1.7 : 1.2;
      const rim = rgb(jar ? '#7a6a4a' : '#7a7a82'), fill = rgb(jar ? '#9a9aa0' : '#3a2010');
      P.push({ e:[cx,hy+.2,r,r], col:(x,y) => Math.hypot(x-cx,y-hy-.2)>r*.64 ? rim : fill, h:h+.6, dome:jar ? .8 : 0 });
    }
    else if (k === 'eat') P.push({ e: [hx + 1.2, hy, A.bite || 1, .75 * (A.bite || 1)], col, h: h + 0.6 });
    else if (k === 'smoke') { P.push({ c: [hx + 0.6, hy, hx + 2.3, hy, 0.3], col: rgb('#e8e0d0'), h: h + 0.6 }); P.push({ e: [hx + 2.6, hy, 0.4, 0.4], col: rgb('#d0602a'), h: h + 0.7 }); }
    else if (k === 'salts') P.push({ e: [hx + 1.1, hy, 0.8, 0.7], col: rgb('#d8e0e8'), h: h + 0.6 });
  }
  function reloadParts(P, L, st, coat, skin) {
    const R = st.reload, u = st.reloadU || 0, iron = IRON, wood = WOOD;
    if (R.wk === 'bow') {
      P.push({ c: [4, -7.2, 6.6, -3.4, 0.6], col: rgb('#6a4a28'), h: 20 }); P.push({ c: [6.6, -3.4, 6.4, 1.4, 0.6], col: rgb('#6a4a28'), h: 20 });
      armPart(P, coat, skin, -1, 6.2, -3.6, 19, 3, -5);
      armPart(P, coat, skin, 1, -3.6 + 8 * u, 3.2 - 4.8 * u, 19.5, -1.5 + 3.9 * u, 5.4 - 2.4 * u);
      return;
    }
    if (R.wk === 'pistol') {
      P.push({ c: [2.9, 0.2, 6.2, -2.6, 0.6], col: iron, h: 21 }); P.push({ e: [3.2, 0.5, 0.9, 0.9], col: wood, h: 21.2 });
      P.push({ e: [4.9, 0.1, 0.95, 0.95], col: rgb('#3a3a40'), h: 21.5, dome: 0.5 });
      armPart(P, coat, skin, -1, 3.8, -1.5, 19, 2, -4.4);
    } else {
      const broke = R.wk === 'shotgun';
      P.push({ c: [-2.4, 3.8, 1.8, 1.2, 0.8], col: wood, h: 20 });
      P.push({ c: [1.6, 1.3, 3, 0.4, 0.75], col: rgb(R.wk === 'long' ? '#b0903e' : '#4a4a52'), h: 20.2 });
      P.push({ c: [3, 0.4, broke ? 6.6 : 9.4, broke ? -0.4 : -3.6, broke ? 0.75 : 0.55], col: iron, h: 20.4 });
      armPart(P, coat, skin, -1, broke ? 5.6 : 6, broke ? -0.3 : -2.4, 19, 3, -4.6);
    }
    const gx = R.wk === 'pistol' ? 4.7 : 2.6, gy = R.wk === 'pistol' ? 0.6 : 1.3, hx = 0.6 + (gx - 0.6) * u, hy = 5 + (gy - 5) * u;
    armPart(P, coat, skin, 1, hx, hy, 21.8, -0.6 + 2.6 * u, 5.6 - 1.6 * u);
    if (u > 0.25 && u < 0.97) P.push({ e: [hx + 0.8, hy, 0.6, 0.4], col: rgb(R.wk === 'shotgun' ? '#a83a2a' : '#c8a040'), h: 22.5 });
  }
  /* At: göğüs, gövde ve sağrı ayrı kas hatları; boyun başa doğru incelir; başta akıtma, burun delikleri, gözler, sivri
     kulaklar ve perçem; yele boyun sırtında bir yana düşer, kuyruk sallanır. Eyer: desenli örtü, yan kayışlar, oturak,
     kaş, arka kaş, üzengi ve dizgin. st: phase/mv adım, saddle, bags heybe, graze otlama, nod baş sallama, tail kuyruk
     savruluşu (-1..1), rear şahlanma, dead */
  const tailTex = (lx, ly) => Math.sin(ly * 9 + lx * 1.5) * 0.14, maneTex = (lx) => Math.sin(lx * 7) * 0.16;
  function horseParts(L, st) {
    const col = rgb(L.col), mane = rgb(L.mane || '#1a1410'), pts = mix(col, [0.094, 0.055, 0.04], 0.62), muz = mix(col, [0.14, 0.094, 0.07], 0.5), hoof = rgb('#2a2018');
    const p = st.phase || 0, m = st.mv || 0, P = [];
    if (st.dead) {
      // yan yatmış: bacaklar bir yana uzanır, boyun ve baş yerde
      for (let k = 0; k < 4; k++) { const x = k < 2 ? 5.4 - k * 1.8 : -4.6 - (k - 2) * 1.8; P.push({ c: [x, 3, x + 1.4, 9.2, 1.0], col: pts, h: 2.4, dome: 0.8 }); P.push({ e: [x + 1.5, 9.7, 0.9, 0.8], col: hoof, h: 2.6, dome: 0.5 }); }
      P.push({ c: [-10, 0.4, -15.4, 2.2, 1.4], col: mane, h: 4, dome: 1, tex: tailTex });
      P.push({ e: [-0.6, 0, 9.8, 4.8], col, h: 6, dome: 3 });
      P.push({ c: [7.4, 0.8, 11.2, 2.2, 2.3], col, h: 5.4, dome: 2 });
      P.push({ c: [6.4, -0.8, 11.2, 0.6, 0.85], col: mane, h: 6.2, dome: 0.5, tex: maneTex });
      P.push({ e: [13.4, 2.6, 3.2, 2.0], col: (x) => x > 15 ? muz : col, h: 5, dome: 1.6 });
      return P;
    }
    // bacaklar: yürürken öne arkaya; alt bacaklar koyu, toynaklar (fl: şahlanınca havaya kalkan ön bacak)
    for (const [x, y, ph] of [[6.1, -3.0, 0], [6.1, 3.0, Math.PI], [-6.4, -3.1, Math.PI * 0.6], [-6.4, 3.1, Math.PI * 1.6]]) {
      const f = x > 0 ? 1 : -1, o = Math.sin(p + ph) * 3.2 * m, fl = x > 0 ? 1 : 0;
      const sideStep = f * (st.pivot || 0) * Math.sin(p + ph) * 2;
      P.push({ c: [x, y, x + f * 0.9 + o, y * 1.1 + sideStep, 1.05], col: pts, h: 4, dome: 1, fl });
      P.push({ e: [x + f * 1.3 + o, y * 1.12 + sideStep, 0.85, 0.8], col: hoof, h: 2.5, dome: 0.5, fl });
    }
    // kuyruk: yürürken adımla, dururken ara ara savrulur
    const ty = Math.sin(p) * 1.5 * m + (st.tail || 0) * 1.4;
    P.push({ c: [-9.8, 0, -13.8, ty * 0.8, 1.7], col: mane, h: 10.6, dome: 1.4, tex: tailTex });
    P.push({ c: [-13.8, ty * 0.8, -16.2, ty * 1.7, 1.15], col: mane, h: 9.4, dome: 1.1, tex: tailTex });
    // kas hatları: sağrı ve omuz gövdeden biraz yüksek (aralarında yumuşak gölge)
    P.push({ e: [-6.0, 0, 5.0, 4.6], col, h: 11.6, dome: 3.8 });
    P.push({ e: [-0.4, 0, 7.6, 4.15], col, h: 10.6, dome: 3.6 });
    P.push({ e: [5.1, 0, 4.1, 4.3], col, h: 11.4, dome: 3.6 });
    // boyun ve baş: otlarken boyun öne uzanır, baş yere iner; baş sallarken yana
    const gz = st.graze ? 1 : 0, hy0 = (st.nod || 0) * 1.2, hx0 = 13.8 + gz * 2.4, hh0 = 13.7 - gz * 5;
    P.push({ c: [6.8, 0, 9.4 + gz * 0.8, hy0 * 0.4, 2.6], col, h: 12.4 - gz * 1.5, dome: 2.4 });
    P.push({ c: [9.0 + gz * 0.8, hy0 * 0.4, 11.4 + gz * 2, hy0 * 0.75, 2.05], col, h: 12.9 - gz * 3.5, dome: 2.0 });
    P.push({ e: [hx0, hy0, 3.4, 2.1], col: (x, y) => {
      const yy = y - hy0, w = 2.1 * Math.sqrt(Math.max(0, 1 - ((x - hx0) / 3.4) ** 2));
      if (x > hx0 + 2.9 && Math.abs(Math.abs(yy) - 0.6) < 0.3) return HNOSE;   // burun delikleri
      if (Math.abs(yy) > w - 0.55 && x > hx0 - 1.2 && x < hx0 - 0.2) return HEYE;   // gözler
      if (L.blaze && Math.abs(yy) < 0.45 && x > hx0 - 1.4 && x < hx0 + 2.5) return HWHITE;   // akıtma
      return x > hx0 + 1.8 ? muz : col;
    }, h: hh0, dome: 1.7 });
    for (const sd of [-1, 1]) P.push({ c: [hx0 - 1.3, hy0 + sd * 1.05, hx0 - 2.5, hy0 + sd * 1.6, 0.62], col: (x) => x < hx0 - 2 ? sh(pts, -0.2) : pts, h: hh0 + 2.5, dome: 0.4 });   // sivri kulaklar
    P.push({ e: [hx0 - 0.9, hy0, 0.85, 0.7], col: mane, h: hh0 + 1.3, dome: 0.5, tex: tailTex });   // perçem
    P.push({ c: [6.4, -0.7, 11.8 + gz * 2, hy0 * 0.75 - 0.6, 0.9], col: mane, h: 13.9 - gz * 3, dome: 0.6, tex: maneTex });   // yele bir yana düşer
    if (st.saddle) {
      const bl = rgb(L.blanket || '#8a2a20'), cream = rgb('#e6dcc4'), edge = sh(bl, -0.35), lc = rgb('#5a3820'), lh = rgb('#86603a');
      P.push({ e: [0.3, 0, 4.4, 4.85], col: (x, y) => { const r = Math.hypot((x - 0.3) / 4.4, y / 4.85); return LO ? (r > 0.8 ? cream : bl) : r > 0.88 ? cream : r > 0.78 ? edge : r > 0.7 ? cream : bl; }, h: 11.9, dome: 0.7 });   // desenli örtü
      for (const sd of [-1, 1]) P.push({ e: [0.5, sd * 3.15, 2.3, 1.35], col: sh(lc, -0.12), h: 12.3, dome: 0.6 });   // yan kayışlar
      P.push({ e: [0.4, 0, 3.0, 2.6], col: (x, y) => Math.hypot((x - 0.4) / 3.0, y / 2.6) < 0.62 ? lh : lc, h: 12.9, dome: 1.0 });   // oturak
      P.push({ e: [3.3, 0, 0.8, 0.75], col: lh, h: 14.2, dome: 0.6 });   // eyer kaşı
      P.push({ c: [-1.9, -1.8, -1.9, 1.8, 0.75], col: lc, h: 13.7, dome: 0.5 });   // arka kaş
      for (const sd of [-1, 1]) P.push({ e: [0.6, sd * 4.7, 0.65, 0.48], col: rgb('#3a2a1c'), h: 10, dome: 0.4 });   // üzengi
      if (!LO) for (const sd of [-1, 1]) P.push({ c: [hx0 + 0.8, hy0 + sd * 1.55, 3.4, sd * 0.4, 0.28], col: rgb('#2a1c12'), h: 14.6 });   // dizgin
      if (st.bags) for (const sd of [-1, 1]) P.push({ e: [-4.6, sd * 4.5, 1.7, 1.2], col: (x) => x > -4.3 ? rgb('#7a5430') : rgb('#6a4424'), h: 12.6, dome: 0.8 });   // heybe
    }
    // şahlanma: ön taraf yükselir (üstten bakınca kısalıp genişler), ön ayaklar havada
    const rk = st.rear || 0;
    if (rk) {
      const sx = 1 + 0.08 * rk, sy = 1 + 0.2 * rk, T = (x, y) => [(x + 9 + 2 * rk) * sx - 9, y * sy];
      for (const q of P) {
        const lf = q.fl ? rk * 2.5 : 0;
        if (q.e) { const a = T(q.e[0] + lf, q.e[1]); q.e = [a[0], a[1], q.e[2] * sx, q.e[3] * sy]; }
        else { const a = T(q.c[0] + lf, q.c[1]), b = T(q.c[2] + lf, q.c[3]); q.c = [a[0], a[1], b[0], b[1], q.c[4] * (sx + sy) / 2]; }
        if (q.fl) q.h += 6;
        if (typeof q.col === 'function') { const f = q.col; q.col = (x, y) => f((x + 9) / sx - 9 - 2 * rk, y / sy); }
        if (q.tex) { const f = q.tex; q.tex = (x, y) => f((x + 9) / sx - 9 - 2 * rk, y / sy); }
      }
    }
    return P;
  }
  function animalParts(a) {
    const d = a.def, c = rgb(a.skinned ? '#9a3a2a' : d.col), c2 = rgb(d.col2 || d.col), Ln = d.len, Wd = d.wid, p = a.phase || 0, m = a.dead ? 0 : Math.min(1, a.mv || 0), P = [];
    if (d.shape === 'snake') { for (let k = 0; k < 6; k++) P.push({ e: [Ln * 0.45 - k * Ln * 0.18, Math.sin(p + k) * 1.5, Ln * 0.12, Wd * 0.5], col: k % 2 ? c : c2, h: 1.5 }); return P; }
    if (d.shape === 'bird') { P.push({ e: [0, 0, Ln * 0.5, Wd * 0.5], col: c, h: 6, dome: 2 }); P.push({ e: [Ln * 0.5, 0, 1.4, 1.3], col: c, h: 7.5, dome: 1 }); P.push({ e: [Ln * 0.52, 0, 0.7, 0.45], col: c2, h: 8.2 }); P.push({ e: [Ln * 0.82, 0, 0.6, 0.4], col: rgb('#e0a030'), h: 7.6 }); P.push({ e: [-Ln * 0.45, 0, 1.2, Wd * 0.35], col: sh(c, -0.2), h: 6.5 }); return P; }
    if (d.shape === 'gator') { P.push({ e: [0, 0, Ln * 0.42, Wd * 0.5], col: c, h: 3, dome: 1 }); P.push({ e: [Ln * 0.42, 0, Ln * 0.18, Wd * 0.3], col: c, h: 2.5 }); P.push({ c: [-Ln * 0.35, 0, -Ln * 0.7, Math.sin(p) * 2, Wd * 0.2], col: c, h: 2 }); for (const s of [-1, 1]) P.push({ e: [Ln * 0.18, s * Wd * 0.55, 1.4, 0.9], col: c2, h: 1.5 }); return P; }
    for (const [lx, ly, ph] of [[Ln * 0.3, -Wd * 0.38, 0], [Ln * 0.3, Wd * 0.38, Math.PI], [-Ln * 0.3, -Wd * 0.38, Math.PI * 0.6], [-Ln * 0.3, Wd * 0.38, Math.PI * 1.6]]) P.push({ e: [lx + Math.sin(p + ph) * Ln * 0.12 * m, ly, Math.max(1, Ln * 0.1), Math.max(0.8, Wd * 0.18)], col: sh(c, -0.3), h: 3, dome: 1 });
    P.push({ e: [0, 0, Ln * 0.5, Wd * 0.5], col: (x, y) => y > Wd * 0.25 ? c2 : c, h: Wd + 4, dome: Wd * 0.5 });
    if (d.hump) P.push({ e: [Ln * 0.18, 0, Ln * 0.22, Wd * 0.4], col: sh(c, -0.12), h: Wd + 5.5, dome: 1.5 });
    P.push({ e: [Ln * 0.5, 0, Math.max(1.4, Ln * 0.16), Math.max(1.2, Wd * 0.3)], col: c, h: Wd + 4.5, dome: 1 });
    P.push({ e: [Ln * 0.62, 0, Math.max(0.8, Ln * 0.07), Math.max(0.8, Wd * 0.18)], col: sh(c, -0.25), h: Wd + 4 });
    if (d.antler) for (const s of [-1, 1]) P.push({ c: [Ln * 0.45, s * 1, Ln * 0.3, s * (3 + d.antler * 1.5), 0.45], col: rgb('#d8c8a8'), h: Wd + 6 });
    if (d.tail || !d.bear) P.push({ c: [-Ln * 0.48, 0, -Ln * (d.tail ? 0.85 : 0.6), Math.sin(p) * m, Math.max(0.5, Wd * 0.12)], col: c, h: Wd + 3 });
    return P;
  }
  // önbellek: görünüm nesnesi → (tür, yoğunluk, açı, adım ve duruş anahtarı → sprite)
  const SPR = new Map();
  let sprCount = 0, sprTick = 0;
  // LO: parçalar düşük yoğunluk (Klasik, 1x) için kuruluyor: piksel altı ayrıntılar (şapka bandı, hasır örgüsü, eyer
  // örtüsünün iç halkaları, dizgin) dağınık noktalara dönüşeceği için çizilmez
  function cached(owner, kind, ang, key, mk, dens = S, water = 0) {
    let m = SPR.get(owner); if (!m) { m = new Map(); SPR.set(owner, m); }
    m.t = sprTick;
    const dirs = kind === 'H' ? 64 : 32;
    const ab = Math.round(((ang % TAU) + TAU) % TAU / TAU * dirs) % dirs, k = kind + dens + ':' + ab + key + (water ? '~' + water : '');
    let s = m.get(k);
    if (!s) { if (sprCount > 6000) sprTrim(); LO = dens < 2; s = sprite(mk(), ab / dirs * TAU, dens, kind === 'h' ? 2.2 : 1.4, water); LO = false; m.set(k, s); sprCount++; }
    return s;
  }
  /* Sınır aşılınca en uzun süredir çizilmeyen görünümlerin sprite'ları atılır. Eskiden hepsi birden atılıyordu: ekrandaki
     herkesin sprite'ı aynı karede yeniden üretilir, kalabalık kasabada kare donardı. */
  function sprTrim() {
    const owners = [...SPR.entries()].sort((a, b) => a[1].t - b[1].t);
    for (const [o, m] of owners) {
      if (sprCount <= 4500) break;
      if (m.t !== sprTick) { sprCount -= m.size; SPR.delete(o); }
      else {
        // Tek bir sahnede çok sayıda açı ve adım birikirse sınırı yine koru.
        for (const key of m.keys()) {
          if (sprCount <= 4500 || m.size <= 32) break;
          m.delete(key); sprCount--;
        }
      }
    }
  }
  const walkKey = (phase, mv) => mv < 0.08 ? 'i' : 'w' + (Math.round(((phase % TAU) + TAU) % TAU / TAU * 16) % 16).toString(16) + (mv > 0.6 ? 'f' : 's');
  const phaseOf = (key) => key[0] === 'i' ? 0 : parseInt(key[1], 16) / 16 * TAU;

  /* ---------------- canlı çizimi (Melez ve Klasik ortak) ----------------
     Melez kendi tuvaline dünya pikseli başına 2 pikselle (S), Klasik 1 pikselle çizer: aynı parçalar, aynı gölgelendirme.
     Klasik'te sprite kameraya göre tam piksele oturur (zeminle aynı ızgara: kayarken titremez). */
  function blitS(ctx, s, x, y, sc) {
    const d = s.d, w = s.c.width / d, h = s.c.height / d;
    if (sc !== 1) { ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); ctx.drawImage(s.c, -s.h / d, -s.h / d, w, h); ctx.restore(); return; }
    let X = x - s.h / d, Y = y - s.h / d;
    if (d === 1 && typeof G !== 'undefined' && G.cam) { X = Math.round(X - G.cam.ox) + G.cam.ox; Y = Math.round(Y - G.cam.oy) + G.cam.oy; }
    ctx.drawImage(s.c, X, Y, w, h);
  }
  /* İnsan: st duruş (yürüyüş, nişan, binicilik, jest, doldurma, yeme-içme, oturma, diz çökme, yatış...), z yerden yükseklik
     (sıçrama, düşüş), sc ölçek (çocuk) */
  function drawHuman(ctx, x, y, ang, L, st, z = 0, sc = 1, dens = S) {
    const depth = !st.riding && !st.lying && !st.kneel && st.sit === undefined && G.world ? G.world.waterDepth(x, y) / sc : 0;
    const water = Math.min(17, Math.round(depth / 2) * 2);
    if (water >= 12) {
      const phase = Math.floor(G.t * 8) % 12, moving = st.mv > 0.08;
      const frame = cached(L, 'h', ang, 'swim' + phase + (moving ? 'm' : 'i'), () => {
        const P = [], coat = rgb(L.coat), skin = rgb(L.skin), p = phase * TAU / 12;
        P.push({ e: [-1, 0, moving ? 5 : 3, 4.3], col: coat, h: 18, dome: 3, tex: cloth });
        for (const side of [-1, 1]) {
          const s = side * Math.sin(p), c = side * Math.cos(p);
          armPart(P, coat, skin, side, 2 + s * (moving ? 6 : 2), side * (5 + 2 * c), 17.6 + 1.6 * c, s * 3, side * (5.6 + c));
        }
        headParts(P, L, moving ? 2 : 0, {});
        return P;
      }, dens, water);
      blitS(ctx, frame, x, y - z + Math.sin(G.t * 5) * 0.45, sc);
      return;
    }
    if (!st.lying && !st.dead && typeof G !== 'undefined') {
      const m = ActorMotion.sample(L, 'human2', G.t, x, y, ang, st, G.timeScale || 1);
      const ph = ((String(L.skin).charCodeAt(2) || 0) + (String(L.coat).charCodeAt(3) || 0)) * 1.37;
      if (m.shiftX || m.shiftY) {
        const shift = 1 - ActorMotion.ease(m.seat / 0.55);
        x += m.shiftX * shift; y += m.shiftY * shift;
      }
      const idle = !st.aim && !st.kneel && !st.act && !st.anim && m.mv < 0.08;
      ang = m.ang;
      st = { ...st, walk: m.phase, mv: Math.max(m.mv, m.pivot * 0.46), head: m.head };
      if (idle && Math.abs(st.head) < 0.001) st.head = 0.33 * Math.sin(G.t * 0.74 + ph);
      if (idle) sc *= 1 + 0.012 * Math.sin(G.t * 1.63 + ph);
      if (st.riding && st.mount) {
        const h = st.mount;
        const track = ActorMotion.tracks.get(h.mounted || h.look);
        const gait = track && track.horse2 || h;
        z += 0.46 * Math.sin((gait.phase || 0) * 2) * Math.min(1, gait.mv || 0);
      }
      if (st.seatK !== undefined || (m.seat > 0 && m.seat < 1 && !st.riding && !st.kneel)) {
        if (st.sit === undefined) { st.sit = 1; st.chair = m.chair; }
        const f = ActorMotion.ease(m.seat);
        st.lower = Math.round(f * 8) / 8;
        if (st.lower === 0) delete st.sit;
      }
    }
    const wk = st.walkKey || walkKey(st.walk || 0, Math.min(1, st.mv || 0));
    let key = wk + (st.aim && st.wk ? 'a' + st.wk : '') + (st.riding ? 'r' : '') + (st.lying ? 'l' + (st.tied ? 't' : '') + (st.lasso ? 'L' : '') : '') + (st.hasGun ? 'g' : '') + (st.backGun ? 'b' : '') + (st.hold || '') + (st.swing > 0.2 ? 's' : '');
    // yeni duruşlar birkaç kareye nicemlenir (her kare ayrı önbellek sprite'ı)
    const ex = {};
    // kement ipi elde: kolun yeri ipin yönüne göre (nicemli; ip aynı elden çıkar, Rope.holdLocal)
    if (st.rope !== undefined && st.rope !== null && typeof Rope !== 'undefined') { const h = Rope.holdLocal(st.rope, st.swing || 0); ex.ropeH = h; key += 'P' + h[0].toFixed(1) + ',' + h[1].toFixed(1) + ',' + h[3]; } else ex.ropeH = null;
    if (st.lower) key += 'L' + st.lower;
    if (st.sit !== undefined) { const qs = st.sit < 0.3 ? 0.15 : st.sit < 0.65 ? 0.5 : 0.9; ex.sit = qs; key += 'S' + qs + (st.chair && qs > 0.8 ? 'h' : ''); }
    if (st.sleep !== undefined) { const b = st.sleep > 0 ? 1 : 0; ex.sleep = b; key += 'z' + b + (st.blanket || ''); }
    if (st.kneel) {
      key += 'K' + st.kneel;
      if (st.ground) {
        const f=st.ground;
        key += ':reach:' + [f.d,f.hip,f.front,f.back,f.lean*5,f.grip*5,...f.right,...f.left].map(v=>Math.round(v*2)).join(',');
      } else if (st.kneel === 'loot') { ex.kneelQ = Math.round((st.kneelQ || 0) * 14) / 14; key += ex.kneelQ; }
      if (!st.ground && st.kneel === 'work') { const j = Math.sin((st.kneelT || 0) * 9) > 0 ? 0.9 : -0.9; ex.kneelJ = j; key += j > 0 ? 1 : 0; }
      if (st.kneel === 'mouth') { const qm = (st.kneelQ || 0) < 0.33 ? 0 : (st.kneelQ || 0) < 0.67 ? 0.5 : 1; ex.kneelQ = qm; key += qm; }
    }
    const activity = Juice.activity(st);
    if (activity && !st.hold && !st.aim && !st.kneel) {
      const A = activity, qa = Math.round(A.q*16)/16, bite = Juice.activityFrame(A).bite;
      ex.act = { k:A.k, q:qa, col:A.col, bite };
      key += 'E' + A.k + qa + ':' + bite + (A.col || '');
    }
    if (st.reload) { const R = st.reload, uu = 0.5 - 0.5 * Math.cos(clamp01(R.q) * (R.n || 1) * TAU), ul = uu < 0.33 ? 0 : uu < 0.67 ? 0.5 : 1; ex.reloadU = ul; key += 'R' + R.wk + ul; }
    // jestler, şapka düzeltme/selam, baş çevirme, baston, bıçak, yay kirişi
    if (!ex.act && st.anim && GEST.has(st.anim) && !st.hold && !st.aim && !st.riding) { const gf = gestFrame(st.anim, st.animT || 0); ex.animF = gf; key += 'G' + st.anim + gf; }
    else ex.anim = null;   // jest çizilmeyecekse önbellek anahtarı da ayrılmasın
    { const hk = (st.hatK || 0) <= 0.15 ? 0 : st.hatK < 0.6 ? 0.5 : 1; ex.hatK = hk; if (hk) key += 'T' + hk; }
    { const hr = st.head ? Math.round(clamp(st.head, -1.2, 1.2) / 0.3) * 0.3 : 0; ex.head = hr; if (hr) key += 'D' + hr.toFixed(1); }
    if (st.gait === 'cane') key += 'C';
    if (st.wk === 'knife' && (st.aim || st.swing > 0.2)) key += 'n';
    if (st.aim && (st.wk === 'throw' || st.wk === 'lasso') && st.swing > 0) { const k = 1 - clamp01(st.swing), q = k < 0.33 ? 0.15 : k < 0.67 ? 0.5 : 0.9; ex.thr = q; key += 'Q' + q; }
    if (st.aim && st.wk === 'bow') { const dl = (st.draw || 0) < 0.33 ? 0 : st.draw < 0.67 ? 0.5 : 1; ex.draw = dl; key += 'W' + dl; }
    // yürürken omuz salınımı (sarhoş sendeler, çocuk seker), gülerken gövde sarsılır, çömelen küçülür: çizimde
    const mvk = st.riding || st.lying || st.sit !== undefined || st.kneel ? 0 : Math.min(1, st.mv || 0);
    if (mvk > 0.05) {
      const ph = st.walk || 0, gs = st.gait;
      ang += Math.sin(ph) * 0.06 * mvk * (gs === 'drunk' ? 3.5 : gs === 'kid' ? 1.5 : gs === 'cane' ? 1.4 : 1);
      if (gs === 'kid') sc *= 1 + Math.abs(Math.sin(ph)) * 0.06 * mvk;
      else if (gs === 'drunk') { const o = Math.sin(ph * 0.5) * 1.3 * mvk; x -= Math.sin(ang) * o; y += Math.cos(ang) * o; }
    }
    if (st.anim === 'laugh') sc *= 1 + Math.abs(Math.sin((st.animT || 0) * 16)) * 0.05;
    if (st.crouch && !st.riding && !st.lying && st.sit === undefined && !st.kneel) sc *= 0.88;
    const s = cached(L, 'h', ang, key, () => humanParts(L, Object.assign({}, st, { walk: phaseOf(wk), mv: wk[0] === 'i' ? 0 : wk[2] === 'f' ? 1 : 0.5, swing: st.swing > 0.2 ? 1 : 0 }, ex)), dens, water);
    blitS(ctx, s, x, y - z, sc);
  }
  // atın görünümü içerikle tekilleşir: her karede yeni nesneyle çizilen atlar (araba atı, yabani at) önbelleği şişirmez,
  // aynı renkteki atlar sprite'larını paylaşır; tp: dururken kuyruk savurmanın evresi
  const HLK = new Map();
  function horseOwner(L) {
    const k = L.col + '|' + (L.mane || '') + '|' + (L.blaze ? 1 : 0) + '|' + (L.blanket || '');
    let o = HLK.get(k);
    if (!o) { let h = 0; for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) | 0; o = { col: L.col, mane: L.mane, blaze: L.blaze, blanket: L.blanket, tp: (h >>> 0) % 1000 / 100 }; HLK.set(k, o); }
    return o;
  }
  function drawWaterAnimal(ctx, a, dens) {
    const d = a.def;
    if (a.dead || a.bound || d.shape === 'horse' || !G.world) return false;
    const depth = G.world.waterDepth(a.x, a.y);
    if (!depth) return false;
    const f = Math.min(1, depth / Swimming.animalLevel(d));
    const level = d.shape === 'snake' ? 1.6 : d.shape === 'bird' ? 5 : d.shape === 'gator' ? 3 : d.wid + 3.5;
    const wk = walkKey(f > 0.65 ? G.t * 6 : a.phase || 0, f > 0.65 ? 1 : a.mv || 0);
    const frame = cached(d, 'wet', a.ang, wk, () => animalParts({ def: d, phase: phaseOf(wk), mv: wk === 'i' ? 0 : 1 }), dens, Math.round(f * 5) * level / 5);
    blitS(ctx, frame, a.x, a.y + f * Math.sin(G.t * 4 + a.id) * 0.38, 1);
    return true;
  }
  function drawHorse(ctx, x, y, ang, L, st, dens = S) {
    const depth = !st.dead && G.world ? G.world.waterDepth(x, y) : 0;
    const water = Math.round(Math.min(22, depth) / 4) * 1.95;
    if (depth > 13) {
      st = { ...st, graze: false, rear: 0, phase: G.t * 5, mv: 0.5, nod: Math.sin(G.t * 3) * 0.95 };
      y += 0.45 * Math.sin(G.t * 3);
    }
    if (!st.dead && depth <= 13) {
      const m = ActorMotion.sample(L, 'horse2', G.t, x, y, ang, st, G.timeScale || 1);
      ang = m.ang;
      st = { ...st, phase: m.phase, mv: m.mv, pivot: m.pivot > 0.16 ? Math.sign(m.turn) : 0 };
    }
    const O = horseOwner(L), wk = walkKey(st.phase || 0, Math.min(1, st.mv || 0));
    const rq = !st.rear ? 0 : st.rear < 0.35 ? 0.3 : st.rear < 0.7 ? 0.65 : 1, nq = st.nod ? Math.round(clamp(st.nod, -1.6, 1.6) / 0.8) * 0.8 : 0;
    let tw = 0;
    if (wk === 'i' && !st.dead && !rq && typeof G !== 'undefined') { const q = Math.sin(G.t * 1.3 + O.tp * 7) * Math.sin(G.t * 0.37 + O.tp); tw = q > 0.45 ? 1 : q < -0.45 ? -1 : 0; }
    const key = wk + (st.pivot ? 'P' + st.pivot + walkKey(st.phase, 1) : '') + (st.saddle ? 's' : '') + (st.bags ? 'b' : '') + (st.graze ? 'g' : '') + (st.dead ? 'd' : '') + (rq ? 'R' + rq : '') + (nq ? 'N' + nq.toFixed(1) : '') + (tw ? 'T' + tw : '');
    blitS(ctx, cached(O, 'H', ang, key, () => horseParts(O, Object.assign({}, st, { phase: phaseOf(st.pivot ? walkKey(st.phase, 1) : wk), mv: wk[0] === 'i' ? 0 : wk[2] === 'f' ? 1 : 0.5, rear: rq, nod: nq, tail: tw })), dens, water), x, y, 1);
  }

  /* ---------------- WebGL ışık geçişi ---------------- */
  const NL = 16, NW = 8, NTN = 14;   // NTN: son geçişte uygulanan renk tonu sayısı (FX.tints)
  const VS = `attribute vec2 aP; varying vec2 vU; void main(){ vU = aP * 0.5 + 0.5; gl_Position = vec4(aP, 0.0, 1.0); }`;
  const HP = `#ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    `;
  const LFS = `${HP}
    varying vec2 vU; uniform sampler2D uC; uniform sampler2D uG; uniform vec2 uRes; uniform vec2 uOrg;
    uniform vec3 uSun; uniform vec3 uSunC; uniform vec3 uAmb; uniform float uNight; uniform float uDay;
    uniform vec4 uLP[${NL}]; uniform vec4 uLC[${NL}];
    uniform vec4 uIn; uniform vec4 uIn2; uniform vec4 uWin[${NW}]; uniform float uInAmb;   // uIn2: oyuncu arka ofisteyse ofis
    uniform sampler2D uS; uniform vec2 uSRes; uniform vec2 uShOff;
    uniform vec2 uGO; uniform vec2 uGR;   // yükseklik tamponu görünen alandan geniş: görünen alanın içindeki yeri ve boyu
    uniform float uShade; uniform float uOcc;   // gölge dokusu okunur mu (gölge ya da ortam gölgesi açık), ışık duvarda kesilir mi
    uniform float uD;   // tuval yoğunluğu: dünya pikseli başına tuval pikseli (2 tam, 1 yarım çözünürlük)
    float hgt(vec2 p){ return texture2D(uG, (p + uGO) / uGR).r * 85.0; }
    // yarım çözünürlüklü gölge ve köşe gölgesi (SHFS): dört komşu, yüksekliği bu piksele yakın olanlar ağır basar
    // (duvar dibi kenarı keskin kalır). x: güneş gölgesi, y: köşe gölgesi
    vec2 shadeAt(vec2 st0, float hr){
      vec2 st = st0 * uSRes - 0.5, b = floor(st), f = st - b, i0 = (b + 0.5) / uSRes, d = 1.0 / uSRes;
      vec4 a = texture2D(uS, i0), c = texture2D(uS, i0 + vec2(d.x, 0.0)), e = texture2D(uS, i0 + vec2(0.0, d.y)), g = texture2D(uS, i0 + d);
      float wa = (1.0 - f.x) * (1.0 - f.y) / (0.004 + abs(a.g - hr)), wc = f.x * (1.0 - f.y) / (0.004 + abs(c.g - hr));
      float we = (1.0 - f.x) * f.y / (0.004 + abs(e.g - hr)), wg = f.x * f.y / (0.004 + abs(g.g - hr));
      return (a.rb * wa + c.rb * wc + e.rb * we + g.rb * wg) / (wa + wc + we + wg);
    }
    void main(){
      vec2 p = vec2(vU.x * uRes.x, (1.0 - vU.y) * uRes.y);
      vec2 uv = vec2(vU.x, 1.0 - vU.y);
      vec3 col = texture2D(uC, uv).rgb; vec4 G = texture2D(uG, (p + uGO) / uGR);
      float h = G.r * 85.0;
      bool emW = G.g > 0.998 && G.b > 0.998, emF = G.g > 0.992 && G.g < 0.998 && G.b > 0.998;
      vec3 n = vec3(0.0, 1.0, 0.0);
      if (!emW && !emF) { n.x = G.g * 255.0 / 249.0 * 2.0 - 1.0; n.y = G.b * 255.0 / 249.0 * 2.0 - 1.0; n.z = sqrt(max(0.0, 1.0 - n.x * n.x - n.y * n.y)); }
      vec2 w = uOrg + p / uD;             // pikselin dünya (ekran) konumu
      float ndl = max(dot(n, uSun), 0.0);
      // güneş/ay gölgesi ve köşelerdeki ortam gölgesi: ayrı geçişte yarım çözünürlükte hesaplanır (SHFS)
      vec2 sa = uShade > 0.5 ? shadeAt(vU + uShOff, G.r) : vec2(1.0);   // gölge önceki bir karede hesaplandıysa kamera kayması telafi edilir
      float sh = ndl > 0.0 ? sa.x : 1.0, ao = sa.y;
      // iç mekân: çatı altı, güneş yalnızca pencere ve kapıdan
      float ak = 1.0, sk = sh;
      bool inA = uIn2.z > 0.0 && w.x > uIn2.x && w.x < uIn2.x + uIn2.z && w.y > uIn2.y && w.y < uIn2.y + uIn2.w;
      bool inB = inA || (uIn.z > 0.0 && w.x > uIn.x - 3.0 && w.x < uIn.x + uIn.z + 3.0 && w.y > uIn.y - 3.0 && w.y < uIn.y + uIn.w + 3.0);
      if (inA || (uIn.z > 0.0 && w.x > uIn.x && w.x < uIn.x + uIn.z && w.y > uIn.y && w.y < uIn.y + uIn.w)) {
        ak = uInAmb; sk = 0.0;
        if (uDay > 0.0 && h < 1.5) {
          float z = (uIn.y + uIn.w - w.y) / (uSun.y / max(uSun.z, 0.05)), xw = w.x + z * uSun.x / max(uSun.z, 0.05);
          for (int k = 0; k < ${NW}; k++) { vec4 W = uWin[k]; if (W.y > W.x && z >= W.z && z <= W.w && xw >= W.x && xw <= W.y) { sk = 1.25; } }
        }
      }
      vec3 lit = uAmb * ak * ao * (0.85 + 0.15 * n.z) + uSunC * ndl * sk;
      // nokta ışıklar: duvarda durur (iç mekânda mobilya da keser)
      vec3 P3 = vec3(w.x, w.y + h, h);
      for (int i = 0; i < ${NL}; i++) {
        vec4 L = uLP[i]; if (L.w <= 0.0) break;              // ışıklar baştan dizilir: boş yuvadan sonrası boş
        if (uLC[i].w > 0.5 && !inB) continue;                // iç ışık binadan dışarı taşmaz
        vec3 d = vec3(L.x, L.y, L.z) - P3; float dd = dot(d, d); if (dd > L.w * L.w) continue;
        float dl = sqrt(dd) + 0.001, a = 1.0 - dd / (L.w * L.w); a *= a;
        float nd = max(dot(n, d / dl), 0.0) * 0.75 + 0.25;
        vec2 ls = (vec2(L.x, L.y - L.z) - uOrg) * uD;
        float ok = 1.0;
        // ışığa giden yolda engel: sekiz örnek (yolun 13/16'sına kadar). Işığın en çok %6 vurduğu dış halkada aranmaz
        // (oradaki sızıntı görünmez; denetimlerin dörtte biri kalkar)
        if (uOcc > 0.5 && a > 0.06) for (int q = 1; q <= 8; q++) {
          float t = float(q) * 0.1015625; vec2 s = mix(p, ls, t);
          float hq = hgt(s);
          if (hq > h + (L.z - h) * t + 4.0 && hq > (uLC[i].w > 0.5 ? 0.0 : 22.0)) { ok = uLC[i].w > 0.5 ? 0.35 : 0.0; break; }
        }
        lit += uLC[i].rgb * a * nd * ok;
      }
      vec3 c = col * lit;
      if (emW) c = mix(col * lit, mix(vec3(1.0, 0.82, 0.5), vec3(1.0, 0.62, 0.3), clamp(1.0 - dot(col, vec3(0.33)), 0.0, 1.0)) * 1.35, uNight);
      if (emF) c = col * 1.25 + vec3(0.25, 0.1, 0.0);
      gl_FragColor = vec4(c, 1.0);
    }`;
  const SHFS = `${HP}
    varying vec2 vU; uniform sampler2D uG; uniform vec2 uRes; uniform vec3 uSun; uniform float uShQ; uniform vec2 uGO; uniform vec2 uGR;
    uniform float uSteps; uniform float uAo;   // güneş ışınının en çok adımı (0: gölge yok), ortam gölgesi açık mı
    uniform float uD;   // tuval yoğunluğu (2 tam, 1 yarım çözünürlük): ışın ve köşe gölgesi örnekleri dünya ölçüsünde
    float hgt(vec2 p){ return texture2D(uG, (p + uGO) / uGR).r * 85.0; }
    float aoAt(vec2 p, vec2 o, float h){ float d1 = hgt(p + o * 3.0 * uD) - h, d2 = hgt(p + o * 6.0 * uD) - h; return clamp(d1 / 12.0, 0.0, 1.0) + clamp(d2 / 12.0, 0.0, 1.0) * 0.5; }
    void main(){
      vec2 p = floor(vec2(vU.x * uRes.x, (1.0 - vU.y) * uRes.y)) + 0.5;   // iki kat yoğun tuvalde 2x2 bloğun bir pikseli
      vec4 G = texture2D(uG, (p + uGO) / uGR);
      float h = G.r * 85.0;
      bool em = G.g > 0.992 && G.b > 0.998;
      vec3 n = vec3(0.0, 1.0, 0.0);
      if (!em) { n.x = G.g * 255.0 / 249.0 * 2.0 - 1.0; n.y = G.b * 255.0 / 249.0 * 2.0 - 1.0; n.z = sqrt(max(0.0, 1.0 - n.x * n.x - n.y * n.y)); }
      // güneşe doğru tek ışın; hiçbir şeyin ulaşamayacağı yükseklikte biter (yumuşak kenarı ana geçişin dört komşulu
      // seçimi verir)
      float sh = 1.0;
      if (uSteps > 0.5 && dot(n, uSun) > 0.0) {
        vec2 u = vec2(-uSun.x / uSun.z, -uSun.y / uSun.z + 1.0) * uD;
        for (int i = 1; i <= 96; i++) {
          if (float(i) > uSteps) break;
          float d = float(i) * 1.4 * uShQ;
          if (h + d > 85.0) break;
          vec2 q = p - u * d;
          if (q.x < 0.0 || q.y < 0.0 || q.x >= uRes.x || q.y >= uRes.y) break;
          float hq = hgt(q);
          if (hq >= h + d && hq < h + d + 7.0) { sh = 0.0; break; }
        }
      }
      // köşelerde ortam gölgesi: sekiz yön (45 derece aralıkla) sabit, her pikselde sin/cos hesaplanmaz
      const float R2 = 0.70710678;
      float occ = 0.0;
      if (uAo > 0.5) occ = aoAt(p, vec2(1.0, 0.0), h) + aoAt(p, vec2(R2, R2), h) + aoAt(p, vec2(0.0, 1.0), h) + aoAt(p, vec2(-R2, R2), h)
        + aoAt(p, vec2(-1.0, 0.0), h) + aoAt(p, vec2(-R2, -R2), h) + aoAt(p, vec2(0.0, -1.0), h) + aoAt(p, vec2(R2, -R2), h);
      gl_FragColor = vec4(sh, G.r, max(0.55, 1.0 - occ * 0.07), 1.0);   // gölge, yükseklik (ana geçişte komşu seçimi için), köşe gölgesi
    }`;
  const BFS = `${HP} varying vec2 vU; uniform sampler2D uT; uniform vec2 uDir; uniform float uThr;
    void main(){ vec3 s = vec3(0.0); float wsum = 0.0;
      for (int i = -4; i <= 4; i++) { float w = exp(-float(i * i) / 8.0); vec3 c = texture2D(uT, vU + uDir * float(i)).rgb; s += max(c - uThr, 0.0) * w; wsum += w; }
      gl_FragColor = vec4(s / wsum, 1.0); }`;
  const FFS = `${HP} varying vec2 vU; uniform sampler2D uL; uniform sampler2D uB; uniform float uBloom; uniform vec2 uTone;
    uniform vec4 uTk[${NTN}]; uniform float uTo[${NTN}]; uniform vec4 uVig;
    float b2(vec2 a){ a = floor(a); return fract(a.x * 0.5 + a.y * a.y * 0.75); }
    float bay(vec2 a){ return b2(0.5 * a) * 0.25 + b2(a); }
    // 2D tuvalin soft-light karışımı (W3C): b alttaki, s ton rengi
    vec3 softL(vec3 b, vec3 s){ vec3 d = mix(sqrt(b), ((16.0 * b - 12.0) * b + 4.0) * b, step(b, vec3(0.25)));
      return mix(b + (2.0 * s - 1.0) * (d - b), b - (1.0 - 2.0 * s) * b * (1.0 - b), step(s, vec3(0.5))); }
    uniform float uBri;   // parlaklık (Ayarlar → Grafik)
    void main(){ vec3 c = (texture2D(uL, vU).rgb + texture2D(uB, vU).rgb * uBloom) * uBri;
      // omuz: parlak yüzeyler (kar, kum) patlamasın, dokusu kalsın
      c *= 1.04; vec3 hi = max(c - 0.75, 0.0); c = min(c, 0.75) + 0.25 * (1.0 - exp(-hi / 0.25));
      float dz = bay(gl_FragCoord.xy); c = floor(clamp(c, 0.0, 1.0) * 44.0 + dz) / 44.0;
      // renk tonu (klasikte CSS süzgeci: saturate, contrast): ekranın tam çözünürlüğünde ayrı bir geçiş olmasın diye burada
      c = mix(vec3(dot(c, vec3(0.213, 0.715, 0.072))), c, uTone.x); c = clamp((c - 0.5) * uTone.y + 0.5, 0.0, 1.0);
      // renk derecelendirme (FX.tints; klasikte 2D karışım geçişleri): uTo 0 düz renk, 1 soft-light, 2 renk çekme (saturation)
      for (int i = 0; i < ${NTN}; i++) { vec4 T = uTk[i]; if (T.a <= 0.0) break;
        vec3 B = uTo[i] < 0.5 ? T.rgb : uTo[i] < 1.5 ? softL(c, T.rgb) : vec3(dot(c, vec3(0.3, 0.59, 0.11)));
        c = mix(c, B, T.a); }
      // köşe karartması (css/style.css #fx-vignette ile aynı: pencereye göre elips, %55'ten köşede %50 siyaha)
      if (uVig.z > 0.0) c *= 1.0 - 0.5 * clamp((length((gl_FragCoord.xy - uVig.xy) * uVig.zw) - 0.55) / 0.45, 0.0, 1.0);
      gl_FragColor = vec4(c, 1.0); }`;
  let gl = null, glc = null, failed = false, PL = null, PS = null, PB = null, PF = null, quad = null, texC = null, texG = null, rtL = null, rtS = null, rtA = null, rtB = null, RW = 0, RH = 0, RD = 0, lastVr = '';
  function compile(fs) {
    const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(p, 0, 'aP'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const nm = gl.getActiveUniform(p, i).name; u[nm.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, nm); }
    return { p, u };
  }
  function tex(w, h, linear) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const f = linear ? gl.LINEAR : gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function rt(w, h, linear, old) {
    if (old) { gl.deleteFramebuffer(old.fb); gl.deleteTexture(old.t); }
    const t = tex(w, h, linear), fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { fb, t, w, h };
  }
  // ekran kartı yoksa (yazılım çizimi) ışık geçişi kare başına yüzlerce ms sürer: klasik çizime kalınır.
  // window.__hySoft = true yazılımda da açar (testler ve ekran görüntüsü aracı için).
  let soft = false;
  function init() {
    if (soft && window.__hySoft) { soft = false; failed = false; }
    if (gl || failed) return !!gl;
    try {
      // ekran dışı tuval: ışıklı görüntü ana tuvale kopyalanmadan devredilir (transferToImageBitmap). Sayfadaki bir WebGL
      // tuvalini drawImage ile çizmek her karede yeni bir doku ayırıp görüntüyü oraya kopyalamak demek.
      const cv = glc = typeof OffscreenCanvas !== 'undefined' && OffscreenCanvas.prototype.transferToImageBitmap && !window.__hyNoOff ? new OffscreenCanvas(1, 1) : document.createElement('canvas');
      // ekran kartı tercihi (Ayarlar → Görüntü → Ekran Kartı): tasarruflu seçildiyse tümleşik kart istenir
      gl = glc.getContext('webgl', { antialias: false, alpha: false, depth: false, preserveDrawingBuffer: false, powerPreference: G.gpuPower ? G.gpuPower() : 'high-performance', failIfMajorPerformanceCaveat: !window.__hySoft });
      if (!gl) { soft = !window.__hySoft && !!document.createElement('canvas').getContext('webgl'); throw new Error(soft ? 'yazılım çizimi' : 'WebGL yok'); }
      const ri = gl.getExtension('WEBGL_debug_renderer_info');
      if (!window.__hySoft && ri && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gl.getParameter(ri.UNMASKED_RENDERER_WEBGL))) { gl = null; soft = true; throw new Error('yazılım çizimi'); }
      PL = compile(LFS); PS = compile(SHFS); PB = compile(BFS); PF = compile(FFS);
      quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
      texC = tex(0, 0, false); texG = tex(0, 0, false); fgK = '';   // yeni bağlamın dokusu boş: FG yeniden çizilip yüklenir
      glc.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (glc === cv) { failed = true; gl = null; } });   // bilerek bırakılan eski bağlam sayılmaz
      return true;
    } catch (e) {
      console.warn('Melez çizim açılamadı, klasik çizim kullanılacak:', e);
      failed = true; gl = null; return false;
    }
  }
  function draw(prog) { gl.useProgram(prog.p); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 6); }

  /* ---------------- ışık durumu ---------------- */
  function sunState(G) {
    const h = G.hour, dl = clamp(G.daylight, 0, 1), cloud = (G.weather && G.weather.cloud) || 0, day = h > 5.2 && h < 20.3;
    const fade = day ? clamp(Math.min(h - 5.2, 20.3 - h) / 0.8, 0, 1) : 0;   // gün doğumu ve batımında güneş yumuşakça girer/çıkar
    // sabah doğudan, öğle güneyden (cepheler aydınlık), akşam batıdan; gölgeler yukarı ve yana düşer
    const a = (h - 12) / 12 * Math.PI, e = day ? 0.36 + 0.52 * Math.sin(clamp((h - 5.2) / 15.1, 0, 1) * Math.PI) : 0.95, hz = Math.cos(e);
    let s = day ? [-Math.sin(a) * hz, (Math.cos(a) * 0.45 + 0.25) * hz, Math.sin(e)] : [0.3, 0.55, 0.78];
    const l = Math.hypot(s[0], s[1], s[2]); s = s.map(v => v / l);
    const low = day ? clamp(1 - (e - 0.36) / 0.45, 0, 1) : 0, k = 1 - cloud * 0.65;
    const sunC = day ? [0.5 * dl * k * fade, (0.46 - 0.08 * low) * dl * k * fade, (0.38 - 0.16 * low) * dl * k * fade] : [0.11 * (1 - dl), 0.13 * (1 - dl), 0.22 * (1 - dl)];
    const amb = [lerp(0.13, 0.68, dl) + cloud * 0.06 * dl, lerp(0.15, 0.68, dl) + cloud * 0.06 * dl, lerp(0.25, 0.72, dl) + cloud * 0.06 * dl];
    return { dir: s, sunC, amb, dark: (1 - dl) * 0.84 + cloud * 0.08 * dl, day: day && dl > 0.3 };
  }
  function lights(G, x0, y0, vw, vh, fires, S0) {
    const out = [], W = G.world, P = G.player, night = S0.dark > 0.35, nk = clamp(S0.dark * 1.4, 0, 1);
    const inView = (x, y, r) => x + r > x0 && x - r < x0 + vw && y + r > y0 - 40 && y - r < y0 + vh + 60;
    const add = (x, y, z, r, c, k, inner) => { if (k > 0.01 && inView(x, y, r)) out.push({ x, y, z, r, c, k, inner: inner ? 1 : 0 }); };
    const IB = G.insideB;
    for (const L of W.lightsIn(x0, y0 - 40, x0 + vw, y0 + vh + 60)) {
      if (L.type === 'window') { if (night && Juice.windowLit(L) && !IB) add(L.x, L.y + 22, 6, L.r * 1.35, [1.0, 0.75, 0.42], 1.0 * nk); }
      else if (L.type === 'lamp') { if (night && !L.off) { if (L.el) add(L.x, L.y + 6, 22, 104, [0.94, 0.95, 1.0], 1.8 * nk); else add(L.x, L.y + 6, 14, 84 * Juice.flicker(L.x + L.y, G.t * 0.6, 0.035), [1.0, 0.72, 0.42], 1.7 * nk); } }   // elektrikli lamba beyaz ve titremez
      else if (L.type === 'inner') { if (IB && IB.id === L.b) add(L.x, L.y, 30, L.r * 1.5, [1.0, 0.8, 0.52], night ? 1.5 : 0.2, true); }
      else if (L.type === 'hearth') { if (IB && IB.id === L.b && !(G.upB && G.upB.id === L.b)) add(L.x, L.y, 10, L.r * 1.3 * Juice.flicker(L.x + L.y * 0.3, G.t, 0.07), [1.0, 0.6, 0.3], night ? 1.2 : 0.35, true); }
      else if (L.type === 'fire') add(L.x, L.y, 8, L.r * 1.2 * Juice.flicker(L.x, G.t, 0.08), [1.0, 0.6, 0.28], 0.4 + nk);
      else if (L.type === 'beacon') { if (night) add(L.x, L.y, 76, L.r, [1.0, 0.92, 0.6], nk); }
    }
    for (const [x, y] of fires) add(x, y, 8, 86 * Juice.flicker(x * 0.37 + y, G.t, 0.07), [1.0, 0.6, 0.28], 0.4 + nk);
    const K = G.campLit(); if (K) add(K.x, K.y, 8, (K.stokedUntil > G.clock ? 148 : 96) * Juice.flicker(3.1, G.t, 0.07), [1.0, 0.6, 0.28], 0.4 + nk);
    if (G.evFires) for (const [fx, fy] of G.evFires()) add(fx, fy, 8, 96 * Juice.flicker(fx * 0.37 + fy, G.t, 0.07), [1.0, 0.6, 0.28], 0.4 + nk);   // yol kenarındaki yabancının ateşi
    for (const f of Juice.flashes) add(f.x, f.y, 14, 80, [1.0, 0.9, 0.6], Math.min(1.6, f.t * 14));
    if (G.nomads) for (const c of G.nomads) if (c.spawned) add(c.x, c.y, 8, 100, [1.0, 0.6, 0.28], 0.4 + nk);
    G.lampsIn(e => add(e.x, e.y, 5, 108 * Juice.flicker(e.x + e.y, G.t, 0.035), [1.0, 0.82, 0.52], 1.25 * Math.max(0.3, nk)));   // yere konmuş fener
    if (P.lantern && P.has('lantern')) add(P.x + Math.cos(P.ang) * 6, P.y + Math.sin(P.ang) * 6, 16, 110, [1.0, 0.82, 0.52], 1.2 * Math.max(0.3, nk));
    else if (night && !IB) add(P.x, P.y, 18, 40, [0.75, 0.78, 0.95], 0.5 * nk);
    if (G.fx.muzzle > 0) add(P.x + Math.cos(P.aimAng || P.ang) * 10, P.y + Math.sin(P.aimAng || P.ang) * 10, 14, 90, [1.0, 0.9, 0.6], Math.min(1.6, G.fx.muzzle * 14));
    for (const tr of G.trains) if (tr.pos[0] && night) { const [x, y, a] = tr.pos[0]; add(x + Math.cos(a) * (27 + TRAIN_HL), y + Math.sin(a) * (27 + TRAIN_HL), 10, 80, [1.0, 0.95, 0.8], 0.9); }
    // motorlu taşıtların farları (motoru çalışırken)
    if (night) for (const e of G.ents) if (e.motor && (e.driver || e.rider) && !e.driverEnt) add(e.x + Math.cos(e.ang) * 22, e.y + Math.sin(e.ang) * 22, 8, 62, [1.0, 0.95, 0.82], 0.95 * nk);
    // elinde fenerli NPC (ör. Sully çakal gecesinde)
    if (night) for (const e of G.ents) if (e.lantern && !e.dead && !e.remove) add(e.x + Math.cos(e.ang + 0.9) * 4, e.y + Math.sin(e.ang + 0.9) * 4, 14, 100 * Juice.flicker(e.x, G.t, 0.04), [1.0, 0.82, 0.52], 1.1 * Math.max(0.3, nk));
    // Ak Hayalet gecenin içinde soluk bir ay ışığıyla görünür (js/legends.js)
    if (night) for (const e of G.ents) if (e.legend === 'ghost' && !e.dead && !e.remove) add(e.x, e.y, 10, 50, [0.74, 0.82, 1.0], 0.6 * nk);
    const cx = x0 + vw / 2, cy = y0 + vh / 2;
    out.sort((a, b) => (b.inner - a.inner) || dist2(a.x, a.y, cx, cy) - dist2(b.x, b.y, cx, cy));
    return out.slice(0, Math.min(NL, GFX.LIGHTS[G.settings.lightN] || NL));   // Ayarlar → Grafik → Işık Sayısı
  }

  /* ---------------- kare ---------------- */
  let FC = null, FG = null, fc = null, fg = null, HO = null, HOG = null, PG = null;
  // yükseklik tamponu (FG) görünen alandan her yönde FGM tuval pikseli geniş ve dünyaya hizalı tutulur: içeriği (parçalar,
  // örtüler) değişmedikçe ve kamera bu payın içinde kaldıkça yeniden çizilmez, ekran kartına yeniden yüklenmez; ışık ve
  // gölge geçişleri kaymayı (uGO) telafi ederek okur. Dururken hiç, yürürken ~saniyede bir çizilir. Taç deliği kayınca
  // (ağaç, lamba, tabela altında yürürken) yalnız eski ve yeni deliği kapsayan küçük kare (PG) çizilip o bölge yüklenir.
  // Gölge geçişinin girdileri (görünen parçalar, taç deliği, örtüler) aynıysa gölge de yeniden hesaplanmaz.
  // Çıktı yoğunluğu D: dünya pikseli başına tuval pikseli (Ayarlar → Grafik → Çözünürlük: tam 2, yarım 1). Pişirme her zaman
  // S yoğunluğundadır; yarım çözünürlükte pişmiş tuvaller ekrana yarı boyda çizilir (renkler ortalanarak, yükseklik tamponu
  // en yakın örnekle): pişirme kodu ve önbellekler değişmez, ekran kartının işi dörtte bire iner.
  // FGM: yükseklik tamponunun payı; HH: taç deliğinin yarı boyu; HOLE: deliğin işlendiği kare (kesirli konum için +1);
  // PGS: yamanın boyu. Hepsi tuval pikseli (tam yoğunlukta 128, 68, 137, 274)
  let D = 2, FGM = 128, HH = 68, HOLE = 137, PGS = 274;
  function density(d) { D = d; FGM = 64 * d; HH = 34 * d; HOLE = 2 * HH + 1; PGS = 2 * HOLE; }
  let SID = 0, fgX = 0, fgY = 0, fgK = '', fgH = null, pgX = 0, pgY = 0, lastShk = '', lastSun = null, lastWk = '', shX = 0, shY = 0;
  const sidOf = (o) => o.sid || (o.sid = ++SID);
  const stat = { frames: 0, ms: 0, built: 0, seg: {}, sync: 0, fg: 0, fgp: 0 };   // sync: görünür olunca tek seferde pişen parça sayısı; fg: FG çizimi, fgp: taç deliği yaması
  const seg = (k, t) => { stat.seg[k] = (stat.seg[k] || 0) * 0.9 + t * 0.1; };
  function frameCanvas(w, h) {
    if (FC && FC.width === w && FC.height === h && HO && HO.width === HOLE) return;
    FC = makeCanvas(w, h); FG = makeCanvas(w + 2 * FGM, h + 2 * FGM);
    fc = FC.getContext('2d'); fg = FG.getContext('2d');
    HO = makeCanvas(HOLE, HOLE); HOG = makeCanvas(HOLE, HOLE); PG = makeCanvas(PGS, PGS);
    for (const c of [fc, fg, HO.getContext('2d'), HOG.getContext('2d'), PG.getContext('2d')]) c.imageSmoothingEnabled = false;
    HO.getContext('2d').imageSmoothingEnabled = D < S;   // renkli üst katman yarım çözünürlükte ortalanarak küçülür
    fgK = '';
  }
  /* Üst katman (ağaç taçları, çatı kenarları): list [tuval, x, y]. hole: oyuncu taç altındaysa tuvaldeki yeri; çevresinde
     taç oyulur. Yalnız deliğin karesine değen parçalar küçük yardımcı tuvalde (scr) birleştirilip oyulur, geri kalanı
     doğrudan çizilir (eskiden bütün tuval boyunda iki yardımcı tuval temizlenip birleştiriliyordu). */
  function overlays(t, list, hole, scr, spr) {
    const k = D / S;
    if (!hole) { for (const [c, dx, dy] of list) t.drawImage(c, dx, dy, c.width * k, c.height * k); return; }
    const sx = Math.floor(hole[0] - HH), sy = Math.floor(hole[1] - HH), sc = scr.getContext('2d');
    sc.clearRect(0, 0, HOLE, HOLE);
    for (const [c, dx, dy] of list) {
      const cw = c.width * k, ch = c.height * k;
      if (dx >= sx + HOLE || dx + cw <= sx || dy >= sy + HOLE || dy + ch <= sy) { t.drawImage(c, dx, dy, cw, ch); continue; }
      t.save(); t.beginPath(); t.rect(dx, dy, cw, ch); t.rect(sx, sy, HOLE, HOLE); t.clip('evenodd'); t.drawImage(c, dx, dy, cw, ch); t.restore();
      sc.drawImage(c, dx - sx, dy - sy, cw, ch);
    }
    sc.globalCompositeOperation = 'destination-out'; sc.drawImage(spr, hole[0] - HH - sx, hole[1] - HH - sy, 2 * HH, 2 * HH); sc.globalCompositeOperation = 'source-over';
    t.drawImage(scr, sx, sy);
  }
  /* FG: kökeni (gx, gy) olan bölgenin içeriği ve anahtarı. Bölgedeki parçalar (henüz pişmeyen sıraya girer, pişince FG
     yeniden çizilir) ve kapalı (yarıdan çok görünen) örtüler. Taç deliği anahtarda değil, ayrı izlenir (fgH). */
  function fgScan(W, gx, gy, gw, gh, NC) {
    const X1 = gx + gw / D, Y1 = gy + gh / D, items = [], ovs = [], cvs = [];
    let key = gw + ',' + gh;
    for (let cy = Math.floor(gy / HC); cy * HC < Y1; cy++) for (let cx = Math.floor(gx / HC); cx * HC < X1; cx++) {
      if (cx < 0 || cy < 0 || cx >= NC || cy >= NC) continue;
      const c = chunks.get(cy * 1024 + cx);
      if (!c) { chunk(W, cx, cy, false); key += ',m' + cx + '.' + cy; continue; }
      const dx = (cx * HC - gx) * D, dy = (cy * HC - gy) * D;
      items.push([c.bg, dx, dy]); if (c.og) ovs.push([c.og, dx, dy]);
      key += ',' + sidOf(c);
    }
    for (const b of W.buildings) {
      const bxp = b.x * TS, byp = b.y * TS, bw = b.w * TS, bh = b.h * TS;
      if (bxp + bw + 50 < gx || bxp - 50 > X1 || byp + bh + 30 < gy || byp - 80 > Y1) continue;
      const AC = annexOn(b) && (b.acoverA === undefined ? 1 : b.acoverA) > 0.5 ? b._hya : null;   // arka ofisin çatısı
      if (AC && AC.gen === W._hyGen) { cvs.push([AC.g, (AC.x - gx) * D, (AC.y - gy) * D]); key += ';' + sidOf(AC); }
      if ((b.coverA === undefined ? 1 : b.coverA) <= 0.5) continue;
      if (!(b._hy && b._hy.gen === W._hyGen)) { key += ';?' + b.id; continue; }   // örtüsü henüz pişmedi
      const cv = b._hy;
      cvs.push([cv.g, (cv.x - gx) * D, (cv.y - gy) * D]); key += ';' + sidOf(cv);
    }
    return { key, items, ovs, cvs };
  }
  // FG içeriğinin (rx, ry, rw, rh) bölgesini t'ye çizer (t'nin dönüşümünü çağıran kurar): zemin, parçaların geometrisi,
  // deliği oyulmuş üst katman, örtüler. Bölgeye değmeyen tuvaller atlanır.
  function fgDraw(t, F, hole, spr, rx, ry, rw, rh) {
    const k = D / S, hit = ([c, dx, dy]) => dx < rx + rw && dx + c.width * k > rx && dy < ry + rh && dy + c.height * k > ry;
    const put = (it) => t.drawImage(it[0], it[1], it[2], it[0].width * k, it[0].height * k);
    t.fillStyle = 'rgb(0,124,124)'; t.fillRect(rx, ry, rw, rh);
    for (const it of F.items) if (hit(it)) put(it);
    overlays(t, F.ovs.filter(hit), hole, HOG, spr);
    for (const it of F.cvs) if (hit(it)) put(it);
  }
  /* FG geçerli değilse (içerik değişti ya da kamera payın dışına çıktı) görünen alan ortada kalacak biçimde yeniden
     çizilir; yalnız taç deliği kaydıysa eski ve yeni deliğin karelerini kapsayan yama (PG) çizilir. holeW: deliğin dünya
     konumu (yoksa null). Döner: 0 değişmedi, 1 yeniden çizildi (FG yüklenmeli), 2 yama (PG, FG'de pgX/pgY'ye yüklenmeli) */
  function fgUpdate(W, x0, y0, w2, h2, NC, holeW, spr) {
    const gw = w2 + 2 * FGM, gh = h2 + 2 * FGM, ox = (x0 - fgX) * D, oy = (y0 - fgY) * D;
    const hc = () => holeW ? [(holeW[0] - fgX) * D, (holeW[1] - fgY) * D] : null;   // deliğin FG tuvalindeki yeri
    if (fgK && ox >= 0 && oy >= 0 && ox <= 2 * FGM && oy <= 2 * FGM) {
      const F = fgScan(W, fgX, fgY, gw, gh, NC);
      if (F.key === fgK) {
        if (holeW ? fgH && holeW[0] === fgH[0] && holeW[1] === fgH[1] : !fgH) return 0;
        let ux0 = Infinity, uy0 = Infinity, ux1 = -Infinity, uy1 = -Infinity;
        for (const h of [fgH, holeW]) if (h) {
          const sx = Math.floor((h[0] - fgX) * D - HH), sy = Math.floor((h[1] - fgY) * D - HH);
          ux0 = Math.min(ux0, sx); uy0 = Math.min(uy0, sy); ux1 = Math.max(ux1, sx + HOLE); uy1 = Math.max(uy1, sy + HOLE);
        }
        if (ux1 - ux0 <= PGS && uy1 - uy0 <= PGS) {
          pgX = clamp(Math.floor((ux0 + ux1 - PGS) / 2), 0, gw - PGS); pgY = clamp(Math.floor((uy0 + uy1 - PGS) / 2), 0, gh - PGS);
          const pg = PG.getContext('2d');
          pg.setTransform(1, 0, 0, 1, -pgX, -pgY);
          fgDraw(pg, F, hc(), spr, pgX, pgY, PGS, PGS);
          fgH = holeW; stat.fgp++;
          return 2;
        }
      }
    }
    fgX = x0 - FGM / D; fgY = y0 - FGM / D;
    const F = fgScan(W, fgX, fgY, gw, gh, NC);
    fg.setTransform(1, 0, 0, 1, 0, 0); fg.globalAlpha = 1;
    fgDraw(fg, F, hc(), spr, 0, 0, gw, gh);
    fgK = F.key; fgH = holeW; stat.fg++;
    return 1;
  }
  // canlının gölgesi: güneşin tersine uzayan yumuşak şerit (dikey bir sütunun gölgesi). Şerit şekil başına bir kez küçük bir
  // tuvale çizilir (güneş yönü 1/64 adımla); karede canlı başına tek drawImage olur (eskiden 12-14 ayrı yarı saydam elips).
  // Canlılar yarım piksel ızgarasında durduğu için tuvalden kopya elipslerle piksel piksel aynı yere düşer.
  const SHC = new Map();
  let shcK = '';
  function creatureShadow(c, x, y, rx, ry, h, sd, k) {
    if (G.world.isWaterPx(x, y)) return;
    if (k < 0.02) return;
    if (!sd[0] && !sd[1]) h = Math.min(h, 4);   // güneş gölgesi kapalı: üst üste binen katmanlar koyu bir leke olmasın
    const qx = Math.round(sd[0] * 64) / 64, qy = Math.round(sd[1] * 64) / 64, gk = qx + ',' + qy + ',' + k;
    if (gk !== shcK) { SHC.clear(); shcK = gk; }
    const key = rx + ',' + ry + ',' + h;
    let s = SHC.get(key);
    if (!s) {
      const ax = Math.min(0, qx * h) - rx - 1, bx = Math.max(0, qx * h) + rx + 1, ay = Math.min(0, qy * h) - ry - 1, by = Math.max(0, qy * h) + ry + 1;
      const ox = Math.ceil(-ax * S), oy = Math.ceil(-ay * S), cv = makeCanvas(Math.ceil(bx * S) + ox, Math.ceil(by * S) + oy), g = cv.getContext('2d');
      g.setTransform(S, 0, 0, S, ox, oy); g.fillStyle = `rgba(0,0,0,${0.075 * k})`;
      for (let z = 0; z <= h; z += 2) { const f = z < h * 0.6 ? 1 : 0.75; g.beginPath(); g.ellipse(qx * z, qy * z, rx * f, ry * f, 0, 0, TAU); g.fill(); }
      s = { c: cv, ox, oy }; SHC.set(key, s);
    }
    c.drawImage(s.c, x - s.ox / S, y - s.oy / S, s.c.width / S, s.c.height / S);
  }
  function render(G, dt) {
    if (!init()) return false;
    const t0 = performance.now();
    density(G.ds === 1 ? 1 : 2);   // tuvalin yoğunluğu (G.resize: Ayarlar → Grafik → Çözünürlük)
    const W = G.world, P = G.player, C = G.cam, vw = G.vw, vh = G.vh, x0 = C.ox, y0 = C.oy, x1 = x0 + vw, y1 = y0 + vh, w2 = vw * D, h2 = vh * D;
    if (world !== W) { flush(W); world = W; }
    if (W._hySeason !== W.season || W._hyFx !== G.settings.sway) { if (W._hySeason !== undefined) flush(W); W._hySeason = W.season; W._hyFx = G.settings.sway; }
    if (W.hyDirty && W.hyDirty.length) { for (const [px, py, keep] of W.hyDirty) { chunks.delete(Math.floor(py / HC) * 1024 + Math.floor(px / HC)); const b = keep ? null : W.buildingAtPx(px, py); if (b) { b._hy = null; coverJobs.delete(b); } } W.hyDirty.length = 0; }
    frameCanvas(w2, h2);
    const S0 = sunState(G), sd = G.settings.shadows > 0 ? [-S0.dir[0] / S0.dir[2], -S0.dir[1] / S0.dir[2]] : [0, 0];   // gölge kapalı: ayak dibinde

    /* 1) parçalar: alt katman (yükseklik tamponu FG ayrı tutulur: 4. adımın sonu) */
    fc.setTransform(1, 0, 0, 1, 0, 0);
    fc.imageSmoothingEnabled = D < S;   // yarım çözünürlükte pişmiş tuvaller ortalanarak küçülür
    const NC = Math.ceil(WW * TS / HC), vis = [];
    let wk = w2 + ',' + h2;   // gölge geçişinin girdileri (kamera kökeninden bağımsız): görünen parçalar, taç deliği, örtüler
    const ccx0 = Math.floor(x0 / HC), ccy0 = Math.floor(y0 / HC), ccx1 = Math.floor(x1 / HC), ccy1 = Math.floor(y1 / HC);
    // parçalar bütün tuvali kaplar; yalnız dünyanın kenarı görünürken boş kalan yer deniz rengiyle doldurulur
    if (ccx0 < 0 || ccy0 < 0 || ccx1 >= NC || ccy1 >= NC) { fc.fillStyle = '#2c4b5e'; fc.fillRect(0, 0, w2, h2); }
    // gereken alan (görünen + halka) önbelleğe her zaman sığar; geçen karede atılan parçaların tuvalleri artık kullanılabilir
    NEED[0] = ccx0 - 1; NEED[1] = ccy0 - 1; NEED[2] = ccx1 + 1; NEED[3] = ccy1 + 1;
    cap = Math.max(28, (ccx1 - ccx0 + 3) * (ccy1 - ccy0 + 3) + 2);
    while (FREE_NEXT.length) FREE.push(FREE_NEXT.pop());
    for (let cy = ccy0; cy <= ccy1; cy++) for (let cx = ccx0; cx <= ccx1; cx++) {
      if (cx < 0 || cy < 0 || cx >= NC || cy >= NC) continue;
      const c = chunk(W, cx, cy, true), dx = (cx * HC - x0) * D, dy = (cy * HC - y0) * D;
      vis.push([c, dx, dy]);
      if (!PERF_OFF.chunks) fc.drawImage(c.bc, dx, dy, c.bc.width * D / S, c.bc.height * D / S);
      wk += ',' + sidOf(c);
    }
    // ileride gerekecek parçalar (hareket yönünde bir halka)
    for (let cy = ccy0 - 1; cy <= ccy1 + 1; cy++) for (let cx = ccx0 - 1; cx <= ccx1 + 1; cx++) if (cx >= 0 && cy >= 0 && cx < NC && cy < NC) chunk(W, cx, cy, false);
    const t1 = performance.now(); seg('parçalar', t1 - t0);

    /* 2) zemin katmanı (2D): izler, köpük, otlar, yerdeki eşyalar */
    fc.setTransform(D, 0, 0, D, -x0 * D, -y0 * D);
    FX.beginFrame();
    const gd = !PERF_OFF.ground;   // darboğaz ölçümünde zemin ayrıntıları çizilmez (ateşler yine toplanır)
    if (gd) { FX.drawGround(fc); Juice.drawGround(fc, x0, y0, x1, y1); }
    const fires = [], tile = W.tile, obj = W.obj, day = G.day, t = G.t, amb = !!G.settings.ambient;
    const tx0 = Math.max(0, (x0 >> 4) - 1), ty0 = Math.max(0, (y0 >> 4) - 1), tx1 = Math.min(WW - 1, (x1 >> 4) + 1), ty1 = Math.min(WH - 1, (y1 >> 4) + 1);
    // kıyı köpüğü, ışık ağları, dalga çizgileri (parçanın pişirme verisi)
    if (gd) for (let cy = Math.floor(y0 / HC); cy <= Math.floor(y1 / HC); cy++) for (let cx = Math.floor(x0 / HC); cx <= Math.floor(x1 / HC); cx++) { const c = chunks.get(cy * 1024 + cx); if (c && c.w) FX.water(fc, c.w, t, x0, y0, x1, y1, amb); }
    for (let ty = ty0; ty <= ty1; ty++) {
      const row = ty * WW;
      for (let tx = tx0; tx <= tx1; tx++) {
        const o = obj[row + tx];
        if (!o) continue;
        if (o >= 20 && o <= 28) {
          if (W.season === 3 && W.snowyTile(tx, ty)) continue;
          const hv = W.harvested.get(row + tx);
          if (hv !== undefined && hv > day) continue;
          if (gd) Spr.herb(fc, o, tx * TS + 8, ty * TS + 10, t, dist2(tx * TS + 8, ty * TS + 8, P.x, P.y) < 60 * 60);
        } else if (o === O.ARTIFACT) { if (gd && W.harvested.get(row + tx) === undefined) Spr.sparkle(fc, tx * TS + 8, ty * TS + 8, t + tx); }
        else if (o === O.CAMPFIRE) { fires.push([tx * TS + 8, ty * TS + 8]); if (Math.random() < dt * 6) G.parts.add('ember', tx * TS + 8, ty * TS + 4, 0, -10, 1, 1); FX.fireSource(tx * TS + 8, ty * TS + 8); }
        else if (o === O.STEAM) { if (Math.random() < dt * 18) G.parts.add('steam', tx * TS + rnd(-40, 56), ty * TS + rnd(-40, 56), rnd(-4, 4), -6, 2.5, 3); }
      }
    }
    for (const L of G.lostItems) Spr.sparkle(fc, L.x, L.y, t * 1.3);
    if (G.treasure && P.has('treasure_map') && dist2(G.treasure.x, G.treasure.y, P.x, P.y) < 120 * 120) { fc.fillStyle = 'rgba(90,60,30,0.6)'; fc.beginPath(); fc.ellipse(G.treasure.x, G.treasure.y, 6, 4, 0, 0, TAU); fc.fill(); }
    for (const ev of G.events) if (ev.wagon && dist2(ev.wagon.x, ev.wagon.y, P.x, P.y) < 800 * 800) Spr.object(fc, fc, O.WAGON, ev.wagon.x - 6, ev.wagon.y, 0.9, W);
    for (const tr of G.trains) tr.draw(fc, x0, y0, x1, y1);
    if (G.woodlots.size) Woodcutting.draw(fc, x0, y0, x1, y1);
    G.drawTumbles(fc);

    /* 3) canlılar: güneşe göre gölge, sonra sprite */
    const t15 = performance.now(); seg('zemin ayrıntıları', t15 - t1);
    const vis2 = [];
    for (const e of G.ents) if (e.x > x0 - 40 && e.x < x1 + 40 && e.y > y0 - 40 && e.y < y1 + 40 && !(e.rider === P) && !G.floorHid(e) && !Juice.lowerHid(e)) vis2.push(e);
    if (P.riding) vis2.push(P.riding);
    vis2.push(P);
    for (const g of Juice.ghosts) if (g.x > x0 - 40 && g.x < x1 + 40 && g.y > y0 - 40 && g.y < y1 + 40) vis2.push(g);   // binerken gelen, inince giden at
    const flat = (e) => (e.dead && !e.die) || e.bound || e.kind === 'pelt' || e.kind === 'crate' || e.kind === 'gun' || e.kind === 'lamp' ? -20 : e.kind === 'grave' ? -30 : e.hop || e.fall ? 24 : 0;   // eyerden sıçrayan atın üstünde
    vis2.sort((a, b) => (a.y + flat(a)) - (b.y + flat(b)));
    const shk = (S0.day ? 1 : 0.35) * (G.insideB ? 0.4 : 1);
    const blit = (s, x, y) => fc.drawImage(s.c, x - s.h / S, y - s.h / S, s.c.width / S, s.c.height / S);
    const human = (x, y, ang, L, st, owner, z = 0, sc = 1) => drawHuman(fc, x, y, ang, L, st, z, sc, S);
    const horse = (x, y, ang, L, st) => drawHorse(fc, x, y, ang, L, st, S);
    // eyerin arkasına yüklenmiş cesetler, leşler ve postlar (Klasik'teki Horse.draw gibi)
    const horseLoad = (h) => {
      if (!h.load || !h.load.length || h.dead) return;
      const c = Math.cos(h.ang), sn = Math.sin(h.ang);
      h.load.forEach((l, k) => { const b = -6.5 - k * 2.8; Spr.carried(fc, l, h.x + c * b, h.y + sn * b, h.ang + Math.PI / 2, l.kind === 'pelt' ? 0.8 : 0.68); });
    };
    // her varlık kamerayla aynı yarım piksel ızgarasına oturur: kayarken titremez
    let sdx = 0, sdy = 0;
    Harbor.draw(fc,G.skiff);
    if (!PERF_OFF.creatures) for (const e of vis2) {
      if (e === P && P.riding) continue;
      let nx = Math.round(e.x * D) / D - e.x, ny = Math.round(e.y * D) / D - e.y;
      if (e === P && P.rec) { nx += P.rec.x; ny += P.rec.y; }   // ateş edince geri tepme: Klasik'teki gibi bütün gövde
      fc.translate(nx - sdx, ny - sdy); sdx = nx; sdy = ny;
      if (e === P) {
        const D = Juice.playerDrop(P);
        if (D) {
          const p = Juice.diePose(P, D);
          human(P.x, P.y, p.ang, P.lookNow(), Juice.dieSt(p), P);
          continue;
        }
        if (P.sitAt) { human(P.x, P.y, P.ang, P.lookNow(), { sit: 1, chair: false }, P); continue; }
        if (P.rise) { const p = Juice.risePose(P); if (p.stage !== 'lie') creatureShadow(fc, P.x, P.y, 2.8, 2.4, 14, sd, shk); human(P.x, P.y, p.ang, P.lookNow(), Juice.riseSt(p), P); continue; }
        if (P.mountAnim) { const A = P.mountAnim, k = Math.min(1, A.t / A.dur), hop = Math.sin(k * Math.PI) * (A.on ? 6 : 5), seated = A.on ? k > 0.7 : k < 0.3; human(P.x, P.y, P.ang, P.lookNow(), seated ? { riding: true } : { walk: P.phase, mv: 0.5 }, P, hop); continue; }
        if (P.lift || P.lower) {
          // yükü omzuna alıyor ya da yere koyuyor: yerdeyken yük altta, omza yakınken üstte
          creatureShadow(fc, P.x, P.y, 2.8, 2.4, 16, sd, shk);
          const lo = Juice.liftH(P) < 0.5;
          if (lo) Juice.liftDraw(fc, P);
          human(P.x, P.y, P.ang, P.lookNow(), Juice.liftSt(P), P);
          if (!lo) Juice.liftDraw(fc, P);
          continue;
        }
        const kn = P.kneelPose();
        creatureShadow(fc, P.x, P.y, 2.8, 2.4, kn ? 14 : 22, sd, shk);
        if (kn) { human(P.x, P.y, kn.ang, P.lookNow(), kn.st, P); continue; }   // yer işinde diz çökmüş
        const hv = P.heave, Y = P.yank, yk = Y ? Player.yankArm(Math.min(1, Y.t / Y.dur)) : 0, fo = Juice.flinchOff(P), rl = !Y && P.reloadPose();   // öğürürken gövde öne kasılır; atlıyı çekerken uzanıp asılır
        const ak = Y ? 'fists' : P.aimKind(), thr = ak === 'throw' || ak === 'lasso', aim = Y ? true : !rl && (P.aiming || P.swing > (thr ? 0 : 0.2)), fish = G.fishing && !P.carry;
        const bx = P.x + Math.cos(P.ang) * hv + (fo ? fo[0] : 0), by = P.y + Math.sin(P.ang) * hv + (fo ? fo[1] : 0), ba = P.ang + (fo ? fo[2] : 0);
        const rh = P.weapon === 'lasso' && !P.carry && !Y ? P.ropeRel(ba) : null;   // kement ipi elde (js/rope.js holdLocal)
        human(bx, by, ba, P.lookNow(), { reload: rl || null, act: !Y && !rl ? P.act : null, walk: P.phase, mv: Math.min(1, P.mv), aim, wk: ak, crouch: P.crouch || P.retchT > 0, swing: Y ? yk : P.swing, draw: P.draw_, head: P.idleA || 0, hatK: P.hatK || 0, hold: fish ? 'rod' : null, rope: rh, hasGun: P.weapons.has('cattleman') || P.weapons.has('schofield'), backGun: P.weapons.has('repeater') || P.weapons.has('winchester') || P.weapons.has('rifle') || P.weapons.has('shotgun') }, P);
        if (thr && aim && !P.carry && rh === null) Juice.throwOver(fc, bx, by, ba, ak, P.swing);   // dönen ilmek, yanan fitil
        if (fish) Juice.fishDraw(fc, P, G.fishing);   // kamış, misina, şamandıra
        if (P.carry) Spr.carried(fc, P.carry, P.x - Math.cos(P.ang) * 0.8, P.y - Math.sin(P.ang) * 0.8, P.ang + Math.PI / 2, P.carry.kind === 'pelt' ? 0.9 : 0.8);
        continue;
      }
      if (e.rider === P && e.kind === 'horse') {
        creatureShadow(fc, e.x, e.y, 6, 4, 26, sd, shk);
        horse(e.x, e.y, e.ang, e.look, { phase: e.phase, mv: e.mv, saddle: true, bags: e.owner === 'player', rear: Juice.rearK(e), nod: e.nod || 0 });
        horseLoad(e);
        if (!P.mountAnim) {
          const fo = Juice.flinchOff(P), rl = P.reloadPose(), rb = 1 + Juice.rearK(e) * 3, rc = P.rec, ak = P.aimKind(), thr = ak === 'throw' || ak === 'lasso';   // şahlanınca binici geriye yaslanır
          const rx = P.x - Math.cos(e.ang) * rb + (fo ? fo[0] : 0) + (rc ? rc.x : 0), ry = P.y - Math.sin(e.ang) * rb + (fo ? fo[1] : 0) + (rc ? rc.y : 0), ra = P.ang + (fo ? fo[2] : 0), ra2 = !rl && (P.aiming || (thr && P.swing > 0));
          const rh = P.weapon === 'lasso' ? P.ropeRel(ra) : null;
          human(rx, ry, ra, P.lookNow(), { riding: true, mount: e, aim: ra2, wk: ak, swing: thr ? P.swing : 0, draw: P.draw_, reload: rl, act: P.act, rope: rh }, P, 0);
          if (thr && ra2 && rh === null) Juice.throwOver(fc, rx, ry, ra, ak, P.swing);
        }
        else { const A = P.mountAnim, k = Math.min(1, A.t / A.dur), hop = Math.sin(k * Math.PI) * (A.on ? 6 : 5), seated = A.on ? k > 0.7 : k < 0.3; human(P.x, P.y, P.ang, P.lookNow(), seated ? { riding: true } : { walk: P.phase, mv: 0.5 }, P, hop); }
        continue;
      }
      if (e.kind === 'npc') {
        // eyerden ya da koltuktan düşüyor: zeminde gölge, yükseklik kadar yukarıda gövde (js/juice.js fall)
        if (e.fall) { const F = Juice.fallPose(e); creatureShadow(fc, F.gx, F.gy, 2.8, 2.4, 22, sd, shk); human(F.gx, F.gy, F.ang, e.look, F.riding ? { riding: true } : { lying: true }, e, F.z, e.child ? 0.7 : 1); continue; }
        // yerden kalkıyor (js/juice.js rise) ya da ata binip iniyor (hop)
        if (e.rise && !e.dead) { const p = Juice.risePose(e); if (p.stage !== 'lie') creatureShadow(fc, e.x, e.y, 2.8, 2.4, 14, sd, shk); human(e.x, e.y, p.ang, e.look, Juice.riseSt(p), e, 0, e.child ? 0.7 : 1); continue; }
        if (e.hop && !e.dead) {
          const H = e.hop, p = Juice.hopPose(e);
          if (H.on && !H.ghost && e.mounted) { creatureShadow(fc, H.hx, H.hy, 6, 4, 26, sd, shk); horse(H.hx, H.hy, H.ha, e.mounted, { phase: 0, mv: 0, saddle: true }); }
          creatureShadow(fc, p.x, p.y, 2.8, 2.4, 22, sd, shk);
          human(p.x, p.y, p.ang, e.look, p.seated ? { riding: true } : { walk: e.phase || 0, mv: 0.5 }, e, p.z);
          continue;
        }
        // ölürken sendeler, dizlerine çöker, yığılır (js/juice.js die); yatınca olağan ceset çizimi
        if (e.collapse || e.die && e.dead) { const p = Juice.diePose(e); if (p.stage !== 'lie') { creatureShadow(fc, e.x, e.y, 2.8, 2.4, p.stage === 'stagger' ? 22 : 14, sd, shk); human(e.x, e.y, p.ang, e.look, Juice.dieSt(p), e, 0, e.child ? 0.7 : 1); continue; } }
        const fo = Juice.flinchOff(e), fx = fo ? fo[0] : 0, fy = fo ? fo[1] : 0, fa = fo ? fo[2] : 0;
        const rl = e.weapon && e.reloadT > 0 && !e.dead ? Juice.reloadSt(e, e.weapon, e.reloadDur) : null;
        if (e.feud?.st === 'loot' && e.feud.searchT && !e.dead && !e.bound && !e.mounted) {
          creatureShadow(fc, e.x, e.y, 2.8, 2.4, 14, sd, shk);
          human(e.x, e.y, e.ang, e.look, GroundMotion.search(e), e);
          continue;
        }
        if (e.mounted && !e.dead) { creatureShadow(fc, e.x, e.y, 6, 4, 26, sd, shk); horse(e.x, e.y, e.hAng === undefined ? e.ang : e.hAng, e.mounted, { phase: e.phase, mv: e.mv, saddle: true }); human(e.x + fx, e.y + fy, e.ang + fa, e.look, { riding: true, mount: e, aim: !rl && e.hostile && e.aggro !== false, wk: e.weapon ? WEAPONS[e.weapon].kind : null, reload: rl }, e); continue; }
        const sc = e.child ? e.kk || 0.7 : 1;
        if (e.dead || e.state === 'hurt' || e.bound) {
          if (e.dead && !e.inWater) { const pk = Math.min(1, (e.deadT || 0) / 6), r = 3 + 6 * pk; fc.fillStyle = `rgba(${130 - 62 * pk | 0},10,10,${(0.5 + 0.2 * pk) * (1 - 0.7 * Juice.soak(e))})`; fc.beginPath(); fc.ellipse(e.x + 2, e.y + 2, r * 1.1, r * 0.66, 0, 0, TAU); fc.fill(); }
          human(e.x, e.y, e.ang, e.look, { lying: true, tied: e.state === 'tied', lasso: e.state === 'lassoed' }, e, 0, sc);   // ipliyse göğüste sargılar
          if (e.bound) {
            const ca = Math.cos(e.ang), sa = Math.sin(e.ang);
            if (e.wrig) { const o = 6.5 + Math.sin(e.wrig * 20); fc.fillStyle = 'rgba(255,255,255,0.5)'; fc.fillRect(e.x + ca * o - 0.6, e.y + sa * o - 0.4, 1.2, 0.8); }   // ipte kıvranma
            if (e.state === 'downed' && e.downT > 0 && Math.sin(G.t * 3) > 0.6) { fc.fillStyle = 'rgba(240,230,200,0.7)'; fc.fillRect(e.x - 0.6, e.y - 9, 1.2, 1.2); fc.fillRect(e.x + 2, e.y - 10, 1, 1); }
          }
          continue;
        }
        if ((e.state === 'sit' || e.state === 'sleep') && !e.held) {
          if (e.state === 'sleep') { human(e.x, e.y, e.ang + Math.PI, e.look, { lying: true, sleep: Juice.breath(e), blanket: Juice.blanketCol(e) }, e, 0, sc); Juice.sleepZ(fc, e); }
          else {
            creatureShadow(fc, e.x, e.y, 2.8 * sc, 2.4 * sc, 14 * sc, sd, shk);
            human(e.x + fx, e.y + fy, e.ang + fa, e.look, { sit: 1, chair: Juice.seatChair(e), anim: e.anim ? e.anim.k : null, animT: e.anim ? e.anim.t : 0, head: e.lookAt != null ? clamp(angDiff(e.ang, e.lookAt), -1.2, 1.2) : 0 }, e, 0, sc);
          }
          if (e.witness) { const bob = Math.sin(G.t * 6) * 0.8; fc.fillStyle = 'rgba(20,12,6,0.8)'; fc.fillRect(e.x - 1.6, e.y - 15 + bob, 3.2, 8.4); fc.fillStyle = '#f0a030'; fc.fillRect(e.x - 0.8, e.y - 14.2 + bob, 1.6, 4.2); fc.fillRect(e.x - 0.8, e.y - 9.2 + bob, 1.6, 1.6); }
          continue;
        }
        creatureShadow(fc, e.x, e.y, 2.8 * sc, 2.4 * sc, 22 * sc, sd, shk);
        const an = e.anim;
        human(e.x + fx, e.y + fy, e.ang + fa, e.look, {
          reload: rl, walk: e.phase, mv: Math.min(1, e.mv),
          crouch: e.state === 'cower' || e.state === 'sit' || e.state === 'sleep' || e.held || (an && an.k === 'tie') || (e.cov && e.cov.st === 'hide'),
          anim: an ? an.k : null, animT: an ? an.t : 0, gait: e.walkStyle || (e.gt && e.gt.style),
          hatK: an && an.k === 'tiphat' ? Math.sin(Math.min(1, an.t / an.dur) * Math.PI) : 0,
          aim: !rl && ((e.hostile && (e.aggro || e.isLaw) && !!e.weapon) || e.state === 'robbing' || !!e.gAim), wk: e.weapon ? WEAPONS[e.weapon].kind : (e.state === 'fightFist' ? 'fists' : null),
          swing: e.swing > 0 ? e.swing : 0, hasGun: !!e.weapon, hold: e.state === 'flee' || e.state === 'report' ? null : e.carry2,
          head: e.lookAt != null ? clamp(angDiff(e.ang, e.lookAt), -1.2, 1.2) : 0,
        }, e, 0, sc);
        if (e.lantern) {
          // elinde fener (ör. Sully çakal gecesinde): sapı ve sıcak camı
          const hx = e.x + Math.cos(e.ang + 0.9) * 4.2, hy = e.y + Math.sin(e.ang + 0.9) * 4.2 - 3;
          fc.fillStyle = '#3a2a1a'; fc.fillRect(hx - 1.3, hy - 2.4, 2.6, 0.7); fc.fillRect(hx - 1.3, hy + 1.2, 2.6, 0.7);
          fc.fillStyle = '#ffd890'; fc.fillRect(hx - 1, hy - 1.7, 2, 2.9);
        }
        if (e.witness && !e.dead) { const bob = Math.sin(G.t * 6) * 0.8; fc.fillStyle = 'rgba(20,12,6,0.8)'; fc.fillRect(e.x - 1.6, e.y - 15 + bob, 3.2, 8.4); fc.fillStyle = e.held ? '#f0e0b0' : '#f0a030'; fc.fillRect(e.x - 0.8, e.y - 14.2 + bob, 1.6, 4.2); fc.fillRect(e.x - 0.8, e.y - 9.2 + bob, 1.6, 1.6); }
        continue;
      }
      if (e.kind === 'ghostH') { fc.globalAlpha = e.a; horse(e.x, e.y, e.ang, e.look, { phase: e.phase, mv: e.mv, saddle: true }); fc.globalAlpha = 1; continue; }
      if (e.kind === 'horse') { if (!e.dead) creatureShadow(fc, e.x, e.y, 6, 4, 18, sd, shk); horse(e.x, e.y, e.ang, e.look, { phase: e.phase, mv: e.mv, saddle: e.saddle, dead: e.dead, graze: e.graze && !e.rider, bags: e.owner === 'player', rear: Juice.rearK(e), nod: e.nod || 0 }); horseLoad(e); continue; }
      if (e.kind === 'animal') {
        if (e.hide) continue;
        if (e.def.shape === 'horse') { horse(e.x, e.y, e.ang, { col: e.def.col, mane: e.def.col2 }, { phase: e.phase, mv: e.mv, dead: e.dead }); continue; }
        if (e.dead) { e.draw(fc); if (e.gr) e.gr.drawFill(fc); continue; }
        if (e.bound) { e.draw(fc); continue; }
        creatureShadow(fc, e.x, e.y, e.def.len * 0.35, e.def.wid * 0.4, e.def.wid + 4, sd, shk);
        if (!drawWaterAnimal(fc, e, S)) {
          const wk = walkKey(e.phase || 0, Math.min(1, e.mv || 0));
          blit(cached(e.def, 'A' + (e.skinned ? 's' : ''), e.ang, wk, () => animalParts({ def: e.def, skinned: e.skinned, phase: phaseOf(wk), mv: wk[0] === 'i' ? 0 : 1 })), e.x, e.y);
        }
        continue;
      }
      e.draw(fc);   // araba, sandık, post, kamp, dekor: 2D çizim
    }
    fc.translate(-sdx, -sdy);
    if (UI.workTarget) Woodcutting.drawAxe(fc, G.player);
    if (!PERF_OFF.creatures) { G.drawProjs(fc); G.parts.draw(fc, x0, y0, x1, y1); }
    const t2 = performance.now(); seg('canlılar', t2 - t15);

    /* 4) üst katman (ağaç taçları, fener başları) ve bina örtüleri */
    fc.setTransform(1, 0, 0, 1, 0, 0);
    const under = G.playerUnderCanopy(), ovc = [];
    if (under) wk += 'u' + P.x + ',' + P.y;
    for (const [c, dx, dy] of vis) if (c.oc) ovc.push([c.oc, dx, dy]);
    if (!PERF_OFF.overlays) overlays(fc, ovc, under ? [(P.x - x0) * D, (P.y - y0 - 4) * D] : null, HO, G.holeSpr);
    const IB = G.insideB, k = Math.min(1, dt * 7);
    for (const b of W.buildings) {
      const bxp = b.x * TS, byp = b.y * TS, bw = b.w * TS, bh = b.h * TS;
      if (bxp + bw + 50 < x0 || bxp - 50 > x1 || byp + bh + 30 < y0 || byp - 80 > y1) {
        // yakında görünecek bina: örtüsü kare bütçesinden önceden pişer
        if (!(bxp + bw + 50 + HC < x0 || bxp - 50 - HC > x1 || byp + bh + 30 + HC < y0 || byp - 80 - HC > y1) && !(b._hy && b._hy.gen === W._hyGen) && !coverJobs.has(b)) coverJobs.set(b, { gen: coverGen(b, W), spent: 0 });
        continue;
      }
      // arka ofisin çatısı: oyuncu ofisteyken saydam, arkasındayken yarı saydam
      const A = annexOn(b) && b.off;
      if (A) {
        const ptx = P.x >> 4, pty = P.y >> 4, inA = b === IB && (inAnnex(b, ptx, pty) || (ptx === A.dx && pty === b.y));
        const ta = inA ? 0 : P.x > A.x * TS - 6 && P.x < (A.x + A.w) * TS + 6 && P.y > A.y * TS - 34 && P.y < byp ? 0.4 : 1;
        b.acoverA = b.acoverA === undefined ? ta : b.acoverA + (ta - b.acoverA) * k;
        if (b.acoverA >= 0.02) {
          const ac = annexCover(b, W);
          fc.globalAlpha = b.acoverA;
          if (!PERF_OFF.covers) fc.drawImage(ac.c, (ac.x - x0) * D, (ac.y - y0) * D, ac.c.width * D / S, ac.c.height * D / S);
          if (b.acoverA > 0.5) wk += ';' + sidOf(ac);
        }
      }
      let target = 1;
      if (b === IB) target = 0;
      else if (P.x > bxp - 6 && P.x < bxp + bw + 6 && P.y > byp - 34 && P.y < byp + bh - (b.def.tall ? 30 : 22)) target = 0.4;
      b.coverA = b.coverA === undefined ? target : b.coverA + (target - b.coverA) * k;
      if (b.coverA < 0.02) continue;
      const cv = cover(b, W);
      fc.globalAlpha = b.coverA;
      if (!PERF_OFF.covers) fc.drawImage(cv.c, (cv.x - x0) * D, (cv.y - y0) * D, cv.c.width * D / S, cv.c.height * D / S);
      if (b.coverA > 0.5) wk += ';' + sidOf(cv);   // yükseklik tamponunda yalnız yarıdan çok görünen örtü durur
    }
    fc.globalAlpha = 1;
    fc.setTransform(D, 0, 0, D, -x0 * D, -y0 * D);
    Juice.drawAfterCovers(fc, x0, y0, x1, y1, dt);
    fc.setTransform(1, 0, 0, 1, 0, 0);
    // yükseklik tamponu: yalnız içeriği değişince ya da kamera payın dışına çıkınca yeniden çizilir; taç deliği kayınca yamanır
    const fgNew = fgUpdate(W, x0, y0, w2, h2, NC, under ? [P.x, P.y - 4] : null, G.holeSpr);
    const t3 = performance.now(); seg('üst katman', t3 - t2);

    /* 5) WebGL ışık */
    if (glc.width !== w2 || glc.height !== h2) { glc.width = w2; glc.height = h2; }
    // gölge tamponu dünya çözünürlüğünde (tam yoğunlukta tuvalin yarısı, yarımda tuvalin kendisi); parlama tamponu dünya
    // pikselinin yarısı: bulanıklık dünyada aynı genişlikte kalır
    const shS = D === 2 ? 1 : 0, blS = D === 2 ? 2 : 1;
    if (RW !== w2 || RH !== h2 || RD !== D) { RW = w2; RH = h2; RD = D; lastVr = ''; lastWk = ''; rtL = rt(w2, h2, true, rtL); rtS = rt(w2 >> shS, h2 >> shS, false, rtS); rtA = rt(w2 >> blS, h2 >> blS, true, rtA); rtB = rt(w2 >> blS, h2 >> blS, true, rtB); }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texC); if (!PERF_OFF.upload) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, FC);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texG);
    if (fgNew === 1) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, FG);
    else if (fgNew === 2) gl.texSubImage2D(gl.TEXTURE_2D, 0, pgX, pgY, gl.RGBA, gl.UNSIGNED_BYTE, PG);
    const gOx = (x0 - fgX) * D, gOy = (y0 - fgY) * D;   // görünen alanın FG içindeki yeri (tuval pikseli)
    // görünür alan: tuvalin kenar payı yalnızca dörtnala uzaklaşınca görünür, iç mekânda yakınlaşınca daha da azı;
    // ışık ve gölge geçişleri yalnızca görünen kısma (parlama için birkaç piksel payla) çizilir
    const scis = (k) => { if (vr) { gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.floor(vr[0] / k), Math.floor(vr[1] / k), Math.ceil(vr[2] / k), Math.ceil(vr[3] / k)); } else gl.disable(gl.SCISSOR_TEST); };
    let vr = null;
    if (!FX.drunkCss && G.scale > 0) {
      const zo = G.camZoom && G.camZoom.out > 0 ? G.camZoom.out : 1, hw = innerWidth / (2 * G.scale * zo), hh = innerHeight / (2 * G.scale * zo), m = 8;
      const X0 = Math.max(0, Math.floor((vw / 2 - hw) * D - m)), X1 = Math.min(w2, Math.ceil((vw / 2 + hw) * D + m));
      const Y0 = Math.max(0, Math.floor((vh / 2 - hh) * D - m)), Y1 = Math.min(h2, Math.ceil((vh / 2 + hh) * D + m));
      if (X1 > X0 && Y1 > Y0 && (X1 - X0) * (Y1 - Y0) < w2 * h2) vr = [X0, h2 - Y1, X1 - X0, Y1 - Y0];   // GL'de y aşağıdan yukarı
    }
    stat.lit = vr ? +(vr[2] * vr[3] / (w2 * h2)).toFixed(3) : 1;
    // görünür alan değişince ışık tamponunun dışı karartılır: parlama bulanıklığı kenarda eski görüntüden beslenmez
    const vk = vr ? vr.join(',') : 'hepsi';
    if (vk !== lastVr) { lastVr = vk; gl.bindFramebuffer(gl.FRAMEBUFFER, rtL.fb); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
    // güneş/ay gölgesi ve köşe gölgesi: dünya çözünürlüğünde (iki kat yoğun tuvalin yarısı), görünen alanın SHM piksel
    // dışına kadar; ana geçiş yüksekliğe duyarlı büyütür. FG'nin dünyadaki içeriği, görünen alan ve gölge kalitesi aynı,
    // güneş belirgin dönmediyse (en çok yarım dünya pikseli) ve kamera bu payın içinde kaydıysa önceki sonuç kaymayı
    // telafi ederek okunur: duran sahnede hiç, yürürken birkaç karede bir hesaplanır
    // Ayarlar → Grafik: güneş gölgesi kademesi (0 kapalı, 1 düşük, 2 yüksek, 3 ultra: ışın adımı ve en çok adım) ve ortam
    // gölgesi. İkisi de kapalıysa gölge geçişi hiç çizilmez, ışık geçişi gölge dokusunu okumaz
    const GS = G.settings, shL = GS.shadows | 0, aoOn = !!GS.ao, shPass = shL > 0 || aoOn;
    const shQ = [1, 1.6, 1, 0.65][shL] || 1, shSteps = [0, 30, 48, 94][shL] || 0, shKey = vk + '|' + shL + (aoOn ? 'a' : ''), SD = S0.dir, SHM = 16 * D;
    let shDx = (x0 - shX) * D, shDy = (y0 - shY) * D;
    if (!shPass) lastShk = '';   // yeniden açılınca hemen hesaplansın
    else if (wk !== lastWk || shKey !== lastShk || !lastSun || Math.abs(SD[0] - lastSun[0]) + Math.abs(SD[1] - lastSun[1]) + Math.abs(SD[2] - lastSun[2]) > 0.004 || Math.abs(shDx) > SHM - 4 || Math.abs(shDy) > SHM - 4) {
      lastWk = wk; lastShk = shKey; lastSun = SD.slice(); shX = x0; shY = y0; shDx = shDy = 0; stat.shadow = (stat.shadow || 0) + 1;
      gl.bindFramebuffer(gl.FRAMEBUFFER, rtS.fb); gl.viewport(0, 0, rtS.w, rtS.h);
      if (vr) {
        const X = Math.max(0, vr[0] - SHM), Y = Math.max(0, vr[1] - SHM), X1 = Math.min(w2, vr[0] + vr[2] + SHM), Y1 = Math.min(h2, vr[1] + vr[3] + SHM);
        const f = w2 / rtS.w;   // gölge tamponu tuvalin yarısı (tam) ya da kendisi (yarım)
        gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.floor(X / f), Math.floor(Y / f), Math.ceil((X1 - X) / f), Math.ceil((Y1 - Y) / f));
      } else gl.disable(gl.SCISSOR_TEST);
      gl.useProgram(PS.p);
      gl.uniform1i(PS.u.uG, 1); gl.uniform2f(PS.u.uRes, w2, h2); gl.uniform3fv(PS.u.uSun, SD); gl.uniform1f(PS.u.uShQ, shQ);
      gl.uniform1f(PS.u.uSteps, shSteps); gl.uniform1f(PS.u.uAo, aoOn ? 1 : 0); gl.uniform1f(PS.u.uD, D);
      gl.uniform2f(PS.u.uGO, gOx, gOy); gl.uniform2f(PS.u.uGR, FG.width, FG.height);
      draw(PS);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, rtL.fb); gl.viewport(0, 0, w2, h2); scis(1);
    const u = PL.u; gl.useProgram(PL.p);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, rtS.t);
    gl.uniform1i(u.uC, 0); gl.uniform1i(u.uG, 1); gl.uniform1i(u.uS, 2); gl.uniform2f(u.uSRes, rtS.w, rtS.h); gl.uniform2f(u.uRes, w2, h2); gl.uniform2f(u.uOrg, x0, y0);
    gl.uniform2f(u.uGO, gOx, gOy); gl.uniform2f(u.uGR, FG.width, FG.height);
    gl.uniform2f(u.uShOff, shDx / w2, -shDy / h2);   // gölge hesaplandığından beri kamera kayması (GL'de y ters)
    gl.uniform1f(u.uShade, shPass ? 1 : 0); gl.uniform1f(u.uOcc, GS.lightOcc ? 1 : 0); gl.uniform1f(u.uD, D);
    gl.uniform3fv(u.uSun, S0.dir); gl.uniform3fv(u.uSunC, S0.sunC); gl.uniform3fv(u.uAmb, S0.amb);
    gl.uniform1f(u.uNight, clamp((S0.dark - 0.3) * 2.5, 0, 1)); gl.uniform1f(u.uDay, S0.day ? 1 : 0);
    const Ls = lights(G, x0, y0, vw, vh, fires, S0), LP = new Float32Array(NL * 4), LC = new Float32Array(NL * 4);
    Ls.forEach((L, i) => { LP.set([L.x, L.y, L.z, L.r], i * 4); LC.set([L.c[0] * L.k, L.c[1] * L.k, L.c[2] * L.k, L.inner], i * 4); });
    gl.uniform4fv(u.uLP, LP); gl.uniform4fv(u.uLC, LC);
    const WN = new Float32Array(NW * 4);
    if (IB) {
      gl.uniform4f(u.uIn, IB.x * TS, IB.y * TS, IB.w * TS, IB.h * TS); gl.uniform1f(u.uInAmb, S0.dark > 0.35 ? 1.9 : 0.95);
      const A = IB.off, ptx = P.x >> 4, pty = P.y >> 4;   // arka ofisteyken ofisin içi de iç mekân
      if (A && (inAnnex(IB, ptx, pty) || (ptx === A.dx && pty === IB.y))) gl.uniform4f(u.uIn2, A.x * TS, A.y * TS, A.w * TS, (IB.y - A.y) * TS + 3); else gl.uniform4f(u.uIn2, 0, 0, 0, 0);
      const nW = Math.max(1, Math.floor(IB.w / 3)); let k2 = 0;
      for (let q = 0; q < nW && k2 < NW - 1; q++) { const cx = IB.x * TS + (q + 0.5) * IB.w * TS / nW; if (Math.abs(cx - IB.door.x) >= 14) WN.set([cx - 5, cx + 5, 4, 16], (k2++) * 4); }
      WN.set([IB.door.x - 8, IB.door.x + 8, 0, 14], k2 * 4);
    } else { gl.uniform4f(u.uIn, 0, 0, 0, 0); gl.uniform4f(u.uIn2, 0, 0, 0, 0); gl.uniform1f(u.uInAmb, 1); }
    gl.uniform4fv(u.uWin, WN);
    if (!PERF_OFF.light) draw(PL);
    gl.disable(gl.SCISSOR_TEST);
    // parlama: dörtte bir çözünürlükte yatay + dikey bulanıklık
    gl.bindFramebuffer(gl.FRAMEBUFFER, rtA.fb); gl.viewport(0, 0, rtA.w, rtA.h);
    const blo = !PERF_OFF.bloom && !!GS.bloom;   // Ayarlar → Grafik → Parlama
    gl.useProgram(PB.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, rtL.t); gl.uniform1i(PB.u.uT, 0); gl.uniform2f(PB.u.uDir, 2.5 / rtA.w, 0); gl.uniform1f(PB.u.uThr, 1.15 - S0.dark * 0.4); if (blo) draw(PB);   // gündüz yalnızca çok parlak (ışıyan) yerler parlar
    gl.bindFramebuffer(gl.FRAMEBUFFER, rtB.fb);
    gl.bindTexture(gl.TEXTURE_2D, rtA.t); gl.uniform2f(PB.u.uDir, 0, 2.5 / rtA.h); gl.uniform1f(PB.u.uThr, 0); if (blo) draw(PB);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w2, h2);
    gl.useProgram(PF.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, rtL.t); gl.uniform1i(PF.u.uL, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, rtB.t); gl.uniform1i(PF.u.uB, 1); gl.uniform1f(PF.u.uBloom, blo ? 0.9 + S0.dark * 0.8 : 0);
    gl.uniform1f(PF.u.uBri, GFX.BRIGHT[GS.bright] || 1);
    gl.uniform2f(PF.u.uTone, G.settings.tone === 1 ? 1 : 0.93, G.settings.tone === 1 ? 1 : 0.96);   // css/style.css --tone ile aynı
    // renk tonları (FX.post'un derecelendirmesi) burada: her biri ekran boyu ayrı bir 2D karışım geçişi olmaz (soft-light
    // karışımı tuvalde ekranın kopyalanıp yeniden boyanması demek)
    FX.grade(dt); FX.graded = true;
    const TQ = FX.tints(), TK = new Float32Array(NTN * 4), TO = new Float32Array(NTN);
    TQ.slice(0, NTN).forEach(([, op, col, a], i) => { const c = hexToRgb(col); TK.set([c[0] / 255, c[1] / 255, c[2] / 255, a], i * 4); TO[i] = op === 'soft-light' ? 1 : op === 'saturation' ? 2 : 0; });
    gl.uniform4fv(PF.u.uTk, TK); gl.uniform1fv(PF.u.uTo, TO);
    // köşe karartması: pencerenin ortası (GL'de y aşağıdan) ve elipsin yarıçapları (köşeden geçer), tuval pikseliyle
    if (!GS.vignette) gl.uniform4f(PF.u.uVig, 0, 0, 0, 0);   // Ayarlar → Grafik → Köşe Karartması kapalı
    else { const zo = G.camZoom && G.camZoom.out > 0 ? G.camZoom.out : 1, k = D / (G.scale * zo), cw = innerWidth / 2, ch = innerHeight / 2;
      gl.uniform4f(PF.u.uVig, (cw - (G.cvL || 0)) * D / G.scale, h2 - (ch - (G.cvT || 0)) * D / G.scale, 1 / (cw * Math.SQRT2 * k), 1 / (ch * Math.SQRT2 * k)); }
    scis(1); draw(PF); gl.disable(gl.SCISSOR_TEST);
    FX.glTint = true;
    if (gl.isContextLost && gl.isContextLost()) return false;
    const t4 = performance.now(); seg('ışık (GPU komutları)', t4 - t3);

    /* 6) ekrana: ışıklı görüntü, sonra 2D üst katmanlar (alev, kuşlar, bulutlar, arayüz, hava, renk tonu) */
    const ctx = G.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (!PERF_OFF.present) {
      if (glc.transferToImageBitmap) { const bm = glc.transferToImageBitmap(); ctx.drawImage(bm, 0, 0); bm.close(); }   // görünen alanın dışı siyah kalır
      else ctx.drawImage(glc, 0, 0);
    }
    const t5 = performance.now(); seg('GPU bekleme', t5 - t4);
    ctx.setTransform(D, 0, 0, D, 0, 0);
    ctx.save(); ctx.translate(-x0, -y0);
    for (const [x, y] of fires) Spr.fire(ctx, x, y, t);
    ctx.restore();
    const CB = G.cellarB && G.cellarB();
    if (CB) G.drawCellarDark(CB, G.daylight);   // harabenin mahzeni: karanlık (js/ruins.js)
    G.renderTail(ctx, dt, x0, y0, x1, y1, fires, false);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // arka plan işleri: kare aralığına göre pay (60 Hz'de ~6, 144 Hz'de ~2.4 ms), yetişmeyecek işe ek süre
    const fm = G.frameMs || 16.7, base = Math.max(0.75, Math.min(6, fm * 0.35) - (performance.now() - t0) * 0.3), q = queue(x0, y0, x1, y1);
    runJobs(jobBudget(q, base, C, dt, fm), q);
    seg('2D üst katman', performance.now() - t5);
    stat.frames++; sprTick++; stat.ms = stat.ms * 0.95 + (performance.now() - t0) * 0.05; stat.lights = Ls.length; stat.chunks = chunks.size;
    stat.D = D; stat.sh = shPass ? shL : -1; stat.bloom = blo; stat.vig = !!GS.vignette;   // grafik ayarlarının bu karedeki etkisi (testler, hata ayıklama)
    return true;
  }

  /* Bağlamı bırak: sonraki available() yeni güç tercihiyle (ekran kartı değişti) baştan kurar */
  function reset() {
    try { const x = gl && gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) {}
    gl = null; glc = null; failed = false; soft = false;
    PL = PS = PB = PF = null; quad = texC = texG = null; rtL = rtS = rtA = rtB = null; RW = RH = 0; lastVr = ''; fgK = '';
  }

  return {
    render, stat, reset, flush: (W) => flush(W || world),
    // canlı sprite'ları Klasik çizici de kullanır (Spr.human / Spr.horse, yoğunluk 1); beat: Klasik'in her karesi (önbellek yaşı)
    drawHuman, drawHorse, drawWaterAnimal, beat() { sprTick++; },
    // testler için: bir noktanın parçasını ve bir binanın örtüsünü hemen pişir; bekleyen işleri yürüt, örtü sırada mı
    _bake(W, x, y) { return chunk(W, Math.floor(x / HC), Math.floor(y / HC), true); }, _cover(b, W) { return cover(b, W); },
    _jobs(ms) { runJobs(ms, queue(-1e9, -1e9, 1e9, 1e9)); return { chunks: jobs.size, covers: coverJobs.size }; }, _coverQueued(b) { return coverJobs.has(b); },
    _queued() { return { chunks: jobs.size, covers: coverJobs.size, cached: chunks.size, cap }; },
    // inşa menüsündeki kademe önizlemesi: tek yapının örtüsü ve iç mekânı kendi tamponlarına (ışıksız renk katmanı)
    preview(b, W) {
      const w = (b.w * TS + 8) * S, h = (b.h * TS + 24) * S;
      const tg = { c: new Uint8ClampedArray(w * h * 4), g: new Uint8ClampedArray(w * h * 4), w, h, ox: b.x * TS - 4, oy: b.y * TS - 20, o: null };
      const gi = interior(b, W, tg); while (!gi.next().done);
      const gc = coverGen(b, W); let r; do { r = gc.next(); } while (!r.done);
      TG = null; LAYER = 0;
      const int = makeCanvas(w, h); int.getContext('2d').putImageData(new ImageData(tg.c, w, h), 0, 0);
      return { ext: r.value.c, int };
    },
    get _cost() { return { ...cost, v: camV }; },
    available() { return init(); },
    gpu() { try { const ri = gl && gl.getExtension('WEBGL_debug_renderer_info'); return gl ? String(gl.getParameter(ri ? ri.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : ''; } catch (e) { return ''; } },   // darboğaz ölçümü için
    get canvas() { return glc; },
  };
})();
