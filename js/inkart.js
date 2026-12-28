'use strict';
/* ==========================================================
   FRONTIER'S END — el çizimi: mürekkepli kalem ve suluboya
   Ana menünün tabelası ve karakter kataloğunun masası, kâğıdı, çizgileri oyunun içinde çizilir. Üç katman:
     A  boya: düz renkler        S  gölge: ne kadar koyu        I  mürekkep: kontur ve ayrıntı
   Sonra birleştirilir (finish): gölge iki kat sır ve el taraması olur, boya kenarda birikir, konturun kalınlığı oynar.
   Kişiler ve atlar oyunun modellerinden çizilir: js/inkmodel.js.
   ========================================================== */

/* çizim bağlamı: tuval komutlarını üç katmana dağıtır; yollar ekran noktasına çevrilip saklanır */
class InkPen {
  constructor(w, h, k, x, y) {
    this.w = w; this.h = h; this.k = k; this.M = [k, 0, 0, k, x, y]; this.st = []; this.subs = []; this.base = null; this.n = 0;
    [this.A, this.S, this.I] = [0, 1, 2].map(() => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.lineJoin = g.lineCap = 'round'; return g; });
    this.pw = k * Math.pow(1.45 / k, 0.42);   // yakınlaşınca çizgi aynı oranda kalınlaşmaz
    this.canvas = this.A.canvas; this.fillStyle = '#000'; this.strokeStyle = '#000'; this.lineWidth = 1; this.globalAlpha = 1; this.lineCap = 'round'; this.lineJoin = 'round'; this.dash = null; this.globalCompositeOperation = 'source-over';
  }
  save() { this.st.push([this.M.slice(), this.fillStyle, this.strokeStyle, this.lineWidth, this.globalAlpha, this.dash, this.base]); for (const g of [this.A, this.S, this.I]) g.save(); }
  restore() { const s = this.st.pop(); if (!s) return; [this.M, this.fillStyle, this.strokeStyle, this.lineWidth, this.globalAlpha, this.dash, this.base] = s; for (const g of [this.A, this.S, this.I]) g.restore(); }
  mul(a, b, c, d, e, f) { const m = this.M; this.M = [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d, m[0] * e + m[2] * f + m[4], m[1] * e + m[3] * f + m[5]]; }
  translate(x, y) { this.mul(1, 0, 0, 1, x, y); } scale(x, y) { this.mul(x, 0, 0, y, 0, 0); } rotate(a) { const c = Math.cos(a), s = Math.sin(a); this.mul(c, s, -s, c, 0, 0); }
  p(x, y) { const m = this.M; return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }
  beginPath() { this.subs = []; this.cur = null; }
  moveTo(x, y) { this.cur = [this.p(x, y)]; this.subs.push(this.cur); this.u = [x, y]; }
  lineTo(x, y) { if (!this.cur) return this.moveTo(x, y); this.cur.push(this.p(x, y)); this.u = [x, y]; }
  bezierCurveTo(a, b, c, d, x, y) {
    if (!this.cur) this.moveTo(a, b); const [x0, y0] = this.u, L = (Math.hypot(a - x0, b - y0) + Math.hypot(c - a, d - b) + Math.hypot(x - c, y - d)) * this.k, n = clamp(Math.ceil(L / 5), 3, 60);
    for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t, A = u * u * u, B = 3 * u * u * t, C = 3 * u * t * t, D = t * t * t; this.cur.push(this.p(A * x0 + B * a + C * c + D * x, A * y0 + B * b + C * d + D * y)); } this.u = [x, y];
  }
  quadraticCurveTo(a, b, x, y) { if (!this.cur) this.moveTo(a, b); const [x0, y0] = this.u; this.bezierCurveTo(x0 + (a - x0) * 2 / 3, y0 + (b - y0) * 2 / 3, x + (a - x) * 2 / 3, y + (b - y) * 2 / 3, x, y); }
  ellipse(x, y, rx, ry, rot, a0, a1) {
    const n = clamp(Math.ceil(Math.max(rx, ry) * this.k * Math.abs(a1 - a0) / 4), 8, 90), c = Math.cos(rot || 0), s = Math.sin(rot || 0), full = Math.abs(a1 - a0) > 6.28;
    for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, ex = Math.cos(a) * rx, ey = Math.sin(a) * ry, X = x + ex * c - ey * s, Y = y + ex * s + ey * c; if (i === 0 && (full || !this.cur)) this.moveTo(X, Y); else this.lineTo(X, Y); } if (full) this.closePath();
  }
  arc(x, y, r, a0, a1) { this.ellipse(x, y, r, r, 0, a0, a1); }
  rect(x, y, w, h) { this.moveTo(x, y); this.lineTo(x + w, y); this.lineTo(x + w, y + h); this.lineTo(x, y + h); this.closePath(); }
  closePath() { if (this.cur) { this.cur.closed = true; this.u = null; const q = this.cur[0]; this.cur = null; this.last = q; } }
  p2(subs = this.subs, dx = 0, dy = 0) { const P = new Path2D(); for (const s of subs) { s.forEach((q, i) => (i ? P.lineTo(q[0] + dx, q[1] + dy) : P.moveTo(q[0] + dx, q[1] + dy))); P.closePath(); } return P; }
  clip(rule) { const P = this.p2(); for (const g of [this.A, this.S, this.I]) g.clip(P, rule || 'nonzero'); }
  /* düz boya: alttaki çizgi ve gölge bu şeklin altında kalır */
  paint(col, al = 1) { const P = this.p2(); this.A.globalAlpha = al; this.A.fillStyle = col; this.A.fill(P); this.A.globalAlpha = 1; if (al > 0.6) for (const g of [this.S, this.I]) { g.globalCompositeOperation = 'destination-out'; g.fill(P); g.globalCompositeOperation = 'source-over'; } }
  /* şeklin sağ alt kenarında hilal gölge (ışık sol üstten); d: birim */
  form(d = 8, al = 0.6) { const P = this.p2(), Q = this.p2(this.subs, -d * this.k, -d * this.k * 0.45), g = this.S; g.save(); g.clip(P); P.addPath(Q); g.fillStyle = `rgba(0,0,0,${al})`; g.fill(P, 'evenodd'); g.restore(); }
  /* kalem: şeklin (ya da açık çizginin) üstünden el titremesiyle geçer; ışık tarafında incelir ve kopar, gölge tarafında kalınlaşır */
  line(w = 1.2, o = {}) { for (const s of this.subs) this.ribbon(s, w * this.pw, o); }
  ribbon(pts, w, o = {}) {
    const cl = !!pts.closed, P = cl ? [...pts, pts[0]] : pts; if (P.length < 2) return; const g = o.g || this.I, seed = (o.seed || 0) + (++this.n) * 17.31, st = clamp(w * 1.3, 1.6, 5);
    let area = 0; if (cl) for (let i = 1; i < P.length; i++) area += P[i - 1][0] * P[i][1] - P[i][0] * P[i - 1][1]; const out = area > 0 ? 1 : -1;
    const R = [P[0]]; let L = 0, rest = 0; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d < 1e-4) continue; let t = st - rest; while (t <= d) { R.push([a[0] + (b[0] - a[0]) * t / d, a[1] + (b[1] - a[1]) * t / d]); t += st; } rest = d - (t - st); L += d; } R.push(P[P.length - 1]);
    const n = R.length; if (n < 2) return; const N = InkArt.wave, jit = (o.jit === undefined ? 0.55 : o.jit) * this.pw, l = [], r = [], dash = o.dash ? o.dash.map(q => q * this.k) : null;
    const flush = () => { if (l.length > 1) { g.beginPath(); l.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); for (let i = r.length - 1; i >= 0; i--) g.lineTo(r[i][0], r[i][1]); g.closePath(); g.fill(); } l.length = r.length = 0; };
    g.fillStyle = o.tint ? InkArt.inkOf(o.tint) : o.col || InkArt.INK; g.globalAlpha = o.al || 1; let D = 0;
    for (let i = 0; i < n; i++) {
      const a = R[Math.max(0, i - 1)], b = R[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], q = Math.hypot(dx, dy) || 1, nx = dy / q, ny = -dx / q; D = i * st;
      if (dash && (D % (dash[0] + dash[1])) > dash[0]) { flush(); continue; }
      const lit = cl ? (nx * out * -0.55 + ny * out * -0.83) : 0.1, j = (N(D * 0.013 + seed) * 1.1 + N(D * 0.047 + seed * 2) * 0.6) * jit;
      let W = w * (0.78 + N(D * 0.02 + seed * 3) * 0.32 + (cl ? clamp(-lit, 0, 1) * 0.55 - clamp(lit, 0, 1) * 0.22 : 0));
      if (cl && !o.whole && lit > 0.25) { const h = N(D * 0.011 + seed * 5); if (h > 0.42) W *= clamp(1 - (h - 0.42) * 7, 0, 1); }
      if (!cl && !o.flat) { const e = Math.min(i, n - 1 - i) * st, T = Math.min(L * 0.35, w * 7); W *= clamp(0.25 + 0.75 * e / Math.max(1, T), 0, 1); }
      if (W < w * 0.12) { flush(); continue; }
      const x = R[i][0] + nx * j, y = R[i][1] + ny * j; l.push([x + nx * W / 2, y + ny * W / 2]); r.push([x - nx * W / 2, y - ny * W / 2]);
    }
    flush(); g.globalAlpha = 1;
  }
}

const InkArt = {
  INK: '#2a1a12', PAPER: [238, 224, 192],
  _w: null,
  /* bir boyutlu yumuşak gürültü, -1..1 */
  wave(x) { const T = InkArt._w || (InkArt._w = (() => { const r = PortraitArt.rng(1890), a = new Float32Array(512); for (let i = 0; i < 512; i++) a[i] = r() * 2 - 1; return a; })()), i = Math.floor(x), t = x - i, s = t * t * (3 - 2 * t); return T[i & 511] * (1 - s) + T[(i + 1) & 511] * s; },
  /* iki boyutlu gürültü karosu (256), 0..1 */
  tile(kind = 0) {
    const key = kind ? '_t1' : '_t'; if (this[key]) return this[key]; const N = 256, out = new Float32Array(N * N), r = PortraitArt.rng(77 + kind); let tot = 0;
    for (const [c, a] of kind ? [[4, 1], [8, 0.8], [16, 0.35]] : [[8, 1], [16, 0.6], [32, 0.4], [64, 0.3], [128, 0.32]]) { const G = new Float32Array(c * c); for (let i = 0; i < G.length; i++) G[i] = r(); tot += a; const s = N / c; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = x / s, Y = y / s, i = X | 0, j = Y | 0; let u = X - i, v = Y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const i2 = (i + 1) % c, j2 = (j + 1) % c; out[y * N + x] += a * ((G[j * c + i] * (1 - u) + G[j * c + i2] * u) * (1 - v) + (G[j2 * c + i] * (1 - u) + G[j2 * c + i2] * u) * v); } }
    for (let i = 0; i < out.length; i++) out[i] = clamp((out[i] / tot - 0.5) * 1.9 + 0.5, 0, 1); return (this[key] = out);
  },
  inkOf(c) { return PortraitArt.mix(c, InkArt.INK, 0.72); },
  /* elde kalan üç katmanı tek resme toplar; dönen tuvalin zemini saydamdır */
  finish(pen, o = {}) {
    const { w, h } = pen, T = this.tile(), Q = this.tile(1), k = pen.pw / 1.45, off = Math.round((o.slip === undefined ? 1.6 : o.slip) * k), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    this.hatch(pen, o);
    const A = pen.A.getImageData(0, 0, w, h).data, S = pen.S.getImageData(0, 0, w, h).data, D = g.createImageData(w, h), d = D.data, pp = this.PAPER, rad = Math.max(2, Math.round(3.2 * k));
    const al = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : A[(y * w + x) * 4 + 3]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const n0 = Q[(y & 255) * 256 + (x & 255)], n1 = T[(y & 255) * 256 + (x & 255)], n2 = T[((y * 3) & 255) * 256 + ((x * 3 + 91) & 255)], wob = (n0 - 0.5) * (o.wob || 7) * k, sx = Math.round(x - off + wob), sy = Math.round(y - off * 0.6 + wob);
      if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue; const i = (sy * w + sx) * 4, a = A[i + 3]; if (a < 8) continue;
      // boyanın kenarında birikmesi
      const e = (al(sx - rad, sy) + al(sx + rad, sy) + al(sx, sy - rad) + al(sx, sy + rad)) / 1020, edge = clamp((1 - e) * 2.2, 0, 1), s = S[(y * w + x) * 4 + 3] / 255;
      const g1 = clamp((s - 0.20 + (n1 - 0.5) * 0.14) * 9, 0, 1), g2 = clamp((s - 0.50 + (n1 - 0.5) * 0.14) * 9, 0, 1), dens = 0.80 + (n1 - 0.5) * 0.34 + (n0 - 0.5) * 0.16 + (n2 - 0.5) * 0.10 + edge * 0.26, dry = 1 - 0.42 * clamp((n0 * 0.62 + n1 * 0.3 + n2 * 0.08 - 0.66) * 9, 0, 1) * clamp(1 - s * 5, 0, 1), m = o.full ? 0.98 + (n1 - 0.5) * 0.16 : clamp(dens * dry, 0.1, 1.12), sh = 1 - 0.17 * g1 - 0.19 * g2, j = (y * w + x) * 4;
      for (let q = 0; q < 3; q++) { const v = A[i + q] * (q === 2 ? sh + 0.05 * g1 : sh), p = pp[q]; d[j + q] = clamp(p + (v * (0.90 + p / 2550) - p) * m, 0, 255); } d[j + 3] = Math.min(255, a * 1.05);
    }
    g.putImageData(D, 0, 0); g.drawImage(pen.H.canvas, 0, 0); g.drawImage(pen.I.canvas, 0, 0); return c;
  },
  /* el taraması: gölgenin koyuluğuna göre tek ve çapraz çizgiler; her vuruş ayrı kalem darbesi */
  hatch(pen, o = {}) {
    const { w, h } = pen, S = pen.S.getImageData(0, 0, w, h).data, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), k = pen.pw / 1.45, T = this.tile(), r = PortraitArt.rng(41); pen.H = g; g.globalAlpha = 1;
    const run = (ang, step, lo, wid, al) => {
      const cx = Math.cos(ang), cy = Math.sin(ang), R = Math.hypot(w, h) / 2;
      for (let v = -R; v < R; v += step * (0.82 + r() * 0.36)) {
        let P = null, left = 0; const put = () => { if (P && P.length > 3) pen.ribbon(P, wid * (0.8 + r() * 0.5), { g, jit: 0.35, al }); P = null; };
        for (let u = -R; u < R; u += 3 * k) {
          const x = w / 2 + cx * u - cy * v, y = h / 2 + cy * u + cx * v, xi = x | 0, yi = y | 0; let on = false; if (xi >= 0 && yi >= 0 && xi < w && yi < h) on = S[(yi * w + xi) * 4 + 3] / 255 > lo + (T[((yi >> 2) & 255) * 256 + ((xi >> 2) & 255)] - 0.5) * 0.22;
          if (!on) { put(); continue; } if (!P) { P = []; left = (34 + r() * 70) * k; } P.push([x, y]); left -= 3 * k; if (left < 0) { put(); u += 4 * k; }
        } put();
      }
    };
    run(-0.95, 6.2 * k, 0.24, 1.05 * k, 0.82); run(-0.72, 5.4 * k, 0.52, 1.05 * k, 0.82); run(0.42, 6.4 * k, 0.70, 1.0 * k, 0.8);
  },
};

/* ---------------- kâğıt, tahta, harf ---------------- */
Object.assign(InkArt, {
  /* bütün ekranın kâğıdı: karo olarak bir kez üretilir, stil dosyasında --kagit */
  paper() {
    if (this._paper) return; this._paper = true; const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), d = g.createImageData(N, N), T = this.tile(), Q = this.tile(1), p = this.PAPER;
    for (let i = 0; i < N * N; i++) { const v = 1 + (Q[i] - 0.5) * 0.030 + (T[i] - 0.5) * 0.045; for (let q = 0; q < 3; q++) d.data[i * 4 + q] = clamp(p[q] * v, 0, 255); d.data[i * 4 + 3] = 255; }
    g.putImageData(d, 0, 0); this._sheet = c; document.documentElement.style.setProperty('--kagit', `url(${c.toDataURL('image/png')})`);
    // boya lekesi: rengi altındaki öğe verir, bu yalnız yoğunluğudur (mask); kenarda koyu, ortada kâğıt görünür
    const m = 72, b = document.createElement('canvas'); b.width = b.height = m; const B = b.getContext('2d'), I = B.createImageData(m, m); for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { const dx = (x - m / 2 + 0.5) / (m * 0.45), dy = (y - m / 2 + 0.5) / (m * 0.45), a = Math.atan2(dy, dx), r = Math.hypot(dx, dy) / (0.92 + 0.05 * Math.sin(a * 3 + 1) + 0.04 * Math.sin(a * 5 + 2) + 0.02 * Math.sin(a * 11)), n = T[(y * 2) * 256 + x * 2], q = Q[y * 2 * 256 + x * 2]; I.data[(y * m + x) * 4 + 3] = 255 * clamp((1 - r) * 16, 0, 1) * clamp(0.70 + clamp((r - 0.72) * 2.4, 0, 0.34) + (n - 0.5) * 0.30 + (q - 0.5) * 0.35, 0, 1); }
    B.putImageData(I, 0, 0); document.documentElement.style.setProperty('--leke', `url(${b.toDataURL('image/png')})`);
  },
  /* masa: koyu tahtalar */
  desk(w, h, s) {
    const g = this.pen(w, h, s), r = PortraitArt.rng(611), A = g.A, n = Math.max(3, Math.round(h / (92 * s))); g.beginPath(); g.rect(0, 0, w, h); g.paint('#5b3a22');
    for (let i = 0; i < n; i++) { const y0 = h * i / n, y1 = h * (i + 1) / n; A.fillStyle = ['#553520', '#613f26', '#5a3921', '#4e311d'][(i * 3) % 4]; A.fillRect(0, y0, w, y1 - y0 + 1); for (let k = 0; k < w / (34 * s); k++) { A.globalAlpha = 0.09 + r() * 0.12; A.fillStyle = r() < 0.5 ? '#8f6238' : '#2c190d'; A.beginPath(); A.ellipse(r() * w, y0 + r() * (y1 - y0), (40 + r() * 130) * s, (1 + r() * 3.4) * s, 0, 0, 7); A.fill(); } A.globalAlpha = 1; for (let k = 0; k < 5; k++) { const y = lerp(y0, y1, 0.14 + k * 0.18), q = []; for (let x = 0; x <= w + 30 * s; x += 30 * s) q.push([x, y + this.wave(x * 0.006 / s + i * 9 + k * 4) * 5 * s]); const a = Math.floor(r() * q.length * 0.5); g.ribbon(q.slice(a, a + 4 + Math.floor(r() * q.length)), (0.6 + r() * 0.5) * g.pw, { al: 0.5 }); } if (i) g.ribbon([[0, y0], [w / 2, y0 + 1], [w, y0]], 3 * g.pw, { flat: true }); }
    const v = g.S.createRadialGradient(w / 2, h * 0.46, h * 0.3, w / 2, h * 0.5, Math.hypot(w, h) * 0.6); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)'); g.S.fillStyle = v; g.S.fillRect(0, 0, w, h); const c = this.finish(g, { slip: 0, wob: 0, full: true }), G = c.getContext('2d'), V = G.createRadialGradient(w / 2, h * 0.45, h * 0.35, w / 2, h * 0.5, Math.hypot(w, h) * 0.58); V.addColorStop(0, 'rgba(20,10,5,0)'); V.addColorStop(1, 'rgba(20,10,5,.62)'); G.fillStyle = V; G.fillRect(0, 0, w, h); return c;
  },
  /* masadaki açık katalog. a: kitabın kutusu, mid: orta kat, S: sipariş fişinin kutusu (nokta) */
  book(w, h, s, a, mid, S) {
    this.paper(); const c = this.desk(w, h, s), g = c.getContext('2d'), [x0, y0, x1, y1] = a, fr = (p, q, u, v) => [[p, q], [u, q], [u, v], [p, v], [p, q]], page = (d) => { g.beginPath(); g.moveTo(x0 - d, y0 + 2 * s + d * 0.4); g.quadraticCurveTo((x0 + mid) / 2, y0 - 3 * s, mid, y0 + 3 * s); g.quadraticCurveTo((x1 + mid) / 2, y0 - 3 * s, x1 + d, y0 + 2 * s + d * 0.4); g.lineTo(x1 + d, y1 + d); g.quadraticCurveTo((x1 + mid) / 2, y1 - 3 * s + d, mid, y1 + 3 * s + d); g.quadraticCurveTo((x0 + mid) / 2, y1 - 3 * s + d, x0 - d, y1 + d); g.closePath(); };
    g.save(); g.shadowColor = 'rgba(12,5,2,.75)'; g.shadowBlur = 26 * s; g.shadowOffsetY = 9 * s; g.fillStyle = '#7a4a2a'; page(7 * s); g.fill(); g.restore(); g.strokeStyle = this.INK; g.lineWidth = 2 * s; page(7 * s); g.stroke(); for (const [d, k] of [[4.4, '#cdb98f'], [2.4, '#ddcaa0']]) { g.fillStyle = k; page(d * s); g.fill(); g.lineWidth = 0.9 * s; g.stroke(); }
    g.save(); page(0); g.clip(); g.fillStyle = g.createPattern(this._sheet, 'repeat'); g.fillRect(x0, y0 - 9 * s, x1 - x0, y1 - y0 + 18 * s);
    // kâğıdın eskimiş kenarı ve orta katın gölgesi
    for (const [p, q] of [[x0, mid], [mid, x1]]) { const v = g.createRadialGradient((p + q) / 2, (y0 + y1) / 2, (q - p) * 0.34, (p + q) / 2, (y0 + y1) / 2, (q - p) * 0.86); v.addColorStop(0, 'rgba(150,98,44,0)'); v.addColorStop(1, 'rgba(150,98,44,.34)'); g.fillStyle = v; g.fillRect(p, y0 - 9 * s, q - p, y1 - y0 + 18 * s); }
    const f = g.createLinearGradient(mid - 46 * s, 0, mid + 46 * s, 0); for (const [o, k] of [[0, 0], [0.40, 0.20], [0.5, 0.52], [0.56, 0.16], [1, 0]]) f.addColorStop(o, `rgba(70,38,16,${k})`); g.fillStyle = f; g.fillRect(mid - 46 * s, y0 - 9 * s, 92 * s, y1 - y0 + 18 * s); g.restore();
    const P = this.pen(w, h, s), e = 9 * s, k = 15 * s, band = { col: '#8d6a44', al: 0.8, flat: true, jit: 0.4 }, items = []; for (const [p, q] of [[x0 + e, mid - e * 1.7], [mid + e * 1.7, x1 - e]]) { const F = fr(p, y0 + e, q, y1 - e); for (let i = 1; i < 5; i++) P.ribbon([F[i - 1], [(F[i - 1][0] + F[i][0]) / 2, (F[i - 1][1] + F[i][1]) / 2], F[i]], 3.4 * s, band); items.push([fr(p - 3 * s, y0 + e - 3 * s, q + 3 * s, y1 - e + 3 * s), 0.75], [fr(p + k - e, y0 + k, q - k + e, y1 - k), 0.7]); }
    items.push([[[mid, y0 + 3 * s], [mid, y1 + 2 * s]], 1.1]); for (let i = 0; i < 40; i++) { const y = lerp(y0 + 12 * s, y1 - 8 * s, (i + 0.5) / 40); items.push([[[mid - 1, y], [mid - (8 + (i * 7) % 9) * s, y + 6 * s]], 0.55, { al: 0.45 }]); } items.push([fr(...S), 1.0, { dash: [7, 5] }]); g.drawImage(P.I.canvas, 0, 0); g.drawImage(this.rules(w, h, s, items), 0, 0); return c;
  },
  /* küçük kalem: w x h nokta, s: çizgi ölçeği */
  pen(w, h, s = 1) { const g = new InkPen(Math.ceil(w), Math.ceil(h), 1, 0, 0); g.pw = 1.45 * s; g.k = s; return g; },
  /* çizginin kendisini de hafifçe dalgalandırır (yazı konturu) */
  shake(cv, amp) { const w = cv.width, h = cv.height, g = cv.getContext('2d'), a = g.getImageData(0, 0, w, h), o = g.createImageData(w, h), A = new Uint32Array(a.data.buffer), O = new Uint32Array(o.data.buffer), Q = this.tile(1), T = this.tile(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((y * 2) & 255) * 256 + ((x * 2) & 255), X = clamp(Math.round(x + (Q[i] - 0.5) * amp * 2 + (T[((y >> 1) & 255) * 256 + ((x >> 1) & 255)] - 0.5) * amp * 0.5), 0, w - 1), Y = clamp(Math.round(y + (Q[(i + 9000) & 65535] - 0.5) * amp * 2), 0, h - 1); O[y * w + x] = A[Y * w + X]; } g.putImageData(o, 0, 0); return cv; },
  /* boyalı levha (düğme zemini): köşeleri tam düz olmayan dörtgen */
  plate(w, h, { col = '#9a2a1c', s = 1, wood = 0, seed = 1, line = 1.6, pad = 4, cut = 0 } = {}) {
    const g = this.pen(w, h, s), r = PortraitArt.rng(seed * 97), p = pad * s, j = () => (r() - 0.5) * 3 * s, a = [[p + j(), p + j()], [w - p - cut + j(), p + j()], ...(cut ? [[w - p, h / 2 + j()]] : []), [w - p - cut + j(), h - p + j()], [p + j(), h - p + j()]], path = () => { g.beginPath(); a.forEach((q, i) => { if (!i) return g.moveTo(q[0], q[1]); const b = a[i - 1]; for (let k = 1; k <= 6; k++) g.lineTo(lerp(b[0], q[0], k / 6), lerp(b[1], q[1], k / 6)); }); const b = a[a.length - 1], q = a[0]; for (let k = 1; k <= 5; k++) g.lineTo(lerp(b[0], q[0], k / 6), lerp(b[1], q[1], k / 6)); g.closePath(); };
    path(); g.paint(col); g.base = col; g.k = 1; g.form(5 * s, 0.6); g.k = s;
    if (wood) { g.save(); path(); g.clip(); const n = Math.round(h / (9 * s)); for (let i = 1; i < n; i++) { const y = h * i / n + j(); g.beginPath(); g.moveTo(-5, y); for (let x = 0; x <= w + 40; x += 40 * s) g.lineTo(x, y + InkArt.wave(x * 0.012 / s + i * 9 + seed * 5) * 4 * s); g.line(0.55 + r() * 0.4, { al: 0.62 }); } for (let i = 0; i < wood; i++) { const x = w * (0.12 + r() * 0.76), y = h * (0.25 + r() * 0.5), q = (3 + r() * 3) * s; g.beginPath(); g.ellipse(x, y, q * 1.9, q, 0, 0, TAU); g.line(0.7, { al: 0.7 }); g.beginPath(); g.ellipse(x, y, q * 0.9, q * 0.45, 0, 0, TAU); g.line(0.7, { al: 0.8 }); } g.restore(); }
    path(); g.line(line); return this.finish(g, { slip: 1.2 });
  },
  /* ---------------- ahşap tabela (ana menü) ---------------- */
  /* tahta: w×h noktalık tuval, s: bir birim kaç nokta. cut: ok ucunun boyu; raw: boyanmamış, yıpranmış; nail: çivilerin yeri [x, …] */
  plank(w, h, { s = 1, seed = 1, col = '#8a5a34', cut = 0, raw = false, nail = [] } = {}) {
    const g = this.pen(w, h, s), r = PortraitArt.rng(seed * 131 + 7), m = 4 * s, t = 5 * s, X1 = w - m - 2 * s, Y1 = h - m - t, c = cut * s, j = (a) => (r() - 0.5) * a * s;
    const L = [], n = 5; for (let i = 0; i <= n; i++) L.push([m + (i % 2 ? 1 : 0) * 3 * s * r() + (r() < 0.25 ? 5 * s : 0), Y1 - (Y1 - m) * i / n]);   // kırık sol uç
    const T = [[lerp(m, X1 - c, 0.33), m + j(2.4)], [lerp(m, X1 - c, 0.7), m + j(2.4)]], R = c ? [[X1 - c, m + j(1.5)], [X1, (m + Y1) / 2 + j(2)], [X1 - c, Y1 + j(1.5)]] : Array.from({ length: n + 1 }, (_, i) => [X1 - (i % 2 ? 0 : 1) * 3 * s * r() - (r() < 0.25 ? 5 * s : 0), m + (Y1 - m) * i / n]), B = [[lerp(m, X1 - c, 0.62), Y1 + j(2.4)], [lerp(m, X1 - c, 0.26), Y1 + j(2.4)]], P = [...L, ...T, ...R, ...B];
    const path = (dx = 0, dy = 0) => { g.beginPath(); P.forEach((q, i) => (i ? g.lineTo(q[0] + dx, q[1] + dy) : g.moveTo(q[0] + dx, q[1] + dy))); g.closePath(); };
    path(1.6 * s, t); g.paint(raw ? '#4c443c' : '#3f2716'); g.line(2, { whole: true }); path(); g.paint(col); g.save(); path(); g.clip();
    // damarlar, budaklar, boyanın aşındığı yerler
    const A = g.A, rows = Math.max(3, Math.round((Y1 - m) / (8 * s))); for (let i = 0; i < 26; i++) { A.globalAlpha = 0.10 + r() * 0.13; A.fillStyle = r() < 0.5 ? (raw ? '#d6cdbf' : '#d79a5c') : '#3a2010'; A.beginPath(); A.ellipse(r() * w, m + r() * (Y1 - m), (24 + r() * 90) * s, (0.8 + r() * 2.6) * s, (r() - 0.5) * 0.03, 0, 7); A.fill(); } A.globalAlpha = 1;
    const kn = Array.from({ length: raw ? 3 : 1 + Math.round(r()) }, () => [w * (raw ? 0.76 + r() * 0.20 : 0.18 + r() * 0.64), m + (Y1 - m) * (0.25 + r() * 0.5), (3 + r() * 3) * s]);
    for (let i = 1; i < rows; i++) { const y = m + (Y1 - m) * i / rows + j(3), q = []; for (let x = -4; x <= w + 8 * s; x += 9 * s) { let d = this.wave(x * 0.010 / s + i * 7 + seed * 3) * 2.6 * s; for (const [kx, ky, kr] of kn) { const e = Math.exp(-(((x - kx) / (kr * 3.4)) ** 2)); d += (y >= ky ? 1 : -1) * e * kr * 1.25 * Math.max(0, 1 - Math.abs(y - ky) / (kr * 5)); } q.push([x, y + d]); } const a = Math.floor(r() * q.length * 0.3), b = q.length - Math.floor(r() * q.length * 0.3); g.ribbon(q.slice(a, b), (0.55 + r() * 0.5) * g.pw, { al: raw ? 0.55 : 0.5, jit: 0.3 }); }
    for (const [kx, ky, kr] of kn) { g.beginPath(); g.ellipse(kx, ky, kr * 1.25, kr * 0.8, 0, 0, 7); g.paint(raw ? '#5d5348' : '#4e2e17'); g.line(0.9, { whole: true }); }
    if (raw) for (let i = 0; i < 4; i++) { const x = w * (0.1 + r() * 0.8), y = m + (r() < 0.5 ? 0 : Y1 - m), l = (18 + r() * 34) * s; g.ribbon([[x, y], [x + l * 0.4, y + (y > h / 2 ? -1 : 1) * 6 * s], [x + l, y + (y > h / 2 ? -1 : 1) * 9 * s]], 1.5 * g.pw, { al: 0.8 }); }
    g.k = 1; path(); g.form(4 * s, 0.5); g.k = s; g.restore(); path(); g.line(2.5, { whole: true, jit: 0.4 });
    g.ribbon([...L.slice(-1), ...T, ...(c ? [R[0]] : [R[0]])].map(q => [q[0] + 2 * s, q[1] + 3 * s]), 1.3 * g.pw, { col: raw ? '#e2dacb' : '#e8b57c', al: 0.6 });
    for (const x of nail) for (const y of [0.28, 0.72]) { g.beginPath(); g.ellipse(x * s, m + (Y1 - m) * y, 2.7 * s, 2.7 * s, 0, 0, 7); g.paint('#5b5a58'); g.line(1.1, { whole: true }); g.ribbon([[x * s - 1.2 * s, m + (Y1 - m) * y - 0.9 * s], [x * s + 0.4 * s, m + (Y1 - m) * y - 1.3 * s]], 1 * s, { col: '#dcd8cc' }); }
    return this.finish(g, { slip: 0, wob: 0, full: true });
  },
  /* direk: yuvarlak gövde, tepesi kesik */
  post(w, h, s, seed = 3) {
    const g = this.pen(w, h, s), r = PortraitArt.rng(seed * 71), a = 4 * s, b = w - 5 * s, path = () => { g.beginPath(); g.moveTo(a, h); for (let y = h; y > 9 * s; y -= 40 * s) g.lineTo(a + this.wave(y * 0.02 / s) * 1.4 * s, y); g.lineTo(a + 1 * s, 9 * s); g.lineTo((a + b) / 2, 4 * s); g.lineTo(b, 10 * s); for (let y = 40 * s; y < h; y += 40 * s) g.lineTo(b + this.wave(y * 0.02 / s + 9) * 1.4 * s, y); g.lineTo(b, h); g.closePath(); };
    path(); g.paint('#6d4526'); g.save(); path(); g.clip(); g.S.fillStyle = 'rgba(0,0,0,.42)'; g.S.fillRect(a + (b - a) * 0.62, 0, b, h); g.S.fillStyle = 'rgba(0,0,0,.16)'; g.S.fillRect(a + (b - a) * 0.34, 0, b, h);
    for (let i = 0; i < h / (22 * s); i++) { const x = a + r() * (b - a), y = r() * h, l = (30 + r() * 90) * s; g.ribbon([[x, y], [x + (r() - 0.5) * 3 * s, y + l / 2], [x + (r() - 0.5) * 3 * s, y + l]], (0.5 + r() * 0.6) * g.pw, { al: 0.6 }); } g.restore(); path(); g.line(2.3, { whole: true }); return this.finish(g, { slip: 0, wob: 0, full: true });
  },
  /* tahtaya oyulmuş yazı. Önce okunur: harfin içi düz, taze kesilmiş açık ahşap, kenarı temiz. Oyukluğu iki şey anlatır: sol üst
     kenarın içeri düşen gölgesi ve sağ alt ağzın aldığı ışık. px: harf boyu (nokta). done: harf harf ne kadarı oyulmuş (0-1);
     kalanı çizilip sığ geçilmiştir (yarım iş). Dönen: { c, x, y }: yazının sol ucu ve taban çizgisi tuvalde nereye düşer */
  carve(text, px, { font = 'Rye', space = 0, lit = '#fff0cc', dark = '#2a1408', done = null, seed = 1 } = {}) {
    const ss = clamp(60 / px, 1, 3), P = px * ss, F = `${P}px ${font}`, m = document.createElement('canvas').getContext('2d'); m.font = F; const ch = [...text], xs = ch.map((_, i) => m.measureText(ch.slice(0, i).join('')).width + i * space * P), pad = Math.ceil(P * 0.2), w = Math.ceil(m.measureText(text).width + ch.length * space * P) + pad * 2, base = pad + Math.ceil(P * 0.98), h = base + Math.ceil(P * 0.34) + pad;
    const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.font = F; g.lineJoin = 'round'; return [c, g]; }, at = (src, dx, dy, col, op) => { const [c, g] = mk(); g.drawImage(src, dx, dy); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, w, h); return c; };
    // harflerin oyulmuş bölümü (M) ve bütünü (W)
    const [M, g] = mk(), [W, gw] = mk(); ch.forEach((q, i) => { const k = done ? done[i] : 1; gw.lineWidth = g.lineWidth = P * 0.02; gw.strokeText(q, pad + xs[i], base); gw.fillText(q, pad + xs[i], base); if (k <= 0) return; g.save(); if (k < 1) { const Y = base - P * 0.76 + P * 0.80 * k; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, Y); for (let x = w; x >= 0; x -= P * 0.05) g.lineTo(x, Y + this.wave(x / P * 9 + seed) * P * 0.05); g.closePath(); g.clip(); } g.strokeText(q, pad + xs[i], base); g.fillText(q, pad + xs[i], base); g.restore(); });
    this.shake(M, P * 0.005);
    const [Z, z] = mk(), ring = (src, d, col, al, dx = 0, dy = 0) => { const c = at(src, 0, 0, col); z.globalAlpha = al; for (let a = 0; a < 12; a++) z.drawImage(c, dx + Math.cos(a * Math.PI / 6) * d, dy + Math.sin(a * Math.PI / 6) * d); z.globalAlpha = 1; };
    if (done) { // yarım iş: harf çizilmiş, içi sığ geçilmiş; altında ve üstünde kılavuz çizgisi
      const N = (v) => this.wave(v), [Q, q] = mk(); q.strokeStyle = '#1f1813'; q.lineWidth = P * 0.036; ch.forEach((c, i) => { if (done[i] < 1) q.strokeText(c, pad + xs[i], base); }); this.shake(Q, P * 0.012); const [R, r] = mk(); ch.forEach((c, i) => { if (done[i] < 1) r.fillText(c, pad + xs[i], base); }); z.globalAlpha = 0.34; z.drawImage(at(R, 0, 0, dark), 0, 0); z.globalAlpha = 1; z.drawImage(Q, 0, 0);
      z.strokeStyle = '#1f1813'; z.lineWidth = P * 0.014; z.globalAlpha = 0.5; for (const Y of [base + P * 0.055, base - P * 0.80]) { z.beginPath(); for (let x = pad * 0.2; x < w - pad * 0.2; x += P * 0.08) z.lineTo(x, Y + N(x / P * 2 + Y) * P * 0.010); z.stroke(); } z.globalAlpha = 1; }
    ring(M, P * 0.008, lit, 0.16, P * 0.036, P * 0.041); ring(M, P * 0.024, this.INK, 1, -P * 0.006, -P * 0.008);
    // içi: açık ahşap, üstüne kenarın gölgesi (harf eksi sağ alta kaymış harf)
    const [I, n] = mk(); n.drawImage(at(M, 0, 0, lit), 0, 0); const sh = (d, col, al) => { const [c, k] = mk(); k.drawImage(at(M, 0, 0, col), 0, 0); k.globalCompositeOperation = 'destination-out'; k.drawImage(M, d, d * 1.15); n.globalAlpha = al; n.drawImage(c, 0, 0); n.globalAlpha = 1; }; const e = clamp(px / 44, 0.6, 1); sh(P * 0.060 * e, dark, 0.34); sh(P * 0.034 * e, dark, 0.86); z.drawImage(I, 0, 0);
    const c = document.createElement('canvas'), G = c.getContext('2d'); c.width = Math.ceil(w / ss); c.height = Math.ceil(h / ss); G.imageSmoothingQuality = 'high'; G.drawImage(Z, 0, 0, w / ss, h / ss); return { c, x: pad / ss, y: base / ss };
  },
  /* başlık: tabelacı eli; krem harf, alt yarısı koyu ton ve tarama, altında kalın kenar */
  title(text, px, { font = 'Rye', space = 0.02, top = '#fdeec6', low = '#e8b45e', side = '#8c2a1a', ol = 1, depth = 0.075, hatch = 1, head = 0 } = {}) {
    const F = `${px}px ${font}`, c = document.createElement('canvas'), q = c.getContext('2d'), set = (g) => { g.font = F; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; if ('letterSpacing' in g) g.letterSpacing = px * space + 'px'; }; set(q); const tw = q.measureText(text).width, pad = px * 0.14, D = px * depth; c.width = Math.ceil(tw + pad * 2 + D); c.height = Math.ceil(px * (1.18 + head)); const w = c.width, h = c.height, x = pad, y = px * (0.92 + head), g = c.getContext('2d'); set(g);   // head: Ğ, İ gibi harflerin üstündeki pay
   
    g.strokeStyle = g.fillStyle = this.INK; g.lineWidth = px * 0.105 * ol; g.strokeText(text, x + D, y + D); g.strokeText(text, x, y); g.lineWidth = px * 0.05; for (let i = 0; i <= D; i += 0.7) { g.strokeStyle = g.fillStyle = side; g.fillText(text, x + i, y + i); } g.strokeStyle = this.INK; g.lineWidth = px * 0.055 * ol; g.strokeText(text, x, y);
    const f = document.createElement('canvas'); f.width = w; f.height = h; const e = f.getContext('2d'); set(e); e.fillStyle = top; e.fillText(text, x, y); e.globalCompositeOperation = 'source-atop'; e.fillStyle = low; e.beginPath(); e.moveTo(0, h); for (let i = 0; i <= w; i += 4) e.lineTo(i, y - px * 0.33 + this.wave(i * 0.03 / (px / 60)) * px * 0.035); e.lineTo(w, h); e.fill();
    e.strokeStyle = this.INK; e.globalAlpha = 0.5; e.lineWidth = Math.max(0.6, px * 0.011); if (hatch) for (let i = -h; i < w; i += px * 0.052) { const l = px * (0.13 + 0.05 * this.wave(i * 0.07)); e.beginPath(); e.moveTo(i, y + px * 0.02); e.lineTo(i + l, y + px * 0.02 - l * 1.05); e.stroke(); } e.globalAlpha = 1; g.drawImage(f, 0, 0); return this.shake(c, px * 0.007);
  },
  url(cv) { return `url(${cv.toDataURL('image/png')})`; },
  /* kalemle çerçeve ve cetvel çizgileri; items: [[noktalar], kalınlık, seçenek] */
  rules(w, h, s, items) { const g = this.pen(w, h, s); for (const [pts, wd, o] of items) { g.beginPath(); pts.forEach((q, i) => { if (!i) return g.moveTo(q[0], q[1]); const b = pts[i - 1], n = Math.max(1, Math.ceil(Math.hypot(q[0] - b[0], q[1] - b[1]) / (24 * s))); for (let k = 1; k <= n; k++) g.lineTo(lerp(b[0], q[0], k / n), lerp(b[1], q[1], k / n)); }); g.line(wd, Object.assign({ jit: 0.9 }, o)); } return g.I.canvas; },
});
