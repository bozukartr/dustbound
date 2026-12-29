'use strict';
/* =====================================================================
   3B ÇİZİM — çizici (Ayarlar → Grafik → Çizim Yöntemi: 3B; sahne ve kamera js/view3d.js'te)

   WebGL2 ile oyunun kendi tuvaliyle aynı boyda çizer; sonuç oyunun 2D tuvaline kopyalanır, oyunun 2D
   üst katmanı (arayüz, adlar, işaretler) üstüne oturur. Kamera gerçek dik (ortografik) kameradır: eğim
   sabit (38°), yön (yaw) fareyle döner. Dünyada X doğu, Y yukarı, Z güney; 1 birim = oyunun 1 dünya pikseli.
   Ekrana izdüşüm (view3d.js w2s): x = vw/2 + c·X − s·Z − u,  y = vh/2 + (s·X + c·Z)·sin θ − w − Y·cos θ.

   Üç geçiş: güneş gölge haritası (görünen alana oturtulur), G-tamponu (renk + malzeme, normal + güneş,
   bulut gölgesi, zemin izleri), birleştirme (oyunun 5 tonlu rampası, Bayer titreşimi, seçici dış hat,
   iç çizgi, lambalar). Yumuşatma açıkken (Ayarlar → Grafik → Yumuşatma) gölge kenarı çok örnekle yumuşar,
   tonlar arasında yumuşak geçiş olur, titreşim ve dış hat hafifler, birleştirme dokuya çizilir ve dördüncü
   geçiş (kenar yumuşatma: FXAA) tuvale yazar. Her şey tek ad alanında (D3): oyunun genel adlarıyla çakışmaz.
   ===================================================================== */
const D3 = window.D3 = window.D3 || {};
(() => {
  /* ---------------- matematik ---------------- */
  const V3 = {
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    // Math.hypot üç argümanla yavaş ve her çağrıda bellek ayırır (ağ kurarken binlerce kez çağrılır)
    len: (a) => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]),
    norm: (a) => { const l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
    lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  };
  const M4 = {
    ident() { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; },
    mul(a, b, o = new Float32Array(16)) {
      for (let c = 0; c < 4; c++) {
        const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
        o[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
        o[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
        o[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
        o[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
      }
      return o;
    },
    ortho(l, r, b, t, n, f) {
      const m = new Float32Array(16);
      m[0] = 2 / (r - l); m[5] = 2 / (t - b); m[10] = -2 / (f - n);
      m[12] = -(r + l) / (r - l); m[13] = -(t + b) / (t - b); m[14] = -(f + n) / (f - n); m[15] = 1;
      return m;
    },
    lookAt(eye, at, up) {
      const z = V3.norm(V3.sub(eye, at)), x = V3.norm(V3.cross(up, z)), y = V3.cross(z, x);
      const m = new Float32Array(16);
      m[0] = x[0]; m[4] = x[1]; m[8] = x[2];
      m[1] = y[0]; m[5] = y[1]; m[9] = y[2];
      m[2] = z[0]; m[6] = z[1]; m[10] = z[2];
      m[12] = -V3.dot(x, eye); m[13] = -V3.dot(y, eye); m[14] = -V3.dot(z, eye); m[15] = 1;
      return m;
    },
    translate(x, y, z) { const m = M4.ident(); m[12] = x; m[13] = y; m[14] = z; return m; },
    scale(x, y, z) { const m = M4.ident(); m[0] = x; m[5] = y; m[10] = z; return m; },
    rotX(a) { const m = M4.ident(), c = Math.cos(a), s = Math.sin(a); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; return m; },
    rotY(a) { const m = M4.ident(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m; },
    rotZ(a) { const m = M4.ident(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[1] = s; m[4] = -s; m[5] = c; return m; },
    invert(m) {
      const o = new Float32Array(16);
      const a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3], a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7];
      const a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11], a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];
      const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11;
      const b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12, b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30;
      const b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
      let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
      if (!det) return M4.ident();
      det = 1 / det;
      o[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det; o[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
      o[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det; o[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
      o[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det; o[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
      o[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det; o[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
      o[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det; o[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
      o[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det; o[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
      o[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det; o[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
      o[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det; o[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
      return o;
    },
    xform(m, p) { return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]]; },
    xdir(m, p) { return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]]; },
  };

  /* ---------------- renk ---------------- */
  const hexRgb = (h) => {
    if (h.charCodeAt(0) === 114) { const m = h.match(/\d+/g); return [m[0] / 255, m[1] / 255, m[2] / 255]; }   // "rgb(r,g,b)"
    let x = h.slice(1); if (x.length === 3) x = x[0] + x[0] + x[1] + x[1] + x[2] + x[2]; const n = parseInt(x, 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  };
  const C = (h) => typeof h === 'string' ? hexRgb(h) : h;
  const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const shade = (c, k) => k < 0 ? [c[0] * (1 + k), c[1] * (1 + k), c[2] * (1 + k)] : [c[0] + (1 - c[0]) * k, c[1] + (1 - c[1]) * k, c[2] + (1 - c[2]) * k];
  // oyunun ton sabitleri (js/hybrid.js): gölge mora, ışık sıcak sarıya, mürekkep koyu kahve
  const SHD = [46 / 255, 36 / 255, 66 / 255], HIL = [1, 244 / 255, 210 / 255], INK = [16 / 255, 10 / 255, 8 / 255];

  /* ---------------- malzemeler ve bayraklar ---------------- */
  const MAT = {
    SOLID: 0, FOLIAGE: 1, WATER: 2, EMIT: 3, TERRAIN: 4, PLANKH: 5, PLANKV: 6, SHINGLE: 7, LOG: 8, FLOOR: 9,
    PAPER: 10, GLASS: 11, STRATA: 12, CLOTH: 13, HAIR: 14, FIRE: 15, STONE: 16, CHECK: 17, PLASTER: 18, BRICK: 19, STRAW: 20,
    FACE: 23, EYE: 24, LID: 25, LOCK: 26, BEARD: 27, SUIT: 28, HIDE: 29, TAIL: 30, PONCHO: 31, CLAYTILE: 32, TIN: 33, PAINT: 34, METAL: 35, BALLAST: 36,
    // 40-47 desenli kumaş (js/wardrobe.js; 100-107 palto eteğinde, 110-117 pançoda), 50-57 at donu (60: film çimeni, js/film3d.js). wind: ikinci renk ya da tohum,
    // param: desenin sıklığı ya da payı
    FAB: 40, HIDEPAT: 50,
  };
  // aux.z: CUT kesitte kameraya bakan duvar alçalır; HIDECUT kesitte gizlenir (süs); ROOF kesitte gizlenir ama gölge düşürür;
  // HOLE oyuncunun önünü kapatınca oyuncunun çevresinde delinir (taç, saçak); CLOTH kumaş: rüzgârda dalgalanır (bayrak,
  // çamaşır; dalga genliği aux.y rüzgâr payıyla, direkten ya da ipten uzaklaştıkça artar)
  const F = { CUT: 1, HIDECUT: 2, ROOF: 4, NOSHADOW: 8, NOOUTLINE: 16, TWOSIDED: 32, HOLE: 64, CLOTH: 128 };
  // dış yön açısı / 2π (kesit için); any: iç bölme duvarı, kesitte kamera hangi yönde olursa olsun alçalır
  const SIDE = { e: 0, s: 0.25, w: 0.5, n: 0.75, any: 1 };

  /* ---------------- gürültü (JS) ---------------- */
  function hash3(x, y, z) { let h = (x * 374761393 + y * 668265263 + z * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  // değer gürültüsü (çağrı başına kapanış ayırmaz: kaya ve taç öbekleri köşe başına çağırır)
  function noise3(x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
    const h000 = hash3(xi, yi, zi), h100 = hash3(xi + 1, yi, zi), h010 = hash3(xi, yi + 1, zi), h110 = hash3(xi + 1, yi + 1, zi);
    const h001 = hash3(xi, yi, zi + 1), h101 = hash3(xi + 1, yi, zi + 1), h011 = hash3(xi, yi + 1, zi + 1), h111 = hash3(xi + 1, yi + 1, zi + 1);
    const a0 = h000 + (h100 - h000) * u, a1 = h010 + (h110 - h010) * u, b0 = h001 + (h101 - h001) * u, b1 = h011 + (h111 - h011) * u;
    const c0 = a0 + (a1 - a0) * v, c1 = b0 + (b1 - b0) * v;
    return c0 + (c1 - c0) * w;
  }
  function RNG(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ---------------- geometri kurucu ----------------
     Köşeler doğrudan 32 baytlık düzene yazılır: konum 3f, normal 3f, renk 4u8 (a = malzeme), ek 4u8 (kemik, rüzgâr,
     bayrak, parametre). Dönüşüm yığını: döndürme + öteleme (+ ölçek); normaller aynı matrisle döner. */
  // ağ kurucunun karalama alanı: üçgenin üç köşesi (konum 3 + normal 3)
  const SV = new Float64Array(18);
  class Mesh {
    constructor(cap = 8192) {
      this.cap = cap; this.buf = new ArrayBuffer(cap * 32);
      this.f32 = new Float32Array(this.buf); this.u8 = new Uint8Array(this.buf);
      this.count = 0;
      this.boneMask = 0;
      // sade ağ (yarım çözünürlük, telefon). 1: sahne, yuvarlaklar daha az kenarla kurulur (ell, tube, cyl); 2: canlı,
      // bütün eğri yüzeyler seyrek (surf) ve yarım pikselden küçük düğme, toka gibi süsler hiç kurulmaz
      this.lod = D3.meshLod || 0;
      this.st = { mat: 0, bone: 0, wind: 0, windBase: 0, windH: 0, flags: 0, param: 0 };
      this.M = M4.ident(); this.stack = [];
      this.bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    }
    grow() {
      const old = this.pooled ? this.u8 : null, nb = Mesh.take(this.cap * 2) || new ArrayBuffer(this.cap * 2 * 32), u8 = new Uint8Array(nb);
      u8.set(this.u8); if (old) Mesh.give(this.buf);
      this.buf = nb; this.cap = nb.byteLength / 32; this.f32 = new Float32Array(nb); this.u8 = u8;
    }
    /* Sahne parçası kurulurken 1-2 MB'lık geçici köşe belleği açılıyordu; atla giderken saniyede birkaç parça, sık çöp toplama
       demek. Kurulumu biten parçanın belleği sıradakine geçer (en çok üç tane saklanır). Yalnız pooled ağlar: ekran kartına
       verildikten sonra kimse okumaz */
    static take(cap) { const P = Mesh.pool; let k = -1; for (let i = 0; i < P.length; i++) if (P[i].byteLength >= cap * 32 && (k < 0 || P[i].byteLength < P[k].byteLength)) k = i; return k < 0 ? null : P.splice(k, 1)[0]; }
    static give(buf) { const P = Mesh.pool; if (buf.byteLength > 4 << 20) return; P.push(buf); if (P.length > 3) { let k = 0; for (let i = 1; i < P.length; i++) if (P[i].byteLength < P[k].byteLength) k = i; P.splice(k, 1); } }
    static scene(cap) { const m = new Mesh(1), b = Mesh.take(cap) || new ArrayBuffer(cap * 32); m.pooled = true; m.buf = b; m.cap = b.byteLength / 32; m.f32 = new Float32Array(b); m.u8 = new Uint8Array(b); return m; }
    done() { if (this.pooled && this.buf) { Mesh.give(this.buf); this.pooled = false; this.buf = this.f32 = this.u8 = null; this.cap = 0; } }
    set(o) { Object.assign(this.st, o); return this; }
    push(m) { this.stack.push(this.M); this.M = M4.mul(this.M, m); return this; }
    pop() { this.M = this.stack.pop(); return this; }
    vw(p, n, c) { const T = SV; T[0] = p[0]; T[1] = p[1]; T[2] = p[2]; T[3] = n[0]; T[4] = n[1]; T[5] = n[2]; this.put(0, c); }
    // karalama alanındaki (SV[o..o+5]: konum, normal) köşeyi yazar. Ondalıklı sayılar argüman olarak geçmez: V8 satır içine
    // alınmayan çağrıda her birini kutular (yığında sayı nesnesi), üçgen başına onlarca çöp nesne demek
    put(o, c) {
      if (this.count >= this.cap) this.grow();
      const i = this.count++, f = i * 8, b = i * 32, st = this.st, bb = this.bb, F = this.f32, T = SV;
      const px = T[o], py = T[o + 1], pz = T[o + 2];
      F[f] = px; F[f + 1] = py; F[f + 2] = pz;
      F[f + 3] = T[o + 3]; F[f + 4] = T[o + 4]; F[f + 5] = T[o + 5];
      if (px < bb[0]) bb[0] = px; if (py < bb[1]) bb[1] = py; if (pz < bb[2]) bb[2] = pz;
      if (px > bb[3]) bb[3] = px; if (py > bb[4]) bb[4] = py; if (pz > bb[5]) bb[5] = pz;
      const u = this.u8;
      u[b + 24] = Math.max(0, Math.min(255, Math.round(c[0] * 255)));
      u[b + 25] = Math.max(0, Math.min(255, Math.round(c[1] * 255)));
      u[b + 26] = Math.max(0, Math.min(255, Math.round(c[2] * 255)));
      u[b + 27] = c[3] !== undefined ? c[3] : st.mat;
      u[b + 28] = st.bone;
      this.boneMask |= 1 << st.bone;
      let w = st.wind;
      if (w && st.windH > 0) w *= Math.max(0, Math.min(1, (py - st.windBase) / st.windH));
      u[b + 29] = Math.round(Math.max(0, Math.min(1, w)) * 255);
      u[b + 30] = st.flags;
      u[b + 31] = Math.round(Math.max(0, Math.min(1, st.param)) * 255);
    }
    // yerel üçgen: dönüşüm uygulanır, sargı normale göre düzeltilir. Ara vektörler dizi yerine sayı: sahne parçası
    // kurulurken üçgen başına ~13 küçük dizi ayrılıyordu (saniyede yüzlerce MB çöp, sık GC duraklaması)
    tri(a, b, c, na, nb, nc, ca, cb, cc) {
      const M = this.M;
      const m0 = M[0], m1 = M[1], m2 = M[2], m4 = M[4], m5 = M[5], m6 = M[6], m8 = M[8], m9 = M[9], m10 = M[10];
      const a0 = a[0], a1 = a[1], a2 = a[2], b0 = b[0], b1 = b[1], b2 = b[2], c0 = c[0], c1 = c[1], c2 = c[2];
      const Ax = m0 * a0 + m4 * a1 + m8 * a2 + M[12], Ay = m1 * a0 + m5 * a1 + m9 * a2 + M[13], Az = m2 * a0 + m6 * a1 + m10 * a2 + M[14];
      const Bx = m0 * b0 + m4 * b1 + m8 * b2 + M[12], By = m1 * b0 + m5 * b1 + m9 * b2 + M[13], Bz = m2 * b0 + m6 * b1 + m10 * b2 + M[14];
      const Cx = m0 * c0 + m4 * c1 + m8 * c2 + M[12], Cy = m1 * c0 + m5 * c1 + m9 * c2 + M[13], Cz = m2 * c0 + m6 * c1 + m10 * c2 + M[14];
      nb = nb || na; nc = nc || na;
      let x = na[0], y = na[1], z = na[2];
      let NAx = m0 * x + m4 * y + m8 * z, NAy = m1 * x + m5 * y + m9 * z, NAz = m2 * x + m6 * y + m10 * z;
      let l = Math.sqrt(NAx * NAx + NAy * NAy + NAz * NAz) || 1; NAx /= l; NAy /= l; NAz /= l;
      x = nb[0]; y = nb[1]; z = nb[2];
      let NBx = m0 * x + m4 * y + m8 * z, NBy = m1 * x + m5 * y + m9 * z, NBz = m2 * x + m6 * y + m10 * z;
      l = Math.sqrt(NBx * NBx + NBy * NBy + NBz * NBz) || 1; NBx /= l; NBy /= l; NBz /= l;
      x = nc[0]; y = nc[1]; z = nc[2];
      let NCx = m0 * x + m4 * y + m8 * z, NCy = m1 * x + m5 * y + m9 * z, NCz = m2 * x + m6 * y + m10 * z;
      l = Math.sqrt(NCx * NCx + NCy * NCy + NCz * NCz) || 1; NCx /= l; NCy /= l; NCz /= l;
      // yüz normali (B − A) × (C − A), köşe normallerinin toplamıyla karşılaştırılır
      const ux = Bx - Ax, uy = By - Ay, uz = Bz - Az, vx = Cx - Ax, vy = Cy - Ay, vz = Cz - Az;
      const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
      const cb2 = cb || ca, cc2 = cc || ca, T = SV;
      T[0] = Ax; T[1] = Ay; T[2] = Az; T[3] = NAx; T[4] = NAy; T[5] = NAz;
      T[6] = Bx; T[7] = By; T[8] = Bz; T[9] = NBx; T[10] = NBy; T[11] = NBz;
      T[12] = Cx; T[13] = Cy; T[14] = Cz; T[15] = NCx; T[16] = NCy; T[17] = NCz;
      if (fx * (NAx + NBx + NCx) + fy * (NAy + NBy + NCy) + fz * (NAz + NBz + NCz) < 0) { this.put(0, ca); this.put(12, cc2); this.put(6, cb2); }
      else { this.put(0, ca); this.put(6, cb2); this.put(12, cc2); }
    }
    quad(a, b, c, d, col, n) {
      const nn = n || V3.norm(V3.cross(V3.sub(b, a), V3.sub(d, a)));
      this.tri(a, b, c, nn, nn, nn, col); this.tri(a, c, d, nn, nn, nn, col);
    }
    /* kutu: merkez ve yarı boyutlar; col tek renk ya da {top, side, bottom, s, n, e, w}; skip: atlanacak yüzler */
    box(cx, cy, cz, sx, sy, sz, col, o = {}) {
      const x0 = cx - sx, x1 = cx + sx, y0 = cy - sy, y1 = cy + sy, z0 = cz - sz, z1 = cz + sz;
      const top = o.top || col, side = o.side || col, bot = o.bottom || side;
      const faces = [
        [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], top, 'top'],
        [[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0], [0, -1, 0], bot, 'bottom'],
        [[x0, y0, z1], [x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [0, 0, 1], o.s || side, 's'],
        [[x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z0], [0, 0, -1], o.n || side, 'n'],
        [[x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [x1, y0, z0], [1, 0, 0], o.e || side, 'e'],
        [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [-1, 0, 0], o.w || side, 'w'],
      ];
      for (const [a, b, c, d, n, cl, name] of faces) {
        if (o.skip && o.skip.includes(name)) continue;
        this.quad(a, b, c, d, cl, n);
      }
    }
    /* parametrik yüzey: P(u, v) -> yerel konum; normaller merkezden dışa */
    surf(nu, nv, P, col, center, closedU = true) {
      if (this.lod === 2) { nu = nu > 7 ? Math.max(7, Math.round(nu * 0.6)) : nu; nv = nv > 4 ? Math.max(4, Math.round(nv * 0.6)) : nv; }
      const W = nu + 1, N = W * (nv + 1), pts = new Array(N);
      for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pts[k++] = P(i / nu, j / nv);
      const at = (i, j) => {
        if (closedU) { i = ((i % nu) + nu) % nu; } else i = i < 0 ? 0 : i > nu ? nu : i;
        j = j < 0 ? 0 : j > nv ? nv : j;
        return pts[j * W + i];
      };
      // normaller: komşu farklarının vektörel çarpımı (sayılarla); dejenere noktada merkezden dışa
      const nor = new Array(N), qx = center[0], qy = center[1], qz = center[2];
      for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) {
        const u1 = at(i + 1, j), u0 = at(i - 1, j), v1 = at(i, j + 1), v0 = at(i, j - 1), p = at(i, j);
        const dux = u1[0] - u0[0], duy = u1[1] - u0[1], duz = u1[2] - u0[2];
        const dvx = v1[0] - v0[0], dvy = v1[1] - v0[1], dvz = v1[2] - v0[2];
        let nx = dvy * duz - dvz * duy, ny = dvz * dux - dvx * duz, nz = dvx * duy - dvy * dux;
        const px = p[0] - qx, py = p[1] - qy, pz = p[2] - qz;
        if (Math.sqrt(nx * nx + ny * ny + nz * nz) < 1e-6) { nx = px; ny = py; nz = pz; }
        const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        nx /= l; ny /= l; nz /= l;
        if (nx * px + ny * py + nz * pz < 0) { nx = -nx; ny = -ny; nz = -nz; }
        nor[k] = [nx, ny, nz];
      }
      const cf = typeof col === 'function' ? col : () => col;
      const cols = new Array(N);
      for (let k = 0; k < N; k++) cols[k] = cf(pts[k], nor[k]);
      // üçgenin iki katı alanı (yüz normalinin boyu): dejenere üçgen atlanır
      const area = (a, b, c) => {
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
        return Math.sqrt(x * x + y * y + z * z);
      };
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const k00 = j * W + i, k10 = k00 + 1, k01 = k00 + W, k11 = k01 + 1;
        const a = pts[k00], b = pts[k10], c = pts[k11], d = pts[k01];
        if (area(a, b, c) > 1e-9) this.tri(a, b, c, nor[k00], nor[k10], nor[k11], cols[k00], cols[k10], cols[k11]);
        if (area(a, c, d) > 1e-9) this.tri(a, c, d, nor[k00], nor[k11], nor[k01], cols[k00], cols[k11], cols[k01]);
      }
    }
    /* elipsoit (isteğe bağlı gürültülü yarıçap: taç öbekleri, kaya); ymin: alttan kesme */
    ell(cx, cy, cz, rx, ry, rz, col, o = {}) {
      let nu = o.nu || 14, nv = o.nv || 9;
      if (this.lod === 2 && Math.max(rx, ry, rz) < 0.17) return;
      if (this.lod === 1) { nu = nu > 6 ? Math.max(6, Math.round(nu * 0.7)) : nu; nv = nv > 3 ? Math.max(3, Math.round(nv * 0.7)) : nv; }
      const amp = o.amp || 0, fr = o.fr || 2.3, seed = o.seed || 0;
      const ymin = o.ymin !== undefined ? o.ymin : -1;
      const P = (u, v) => {
        const th = u * Math.PI * 2, yy = ymin + (1 - ymin) * v, sv = Math.sqrt(Math.max(0, 1 - yy * yy));
        const x = Math.cos(th) * sv, y = yy, z = Math.sin(th) * sv;
        let r = 1;
        if (amp) r += (noise3(x * fr + seed, y * fr + seed * 1.7, z * fr - seed) - 0.5) * 2 * amp;
        return [cx + x * rx * r, cy + y * ry * r, cz + z * rz * r];
      };
      this.surf(nu, nv, P, col, [cx, cy, cz]);
    }
    /* iki nokta arasında boru (yarıçap r1 -> r2), uçlarda isteğe bağlı küre kapak */
    tube(a, b, r1, r2, col, o = {}) {
      const lod = this.lod, seg = lod ? Math.max(3, Math.round((o.seg || 8) * 0.65)) : o.seg || 8;
      const d = V3.sub(b, a), L = V3.len(d), ax = V3.norm(d);
      const ref = Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      const u = V3.norm(V3.cross(ax, ref)), w = V3.cross(ax, u);
      const ring = (t, r) => { const out = []; for (let i = 0; i <= seg; i++) { const th = i / seg * Math.PI * 2; out.push(V3.add(V3.add(a, V3.mul(ax, L * t)), V3.add(V3.mul(u, Math.cos(th) * r), V3.mul(w, Math.sin(th) * r)))); } return out; };
      const r0 = ring(0, r1), r1g = ring(1, r2);
      const cf = typeof col === 'function' ? col : () => col;
      const sl = (r1 - r2) / L;
      for (let i = 0; i < seg; i++) {
        const th0 = i / seg * Math.PI * 2, th1 = (i + 1) / seg * Math.PI * 2;
        const n0 = V3.norm(V3.add(V3.add(V3.mul(u, Math.cos(th0)), V3.mul(w, Math.sin(th0))), V3.mul(ax, sl)));
        const n1 = V3.norm(V3.add(V3.add(V3.mul(u, Math.cos(th1)), V3.mul(w, Math.sin(th1))), V3.mul(ax, sl)));
        const c0 = cf(r0[i], n0, 0), c1 = cf(r1g[i], n0, 1);
        this.tri(r0[i], r0[i + 1], r1g[i + 1], n0, n1, n1, c0, c0, c1);
        this.tri(r0[i], r1g[i + 1], r1g[i], n0, n1, n0, c0, c1, c1);
      }
      if (o.caps !== false) {
        for (const [cen, r, dir] of [[a, r1, -1], [b, r2, 1]]) {
          if (r <= 0.01) continue;
          const axd = V3.mul(ax, dir);
          const P = (uu, vv) => {
            const th = uu * Math.PI * 2, ph = vv * Math.PI / 2;
            return V3.add(cen, V3.add(V3.mul(axd, Math.sin(ph) * r), V3.add(V3.mul(u, Math.cos(th) * Math.cos(ph) * r), V3.mul(w, Math.sin(th) * Math.cos(ph) * r))));
          };
          this.surf(seg, lod ? 1 : 3, P, (p, n) => cf(p, n, 0), cen);
        }
      }
    }
    /* dikey silindir / kesik koni: taban y=cy, yükseklik h */
    cyl(cx, cy, cz, r, h, col, o = {}) {
      const seg = this.lod && (o.seg || 10) > 6 ? Math.max(6, Math.round((o.seg || 10) * 0.7)) : o.seg || 10, r2 = o.r2 !== undefined ? o.r2 : r;
      const a0 = o.a0 || 0, a1 = o.a1 !== undefined ? o.a1 : Math.PI * 2;
      const cf = typeof col === 'function' ? col : () => col;
      const sl = (r - r2) / h;
      for (let i = 0; i < seg; i++) {
        const t0 = a0 + (a1 - a0) * i / seg, t1 = a0 + (a1 - a0) * (i + 1) / seg;
        const p00 = [cx + Math.cos(t0) * r, cy, cz + Math.sin(t0) * r], p10 = [cx + Math.cos(t1) * r, cy, cz + Math.sin(t1) * r];
        const p01 = [cx + Math.cos(t0) * r2, cy + h, cz + Math.sin(t0) * r2], p11 = [cx + Math.cos(t1) * r2, cy + h, cz + Math.sin(t1) * r2];
        const n0 = V3.norm([Math.cos(t0), sl, Math.sin(t0)]), n1 = V3.norm([Math.cos(t1), sl, Math.sin(t1)]);
        const c = cf((t0 + t1) / 2, i);
        this.tri(p00, p10, p11, n0, n1, n1, c);
        if (r2 > 0.001) this.tri(p00, p11, p01, n0, n1, n0, c);
        if (o.top !== false && r2 > 0.001) this.tri([cx, cy + h + (o.dome || 0), cz], p01, p11, [0, 1, 0], [0, 1, 0], [0, 1, 0], o.topCol || c);
        if (o.bottom) this.tri([cx, cy, cz], p10, p00, [0, -1, 0], [0, -1, 0], [0, -1, 0], c);
      }
    }
    bytes() { return new Uint8Array(this.buf, 0, this.count * 32); }
  }
  Mesh.pool = [];
  /* çizgi ağı: teller (tek piksel) */
  class LineMesh extends Mesh {
    line(a, b, col) { this.vw(a, [0, 1, 0], col); this.vw(b, [0, 1, 0], col); }
    sag(a, b, sagAmt, col, seg = 10) {
      let prev = a;
      for (let i = 1; i <= seg; i++) {
        const t = i / seg, p = V3.lerp(a, b, t);
        p[1] -= Math.sin(t * Math.PI) * sagAmt;
        this.line(prev, p, col); prev = p;
      }
    }
  }

  /* ---------------- gölgelendiriciler ---------------- */
  const NOISE_GLSL = `
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  float a = hash12(i), b = hash12(i+vec2(1,0)), c = hash12(i+vec2(0,1)), d = hash12(i+vec2(1,1));
  return mix(mix(a,b,u.x), mix(c,d,u.x), u.y); }
const float BAY[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
float bayer(vec2 q){ ivec2 i = ivec2(mod(floor(q), 4.0)); return (BAY[i.y*4+i.x] + 0.5) / 16.0; }
vec3 shade3(vec3 c, float k){ return k < 0.0 ? c * (1.0 + k) : c + (1.0 - c) * k; }
`;

  const VS_MAIN = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
layout(location=2) in vec4 aCol;
layout(location=3) in vec4 aAux;
uniform mat4 uVP, uLVP;
uniform mat4 uBones[24];
uniform float uBlink;
uniform bool uAnimated;
uniform float uTime, uCutOn, uCutH, uShadowPass, uWind;
uniform vec2 uCamH;       // yatayda sahneden kameraya doğru yön (dünya x, z)
uniform vec3 uFall;       // yanan binanın çatısı (js/burning.js): duvar yüksekliği, iniş (0-1), tohum
out vec3 vPos; out vec3 vNor; out vec4 vCol; out vec4 vAux; out vec4 vLS; out vec2 vPat;
mat4 pose(inout vec3 local, int material){
  if (material >= 40 && material < 58) material = material < 50 ? 28 : 0; else if (material >= 100) material = material < 110 ? 30 : 31;   // desenli kumaş kendi türü gibi bükülür
  int bi = int(aAux.x * 255.0 + 0.5);
  mat4 B = uBones[bi];
  // Kapakların dış kenarı sabit kalır. İç kenarlar gözün önünde buluşur.
  if (material == 24 || material == 25) {
    float z = abs(local.z) - 0.90;
    float seam = 21.94 + 0.18 * z*z + 0.065 * z;
    float w = material == 24 ? 1.0 : 1.0 - smoothstep(0.27, 0.45, abs(local.y - seam));
    local.y = mix(local.y, seam, w * uBlink);
  }
  // Kumaş dikişinin iki tarafı ekleme aynı ağırlıkla bağlanır.
  if (material == 28) {
    float y = local.y;
    if (bi == 2) {
      float r = smoothstep(10.56, 13.24, y);
      B = uBones[1] * (1.0-r) + B * r;
    } else if (bi >= 4 && bi <= 11) {
      int upper = bi - (bi & 1);
      bool leg = upper >= 8;
      float h = leg ? 5.25 : 13.2;
      float lower = 1.0 - smoothstep(h-.72, h+.72, y);
      B = uBones[upper] * (1.0-lower) + uBones[upper+1] * lower;
      float join = leg ? smoothstep(8.28, 10.14, y) : smoothstep(16.17, 18.05, y);
      B = B * (1.0-join) + uBones[leg ? 1 : 2] * join;
    }
  } else if (material == 31) {
    // Pançonun dış kenarı hareket eden üst kolu örter.
    float side = smoothstep(2.15, 4.95, abs(local.z));
    float w = side * (1.0 - smoothstep(16.2, 18.05, local.y));
    B = B * (1.0-w) + uBones[local.z < 0.0 ? 4 : 6] * w;
  } else if (material == 30) {
    // Palto etekleri önde bacağa, sırtta kalçaya yakın kalır.
    mat4 thigh = uBones[local.z < 0.0 ? 8 : 10];
    float bend = clamp(1.0 - dot(B[1].xyz, thigh[1].xyz), 0.0, 1.0);
    float free = 1.0 - smoothstep(7.25, 10.7, local.y);
    float front = smoothstep(-2.35, 1.34, local.x);
    float follow = free * mix(0.11, 0.84, front);
    local.y += max(0.0, 8.1-local.y) * bend * (1.0 - front);
    local.z *= 1.0 + 0.13 * free * bend;
    B = B * (1.0-follow) + thigh * follow;
  }
  return B;
}
void main(){
  vec3 local = aPos;
  int material = int(aCol.a * 255.0 + 0.5);
  vec4 wp = vec4(local, 1.0);
  vec3 n = aNor;
  if (uAnimated) {
    mat4 B = pose(local, material);
    wp = B * vec4(local, 1.0);
    n = mat3(B) * aNor;
  }
  int fl = int(aAux.z * 255.0 + 0.5);
  bool pat = (material >= 40 && material < 58) || material >= 100;
  float w = pat ? 0.0 : aAux.y * uWind;
  if ((fl & 128) != 0) {
    // kumaş: yüzeyine dik dalga; dalga direkten (yerel x) ya da ipten (yerel y) uzaklaştıkça büyür
    float ph = uTime * (5.0 + uWind * 2.5) - aPos.x * 0.85 + aPos.y * 0.35 + wp.x * 0.013 + wp.z * 0.017;
    float wv = sin(ph) + 0.35 * sin(ph * 2.1 + 1.3);
    wp.xyz += normalize(n) * wv * aAux.y * (0.9 + uWind * 0.9);
    w = 0.0;
  }
  if (uFall.y > 0.0 && (fl & 4) != 0 && wp.y > uFall.x - 5.0) {   // çatı sarkar, sonra içeri iner
    float r = uFall.y * (0.72 + 0.28 * sin(wp.x * 0.047 + wp.z * 0.031 + uFall.z)), d = uFall.y;
    wp.y = mix(wp.y, uFall.x * 0.16 + (wp.y - uFall.x) * 0.22, mix(r, 1.0, d * d));
  }
  if (w > 0.0) {
    float ph = uTime * 1.6 + wp.x * 0.045 + wp.z * 0.037;
    wp.x += (sin(ph) + 0.4 * sin(ph * 2.3 + 1.7)) * w * 0.7;
    wp.z += cos(ph * 0.83) * w * 0.45;
  }
  bool hide = false;
  if (uShadowPass > 0.5) {
    if ((fl & 8) != 0) hide = true;
  } else if (uCutOn > 0.5) {
    if ((fl & 4) != 0) hide = true;
    if ((fl & 3) != 0) {
      // kameraya bakan duvar ve süs: kesitte alçalır ya da gizlenir
      float a = aAux.w * 6.2831853;
      bool faces = aAux.w > 0.99 || dot(vec2(cos(a), sin(a)), uCamH) > 0.25;
      if (faces) {
        if ((fl & 2) != 0) hide = true;
        else wp.y = min(wp.y, uCutH);
      }
    }
  }
  vPos = wp.xyz; vNor = n; vCol = aCol; vAux = aAux;
  vPat = aAux.yw;
  if ((material >= 23 && material < 32) || pat) vAux.xyw = local;   // canlılar (32 ve sonrası yapı malzemesi)
  vLS = uLVP * vec4(wp.xyz + normalize(n) * 0.8, 1.0);
  gl_Position = hide ? vec4(2.0, 2.0, 2.0, 1.0) : (uShadowPass > 0.5 ? uLVP : uVP) * wp;
}`;

  const FS_SHADOW = `#version 300 es
precision highp float;
out vec4 o;
void main(){ o = vec4(1.0); }`;

  /* zemin: karo sınıfı dokusundan (R: karo türü) her sınıfın kendi rampası; sınırlar gürültüyle kırık */
  const FS_GBUF = `#version 300 es
precision highp float;
precision highp int;
in vec3 vPos; in vec3 vNor; in vec4 vCol; in vec4 vAux; in vec4 vLS; in vec2 vPat;
uniform highp sampler2D uShadow;
uniform highp sampler2D uTiles;
uniform vec4 uTileRect;      // x0, z0 (yerel birim), genişlik, yükseklik (karo)
uniform vec3 uSunDir, uViewDir;
uniform float uTime, uCell, uNight, uWinLit;
uniform vec3 uTB[25];        // karo türlerinin taban rengi (oyunun doğal tonu)
uniform vec3 uGrass[6];
uniform vec3 uWaterR[6];
uniform vec4 uInRect;        // oyuncunun içinde olduğu bina (yerel x0, z0, x1, z1); z1 < z0 ise yok
uniform vec4 uInRect2;       // oyuncu arka ofisteyse ofisin iç dikdörtgeni (yoksa z1 < z0)
uniform float uInH;
uniform vec3 uHole;          // oyuncunun ekran konumu (piksel) ve derinliği: önündeki taç ve saçak delinir
uniform float uHoleR, uHoleAll;
// sık orman (js/view3d.js woodView): açıklığın ekran merkezi, yarıçapı ve kesme yüksekliği; oyuncunun yeri ve yamacın eğimi
uniform vec4 uWood, uWoodP;
uniform vec4 uEyes[6];       // yakındaki insan ve hayvanlar: önlerindeki taç da açılır (ekran x, y, derinlik, yarıçap)
uniform int uEyeN;
uniform float uBurnS;   // küçük gövdelerin yanığı (js/blazeview.js): desenin ölçeği; bina 1
uniform vec4 uBurn, uBurnK;    // yanan bina (js/burning.js): tutuşma noktası (x, y, z) ve yanığın yarıçapı (0: yanmıyor); alev, hasar, soğuma, tohum
uniform vec4 uPit; uniform vec2 uPitR;   // açık mezar: merkez (x, z), yön (cos, sin); yarı boy ve en (0: yok). Zemin orada delinir
uniform sampler2D uDecal;     // zemin izleri (ayak/toynak izi, birikinti, yanık): dünya pikseli başına bir doku pikseli
uniform vec4 uDecalRect;      // yerel x0, z0, genişlik, yükseklik (birim); genişlik 0 ise yok
uniform float uRain;
uniform vec4 uCloud;          // bulut gölgesi: desen kayması (yerel x, z), güç (0 kapalı), örtü
uniform float uSoft;          // yumuşatma (0 kapalı, 0,5 hafif, 1 güçlü)
uniform float uSoftUV;        // yumuşak gölgede örnek aralığı (gölge haritası birimi)
uniform highp sampler2DShadow uShadowCmp;   // aynı gölge haritası, donanım karşılaştırmalı (her okuma 2x2 gölge pikselini süzer)
layout(location=0) out vec4 oAlb;
layout(location=1) out vec4 oNor;
${NOISE_GLSL}
float shadowVis(){
  vec3 p = vLS.xyz / vLS.w * 0.5 + 0.5;
  if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0 || p.z > 1.0) return 1.0;
  float z = p.z - 0.0006;
  if (uSoft <= 0.0) { float d = texture(uShadow, p.xy).r; return z > d ? 0.0 : 1.0; }
  // yumuşak gölge kenarı: ekran kartının karşılaştırmalı süzmesi (tek okumada 2x2 gölge pikseli, ucuz). Hafifte tek
  // okuma, güçlüde dört kayık okuma (kenar daha geniş yumuşar)
  if (uSoft < 0.75) return texture(uShadowCmp, vec3(p.xy, z));
  vec2 o = vec2(uSoftUV * 0.75);
  return 0.25 * (texture(uShadowCmp, vec3(p.xy + vec2(-o.x, -o.y), z)) + texture(uShadowCmp, vec3(p.xy + vec2(o.x, -o.y), z))
               + texture(uShadowCmp, vec3(p.xy + vec2(-o.x, o.y), z)) + texture(uShadowCmp, vec3(p.xy + vec2(o.x, o.y), z)));
}
int texAt(ivec2 t){   // karo türü; +32: komşusu başka türden (sınır), +64: yakınında döşenmiş zemin (js/scene3d.js tileRows)
  if (t.x < 0 || t.y < 0 || t.x >= int(uTileRect.z) || t.y >= int(uTileRect.w)) return 5;
  return int(texelFetch(uTiles, t, 0).r * 255.0 + 0.5);
}
int tileAt(vec2 q){ return texAt(ivec2(floor(q / 16.0) - uTileRect.xy)) & 31; }
bool isWater(int t){ return t == 0 || t == 1 || t == 20; }
vec3 ramp(vec3 c, float k){ return k < 0.0 ? mix(c, vec3(0.16, 0.12, 0.09), -k) : mix(c, vec3(0.96, 0.92, 0.8), k); }
/* Karo sınırı: karo basamağı yerine çevredeki dokuz karonun yumuşak oylamasıyla (ikinci derece B-spline ağırlıkları) yuvarlanan,
   gürültüyle kıvrılan kıyı. gEdge: noktanın sınıra uzaklığı (yaklaşık karo; sınırda 0, içeride 1), gOther: öbür yandaki tür
   (-1 yok). Akraba türler (kuru ot-çöl, çimen-orman...) birbirine öbek öbek karışır; çimenin kıyısı tutam tutamdır; döşenmiş
   sokakların kenarı düzgün kalır. Sınırdan uzaktaki karo tek okumayla döner */
float gEdge = 1.0; int gOther = -1;
bool leafy(int t){ return t >= 4 && t <= 7; }
bool rocky(int t){ return t == 9 || t == 10 || t == 16 || t == 17; }
bool softPair(int a, int b){
  if (leafy(a) && leafy(b)) return true;
  if ((a == 2 || a == 3 || a == 4 || a == 13) && (b == 2 || b == 3 || b == 4 || b == 13)) return true;
  if ((a == 7 && b == 8) || (a == 8 && b == 7)) return true;
  return (rocky(a) || a == 3 || a == 4) && (rocky(b) || b == 3 || b == 4);
}
int tileJit(vec3 p){
  vec2 q = (floor(p.xz / uCell) + 0.5) * uCell;
  gEdge = 1.0; gOther = -1;
  int r = texAt(ivec2(floor(q / 16.0) - uTileRect.xy)), t0 = r & 31;
  if (r < 32 || t0 == 15 || t0 == 19) return t0;   // köprü ve veranda tahtası biçimini korur
  vec2 w = q;
  if (r < 64) w += (vec2(vnoise(q * 0.043 + 11.0), vnoise(q * 0.043 + 37.0)) - 0.5) * 12.0 + (vec2(vnoise(q * 0.21 + 11.0), vnoise(q * 0.21 + 37.0)) - 0.5) * 4.5;
  w = w / 16.0 - uTileRect.xy;
  ivec2 c = ivec2(floor(w)); vec2 f = fract(w) - 0.5, lo = 0.5 - f, hi = 0.5 + f;
  vec3 wx = vec3(0.5 * lo.x * lo.x, 0.75 - f.x * f.x, 0.5 * hi.x * hi.x), wy = vec3(0.5 * lo.y * lo.y, 0.75 - f.y * f.y, 0.5 * hi.y * hi.y);
  int ka = -1, kb = -1, kc = -1; float va = 0.0, vb = 0.0, vc = 0.0;
  for (int i = 0; i < 9; i++) {
    int x = i % 3, y = i / 3, t = texAt(c + ivec2(x - 1, y - 1)) & 31;
    if (t == 15 || t == 19) continue;
    float s = wx[x] * wy[y];
    if (t == ka) va += s; else if (t == kb) vb += s; else if (t == kc) vc += s;
    else if (ka < 0) { ka = t; va = s; } else if (kb < 0) { kb = t; vb = s; } else if (kc < 0) { kc = t; vc = s; }
  }
  if (vb > va) { int k = ka; ka = kb; kb = k; float v = va; va = vb; vb = v; }
  if (vc > va) { int k = ka; ka = kc; kc = k; float v = va; va = vc; vc = v; }
  if (vc > vb) { kb = kc; vb = vc; }
  if (ka < 0) return t0;
  if (kb < 0) return ka;
  float sg = ka < kb ? 1.0 : -1.0, e = (va - vb) / (va + vb) * sg;
  if (r < 64 && isWater(ka) == isWater(kb)) {
    if (softPair(ka, kb)) e += ((vnoise(q * 0.11 + 60.0) - 0.5) * 0.9 + (vnoise(q * 0.42 + 3.1) - 0.5) * 0.55 + (bayer(p.xz / uCell) - 0.5) * 0.16) * smoothstep(0.95, 0.45, abs(e));
    else if (ka == 11 || kb == 11) e += ((vnoise(q * 0.30 + 3.1) - 0.5) * 0.5 + (vnoise(q * 0.9 + 8.0) - 0.5) * 0.22) * smoothstep(0.8, 0.3, abs(e));
    else if (leafy(ka) != leafy(kb)) e += (hash12(floor(q * vec2(0.85, 0.40))) - 0.5) * 0.26 * smoothstep(0.6, 0.2, abs(e));
  }
  if (e * sg < 0.0) { int k = ka; ka = kb; kb = k; }
  gEdge = abs(e); gOther = kb;
  return ka;
}
/* Toprak yolun kıyısı: karo basamağı yerine yumuşatılmış yol alanının (dokunun saydamlık kanalı, js/scene3d.js roadField) eğrisi.
   Eğrinin içinde kalan çimen karosu yol, dışında kalan yol karosu yanındaki doğal zemin olur; kıyı gürültüyle hafifçe dalgalanır.
   gRoad: noktanın yol içindeki payı (teker izi ve ortadaki ot için) */
float gRoad = 0.0;
float roadF(vec2 q){ return textureLod(uTiles, (q / 16.0 - uTileRect.xy) / uTileRect.zw, 0.0).a; }
bool dirt(int t){ return t == 12 || t == 13; }
bool wild(int t){ return !isWater(t) && !dirt(t) && t != 15 && t != 19 && t < 21; }
int roadAt(vec3 p, int t){
  gRoad = 0.0;
  if (!dirt(t) && !wild(t)) return t;
  vec2 q = floor(p.xz / uCell) * uCell + 0.5 * uCell;
  float f = roadF(q);
  if (f < 0.03) return t;
  gRoad = f;
  if (dirt(t) != dirt(gOther) && gOther >= 0 && !isWater(gOther) && gOther < 21) { gEdge = 1.0; gOther = -1; }   // yolun kıyısını karo değil yol alanı belirler
  if (f > 0.93) return t;
  float w = f + (vnoise(q * 0.052 + 3.7) - 0.5) * 0.20 + (vnoise(q * 0.19 + 21.0) - 0.5) * 0.15 + (vnoise(q * 0.62 + 5.0) - 0.5) * 0.08 + (bayer(p.xz / uCell) - 0.5) * 0.05;
  bool in_ = w > 0.44;
  float re = abs(w - 0.44) * 2.1;
  if (re < gEdge) { gEdge = re; gOther = in_ ? 5 : 12; }
  if (in_ == dirt(t)) return t;
  vec2 g = vec2(roadF(q + vec2(9.0, 0.0)) - roadF(q - vec2(9.0, 0.0)), roadF(q + vec2(0.0, 9.0)) - roadF(q - vec2(0.0, 9.0)));
  float l = length(g); if (l < 0.004) return t;
  g *= (in_ ? 1.0 : -1.0) / l;
  for (int i = 1; i < 5; i++) { int o = tileAt(q + g * float(i) * 9.0); if (in_ ? dirt(o) : wild(o)) return o; }
  return in_ ? 12 : t;
}
// kışın karın örtüsü (dokunun yeşil kanalı, yumuşatılmış: oyunun kar miktarı, 0.25 üstü karlı)
float snowAt(vec3 p){ return textureLod(uTiles, (p.xz / 16.0 - uTileRect.xy) / uTileRect.zw, 0.0).g; }
/* ---- zemin ayrıntıları: s aralıklı ızgarada hücre başına bir tane; hepsi dünyaya sabit ---- */
vec3 h32(vec2 p){ vec3 a = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); a += dot(a, a.yxz + 33.33); return fract((a.xxy + a.yzz) * a.zyx); }
vec2 scat(vec2 q, float s, float sd, out vec3 h){ vec2 c = floor(q / s); h = h32(c + sd); return q - (c + 0.22 + 0.56 * h.xy) * s; }
// çakıl: güneşe bakan yüzü açık, öbür yanında kısa gölge
void pebble(inout vec3 col, vec2 q, float s, float sd, float dens, vec3 tone){
  vec3 h; vec2 d = scat(q, s, sd, h);
  if (h.z > dens) return;
  float r = 0.55 + 1.25 * h.x * h.x, l = length(d * vec2(1.0, 1.3)), lit = dot(d, uSunDir.xz);
  if (l < r) col = shade3(tone * (0.88 + 0.24 * h.y), lit > 0.12 * r ? 0.14 : lit < -0.3 * r ? -0.2 : 0.0);
  else if (l < r + 0.8 && lit < 0.0) col *= 0.82;
}
// ot tutamı: dibinden üç yaprak; kamera dönse de yukarı bakar
void tuft(inout vec3 col, vec2 q, float s, float sd, float dens, vec3 light, vec3 dark){
  vec3 h; vec2 d = scat(q, s, sd, h);
  if (h.z > dens) return;
  vec2 b = normalize(uViewDir.xz + 1e-4); float u = dot(d, vec2(b.y, -b.x)), v = -dot(d, b), H = 1.8 + 2.4 * h.x;
  if (v > -0.7 && v < H && (abs(abs(u) - 0.15 - v * 0.42) < 0.36 || abs(u + v * (h.y - 0.5) * 0.4) < 0.34)) col = v < 0.7 ? dark : light;
  else if (v > -1.5 && v < 0.0 && abs(u) < 1.5) col *= 0.90;
}
// çatlak: gürültünün eş değer eğrisi; ince koyu çizgi, güneşe bakan dudağı açık
void crack(inout vec3 col, float n, float w, float k){ float a = n - 0.5; if (abs(a) < w) col = shade3(col, -k); else if (a > 0.0 && a < w * 2.4) col = shade3(col, k * 0.42); }
vec3 snowCol(vec2 q, float b){
  float d = vnoise(q * vec2(0.022, 0.05) + 5.1) * 0.62 + vnoise(q * vec2(0.09, 0.21) + 9.7) * 0.38 + (b - 0.5) * 0.10;   // rüzgârla uzamış yığınlar
  vec3 c = d > 0.62 ? vec3(0.965, 0.975, 0.99) : d > 0.47 ? vec3(0.915, 0.938, 0.968) : d > 0.36 ? vec3(0.862, 0.898, 0.946) : vec3(0.815, 0.860, 0.925);
  return hash12(floor(q)) > 0.994 ? vec3(1.0) : c;
}
vec3 terrain(vec3 p, vec3 n, int t, out float matOut){
  vec2 q = floor(p.xz / uCell) * uCell;
  float b = bayer(p.xz / uCell);
  float n1 = vnoise(q * 0.031), n2 = vnoise(q * 0.12 + 7.3), n3 = vnoise(q * 0.45 + 3.1);
  matOut = 4.0;
  vec3 base = uTB[t];
  float e = gOther < 0 ? 1.0 : gEdge;
  bool wet = gOther >= 0 && isWater(gOther);
  if (e < 0.7 && !wet && softPair(t, gOther)) base = mix(uTB[gOther], base, 0.55 + 0.45 * smoothstep(0.0, 0.7, e));   // akraba zeminlerin rengi birbirine döner
  vec3 col = base;
  if (t == 5 || t == 6 || t == 7) {            // çimen, orman, bataklık: ton öbekleri, dikey fırça izleri, tutamlar
    float st = vnoise(vec2(q.x * 0.72, q.y * 0.21) + 17.0);
    float g = 0.5 + (n1 - 0.5) * 0.70 + (n2 - 0.5) * 0.46 + (st - 0.5) * 0.62;
    int gi = int(clamp(g * 4.2 + 0.4 + (b - 0.5) * 0.38, 0.0, 5.0));
    vec3 tint = base / uTB[5];
    col = uGrass[gi] * tint;
    if (t == 5) {
      if (n1 * 0.55 + n2 * 0.35 + n3 * 0.10 > 0.735) { col = ramp(mix(uTB[12] * vec3(0.95, 0.96, 0.80), uGrass[2], 0.42), (st - 0.5) * 0.22); pebble(col, q, 6.0, 3.0, 0.4, uTB[12] * 1.12); }   // ot tutmamış toprak
      else {
        tuft(col, q, 9.0, 1.0, 0.16 + 0.34 * n1, uGrass[min(gi + 2, 5)] * tint, uGrass[max(gi - 1, 0)] * tint);
        vec3 h; vec2 d = scat(q, 8.0, 9.0, h);   // kır çiçekleri: öbek öbek, öbekte tek renk
        if (h.z < 0.42 * smoothstep(0.60, 0.78, vnoise(q * 0.017 + 3.0)) && dot(d, d) < 0.45 + h.x * 0.75) {
          float k = hash12(floor(q / 150.0) + 5.0);
          col = dot(d, d) < 0.14 ? vec3(0.86, 0.66, 0.24) : k < 0.35 ? vec3(0.90, 0.88, 0.78) : k < 0.65 ? vec3(0.87, 0.74, 0.32) : k < 0.85 ? vec3(0.66, 0.55, 0.76) : vec3(0.80, 0.42, 0.34);
        }
      }
    } else if (t == 6) {                       // orman tabanı: dökülen yaprak ve ibre, dal, yosun
      vec3 h; vec2 d = scat(q, 3.6, 5.0, h); float a = h.x * 6.28, lit = 0.20 + 0.5 * n2;
      vec2 l = vec2(d.x * cos(a) + d.y * sin(a), d.y * cos(a) - d.x * sin(a));
      if (h.z < lit && abs(l.x) < 1.05 && abs(l.y) < 0.5) col = mix(col, h.y < 0.4 ? vec3(0.44, 0.30, 0.17) : h.y < 0.75 ? vec3(0.55, 0.42, 0.22) : vec3(0.33, 0.27, 0.16), 0.62);
      d = scat(q, 27.0, 8.0, h); a = h.x * 6.28; l = vec2(d.x * cos(a) + d.y * sin(a), d.y * cos(a) - d.x * sin(a));
      if (h.z < 0.35 && abs(l.x) < 4.2 && abs(l.y + 0.05 * l.x * l.x * (h.y - 0.5)) < 0.48) col = l.y > 0.0 ? vec3(0.27, 0.20, 0.14) : vec3(0.42, 0.33, 0.23);
      if (n2 > 0.70) tuft(col, q, 7.0, 2.0, 0.5, uGrass[4] * tint, uGrass[1] * tint);
    } else {                                   // bataklık: suya doymuş çukurlar, yosun, saz dibi
      float w = n1 * 0.62 + n2 * 0.26 + n3 * 0.12;
      if (w < 0.355) { col = mix(col * 0.76, uWaterR[4], 0.18); if (w > 0.34) col *= 0.84; else if (st > 0.72) col = mix(col, uWaterR[1], 0.14); }
      else tuft(col, q, 8.0, 4.0, 0.42, uGrass[4] * tint * vec3(1.06, 1.0, 0.7), uGrass[0] * tint);
      if (n3 > 0.82) col = mix(col, uGrass[3] * tint, 0.45);
    }
  } else if (t == 4) {                         // kuru ot: saman rengi fırça izleri, solgun yeşil öbekler, çıplak toprak
    float st = vnoise(vec2(q.x * 0.66, q.y * 0.19) + 29.0), g = st * 0.50 + n2 * 0.34 + n1 * 0.16 + (b - 0.5) * 0.15;
    col = ramp(base, g < 0.33 ? -0.17 : g < 0.46 ? -0.07 : g < 0.62 ? 0.0 : g < 0.72 ? 0.09 : 0.17) * (g < 0.46 ? vec3(0.985, 1.0, 0.90) : vec3(1.0));
    float gr = n1 * 0.62 + st * 0.38;
    if (gr > 0.56) col = mix(col, uGrass[g < 0.5 ? 2 : 3], gr > 0.66 ? 0.42 : 0.22);
    else if (n2 * 0.42 + (1.0 - n1) * 0.46 + n3 * 0.12 > 0.715) { col = ramp(mix(uTB[12] * vec3(1.0, 0.99, 0.84), base, 0.45), (n3 - 0.5) * 0.18); crack(col, vnoise(q * 0.17 + 40.0) * 0.8 + n3 * 0.2, 0.014, 0.16); }
    tuft(col, q, 9.0, 1.0, 0.30, ramp(base, 0.24), ramp(base, -0.22));
    pebble(col, q, 17.0, 6.0, 0.30, vec3(0.60, 0.56, 0.49));
  } else if (t == 3 || t == 2) {               // çöl ve kumsal: rüzgâr dalgaları, sert toprakta çatlak, çakıl
    float soft = t == 2 ? 1.0 : smoothstep(0.36, 0.50, vnoise(q * 0.013 + 2.0));
    float g = n2 * 0.55 + n1 * 0.45 + (b - 0.5) * 0.10 + (n3 - 0.5) * 0.16;
    col = ramp(base, g < 0.34 ? -0.12 : g < 0.47 ? -0.05 : g < 0.64 ? 0.0 : 0.07);
    float rp = sin(q.y * (t == 2 ? 0.92 : 0.68) + q.x * 0.17 + n1 * 11.0 + n2 * 2.6) - (n3 - 0.5) * 0.7, amp = soft * smoothstep(0.30, 0.55, n1 * 0.4 + n2 * 0.6);
    if (rp > 0.60) col = ramp(col, 0.10 * amp); else if (rp < -0.70) col = ramp(col, -0.13 * amp);
    if (t == 3 && soft < 0.35) crack(col, vnoise(q * 0.105 + 12.0) * 0.75 + n3 * 0.25, 0.013, 0.20);
    pebble(col, q, t == 2 ? 19.0 : 12.0, 6.0, t == 2 ? 0.22 : 0.34 - 0.16 * soft, t == 2 ? vec3(0.72, 0.66, 0.57) : mix(base, vec3(0.52, 0.42, 0.36), 0.62));
    if (t == 2) { vec3 h; vec2 d = scat(q, 31.0, 12.0, h); if (h.z < 0.4 && dot(d, d) < 1.3) col = d.y < 0.0 ? vec3(0.95, 0.90, 0.82) : vec3(0.80, 0.70, 0.62); }   // deniz kabuğu
  } else if (t == 13 || t == 12 || t == 23) {  // kasaba toprağı, yol, çakıl: basılmış düz zemin, tozlu öbek, taş ve saman kırıntısı
    float g = n2 * 0.62 + n1 * 0.22 + n3 * 0.16 + (b - 0.5) * 0.14;
    col = ramp(base, g < 0.35 ? -0.13 : g < 0.45 ? -0.06 : g < 0.62 ? 0.0 : 0.07);
    if (t == 23) { pebble(col, q, 3.4, 2.0, 0.72, base * 0.96); pebble(col, q, 5.5, 7.0, 0.5, base * 1.08); }
    else {
      pebble(col, q, 11.0, 2.0, 0.36, mix(base, vec3(0.55, 0.50, 0.44), 0.6));
      if (t == 13) {
        vec3 h; vec2 d = scat(q, 13.0, 4.0, h); float a = h.x * 6.28;
        if (h.z < 0.30 && abs(d.x * cos(a) + d.y * sin(a)) < 1.7 && abs(d.y * cos(a) - d.x * sin(a)) < 0.36) col = ramp(vec3(0.78, 0.66, 0.38), h.y * 0.2 - 0.1);
        crack(col, vnoise(q * 0.075 + 33.0) * 0.8 + n3 * 0.2, n1 > 0.55 ? 0.008 : 0.0, 0.13);
      }
    }
    if (t == 12 && gRoad > 0.0) {   // kır yolu: iki teker izi sıkışmış ve koyu, ortası yüksek, yer yer otlu; kıyısı tozlu
      float r = gRoad + (n2 - 0.5) * 0.05, rut = 1.0 - smoothstep(0.0, 0.06, abs(r - 0.83));
      col = ramp(col, -0.17 * rut + 0.07 * (1.0 - smoothstep(0.50, 0.66, r)));
      if (r > 0.89 && gRoad < 0.985 && n2 * 0.6 + n3 * 0.4 > 0.60) col = mix(col, uGrass[2], 0.38);
    }
  } else if (t == 19) {                        // tahta döşeme (veranda)
    float row = floor(p.x / 3.0);
    float seam = step(0.86, fract(p.x / 3.0));
    float jn = step(0.96, fract((p.z + hash12(vec2(row, 1.0)) * 20.0) / 20.0));
    float tone = hash12(vec2(row, floor((p.z + hash12(vec2(row, 1.0)) * 20.0) / 20.0)));
    col = seam + jn > 0.5 ? ramp(base, -0.32) : tone > 0.7 ? ramp(base, 0.07) : tone < 0.25 ? ramp(base, -0.08) : base;
    matOut = 9.0;
  } else if (t == 14) {                        // tarla: sürülmüş sıralar
    float y = q.y / 6.0 + n1 * 0.22, r = fract(y);
    col = ramp(base, r < 0.20 ? -0.26 : r < 0.36 ? -0.12 : r < 0.62 ? 0.02 : r < 0.84 ? 0.11 : -0.03);
    if (n3 > 0.66) col = ramp(col, 0.09); else if (n3 < 0.28) col = ramp(col, -0.10);
    vec3 h = h32(vec2(floor(q.x / 5.0), floor(y)) + 3.0); vec2 d = vec2(fract(q.x / 5.0) * 5.0 - 1.2 - h.x * 2.4, (r - 0.66) * 6.0);   // sırtta filiz
    if (h.z < 0.30 + 0.5 * n1 && d.y > -1.3 && d.y < 0.9 && abs(abs(d.x) + d.y * 0.7) < 0.42) col = d.y < -0.3 ? uGrass[4] : uGrass[2];
  } else if (t == 9 || t == 10 || t == 16 || t == 17 || t == 18) {   // kaya
    float g = n3 * 0.7 + n2 * 0.3 + (b - 0.5) * 0.3;
    col = ramp(base, g < 0.35 ? -0.18 : g > 0.7 ? 0.12 : 0.0);
    // Rüzgârla aşınmış tabakalar gerçek kotu izler. Karda dik yüzlerde ana kaya açığa çıkar.
    float slope = smoothstep(0.008, 0.09, 1.0 - n.y);
    float bed = (p.y + 6.0 * n1 + 2.3 * n2 + n3) / 11.0;
    float band = fract(bed);
    float seam = smoothstep(0.74, 0.92, band);
    float bedTone = hash12(vec2(floor(bed), 7.0)) - 0.5;
    vec3 rock = t == 18 ? vec3(0.46, 0.49, 0.53) : base;
    vec3 strata = rock * (0.83 + 0.25 * band - 0.32 * seam + 0.31 * bedTone + 0.21 * (g - 0.5));
    if (t == 18) {
      float drift = smoothstep(0.37, 0.53, n1 * 0.6 + n2 * 0.25 + n3 * 0.15 - slope * 0.23);
      col = mix(strata, mix(vec3(0.74, 0.81, 0.88), vec3(0.96, 0.97, 1.0), g), drift);
    } else {
      crack(col, vnoise(q * 0.082 + 15.0) * 0.72 + n2 * 0.18 + n3 * 0.10, 0.012, 0.24);
      if (t != 10) { pebble(col, q, 9.0, 3.0, 0.40, base * 1.02); if (n1 * 0.6 + n2 * 0.4 < 0.33) col = mix(col, uTB[4], 0.30); }
      col = mix(col, strata, slope);
    }
    matOut = 12.0;
  } else if (t == 21) {                        // arnavut kaldırımı: şaşırtmalı sıralar, her taşın kendi tonu, üstü aydınlık altı gölgeli
    float row = floor(q.y / 4.0), x = q.x / 5.2 + 0.5 * mod(row, 2.0) + hash12(vec2(row, 4.0)) * 0.3; vec2 c = vec2(fract(x) * 5.2, fract(q.y / 4.0) * 4.0); float h = hash12(vec2(floor(x), row));
    float jn = max(abs(c.x - 2.6) - 2.0, abs(c.y - 2.0) - 1.42), rd = length(max(abs(c - vec2(2.6, 2.0)) - vec2(1.4, 0.8), 0.0));
    col = jn > 0.0 || rd > 0.80 ? ramp(base, -0.30 + 0.08 * n3) : ramp(base, (h - 0.5) * 0.20 + (n1 - 0.5) * 0.14 + (c.y < 1.15 ? 0.09 : c.y > 2.85 ? -0.09 : 0.0));
  } else if (t == 22) {                        // kaldırım: büyük levhalar, ince derz, yer yer kırık
    float row = floor(q.y / 8.0), x = q.x / 12.0 + 0.5 * mod(row, 2.0); vec2 c = vec2(fract(x) * 12.0, fract(q.y / 8.0) * 8.0); float h = hash12(vec2(floor(x), row) + 9.0);
    col = ramp(base, (h - 0.5) * 0.13 + (n2 - 0.5) * 0.10 + (n1 - 0.5) * 0.08);
    if (h > 0.86) crack(col, n2 * 0.7 + n3 * 0.3, 0.022, 0.18);
    if (c.x < 0.7 || c.y < 0.7) col = ramp(base, -0.24); else if (c.y < 1.5 || c.x < 1.3) col = ramp(col, 0.10); else if (c.y > 7.3) col = ramp(col, -0.07);
    if (e < 0.20 && gOther != 5 && gOther != 6) { col = e < 0.045 ? ramp(base, -0.42) : ramp(base, e < 0.09 ? -0.12 : 0.15); if (fract((q.x + q.y) / 13.0) < 0.055) col = ramp(base, -0.22); }   // bordür
  } else if (t == 8) {                         // çamur: ıslak çukurlar parlar, kuruyan yeri çatlar
    float w = n1 * 0.62 + n2 * 0.26 + n3 * 0.12;
    col = ramp(base, w < 0.40 ? -0.18 : (n2 - 0.5) * 0.12 + (n3 - 0.5) * 0.14);
    if (w < 0.315) { col = mix(col, uWaterR[3], 0.30); if (vnoise(q * vec2(0.06, 0.34) + 6.0) > 0.72) col = mix(col, uWaterR[0], 0.22); }
    else if (w < 0.33) col = ramp(base, 0.10);
    else if (w > 0.60) crack(col, vnoise(q * 0.11 + 21.0) * 0.78 + n3 * 0.22, 0.013, 0.20);
    pebble(col, q, 16.0, 6.0, 0.3, base * 1.25);
  } else if (t == 15) {                        // köprü (2D'deki gibi): 4 piksellik tahta derzleri, kenarlarda koyu kiriş
    float ex = fract(p.x / 16.0);
    col = (ex < 0.07 || ex > 0.93) ? base * 0.55 : fract(p.z / 4.0) < 0.25 ? base * 0.7 : ramp(base, (hash12(vec2(floor(p.z / 4.0), floor(p.x / 16.0))) - 0.5) * 0.12);
    matOut = 9.0;
  } else if (t == 24) {                        // asfalt: koyu, düzgün; ince kum dokusu, yer yer yama
    col = ramp(base, (hash12(floor(p.xz)) - 0.5) * 0.06 - (hash12(floor(p.xz / 8.0) + 3.0) > 0.88 ? 0.05 : 0.0));
  } else if (t == 11) {                        // kar: rüzgârın bıraktığı hafif dalgalar, mavimsi çukurlar
    col = snowCol(q, b);
    pebble(col, q, 26.0, 6.0, 0.30, vec3(0.50, 0.49, 0.50));
    tuft(col, q, 23.0, 2.0, 0.28, vec3(0.62, 0.55, 0.38), vec3(0.45, 0.40, 0.30));
  }
  // sınır: su kıyısı ıslak ve koyu, çimenin dibinde ince gölge, karın kenarı mavi, kar serpintisi
  if (e < 0.75 && t != 15 && t != 19) {
    if (wet) {
      float w = e + (n2 - 0.5) * 0.22, k = t == 2 || t == 3 ? 0.62 : 0.34;
      if (w < k) col *= mix(w < k * 0.45 ? 0.74 : 0.84, 1.0, smoothstep(k * 0.7, k, w)) * vec3(0.98, 1.0, 1.03);
      if (t == 2 && abs(w - k - 0.06) < 0.035 && n3 > 0.42) col = mix(col, vec3(0.42, 0.38, 0.24), 0.55);   // dalganın bıraktığı yosun çizgisi
    } else if (t == 11) { if (e < 0.16) col = mix(col, vec3(0.70, 0.78, 0.90), e < 0.07 ? 0.75 : 0.4); }
    else if (gOther == 11) { if (e < 0.7 && vnoise(q * 0.55 + 4.0) > 0.70 + 0.34 * e) col = snowCol(q, b); else if (e < 0.10) col *= 0.84; }
    else if (leafy(t) != leafy(gOther) && t < 20 && gOther < 20) {
      if (leafy(t)) { if (e < 0.10) col = ramp(col, 0.10); }
      else if (e < 0.075) col *= 0.76; else if (e < 0.15) col *= 0.89;
    }
  }
  if (p.y > 0.0) {
    float side = dot(n.xz, vec2(-0.68, 0.73));
    col *= 1.0 + 0.30 * side + 0.13 * smoothstep(15.0, 145.0, p.y) - 0.55 * (1.0 - n.y);
  }
  return col;
}
// Mavi kanalda karo merkezinin su tonu. Tür ve kar için texelFetch
// kullanıldığından doğrusal süzme yalnızca su rengine uygulanır.
float waterTone(vec2 q){
  return textureLod(uTiles, (q / 16.0 - uTileRect.xy) / uTileRect.zw, 0.0).b;
}
/* Su yüzeyi: yavaş geniş dalgalar yüzeyi eğer; derinlik rengi bu eğimle kırılarak kıpırdar, tepeler gökyüzünü alır.
   Nehirde akıntı çizgileri kıyı boyunca akar, açık suda dalgalar kıyıya yürüyüp köpürür, sığda dipte ışık ağı oynar. */
float flowNoise(vec2 q, vec2 dir, float t){   // akışı bozmadan sürüklenen desen: iki evre dönüşümlü karışır
  float a = fract(t), b = fract(t + 0.5);
  float n1 = 0.0, n2 = 0.0;
  for (int i = 0; i < 4; i++) {   // akış yönünde uzayan örnekler: ince uzun çizgiler
    vec2 o = dir * (float(i) * 4.4);
    n1 += vnoise((q + o - dir * a * 52.0) * 0.25 + 3.1);
    n2 += vnoise((q + o - dir * b * 52.0) * 0.25 + 41.7);
  }
  return mix(n1, n2, abs(a * 2.0 - 1.0)) * 0.25;
}
vec3 waterCol(vec3 p, out float glint){
  vec2 q = floor(p.xz / uCell) * uCell;
  float b = bayer(p.xz / uCell), t = uTime;
  glint = 0.0;
  float tone = waterTone(q);
  vec2 g = vec2(waterTone(q + vec2(9.0, 0.0)) - waterTone(q - vec2(9.0, 0.0)), waterTone(q + vec2(0.0, 9.0)) - waterTone(q - vec2(0.0, 9.0)));
  float gl = length(g);
  vec2 deep = gl > 0.0015 ? g / gl : vec2(0.0);
  // iki karşılıklı yanı da kıyıysa nehirdir (akar), değilse deniz ya da göl (dalga kıyıya yürür)
  float ew = (1.0 - waterTone(q + vec2(165.0, 0.0))) * (1.0 - waterTone(q - vec2(165.0, 0.0)));
  float ns = (1.0 - waterTone(q + vec2(0.0, 165.0))) * (1.0 - waterTone(q - vec2(0.0, 165.0)));
  float open = 1.0 - smoothstep(0.20, 0.55, max(ew, ns));
  // geniş dalgalar: yükseklik ve eğimi (üç yön)
  float w0 = vnoise(q * 0.013 + 9.0) * 6.0;
  vec2 k1 = vec2(0.052, 0.021), k2 = vec2(-0.034, 0.061), k3 = vec2(0.094, -0.047);
  float p1 = dot(q, k1) + t * 0.95 + w0, p2 = dot(q, k2) + t * 0.78 - w0 * 0.7, p3 = dot(q, k3) - t * 1.45 + w0 * 1.6;
  float amp = 0.45 + 0.75 * open;
  vec2 dh = (k1 * cos(p1) * 1.5 + k2 * cos(p2) * 1.3 + k3 * cos(p3) * 0.75) * amp;
  // derinlik rengi: yüzeyin eğimi kadar kayan örnek (ışığın kırılması)
  float d = clamp(waterTone(q + dh * 62.0) + (vnoise(q * 0.06 + vec2(t * 0.05, -t * 0.03)) - 0.5) * 0.10 * smoothstep(0.02, 0.2, tone), 0.0, 1.0);
  float lv = d * 5.2 + (b - 0.5) * 0.9, shore = min(tone, gOther >= 0 && !isWater(gOther) ? gEdge * 0.26 : 1.0);
  int wi = int(clamp(lv, 0.0, 5.0));
  vec3 col = uWaterR[wi];
  // sığ: dipteki kum seçilir, üstünde güneşin ışık ağı kıvrılır
  if (d < 0.50) {
    float sh = 1.0 - d * 2.0;
    vec2 u = q * 0.085 + dh * 1.6;
    float c1 = vnoise(u + vec2(t * 0.22, t * 0.13)), c2 = vnoise(u * 1.7 + vec2(-t * 0.19, t * 0.25) + 7.3);
    float net = 1.0 - abs(c1 + c2 - 1.0) * 2.6;
    col = mix(col, vec3(0.80, 0.75, 0.55), 0.16 * sh * sh);
    if (net > 0.84 + 0.10 * b) col = mix(col, vec3(0.80, 0.95, 0.88), 0.46 * sh);
    else if (net < 0.18) col *= 1.0 - 0.07 * sh;
  }
  // dalganın gökyüzüne bakan yüzü açılır, öbür yüzü koyulaşır (iki basamak)
  float face = dot(dh, -uViewDir.xz) * 9.0 + (b - 0.5) * 0.22 + (vnoise(q * vec2(0.05, 0.16) + vec2(t * 0.25, 0.0)) - 0.5) * 0.9;
  if (face > 0.42) col = mix(col, uWaterR[0], face > 0.72 ? 0.40 : 0.22);
  else if (face < -0.46) col *= 0.93;
  // akıntı: kıyı boyunca süzülen ince çizgiler
  float river = (1.0 - open) * smoothstep(0.05, 0.16, tone);
  if (river > 0.02) {
    vec2 al = vec2(-deep.y, deep.x), ax = ew > ns ? vec2(0.0, 1.0) : vec2(1.0, 0.0);
    if (dot(al, ax) < 0.0) al = -al;
    al = normalize(mix(ax, al, smoothstep(0.004, 0.03, gl)) + 1e-4);
    float f = flowNoise(q, al, t * 0.42);
    if (f > 0.61) col = mix(col, vec3(0.80, 0.93, 0.91), (f > 0.68 ? 0.50 : 0.24) * river);
    else if (f < 0.39) col *= 1.0 - 0.08 * river;
  } else {
    float dash = vnoise(vec2(q.x * 0.07 - t * 0.5, q.y * 0.42 + sin(q.x * 0.03 + t * 0.4)));
    if (dash > 0.80 && d > 0.2) col = mix(col, uWaterR[0], 0.45);
  }
  // kıyıya yürüyen dalgalar: açık suda köpüklü sırtlar, her suda su çizgisinde yayılıp çekilen köpük
  float nz = vnoise(q * 0.045), fr = vnoise(q * 0.30 + vec2(t * 0.35, -t * 0.22));
  if (open > 0.3 && tone > 0.05 && tone < 0.40) {
    float ph = tone * 34.0 + t * 1.05 + nz * 5.0, cr = sin(ph), str = open * smoothstep(0.42, 0.10, tone);
    if (cr > 0.90 && fr > 0.42 - 0.16 * str) col = mix(col, vec3(0.93, 0.97, 0.95), 0.85 * str);
    else if (cr > 0.62) col = mix(col, uWaterR[0], 0.35 * str);
    else if (cr < -0.75) col *= 1.0 - 0.07 * str;
  }
  float swash = 0.5 + 0.5 * sin(t * 0.85 + nz * 7.0), edge = mix(0.012 + 0.010 * swash, 0.022 + 0.036 * swash, open);
  if (shore < edge) col = shore < edge * 0.45 || fr > 0.36 ? vec3(0.93, 0.96, 0.93) : mix(col, vec3(0.93, 0.96, 0.93), 0.45);
  else if (shore < edge + 0.05 * (1.0 - swash) && fr > 0.56) col = mix(col, vec3(0.93, 0.96, 0.93), 0.55);   // geride kalan köpük
  // güneş parıltısı: dalgaların üstünde yanıp sönen ince kıvılcımlar
  float sp = vnoise(q * vec2(0.55, 1.10) + vec2(t * 0.9, -t * 0.6)) * vnoise(q * vec2(0.42, 0.85) - vec2(t * 0.7, t * 0.5) + 13.0);
  if (sp > 0.64 && face > 0.10 && tone > 0.10) glint = 1.0;
  return col;
}
// desenli kumaş ve at donu. l: canlının dinlenme uzayı (x ileri, y yukarı, z sağ): desen hareketle kaymaz, uzakta sönüp titremez
vec3 pattern(float m, vec3 c, vec3 l, vec2 k){
  float s = floor(k.x * 255.0 + 0.5) * 0.24;   // ara değerleme titremesin
  if (m < 50.0) {
    vec2 uv = vec2(l.x + l.z, l.y) * (0.5 + 2.5 * k.y);
    float fw = max(fwidth(uv.x), fwidth(uv.y)), near = 1.0 - smoothstep(0.35, 0.9, fw), aa = clamp(fw, 0.02, 0.3);
    vec3 lite = mix(c, vec3(0.93, 0.88, 0.77), 0.78), dark = c * 0.36, two = k.x > 0.5 ? dark : lite;
    if (m == 40.0) { float q = abs(fract(uv.x) - 0.5); return mix(c, two, (1.0 - smoothstep(0.17 - aa, 0.17 + aa, q)) * mix(0.35, 1.0, near)); }                                      // çizgi
    if (m == 41.0) {                                                                                                                              // ekose
      vec2 q = abs(fract(uv * 0.62) - 0.5); vec2 b = 1.0 - smoothstep(vec2(0.15 - aa), vec2(0.15 + aa), q), t = 1.0 - smoothstep(vec2(0.0), vec2(0.03 + aa), abs(q - 0.34));
      return mix(c, mix(mix(c, two, 0.42 * (b.x + b.y)), k.x > 0.5 ? lite : dark, 0.4 * max(t.x, t.y)), mix(0.4, 1.0, near));
    }
    if (m == 42.0) { vec2 g = uv * 1.05; g.x += 0.5 * mod(floor(g.y), 2.0); float d = length(fract(g) - 0.5); return mix(c, two, (1.0 - smoothstep(0.2 - aa, 0.2 + aa, d)) * near); }   // benek
    if (m == 43.0) {                                                                                                                              // yatay renkli kuşaklar (serape)
      float y = uv.y * 0.8, r = hash12(vec2(floor(y), 3.0 + s)), f = fract(y); vec3 e = r < 0.22 ? vec3(0.80, 0.64, 0.30) : r < 0.40 ? vec3(0.16, 0.30, 0.34) : r < 0.55 ? vec3(0.88, 0.83, 0.70) : r < 0.66 ? vec3(0.20, 0.14, 0.12) : c;
      return f < 0.12 ? e * 0.72 : e;
    }
    if (m == 44.0) { vec2 q = step(0.5, fract(uv * 0.9)); return mix(c, two, 0.5 * (q.x + q.y) * mix(0.6, 1.0, near)); }                          // pötikare
    if (m == 45.0) { float q = abs(fract(uv.x * 1.3) - 0.5); return mix(c, lite, (1.0 - smoothstep(0.03, 0.05 + aa, q)) * 0.55 * near); }        // ince çizgi
    if (m == 46.0) {                                                                                                                              // çiçekli basma
      vec2 g = uv * 0.8; vec2 i = floor(g), q = fract(g) - 0.5 - (vec2(hash12(i + 7.0), hash12(i + 19.0)) - 0.5) * 0.4; float a = atan(q.y, q.x), d = length(q) * (1.0 + 0.28 * cos(a * 5.0));
      return mix(mix(c, two, (1.0 - smoothstep(0.17 - aa, 0.17 + aa, d)) * near), vec3(0.80, 0.55, 0.20), (1.0 - smoothstep(0.04, 0.07 + aa, d)) * near);
    }
    vec2 g = uv * vec2(1.0, 0.7); float q = abs(fract(g.x + abs(fract(g.y) - 0.5)) - 0.5); return mix(c, two, (1.0 - smoothstep(0.13 - aa, 0.13 + aa, q)) * mix(0.3, 0.9, near));  // zikzak
  }
  vec3 white = vec3(0.90, 0.87, 0.80); vec2 a = vec2(l.x * 0.17 + l.z * 0.07, l.y * 0.16 - l.z * 0.10) + s, b = vec2(l.x * 0.62 + l.z * 0.31, l.y * 0.6 - l.z * 0.27) + s * 1.7;
  float n = vnoise(a) * 0.74 + vnoise(a * 2.3 + 5.0) * 0.26, f = vnoise(b), g = vnoise(b * 2.1 + 9.0), aa = clamp(fwidth(n) * 1.5, 0.008, 0.08);
  if (m == 50.0) return mix(c, white, smoothstep(0.52 - 0.22 * k.y - aa, 0.52 - 0.22 * k.y + aa, n));                                          // alaca: iri beyaz yamalar
  if (m == 51.0) {                                                                                                                                // sağrısı örtülü, benekli
    float w = smoothstep(-1.5 - 5.0 * k.y, -4.5 - 5.0 * k.y, l.x + (n - 0.5) * 9.0) * smoothstep(11.0, 15.5, l.y); return mix(mix(c, white, w), c * 0.55, w * smoothstep(0.70, 0.75, g * 0.55 + f * 0.45));
  }
  if (m == 52.0) { float q = smoothstep(0.42, 0.66, g * 0.6 + f * 0.4) * smoothstep(9.0, 15.0, l.y); return mix(c, mix(c, white, 0.62), q); }   // bakla kırı: açık halkalar
  if (m == 53.0) { float q = hash12(floor(vec2(l.x * 6.0 + l.z * 4.0, l.y * 6.0))) * 0.4 + f * 0.6; return mix(c, white, 0.40 * smoothstep(0.34, 0.66, q) * smoothstep(8.0, 13.0, l.y) * (1.0 - smoothstep(13.0, 15.5, l.x))); }  // demirkır
  if (m == 54.0) {                                                                                                                                // kula: sırtta koyu çizgi, bacakta halkalar
    float d = (1.0 - smoothstep(0.35, 0.75, abs(l.z))) * smoothstep(24.0, 25.0, l.y) * (1.0 - smoothstep(5.0, 7.0, l.x)), r = step(0.55, sin(l.y * 3.1)) * (1.0 - smoothstep(10.0, 13.0, l.y)) * smoothstep(5.0, 7.0, l.y); return c * (1.0 - 0.58 * max(d, r * 0.7));
  }
  if (m == 55.0) return mix(white, c * 0.7, smoothstep(0.64, 0.69, g * 0.6 + f * 0.4));                                                           // çilli: beyaz üstünde koyu benek
  if (m == 56.0) { float w = smoothstep(17.5, 14.0, l.y + (n - 0.5) * 12.0 + (f - 0.5) * 3.0); return mix(c, white, w * smoothstep(2.0, 4.0, l.y)); }     // karnı ve bacakları ak
  return mix(c * 0.72, c, smoothstep(0.35, 0.65, n));                                                                                             // isli
}
void main(){
  int fl = int(vAux.z * 255.0 + 0.5);
  if (((fl & 64) != 0 || uHoleAll > 0.5) && uHoleR > 0.0) {
    // oyuncunun önündeki taç ve saçak: oyuncu çevresinde delik (kenarı titreşimli)
    float bb = bayer(gl_FragCoord.xy) - 0.5, dd = length(gl_FragCoord.xy - uHole.xy) / uHoleR + bb * 0.16;
    if (uWood.z > 0.0 && (fl & 2) == 0 && uHoleAll < 0.5) {
      // sık ormanda ağaçlar: çevrede geniş, düzensiz kıyılı bir açıklık; kesilen ağacın kütüğü yerinde kalır (çarpılan yer bellidir)
      if (vPos.y > uWood.w + dot(uWoodP.zw, vPos.xz - uWoodP.xy)) {
        float nz = vnoise(vPos.xz * 0.045) - 0.5;
        if (dd < 1.0 && gl_FragCoord.z < uHole.z) discard;
        if (length(gl_FragCoord.xy - uWood.xy) / uWood.z + nz * 0.62 + bb * 0.05 < 1.0) discard;
        for (int i = 0; i < 6; i++) {
          if (i >= uEyeN) break;
          if (gl_FragCoord.z < uEyes[i].z && length(gl_FragCoord.xy - uEyes[i].xy) / uEyes[i].w + nz * 0.45 + bb * 0.08 < 1.0) discard;
        }
      }
    } else if (dd < 1.0 && gl_FragCoord.z < uHole.z) discard;
  }
  vec3 n = normalize(vNor);
  if (!gl_FrontFacing) n = -n;
  float mat = floor(vCol.a * 255.0 + 0.5);
  vec3 alb = vCol.rgb; float oldMat = mat;
  if (uWood.z > 0.0 && mat == 0.0 && (fl & 66) == 64 && !gl_FrontFacing) alb = vec3(0.72, 0.56, 0.36);   // açıklıktaki kütüğün içi
  float glint = 0.0;
  vec3 ap = vPos;
  if ((mat >= 40.0 && mat < 58.0) || mat >= 100.0) { alb = pattern(mat < 60.0 ? mat : 40.0 + mod(mat, 10.0), alb, vAux.xyw, vPat); mat = mat < 50.0 ? 28.0 : mat < 60.0 ? 0.0 : mat < 110.0 ? 30.0 : 31.0; oldMat = mat; }
  if (mat == 4.0) {
    if (uPitR.x > 0.0) {
      vec2 r = vPos.xz - uPit.xy, l = vec2(uPit.z * r.x + uPit.w * r.y, uPit.z * r.y - uPit.w * r.x) / uPitR; l *= l;
      if (dot(l * l, vec2(1.0)) < 1.0) discard;
    }
    int tt = roadAt(vPos, tileJit(vPos));
    if (isWater(tt)) { alb = waterCol(vPos, glint); mat = 2.0; n = vec3(0.0, 1.0, 0.0); }
    else {
      alb = terrain(vPos, n, tt, mat);
      // Yağmurda toprak koyulaşır, yol çukurlarında gökyüzü yansır.
      if (uRain > 0.001 && (tt == 13 || tt == 12 || tt == 23)) {
        float wet = smoothstep(0.52, 0.76, vnoise(vPos.xz * 0.047) + 0.07 * vnoise(vPos.xz * 0.27));
        alb *= 1.0 - 0.22 * uRain;
        alb = mix(alb, vec3(0.52, 0.62, 0.71), wet * uRain * uRain * 0.39);
      }
      float sn = snowAt(vPos);
      if (sn > 0.0) {
        vec2 qq = floor(vPos.xz / uCell) * uCell;
        float b2 = bayer(vPos.xz / uCell), nn = vnoise(qq * 0.12 + 5.1);
        float k = step(0.25, sn + (nn - 0.5) * 0.35 + (b2 - 0.5) * 0.12);
        vec3 sc = snowCol(qq, b2);
        if (k > 0.5) { alb = sc; mat = 4.0; }
        else if (sn + (nn - 0.5) * 0.35 > 0.205 && b2 > 0.7) alb = mix(alb, sc, 0.5);   // karın kenarında serpinti
      }
    }
    // zemin izleri: oyunun kendi 2D zemin çizimi (izler, birikintiler, yanık, sudaki halkalar) dünyaya oturan dokudan
    if (uDecalRect.z > 0.0) {
      ivec2 dp = ivec2(floor(vPos.xz - uDecalRect.xy));
      if (dp.x >= 0 && dp.y >= 0 && float(dp.x) < uDecalRect.z && float(dp.y) < uDecalRect.w) {
        vec4 dc = texelFetch(uDecal, dp, 0);
        alb = alb * (1.0 - dc.a) + dc.rgb;   // renk saydamlığıyla çarpılmış gelir (decalUpload)
      }
    }
  } else if (mat == 36.0) {           // ray yatağı: kırma taş; kıyısı gürültüyle dağılır (renk kırmızısı: kenarda 0, ortada 1)
    vec2 q = floor(vPos.xz / uCell) * uCell; float nb = vnoise(q * 0.30 + 8.0), nf = vnoise(q * 0.07 + 2.0);
    if (vCol.r < 0.10 + 0.34 * nb) discard;
    alb = shade3(vec3(0.47, 0.42, 0.36), (nf - 0.5) * 0.24 + (nb - 0.5) * 0.16);
    pebble(alb, q, 3.0, 2.0, 0.80, vec3(0.55, 0.50, 0.44)); pebble(alb, q, 4.6, 7.0, 0.60, vec3(0.44, 0.41, 0.38));
    if (vCol.r < 0.22 + 0.34 * nb) alb = shade3(alb, -0.20);
    mat = 4.0;
  } else if (mat == 5.0) {            // yatay tahta (dış cephe)
    float r = fract(ap.y / 3.0);
    float seam = step(0.86, r);
    float tone = vnoise(vec2(floor(ap.y / 3.0) * 7.1, (ap.x + ap.z) * 0.08));
    alb = seam > 0.5 ? shade3(alb, -0.32) : (tone > 0.62 ? shade3(alb, 0.07) : tone < 0.3 ? shade3(alb, -0.08) : alb);
  } else if (mat == 6.0) {            // dikey tahta
    float u = abs(n.x) > abs(n.z) ? ap.z : ap.x;
    float r = fract(u / 3.4);
    float tone = vnoise(vec2(floor(u / 3.4) * 5.3, ap.y * 0.05));
    alb = step(0.88, r) > 0.5 ? shade3(alb, -0.3) : (tone > 0.6 ? shade3(alb, 0.06) : tone < 0.3 ? shade3(alb, -0.07) : alb);
  } else if (mat == 7.0) {            // çatı şindırası: sıralar eğim yönünde (düz çatıda da), derzler sıra boyunca
    bool zs = abs(n.z) >= abs(n.x);
    float along = zs ? ap.x : ap.z, down = zs ? ap.z : ap.x;
    float row = floor(down / 2.6);
    float u = along + mod(row, 2.0) * 1.6;
    float edge = step(0.82, fract(down / 2.6));
    float joint = step(0.9, fract(u / 3.2));
    float tone = hash12(vec2(floor(u / 3.2), row));
    alb = edge + joint > 0.5 ? shade3(alb, -0.3) : (tone > 0.75 ? shade3(alb, 0.08) : tone < 0.22 ? shade3(alb, -0.1) : alb);
  } else if (mat == 8.0) {            // kütük duvar
    float r = fract(ap.y / 3.6);
    float rr = abs(r - 0.5) * 2.0;
    alb = rr > 0.82 ? shade3(alb, -0.42) : rr > 0.6 ? shade3(alb, -0.12) : (r < 0.35 ? shade3(alb, 0.08) : alb);
  } else if (mat == 9.0) {            // döşeme tahtası (doğu-batı uzanır)
    float row = floor(ap.z / 3.0);
    float off = hash12(vec2(row, 3.0)) * 24.0;
    float seam = step(0.88, fract(ap.z / 3.0));
    float joint = step(0.965, fract((ap.x + off) / 24.0));
    float tone = hash12(vec2(row, floor((ap.x + off) / 24.0)));
    alb = seam + joint > 0.5 ? shade3(alb, -0.28) : (tone > 0.7 ? shade3(alb, 0.07) : tone < 0.25 ? shade3(alb, -0.07) : alb);
  } else if (mat == 10.0) {           // duvar kâğıdı: dikey şerit ve süs, altta lambri
    float u = abs(n.x) > abs(n.z) ? ap.z : ap.x;
    float s = fract(u / 5.0);
    float dots = step(0.5, fract(ap.y / 4.0)) * step(0.4, s) * step(s, 0.6);
    alb = s < 0.12 ? shade3(alb, -0.18) : (dots > 0.5 ? shade3(alb, 0.16) : alb);
    if (ap.y < 7.0) alb = shade3(vec3(0.29, 0.17, 0.1), ap.y > 6.2 ? 0.15 : 0.0);
  } else if (mat == 11.0) {           // cam: gündüz gök yansıması, gece (yanıyorsa) sıcak ışık
    float u = abs(n.x) > abs(n.z) ? ap.z : ap.x;
    float s = fract((u + ap.y) / 7.0);
    alb = mix(vec3(0.2, 0.27, 0.32), vec3(0.52, 0.63, 0.7), step(0.8, s));
    if (uNight > 0.5 && uWinLit > 0.5) { alb = vec3(1.0, 0.78, 0.42); mat = 3.0; }
  } else if (mat == 13.0) {           // kumaş
    float t = vnoise(ap.xz * 0.6 + ap.y * 0.3);
    alb = t > 0.7 ? shade3(alb, 0.06) : t < 0.25 ? shade3(alb, -0.06) : alb;
  } else if (mat == 14.0) {           // saç teli
    float t = sin((ap.y + (ap.x + ap.z) * 0.3) * 3.0 + vnoise(ap.xz * 2.0) * 3.0);
    alb = t > 0.6 ? shade3(alb, 0.12) : t < -0.6 ? shade3(alb, -0.15) : alb;
  } else if (mat == 15.0) {           // ateş: titrek, kendinden yanan
    float f = vnoise(vec2(ap.x * 0.8 + ap.z * 0.8, ap.y * 0.9 - uTime * 6.0));
    alb = f > 0.6 ? vec3(1.0, 0.86, 0.45) : f > 0.35 ? vec3(0.98, 0.55, 0.16) : vec3(0.8, 0.26, 0.08);
  } else if (mat == 12.0) {           // uçurum yüzü: yatay kaya katmanları, çatlaklar, üst kenarda ışık, dipte gölge
    float wv = vnoise(ap.xz * 0.08) * 1.5, lay = ap.y / 3.0 + wv;
    float tone = hash12(vec2(floor(lay), floor((ap.x + ap.z) / 9.0)));
    alb = tone > 0.7 ? shade3(alb, 0.08) : tone < 0.25 ? shade3(alb, -0.12) : alb;
    if (fract(lay) < 0.18) alb = shade3(alb, -0.22);
    if (hash12(floor(vec2(ap.x + ap.z, ap.y) / vec2(4.0, 2.0))) > 0.94) alb = shade3(alb, -0.3);
    alb = shade3(alb, clamp((ap.y - 10.0) / 5.0, 0.0, 1.0) * 0.12 - clamp((2.5 - ap.y) / 2.5, 0.0, 1.0) * 0.22);
  } else if (mat == 16.0) {           // taş
    float t = vnoise(ap.xz * 0.35 + ap.y * 0.35);
    float t2 = hash12(floor(ap.xz / 1.5) + floor(ap.y / 1.5));
    alb = t > 0.66 ? shade3(alb, 0.1) : t < 0.3 ? shade3(alb, -0.12) : alb;
    if (t2 > 0.93) alb = shade3(alb, -0.2);
  } else if (mat == 17.0) {           // karo döşeme (dama)
    vec2 c = floor(ap.xz / 4.0);
    alb = mod(c.x + c.y, 2.0) < 1.0 ? alb : shade3(alb, -0.42);
  } else if (mat == 18.0) {           // sıva: hafif lekeli
    float t = vnoise(ap.xz * 0.2 + ap.y * 0.25);
    alb = t > 0.72 ? shade3(alb, 0.05) : t < 0.22 ? shade3(alb, -0.06) : alb;
    if (ap.y < 5.5) alb = shade3(alb, -0.32);
  } else if (mat == 19.0) {           // tuğla
    float u = abs(n.x) > abs(n.z) ? ap.z : ap.x;
    float row = floor(ap.y / 3.0);
    float jn = step(0.82, fract(ap.y / 3.0)) + step(0.9, fract((u + mod(row, 2.0) * 3.0) / 6.0));
    alb = jn > 0.5 ? mix(alb, vec3(0.72, 0.66, 0.56), 0.55) : shade3(alb, (hash12(vec2(floor((u + mod(row, 2.0) * 3.0) / 6.0), row)) - 0.5) * 0.14);
  } else if (mat == 32.0) {           // kiremit: eğim yönünde yarım yuvarlak oluklar, sıraların alt kenarı dalgalı gölge
    bool zs = abs(n.z) >= abs(n.x);
    float along = zs ? ap.x : ap.z, down = zs ? ap.z : ap.x;
    float row = floor(down / 3.2), u = fract((along + mod(row, 2.0) * 1.4) / 2.8), v = fract(down / 3.2);
    float bump = sin(u * 3.14159);
    alb = shade3(alb, (bump - 0.55) * 0.32 + (hash12(vec2(floor((along + mod(row, 2.0) * 1.4) / 2.8), row)) - 0.5) * 0.1);
    if (v > 0.78 + 0.14 * bump) alb = shade3(alb, -0.32);
  } else if (mat == 33.0) {           // oluklu teneke: eğim yönünde sık oluklar, dikiş, hafif parlaklık
    bool zs = abs(n.z) >= abs(n.x);
    float along = zs ? ap.x : ap.z;
    float u = fract(along / 1.6), sheet = floor(along / 9.6);
    alb = shade3(alb, (sin(u * 6.28318) * 0.09) + (hash12(vec2(sheet, 7.0)) - 0.5) * 0.08);
    if (fract(along / 9.6) < 0.04) alb = shade3(alb, -0.25);
  } else if (mat == 20.0) {           // saman döşeme
    float t = sin(ap.x * 1.7 + vnoise(ap.xz * 0.5) * 6.0) * cos(ap.z * 1.3);
    alb = t > 0.5 ? shade3(alb, 0.1) : t < -0.5 ? shade3(alb, -0.12) : alb;
  }
  // İris, göz akı ve gözyaşı filmi göz küresinin yerel uzayında kalır.
  if (mat == 24.0) {
    vec2 eye = vec2(abs(vAux.w) - 0.90, vAux.y - 22.023);
    float r = length(eye);
    float aa = clamp(fwidth(r) * 0.65, 0.006, 0.12);
    vec3 iris = alb * (0.85 + 0.42 * (1.0 - smoothstep(-0.15, 0.13, eye.y)));
    iris *= 1.0 - 0.62 * smoothstep(0.13, 0.18, r);
    iris = mix(vec3(0.05, 0.033, 0.025), iris, smoothstep(0.085-aa, 0.085+aa, r));
    alb = mix(iris, vec3(0.78, 0.72, 0.63), smoothstep(0.188-aa, 0.188+aa, r));
    alb *= 1.0 - 0.40 * smoothstep(-0.065, 0.12, eye.y);
    float gleam = length(eye - vec2(sign(vAux.w)*0.046, 0.046));
    alb += 0.79 * (1.0 - smoothstep(0.017, 0.045, gleam));
  } else if (mat == 26.0 || mat == 27.0) {
    // Teller uzaklaştıkça sönerek titreşimi engeller.
    float a = atan(vAux.w, vAux.x);
    float strand = a * 153.0 + 11.0 * sin(4.0*a + vAux.y * 1.4) + 2.0*sin(a*19.0+vAux.y);
    float detail = 1.0 - smoothstep(1.0, 3.0, fwidth(strand));
    alb *= 1.0 + 0.077 * sin(strand) * detail + 0.08 * sin(a*21.0 + vAux.y);
  }
  // Doku örnekleri model uzayında kalır, yürüyüşte kumaş üzerinden kaymaz.
  if (mat == 28.0 || mat == 30.0 || mat == 31.0) {
    vec2 uv = vec2(vAux.x + vAux.w, vAux.y);
    float twill = sin(dot(uv, vec2(34.0, 31.0)));
    float fade = 1.0 - smoothstep(0.025, 0.09, fwidth(uv.y));
    alb *= 0.97 + 0.06 * vnoise(uv * 2.8) + 0.022 * twill * fade;
  }
  // Islak yüzeyde koyulaşma ve dalgalanan ince su çizgisi.
  if (mat != 2.0 && mat != 4.0 && vPos.y >= 0.0 && vPos.y < 2.0 && isWater(tileAt(vPos.xz))) {
    float line = 0.3 + 0.16 * sin(dot(vPos.xz, vec2(0.7, 0.52)) + uTime * 4.0);
    alb *= mix(0.68, 1.0, smoothstep(line, 2.0, vPos.y));
    alb = mix(alb, uWaterR[0], 0.64 * (1.0 - smoothstep(line, line + 0.34, vPos.y)));
  }
  // yanan bina: yanık tutuştuğu noktadan yayılır. Kenarı sararır ve kor hâlinde ilerler, arkası timsah derisi gibi çatlayan
  // kömürdür; çatı hasarla delinir, deliğin ağzı kordur. Alev sönünce korlar kararır (uBurnK.z)
  if (uBurn.w > 0.0) {
    bool tiny = uBurnS > 1.2; float bS = tiny ? uBurnS : 1.0; vec3 bp = tiny ? (vPos - uBurn.xyz) * bS : vPos;
    vec2 bq = bp.xz + bp.y * vec2(0.62, -0.78);
    float b1 = vnoise(bq * 0.062 + uBurnK.w), b2 = vnoise(bq * 0.31 + uBurnK.w * 3.0), b3 = vnoise(bq * 0.94 - uBurnK.w);
    float c = (uBurn.w - length((vPos - uBurn.xyz) * vec3(1.0, 0.8, 0.9))) * bS - (b1 - 0.5) * 46.0 - (b2 - 0.5) * 13.0;
    if (tiny && (mat == 1.0 || oldMat == 1.0) && c > 7.0 + b3 * 34.0) discard;   // yaprak yanıp gider
    float hole = -1.0;
    if ((fl & 4) != 0 && (mat == 7.0 || mat == 32.0 || mat == 33.0)) {
      hole = min((c - 20.0) * 0.022, (uBurnK.y - 0.30) * 0.68) - (b1 * 0.62 + b2 * 0.30 + b3 * 0.08) * 0.92 + 0.10;
      if (hole > 0.0) discard;
    }
    float ch = smoothstep(-1.0, 15.0, c), hot = uBurnK.x; if (mat == 16.0 || mat == 19.0) ch *= 0.62;   // taş ve tuğla yalnız islenir
    if (uBurnK.w < 0.0) ch *= 0.55;
    alb = mix(alb, alb * vec3(0.52, 0.40, 0.29), smoothstep(-16.0, 0.0, c) * (1.0 - ch));
    float crk = abs(b2 - 0.5) * 2.0 + abs(b3 - 0.5) * 0.9;
    vec3 coal = vec3(0.105, 0.088, 0.077) * (0.62 + 0.85 * b3) + vec3(0.13, 0.122, 0.115) * smoothstep(0.62, 0.88, b1) * smoothstep(0.42, 0.7, b3) * smoothstep(24.0, 80.0, c);
    if (crk < 0.16) coal *= 0.45;
    alb = mix(alb, coal, ch * 0.95);
    float pulse = 0.62 + 0.38 * sin(uTime * 2.3 + b1 * 31.0 + b2 * 9.0), live = max(hot, uBurnK.z);
    float gl = hot * exp(-(c - 3.0) * (c - 3.0) / 26.0) * (0.55 + 0.9 * b3)
             + live * ch * smoothstep(0.30, 0.06, crk) * pulse * (0.35 + 0.65 * exp(-max(c, 0.0) * 0.014))
             + live * smoothstep(-0.10, -0.012, hole) * (0.7 + 0.5 * b3);
    bool pane = (fl & 2) != 0 && (oldMat == 11.0);
    if (pane && c > 0.0) {   // cam: arkasında alev oynar, sönünce kara boşluk
      float fl1 = vnoise(vec2(vPos.x * 0.32 + vPos.z * 0.32, vPos.y * 0.22 - uTime * 2.6)), k = smoothstep(0.0, 10.0, c) * live;
      alb = mix(vec3(0.05, 0.043, 0.04), fl1 > 0.62 ? vec3(1.0, 0.80, 0.36) : fl1 > 0.36 ? vec3(0.98, 0.50, 0.13) : vec3(0.66, 0.20, 0.06), k); mat = k > 0.25 ? 15.0 : 4.0;
    } else if (gl > 0.46) { alb = gl > 0.95 ? vec3(1.0, 0.76, 0.32) : gl > 0.68 ? vec3(0.99, 0.47, 0.12) : vec3(0.70, 0.19, 0.055); mat = 15.0; }
    else alb += vec3(0.42, 0.115, 0.022) * gl;
  }
  float sun = max(dot(n, uSunDir), 0.0);
  if (mat == 1.0) sun = clamp(dot(n, uSunDir) * 0.55 + 0.45, 0.0, 1.0);
  float visibility = shadowVis();
  if (mat == 33.0) alb += vec3(1.0, 0.97, 0.9) * 0.05 * pow(max(dot(n, normalize(uViewDir + uSunDir)), 0.0), 18.0) * visibility;   // teneke hafif parlar
  else if (mat == 34.0 || mat == 35.0) {   // vernikli boya ve pirinç: gökyüzü yansıması yüzeyin kavisinde kayar
    vec3 v = normalize(uViewDir), R = reflect(-v, n), h = normalize(v + uSunDir);
    float up = R.y, spec = pow(max(dot(n, h), 0.0), mat == 34.0 ? 70.0 : 34.0) * visibility;
    vec3 sky = mix(vec3(0.62, 0.72, 0.84), vec3(0.90, 0.92, 0.90), smoothstep(0.75, 0.05, up)) * (uNight > 0.5 ? 0.35 : 1.0);
    if (mat == 34.0) {
      float band = smoothstep(0.02, 0.10, up) * (0.07 + 0.22 * smoothstep(0.50, 0.10, up)) + 0.07 * smoothstep(0.60, 0.95, up);
      alb = mix(alb, sky, band) + vec3(1.0, 0.95, 0.85) * spec * 0.30;
    } else {
      float band = smoothstep(-0.15, 0.05, up) * smoothstep(0.75, 0.25, up);
      alb = mix(alb * 0.62, alb * 1.22 + sky * 0.14, band) + vec3(1.0, 0.88, 0.62) * spec * 0.8;
    }
  }
  else if (mat >= 23.0 && mat < 32.0) {
    vec3 h = normalize(uViewDir + uSunDir);
    float gloss = max(dot(n, h), 0.0);
    float spec = mat == 24.0 ? 0.95 * pow(gloss, 115.0) : mat == 29.0 ? 0.14 * pow(gloss, 24.0) :
      mat >= 28.0 ? 0.025 * pow(gloss, 8.0) : mat >= 26.0 ? 0.085 * pow(gloss, 16.0) : 0.065 * pow(gloss, 25.0);
    alb += vec3(1.0, 0.94, 0.82) * spec * visibility;
    sun = clamp((dot(n, uSunDir) + 0.19) / 1.19, 0.0, 1.0);
  }
  sun *= visibility;
  bool indoor = vPos.y < uInH && ((vPos.x > uInRect.x && vPos.x < uInRect.z && vPos.z > uInRect.y && vPos.z < uInRect.w) ||
    (vPos.x > uInRect2.x && vPos.x < uInRect2.z && vPos.z > uInRect2.y && vPos.z < uInRect2.w));   // ikincisi: arka ofis
  // rüzgârla kayan bulut gölgeleri: dünyaya oturan desen (güneşe göre kayık), zemine, çatıya ve canlılara düşer
  if (uCloud.z > 0.0 && !indoor) {
    vec2 q = (vPos.xz - uCloud.xy - uSunDir.xz / max(uSunDir.y, 0.25) * vPos.y) / 300.0;
    float cn = vnoise(q * 1.3) * 0.55 + vnoise(q * 2.9 + 5.1) * 0.3 + vnoise(q * 6.1 + 9.7) * 0.15;
    float th = 0.69 - uCloud.w * 0.2;
    float c = smoothstep(th - 0.025, th + 0.025, cn);
    sun *= 1.0 - c * uCloud.z * (mat == 2.0 ? 0.45 : 1.0);
  }
  oAlb = vec4(alb, mat / 255.0);
  oNor = vec4(n * 0.5 + 0.5, indoor ? sun * 0.49 : 0.51 + sun * 0.49);
  if (glint > 0.5) oAlb.a = 21.0 / 255.0;
  if ((fl & 16) != 0) oAlb.a = 22.0 / 255.0;
}`;

  const VS_FULL = `#version 300 es
const vec2 P[3] = vec2[3](vec2(-1,-1), vec2(3,-1), vec2(-1,3));
void main(){ gl_Position = vec4(P[gl_VertexID], 0.0, 1.0); }`;

  // Dünya koordinatlarına sabit ışık ızgarası. Her hücre yalnızca kendisine
  // ulaşan ışıkları tutar. Hedef aşılırsa ışık elemek yerine hücreyi dörde böl.
  const LIGHT_CELL = 96, LIGHT_WIDTH = 256;
  function reaches(L, x, z, size) {
    const dx = Math.max(x - L.p[0], L.p[0] - x - size, 0);
    const dz = Math.max(z - L.p[2], L.p[2] - z - size, 0);
    return dx * dx + dz * dz <= L.r * L.r;
  }
  class LightGrid {
    constructor() {
      this.bins = [];
      this.data = new Float32Array(LIGHT_WIDTH * 4);
      this.x = this.z = this.cols = this.rows = this.used = 0;
    }
    reserve(n) {
      if (n * 4 <= this.data.length) return;
      let size = this.data.length;
      while (size < n * 4) size *= 2;
      const data = new Float32Array(size);
      data.set(this.data);
      this.data = data;
    }
    // RGBA32F: başlık (ilk kayıt, adet), ardından ışık başına üç piksel: (xyz, yarıçap), (rgb, şiddet) ve
    // (yön xyz, koninin kosinüsü). Şiddet eksi ise ışık konidir (araç farı; dir, cone). Adet -1 ise dört alt başlık var.
    write(index, bin, x, z, size) {
      this.reserve(this.used + bin.length * 3);
      const a = this.data;
      a[index * 4] = this.used;
      for (const L of bin) {
        if (size && !reaches(L, x, z, size)) continue;
        const i = this.used * 4;
        a[i] = L.p[0]; a[i+1] = L.p[1]; a[i+2] = L.p[2]; a[i+3] = L.r;
        a[i+4] = L.c[0]; a[i+5] = L.c[1]; a[i+6] = L.c[2]; a[i+7] = L.dir ? -L.k : L.k;
        if (L.dir) { a[i+8] = L.dir[0]; a[i+9] = L.dir[1]; a[i+10] = L.dir[2]; a[i+11] = L.cone; }
        this.used += 3;
      }
      a[index * 4 + 1] = (this.used - a[index * 4]) / 3;
    }
    build(lights, target = 16) {
      if (!lights.length) {
        this.cols = this.rows = this.used = 0;
        return;
      }
      const s = LIGHT_CELL;
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (const L of lights) {
        x0 = Math.min(x0, L.p[0] - L.r); z0 = Math.min(z0, L.p[2] - L.r);
        x1 = Math.max(x1, L.p[0] + L.r); z1 = Math.max(z1, L.p[2] + L.r);
      }
      this.x = Math.floor(x0 / s); this.z = Math.floor(z0 / s);
      this.cols = Math.floor(x1 / s) - this.x + 1;
      this.rows = Math.floor(z1 / s) - this.z + 1;
      const n = this.used = this.cols * this.rows;
      this.reserve(n);
      while (this.bins.length < n) this.bins.push([]);
      for (let i = 0; i < n; i++) this.bins[i].length = 0;
      for (const L of lights) {
        const xmax = Math.floor((L.p[0] + L.r) / s), zmax = Math.floor((L.p[2] + L.r) / s);
        for (let z = Math.floor((L.p[2] - L.r) / s); z <= zmax; z++)
          for (let x = Math.floor((L.p[0] - L.r) / s); x <= xmax; x++)
            if (reaches(L, x*s, z*s, s)) this.bins[(z - this.z) * this.cols + x - this.x].push(L);
      }
      for (let i = 0; i < n; i++) {
        const bin = this.bins[i];
        if (bin.length <= target) {
          this.write(i, bin);
          continue;
        }
        const sub = this.used, h = s / 2;
        this.used += 4;
        this.data[4*i] = sub;
        this.data[4*i+1] = -1;
        const x = (this.x + i % this.cols) * s, z = (this.z + Math.floor(i / this.cols)) * s;
        for (let j = 0; j < 4; j++) this.write(sub+j, bin, x + (j%2)*h, z + (j>>1)*h, h);
      }
    }
  }

  const FS_COMP = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uAlb, uNor;
uniform highp sampler2D uDep;
uniform mat4 uInvVP;
uniform vec2 uRes;
uniform float uNear, uFar, uTime, uNightMul, uOutline, uPx;
uniform float uSoft;        // yumuşatma (0 kapalı, 0,5 hafif, 1 güçlü): tonlar arası geçiş, titreşim, dış hat
uniform ivec2 uPixOff;      // kameranın piksele oturmuş kayması (mod 4): ton titreşimi yüzeyle birlikte kayar, ekrana yapışmaz
uniform vec3 uSunCol, uSky, uGround, uBg;
uniform float uSunK, uAmbK;
uniform vec4 uCel;          // mahzen (js/ruins.js): yapının dikdörtgeni (x0, z0, x1, z1); uCelOn > 0,5 iken dışı karanlık
uniform float uCelOn;
uniform highp sampler2D uLightData;
uniform ivec4 uGrid;       // ilk hücre (x,z), sütun ve satır sayısı
vec4 lightData(int i){
  return texelFetch(uLightData, ivec2(i % ${LIGHT_WIDTH}, i / ${LIGHT_WIDTH}), 0);
}
ivec2 cellLights(vec2 pos){
  if (uGrid.z == 0) return ivec2(0);
  vec2 cell = pos / ${LIGHT_CELL}.0;
  ivec2 q = ivec2(floor(cell)) - uGrid.xy;
  if (any(lessThan(q, ivec2(0))) || any(greaterThanEqual(q, uGrid.zw))) return ivec2(0);
  ivec2 h = ivec2(lightData(q.y * uGrid.z + q.x).xy);
  if (h.y < 0) {
    ivec2 sub = ivec2(fract(cell) * 2.0);
    h = ivec2(lightData(h.x + sub.x + 2*sub.y).xy);
  }
  return h;
}
out vec4 o;
const vec3 SHD = vec3(46.0, 36.0, 66.0) / 255.0, HIL = vec3(255.0, 244.0, 210.0) / 255.0, INK = vec3(16.0, 10.0, 8.0) / 255.0;
const float BAY[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
float lum(vec3 c){ return dot(c, vec3(0.3, 0.59, 0.11)); }
// oyunun toneTo'su (js/hybrid.js): 0 en koyu, 2 kendisi, 4 en açık; ink > 0 ise mürekkep karışır
vec3 toneTo(vec3 c, int k, float ink){
  float l = lum(c);
  if (k < 2) {
    float t = k == 1 ? 0.16 : 0.42;
    vec3 r = mix(c, SHD, t);
    float l2 = lum(r), lim = l * (k == 1 ? 0.93 : 0.8);
    if (l2 > lim) r *= l2 > 0.0 ? lim / l2 : 0.0;
    c = r;
  } else if (k > 2) {
    float t = (k == 3 ? 0.2 : 0.42) * (0.55 + 0.45 * min(1.0, l * 1.6));
    c = mix(c, HIL, t);
  }
  return mix(c, INK, ink);
}
int matAt(ivec2 p){ return int(texelFetch(uAlb, p, 0).a * 255.0 + 0.5); }
vec3 worldAt(ivec2 p, float dz){
  vec2 ndc = (vec2(p) + 0.5) / uRes * 2.0 - 1.0;
  vec4 w = uInvVP * vec4(ndc, dz * 2.0 - 1.0, 1.0);
  return w.xyz / w.w;
}
void lightAt(ivec2 p, out float L, out vec3 tint, out float lampAmt){
  vec4 N = texelFetch(uNor, p, 0);
  vec3 n = normalize(N.rgb * 2.0 - 1.0);
  bool indoor = N.a < 0.5;
  float sun = indoor ? N.a / 0.49 : (N.a - 0.51) / 0.49;
  float dz = texelFetch(uDep, p, 0).r;
  vec3 wp = worldAt(p, dz);
  float hemi = n.y * 0.5 + 0.5;
  float amb = uAmbK * (0.35 + 0.65 * hemi) * (indoor ? 0.55 : 1.0);
  if (uCelOn > 0.5) { sun = 0.0; amb *= uCelOn > 0.9 ? 0.07 : 0.5; }   // 0,7: aydınlatılmış bodrum (otelin banyoları)
     // mahzende güneş yok, ortam ışığı çok az: fener ve kapaktan sızan ışık
  vec3 E = mix(uGround, uSky, hemi) * amb + uSunCol * sun * uSunK;
  float Ln = amb + sun * uSunK;
  float Ll = 0.0; vec3 El = vec3(0.0);
  ivec2 list = cellLights(wp.xz);
  for (int i = 0; i < list.y; i++) {
    int at = list.x + 3*i;
    vec4 lp = lightData(at);
    vec3 d = lp.xyz - wp;
    float dist = length(d);
    float a = clamp(1.0 - dist / lp.w, 0.0, 1.0);
    if (a <= 0.0) continue;
    a *= a;
    float ndl = max(dot(n, d / max(dist, 0.001)), 0.0) * 0.75 + 0.25;
    vec4 lc = lightData(at + 1);
    if (lc.a < 0.0) {   // koni: yanlara doğru yumuşar, uzakta zayıflar
      vec4 ld = lightData(at + 2);
      float cd = dot(-d / max(dist, 0.001), ld.xyz);
      lc.a *= -smoothstep(ld.w, ld.w + (1.0 - ld.w) * 0.62, cd) * smoothstep(6.0, 78.0, dist);
      if (lc.a <= 0.0) continue;
    }
    float v = a * ndl * lc.a;
    Ll += v; El += lc.rgb * v;
  }
  L = Ln + Ll;
  vec3 Et = E + El;
  float le = max(lum(Et), 0.001);
  tint = mix(vec3(1.0), Et / le, 0.55);
  lampAmt = clamp(Ll * 1.6, 0.0, 1.0);
}
vec3 shade(ivec2 p, int mat, vec3 alb, int kf, float ink){
  float L; vec3 tint; float lamp;
  lightAt(p, L, tint, lamp);
  if (mat == 3 || mat == 15) return kf >= 0 ? toneTo(alb, 1, 0.2) : alb;   // kendinden yanan
  if (mat == 21) return vec3(1.0, 0.98, 0.9);                               // su pırıltısı
  // Yüzde ışığı basamaklara yuvarlama. Çukur ve çıkıntılar yön değiştirirken
  // sürekli bir ton geçişi ve az miktarda sıcak yansıma alır.
  // mahzen: ışıktan uzak yer kararır (ton basamağının en koyusu bile seçilmesin), fenerin çevresi aydınlık
  float cel = uCelOn > 0.9 ? mix(0.12, 1.0, clamp(L * 2.4, 0.0, 1.0)) : 1.0;
  if (mat >= 23 && mat < 32 && kf < 0) {   // canlıların yumuşak gölgelemesi (32 ve sonrası yapı malzemesi)
    float f = clamp(L, 0.0, 1.25);
    vec3 c = alb * (vec3(0.57, 0.51, 0.49) + vec3(0.72, 0.79, 0.81) * f);
    return mix(c, INK, ink) * tint * mix(uNightMul, 1.0, lamp) * cel;
  }
  ivec2 bp = (p + uPixOff) & 3;
  float bay = (BAY[bp.y * 4 + bp.x] + 0.5) / 16.0;
  float Ld = L + (bay - 0.5) * 0.05 * (1.0 - uSoft * 0.85);   // yumuşatmada titreşim deseni silikleşir
  int k = kf >= 0 ? kf : (Ld < 0.12 ? 0 : Ld < 0.36 ? 1 : Ld < 0.72 ? 2 : Ld < 0.88 ? 3 : 4);
  vec3 c = toneTo(alb, k, ink);
  // yumuşatma: ton sınırının iki yanında komşu tonlar yumuşakça karışır (basamak keskin bir çizgi olmaz)
  if (kf < 0 && uSoft > 0.0) {
    const float TH[4] = float[4](0.12, 0.36, 0.72, 0.88);
    float hw = uSoft * 0.075;
    for (int i = 0; i < 4; i++) {
      float d = Ld - TH[i];
      if (abs(d) < hw) { c = mix(toneTo(alb, i, ink), toneTo(alb, i + 1, ink), smoothstep(-hw, hw, d)); break; }
    }
  }
  return c * tint * mix(uNightMul, 1.0, lamp) * cel;
}
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy);
  ivec2 hi = ivec2(uRes) - 1;
  float dz = texelFetch(uDep, p, 0).r;
  vec4 A = texelFetch(uAlb, p, 0);
  int mat = int(A.a * 255.0 + 0.5);
  bool bg = dz >= 1.0;
  float d0 = uNear + dz * (uFar - uNear);
  // mahzen: yapının dışı (ve gök) zifiri karanlık; kenar sayılmaz (yumuşatma geçmez)
  if (uCelOn > 0.5) {
    vec3 wq = worldAt(p, dz);
    if (bg || wq.x < uCel.x || wq.x > uCel.z || wq.z < uCel.y || wq.z > uCel.w) { o = vec4(0.012, 0.01, 0.009, 0.0); return; }
  }
  bool tp = mat == 4 || mat == 12;
  float best = 1e9; ivec2 bq = p; bool inner = false;
  float dm = 0.0;   // dört komşuyla en büyük derinlik farkı: geometri kenarı (yumuşatmada kenar yumuşatma bunu okur)
  ivec2 off[4] = ivec2[4](ivec2(1, 0), ivec2(-1, 0), ivec2(0, 1), ivec2(0, -1));
  if (uOutline > 0.5) {
    for (int i = 0; i < 4; i++) {
      ivec2 q = clamp(p + off[i], ivec2(0), hi), r = clamp(p - off[i], ivec2(0), hi);
      float dqr = texelFetch(uDep, q, 0).r;
      dm = max(dm, abs(dqr - dz));
      if (dqr >= 1.0) continue;
      float dq = uNear + dqr * (uFar - uNear);
      int mq = matAt(q);
      bool tq = mq == 4 || mq == 12;
      if (mq == 2 || mq == 21 || mq == 22 || (mq >= 23 && mq < 32 && mat >= 23 && mat < 32)) continue;
      if (bg) { if (!tq && dq < best) { best = dq; bq = q; } continue; }
      float dr = uNear + texelFetch(uDep, r, 0).r * (uFar - uNear);
      float second = (dq - d0) - (d0 - dr);          // düzlemde ~0: eğimli yüzey çizgi almaz
      float thr = ((tq && tp) ? 9.0 : 3.2) * uPx;
      if (dq < d0 - thr && second < -thr && dq < best) { best = dq; bq = q; }
      if (!tp && !tq && mat != 2 && mat != 21 && dq > d0 + 1.6 * uPx && second > 1.6 * uPx && dq < d0 + thr) inner = true;
    }
  } else if (uSoft > 0.0) {
    for (int i = 0; i < 4; i++) dm = max(dm, abs(texelFetch(uDep, clamp(p + off[i], ivec2(0), hi), 0).r - dz));
  }
  // saydamlık: yumuşatmada kenar bayrağı (2,5 birimlik derinlik sıçraması: gövdenin dış çizgisi, çatı ve duvar kenarı)
  float ea = uSoft > 0.0 ? (dm * (uFar - uNear) >= 2.5 ? 1.0 : 0.0) : 1.0;
  if (best < 1e8) {
    vec4 Aq = texelFetch(uAlb, bq, 0);
    int mq = int(Aq.a * 255.0 + 0.5);
    // dış hat: yumuşatmada daha açık tonda ve daha az mürekkeple (çizgi kalır, sertliği azalır)
    o = vec4(shade(bq, mq, Aq.rgb, uSoft > 0.75 ? 1 : 0, 0.55 - 0.22 * uSoft), ea);
    return;
  }
  if (bg) { o = vec4(uBg, ea); return; }
  if (mat == 22) { o = vec4(shade(p, 0, A.rgb, 1, 0.0), ea); return; }
  if (inner) { o = vec4(shade(p, mat, A.rgb, uSoft > 0.75 ? 1 : 0, 0.35 - 0.17 * uSoft), ea); return; }
  o = vec4(shade(p, mat, A.rgb, -1, 0.0), ea);
}`;

  /* tanecikler (js/physics3d.js ve oyunun efektleri): kameraya dönük kareler, sahnenin derinliğine göre sınanır; toz ve
     duman değdiği yüzeyde yumuşar. Biçim: 0 bulut, 1 parça, 2 parıltı, 3 çizgi, 4 yerde halka, 5 damla, 6 far huzmesi */
  const VS_BIT = `#version 300 es
layout(location=0) in vec4 aP; layout(location=1) in vec4 aC; layout(location=2) in vec4 aB; layout(location=3) in vec4 aE;
uniform mat4 uVP; uniform vec3 uR, uU, uTint;
out vec2 vU; out vec4 vC; flat out vec4 vE; flat out float vP;
void main(){
  vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  vec3 p = aP.xyz; float s = aP.w; int k = int(aB.w + 0.5);
  if (k == 4 || k == 9) p += vec3(q.x, 0.0, q.y) * s;
  else if (k == 6) {   // huzme: uçta genişler
    vec3 b = aB.xyz; vec3 sd = normalize(vec3(-b.z, 0.0, b.x));
    p += b * (q.y * 0.5 + 0.5) + sd * q.x * mix(s * 0.35, s, q.y * 0.5 + 0.5);
  } else if (k == 7) p += vec3(aE.x, 0.0, aE.y) * q.x * s + aB.xyz * q.y;   // cam levha: yanı aE.xy yönünde
  else if (dot(aB.xyz, aB.xyz) > 0.01) {
    vec2 d = vec2(dot(aB.xyz, uR), dot(aB.xyz, uU)); float L = length(d); d = L > 0.001 ? d / L : vec2(0.0, 1.0);
    p += aB.xyz * (q.y * 0.5 + 0.5) + (uR * d.x + uU * d.y) * s * q.y + (uR * -d.y + uU * d.x) * s * q.x;
  } else p += (uR * q.x + uU * q.y) * s;
  vU = q; vE = vec4(float(k), aE.xyz); vP = aE.w;
  vC = vec4(aC.rgb * (aE.z > 0.5 && k != 7 ? vec3(1.0) : uTint), aC.a);
  gl_Position = uVP * vec4(p, 1.0);
}`;
  const FS_BIT = `#version 300 es
precision highp float;
uniform highp sampler2D uDep; uniform float uFar; uniform vec3 uL;
in vec2 vU; in vec4 vC; flat in vec4 vE; flat in float vP;
out vec4 o;
float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
void main(){
  float dz = (texelFetch(uDep, ivec2(gl_FragCoord.xy), 0).r - gl_FragCoord.z) * uFar;
  if (dz < 0.0) discard;
  int k = int(vE.x + 0.5); float r = length(vU), a = vC.a, add = 0.0; vec3 c = vC.rgb;
  if (k == 0) {
    float n = n2(vU * 1.7 + vE.z * 7.0) * 0.65 + n2(vU * 3.9 - vE.z * 3.0) * 0.35;
    a *= smoothstep(1.0, 0.28, r + (n - 0.5) * 0.75);
    vec3 nn = normalize(vec3(vU + (n - 0.5) * 0.5, sqrt(max(0.0, 1.0 - r * r)) + 0.25));
    float l = dot(nn, uL) * 0.5 + 0.5;
    if (vE.w < 0.5) c *= 0.74 + 0.36 * (floor(l * 4.0 + n * 0.8) / 4.0);   // oyunun kademeli tonuna yakın, iki üç basamaklı gölge
    a *= clamp(dz / max(vE.y, 0.01), 0.0, 1.0);
  } else if (k == 1) { float t = vE.z * 9.0; vec2 q = mat2(cos(t), -sin(t), sin(t), cos(t)) * vU * 1.35; if (max(abs(q.x), abs(q.y)) > 1.0) discard; c *= 0.86 + 0.24 * step(0.0, q.y); }
  else if (k == 2) { a *= exp(-r * r * 3.6) * smoothstep(1.0, 0.7, r); if (vE.y > 10.0) a *= smoothstep(0.0, vE.y, dz); add = 1.0; }   // büyük parlama zeminde çizgiyle kesilmez
  else if (k == 3) { a *= smoothstep(1.0, 0.5, abs(vU.x)) * smoothstep(1.0, 0.2, vU.y); add = 0.7; }
  else if (k == 4) { float n = n2(vU * 5.0 + vE.z * 5.0), w = 0.09; a *= smoothstep(w, 0.0, abs(r - 0.86)) * (0.45 + 0.55 * smoothstep(0.3, 0.6, n)) + 0.35 * smoothstep(0.05, 0.0, abs(r - 0.60)) * step(0.45, n); }
  else if (k == 5) { if (r > 1.0) discard; a *= smoothstep(1.0, 0.75, r); c *= 0.82 + 0.35 * step(0.15, vU.y); }
  else if (k == 9) { a *= smoothstep(1.0, 0.55, r); add = 0.6; }   // yerde yumuşak leke
  else if (k == 8) { c *= 0.8 + 0.4 * step(0.0, vU.x); }   // kayış, ip
  else if (k == 10) {   // alev: yukarı akan gürültü gövdeyi yırtar, uçta birkaç dile ayrılır; üç dört tonlu (js/burning.js)
    float T = vP, sd = vE.z, t = vU.y * 0.5 + 0.5, x = vU.x + (n2(vec2(sd * 3.1, t * 1.5 - T * 1.3)) - 0.5) * 0.95 * t;
    float n = n2(vec2(x * 1.9 + sd * 7.3, t * 2.1 - T * 2.1)) * 0.58 + n2(vec2(x * 4.3 - sd, t * 4.4 - T * 3.7)) * 0.30 + n2(vec2(x * 9.0 + sd, t * 8.0 - T * 5.6)) * 0.12;
    float v = 1.02 - t * 1.12 - pow(abs(x), 1.9) * (0.62 + t * 0.7) + (n - 0.52) * (0.55 + 1.95 * t); v *= smoothstep(1.0, 0.86, abs(vU.x));
    v -= smoothstep(0.34, 0.0, t) * (0.12 + 1.25 * x * x + 1.1 * n) * 0.95;   // dibi düz bitmez
    if (v <= 0.03) discard;
    float q = v * (0.72 + 0.4 * vE.y) + (n - 0.5) * 0.45;
    c = q > 0.86 ? vec3(1.0, 0.93, 0.62) : q > 0.55 ? vec3(1.0, 0.71, 0.23) : q > 0.27 ? vec3(0.98, 0.43, 0.09) : vec3(0.72, 0.19, 0.055);
    a *= smoothstep(0.0, 0.10, v) * mix(0.97, 0.74, t) * clamp(dz * 0.8 + 0.25, 0.0, 1.0); add = 0.2;
  }
  else if (k == 7) {   // cam: ince mavi ton, bakış değiştikçe kayan parlak şeritler, kenarda ışık
    float g = vU.x * 0.9 + vU.y * 0.55 + vP, b = fract(g * 0.42);
    float st = smoothstep(0.0, 0.05, b) * smoothstep(0.34, 0.27, b) + 0.7 * smoothstep(0.42, 0.45, b) * smoothstep(0.52, 0.49, b);
    float ed = smoothstep(0.90, 0.99, max(abs(vU.x), abs(vU.y)));
    a *= 0.20 + 0.36 * st + 0.25 * ed; c = mix(c, vec3(1.0) * max(c.b, 0.3) * 1.15, 0.6 * st);
  }
  else { float t = vU.y * 0.5 + 0.5; a *= smoothstep(1.0, 0.0, abs(vU.x)) * (1.0 - t) * (1.0 - t) * smoothstep(0.0, 0.05, t) * clamp(dz / 6.0, 0.0, 1.0); add = 1.0; }
  if (a < 0.004) discard;
  a = min(a, 1.0);
  o = vec4(c * a, a * (1.0 - add));
}`;
  /* tanecik dizisi: tanecik başına 16 sayı (konum+boy, renk+saydamlık, kuyruk+biçim, yumuşaklık+tohum+kendi ışığı) */
  class BitBuffer {
    constructor(cap = 2200) { this.cap = cap; this.data = new Float32Array(cap * 16); this.n = 0; }
    add(n, x, y, z, s, r, g, b, a, bx, by, bz, k, soft, seed, glow) {
      if (n >= this.cap) return n;
      const D = this.data, i = n * 16;
      D[i] = x; D[i + 1] = y; D[i + 2] = z; D[i + 3] = s; D[i + 4] = r; D[i + 5] = g; D[i + 6] = b; D[i + 7] = a;
      D[i + 8] = bx; D[i + 9] = by; D[i + 10] = bz; D[i + 11] = k; D[i + 12] = soft; D[i + 13] = seed; D[i + 14] = glow; D[i + 15] = 0;
      return n + 1;
    }
  }

  /* kenar yumuşatma (FXAA): birleştirilmiş görüntünün parlaklık kenarları boyunca birkaç örnek karıştırılır. Yalnızca
     geometrinin kenarında (derinlikte sıçrama: gövdenin dış çizgisi, çatı ve duvar kenarı) çalışır; doku ayrıntısı
     (pencere, tahta, zemin) olduğu gibi keskin kalır, piksel görünümü bozulmaz. Kenar bayrağını birleştirme geçişi
     saydamlığa yazar (dış hat için zaten okuduğu dört komşu derinlikten): kenar olmayan piksel tek okumayla geçer.
     uAmt: karışımın gücü */
  const FS_FXAA = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uAmt;
uniform vec3 uMatA, uMatB;   // sinematikten dönüşte oyunun rengi filminkinden başlar (js/film.js devir): c * A + B
uniform vec4 uTone, uVig;   // telefon: ton (doygunluk, karşıtlık, parlaklık, açık) ve köşe karartması burada, sayfada değil
out vec4 o;
void put(vec3 c){
  if (uTone.w > 0.5) {
    c = mix(vec3(dot(c, vec3(0.213, 0.715, 0.072))), c, uTone.x); c = ((c - 0.5) * uTone.y + 0.5) * uTone.z;
    if (uVig.z > 0.0) c *= 1.0 - 0.5 * clamp((length((gl_FragCoord.xy - uVig.xy) * uVig.zw) - 0.55) / 0.45, 0.0, 1.0);
    c = clamp(c, 0.0, 1.0);
  }
  o = vec4(c * uMatA + uMatB, 1.0);   // sinematikte ışık 1'i aşar: kırpılmaz
}
float lum(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
void main(){
  vec2 px = 1.0 / uRes, uv = gl_FragCoord.xy * px;
  vec4 cM4 = texture(uTex, uv);
  vec3 cM = cM4.rgb;
  // geometri kenarı değilse olduğu gibi: birleştirme geçişi kenarı saydamlığa yazar (komşularla derinlik sıçraması)
  if (cM4.a < 0.5 || uAmt <= 0.0) { put(cM); return; }
  vec3 cNW = texture(uTex, uv + vec2(-1.0, -1.0) * px).rgb, cNE = texture(uTex, uv + vec2(1.0, -1.0) * px).rgb;
  vec3 cSW = texture(uTex, uv + vec2(-1.0, 1.0) * px).rgb, cSE = texture(uTex, uv + vec2(1.0, 1.0) * px).rgb;
  float lM = lum(cM), lNW = lum(cNW), lNE = lum(cNE), lSW = lum(cSW), lSE = lum(cSE);
  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE))), lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
  if (lMax - lMin < max(0.04, lMax * 0.12)) { put(cM); return; }   // kenar yok
  vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
  float red = max((lNW + lNE + lSW + lSE) * 0.03125, 1.0 / 128.0);
  float rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + red);
  dir = clamp(dir * rcp, vec2(-6.0), vec2(6.0)) * px;
  vec3 cA = 0.5 * (texture(uTex, uv + dir * (1.0 / 3.0 - 0.5)).rgb + texture(uTex, uv + dir * (2.0 / 3.0 - 0.5)).rgb);
  vec3 cB = cA * 0.5 + 0.25 * (texture(uTex, uv - dir * 0.5).rgb + texture(uTex, uv + dir * 0.5).rgb);
  float lB = lum(cB);
  vec3 r = (lB < lMin || lB > lMax) ? cA : cB;
  put(mix(cM, r, uAmt));
}`;

  /* ---------------- GL yardımcıları ---------------- */
  function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('3B gölgelendirici derlenemedi: ' + gl.getShaderInfoLog(s));
    return s;
  }
  function program(gl, vs, fs) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('3B program bağlanamadı: ' + gl.getProgramInfoLog(p));
    const U = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(p, i);
      U[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, info.name);
    }
    return { p, U };
  }
  function tex(gl, w, h, ifmt, fmt, type, filter = gl.NEAREST, data = null) {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D, null);
    return t;
  }

  /* ---------------- GPU ağı ---------------- */
  // Kasabalılarda aynı köşe komşu üçgenlerde tekrar eder. Önbelleğe girecek ağı bir kez
  // sıkıştır. Çakışmada sekiz sözcük de aynı değilse yeni köşe yazılır (dikişler korunur).
  // İki GPU yüklemesi de eşzamanlı kopyalar. Her model için yeni ara tampon ayırma.
  // Sahne parçaları (ağaç, bina, ray) da böyle yüklenir: düzgün yüzeylerde köşe beşte bire iner (köşe gölgelendirmesi ve
  // bellek). 65 bin ayrı köşeyi aşan parça 32 bitlik dizin kullanır.
  const slots = new Uint32Array(4096);
  let vertices = new Uint32Array(0), indices = new Uint32Array(0), short = new Uint16Array(0);
  function indexMesh(mesh) {
    if (mesh.count < 96) return null;
    if (indices.length < mesh.count) {
      indices = new Uint32Array(Math.max(32768, 1 << (32 - Math.clz32(mesh.count - 1))));   // ikinin kuvveti: biraz büyük her parçada yeniden ayrılmasın
      vertices = new Uint32Array(indices.length * 8);
      short = new Uint16Array(indices.length);
    }
    slots.fill(0);
    const src = new Uint32Array(mesh.buf);
    let n = 0;
    for (let i = 0; i < mesh.count; i++) {
      const j = i * 8;
      const h = Math.imul(src[j] ^ Math.imul(src[j + 1], 31) ^ Math.imul(src[j + 2], 997), 0x9e3779b1) >>> 20;
      const id = slots[h] - 1, k = id * 8;
      let q = 0;
      if (id >= 0) while (q < 8 && vertices[k + q] === src[j + q]) q++;
      if (q === 8) indices[i] = id;
      else {
        for (let l = 0; l < 8; l++) vertices[n * 8 + l] = src[j + l];
        indices[i] = n++;
        slots[h] = n;
      }
    }
    const wide = n > 65535;
    if (!wide) for (let i = 0; i < mesh.count; i++) short[i] = indices[i];
    return n * 32 + mesh.count * (wide ? 4 : 2) < mesh.count * 32 ? n : null;
  }

  /* Canlının sade çizimi: köşeler c birimlik hücrelerde toplanır (aynı kemik), üçgen köşesi hücrenin ilk köşesine bağlanır, iki
     köşesi aynı hücreye düşen üçgen atılır. Yeni köşe yoktur: aynı tampona ikinci bir dizin eklenir. Gölge haritasında ve dünya
     biriminin bir piksel olduğu yarım çözünürlükte hücre pikselden küçüktür, görüntü değişmez; kalabalıkta üçgenin çoğu buydu */
  const CELL = { mid: 0.62, low: 1.6 }, CROWD = 14;   // low: gölge; mid: yarım çözünürlükte, görüntüde CROWD'dan çok canlı varken (azken toka ve düğme görünsün)
  function clusterIndex(n, count, c, out, at) {
    const f = new Float32Array(vertices.buffer), u = new Uint8Array(vertices.buffer), rep = new Uint32Array(n), cells = new Map(), k = 1 / c;
    for (let i = 0; i < n; i++) {
      const o = i * 8, key = ((u[i * 32 + 28] * 160 + Math.round(f[o] * k) + 80) * 160 + Math.round(f[o + 1] * k) + 40) * 160 + Math.round(f[o + 2] * k) + 80;
      const r = cells.get(key); if (r === undefined) { cells.set(key, i); rep[i] = i; } else rep[i] = r;
    }
    let w = at;
    for (let i = 0; i < count; i += 3) { const a = rep[indices[i]], b = rep[indices[i + 1]], d = rep[indices[i + 2]]; if (a !== b && b !== d && a !== d) { out[w++] = a; out[w++] = b; out[w++] = d; } }
    return w;
  }

  class GPUMesh {
    constructor(gl, mesh, mode, indexed = false, grid = null, lods = false) {
      this.gl = gl; this.mode = mode || gl.TRIANGLES;
      this.count = mesh.count;
      this.bb = mesh.bb.slice();
      this.boneMask = mesh.boneMask;
      this.boneFloats = 16 * (32 - Math.clz32(this.boneMask));
      this.vao = gl.createVertexArray();
      gl.bindVertexArray(this.vao);
      this.buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
      const n = indexed && indexMesh(mesh);
      if (n || grid) {
        const wide = !!grid || n > 65535;
        this.indexType = wide ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
        if (grid) this.count = grid.length;
        gl.bufferData(gl.ARRAY_BUFFER, grid ? mesh.bytes() : vertices.subarray(0, n * 8), gl.STATIC_DRAW);
        this.ibo = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
        if (lods && !grid && !wide && this.count > 600) {
          const all = new Uint16Array(this.count * 3); all.set(short.subarray(0, this.count));
          const m = clusterIndex(n, this.count, CELL.mid, all, this.count), l = clusterIndex(n, this.count, CELL.low, all, m);
          this.mid = [this.count, m - this.count]; this.low = [m, l - m];
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, all.subarray(0, l), gl.STATIC_DRAW);
        } else gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, grid || (wide ? indices : short).subarray(0, this.count), gl.STATIC_DRAW);
      } else gl.bufferData(gl.ARRAY_BUFFER, mesh.bytes(), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 32, 24);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 32, 28);
      gl.bindVertexArray(null);
    }
    /* her karede değişen ağ (bez): köşeler yeniden yazılır */
    refill(mesh) {
      const gl = this.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
      if (mesh.count > (this.room || 0)) { this.room = mesh.cap; gl.bufferData(gl.ARRAY_BUFFER, mesh.cap * 32, gl.DYNAMIC_DRAW); }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.bytes());
      this.count = mesh.count; this.boneMask = mesh.boneMask; this.boneFloats = 16 * (32 - Math.clz32(this.boneMask));
      for (let i = 0; i < 6; i++) this.bb[i] = mesh.bb[i];
    }
    draw(first = 0, count = this.count) {
      const gl = this.gl;
      gl.bindVertexArray(this.vao);
      if (this.ibo) gl.drawElements(this.mode, count, this.indexType, first * (this.indexType === gl.UNSIGNED_INT ? 4 : 2));
      else gl.drawArrays(this.mode, first, count);
    }
    dispose() {
      if (this.ibo) this.gl.deleteBuffer(this.ibo);
      this.gl.deleteBuffer(this.buf);
      this.gl.deleteVertexArray(this.vao);
    }
  }
  /* büyük bir ağın bir bölümü: kendi kutusuyla ayrı elenir, aynı tampondan çizilir (nesne bloğunun çeyrekleri) */
  class MeshRange {
    constructor(mesh, first, count, bb) { this.mesh = mesh; this.first = first; this.count = count; this.bb = bb; }
    draw() { this.mesh.draw(this.first, this.count); }
  }

  // Canlının yerel kutusunu kullanılan her kemikle dönüştür ve birleştir. Eklemdeki
  // karışım iki konumun arasında kalır. Havuzdaki kullanılmayan matrisler başka canlıdan kalabilir.
  function actorBounds(a, out) {
    const b = a.mesh.bb, m = a.bones;
    const x = (b[0] + b[3]) * 0.5, y = (b[1] + b[4]) * 0.5, z = (b[2] + b[5]) * 0.5;
    const dx = b[3] - x, dy = b[4] - y, dz = b[5] - z;
    out[0] = out[1] = out[2] = Infinity;
    out[3] = out[4] = out[5] = -Infinity;
    for (let mask = a.mesh.boneMask; mask; mask &= mask - 1) {
      const i = (31 - Math.clz32(mask & -mask)) * 16;
      for (let j = 0; j < 3; j++) {
        const k = i + j;
        const c = m[k] * x + m[k + 4] * y + m[k + 8] * z + m[k + 12];
        const r = Math.abs(m[k]) * dx + Math.abs(m[k + 4]) * dy + Math.abs(m[k + 8]) * dz;
        if (c - r < out[j]) out[j] = c - r;
        if (c + r > out[j + 3]) out[j + 3] = c + r;
      }
    }
    return out;
  }

  /* ---------------- çizici ----------------
     scene: { parts: [{ mesh: GPUMesh, cut, cutH, winLit }], lines: GPUMesh, tiles: {tex, rect}, pal }
     view:  { x0, y0 (yerel birim, ekranın sol üstü), lw, lh (piksel), ds (dünya pikseli başına piksel), K, hole }
     actors: [{ mesh: GPUMesh, bones: Float32Array }]   lights: [{p, r, c, k}]   env: güneş ve ortam */
  let UID = 0;   // ağ numarası (gölge önbelleğinin parmak izi)
  const GB = [0, 0, 0, 0, 0, 0];   // zemin parçasının kutusu (sinematikte eleme)
  class Renderer {
    constructor() {
      this.cv = document.createElement('canvas');
      this.cv.width = 2; this.cv.height = 2;
      // ekran kartı yoksa (tarayıcı yazılımla çiziyor) 3B yine açılır, gölgesiz ve yarı çözünürlükte (this.soft, js/pace.js).
      // Yalnız test düzeneği (window.__test2D) yazılımda 3B'yi istemedikçe (window.__d3Soft) açmaz. Ekran kartı tercihi (Ayarlar → Görüntü → Ekran Kartı) bağlamın güç tercihine geçer
      const force = !!window.__d3Soft || !window.__test2D, soft = (m) => Object.assign(new Error(m), { soft: true });
      const pw = typeof G !== 'undefined' && G.gpuPower ? G.gpuPower() : 'high-performance';
      // çizim tamponu korunmaz: görüntü aynı karede ana tuvale kopyalanır (view3d draw); korumak telefon ekran kartında
      // her karede fazladan bir tampon kopyası demek
      const open = (strict) => this.cv.getContext('webgl2', { antialias: false, alpha: false, depth: true, preserveDrawingBuffer: false, powerPreference: pw, failIfMajorPerformanceCaveat: strict });
      let gl = window.__d3Soft ? null : open(true); if (!gl && force) gl = open(false);
      if (!gl) { if (!force && document.createElement('canvas').getContext('webgl2')) throw soft('yazılım çizimi'); throw new Error('WebGL2 yok'); }
      const ri = gl.getExtension('WEBGL_debug_renderer_info');
      const sw = !!ri && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gl.getParameter(ri.UNMASKED_RENDERER_WEBGL));
      this.soft = sw && !window.__d3Soft;
      if (!force && sw) {
        try { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) {}
        throw soft('yazılım çizimi');
      }
      this.gl = gl;
      this.pMain = program(gl, VS_MAIN, FS_GBUF);
      this.pShadow = program(gl, VS_MAIN, FS_SHADOW);
      this.pComp = program(gl, VS_FULL, FS_COMP);
      this.pFxaa = program(gl, VS_FULL, FS_FXAA);
      this.pBit = program(gl, VS_BIT, FS_BIT);
      this.bitVao = gl.createVertexArray(); this.bitBuf = gl.createBuffer(); this.bitCap = 0;
      gl.bindVertexArray(this.bitVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.bitBuf);
      for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(i, 1); }
      gl.bindVertexArray(null);
      this.emptyVao = gl.createVertexArray();
      this.SH = 2048;
      this.shadowTex = tex(gl, this.SH, this.SH, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT);
      // yumuşak gölge: aynı haritayı karşılaştırmalı ve süzerek okuyan örnekleyici (ana geçişte 3. birimde)
      this.shSamp = gl.createSampler();
      gl.samplerParameteri(this.shSamp, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.samplerParameteri(this.shSamp, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.samplerParameteri(this.shSamp, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.samplerParameteri(this.shSamp, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.samplerParameteri(this.shSamp, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.samplerParameteri(this.shSamp, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      this.shadowFB = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFB);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
      gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this.lowW = 0; this.lowH = 0;
      this.stats = { ms: 0, draws: 0 };
      this.passFlags = [];
      this.actorBox = new Float64Array(6);
      this.lightGrid = new LightGrid();
      this.lightRows = 1;
      this.lightTex = tex(gl, LIGHT_WIDTH, this.lightRows, gl.RGBA32F, gl.RGBA, gl.FLOAT);
    }
    /* gölge haritasının çözünürlüğü (Ayarlar → Grafik → Gölgeler: kapalı 16, düşük 1024, normal ve yüksek 2048).
       Gölge geçişi gölge verebilecek parçaları bu kareye çizer: telefonda görüntü yarım çözünürlükteyken 2048² harita, ekrandaki
       görüntünün kırk katı piksel demek; düşükte 1024 (dünya pikselinden ince gölge pikseli), kapalıyken hiç çizilmez */
    shadowSize(n) {
      if (n === this.SH) return;
      const gl = this.gl;
      if (this.shadowTex) gl.deleteTexture(this.shadowTex);
      this.SH = n;
      this.shadowTex = tex(gl, n, n, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFB);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    /* duran nesnelerin gölge önbelleği: gölge haritasıyla aynı boyda derinlik dokusu */
    statTarget() {
      if (this.statTex && this.statN === this.SH) return;
      const gl = this.gl;
      if (this.statTex) gl.deleteTexture(this.statTex);
      this.statN = this.SH; this.shStat = null;
      this.statTex = tex(gl, this.SH, this.SH, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT);
      if (!this.statFB) this.statFB = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.statFB);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.statTex, 0);
      gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    }
    /* sahnenin parmak izi: parçalar (yeni kurulan, atılan) ve binaların kesit durumu değişince değişir */
    partSig(parts) {
      let h = parts.length;
      for (let i = 0; i < parts.length; i++) { const P = parts[i], m = P.mesh; if (!m.uid) m.uid = ++UID; h = (Math.imul(h, 31) + m.uid + (P.cut ? 977 + Math.round((P.cutH || 6) * 8) : 0) + (P.fall ? Math.round(P.fall * 60) * 1291 : 0)) | 0; }
      return h;
    }
    /* film: sinematik çizimde (js/film3d.js) renk ve yüzey yönü geniş ışık aralığında tutulur */
    resizeLow(w, h, film = false) {
      if (w === this.lowW && h === this.lowH && film === this.lowFilm) return;
      const gl = this.gl;
      this.lowW = w; this.lowH = h; this.lowFilm = film;
      this.cv.width = w; this.cv.height = h;
      for (const t of [this.tAlb, this.tNor, this.tDep, this.tComp]) if (t) gl.deleteTexture(t);
      // yumuşatmada birleştirme bu dokuya çizilir, kenar yumuşatma onu süzerek tuvale yazar
      this.tComp = film ? tex(gl, w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR) : tex(gl, w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR);
      if (!this.cFB) this.cFB = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.cFB);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tComp, 0);
      this.tAlb = tex(gl, w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
      this.tNor = film ? tex(gl, w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT) : tex(gl, w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
      this.tDep = tex(gl, w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT);
      if (!this.gFB) this.gFB = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.gFB);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tAlb, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, this.tNor, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.tDep, 0);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    tileTexture(bytes, w, h) {
      const gl = this.gl;
      return tex(gl, w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR, bytes);
    }
    /* tanecikler: birleştirilmiş görüntünün üstüne tek çizimle */
    drawBits(view, VP, env) {
      const B = view.bits, n = B ? B.n : 0;
      if (!n) return 0;
      const gl = this.gl, p = this.pBit, U = p.U, K = view.cam, D = B.data.subarray(0, n * 16);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, view.lw, view.lh);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.bitBuf);
      if (this.bitCap < B.cap) { this.bitCap = B.cap; gl.bufferData(gl.ARRAY_BUFFER, B.cap * 64, gl.DYNAMIC_DRAW); }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, D);
      gl.useProgram(p.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tDep); gl.uniform1i(U.uDep, 0);
      gl.uniformMatrix4fv(U.uVP, false, VP);
      gl.uniform3f(U.uR, K.c, 0, -K.s); gl.uniform3f(U.uU, -K.s * K.st, K.ct, -K.c * K.st);
      gl.uniform3fv(U.uTint, env.part || [1, 1, 1]); gl.uniform1f(U.uFar, 2 * this.DR);
      const s = V3.norm(env.sunDir), vx = K.c * s[0] - K.s * s[2], vy = -K.s * K.st * s[0] + K.ct * s[1] - K.c * K.st * s[2];
      gl.uniform3f(U.uL, vx, vy, Math.sqrt(Math.max(0, 1 - vx * vx - vy * vy)));
      gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(this.bitVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.bindVertexArray(null);
      gl.disable(gl.BLEND); gl.bindTexture(gl.TEXTURE_2D, null);
      return 1;
    }
    /* zemin izleri dokusu: 2D tuvalden (dünya pikseli başına bir piksel) yüklenir */
    decalUpload(cv) {
      const gl = this.gl;
      if (!this.decalTex || this.decalW !== cv.width || this.decalH !== cv.height) {
        if (this.decalTex) gl.deleteTexture(this.decalTex);
        this.decalTex = tex(gl, cv.width, cv.height, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
        this.decalW = cv.width; this.decalH = cv.height;
      }
      gl.activeTexture(gl.TEXTURE5);
      gl.bindTexture(gl.TEXTURE_2D, this.decalTex);
      // 2D tuval renkleri zaten çarpılmış tutar: çarpılmış yüklemek dönüştürme istemez (telefonda her yenileme ~15 ms tutuyordu)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, cv);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.bindTexture(gl.TEXTURE_2D, null);
    }
    /* gerçek dik (ortografik) kamera: yaw (zeminde dönüş) ve eğim (yerden yükseklik açısı θ). Ekranda yatayda dünya
       birimi başına bir piksel; zeminin derinliği sinθ, yükseklik cosθ kadar kısalır. v.cam: c = cos yaw, s = sin yaw,
       st = sinθ, ct = cosθ; u, w ekran merkezinin (piksele oturtulmuş) kamera eksenlerindeki yeri, zc derinlik merkezi
       (hepsi yerel birim). Ekran x = genişlik/2 + c·X − s·Z − u, ekran y = yükseklik/2 + (s·X + c·Z)·st − w − Y·ct */
    viewProj(v) {
      if (v.film) return v.film.viewProj();
      const K = v.cam, ax = 2 * v.ds / v.lw, ay = 2 * v.ds / v.lh, dr = this.DR;
      const c = K.c, s = K.s, st = K.st, ct = K.ct;
      const m = new Float32Array(16);
      m[0] = ax * c; m[1] = -ay * st * s; m[2] = -ct * s / dr;
      m[5] = ay * ct; m[6] = -st / dr;
      m[8] = -ax * s; m[9] = -ay * st * c; m[10] = -ct * c / dr;
      // derinlik merkezi 64 birimlik ızgarada: kamera yürürken derinlik değerleri değişmez, birbirine çok yakın yüzeylerden
      // (saçak, süs, duvar) hangisinin önde göründüğü kareden kareye oynamaz
      m[12] = -ax * K.u; m[13] = ay * K.w; m[14] = ct * Math.round(K.zc / 64) * 64 / dr; m[15] = 1;
      return m;
    }
    /* noktanın (yerel birim) ekran pikseli ve pencere derinliği */
    project(VP, p) {
      const c = M4.xform(VP, p);
      return [(c[0] * 0.5 + 0.5) * this.lowW, (c[1] * 0.5 + 0.5) * this.lowH, c[2] * 0.5 + 0.5];
    }
    render(scene, view, actors, lights, env, t) {
      const gl = this.gl;
      const t0 = performance.now();
      const lw = view.lw, lh = view.lh, shq = view.shadows === undefined ? 2 : view.shadows;
      const FM = view.film || null;   // sinematik (js/film3d.js): kendi programları, kamerası, elemesi ve film geçişleri
      this.resizeLow(lw, lh, !!FM);
      this.shadowSize(FM ? FM.SH : shq <= 0 ? 16 : shq === 1 ? 1024 : 2048);
      this.DR = 1400;
      const VP = this.viewProj(view);
      this.VP = VP;
      const K = view.cam, vwU = lw / view.ds, vgU = lh / view.ds / K.st;   // görünen zemin: genişlik ve derinlik (birim)
      // güneş: gölge kutusu görünen alanı (ve gölgesi içeri düşebilecek uzun nesneleri) kapsar, texel ızgarasına oturur
      const sd = V3.norm(env.sunDir);
      // kutu görünen zemin dikdörtgeninin (dönmüş, derinliği uzamış) çevresini ve kameraya yakın uzun nesneleri kapsar.
      // Merkez 32 birimlik ızgaraya oturur: kamera yürürken gölge haritası (derinlik payıyla birlikte) değişmez, gölge
      // kenarları ve taçlardaki gölge benekleri kıpırdamaz
      const cx = FM ? FM.shC[0] : Math.round((K.cx + K.s * 20) / 32) * 32, cz = FM ? FM.shC[1] : Math.round((K.cz + K.c * 20) / 32) * 32;
      const R = FM ? FM.shR : Math.hypot(vwU, vgU) * 0.5 + 130;
      // Çarkta dünya yavaşlar. Sabit görünümde gölge dokusunu ve ona ait
      // ışık matrisini birlikte sakla. Normal oyunda her karede yenilenir.
      const shadow = env.sunK > 0.01 && shq > 0;
      const prev = this.wheelShadow;
      const reuse = view.wheel && shadow && prev && t >= prev.t && t - prev.t < .15 - 1e-6 &&
        prev.scene === scene && prev.terrain === scene.parts[0] && prev.count === scene.parts.length &&
        prev.cx === cx && prev.cz === cz && prev.R === R && prev.size === this.SH &&
        prev.s === K.s && prev.c === K.c && V3.dot(prev.sd, sd) > .9999;
      // Düşük gölgede (telefon, zayıf ekran kartı) duran nesnelerin gölgesi önbellektedir: kutu, güneş, sahne ya da bina
      // kesiti değişmedikçe yeniden çizilmez; her karede kopyalanır ve üstüne yalnız canlılar çizilir.
      const stat = !FM && shq === 1 && shadow && !reuse, sig = stat ? this.partSig(scene.parts) : 0, SC0 = this.shStat;
      const kept = stat && SC0 && SC0.scene === scene && SC0.sig === sig && SC0.cx === cx && SC0.cz === cz && SC0.R === R &&
        SC0.size === this.SH && V3.dot(SC0.sd, sd) > .99999;
      let LVP;
      if (reuse) LVP = prev.LVP;
      else if (kept) LVP = SC0.LVP;
      else {
        const lup = Math.abs(sd[1]) > 0.98 ? [0, 0, -1] : [0, 1, 0];
        let LV = M4.lookAt(V3.add([cx, 0, cz], V3.mul(sd, R * 2)), [cx, 0, cz], lup);
        const texel = 2 * R / this.SH;
        const lc = M4.xform(LV, [cx, 0, cz]);
        const snap = M4.translate(Math.round(lc[0] / texel) * texel - lc[0], Math.round(lc[1] / texel) * texel - lc[1], 0);
        LV = M4.mul(snap, LV);
        const LP = M4.ortho(-R, R, -R, R, 1, R * 4);
        LVP = M4.mul(LP, LV);
        this.wheelShadow = view.wheel && shadow
          ? { scene, terrain: scene.parts[0], count: scene.parts.length, cx, cz, R, size: this.SH, s: K.s, c: K.c, sd, LVP, t }
          : null;
      }
      let draws = 0;
      // gölge geçişinde görünen alanın dışındaki yüksek nesneler de çizilir (gölgesi içeri düşebilir). Düşük gölgede
      // (telefon) pay dar: uzaktaki nesnenin uzun gölgesi ekranın kenarında geç belirebilir, karşılığında geçiş hafifler
      const shPad = shq >= 2 ? R * 0.9 : 110;
      // Ekrana izdüşen kutu ve gölgesinin ulaşabileceği aralık. Işık yönünün tersine
      // zemin hizasına kadar uzat; rüzgâr, normal kayması, yumuşatma ve zemin altı için pay bırak.
      const elevation = Math.max(0.01, sd[1]);
      const sx = -(K.c * sd[0] - K.s * sd[2]) / elevation;
      const sy = K.st * (K.s * sd[0] + K.c * sd[2]) / elevation - K.ct;
      const halfW = vwU * 0.5, halfH = lh / view.ds * 0.5;
      const MAIN = 1, SHADOW = 2;
      const passes = (b, actor) => {
        if (FM) return FM.cull(b, shadow);
        const x = (b[0] + b[3]) * 0.5, y = (b[1] + b[4]) * 0.5, z = (b[2] + b[5]) * 0.5;
        const dx = b[3] - x, dy = b[4] - y, dz = b[5] - z;
        const u = K.c * x - K.s * z - K.u, v = K.ct * y - K.st * (K.s * x + K.c * z) + K.w;
        const w = halfW + Math.abs(K.c) * dx + Math.abs(K.s) * dz;
        const h = halfH + K.ct * dy + K.st * (Math.abs(K.s) * dx + Math.abs(K.c) * dz);
        const main = Math.abs(u) < w + 8 && Math.abs(v) < h + 8 ? MAIN : 0;
        if (reuse || !shadow || (!actor && (Math.abs(u) >= w + shPad || Math.abs(v) >= h + shPad))) return main;
        if (main || sd[1] <= 0.01) return main | SHADOW;
        const drop = Math.max(0, b[4] + 16), du = sx * drop, dv = sy * drop;
        return u + Math.min(0, du) < w + 12 && u + Math.max(0, du) > -w - 12 &&
               v + Math.min(0, dv) < h + 12 && v + Math.max(0, dv) > -h - 12 ? SHADOW : 0;
      };
      const flags = this.passFlags, box = this.actorBox;
      const np = scene.parts.length, crowd = view.ds < 1.01 && actors.length > CROWD;
      for (let i = 0; i < np; i++) flags[i] = passes(scene.parts[i].mesh.bb, false);
      for (let i = 0; i < actors.length; i++) flags[np + i] = passes(actorBounds(actors[i], box), true);
      // what: 1 duran parçalar, 2 canlılar, 3 ikisi; seen: parça bayrakları (gölge önbelleği kendi kutusuyla eler)
      const drawParts = (pr, pass, what = 3, seen = flags) => {
        const U = pr.U;
        gl.uniform1i(U.uAnimated, 0);
        // Aynı programdaki ardışık parçalar çoğunlukla aynı değerleri kullanır.
        let cut, height, lit, hole, burn = null, fall = 0;
        for (let i = what & 1 ? 0 : np; i < np; i++) {
          if (!(seen[i] & pass)) continue;
          const P = scene.parts[i];
          if (cut !== !!P.cut) { cut = !!P.cut; gl.uniform1f(U.uCutOn, cut ? 1 : 0); }
          if (height !== (P.cutH || 6)) { height = P.cutH || 6; gl.uniform1f(U.uCutH, height); }
          if (U.uWinLit && lit !== !!P.winLit) { lit = !!P.winLit; gl.uniform1f(U.uWinLit, lit ? 1 : 0); }
          if (burn !== (P.burn || null) && U.uBurn) { burn = P.burn || null; const q = burn; if (q) { if (U.uBurnS) gl.uniform1f(U.uBurnS, 1); gl.uniform4f(U.uBurn, q[0], q[1], q[2], q[3]); gl.uniform4f(U.uBurnK, q[4], q[5], q[6], q[7]); } else gl.uniform4f(U.uBurn, 0, 0, 0, 0); }
          if (fall !== (P.fall || 0)) { fall = P.fall || 0; gl.uniform3f(U.uFall, P.Hw || 34, fall, 1.7); }
          if (U.uHoleAll && hole !== !!P.holeAll) { hole = !!P.holeAll; gl.uniform1f(U.uHoleAll, hole ? 1 : 0); }
          if (P.ground && !FM) {
            // Sadece ekrandan geçen satırları ve sütun şeritlerini gönder. Yüksek bir tepe kameraya göre
            // yatayda da yer değiştirir, bu yüzden kot aralığını bütünüyle kapsa. Gölge geçişinde gölgesi
            // görünen alana düşebilecek tepeler de çizilir (güneş alçaldıkça pay büyür).
            const r = P.rect, w = P.strip, main = pass === MAIN, hy = (halfH + K.ct * RIDGE_MAX) / K.st;
            const far = main ? 0 : R + RIDGE_MAX * Math.hypot(sd[0], sd[2]) / Math.max(0.12, sd[1]) + 32;
            const ez = main ? Math.abs(K.s) * halfW + Math.abs(K.c) * hy + 32 : far, ex = main ? Math.abs(K.c) * halfW + Math.abs(K.s) * hy + 32 : far;
            const lo = Math.max(0, Math.floor((K.cz - ez) / TS) - r[1]), hi = Math.min(r[3], Math.ceil((K.cz + ez) / TS) - r[1]);
            const a = Math.max(0, Math.floor((Math.floor((K.cx - ex) / TS) - r[0]) / w)), b = Math.min(r[2] / w, Math.ceil((Math.ceil((K.cx + ex) / TS) - r[0]) / w));
            if (hi <= lo) continue;
            for (let q = a; q < b; q++) { P.mesh.draw((q * r[3] + lo) * w * 6, (hi - lo) * w * 6); draws++; }
            continue;
          }
          if (P.ground) {   // sinematik: 32×32 karoluk parçalar, kamera piramidinin ve gölge kutusunun dışındakiler elenir
            const r = P.rect, w = P.strip, Y = P.mesh.bb;
            for (let q = 0; q * w < r[2]; q++) for (let y = 0; y < r[3]; y += 32) {
              const n = Math.min(32, r[3] - y), x0 = (r[0] + q * w) * TS, z0 = (r[1] + y) * TS;
              GB[0] = x0; GB[1] = Y[1]; GB[2] = z0; GB[3] = x0 + w * TS; GB[4] = Y[4]; GB[5] = z0 + n * TS;
              if (FM.cull(GB, true) & pass) { P.mesh.draw((q * r[3] + y) * w * 6, n * w * 6); draws++; }
            }
            continue;
          }
          P.mesh.draw();
          draws++;
        }
        gl.uniform1f(U.uCutOn, 0); if (burn) gl.uniform4f(U.uBurn, 0, 0, 0, 0); if (fall) gl.uniform3f(U.uFall, 0, 0, 0);
        if (U.uHoleAll) gl.uniform1f(U.uHoleAll, 0);
        gl.uniform1i(U.uAnimated, 1); let hot = null;
        for (let i = what & 2 ? 0 : actors.length; i < actors.length; i++) {
          if (!(flags[np + i] & pass)) continue;
          const a = actors[i];
          if (a.blink !== undefined) gl.uniform1f(U.uBlink, a.blink);
          if (U.uBurn && (a.burn || null) !== hot) { hot = a.burn || null; if (hot) { gl.uniform1f(U.uBurnS, hot[8]); gl.uniform4f(U.uBurn, hot[0], hot[1], hot[2], hot[3]); gl.uniform4f(U.uBurnK, hot[4], hot[5], hot[6], hot[7]); } else gl.uniform4f(U.uBurn, 0, 0, 0, 0); }   // yanan canlı, ağaç, araba (js/blazeview.js)
          gl.uniformMatrix4fv(U.uBones, false, a.bones, 0, a.mesh.boneFloats);
          const q = FM ? null : pass === SHADOW ? a.mesh.low : crowd && !a.hero ? a.mesh.mid : null;
          if (q) a.mesh.draw(q[0], q[1]); else a.mesh.draw();
          draws++;
        }
        gl.uniform1i(U.uAnimated, 0); if (hot) gl.uniform4f(U.uBurn, 0, 0, 0, 0);
      };
      const common = (pr, shadowPass) => {
        const U = pr.U;
        gl.uniformMatrix4fv(U.uVP, false, VP);
        gl.uniformMatrix4fv(U.uLVP, false, LVP);
        gl.uniform1f(U.uTime, t);
        gl.uniform1f(U.uWind, env.wind === undefined ? 1 : env.wind);
        gl.uniform1f(U.uShadowPass, shadowPass ? 1 : 0);
        gl.uniform2f(U.uCamH, K.s, K.c);
        if (FM) FM.vsUniforms(gl, U);
      };
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
      gl.disable(gl.CULL_FACE);
      // 1) gölge
      if (!reuse) {
        gl.viewport(0, 0, this.SH, this.SH);
        gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2.0);
        for (let i = 0; i < 3; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); }
        const ps = FM ? FM.pShadow : this.pShadow;
        gl.useProgram(ps.p);
        common(ps, true);
        if (stat) {
          this.statTarget();
          if (!kept) {
            gl.bindFramebuffer(gl.FRAMEBUFFER, this.statFB);
            gl.clear(gl.DEPTH_BUFFER_BIT);
            const seen = this.statFlags || (this.statFlags = []);
            for (let i = 0; i < np; i++) { const b = scene.parts[i].mesh.bb; seen[i] = b[3] > cx - R && b[0] < cx + R && b[5] > cz - R && b[2] < cz + R ? SHADOW : 0; }
            gl.uniform1f(ps.U.uWind, 0);   // saklanan gölge sallanmaz (kutu değişince sıçramasın)
            drawParts(ps, SHADOW, 1, seen);
            gl.uniform1f(ps.U.uWind, env.wind === undefined ? 1 : env.wind);
            this.shStat = { scene, sig, cx, cz, R, size: this.SH, sd, LVP };
          }
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.statFB); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.shadowFB);
          gl.blitFramebuffer(0, 0, this.SH, this.SH, 0, 0, this.SH, this.SH, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
          gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFB);
          drawParts(ps, SHADOW, 2);
        } else {
          gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFB);
          gl.clear(gl.DEPTH_BUFFER_BIT);
          if (shadow) drawParts(ps, SHADOW);   // kapalıyken harita boş: her yer aydınlık
        }
        gl.disable(gl.POLYGON_OFFSET_FILL);
      }
      // 2) G-tamponu
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.gFB);
      gl.viewport(0, 0, lw, lh);
      gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]);
      gl.clearBufferfv(gl.COLOR, 1, [0.5, 1, 0.5, 0.51]);
      gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
      const pm = FM ? FM.pMain : this.pMain, U = pm.U;
      gl.useProgram(pm.p);
      common(pm, false);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.uniform1i(U.uShadow, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, scene.tiles.tex); gl.uniform1i(U.uTiles, 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.decalTex || null); gl.uniform1i(U.uDecal, 2);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.bindSampler(3, this.shSamp); gl.uniform1i(U.uShadowCmp, 3);
      const dr = view.decal;
      if (dr && this.decalTex) gl.uniform4f(U.uDecalRect, dr[0], dr[1], dr[2], dr[3]); else gl.uniform4f(U.uDecalRect, 0, 0, 0, 0);
      gl.uniform1f(U.uRain, env.wet || 0);
      const cl = view.cloud;
      if (cl) gl.uniform4f(U.uCloud, cl[0], cl[1], cl[2], cl[3]); else gl.uniform4f(U.uCloud, 0, 0, 0, 0);
      const tr = scene.tiles.rect;
      gl.uniform4f(U.uTileRect, tr[0], tr[1], tr[2], tr[3]);
      gl.uniform3fv(U.uSunDir, sd);
      if (FM) gl.uniform3fv(U.uViewDir, FM.back); else gl.uniform3f(U.uViewDir, K.s * K.ct, K.st, K.c * K.ct);
      const soft = Math.min(1, Math.max(0, env.soft || 0));
      gl.uniform1f(U.uSoft, soft);
      gl.uniform1f(U.uSoftUV, soft * (FM ? FM.shSoft : 1.6) / (2 * R));   // gölge kenarı: hafifte ~0,8, güçlüde ~1,6 dünya pikseli
      gl.uniform1f(U.uCell, FM ? FM.cell : 1 / view.ds);
      if (FM) { gl.uniform1f(U.uPen, FM.pen); gl.uniform1f(U.uShBias, (0.35 + 0.55 * Math.min(1, R / 420)) / (4 * R)); gl.uniform1f(U.uShW, 1 / (2 * R)); }
      gl.uniform1f(U.uNight, env.night ? 1 : 0);
      gl.uniform3fv(U.uTB, scene.pal.tb);
      gl.uniform3fv(U.uGrass, scene.pal.grass);
      gl.uniform3fv(U.uWaterR, scene.pal.water);
      const ir = view.indoor;
      if (ir) { gl.uniform4f(U.uInRect, ir[0], ir[1], ir[2], ir[3]); gl.uniform1f(U.uInH, ir[4]); }
      else { gl.uniform4f(U.uInRect, 0, 1, 0, -1); gl.uniform1f(U.uInH, 0); }
      if (ir && ir.length > 5) gl.uniform4f(U.uInRect2, ir[5], ir[6], ir[7], ir[8]); else gl.uniform4f(U.uInRect2, 0, 1, 0, -1);
      const hole = view.hole;
      if (hole) {
        const hp = this.project(VP, hole.p);
        gl.uniform3f(U.uHole, hp[0], hp[1], hp[2]);
        gl.uniform1f(U.uHoleR, hole.r * view.ds);
      } else gl.uniform1f(U.uHoleR, 0);
      const wd = hole && view.wood;
      if (wd) {
        const q = this.project(VP, wd.p), E = this._eyes || (this._eyes = new Float32Array(24)); let n = 0;
        gl.uniform4f(U.uWood, q[0], q[1], wd.r * view.ds, wd.y); gl.uniform4f(U.uWoodP, wd.p[0], wd.p[2], wd.gx, wd.gz);
        for (const e of wd.eyes) { if (n >= 6) break; const s = this.project(VP, e); E[n * 4] = s[0]; E[n * 4 + 1] = s[1]; E[n * 4 + 2] = s[2]; E[n * 4 + 3] = e[3] * view.ds; n++; }
        gl.uniform1i(U.uEyeN, n); if (n) gl.uniform4fv(U.uEyes, E);
      } else if (U.uWood) { gl.uniform4f(U.uWood, 0, 0, 0, 0); gl.uniform1i(U.uEyeN, 0); }
      const pt = view.pit;
      if (pt) { gl.uniform4f(U.uPit, pt[0], pt[1], pt[2], pt[3]); gl.uniform2f(U.uPitR, pt[4], pt[5]); } else gl.uniform2f(U.uPitR, 0, 0);
      drawParts(pm, MAIN);
      if (scene.lines) { gl.uniform1f(U.uCutOn, 0); scene.lines.draw(); draws++; }
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindSampler(3, null);   // gölge haritası sonraki karede çizim hedefi
      // 3) birleştirme: yumuşatma kapalıysa doğrudan tuvale, açıksa dokuya (4. geçiş kenarları yumuşatıp tuvale yazar)
      if (FM) FM.auxPass(this, env, LVP);
      const grade = view.grade || null;   // [ton ×4, köşe karartması ×4] (js/view3d.js): son geçişte uygulanır
      gl.bindFramebuffer(gl.FRAMEBUFFER, soft > 0 || FM || grade || view.match ? this.cFB : null);
      gl.viewport(0, 0, lw, lh);
      gl.disable(gl.DEPTH_TEST);
      const pc = FM ? FM.pComp : this.pComp, UC = pc.U;
      gl.useProgram(pc.p);
      gl.bindVertexArray(this.emptyVao);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tAlb); gl.uniform1i(UC.uAlb, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tNor); gl.uniform1i(UC.uNor, 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.tDep); gl.uniform1i(UC.uDep, 2);
      gl.uniformMatrix4fv(UC.uInvVP, false, M4.invert(VP));
      gl.uniform2f(UC.uRes, lw, lh);
      gl.uniform1f(UC.uNear, 0); gl.uniform1f(UC.uFar, 2 * this.DR);
      gl.uniform1f(UC.uPx, 1 / view.ds);
      if (FM) FM.compUniforms(gl, UC, env);
      gl.uniform2i(UC.uPixOff, view.cam.px || 0, view.cam.py || 0);
      gl.uniform1f(UC.uTime, t);
      gl.uniform1f(UC.uNightMul, env.nightMul);
      gl.uniform1f(UC.uOutline, env.outline === false ? 0 : 1);
      gl.uniform1f(UC.uSoft, soft);
      gl.uniform3fv(UC.uSunCol, env.sunCol);
      gl.uniform3fv(UC.uSky, env.sky);
      gl.uniform3fv(UC.uGround, env.ground);
      gl.uniform3fv(UC.uBg, [0.08, 0.07, 0.07]);
      gl.uniform1f(UC.uSunK, env.sunK);
      gl.uniform1f(UC.uAmbK, env.ambK);
      const cr = view.cellar;
      if (cr) { gl.uniform4f(UC.uCel, cr[0], cr[1], cr[2], cr[3]); gl.uniform1f(UC.uCelOn, cr[4] || 1); } else gl.uniform1f(UC.uCelOn, 0);
      const grid = this.lightGrid;
      grid.build(lights, view.lightTarget);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, this.lightTex);
      const rows = Math.ceil(grid.used / LIGHT_WIDTH);
      if (rows > this.lightRows) {
        this.lightRows = grid.data.length / (4 * LIGHT_WIDTH);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, LIGHT_WIDTH, this.lightRows, 0, gl.RGBA, gl.FLOAT, null);
      }
      if (rows) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, LIGHT_WIDTH, rows, gl.RGBA, gl.FLOAT, grid.data);
      gl.uniform1i(UC.uLightData, 3);
      gl.uniform4i(UC.uGrid, grid.x, grid.z, grid.cols, grid.rows);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      for (let i = 0; i < 4; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); }
      if (FM) { FM.post(this, env, t); this.stats.ms = performance.now() - t0; this.stats.draws = draws; return; }
      // 4) kenar yumuşatma (FXAA): birleştirilmiş görüntüden tuvale
      if (soft > 0 || grade || view.match) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, lw, lh);
        const pf = this.pFxaa, UF = pf.U;
        gl.useProgram(pf.p);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tComp); gl.uniform1i(UF.uTex, 0);
        gl.uniform2f(UF.uRes, lw, lh);
        gl.uniform1f(UF.uAmt, soft > 0 ? 0.6 + 0.4 * soft : 0);
        if (grade) { gl.uniform4f(UF.uTone, grade[0], grade[1], grade[2], 1); gl.uniform4f(UF.uVig, grade[3], grade[4], grade[5], grade[6]); } else gl.uniform4f(UF.uTone, 1, 1, 1, 0);
        const mt = view.match; gl.uniform3fv(UF.uMatA, mt ? mt.a : [1, 1, 1]); gl.uniform3fv(UF.uMatB, mt ? mt.b : [0, 0, 0]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindTexture(gl.TEXTURE_2D, null);
        draws++;
      }
      draws += this.drawBits(view, VP, env);   // 5) tanecikler
      this.stats.ms = performance.now() - t0;
      this.stats.draws = draws;
      this.stats.aa = soft > 0 ? 1 : 0;   // kenar yumuşatma geçişi çizildi
    }
  }

  Object.assign(D3, { V3, M4, C, hexRgb, mixc, shade, SHD, HIL, INK, MAT, F, SIDE, hash3, noise3, RNG, Mesh, LineMesh, GPUMesh, MeshRange, LightGrid, BitBuffer, Renderer, program, GLSL: { VS_MAIN, FS_SHADOW, FS_GBUF, VS_FULL, FS_COMP } });
})();
