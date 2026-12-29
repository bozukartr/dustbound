'use strict';
/* =====================================================================
   3B FİZİK — bez bebek düşüş, devrilen hayvan, uçan şapka ve parçalar, araç yayları, bez maske, efekt tanecikleri
   Yalnız görünüş: oyunun kuralları (can, düşme süresi, çarpışma) değişmez. Klasik ve Melez çizimde çalışmaz (Phys.on
   false), oralarda oyunun kendi hazır duruşları oynar. Saat oyunun saatidir: ağır çekimde yavaşlar, duraklatınca durur.
   Eksenler: x ve z zemin (dünya pikseli), y yükseklik. İnsan 24 birim (1,78 m).
   ===================================================================== */
const Phys = (() => {
  const { M4, V3 } = D3;
  const GRAV = 205;   // gerçekte ~132 birim/sn²; oyunun temposuna uysun diye biraz ağır
  const cl = (v, a, b) => v < a ? a : v > b ? b : v;
  const rn = (k) => (Math.random() - 0.5) * 2 * k;
  const ease = (x) => { const t = cl(x, 0, 1); return t * t * (3 - 2 * t); };
  const floorAt = (x, z) => typeof G.floorZ === 'function' ? G.floorZ(x, z) : 0;
  const mobile = () => !!G.settings.gfxMobile;
  const S = { t: 0, dt: 0, rags: new Set(), bodies: [], bits: [], pool: [], near: null };

  /* ikinci dereceden yay: hedefe kütleyle gider, taşar, durulur (f: titreşim sayısı, z: sönüm) */
  function spring(s, k, target, f, z, dt) {
    let q = s[k];
    if (!q) q = s[k] = [target, 0];
    const w = 6.2832 * f, n = Math.max(1, Math.ceil(dt * f * 14)), h = dt / n;
    for (let i = 0; i < n; i++) { q[1] += (w * w * (target - q[0]) - 2 * z * w * q[1]) * h; q[0] += q[1] * h; }
    return q[0];
  }

  /* ================= bez bebek =================
     16 tanecik ve aralarındaki çubuklar (verlet). Kişi vurulduğu andaki duruşu ve hızıyla başlar; kaslar bir an dayanıp
     gevşer (tone), dizler çözülür, gövde yere çarpar, kol ve bacaklar savrulur. Durulunca donar ve işlemci harcamaz. */
  // 0 kalça, 1 boyun, 2 tepe, 3/4 omuz, 5/6 dirsek, 7/8 el, 9/10 kalça eklemi, 11/12 diz, 13/14 ayak, 15 göğüs önü
  const RP = [[0, 9.6, 0], [0, 17.4, 0], [0.1, 23.4, 0], [-0.1, 16.9, -4.1], [-0.1, 16.9, 4.1], [0.25, 13.2, -4.45], [0.25, 13.2, 4.45], [0.6, 9.25, -4.55], [0.6, 9.25, 4.55], [0, 9.4, -1.75], [0, 9.4, 1.75], [0.25, 5.2, -1.8], [0.25, 5.2, 1.8], [0.3, 1.0, -1.85], [0.3, 1.0, 1.85], [2.0, 14.0, 0]];
  const NP = 16;
  const RB = [1, 2, 3, 4, 6, 5, 7, 5, 7, 8, 10, 9, 11, 9, 11, 2];   // taneciğin bağlı olduğu kemik
  const RR = [2.3, 2.0, 2.2, 1.6, 1.6, 1.1, 1.1, 0.9, 0.9, 1.8, 1.8, 1.3, 1.3, 1.0, 1.0, 1.0].map(v => v * 0.8);
  const RW = [3, 2.4, 1.6, 1.4, 1.4, 0.8, 0.8, 0.6, 0.6, 1.8, 1.8, 1.2, 1.2, 1, 1, 1.4].map(v => 1 / v);
  const LK = [];
  const rlen = (a, b) => Math.hypot(RP[a][0] - RP[b][0], RP[a][1] - RP[b][1], RP[a][2] - RP[b][2]);
  const link = (a, b, k = 1, lo = 1, hi = 1) => { const L = rlen(a, b); LK.push(a, b, L * lo, L * hi, k); };
  for (const [a, b] of [[0, 1], [0, 3], [0, 4], [1, 3], [1, 4], [3, 4], [0, 9], [0, 10], [9, 10], [9, 3], [10, 4], [9, 4], [10, 3]]) link(a, b, 0.9, 0.95, 1.05);
  for (const b of [0, 1, 3, 4, 9, 10]) link(15, b, 0.8, 0.95, 1.05);
  link(1, 2); link(2, 3, 0.5, 0.84, 1.14); link(2, 4, 0.5, 0.84, 1.14); link(2, 0, 0.45, 0.93, 1.01); link(2, 15, 0.45, 0.76, 1.12);
  for (const [a, b] of [[3, 5], [5, 7], [4, 6], [6, 8], [9, 11], [11, 13], [10, 12], [12, 14]]) link(a, b);
  link(3, 7, 0.6, 0.55, 0.995); link(4, 8, 0.6, 0.55, 0.995); link(9, 13, 0.6, 0.55, 0.995); link(10, 14, 0.6, 0.55, 0.995);
  link(11, 12, 0.3, 0.55, 2.1); link(7, 0, 0.2, 0.42, 3); link(8, 0, 0.2, 0.42, 3); link(11, 1, 0.3, 0.68, 1.08); link(12, 1, 0.3, 0.68, 1.08);
  const LINKS = new Float64Array(LK), NL = LK.length / 5;
  // kas bağları: vurulduğu andaki açıyı kısa süre korur
  const MUS = [[3, 7], [4, 8], [9, 13], [10, 14], [11, 1], [12, 1], [7, 0], [8, 0], [2, 15]];
  const HINGE = [[9, 11, 13, 1], [10, 12, 14, 1], [3, 5, 7, -1], [4, 6, 8, -1]];
  const px = new Float64Array(NP * 3);   // alt adımın başındaki konum
  /* Eklem sürtünmesi: bedenin ağırlığını ve sertliğini veren budur. Gövde (tors) katı bir kütle gibi döner ve gider; baş,
     kol ve bacak ona göre ne kadar hızlı kıpırdarsa o kadar frenlenir. Uzuvlar kamçı gibi savrulmaz, beden bir bütün olarak
     devrilir; dizler çözülürken bile direnir (serbest düşmez). Verilen hız gövdeden geri alınır (momentum korunur). */
  const TOR = [0, 1, 3, 4, 9, 10, 15], LIMB = [2, 5, 6, 7, 8, 11, 12, 13, 14], TM = TOR.reduce((m, i) => m + 1 / RW[i], 0), RG = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  /* gövdenin ağırlık merkezi, hızı ve dönüşü → RG: [cx, cy, cz, vx, vy, vz, wx, wy, wz] */
  function rigid(p, v, W, T, tm) {
    let cx = 0, cy = 0, cz = 0, vx = 0, vy = 0, vz = 0;
    for (const i of T) { const m = 1 / W[i] / tm, j = i * 3; cx += p[j] * m; cy += p[j + 1] * m; cz += p[j + 2] * m; vx += v[j] * m; vy += v[j + 1] * m; vz += v[j + 2] * m; }
    let xx = 0, yy = 0, zz = 0, xy = 0, xz = 0, yz = 0, lx = 0, ly = 0, lz = 0;
    for (const i of T) {
      const m = 1 / W[i], j = i * 3, x = p[j] - cx, y = p[j + 1] - cy, z = p[j + 2] - cz, a = v[j] - vx, b = v[j + 1] - vy, c = v[j + 2] - vz;
      xx += m * (y * y + z * z); yy += m * (x * x + z * z); zz += m * (x * x + y * y); xy -= m * x * y; xz -= m * x * z; yz -= m * y * z;
      lx += m * (y * c - z * b); ly += m * (z * a - x * c); lz += m * (x * b - y * a);
    }
    const A = yy * zz - yz * yz, B = xz * yz - xy * zz, C = xy * yz - xz * yy, D = xx * A + xy * B + xz * C || 1;
    RG[0] = cx; RG[1] = cy; RG[2] = cz; RG[3] = vx; RG[4] = vy; RG[5] = vz;
    RG[6] = (A * lx + B * ly + C * lz) / D;
    RG[7] = (B * lx + (xx * zz - xz * xz) * ly + (xy * xz - xx * yz) * lz) / D;
    RG[8] = (C * lx + (xy * xz - xx * yz) * ly + (xx * yy - xy * xy) * lz) / D;
  }

  const SINK = 1;   // yerin bir alt adımda bedene hız olarak geri verebileceği en çok derinlik
  class Rag {
    constructor(e, B, o) {
      this.e = e; this.t = 0; this.still = 0; this.rest = null;
      const p = this.p = new Float64Array(NP * 3), v = this.v = new Float64Array(NP * 3);
      this.g = new Float64Array(NP); this.wet = new Float64Array(NP);
      for (let i = 0; i < NP; i++) {
        const b = RB[i] * 16, r = RP[i];
        for (let k = 0; k < 3; k++) { p[i * 3 + k] = B[b + k] * r[0] + B[b + 4 + k] * r[1] + B[b + 8 + k] * r[2] + B[b + 12 + k]; }
        v[i * 3] = o.vx || 0; v[i * 3 + 2] = o.vz || 0;
      }
      // toprağın içinde ya da havada kalmış duruş yere getirilir (yoksa yer gövdeyi göğe fırlatır)
      const f0 = floorAt(o.x, o.z), wd = G.world.waterDepth(o.x, o.z); let up = 0, lo = 1e9;
      for (let i = 0; i < NP; i++) { up = Math.max(up, floorAt(p[i * 3], p[i * 3 + 2]) - Math.min(wd, 14) + RR[i] - p[i * 3 + 1]); lo = Math.min(lo, p[i * 3 + 1]); }
      if (up > 8) for (let i = 0; i < NP; i++) p[i * 3 + 1] += up; else if (lo - f0 > 60) for (let i = 0; i < NP; i++) p[i * 3 + 1] -= lo - f0 - 2;
      this.tone = o.tone === undefined ? 1 : o.tone;
      this.mus = MUS.map(([a, b]) => Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]));
      this.steer = o.steer || null; this.first = 0; this.splashed = false;
      this.sx = o.x; this.sz = o.z; this.soft = !!o.soft;
      this.a0 = o.ang || 0;
    }
    /* itme: (x, y, z) hız, at: vuruş yüksekliği (dinlenme uzayında), r: etki yarıçapı (büyükse bütün gövde), spin */
    push(x, y, z, at = 15, r = 70, spin = 0) {
      const p = this.p, v = this.v, ax = -z, az = x, l = Math.hypot(ax, az) || 1;
      for (let i = 0; i < NP; i++) {
        const d = RP[i][1] - at, k = Math.exp(-d * d / r), j = i * 3;
        v[j] += x * k; v[j + 1] += y * k; v[j + 2] += z * k;
        if (spin) {   // gidiş yönüne dik eksende takla
          const wx = ax / l * spin, wz = az / l * spin, rx = p[j] - p[0], ry = p[j + 1] - p[1], rz = p[j + 2] - p[2];
          v[j] += -wz * ry; v[j + 1] += wz * rx - wx * rz; v[j + 2] += wx * ry;
        }
      }
      this.rest = null; this.still = 0;
    }
    step(dt) {
      if (this.rest) return;
      const p = this.p, v = this.v, g = this.g, W = G.world, n = Math.max(1, Math.min(10, Math.ceil(dt * 200))), h = dt / n;
      for (let i = 0; i < NP; i++) {
        const x = p[i * 3], z = p[i * 3 + 2], f = floorAt(x, z), d = W.waterDepth(x, z);
        this.wet[i] = d > 3 ? f : -1e9; g[i] = f - Math.min(d, 14) + RR[i];
      }
      const st = this.steer && this.steer(), hit = this.hit ? this.t - this.hitT : -1, drag = 1 - (hit < 0 ? 0.1 : hit < 0.12 ? 7 : 2.6) * h, mk = this.tone * Math.exp(-this.t * (this.soft ? 6 : 3.4)),
        jf = 1 - Math.exp(-(this.soft ? 7 : 9 + 8 * Math.min(1, this.tone) * Math.exp(-this.t * 2)) * h);   // eklem sürtünmesi
      for (let s = 0; s < n; s++) {
        px.set(p);
        // düşüşün varacağı yere bütün gövde birlikte çekilir (savrulma ve takla bozulmaz)
        const ax = st ? ((st[0] - p[0]) * 90 - v[0] * 12) * h : 0, az = st ? ((st[1] - p[2]) * 90 - v[2] * 12) * h : 0;
        for (let i = 0; i < NP; i++) {
          const j = i * 3, wet = p[j + 1] < this.wet[i];
          if (wet) { const up = (this.wet[i] - 1.2 - p[j + 1]) * 46; v[j + 1] += cl(up, 0, GRAV * 1.6) * h - GRAV * 0.5 * h; }
          else v[j + 1] -= GRAV * h;
          const k = wet ? 1 - 3.4 * h : drag;
          v[j] *= k; v[j + 1] *= k; v[j + 2] *= k;
          v[j] += ax; v[j + 2] += az;
          p[j] += v[j] * h; p[j + 1] += v[j + 1] * h; p[j + 2] += v[j + 2] * h;
        }
        this.lim(h);
        for (let q = 0; q < 6; q++) {
          for (let l = 0; l < NL; l++) {
            const m = l * 5, a = LINKS[m] * 3, b = LINKS[m + 1] * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2];
            const L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-5, lo = this.lo[l], t = L < lo ? lo : L > LINKS[m + 3] ? LINKS[m + 3] : L;
            if (t === L) continue;
            this.pull(a, b, dx, dy, dz, (L - t) / L * LINKS[m + 4]);
          }
          for (let l = 0; l < MUS.length; l++) {
            const mq = l < 4 ? Math.max(mk, 0.012) : mk;   // dirsek ve diz büsbütün gevşemez
            if (mq < 0.004) continue;
            const a = MUS[l][0] * 3, b = MUS[l][1] * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-5;
            this.pull(a, b, dx, dy, dz, (L - this.mus[l]) / L * mq * 0.35);
          }
          this.hinge();
          for (let i = 0; i < NP; i++) {
            const j = i * 3;
            if (p[j + 1] >= g[i]) continue;
            const e = g[i] - p[j + 1]; if (e > SINK) px[j + 1] += e - SINK;   // derine girmişse konumu düzelir, hız kazanmaz
            p[j + 1] = g[i];
            const gr = i < 5 || i > 8 && i < 11 ? 0.42 : 0.34; p[j] += (px[j] - p[j]) * gr; p[j + 2] += (px[j + 2] - p[j + 2]) * gr;   // yer tutar
            if (!(this.first >> i & 1)) { this.first |= 1 << i; this.land(i, (px[j + 1] - p[j + 1]) / h - v[j + 1]); }
          }
        }
        for (let j = 0; j < NP * 3; j++) v[j] = (p[j] - px[j]) / h;
        this.brake(jf);
      }
      this.t += dt;
      this.walls();
      let m = 0;
      for (let j = 0; j < NP * 3; j++) m = Math.max(m, Math.abs(v[j]));
      this.still = m < 7 ? this.still + dt : 0;
      if (this.still > 0.3 && this.t > 0.7 || this.t > 7) this.done = true;   // begin() dondurur
    }
    /* eklem sınırları vurulduğu andaki duruştan başlar (çömelmiş, oturmuş kişinin dizi bir anda açılmaz), yavaşça oturur */
    lim(h) {
      const p = this.p, o = this.lo;
      if (!o) {
        const q = this.lo = new Float64Array(NL);
        for (let l = 0; l < NL; l++) { const a = LINKS[l * 5] * 3, b = LINKS[l * 5 + 1] * 3; q[l] = Math.min(LINKS[l * 5 + 2], Math.hypot(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2])); }
      } else for (let l = 0; l < NL; l++) o[l] += (LINKS[l * 5 + 2] - o[l]) * Math.min(1, h * 5);
    }
    /* eklem sürtünmesi (LIMB): uzuvlar gövdenin katı hareketine doğru frenlenir */
    brake(k) {
      const p = this.p, v = this.v; rigid(p, v, RW, TOR, TM);
      const [cx, cy, cz, vx, vy, vz, wx, wy, wz] = RG; let sx = 0, sy = 0, sz = 0;
      for (const i of LIMB) {
        const j = i * 3, x = p[j] - cx, y = p[j + 1] - cy, z = p[j + 2] - cz, m = 1 / RW[i];
        const a = (vx + wy * z - wz * y - v[j]) * k, b = (vy + wz * x - wx * z - v[j + 1]) * k, c = (vz + wx * y - wy * x - v[j + 2]) * k;
        v[j] += a; v[j + 1] += b; v[j + 2] += c; sx += a * m; sy += b * m; sz += c * m;
      }
      for (const i of TOR) { const j = i * 3; v[j] -= sx / TM; v[j + 1] -= sy / TM; v[j + 2] -= sz / TM; }
    }
    pull(a, b, dx, dy, dz, c) {
      const p = this.p, wa = RW[a / 3], wb = RW[b / 3], k = c / (wa + wb), ka = k * wa, kb = k * wb;
      p[a] += dx * ka; p[a + 1] += dy * ka; p[a + 2] += dz * ka; p[b] -= dx * kb; p[b + 1] -= dy * kb; p[b + 2] -= dz * kb;
    }
    /* diz arkaya, dirsek öne bükülür */
    hinge() {
      const p = this.p;
      let zx = p[30] - p[27], zy = p[31] - p[28], zz = p[32] - p[29], ux = p[3] - p[0], uy = p[4] - p[1], uz = p[5] - p[2];
      let fx = uy * zz - uz * zy, fy = uz * zx - ux * zz, fz = ux * zy - uy * zx;
      const l = Math.sqrt(fx * fx + fy * fy + fz * fz) || 1; fx /= l; fy /= l; fz /= l;
      for (const [a3, b3, c3, s] of HINGE) {
        const a = a3 * 3, b = b3 * 3, c = c3 * 3;
        const d = ((p[b] - (p[a] + p[c]) / 2) * fx + (p[b + 1] - (p[a + 1] + p[c + 1]) / 2) * fy + (p[b + 2] - (p[a + 2] + p[c + 2]) / 2) * fz) * s;
        if (d >= 0.05) continue;
        const q = (0.05 - d) * s * 0.5, r = q * 0.4;
        p[b] += fx * q; p[b + 1] += fy * q; p[b + 2] += fz * q;
        p[a] -= fx * r; p[a + 1] -= fy * r; p[a + 2] -= fz * r; p[c] -= fx * r; p[c + 1] -= fy * r; p[c + 2] -= fz * r;
      }
    }
    /* yere ilk değiş: kalça ya da sırt çarpınca toz ve tok ses; suya düşünce sıçrama */
    land(i, dv) {
      const p = this.p, x = p[i * 3], z = p[i * 3 + 2];
      if (this.wet[i] > -1e8) { if (!this.splashed && dv > 20) { this.splashed = true; splash(x, z, this.wet[i], cl(dv / 150, 0.35, 0.9)); } return; }
      if ((i !== 0 && i !== 15 && i !== 1) || this.hit || dv < 30) return;
      this.hit = true; this.hitT = this.t;
      const k = cl(dv / 130, 0.3, 1.2);
      dust(x, z, Math.round(5 + k * 7), 0.7 + k * 0.5);
      if (!this.quiet) Audio_.play('body_fall', { x, y: z, vol: 0.5 + 0.6 * k }) || Audio_.thud(0.16 + 0.14 * k, x, z);
      if (Juice.motion && dv > 90 && dist2(x, z, G.player.x, G.player.y) < 160 * 160) G.fx.shake = Math.max(G.fx.shake || 0, 1.1);
    }
    /* duvara giren gövde geri itilir (kare başına bir kez; oyunun çarpışma kuralıyla) */
    walls() {
      const p = this.p, v = this.v, W = G.world, w = this.w0 || (this.w0 = new Float64Array(NP * 2).fill(NaN));
      for (let i = 0; i < NP; i += i < 3 ? 1 : 2) {
        const j = i * 3, x = p[j], z = p[j + 2];
        if (!W.blocked(x, z, 0.6)) { w[i * 2] = x; w[i * 2 + 1] = z; continue; }
        const ox = w[i * 2], oz = w[i * 2 + 1];
        if (ox !== ox) continue;
        const dx = cl(ox - x, -6, 6), dz = cl(oz - z, -6, 6);
        for (let k = 0; k < NP; k++) { p[k * 3] += dx * 0.6; p[k * 3 + 2] += dz * 0.6; }
        p[j] = ox; p[j + 2] = oz; v[j] *= -0.2; v[j + 2] *= -0.2;
      }
    }
    /* durulan gövde: kemikler kişinin yerine göre saklanır (kişi taşınırsa birlikte gider) */
    freeze() { const B = new Float32Array(224); this.pose(B); this.rest = B; this.done = false; this.rx = this.e.x; this.rz = this.e.y; }
    /* yatış yönü: kalçadan başa */
    dir() { const p = this.p; return Math.atan2(p[5] - p[2], p[3] - p[0]); }
    /* kemik matrisleri (dünya koordinatı) */
    pose(B) {
      const p = this.p, P = (i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]], D = (a, b) => [p[b * 3] - p[a * 3], p[b * 3 + 1] - p[a * 3 + 1], p[b * 3 + 2] - p[a * 3 + 2]];
      const zs = V3.norm(D(3, 4)), zh = V3.norm(D(9, 10)), up = D(0, 1);
      put(B, 0, 0, 1, up, zh, 0, P(0)); B.copyWithin(16, 0, 16); put(B, 2, 0, 1, up, zs, 1, P(1));
      put(B, 3, 1, 2, D(1, 2), zs, 1, P(1));
      for (const [u, l, a, b, c] of [[4, 5, 3, 5, 7], [6, 7, 4, 6, 8]]) { put(B, u, a, b, D(a, b), zs, a, P(a)); put(B, l, b, c, D(b, c), zs, b, P(b)); }
      for (const [u, l, k, a, b, c] of [[8, 9, 12, 9, 11, 13], [10, 11, 13, 10, 12, 14]]) { put(B, u, a, b, D(a, b), zh, a, P(a)); put(B, l, b, c, D(b, c), zh, b, P(b)); B.copyWithin(k * 16, l * 16, l * 16 + 16); }
    }
    write(B, OX, OZ, breath) {
      if (this.rest) {
        B.set(this.rest);
        OX -= this.e.x - this.rx; OZ -= this.e.y - this.rz;
      } else this.pose(B);
      if (OX || OZ) for (let i = 0; i < 14; i++) { B[i * 16 + 12] -= OX; B[i * 16 + 14] -= OZ; }
      if (breath) B[2 * 16 + 13] += breath * 0.16;
    }
  }
  /* dinlenme duruşundaki (a→b) çubuğunu y, z yönlerine çeviren kemik matrisi; po dinlenme noktası pw'ye gider */
  const REST = new Map();
  function basis(y, z) {
    y = V3.norm(y);
    let x = V3.cross(y, z), l = V3.len(x);
    if (l < 1e-3) { x = V3.cross(y, [0.3, 0.2, 1]); l = V3.len(x); }
    x = [x[0] / l, x[1] / l, x[2] / l];
    return [x, y, V3.cross(x, y)];
  }
  function put(B, i, a, b, y, z, po, pw) {
    const k = a * 16 + b;
    let R = REST.get(k);
    if (!R) REST.set(k, R = basis(V3.sub(RP[b], RP[a]), [0, 0, 1]));
    const C = basis(y, z), o = i * 16, r = RP[po];
    for (let c = 0; c < 3; c++) for (let q = 0; q < 3; q++) B[o + c * 4 + q] = C[0][q] * R[0][c] + C[1][q] * R[1][c] + C[2][q] * R[2][c];
    for (let q = 0; q < 3; q++) B[o + 12 + q] = pw[q] - (B[o + q] * r[0] + B[o + 4 + q] * r[1] + B[o + 8 + q] * r[2]);
    B[o + 3] = B[o + 7] = B[o + 11] = 0; B[o + 15] = 1;
  }

  /* çizilen her insanın son karedeki kemikleri ve hızı: düşüş o duruştan ve o hızla başlar */
  function keep(e, B, OX, OZ, bound) {
    if (!e || !S.on) return;
    let L = e._b3;
    if (!L) { L = { B: new Float32Array(224), x: 0, z: 0, vx: 0, vz: 0, t: -9 }; Object.defineProperty(e, '_b3', { value: L, writable: true, configurable: true, enumerable: false }); }
    const dt = S.t - L.t, rx = B[16 + 12] + OX, rz = B[16 + 14] + OZ;
    if (dt > 0) {
      const k = dt < 0.2 ? 1 / dt : 0, dx = e.x - L.x, dz = e.y - L.z, ok = Math.abs(dx) < 40 && Math.abs(dz) < 40 ? k : 0;
      L.vx += (dx * ok - L.vx) * 0.5; L.vz += (dz * ok - L.vz) * 0.5; L.x = e.x; L.z = e.y;
    }
    L.B.set(B.subarray(0, 224));
    if (OX || OZ) for (let i = 0; i < 14; i++) { L.B[i * 16 + 12] += OX; L.B[i * 16 + 14] += OZ; }
    L.t = S.t; L.rx = rx; L.rz = rz; L.bound = bound;
  }
  const hide = (e, k, v) => { if (Object.getOwnPropertyDescriptor(e, k)) e[k] = v; else Object.defineProperty(e, k, { value: v, writable: true, configurable: true, enumerable: false }); };
  function drop(e) { const r = e._rag; if (r) { S.rags.delete(r); e._rag = null; } }
  /* Düşen, bayılan ya da ölen kişi. null dönerse hazır duruş çizilir. st: 'fall' (attan, koltuktan), 'drop' (vuruldu ya da
     bayıldı), 'lie' (yerde yatıyor), 'rise' (kalkıyor: bez bebekten duruşa karışır) */
  function person(e, st, o) {
    let r = e._rag;
    if (!S.on || !st || e.held) { if (r) drop(e); return null; }
    if (r && (Math.abs(e.x - r.sx) > 90 || Math.abs(e.y - r.sz) > 90)) { drop(e); r = null; }   // taşındı ya da ışınlandı
    if (st === 'rise') return r || null;
    if (!r && e.pose && st === 'lie' && e.dead) return lay(e);   // geride bırakıldığı duruşta (js/remains.js)
    if (!r) {
      const L = e._b3;
      if (!L || S.t - L.t > 0.25 || L.bound || (S.act || 0) >= (mobile() ? 2 : 5)) return null;
      const F = e.fall;
      r = new Rag(e, L.B, { vx: cl(L.vx, -260, 260), vz: cl(L.vz, -260, 260), x: e.x, z: e.y, soft: o.soft, tone: o.soft ? 0.7 : 1, ang: e.ang,
        steer: F ? () => e.fall ? [e.fall.x1 + Math.cos(e.fall.dir) * e.fall.roll * 0.6, e.fall.y1 + Math.sin(e.fall.dir) * e.fall.roll * 0.6] : null : null });
      if (L.laid) { L.laid = false; r.tone = 0.12; r.quiet = !F; }   // omuzdan, eyerden bırakıldı
      else if (F) { r.quiet = true; r.push(Math.cos(F.dir) * 34, 30, Math.sin(F.dir) * 34, 17, 400, 4.2); r.tone = 0.6; }
      else if (o.soft) { const a = o.dir || 0; r.push(Math.cos(a) * 16, 0, Math.sin(a) * 16, 20, 60); }
      else if (!e.kb) { const a = o.dir || 0; r.push(Math.cos(a) * 30, 0, Math.sin(a) * 30, 17, 60); }
      hide(e, '_rag', r); S.rags.add(r); S.act = (S.act || 0) + 1;
    }
    if (e.kb && !e.fall) {   // vuruşun savurması gövdeye geçer (kişi artık bez bebekle birlikte taşınır)
      const k = e.kb, pw = Math.hypot(k.vx, k.vy), blast = e._how === 'explosion', ram = e._how === 'trample';
      if (blast) { r.push(k.vx * 0.95, 55 + pw * 0.55, k.vy * 0.95, 11, 300, 1.9); r.tone *= 0.5; }
      else if (ram) { r.push(k.vx * 0.8, 36 + pw * 0.22, k.vy * 0.8, 6, 120, 2.4); r.tone *= 0.5; }
      else { r.push(k.vx * 0.52, 0, k.vy * 0.52, 16, 22); r.push(k.vx * 0.1, 0, k.vy * 0.1, 10, 400); }
      e.kb = null;
    }
    return r;
  }
  /* yerde duran ölünün duruşu: noktalar yerine göre, onda bir piksel (js/remains.js kaydeder) */
  function poseOf(e) {
    const r = e._rag; if (!r || !r.p || (!r.rest && r.t < 0.5)) return e.pose || null;
    const p = r.p, x = r.rest ? r.rx : e.x, z = r.rest ? r.rz : e.y, f = floorAt(x, z), o = [];
    for (let i = 0; i < NP; i++) o.push(Math.round((p[i * 3] - x) * 10), Math.round(cl(p[i * 3 + 1] - f, -20, 14) * 10), Math.round((p[i * 3 + 2] - z) * 10));
    return o.every(v => Math.abs(v) < 400) ? o : e.pose || null;
  }
  function lay(e) {
    const q = e.pose, r = Object.create(Rag.prototype), f = floorAt(e.x, e.y), p = new Float64Array(NP * 3); if (!Array.isArray(q) || q.length !== NP * 3) { e.pose = null; return null; }
    for (let i = 0; i < NP; i++) { p[i * 3] = e.x + q[i * 3] / 10; p[i * 3 + 1] = f + q[i * 3 + 1] / 10; p[i * 3 + 2] = e.y + q[i * 3 + 2] / 10; }
    Object.assign(r, { e, p, v: new Float64Array(NP * 3), g: new Float64Array(NP), wet: new Float64Array(NP), t: 9, still: 1, tone: 0, steer: null, first: 0x7fff, splashed: true, sx: e.x, sz: e.y, soft: true, a0: e.ang });
    r.mus = MUS.map(([a, b]) => Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]));
    hide(e, '_rag', r); S.rags.add(r); r.freeze(); return r;
  }
  /* Kalkarken: ilk üçte birde bez bebeğin duruşundan canlandırmanınkine karışır */
  const qa = new Float64Array(4), qb = new Float64Array(4);
  function quat(m, o, q) {
    const a = m[o], b = m[o + 1], c = m[o + 2], d = m[o + 4], e = m[o + 5], f = m[o + 6], g = m[o + 8], h = m[o + 9], i = m[o + 10], t = a + e + i;
    if (t > 0) { const s = Math.sqrt(t + 1) * 2; q[3] = s / 4; q[0] = (f - h) / s; q[1] = (g - c) / s; q[2] = (b - d) / s; }
    else if (a > e && a > i) { const s = Math.sqrt(1 + a - e - i) * 2; q[3] = (f - h) / s; q[0] = s / 4; q[1] = (d + b) / s; q[2] = (g + c) / s; }
    else if (e > i) { const s = Math.sqrt(1 + e - a - i) * 2; q[3] = (g - c) / s; q[0] = (d + b) / s; q[1] = s / 4; q[2] = (h + f) / s; }
    else { const s = Math.sqrt(1 + i - a - e) * 2; q[3] = (b - d) / s; q[0] = (g + c) / s; q[1] = (h + f) / s; q[2] = s / 4; }
  }
  function mixBones(A, B, k, piv, n) {
    for (let i = 0; i < n; i++) {
      const o = i * 16, P = piv[i], sc = Math.hypot(B[o], B[o + 1], B[o + 2]) || 1;
      const pt = (M, q) => M[o + q] * P[0] + M[o + 4 + q] * P[1] + M[o + 8 + q] * P[2] + M[o + 12 + q];
      const x = pt(A, 0) + (pt(B, 0) - pt(A, 0)) * k, y = pt(A, 1) + (pt(B, 1) - pt(A, 1)) * k, z = pt(A, 2) + (pt(B, 2) - pt(A, 2)) * k;
      quat(A, o, qa); quat(B, o, qb);
      let d = qa[0] * qb[0] + qa[1] * qb[1] + qa[2] * qb[2] + qa[3] * qb[3], sg = 1;
      if (d < 0) { d = -d; sg = -1; }
      let u = 1 - k, w = k;
      if (d < 0.9995) { const th = Math.acos(d), s = Math.sin(th); u = Math.sin(u * th) / s; w = Math.sin(w * th) / s; }
      w *= sg;
      let a = qa[0] * u + qb[0] * w, b = qa[1] * u + qb[1] * w, c = qa[2] * u + qb[2] * w, e = qa[3] * u + qb[3] * w;
      const l = Math.hypot(a, b, c, e) || 1; a /= l; b /= l; c /= l; e /= l;
      B[o] = (1 - 2 * (b * b + c * c)) * sc; B[o + 1] = 2 * (a * b + c * e) * sc; B[o + 2] = 2 * (a * c - b * e) * sc;
      B[o + 4] = 2 * (a * b - c * e) * sc; B[o + 5] = (1 - 2 * (a * a + c * c)) * sc; B[o + 6] = 2 * (b * c + a * e) * sc;
      B[o + 8] = 2 * (a * c + b * e) * sc; B[o + 9] = 2 * (b * c - a * e) * sc; B[o + 10] = (1 - 2 * (a * a + b * b)) * sc;
      B[o + 12] = x - (B[o] * P[0] + B[o + 4] * P[1] + B[o + 8] * P[2]);
      B[o + 13] = y - (B[o + 1] * P[0] + B[o + 5] * P[1] + B[o + 9] * P[2]);
      B[o + 14] = z - (B[o + 2] * P[0] + B[o + 6] * P[1] + B[o + 10] * P[2]);
    }
  }
  const tmpB = new Float32Array(224);
  function riseMix(e, B, OX, OZ, piv) {
    const r = e._rag, R = e.rise;
    if (!r) return;
    if (!R) { drop(e); return; }
    if (!r.up) { r.up = true; if (!r.rest) r.freeze(); if (R.k0 === 0) R.a0 = r.dir(); return riseMix2(e, r, R, B, OX, OZ, piv); }
    riseMix2(e, r, R, B, OX, OZ, piv);
  }
  function riseMix2(e, r, R, B, OX, OZ, piv) {
    const k = ease(cl(R.t / R.dur, 0, 1) / 0.42);
    if (k >= 1) { drop(e); return; }
    r.write(tmpB, OX, OZ, 0);
    mixBones(tmpB, B, k, piv, 14);
  }

  /* ================= devrilen at ve hayvan =================
     Ayaktayken ölen hayvan bir anda yan yatmaz: dizleri çözülür, ayakları kayarken yana devrilir, yere vurup bir kez
     hafifçe seker, boynu ve bacakları geriden gelir. u: 0 ayakta, 1 yatmış */
  function topple(e, big) {
    let q = e._top;
    if (!e.dead) { if (S.on) { if (!q) hide(e, '_top', q = { seen: 0 }); q.seen = S.t; q.a = 0; } return null; }
    if (!q || !S.on) return null;
    if (q.done) return null;
    if (!q.a) {
      if (S.t - q.seen > 0.3) { q.done = true; return null; }
      q.a = 0.10; q.w = 0.6; q.t = 0; q.leg = 0; q.lv = 0; q.nk = 0; q.nv = 0;
    }
    if (q.f !== S.f) {
      q.f = S.f;
      const n = Math.max(1, Math.ceil(S.dt * 120)), h = S.dt / n, H = big ? 24 : 13;
      for (let i = 0; i < n; i++) {
        q.w += (1.5 * GRAV / H * Math.sin(q.a) * (q.a < 0.5 ? 0.75 : 1) - q.w * 0.5) * h; q.a += q.w * h;
        if (q.a > Math.PI / 2) {
          q.a = Math.PI / 2;
          if (!q.hit) { q.hit = true; dust(e.x, e.y, big ? 16 : 7, big ? 1.5 : 0.8); Audio_.thud(big ? 0.4 : 0.18, e.x, e.y); if (big && Juice.motion && dist2(e.x, e.y, G.player.x, G.player.y) < 220 * 220) G.fx.shake = Math.max(G.fx.shake || 0, 2); q.lv += 5; q.nv += 6; }
          q.w = q.w > 0.7 ? -q.w * 0.13 : 0;
        }
        // bacaklar ve boyun gövdeyi geriden izler
        q.lv += ((Math.sin(q.a * 2) * 0.55 - q.leg) * 90 - q.lv * 7) * h; q.leg += q.lv * h;
        q.nv += ((Math.sin(q.a * 2) * 0.7 - q.nk) * 60 - q.nv * 5) * h; q.nk += q.nv * h;
      }
      q.t += S.dt;
      if (q.hit && q.w === 0 && Math.abs(q.lv) + Math.abs(q.nv) + Math.abs(q.leg) + Math.abs(q.nk) < 0.05 || q.t > 4) q.done = true;
    }
    return q;
  }

  /* ================= katı parçalar: tahta, taş, şapka =================
     Kutu gövdeler; köşeleri yere değince seker, sürtünür, durulur. Durunca uyur, ömrü bitince toprağa gömülüp silinir. */
  const mr = new Float32Array(16);
  class Body {
    constructor(mesh, h, p, v, w, o = {}) {
      this.mesh = mesh; this.p = p; this.v = v; this.w = w; this.o = o;
      const a = o.rot || [0, 0, 0];
      this.R = M4.mul(M4.rotY(a[1]), M4.mul(M4.rotX(a[0]), M4.rotZ(a[2])));
      this.e = o.e === undefined ? 0.32 : o.e; this.f = o.f || 0.55; this.air = o.air || 0.15; this.lift = o.lift || 0;
      this.off = o.off || [0, 0, 0]; this.life = o.life || 14; this.t = 0; this.sleep = false; this.st = 0;
      this.c = o.pts || [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => [x * h[0], y * h[1], z * h[2]])));
      this.I = 0.55 * (h[0] ** 2 + h[1] ** 2 + h[2] ** 2) + 0.05;
      this.B = new Float32Array(24 * 16); this.sync();
    }
    sync() {
      const B = this.B, R = this.R, o = this.off;
      B.set(R, 0);
      for (let k = 0; k < 3; k++) B[12 + k] = this.p[k] - (R[k] * o[0] + R[4 + k] * o[1] + R[8 + k] * o[2]);
      if (this.sink) B[13] -= this.sink;
    }
    step(dt) {
      this.t += dt;
      if (this.sleep) { if (this.t > this.life - 1.5) { this.sink = (this.t - this.life + 1.5) * 1.6; this.sync(); } return; }
      const p = this.p, v = this.v, w = this.w, n = Math.max(1, Math.min(6, Math.ceil(dt * 150))), h = dt / n, I = this.I;
      const g = floorAt(p[0], p[2]), dep = G.world.waterDepth(p[0], p[2]);
      for (let s = 0; s < n; s++) {
        const wet = dep > 3 && p[1] < g;
        v[1] -= GRAV * h * (1 - this.lift) * (wet ? 0.25 : 1);
        const k = 1 - (wet ? 4 : this.air) * h;
        v[0] *= k; v[1] *= k; v[2] *= k;
        if (this.lift) { const W = FX.wind || { x: 0, y: 0 }; v[0] += W.x * 26 * h; v[2] += W.y * 26 * h; }
        p[0] += v[0] * h; p[1] += v[1] * h; p[2] += v[2] * h;
        const L = Math.sqrt(w[0] * w[0] + w[1] * w[1] + w[2] * w[2]);
        if (L > 1e-4) {
          const a = L * h, x = w[0] / L, y = w[1] / L, z = w[2] / L, c = Math.cos(a), q = Math.sin(a), t = 1 - c;
          mr[0] = t * x * x + c; mr[1] = t * x * y + q * z; mr[2] = t * x * z - q * y; mr[4] = t * x * y - q * z; mr[5] = t * y * y + c; mr[6] = t * y * z + q * x;
          mr[8] = t * x * z + q * y; mr[9] = t * y * z - q * x; mr[10] = t * z * z + c; mr[15] = 1;
          this.R = M4.mul(mr, this.R);
        }
        const wd = 1 - 0.3 * h; w[0] *= wd; w[1] *= wd; w[2] *= wd;
        let deep = 0; const R = this.R, bed = dep > 3 ? g - Math.min(dep, 12) : g;
        for (const c of this.c) {
          const x = R[0] * c[0] + R[4] * c[1] + R[8] * c[2], y = R[1] * c[0] + R[5] * c[1] + R[9] * c[2], z = R[2] * c[0] + R[6] * c[1] + R[10] * c[2];
          const d = bed - p[1] - y;
          if (d <= 0) continue;
          if (d > deep) deep = d;
          const vx = v[0] + w[1] * z - w[2] * y, vy = v[1] + w[2] * x - w[0] * z, vz = v[2] + w[0] * y - w[1] * x;
          if (vy >= 0) continue;
          const e = vy < -26 ? this.e : 0, j = -(1 + e) * vy / (1 + (x * x + z * z) / I) * 0.5, lt = Math.sqrt(vx * vx + vz * vz), jt = Math.min(this.f * j, lt * 0.35);
          const jx = lt > 0.01 ? -vx / lt * jt : 0, jz = lt > 0.01 ? -vz / lt * jt : 0;
          v[0] += jx; v[1] += j; v[2] += jz;
          w[0] += (y * jz - z * j) / I; w[1] += (z * jx - x * jz) / I; w[2] += (x * j - y * jx) / I;
        }
        if (deep > 0) {
          p[1] += deep * 0.6;
          const q = 1 - 3.5 * h; w[0] *= q; w[1] *= q; w[2] *= q;
          if (!this.hit && this.o.onHit) this.o.onHit(this);
          this.hit = true;
        }
      }
      const slow = Math.abs(v[0]) + Math.abs(v[1]) + Math.abs(v[2]) < 9 && Math.abs(w[0]) + Math.abs(w[1]) + Math.abs(w[2]) < 1.6;
      this.st = this.hit && slow ? this.st + dt : 0;
      if (this.st > 0.35) this.sleep = true;
      this.sync();
    }
  }
  const boxKey = (h, c, mat) => 'pbox|' + h.map(v => v.toFixed(1)).join() + '|' + c + '|' + mat;
  function chunk(h, col, p, v, w, o = {}) {
    if (!S.on) return null;
    const cap = mobile() ? 16 : 48;
    if (S.bodies.length >= cap) S.bodies.shift();
    const mat = o.mat === undefined ? D3.MAT.PLANKH : o.mat;
    const b = new Body(null, h, p, v, w, o);
    b.key = boxKey(h, col, mat);
    b.make = () => {
      const m = new D3.Mesh(o.rock ? 400 : 64);
      m.set({ mat, flags: 0, wind: 0, bone: 0 });
      if (o.rock) m.ell(0, 0, 0, h[0], h[1], h[2], D3.C(col), { nu: 7, nv: 5, amp: 0.25, seed: h[0] * 7 }); else m.box(0, 0, 0, h[0], h[1], h[2], D3.C(col));
      return m;
    };
    S.bodies.push(b);
    return b;
  }
  /* savrulan parçalar: kind 'wood' tahta, 'rock' taş, 'metal' sac */
  const WOODS = ['#7a5636', '#8d6844', '#5f4229', '#9a7448'], ROCKS = ['#7d6a58', '#665546', '#8d7a66'], TINS = ['#55585e', '#3c3f45', '#6d7078'];
  function debris(kind, x, y, z, n, pw = 90, o = {}) {
    if (!S.on) return;
    if (mobile()) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i++) {
      const a = o.dir === undefined ? Math.random() * 6.283 : o.dir + rn(o.spread || 0.8), s = pw * (0.35 + Math.random() * 0.75), r = Math.floor(Math.random() * 3);
      const h = kind === 'wood' ? [[3.4, 0.45, 0.9], [2.2, 0.4, 0.8], [1.3, 0.5, 0.5]][r] : kind === 'metal' ? [[2.0, 0.25, 1.4], [1.2, 0.3, 0.8], [0.7, 0.7, 0.7]][r] : [[1.5, 1.1, 1.3], [1.0, 0.8, 0.9], [0.6, 0.5, 0.6]][r];
      const L = kind === 'wood' ? WOODS : kind === 'metal' ? TINS : ROCKS;
      chunk(h, o.col || L[Math.floor(Math.random() * L.length)], [x + rn(3), y + 2 + Math.random() * 4, z + rn(3)], [Math.cos(a) * s, (o.up || 95) * (0.5 + Math.random() * 0.8), Math.sin(a) * s], [rn(11), rn(11), rn(11)],
        { rock: kind === 'rock', mat: kind === 'wood' ? undefined : D3.MAT.SOLID, life: 9 + Math.random() * 9, rot: [rn(3), rn(3), rn(3)] });
    }
  }
  /* yerdeki ve uçan şapkalar: oyunun Juice.hats listesindeki her şapkaya bir gövde (yalnız 3B'de) */
  function hats(out, meshFor, OX, OZ, near) {
    for (const h of Juice.hats) {
      let b = h._b;
      if (!b) {
        if (!near(h.x, h.y, 20)) continue;
        const fly = h.age < 0.3, w = [rn(7), rn(9), rn(7)];
        b = new Body(null, [3.8, 1.2, 3.8], [h.x, floorAt(h.x, h.y) + (fly ? 25 : 1.2), h.y], fly ? [h.vx * 0.75, 45 + Math.random() * 40, h.vy * 0.75] : [0, 0, 0], fly ? w : [0, 0, 0],
          { rot: [0, -h.rot, 0], off: [0, 1.2, 0], air: 1.0, lift: 0.24, e: 0.12, pts: [[4, -1.1, 0], [-4, -1.1, 0], [0, -1.1, 4], [0, -1.1, -4], [0, 1.8, 0], [2.8, -1.1, 2.8], [-2.8, -1.1, -2.8]] });
        Object.defineProperty(h, '_b', { value: b, writable: true, configurable: true, enumerable: false });
        if (!fly) b.sleep = true;
        b.life = 1e9;
      }
      if (!b.sleep) { b.step(S.dt); h.x = b.p[0]; h.y = b.p[2]; h.z = 0; h.vz = 0; h.rot = -Math.atan2(-b.R[2], b.R[0]); }
      if (!near(h.x, h.y, 20)) continue;
      const mesh = meshFor('hat|' + h.hat + '|' + h.col, () => D3.hatMesh(h.hat, h.col));
      out.push({ mesh, bones: shift(b, OX, OZ) });
    }
  }
  function shift(b, OX, OZ) {
    if (!OX && !OZ) return b.B;
    const C = b.C || (b.C = new Float32Array(24 * 16));
    C.set(b.B); C[12] -= OX; C[14] -= OZ;
    return C;
  }

  /* ================= efekt tanecikleri =================
     Ateş topu, duman, toz, su, toprak, yaprak. Çizicinin son geçişinde (js/gl3d.js) derinliğe göre çizilir: binanın
     arkasındaki duman görünmez, yere değen toz yumuşar. g: yerçekimi payı, drag: hava, grow: büyüme, rest: yerde kalır,
     swirl: kıvrılma, k: biçim (0 bulut, 1 parça, 2 parıltı, 3 çizgi, 4 yerde halka, 5 damla) */
  function bit(o) {
    if (!S.on || S.bits.length >= (mobile() ? 260 : 1100)) return null;
    const q = S.pool.pop() || {};
    q.x = o.x; q.y = o.y; q.z = o.z; q.vx = o.vx || 0; q.vy = o.vy || 0; q.vz = o.vz || 0;
    q.s = o.s || 1; q.c = o.c || WHITE; q.a = o.a === undefined ? 1 : o.a; q.k = o.k || 0; q.d = o.d || 1; q.g = o.g === undefined ? 1 : o.g; q.drag = o.drag === undefined ? 0.4 : o.drag;
    q.grow = o.grow || 0; q.soft = o.soft || 0.5; q.t = -(o.wait || 0); q.seed = Math.random() * 50; q.swirl = o.swirl || 0; q.air = o.air || 0; q.rest = !!o.rest; q.lie = false;
    q.hot = o.hot || 0; q.in = o.in || 0.02; q.fade = o.fade || 1; q.glow = o.glow || 0; q.floor = o.floor === undefined ? null : o.floor; q.tail = o.tail || 0;
    S.bits.push(q);
    return q;
  }
  const WHITE = [1, 1, 1];
  function stepBits(dt) {
    const L = S.bits, W = FX.wind || { x: 0, y: 0 };
    let n = 0;
    for (let i = 0; i < L.length; i++) {
      const q = L[i];
      q.t += dt;
      if (q.t >= q.d) { S.pool.push(q); continue; }
      L[n++] = q;
      if (q.t < 0 || q.lie) continue;
      q.vy -= GRAV * q.g * dt;
      const k = Math.exp(-q.drag * dt);
      q.vx = q.vx * k + W.x * q.air * dt * 40; q.vy *= k; q.vz = q.vz * k + W.y * q.air * dt * 40;
      if (q.swirl) { const t = S.t * 0.9 + q.seed; q.vx += Math.sin(q.y * 0.06 + t * 1.7) * q.swirl * dt; q.vz += Math.cos(q.y * 0.05 + t * 1.3 + 2) * q.swirl * dt; }
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      if (q.g > 0.15 && q.vy < 0) {
        const f = q.floor !== null ? q.floor : floorAt(q.x, q.z);
        if (q.y < f + q.s * 0.3) {
          q.y = f + q.s * 0.3;
          if (q.rest) { q.vx *= 0.45; q.vz *= 0.45; q.vy *= -0.22; if (Math.abs(q.vy) < 6) q.lie = true; } else q.t = q.d;
        }
      }
    }
    L.length = n;
  }
  /* sıcak gazın rengi: sarı-beyazdan turuncuya, koyu dumana */
  const hc = [0, 0, 0];
  function heat(q) { const T = Math.exp(-q.t * q.hot * 0.46), f = T * T * T; hc[0] = 0.21 + 1.75 * f; hc[1] = 0.18 + 1.05 * f * T; hc[2] = 0.165 + 0.55 * f * f; return hc; }

  /* ---- hazır efektler ---- */
  const GROUND = { snow: [0.92, 0.94, 0.98], sand: [0.80, 0.66, 0.46], dirt: [0.66, 0.51, 0.36], grass: [0.60, 0.53, 0.38], mud: [0.38, 0.28, 0.20] };
  /* o noktadaki zeminin toz rengi; tozumayan yer (su, ıslak zemin, iç mekân) null */
  function soil(x, y) {
    const W = G.world, t = W.tileAtPx(x, y), c = typeof DUST_C !== 'undefined' && DUST_C[t];
    if (isWaterT(t)) return null;
    if (c) { const m = c.split(','); return [m[0] / 255, m[1] / 255, m[2] / 255]; }
    return t === T.SNOW ? GROUND.snow : t === T.MUD || t === T.SWAMP ? GROUND.mud : GROUND.dirt;
  }
  function dust(x, y, n = 10, k = 1, vx = 0, vy = 0, a = 0.30) {
    if (!S.on || (Juice.wet || 0) > 0.55) return;
    const c0 = soil(x, y);
    if (!c0) return;
    const z = floorAt(x, y);
    if (mobile()) n = Math.ceil(n * 0.4);
    for (let i = 0; i < n; i++) {
      const b = Math.random() * 6.283, s = 8 + Math.random() * 24, q = 0.88 + Math.random() * 0.24;
      bit({ x: x + rn(4 * k), y: z + 1.2, z: y + rn(4 * k), vx: Math.cos(b) * s * k + vx, vy: 6 + Math.random() * 16 * k, vz: Math.sin(b) * s * k + vy, s: (2.2 + Math.random() * 2.8) * k, c: [c0[0] * q, c0[1] * q, c0[2] * q], a, d: 0.9 + Math.random() * 1.1, g: 0.02, drag: 2.1, grow: 1.9, soft: 6, air: 1, swirl: 12, in: 0.08, fade: 1.3 });
    }
  }
  /* savrulan toprak: kürekten ya da patlamadan */
  function dirt(x, h, y, vx, vy, vz, n = 16, sp = 14, c0) {
    if (!S.on) return;
    const c = c0 || [0.36, 0.26, 0.18];
    if (mobile()) n = Math.ceil(n * 0.4);
    for (let i = 0; i < n; i++) {
      const k = 0.7 + Math.random() * 0.6;
      bit({ x: x + rn(1.2), y: h + rn(1), z: y + rn(1.2), vx: vx + rn(sp), vy: vy + rn(sp), vz: vz + rn(sp), s: 0.28 + Math.random() ** 3 * 0.9, c: [c[0] * k, c[1] * k, c[2] * k], k: 1, d: 3 + Math.random() * 3, rest: true, drag: 0.3 });
    }
  }
  /* suya düşme: taç biçiminde damlalar, su sisi, genişleyen halkalar */
  function splash(x, y, h, k = 1) {
    if (!S.on) return;
    if (h === undefined || h === null) h = floorAt(x, y);
    const m = mobile() ? 0.35 : 1;
    for (let i = 0; i < 90 * k * m; i++) {
      const a = Math.random() * 6.283, r = 1.5 + Math.random() * 5 * k, v = (20 + Math.random() * 40) * k;
      bit({ x: x + Math.cos(a) * r, y: h + 0.5, z: y + Math.sin(a) * r, vx: Math.cos(a) * v * 0.6, vy: (44 + Math.random() * 72) * k, vz: Math.sin(a) * v * 0.6, s: 0.45 + Math.random() ** 2 * 0.95, c: [0.90, 0.96, 0.99], a: 0.95, k: 5, d: 1.6, drag: 0.5, floor: h - 0.4, tail: 0.024 });
    }
    for (let i = 0; i < 20 * k * m; i++) bit({ x: x + rn(5 * k), y: h + 2, z: y + rn(5 * k), vx: rn(16), vy: 26 + Math.random() * 34 * k, vz: rn(16), s: 3.4 * (0.6 + k * 0.5), c: [0.92, 0.96, 0.98], a: 0.42, d: 0.6 + Math.random() * 0.4, g: 0.45, drag: 1.4, grow: 1.5, soft: 4, floor: h - 3 });
    rings(x, y, h, k);
  }
  function rings(x, y, h, k = 1, n = 3) {
    for (let i = 0; i < n; i++) bit({ x, y: h + 0.35, z: y, s: 3 + 2 * k, c: [0.93, 0.98, 1.0], a: 0.85, k: 4, d: 1.5 + 0.4 * i, g: 0, drag: 0, grow: 4.2 * k + 1.2, wait: i * 0.24, fade: 1.6, soft: 2 });
  }
  /* patlama: ateş topu yükselir, soğudukça koyu dumana döner; yerden toz halkası, kor ve toprak saçılır */
  function fireball(x, y, z, k = 1) {
    if (!S.on) return;
    const m = mobile() ? 0.3 : 1;
    bit({ x, y: z + 10, z: y, s: 34 * k, c: [2.4, 1.7, 0.9], a: 1, k: 2, d: 0.16, g: 0, glow: 1, soft: 14 });
    for (let i = 0; i < 95 * k * m; i++) {
      const a = Math.random() * 6.283, el = Math.asin(Math.random() * 0.96), v = (35 + Math.random() ** 0.6 * 125) * k, hot = Math.random();
      bit({ x: x + Math.cos(a) * 4, y: z + 4 + Math.random() * 7, z: y + Math.sin(a) * 4, vx: Math.cos(a) * Math.cos(el) * v, vy: Math.sin(el) * v * 0.95 + 24, vz: Math.sin(a) * Math.cos(el) * v,
        s: (4.4 + Math.random() * 5.5) * k, a: 0.42 + 0.3 * hot, d: 1.2 + Math.random() * 1.7, g: -0.085, drag: 2.7 + Math.random(), grow: 1.4 + Math.random(), soft: 7, swirl: 40, air: 0.6, hot: 0.9 + 6 * (1 - hot) ** 2.2, fade: 1.4 });
    }
    const c = soil(x, y) || [0.8, 0.86, 0.9];
    for (let i = 0; i < 22 * k * m; i++) {   // yerde yayılan toz halkası
      const a = i / (22 * k * m) * 6.283 + rn(0.15), v = 130 + Math.random() * 70;
      bit({ x: x + Math.cos(a) * 9, y: z + 2, z: y + Math.sin(a) * 9, vx: Math.cos(a) * v, vy: 5 + Math.random() * 12, vz: Math.sin(a) * v, s: 5.5, c, a: 0.36, d: 1.7, g: 0.01, drag: 2.4, grow: 2, soft: 7, swirl: 18, fade: 1.3 });
    }
    for (let i = 0; i < 34 * k * m; i++) {   // korlar
      const a = Math.random() * 6.283, v = 60 + Math.random() * 130;
      bit({ x, y: z + 6, z: y, vx: Math.cos(a) * v, vy: 60 + Math.random() * 130, vz: Math.sin(a) * v, s: 0.5 + Math.random() * 0.4, c: [2.6, 1.3, 0.4], a: 1, k: 3, d: 0.6 + Math.random() * 0.8, glow: 1, drag: 0.9, tail: 0.035, rest: true });
    }
    dirt(x, z + 2, y, 0, 100, 0, 46 * k, 78, [c[0] * 0.55, c[1] * 0.5, c[2] * 0.46]);
  }
  function leaves(x, h, y, n, cols, sp = 30) {
    if (!S.on) return;
    if (mobile()) n = Math.ceil(n * 0.35);
    for (let i = 0; i < n; i++) { const c = cols[Math.floor(Math.random() * cols.length)]; bit({ x: x + rn(9), y: h + rn(5), z: y + rn(9), vx: rn(sp), vy: 10 + Math.random() * sp, vz: rn(sp), s: 0.55 + Math.random() * 0.5, c, k: 1, d: 2.5 + Math.random() * 2.5, g: 0.10, drag: 1.7, swirl: 60, air: 1, rest: true }); }
  }

  /* nal vuruşu: tozda bulut, hızlandıkça kopan toprak; karda kar tozu, suda sıçrama */
  function hoof(x, y, c, s, k, t) {
    const bx = x - c * 9, by = y - s * 9, W = G.world;
    if (isWaterT(t)) { wade(x, y, 60 + k * 120, 6, Math.atan2(s, c)); if (k > 0.4) rings(x, y, W.groundZ(x, y), 0.5, 1); return; }
    if (!DUST_C[t] && !(W.season === 3)) { if (k > 0.3 && Math.random() < 0.6) { const g = soil(bx, by) || GROUND.dirt; dirt(bx, floorAt(bx, by) + 1, by, -c * 46 * k, 40 + 26 * k, -s * 46 * k, 1 + Math.round(k * 2), 16, [g[0] * 0.5, g[1] * 0.5, g[2] * 0.42]); } return; }
    dust(bx, by, 1 + Math.round(k * 2), 0.62 + k * 0.35, -c * 26 * k, -s * 26 * k, 0.22 + k * 0.08);
    if (k > 0.35) { const g = soil(bx, by); if (g) dirt(bx, floorAt(bx, by) + 1, by, -c * 50 * k, 34 + 30 * k, -s * 50 * k, 2, 14, [g[0] * 0.62, g[1] * 0.58, g[2] * 0.52]); }
  }
  /* suda yürüyen, yüzen, dörtnala geçen: hıza göre damla ve köpük */
  function wade(x, y, spd, r, a) {
    if (!S.on || spd < 14) return;
    const h = floorAt(x, y), k = cl(spd / 170, 0.08, 1), c = Math.cos(a), s = Math.sin(a), n = Math.round((2 + 13 * k) * (mobile() ? 0.4 : 1));
    for (let i = 0; i < n; i++) {
      const sd = Math.random() < 0.5 ? -1 : 1, v = 10 + 40 * k * Math.random();
      bit({ x: x + rn(r * 0.6) - s * sd * r * 0.4, y: h + 0.5, z: y + rn(r * 0.6) + c * sd * r * 0.4, vx: c * v * 0.7 - s * sd * v, vy: 16 + Math.random() * 62 * k, vz: s * v * 0.7 + c * sd * v, s: 0.28 + Math.random() * 0.34, c: [0.84, 0.93, 0.97], a: 0.85, k: 5, d: 1.1, drag: 0.5, floor: h - 0.3, tail: 0.02 });
    }
    if (k > 0.35) for (let i = 0; i < 2; i++) bit({ x: x + rn(r), y: h + 1.5, z: y + rn(r), vx: c * 20 * k, vy: 14 + 22 * k, vz: s * 20 * k, s: 1.8 + k, c: [0.88, 0.94, 0.96], a: 0.20, d: 0.5, g: 0.4, drag: 1.4, grow: 1.4, soft: 3, floor: h - 3 });
  }
  /* balta vuruşu: açık renk kıymıklar */
  function chips(x, y, ang, n) {
    const h = floorAt(x, y) + 7;
    for (let i = 0; i < n; i++) { const a = ang + Math.PI + rn(1.1), v = 26 + Math.random() * 60, q = 0.8 + Math.random() * 0.3; bit({ x, y: h + rn(1.5), z: y, vx: Math.cos(a) * v, vy: 22 + Math.random() * 62, vz: Math.sin(a) * v, s: 0.35 + Math.random() * 0.55, c: [0.84 * q, 0.62 * q, 0.38 * q], k: 1, d: 4 + Math.random() * 3, rest: true, drag: 0.6 }); }
  }
  const LEAVES = { pine: [[0.24, 0.38, 0.22], [0.30, 0.46, 0.27]], green: [[0.42, 0.55, 0.24], [0.52, 0.62, 0.28], [0.34, 0.47, 0.20]], fall: [[0.76, 0.50, 0.18], [0.66, 0.36, 0.14], [0.82, 0.62, 0.24]] };
  function leafCols(o) { const s = G.world.season; return o === O.DEAD ? [] : o === O.PINE || o === O.SNOWPINE ? LEAVES.pine : s === 2 ? LEAVES.fall : s === 3 ? [] : LEAVES.green; }
  /* devrilirken savrulan yapraklar ve yere çarpma */
  function shed(f, lean) {
    const L = leafCols(f.o);
    if (!S.on || !S.dt || !L.length || Math.random() > S.dt * 26) return;
    const d = Math.sin(lean) * 34, h = Math.cos(lean) * 34;
    leaves(f.x + Math.cos(f.angle) * d, floorAt(f.x, f.y) + h, f.y + Math.sin(f.angle) * d, 2, L, 26);
  }
  function timberHit(f) {
    const c = Math.cos(f.angle), s = Math.sin(f.angle), L = leafCols(f.o);
    for (let i = 0; i < 5; i++) { const d = 12 + i * 9; dust(f.x + c * d, f.y + s * d, 5, 1.0 + i * 0.12, rn(8), rn(8)); }
    if (L.length) for (const d of [26, 38]) leaves(f.x + c * d, floorAt(f.x + c * d, f.y + s * d) + 7, f.y + s * d, 26, L, 62);
    for (let i = 0; i < 4; i++) debris('wood', f.x + c * (16 + i * 8), floorAt(f.x, f.y) + 3, f.y + s * (16 + i * 8), 1, 40, { up: 55, col: '#71452b' });
    if (Juice.motion && dist2(f.x, f.y, G.player.x, G.player.y) < 300 * 300) G.fx.shake = Math.max(G.fx.shake || 0, 3.2);
  }
  /* elde kürek ya da kazma ile süren iş: her vuruşta toprak ya da taş kırığı savrulur */
  function workFx(g) {
    const P = g.player, w = UI.workTarget && UI.wActs(UI.workTarget)[0], id = w && w.toolId;
    if ((id !== 'shovel' && id !== 'pickaxe') || !P._hand3D) { S.wk = -1; return; }
    const n = Math.floor(UI.workT * (id === 'pickaxe' ? 1.85 : 1.3) - (id === 'pickaxe' ? 0.02 : 0.42));
    if (n === S.wk || n < 0) return;
    const first = S.wk === -1; S.wk = n;
    if (first && n > 0) return;
    const x = P.x + Math.cos(P.ang) * 9, y = P.y + Math.sin(P.ang) * 9, h = floorAt(x, y);
    if (id === 'shovel') { const a = P.ang + 1.9, g0 = soil(x, y) || GROUND.dirt; dirt(x, h + 5, y, Math.cos(a) * 34, 52, Math.sin(a) * 34, 22, 13, [g0[0] * 0.55, g0[1] * 0.5, g0[2] * 0.45]); dust(x, y, 2, 0.5, 0, 0, 0.18); }
    else { for (let i = 0; i < 7; i++) bit({ x, y: h + 4, z: y, vx: rn(60), vy: 20 + Math.random() * 60, vz: rn(60), s: 0.3 + Math.random() * 0.5, c: [0.55, 0.52, 0.49], k: 1, d: 3, rest: true }); for (let i = 0; i < 4; i++) bit({ x, y: h + 4, z: y, vx: rn(70), vy: 20 + Math.random() * 40, vz: rn(70), s: 0.4, c: [2.4, 1.6, 0.7], k: 3, d: 0.3, glow: 1, tail: 0.03 }); }
  }

  /* ================= bez: yüzdeki mendil ve çuval =================
     Verlet ağ. Üst kenarı başa (ya da boyna) bağlıdır, gerisi yerçekimi, rüzgâr, nefes ve başın hareketiyle sallanır; yüze,
     boyna ve göğse giremez. up: 0 boyunda bağlı duran mendil, 1 burnun üstüne çekilmiş maske. Konumlar başın dönme
     noktasına göre, dünya eksenlerinde tutulur. */
  const HEAD0 = [0, 18.6, 0];
  class Cloth {
    constructor(kind, v = kind === 'sack' ? 9 : 0) {
      this.v = v; this.V = MASKV[v] || MASKV[0]; this.long = !!this.V.long;
      this.kind = kind; this.sack = kind === 'sack';
      this.nu = this.sack ? 13 : 11; this.nv = this.sack ? 5 : 7;   // mendilin orta sütunu burnun sırtından, ikinci sırası burnun ucundan geçer
      const n = this.nu * this.nv;
      this.p = new Float64Array(n * 3); this.q = new Float64Array(n * 3); this.r = new Float64Array(n * 3);
      this.tail = this.sack ? null : [0, 1].map(() => ({ p: new Float64Array(12), q: new Float64Array(12) }));
      this.up = -1; this.h = null; this.mesh = new D3.Mesh(1600); this.gpu = null; this.B = new Float32Array(24 * 16);
    }
    /* dinlenme biçimi (başın dinlenme uzayında) */
    rest(up) {
      const r = this.r, nu = this.nu, nv = this.nv;
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const u = i / (nu - 1), v = j / (nv - 1), k = (j * nu + i) * 3;
        if (this.sack) {
          const a = u * 6.2832 + Math.PI, y = 22.2 - v * 5.4 + (1 - up) * 6.5, R = 3.05 + v * 0.3;
          r[k] = 0.15 + Math.cos(a) * R; r[k + 1] = y; r[k + 2] = Math.sin(a) * R * 0.96;
          continue;
        }
        const a = (u - 0.5) * 3.75, c = Math.cos(a), s = Math.sin(a), mid = Math.max(0, 1 - (Math.abs(u - 0.5) * 2) ** 1.5);
        // yüzde: burnun üstünden kulaklara; boyunda: gevşek halka, ucu göğse sarkar
        const tip = Math.max(0, 1 - Math.abs(u - 0.5) * 12), fx = 0.12 + c * 2.72 + tip * 0.46 * Math.exp(-(((v - 0.17) / 0.16) ** 2)), fz = s * 2.52, fy = 21.75 + 0.22 * (1 - c) + 0.2 * tip, fl = this.long ? 2.3 + 5.4 * mid : 1.1 + 4.1 * mid;
        const nx = -0.1 + c * 2.05, nz = s * 2.0, ny = 18.15 - 0.55 * c, nl = this.long ? 1.7 + 4.6 * mid : 0.9 + 3.0 * mid;
        const bulge = Math.sin(Math.PI * up) * 0.9 * Math.max(0, c);
        r[k] = nx + (fx - nx) * up + bulge + v * 0.10 * mid; r[k + 1] = ny + (fy - ny) * up - v * (nl + (fl - nl) * up); r[k + 2] = nz + (fz - nz) * up;
      }
    }
    step(M, Mc, dt, up, wind) {
      const { p, q, r, nu, nv } = this, h0 = this.h, hx = M[0] * HEAD0[0] + M[4] * HEAD0[1] + M[8] * HEAD0[2] + M[12], hy = M[1] * HEAD0[0] + M[5] * HEAD0[1] + M[9] * HEAD0[2] + M[13], hz = M[2] * HEAD0[0] + M[6] * HEAD0[1] + M[10] * HEAD0[2] + M[14];
      const W = (x, y, z, o, a) => { x -= HEAD0[0]; y -= HEAD0[1]; z -= HEAD0[2]; a[o] = M[0] * x + M[4] * y + M[8] * z; a[o + 1] = M[1] * x + M[5] * y + M[9] * z; a[o + 2] = M[2] * x + M[6] * y + M[10] * z; };
      if (up !== this.up) { this.rest(up); this.lens(); }
      const jump = !h0 || Math.abs(hx - h0[0]) + Math.abs(hy - h0[1]) + Math.abs(hz - h0[2]) > 30;
      const T = this.t3 || (this.t3 = new Float64Array(nu * 3));
      for (let i = 0; i < nu; i++) W(r[i * 3], r[i * 3 + 1], r[i * 3 + 2], i * 3, T);
      if (jump || this.up < 0) {
        for (let i = 0; i < nu * nv; i++) W(r[i * 3], r[i * 3 + 1], r[i * 3 + 2], i * 3, p);
        q.set(p);
        if (this.tail) for (let s = 0; s < 2; s++) for (let i = 0; i < 4; i++) { W(-2.4 - i * 0.2, 21.6 - i * 0.75, (s ? 0.5 : -0.5) * (1 + i * 0.3), i * 3, this.tail[s].p); this.tail[s].q.set(this.tail[s].p); }
      } else {
        // baş ilerleyince bez geride kalır (eylemsizlik)
        const k = 0.72, dx = cl(hx - h0[0], -5, 5) * k, dy = cl(hy - h0[1], -1.6, 5) * k, dz = cl(hz - h0[2], -5, 5) * k;
        for (let i = nu * 3; i < nu * nv * 3; i += 3) { p[i] -= dx; p[i + 1] -= dy; p[i + 2] -= dz; q[i] -= dx * 0.55; q[i + 1] -= dy * 0.55; q[i + 2] -= dz * 0.55; }
        if (this.tail) for (const c of this.tail) for (let i = 3; i < 12; i += 3) { c.p[i] -= dx; c.p[i + 1] -= dy; c.p[i + 2] -= dz; c.q[i] -= dx * 0.55; c.q[i + 1] -= dy * 0.55; c.q[i + 2] -= dz * 0.55; }
      }
      this.up = up; this.h = [hx, hy, hz];
      if (dt > 0) {
        const n = dt > 0.02 ? 3 : 2, h = dt / n, damp = Math.exp(-h * 5.5), t = S.t + (this.ph || (this.ph = Math.random() * 9));
        const br = this.sack ? 0 : Math.max(0, Math.sin(t * 1.9)) * 26 * up, gy = -120 * h * h, gust = 0.6 + 0.6 * Math.sin(t * 3.1) + 0.4 * Math.sin(t * 7.7);
        const wk = this.sack ? 85 : 85 - 50 * up, wx = wind.x * wk * gust, wz = wind.y * wk * gust, fx = M[0] * br, fy2 = M[1] * br, fz = M[2] * br, H = this.hl || (this.hl = [0, 0, 0]);
        for (let s = 0; s < n; s++) {
          for (let i = nu; i < nu * nv; i++) {
            const o = i * 3, v = Math.floor(i / nu) / (nv - 1), c = this.sack ? 0 : 1 - Math.abs((i % nu) / (nu - 1) - 0.5) * 2;
            const ax = (wx * v + fx * c * (1 - v * 0.5)) * h * h, az = (wz * v + fz * c * (1 - v * 0.5)) * h * h, ay = gy + fy2 * c * h * h;
            const nx = p[o] + (p[o] - q[o]) * damp + ax, ny = p[o + 1] + (p[o + 1] - q[o + 1]) * damp + ay, nz = p[o + 2] + (p[o + 2] - q[o + 2]) * damp + az;
            q[o] = p[o]; q[o + 1] = p[o + 1]; q[o + 2] = p[o + 2]; p[o] = nx; p[o + 1] = ny; p[o + 2] = nz;
          }
          for (let i = 0; i < nu * 3; i++) p[i] = T[i];
          for (let k = 0; k < 4; k++) {
            this.links(); this.collide(M, Mc, H);
          }
          if (this.tail) this.tails(h, damp, gy, wx, wz, W);
        }
      }
    }
    lens() {   // bağların dinlenme boyları (biçim değişince)
      const { r, nu, nv } = this, L = this.L || (this.L = []), A = (a, b, k) => { L.push(a * 3, b * 3, Math.hypot(r[a * 3] - r[b * 3], r[a * 3 + 1] - r[b * 3 + 1], r[a * 3 + 2] - r[b * 3 + 2]), k); };
      L.length = 0;
      // bez kendi üst kenarının üstüne katlanmaz: otururken, düşerken savrulsa da yüze yapışıp kalmaz
      const Y = this.Y || (this.Y = new Float64Array(nu * nv)), hold = this.sack ? 0.8 : 0.55; for (let c = 0; c < nu * nv; c++) { const t = r[c % nu * 3 + 1]; Y[c] = t - HEAD0[1] - (t - r[c * 3 + 1]) * hold; }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const c = j * nu + i;
        if (i + 1 < nu) A(c, c + 1, 1);
        if (j + 1 < nv) A(c, c + nu, 1);
        if (i + 1 < nu && j + 1 < nv) { A(c, c + nu + 1, 0.35); A(c + 1, c + nu, 0.35); }
        if (i + 2 < nu && j) A(c, c + 2, 0.12);
      }
      if (this.sack) for (let j = 1; j < nv; j++) L.push(j * nu * 3, (j * nu + nu - 1) * 3, 0.01, 1);
    }
    links() {
      const p = this.p, L = this.L, pin = this.nu * 3;
      for (let l = 0; l < L.length; l += 4) {
        const a = L[l], b = L[l + 1], dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, c = (d - L[l + 2]) / d * L[l + 3];
        const wa = a < pin ? 0 : b < pin ? 1 : 0.5, wb = b < pin ? 0 : a < pin ? 1 : 0.5;
        p[a] += dx * c * wa; p[a + 1] += dy * c * wa; p[a + 2] += dz * c * wa; p[b] -= dx * c * wb; p[b + 1] -= dy * c * wb; p[b + 2] -= dz * c * wb;
      }
    }
    /* baş ve boyun elipsoidi, göğüs: içeri giren nokta yüzeye itilir */
    collide(M, Mc, H) {
      const p = this.p, Y = this.Y, n = this.nu * this.nv * 3, dx = this.h[0], dy = this.h[1], dz = this.h[2];
      for (let i = this.nu * 3; i < n; i += 3) {
        const x = p[i], y = p[i + 1], z = p[i + 2];
        // başın yerel ekseni
        let lx = M[0] * x + M[1] * y + M[2] * z, ly = M[4] * x + M[5] * y + M[6] * z, lz = M[8] * x + M[9] * y + M[10] * z, hit = false; if (ly > Y[i / 3]) { ly = Y[i / 3]; hit = true; }
        const e = (cx, cy, rx, ry, rz) => { const a = (lx - cx) / rx, b = (ly - cy) / ry, c = lz / rz, d = a * a + b * b + c * c; if (d < 1 && d > 1e-6) { const s = 1 / Math.sqrt(d); lx = cx + (lx - cx) * s; ly = cy + (ly - cy) * s; lz *= s; hit = true; } };
        e(0.28, 2.95, 2.66, 3.0, 2.48); if (lx > 2) e(2.3, 2.52, 1.06, 0.8, 0.62); e(0.0, -0.4, 1.6, 2.4, 1.6);   // baş, burun, boyun
        if (hit) { p[i] = M[0] * lx + M[4] * ly + M[8] * lz; p[i + 1] = M[1] * lx + M[5] * ly + M[9] * lz; p[i + 2] = M[2] * lx + M[6] * ly + M[10] * lz; }
        // göğüs (gövde kemiği): düz bir elips silindir
        const wx = p[i] + dx - Mc[12], wy = p[i + 1] + dy - Mc[13], wz = p[i + 2] + dz - Mc[14], bx = Mc[0] * wx + Mc[1] * wy + Mc[2] * wz, by = Mc[4] * wx + Mc[5] * wy + Mc[6] * wz, bz = Mc[8] * wx + Mc[9] * wy + Mc[10] * wz;
        if (by < 17.6) {
          const a = bx / 2.95, c = bz / 4.6, d = a * a + c * c;
          if (d < 1 && d > 1e-6) { const k = 1 / Math.sqrt(d) - 1, ox = bx * k, oz = bz * k; p[i] += Mc[0] * ox + Mc[8] * oz; p[i + 1] += Mc[1] * ox + Mc[9] * oz; p[i + 2] += Mc[2] * ox + Mc[10] * oz; }
        }
      }
    }
    /* ensedeki düğümün iki ucu */
    tails(h, damp, gy, wx, wz, W) {
      const up = this.up, y = 18.0 + 3.6 * up, x = -1.9 - 0.5 * up;
      for (let s = 0; s < 2; s++) {
        const { p, q } = this.tail[s];
        for (let i = 3; i < 12; i += 3) for (let k = 0; k < 3; k++) { const v = p[i + k], a = k === 1 ? gy : (k ? wz : wx) * h * h * 1.6; p[i + k] = v + (v - q[i + k]) * damp + a; q[i + k] = v; }
        W(x, y, s ? 0.35 : -0.35, 0, p);
        for (let k = 0; k < 3; k++) for (let i = 3; i < 12; i += 3) { const dx = p[i] - p[i - 3], dy = p[i + 1] - p[i - 2], dz = p[i + 2] - p[i - 1], d = Math.hypot(dx, dy, dz) || 1e-6, c = (d - 0.78) / d; p[i] -= dx * c; p[i + 1] -= dy * c; p[i + 2] -= dz * c; }
      }
    }
    /* çizim ağı: iki yüzlü bez, açık renk kenar şeridi */
    build() {
      const V = this.V, K = V.k || (V.k = V.c.map(D3.C)), col = K[0], edge = K[1], two = K[2] || col, pt = V.p, mid = (this.nu - 1) / 2;
      const m = this.mesh, { p, nu, nv } = this;
      // köşeler, normaller ve desenin renkleri bir kez ayrılır, her karede yerinde yazılır (kişi başına karede 800 küçük dizi çöp oluyordu)
      const XP = this.XP || (this.XP = Array.from({ length: nu * nv }, () => [0, 0, 0])), P = (i) => XP[i]; for (let i = 0; i < nu * nv; i++) { const o = XP[i], k = i * 3; o[0] = p[k]; o[1] = p[k + 1]; o[2] = p[k + 2]; }
      m.count = 0; m.bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; m.boneMask = 0;
      m.set({ mat: D3.MAT.CLOTH, bone: 0, wind: 0, flags: D3.F.TWOSIDED | D3.F.NOOUTLINE * 0, param: 0 });
      const N = this.N || (this.N = Array.from({ length: nu * nv }, () => [0, 0, 0]));
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = P(j * nu + Math.max(0, i - 1)), b = P(j * nu + Math.min(nu - 1, i + 1)), c = P(Math.max(0, j - 1) * nu + i), d = P(Math.min(nv - 1, j + 1) * nu + i);
        const ux = d[0] - c[0], uy = d[1] - c[1], uz = d[2] - c[2], vx = b[0] - a[0], vy = b[1] - a[1], vz = b[2] - a[2], n = N[j * nu + i], o = P(j * nu + i);
        let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
        if (x * o[0] + z * o[2] < 0) { x = -x; y = -y; z = -z; } n[0] = x; n[1] = y; n[2] = z;
      }
      // bezin deseni: karo başına bir renk (js/wardrobe.js MASKV)
      const tone = (i, j) => { const h = Math.abs(i + 0.5 - mid); switch (pt) {
        case 1: return (i + j) % 2 && j > 0 ? two : col; case 2: return (i + j * 2) % 3 === 1 && j > 0 ? D3.mixc(col, two, 0.8) : col; case 3: return D3.mixc(col, two, 0.38 * ((i % 3 === 1) + (j % 2)));
        case 4: return j % 2 ? two : col; case 5: return (j === 2 && h < 3) || (j === 4 && h < 2) ? two : j === 3 && h < 3 ? (i % 2 ? two : col) : col; case 6: return j % 3 === 2 ? two : col;
        case 7: return j === 0 || (i + j) % 4 === 0 ? D3.mixc(col, two, 0.55) : col; case 8: return j === 2 && Math.abs(i - 6) < 3 ? two : (i + j) % 5 === 0 ? D3.shade(col, -0.18) : col; case 9: return (i * 3 + j * 5) % 7 === 0 ? two : (i + j) % 2 ? D3.shade(col, -0.09) : col; default: return col; } };
      const TN = this.TN || (this.TN = []);
      for (let j = 0; j + 1 < nv; j++) for (let i = 0; i + 1 < nu; i++) {
        const a = j * nu + i, b = a + 1, c = a + nu + 1, d = a + nu, C1 = TN[a] || (TN[a] = !this.sack && (j === nv - 2 || i === 0 || i === nu - 2) ? edge : tone(i, j));
        m.tri(P(a), P(b), P(c), N[a], N[b], N[c], C1); m.tri(P(a), P(c), P(d), N[a], N[c], N[d], C1);
      }
      if (this.sack) {   // çuvalın tepesi
        const R = this.M0, top = (a, v) => { const x = 0.15 + Math.cos(a) * 3.05 * v, z = Math.sin(a) * 2.93 * v, y = 22.2 + (1 - this.up) * 6.5 + 2.6 * Math.sqrt(Math.max(0, 1 - v * v * v)) - HEAD0[1]; return [R[0] * x + R[4] * y + R[8] * z, R[1] * x + R[5] * y + R[9] * z, R[2] * x + R[6] * y + R[10] * z]; };
        for (let i = 0; i < 12; i++) for (let k = 0; k < 3; k++) { const a0 = i / 12 * 6.2832, a1 = (i + 1) / 12 * 6.2832, v0 = 1 - k / 3, v1 = 1 - (k + 1) / 3, q = [top(a0, v0), top(a1, v0), top(a1, v1), top(a0, v1)], n = V3.norm(V3.add(V3.add(q[0], q[1]), V3.add(q[2], q[3]))); m.quad(q[0], q[1], q[2], q[3], i % 3 ? col : D3.shade(col, -0.08), n); }
        // torbanın iki köşesi ve boyundaki ip: kafaya geçirilmiş un çuvalı
        for (const sd of [-1, 1]) { const g = (x, y, z) => { y += (1 - this.up) * 6.5 - HEAD0[1]; return [R[0] * x + R[4] * y + R[8] * z, R[1] * x + R[5] * y + R[9] * z, R[2] * x + R[6] * y + R[10] * z]; }; m.tube(g(0.1, 24.0, sd * 1.5), g(0, 24.5, sd * 3.0), 0.85, 0.28, D3.shade(col, -0.1), { seg: 6 }); }
        { const j = (nv - 2) * nu, rope = D3.C('#b79c66'); for (let i = 0; i + 1 < nu; i++) { const a = P(j + i), b = P(j + i + 1), na = N[j + i], nb = N[j + i + 1]; m.tube([a[0] + na[0] * 0.18, a[1], a[2] + na[2] * 0.18], [b[0] + nb[0] * 0.18, b[1], b[2] + nb[2] * 0.18], 0.27, 0.27, rope, { seg: 5, caps: false }); } }
        // göz delikleri
        for (const sd of [-1, 1]) { const f = (x, y, z) => { y -= HEAD0[1]; y += (1 - this.up) * 6.5; return [R[0] * x + R[4] * y + R[8] * z, R[1] * x + R[5] * y + R[9] * z, R[2] * x + R[6] * y + R[10] * z]; }; m.quad(f(3.26, 21.9, sd * 0.45), f(3.26, 21.9, sd * 1.35), f(3.24, 22.7, sd * 1.3), f(3.24, 22.7, sd * 0.5), this.v === 10 ? [0.62, 0.54, 0.44] : [0.08, 0.06, 0.05], V3.norm([R[0], R[1], R[2]])); }
      } else {
        for (const c of this.tail) for (let i = 0; i < 9; i += 3) { const a = [c.p[i], c.p[i + 1], c.p[i + 2]], b = [c.p[i + 3], c.p[i + 4], c.p[i + 5]]; m.tube(a, b, 0.42 - i * 0.02, 0.44 - i * 0.03, i === 6 ? edge : col, { seg: 4, caps: false }); }
        const k = this.tail[0].p; m.ell(k[0], k[1], k[2], 0.62, 0.55, 0.7, D3.shade(col, -0.12), { nu: 6, nv: 4 });
      }
      const gl = D3.renderer.gl;
      if (!this.gpu || this.gpu.gl !== gl) this.gpu = new D3.GPUMesh(gl, m, gl.TRIANGLES);
      this.gpu.refill(m);
      this.B.fill(0); this.B[0] = this.B[5] = this.B[10] = this.B[15] = 1; this.B[12] = this.h[0]; this.B[13] = this.h[1]; this.B[14] = this.h[2];
      return this.gpu;
    }
    dispose() { if (this.gpu && this.gpu.gl === (D3.renderer && D3.renderer.gl)) this.gpu.dispose(); this.gpu = null; }
  }
  const CLOTHS = new Map();   // kişi → bez; uzun süre görünmeyen atılır
  /* kişinin bezini ilerletir ve çizer. kind: 'bandana' | 'sack', up: 0 boyunda, 1 yüzde */
  function cloth(e, kind, up, B, out, v = kind === 'sack' ? 9 : 0) {
    let c = CLOTHS.get(e);
    if (c && (c.kind !== kind || c.v !== v)) { c.dispose(); CLOTHS.delete(e); c = null; }
    if (!c) { if (CLOTHS.size >= (mobile() ? 1 : 6) && e !== G.player && !e.asP) return false; CLOTHS.set(e, c = new Cloth(kind, v)); }
    c.f = S.f; c.M0 = B.subarray(48, 64);
    c.step(B.subarray(48, 64), B.subarray(32, 48), S.dt, up, G.insideB ? { x: 0, y: 0 } : FX.wind);
    out.push({ mesh: c.build(), bones: c.B });
    return true;
  }

  /* ================= taşınan beden =================
     Omuzdaki ve atın sağrısındaki kişi ya da hayvan: gövdesi (kişide kalçası) taşıyana tutunur, gerisi bez bebektir. Kol,
     bacak, baş, boyun ve kuyruk yerçekimiyle sarkar; yürüyüşte, dönüşte, dörtnalda ve ani duruşta savrulur; taşıyanın
     sırtına, atın karnına çarpınca durur. Küçük av arka ayaklarından asılıdır, bütün gövdesiyle sallanır. Yerden alırken
     yerdeki duruşundan başlar, ata konurken omuzdan sağrıya savrulur, bırakılınca olduğu gibi yere yığılır.
     Tanecikler dünya konumundadır (verlet); tutunma noktaları (pin) taşıyanın kemiğinden gelir. */
  const LINK_H = (() => {   // insan bağları: ikiye katlanınca açmaya zorlayanlar (diz-boyun, el-kalça) olmadan
    const o = [];
    for (let i = 0; i < NL; i++) {
      const a = LINKS[i * 5], b = LINKS[i * 5 + 1]; if (b === 1 && a > 10 || b === 0 && a > 6 && a < 9) continue;
      const q = Array.from(LINKS.subarray(i * 5, i * 5 + 5)), arm = b === 7 && a === 3 || b === 8 && a === 4, leg = b === 13 && a === 9 || b === 14 && a === 10;
      if (arm) { q[2] = q[3] * 0.86; q[4] = 0.35; } else if (leg) { q[2] = q[3] * 0.76; q[4] = 0.35; }   // cansız kol ve bacak tek parça sarkar: dirsek, diz az bükülür
      o.push(...q);
    }
    return o;
  })();
  const flat = (R) => { const o = new Float64Array(R.length * 3); R.forEach((r, i) => o.set(r, i * 3)); return o; };
  const HUMAN_L = { n: NP, rest: flat(RP), rad: RR, w: RW, links: new Float64Array(LINK_H), pins: [0, 9, 10], hang: null,
    // [üst, orta, uç, bükülme yönü, yan eksenin iki ucu]; gevşek kol omuzdan döner, dirseğe yön konmaz
    hinge: [[9, 11, 13, 1, 9, 10], [10, 12, 14, 1, 9, 10]], tie: [[7, 8, 1.4], [13, 14, 2]], kick: [13, 14, 11, 12] };
  const ANIMAL_L = new WeakMap();
  /* hayvan tanecikleri iskeletinin eklemlerinden: 0 ense, 1 kafa eklemi, 2 burun, 3 kuyruk dibi, 4–5 kuyruk, sonra her
     bacak için kalça, diz, ayak. seg: kemik → iki tanecik */
  function animalLimp(sk) {
    let A = ANIMAL_L.get(sk);
    if (A) return A;
    const P = sk.piv, s = sk.s, R = [], rad = [], w = [], L = [], seg = {}, hinge = [], pins = [], hang = [], kick = [], tie = [], legs = [];
    const add = (r, q, m) => { R.push(r); rad.push(q * s); w.push(m); return R.length - 1; };
    const len = (a, b) => Math.hypot(R[a][0] - R[b][0], R[a][1] - R[b][1], R[a][2] - R[b][2]);
    const ln = (a, b, lo = 1, hi = 1, k = 1) => { const l = len(a, b); L.push(a, b, l * lo, l * hi, k); };
    if (sk.k === 'snake') {
      for (let i = 1; i <= 20; i++) add(P[i], 0.42, 1);
      add([P[10][0] + 0.5 * s, P[10][1], 0], 0.35, 1.2); add([P[20][0] - 0.5 * s, P[20][1], 0], 0.3, 1.2);
      for (const [o, tip] of [[0, 20], [10, 21]]) for (let k = 0; k < 10; k++) {
        const a = o + k, b = k < 9 ? a + 1 : tip; ln(a, b); seg[a + 1] = [a, b];
        if (k < 8) ln(a, a + 2, 0.72, 1, 0.6);
      }
      pins.push(0, 10);
    } else {
      const m = [P[16][0] + 1.9 * s, P[16][1] - 0.75 * s, 0], t2 = P[21] || P[20];
      add(P[2], 0.9, 0.5); add(P[16], 0.85, 0.7); add(m, 0.55, 0.9);
      add(P[7], 0.5, 0.5); add(P[20], 0.25, 1.4); add([t2[0] - 0.6 * s, t2[1] - 0.6 * s, 0], 0.2, 1.6);
      const n = sk.legs.length, hips = [];
      for (let j = 0; j < n; j++) {
        const h = add(P[3 + j], 0.5, 0.5), k = add(P[8 + j], 0.42, 1), f = add(P[12 + j], 0.38, 1.1), z = j % 2 ? 1 : -1;
        ln(h, k); ln(k, f); ln(h, f, 0.84, 1, 0.35); hips.push(h);
        seg[3 + j] = [h, k]; seg[8 + j] = [k, f]; kick.push(f);
        hinge.push([h, k, f, sk.legs[j].bend < 0 ? -1 : 1, z < 0 ? h : h - 3, z < 0 ? h + 3 : h]);
        if (n === 2 || j > 1) hang.push(f);
        legs.push([h, k, z, len(h, k), n === 2 || j > 1 ? -1 : 1], [h, f, z, len(h, f), n === 2 || j > 1 ? -1 : 1]);
      }
      const body = [0, 3, ...hips];
      for (let i = 0; i < body.length; i++) for (let j = i + 1; j < body.length; j++) ln(body[i], body[j]);
      ln(0, 1); ln(1, 2); ln(0, 2, 0.78, 1.02, 0.6); ln(1, 3, 0.86, 1.04, 0.5);
      for (const h of hips.slice(0, 2)) ln(1, h, 0.62, 1.12, 0.4);
      ln(3, 4); ln(4, 5);
      hips.forEach((h, j) => ln(h + 1, n === 2 || j < 2 ? 0 : 3, 0.7, 2.2, 0.4));   // diz enseye, kuyruk dibine katlanmaz
      seg[2] = [0, 1]; seg[16] = [1, 2]; if (sk.k !== 'chicken' && sk.k !== 'turkey') { seg[7] = [3, 4]; seg[20] = [4, 5]; }
      pins.push(...body);
      if (n === 4) tie.push([8, 11, 0.8 * s], [14, 17, 0.8 * s]); else tie.push([8, 11, 0.6 * s]);
    }
    A = { n: R.length, rest: flat(R), rad: new Float64Array(rad), w: new Float64Array(w), links: new Float64Array(L), pins, hang, hinge, tie, kick, legs: legs.length ? legs : null, seg, sk };
    ANIMAL_L.set(sk, A);
    return A;
  }
  const lm = new Float64Array(16), lt = [0, 0, 0], lb = new Float32Array(224);
  class Limp {
    constructor(spec, s) {
      const n = spec.n;
      this.spec = spec; this.s = s; this.t = S.t; this.kt = 1 + Math.random() * 2;
      this.p = new Float64Array(n * 3); this.v = new Float64Array(n * 3); this.q = new Float64Array(n * 3); this.g = new Float64Array(n).fill(-1e9);
      this.off = new Float64Array(n * 3); this.offT = 0; this.M = null; this.C = null; this.by = null; this.bob = 0; this.bv = 0; this.vy = 0; this.rv = [0, 0, 0];
    }
    /* taneciği M'nin dinlenme duruşuna koy */
    place(M, B) {
      const R = this.spec.rest, p = this.p;
      for (let i = 0; i < this.spec.n; i++) {
        const j = i * 3, b = B ? RB[i] * 16 : 0, A = B || M;
        for (let k = 0; k < 3; k++) p[j + k] = A[b + k] * R[j] + A[b + 4 + k] * R[j + 1] + A[b + 8 + k] * R[j + 2] + A[b + 12 + k];
      }
      this.v.fill(0);
    }
    /* o: { M gövdenin çerçevesi, at asılı avın tutulduğu nokta [x, y, z] ve ekseni, C çarpışan kapsüller (7'şerli), hold tutulan
       noktalar [tanecik a, b, pay, x, y, z, güç], side katlanan kişinin gövdesinin düştüğü yan [x, y, z, güç], floor yere değsin mi, calm dinlenme duruşuna dönme payı, live çırpınır } */
    step(dt, o) {
      dt += this.lag || 0; if (dt < 0.0025 && this.M) { this.lag = dt; this.t = S.t; return; } this.lag = 0;   // çok kısa adım (ağır çekim, yüksek Hz) birikir: düzeltme hıza çevrilince beden savrulurdu
      const X = this.spec, N = X.n, p = this.p, v = this.v, q = this.q, R = X.rest, s = this.s, hang = o.at, pins = hang ? X.hang : X.pins, M1 = o.M, M0 = this.M || M1, C1 = o.C, C0 = this.C && this.C.length === C1.length ? this.C : C1;
      const n = Math.max(1, Math.min(8, Math.ceil(dt * 170))), h = dt / n, rv = this.rv, L = X.links, nl = L.length / 5;
      if (o.floor) for (let i = 0; i < N; i++) this.g[i] = floorAt(p[i * 3], p[i * 3 + 2]) + X.rad[i] * s; else if (this.g[0] > -1e8) this.g.fill(-1e9);
      // taşıyanın hızı (hava onunla gider) ve düşey ivmesi (gövde sekip yerine oturur)
      const ry = (M1[13] - M0[13]) / dt, ay = cl((ry - this.vy) / dt, -900, 900); this.vy = ry;
      for (let k = 0; k < 3; k++) rv[k] = cl((M1[12 + k] - M0[12 + k]) / dt, -320, 320);
      if (o.live && (this.kt -= dt) < 0) { this.kt = 1.4 + Math.random() * 3.2; this.kn = 3 + (Math.random() * 3 | 0); this.kq = 0; }
      if (this.kn > 0 && (this.kq -= dt) <= 0) {   // bağlı ve ayık: çırpınır
        this.kn--; this.kq = 0.11 + Math.random() * 0.07;
        for (const i of X.kick) { v[i * 3] += rn(75); v[i * 3 + 1] += 25 + rn(55); v[i * 3 + 2] += rn(75); }
      }
      // taşıyanla birlikte katı gidiş (dönüşü de): her tanecik çerçevenin o noktadaki hızına doğru frenlenir (eklem sürtünmesi).
      // Uzuvlar kamçı gibi değil, ağır bir sarkaç gibi bir kez gidip gelir
      const rf = this.rf || (this.rf = new Float64Array(N * 3)), wig = o.wig ? o.wig : o.live && this.kn > 0 ? 2.5 : X.sk && X.sk.k === 'snake' ? 4 : 8;
      for (let i = 0; i < N; i++) {
        const j = i * 3, x = p[j] - M0[12], y = p[j + 1] - M0[13], z = p[j + 2] - M0[14], s2 = M0[0] * M0[0] + M0[1] * M0[1] + M0[2] * M0[2] || 1;
        const a = (x * M0[0] + y * M0[1] + z * M0[2]) / s2, b = (x * M0[4] + y * M0[5] + z * M0[6]) / s2, c = (x * M0[8] + y * M0[9] + z * M0[10]) / s2;
        for (let k = 0; k < 3; k++) rf[j + k] = cl((M1[12 + k] + M1[k] * a + M1[4 + k] * b + M1[8 + k] * c - p[j + k]) / dt, -380, 380);
      }
      // taşıyan duruyorsa beden de ağır ağır durulur (titremez)
      let mov = 0; for (let j = 0; j < N * 3; j++) mov = Math.max(mov, Math.abs(rf[j]), Math.abs(v[j]) * 0.27);
      this.calmT = mov < (o.wig ? 1.2 : 6) && !(this.kn > 0) && this.offT <= 0 ? (this.calmT || 0) + dt : 0;
      const jf = 1 - Math.exp(-(wig + 26 * cl((this.calmT - 0.35) / 0.5, 0, 1)) * h);
      for (let u = 1; u <= n; u++) {
        const f = u / n;
        this.bv += (-26 * 26 * this.bob - 2 * 0.55 * 26 * this.bv - ay * 0.8) * h; this.bob = cl(this.bob + this.bv * h, -0.25, 1.5);   // gövde ağır ağır oturur
        for (let k = 0; k < 16; k++) lm[k] = M0[k] + (M1[k] - M0[k]) * f;
        this.offT = Math.max(0, this.offT - h / 0.42);
        const ok = this.offT * this.offT * (3 - 2 * this.offT), arc = this.offT > 0 ? Math.sin(Math.PI * this.offT) * this.arc : 0;
        q.set(p);
        for (let j = 0; j < N * 3; j += 3) {
          v[j + 1] -= GRAV * h;
          for (let k = 0; k < 3; k++) { v[j + k] = cl(v[j + k] + (rf[j + k] - v[j + k]) * jf, -420, 420); p[j + k] += v[j + k] * h; }
        }
        for (let it = 0; it < 6; it++) {
          for (let l = 0; l < nl; l++) {
            const m = l * 5, a = L[m] * 3, b = L[m + 1] * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-5;
            const lo = L[m + 2] * s, hi = L[m + 3] * s, t = d < lo ? lo : d > hi ? hi : d;
            if (t !== d) this.pull(a, b, dx, dy, dz, (d - t) / d * L[m + 4]);
          }
          if (o.tied) for (const [a3, b3, r] of X.tie) { const a = a3 * 3, b = b3 * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-5; if (d > r * s) this.pull(a, b, dx, dy, dz, (d - r * s) / d * 0.8); }
          this.hinge();
          if (X.legs && !hang) this.splay();
          if (o.side) this.sides(o.side);
          if (o.calm) for (let i = 0; i < N; i++) { const j = i * 3; for (let k = 0; k < 3; k++) p[j + k] += (lm[k] * R[j] + lm[4 + k] * R[j + 1] + lm[8 + k] * R[j + 2] + lm[12 + k] - p[j + k]) * o.calm; }
          if (o.hold) for (const H of o.hold) {
            const a = H[0] * 3, b = H[1] * 3, w = H[2];
            for (let k = 0; k < 3; k++) { const e = (H[3 + k] - (M1[12 + k] - lm[12 + k]) - p[a + k] * (1 - w) - p[b + k] * w) * H[6]; p[a + k] += e; if (b !== a) p[b + k] += e; }
          }
          this.collide(C0, C1, f, it);
          for (const i of pins) {
            const j = i * 3;
            for (let k = 0; k < 3; k++) lt[k] = lm[k] * R[j] + lm[4 + k] * R[j + 1] + lm[8 + k] * R[j + 2] + lm[12 + k];
            if (hang) { const z = i === pins[0] ? -0.3 : 0.3; for (let k = 0; k < 3; k++) lt[k] += (hang[k] - (M1[12 + k] - lm[12 + k]) + hang[3 + k] * z - lt[k]) * hang[6]; }
            else lt[1] += this.bob * (o.stiff ? 0.4 : 1);
            lt[1] += arc;
            for (let k = 0; k < 3; k++) p[j + k] = lt[k] + this.off[j + k] * ok;
          }
        }
        for (let j = 0; j < N * 3; j++) v[j] = (p[j] - q[j]) / h;
      }
      this.M = Float64Array.from(M1); this.C = C1; this.t = S.t;
    }
    pull(a, b, dx, dy, dz, c) {
      const p = this.p, W = this.spec.w, wa = W[a / 3], wb = W[b / 3], k = c / (wa + wb), ka = k * wa, kb = k * wb;
      p[a] += dx * ka; p[a + 1] += dy * ka; p[a + 2] += dz * ka; p[b] -= dx * kb; p[b + 1] -= dy * kb; p[b + 2] -= dz * kb;
    }
    /* diz yalnız kendi yönüne bükülür: yön, uzvun kendi doğrultusundan ve iki yanın ekseninden */
    hinge() {
      const p = this.p, m = 0.04 * this.s;
      for (const H of this.spec.hinge) {
        const a = H[0] * 3, b = H[1] * 3, c = H[2] * 3, l = H[4] * 3, r = H[5] * 3;
        const lx = p[a] - p[c], ly = p[a + 1] - p[c + 1], lz = p[a + 2] - p[c + 2], zx = p[r] - p[l], zy = p[r + 1] - p[l + 1], zz = p[r + 2] - p[l + 2];
        let fx = ly * zz - lz * zy, fy = lz * zx - lx * zz, fz = lx * zy - ly * zx;
        const e = Math.sqrt(fx * fx + fy * fy + fz * fz);
        // uzuv yan eksene koşutken bükülme yönü belirsizdir: orada bağ gevşer (yoksa yön her adımda ters dönüp titretir)
        const w0 = cl((e / (Math.sqrt((lx * lx + ly * ly + lz * lz) * (zx * zx + zy * zy + zz * zz)) || 1) - 0.3) / 0.4, 0, 1);
        if (!w0) continue;
        fx /= e; fy /= e; fz /= e;
        const d = ((p[b] - (p[a] + p[c]) / 2) * fx + (p[b + 1] - (p[a + 1] + p[c + 1]) / 2) * fy + (p[b + 2] - (p[a + 2] + p[c + 2]) / 2) * fz) * H[3];
        if (d >= m) continue;
        const k = (m - d) * H[3] * 0.5 * w0, w = k * 0.45;
        p[b] += fx * k; p[b + 1] += fy * k; p[b + 2] += fz * k;
        p[a] -= fx * w; p[a + 1] -= fy * w; p[a + 2] -= fz * w; p[c] -= fx * w; p[c + 1] -= fy * w; p[c + 2] -= fz * w;
      }
    }
    /* ikiye katlanan kişi: gövdesi bir yanda (S), bacakları öbür yanda kalır; savrulurken dik durup yanlış yana devrilmez */
    sides(S3) {
      const p = this.p, s = this.s;
      for (const [a3, b3, m] of [[0, 1, 2.6], [0, 15, 2], [9, 11, -1.2], [10, 12, -1.2]]) {
        const a = a3 * 3, b = b3 * 3, d = (p[b] - p[a]) * S3[0] + (p[b + 1] - p[a + 1]) * S3[1] + (p[b + 2] - p[a + 2]) * S3[2], e = (m > 0 ? Math.max(0, m * s - d) : Math.min(0, m * s - d)) * 0.12 * (S3[3] === undefined ? 1 : S3[3]);
        if (e) for (let k = 0; k < 3; k++) p[b + k] += S3[k] * e;
      }
    }
    /* hayvanın bacağı yana az açılır, karnın altına az girer: önler öne, arkalar arkaya sarkar */
    splay() {
      const p = this.p, s = this.s;
      for (const [h, i, sd, len, fr] of this.spec.legs) {
        const a = h * 3, j = i * 3, dx = p[j] - p[a], dy = p[j + 1] - p[a + 1], dz = p[j + 2] - p[a + 2];
        const z = (dx * lm[8] + dy * lm[9] + dz * lm[10]) * sd, x = (dx * lm[0] + dy * lm[1] + dz * lm[2]) * fr;
        const ez = (z - cl(z, -0.12 * len * s, 0.32 * len * s)) * -0.5 * sd, ex = (x - Math.max(x, -0.1 * len * s)) * -0.5 * fr;
        const y = dx * lm[4] + dy * lm[5] + dz * lm[6], ey = Math.min(0, 0.05 * len * s - y) * 0.5;   // kalçasının üstüne kalkmaz
        if (ez || ex || ey) for (let k = 0; k < 3; k++) p[j + k] += lm[8 + k] * ez + lm[k] * ex + lm[4 + k] * ey;
      }
    }
    /* taşıyanın gövdesi (kapsüller) ve yer: içine giren tanecik yüzeye çıkar, sürtünür */
    collide(C0, C1, f, it) {
      const p = this.p, q = this.q, N = this.spec.n, rad = this.spec.rad, s = this.s, rv = this.rv;
      for (let c = 0; c < C1.length; c += 7) {
        const ax = C0[c] + (C1[c] - C0[c]) * f, ay = C0[c + 1] + (C1[c + 1] - C0[c + 1]) * f, az = C0[c + 2] + (C1[c + 2] - C0[c + 2]) * f;
        const ux = C0[c + 3] + (C1[c + 3] - C0[c + 3]) * f - ax, uy = C0[c + 4] + (C1[c + 4] - C0[c + 4]) * f - ay, uz = C0[c + 5] + (C1[c + 5] - C0[c + 5]) * f - az, uu = ux * ux + uy * uy + uz * uz || 1e-6;
        for (let i = 0; i < N; i++) {
          const j = i * 3, k = cl(((p[j] - ax) * ux + (p[j + 1] - ay) * uy + (p[j + 2] - az) * uz) / uu, 0, 1);
          const dx = p[j] - ax - ux * k, dy = p[j + 1] - ay - uy * k, dz = p[j + 2] - az - uz * k, r = C1[c + 6] + rad[i] * s, dd = dx * dx + dy * dy + dz * dz;
          if (dd >= r * r) continue;
          const d = Math.sqrt(dd) || 1e-4, e = (r - d) / d;
          p[j] += dx * e; p[j + 1] += dy * e; p[j + 2] += dz * e;
          if (it === 0) for (let m = 0; m < 3; m++) q[j + m] += (p[j + m] - q[j + m]) * 0.035;
        }
      }
      if (this.g[0] > -1e8) for (let i = 0; i < N; i++) { const j = i * 3; if (p[j + 1] < this.g[i]) { const e = this.g[i] - p[j + 1]; if (e > SINK) q[j + 1] += e - SINK; p[j + 1] = this.g[i]; q[j] += (p[j] - q[j]) * 0.3; q[j + 2] += (p[j + 2] - q[j + 2]) * 0.3; } }
    }
    /* kemik matrisleri; OX, OZ sahnenin köşesi */
    write(B, OX, OZ, hang) {
      const X = this.spec, p = this.p, s = this.s;
      if (!X.sk) {
        const a = this.tmp || (this.tmp = { p: new Float64Array(NP * 3) });
        for (let j = 0; j < NP * 3; j++) a.p[j] = p[j] / s;
        Rag.prototype.pose.call(a, B);
        for (let i = 0; i < 14; i++) for (let c = 0; c < 4; c++) for (let k = 0; k < 3; k++) B[i * 16 + c * 4 + k] *= s;
      } else {
        const R = X.rest, par = X.sk.par, n = X.sk.n;
        if (X.sk.k === 'snake' || !hang) {
          const M = this.M; let x = 0, y = 0, z = 0;
          for (const i of X.pins) { const j = i * 3; x += p[j] - (M[0] * R[j] + M[4] * R[j + 1] + M[8] * R[j + 2] + M[12]); y += p[j + 1] - (M[1] * R[j] + M[5] * R[j + 1] + M[9] * R[j + 2] + M[13]); z += p[j + 2] - (M[2] * R[j] + M[6] * R[j + 1] + M[10] * R[j + 2] + M[14]); }
          for (let k = 0; k < 16; k++) B[k] = M[k];
          B[12] += x / X.pins.length; B[13] += y / X.pins.length; B[14] += z / X.pins.length;
        } else {   // asılı: gövde ense–kuyruk dibi doğrultusundan ve iki kalçadan
          const D = (A, a, b) => [A[b * 3] - A[a * 3], A[b * 3 + 1] - A[a * 3 + 1], A[b * 3 + 2] - A[a * 3 + 2]], C = basis(D(p, 3, 0), D(p, 6, 9)), Q = basis(D(R, 3, 0), D(R, 6, 9));
          for (let c = 0; c < 3; c++) { for (let k = 0; k < 3; k++) B[c * 4 + k] = C[0][k] * Q[0][c] + C[1][k] * Q[1][c] + C[2][k] * Q[2][c]; B[c * 4 + 3] = 0; }
          for (let k = 0; k < 3; k++) B[12 + k] = (p[k] + p[9 + k]) / 2 - (B[k] * (R[0] + R[9]) + B[4 + k] * (R[1] + R[10]) + B[8 + k] * (R[2] + R[11])) / 2;
          B[15] = 1;
        }
        for (let i = 1; i < n; i++) { const g = X.seg[i]; if (g) swing(B, i * 16, par[i] * 16, R, p, g[0] * 3, g[1] * 3); else B.copyWithin(i * 16, par[i] * 16, par[i] * 16 + 16); }
      }
      const n = X.sk ? X.sk.n : 14;
      for (let i = 0; i < n; i++) { B[i * 16 + 12] -= OX; B[i * 16 + 14] -= OZ; }
    }
  }
  /* kemik = üst kemiğin dönüşünü, dinlenmedeki a→b doğrultusunu taneciklerinkine getiren en kısa dönüşle çevir */
  function swing(B, o, r, R, p, a, b) {
    let ux = R[b] - R[a], uy = R[b + 1] - R[a + 1], uz = R[b + 2] - R[a + 2], tx = p[b] - p[a], ty = p[b + 1] - p[a + 1], tz = p[b + 2] - p[a + 2];
    let x = B[r] * ux + B[r + 4] * uy + B[r + 8] * uz, y = B[r + 1] * ux + B[r + 5] * uy + B[r + 9] * uz, z = B[r + 2] * ux + B[r + 6] * uy + B[r + 10] * uz;
    const l = Math.hypot(x, y, z) || 1, m = Math.hypot(tx, ty, tz) || 1; x /= l; y /= l; z /= l; tx /= m; ty /= m; tz /= m;
    const vx = y * tz - z * ty, vy = z * tx - x * tz, vz = x * ty - y * tx, c = Math.max(-0.999, x * tx + y * ty + z * tz), k = 1 / (1 + c);
    const q0 = c + vx * vx * k, q1 = vx * vy * k + vz, q2 = vx * vz * k - vy, q4 = vx * vy * k - vz, q5 = c + vy * vy * k, q6 = vy * vz * k + vx, q8 = vx * vz * k + vy, q9 = vy * vz * k - vx, q10 = c + vz * vz * k;
    for (let i = 0; i < 12; i += 4) { const e = B[r + i], f = B[r + i + 1], g = B[r + i + 2]; B[o + i] = q0 * e + q4 * f + q8 * g; B[o + i + 1] = q1 * e + q5 * f + q9 * g; B[o + i + 2] = q2 * e + q6 * f + q10 * g; B[o + i + 3] = 0; }
    for (let i = 0; i < 3; i++) B[o + 12 + i] = p[a + i] - (B[o + i] * R[a] + B[o + 4 + i] * R[a + 1] + B[o + 8 + i] * R[a + 2]);
    B[o + 15] = 1;
  }
  /* Taşınan beden bu karede: durumunu ilerletir, kemiklerini B'ye yazar. o (step'inkilere ek): sk hayvanın iskeleti (insanda
     yok), s ölçek, by taşıyan, pose() insanın hazır duruşunun kemikleri (dünyada), OX, OZ. Fizik yoksa false */
  function limp(e, B, o) {
    if (!S.on) return false;
    const spec = o.sk ? animalLimp(o.sk) : HUMAN_L;
    let L = e._limp, fresh = false;
    if (L && (L.spec !== spec || S.t - L.t > 0.4)) L = null;
    if (!L) {
      hide(e, '_limp', L = new Limp(spec, o.s));
      const r = !o.sk && e._rag;
      if (r && o.floor) {   // yerdeki bez bebek duruşundan kalkar
        L.p.set(r.p);
        if (r.rest) for (let i = 0; i < NP; i++) { L.p[i * 3] += o.gx - r.rx; L.p[i * 3 + 2] += o.gz - r.rz; }
        L.s = 1; L.shift(o.M, spec.pins, 26); L.offT = 0.999; L.hold = 1;
      } else { L.place(o.M, o.pose ? o.pose() : null); fresh = !o.floor; }
      if (r) drop(e);
      L.by = o.by;
    }
    const pins = o.at ? spec.hang : spec.pins;
    if (L.by !== o.by || L.hung !== !!o.at) {   // el değiştirdi: eski yerinden yenisine savrulur
      if (L.hung !== undefined || L.by !== o.by) { L.M = null; L.C = null; L.by = o.by; L.shift(o.M, pins, 80, o.at); }
      L.hung = !!o.at;
    }
    if (L.M && Math.hypot(o.M[12] - L.M[12], o.M[13] - L.M[13], o.M[14] - L.M[14]) > 60) {   // ışınlandı: bütünüyle taşınır
      for (let i = 0; i < spec.n; i++) for (let k = 0; k < 3; k++) L.p[i * 3 + k] += o.M[12 + k] - L.M[12 + k];
      L.M = null; L.C = null;
    }
    L.s += (o.s - L.s) * Math.min(1, S.dt * 6);
    if (L.hold && o.h !== undefined) { L.offT = Math.max(0, 1 - o.h * 1.15); if (o.h >= 0.87) L.hold = 0; L.arc = 0; }
    if (fresh) { L.s = o.s; const live = o.live; o.live = false; for (let i = 0; i < 90; i++) { L.calmT = -9; L.step(1 / 60, o); for (let j = 0; j < L.v.length; j++) L.v[j] *= 0.94; } o.live = live; L.v.fill(0); L.calmT = 0; }
    else if (S.dt > 0) L.step(S.dt, o);
    else if (!L.M) L.M = Float64Array.from(o.M);
    L.t = S.t;
    L.write(B, o.OX, o.OZ, !!o.at);
    if (!o.sk) {   // bırakılınca bu duruştan yere yığılır (person)
      keep(e, B, o.OX, o.OZ, false); const b = e._b3; b.vx = L.rv[0]; b.vz = L.rv[2]; b.laid = true;
    }
    return L;
  }
  /* ana menüdeki atın yükü (js/view3d.js saddleLoads): aynı bez bebek, oyunun dünyasına ve saatine bağlı değil. sk hayvanın
     iskeleti (insanda null), s ölçek */
  const loose = (sk, s) => new Limp(sk ? animalLimp(sk) : HUMAN_L, s);
  /* tutunma noktaları şimdiki yerinden M'dekine: aradaki fark offT söndükçe kapanır */
  Limp.prototype.shift = function (M, pins, far, at) {
    const R = this.spec.rest, p = this.p, o = this.off; let m = 0;
    o.fill(0);
    pins.forEach((i, n) => {
      const j = i * 3;
      for (let k = 0; k < 3; k++) { const T = at ? at[k] + at[3 + k] * (n ? 0.3 : -0.3) : M[k] * R[j] + M[4 + k] * R[j + 1] + M[8 + k] * R[j + 2] + M[12 + k]; o[j + k] = p[j + k] - T; m = Math.max(m, Math.abs(o[j + k])); }
    });
    this.arc = 4;
    if (m < far) this.offT = 1; else { o.fill(0); this.offT = 0; this.place(M); }
  };
  function sweepCloth() { if (S.f % 120) return; for (const [e, c] of CLOTHS) if (S.f - c.f > 240) { c.dispose(); CLOTHS.delete(e); } }

  /* ================= zemini izleme =================
     Zemin karo karodur: yol dümdüz, yanındaki karo bir basamak yüksek olabilir. Tekerlek ve toynak her basamağı kare kare
     izlerse kenarda hızlı giden bineğin eğimi titrer. Burada boy, eğim ve yatış, gövdenin bastığı dört noktadan alınıp
     salınımsız yumuşatılır; ölçü biraz ileriden alınır (hız × gecikme), böylece yokuşta geride kalıp zemine gömülmez.
     slot: aynı varlığın birden çok gövdesi (arabanın iki atı). hl, hw: yarı boy ve en. z(x, y): basılan yükseklik.
     Dönen: { y, pitch: burnun kalkıklığı, roll: sağ yanın yüksekliği (radyan) } */
  const RIDE_W = 13, RIDE_WS = [13, 11, 8.5];   // yumuşatmanın hızı (1/sn; boy, eğim, yatış): büyüdükçe zemini daha sıkı izler
  function ride(e, slot, x, z, ang, hl, hw, zf) {
    const key = '_rd_' + slot; let s = e[key]; if (s && s.f === S.f && S.f) return s;
    const c = Math.cos(ang), q = Math.sin(ang), dt = S.dt || 0, old = s && S.f - s.f < 4 && Math.abs(x - s.x) + Math.abs(z - s.z) < 40;
    if (!s) hide(e, key, s = { x, z, vx: 0, vz: 0, y: 0, pitch: 0, roll: 0, d: [0, 0, 0], f: -9 });
    if (old && dt > 0) { const k = s.n++ ? 1 - Math.exp(-dt * 12) : 1; s.vx += ((x - s.x) / dt - s.vx) * k; s.vz += ((z - s.z) / dt - s.vz) * k; } else if (!old) { s.vx = s.vz = 0; s.n = 0; }
    const L = 2 / RIDE_W, ox = x + cl(s.vx * L, -30, 30), oz = z + cl(s.vz * L, -30, 30), at = (u, w) => zf(ox + c * u - q * w, oz + q * u + c * w);
    const fl = at(hl, -hw), fr = at(hl, hw), rl = at(-hl, -hw), rr = at(-hl, hw), T = [(fl + fr + rl + rr) / 4, Math.atan((fl + fr - rl - rr) / (4 * hl)), Math.atan((fr + rr - fl - rl) / (4 * hw))], K = ['y', 'pitch', 'roll'];
    s.x = x; s.z = z; s.f = S.f;
    if (!old || !S.on) { for (let i = 0; i < 3; i++) { s[K[i]] = T[i]; s.d[i] = 0; } return s; }
    if (dt > 0) { for (let i = 0; i < 3; i++) { const w = RIDE_WS[i], E = Math.exp(-w * dt), d = s[K[i]] - T[i], m = (s.d[i] + w * d) * dt; s.d[i] = (s.d[i] - w * m) * E; s[K[i]] = T[i] + (d + m) * E; } }
    return s;
  }
  // bineğin o anki boyu (kamera izler); yakın zamanda çizilmediyse null
  function rideY(e) { const s = e && (e._rd_car || e._rd_wagon || e._rd_horse); return s && S.f - s.f < 3 ? s.y : null; }

  /* ================= araç yayları =================
     Gövde tekerleklerin üstünde yaylı durur: kalkışta kıçına oturur, frende burnuna yığılır, dönüşte dışa yatar, yolun
     bozukluğunda hafifçe sekip sallanır. Tekerlekler yerde kalır. k: yumuşaklık (at arabası 1, otomobil 0,8). */
  function susp(e, x, z, ang, k = 1) {
    let s = e._sus;
    if (!s) hide(e, '_sus', s = { ph: (e.id || 9) * 0.61, x, z, a: ang, vx: 0, vz: 0, ax: 0, az: 0, w: 0, d: 0, f: -1, m: M4.ident() });
    if (s.f === S.f) return s.m;
    const dt = S.dt; s.f = S.f;
    if (!S.on || dt <= 0) return s.m;
    let dx = x - s.x, dz = z - s.z;
    if (Math.abs(dx) + Math.abs(dz) > 60) { dx = dz = 0; s.vx = s.vz = 0; }
    s.x = x; s.z = z;
    const vx = dx / dt, vz = dz / dt, ax = (vx - s.vx) / dt, az = (vz - s.vz) / dt;
    const c = Math.cos(ang), q = Math.sin(ang), f = 1 - Math.exp(-dt * 6);
    s.ax += (cl(ax * c + az * q, -700, 700) - s.ax) * f; s.vx = vx; s.vz = vz;
    let da = ang - s.a; da = Math.atan2(Math.sin(da), Math.cos(da)); s.a = ang;
    s.w += (cl(da / dt, -6, 6) - s.w) * f;
    // yolun bozukluğu: hızlandıkça sıklaşmaz (salınım en çok saniyede bir iki kez), yola girip çıkınca da birden değişmez
    const v = Math.hypot(vx, vz); s.d += Math.min(v, 46) * dt; s.rg = s.rg === undefined ? 0.6 : s.rg + ((onRoad(x, z) ? 0.35 : 0.8) - s.rg) * (1 - Math.exp(-dt * 1.6));
    const n = (fr, o) => (D3.noise3(s.d * fr + o, s.ph, 0.5) - 0.5) * 2, r = cl(v / 55, 0, 1.15) * k * s.rg;
    const y = spring(s, 'qy', n(0.045, 1) * 0.6 * r, 1.9, 0.5, dt);
    const pz = spring(s, 'pz', cl(s.ax * 0.00034 * k, -0.075, 0.075) + n(0.04, 31) * 0.014 * r, 1.6, 0.48, dt);
    const pr = spring(s, 'px', cl(s.w * v * 0.00042 * k, -0.085, 0.085) + n(0.036, 57) * 0.016 * r, 1.5, 0.48, dt);
    s.y = y; s.pitch = pz; s.roll = pr;
    s.m = M4.mul(M4.translate(0, y, 0), M4.mul(M4.rotZ(pz), M4.rotX(pr)));
    return s.m;
  }
  /* biri basamağa bastı, oturdu, kapıyı çarptı: gövde o yana yatıp yaylanır (js/boarding.js) */
  function rock(e, side, k) { const s = e._sus; if (!s) return; if (s.px) s.px[1] += side * 0.24 * k; if (s.qy) s.qy[1] -= 3.4 * k; }
  function onRoad(x, y) { const t = G.world.tileAtPx(x, y); return t === T.ROAD || t === T.COBBLE || t === T.PAVE || t === T.BRIDGE || t === T.PLANK || t === T.ASPHALT; }

  /* ================= kare =================
     g.t oyun saatidir; ölüm ve bayılma ekranında dünya durduğu için gerçek zaman sayılır. */
  function begin(g, dt, near) {
    S.on = true; S.f = (S.f || 0) + 1; S.near = near;
    if (S.world !== g.world) { S.world = g.world; S.rags.clear(); S.bodies.length = 0; S.bits.length = 0; S.lt = g.t; }
    let d = g.state === 'faint' ? dt : g.t - (S.lt === undefined ? g.t : S.lt);
    S.lt = g.t;
    d = d > 0 ? Math.min(d, 0.06) : 0;
    S.dt = d; S.t += d;
    sweepCloth();
    if (!d) return;
    workFx(g);
    S.act = 0;
    for (const r of S.rags) {
      const e = r.e;
      if (e._rag !== r || e.remove) { S.rags.delete(r); continue; }
      if (r.rest) { if (!near(e.x, e.y, 200)) { if (e.dead) e.pose = poseOf(e); S.rags.delete(r); e._rag = null; } continue; }
      S.act++;
      const x0 = r.p[0], z0 = r.p[2];
      r.step(d);
      if (!(Math.abs(r.p[1] - floorAt(r.p[0], r.p[2])) < 220 && Math.abs(r.p[0] - x0) + Math.abs(r.p[2] - z0) < 60)) { S.rags.delete(r); e._rag = null; if (e._b3) e._b3.t = -9; continue; }   // fizik bozulduysa bırakılır: kişi yerinde hazır duruşuyla yatar
      // kişi (yer, etkileşim, üstünü arama) gövdeyle birlikte kayar; duvar durdurursa gövde de durur
      if (!e.fall && typeof e.move === 'function' && (e.dead || e.state === 'downed')) {
        const wx = r.p[0] - x0, wz = r.p[2] - z0;
        if (Math.abs(wx) + Math.abs(wz) > 0.01) {
          const ex = e.x, ey = e.y;
          e.move(wx, wz);
          const lx = e.x - ex - wx, lz = e.y - ey - wz;
          if (Math.abs(lx) + Math.abs(lz) > 0.02 && Math.abs(lx) + Math.abs(lz) < 20) for (let i = 0; i < NP; i++) { r.p[i * 3] += lx; r.p[i * 3 + 2] += lz; }
          r.sx = e.x; r.sz = e.y;
        }
      } else if (e.fall) { r.sx = e.x; r.sz = e.y; }
      if (r.done) r.freeze();
    }
    let n = 0;
    for (const b of S.bodies) { b.step(d); if (b.t < b.life && (b.t < 1 || near(b.p[0], b.p[2], 120))) S.bodies[n++] = b; }
    S.bodies.length = n;
    if (S.bits.length) stepBits(d);
  }
  function draw(out, meshFor, OX, OZ, near) {
    for (const b of S.bodies) if (near(b.p[0], b.p[2], 20)) out.push({ mesh: meshFor(b.key, b.make), bones: shift(b, OX, OZ) });
    hats(out, meshFor, OX, OZ, near);
  }
  /* taneciklerin ekran kartı dizisi: [x, y, z, boy], [r, g, b, a], [kuyruk xyz, biçim], [yumuşaklık, tohum, kendi ışığı, –] */
  function pack(buf, n, OX, OZ, lights) {
    for (const q of S.bits) {
      if (q.t < 0 || n >= buf.cap) continue;
      const k = q.t / q.d, a = q.a * Math.min(1, q.t / q.in) * (q.rest ? Math.min(1, (1 - k) * 6) : (1 - k) ** q.fade);
      if (a < 0.004) continue;
      const c = q.hot ? heat(q) : q.c;
      n = buf.add(n, q.x - OX, q.y, q.z - OZ, q.s * (1 + q.grow * Math.sqrt(k)), c[0], c[1], c[2], a, q.tail ? -q.vx * q.tail : 0, q.tail ? -q.vy * q.tail : 0, q.tail ? -q.vz * q.tail : 0, q.k, q.soft, q.seed, q.glow || (q.hot && c[0] > 0.6) ? 1 : 0);
    }
    return n;
  }
  const api = { S, rock, ride, rideY, spring, begin, draw, pack, keep, person, poseOf, riseMix, topple, chunk, debris, bit, dust, dirt, splash, rings, fireball, leaves, soil, hoof, wade, chips, shed, timberHit, cloth, Cloth, susp, onRoad, drop, mixBones, Rag, Body, Limp, limp, loose, GRAV, ease, hide,
    get on() { return !!S.on && G.settings.gfx === 2; }, off() { S.on = false; } };
  return api;
})();
