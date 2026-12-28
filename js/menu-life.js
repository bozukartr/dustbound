'use strict';
/* ==========================================================
   FRONTIER'S END — ana menüdeki kişi ve atın canlılığı (yalnız menüde; oyundaki bekleyiş js/models3d.js'dedir)
   Kişi: ağırlığını bir bacağından öbürüne verir (ayakları yerinde, dizleri kendiliğinden bükülür), soluk alır, bakışını gezdirir
   (önce gözü, sonra başı, en son gövdesi döner), göz kırpar. Arada cebinden sigarasını çıkarır, kibriti çakar, rüzgâra siper eder,
   içer, izmariti fırlatır; atına döner (adım atarak), yanağını sıvazlar. Kalan işlerin sırası her turda ve saate göre değişir:
   şapkasına dokunur, saatine bakar, ensesini ovar, kemerini çeker, kollarını kavuşturur, çakıl tekmeler; öğle sıcağında alnını
   siler, soğukta ellerini ovup üfler, esner.
   At: bacak dinlendirir, sinek kovalar, başını silker, silkinir, ön ayağıyla eşeler, yeri koklar, sahibine sokulur, uyuklar.
   Son kayıttaki yükü eyerinin arkasındadır ve fiziği vardır (js/view3d.js saddleLoads): at kıpırdadıkça, rüzgâr estikçe sallanır.
   Matara ve bağların uçları da iptir.
   Çevresi hayatına göredir: fakirin çıkını, işini bilenin yatak rulosu, zenginin deri sandığı ve para kasası; iyi ünlünün
   çevresinde serçeler, kötü ünlünün çevresinde kargalar ve kendi ilanı.
   Duruşlar saniyeye (t) bağlıdır: aynı t aynı duruşu verir. Fizik önceki kareden sürer; zaman atlarsa yeniden durulur.
   ========================================================== */
const MenuLife = (() => {
  const S = Math.sin, C = Math.cos, PI = Math.PI, ez = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * v * (v * (v * 6 - 15) + 10); }, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), rn = (n, s) => { const v = S(n * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
  /* dilim dilim değişen değer: her dilimin başında yeni değerine sür saniyede süzülür, sonra bekler */
  const hold = (t, per, s, dur, f = (v) => v) => { const n = Math.floor(t / per), u = t - n * per, a = f(rn(n - 1, s), n - 1), b = f(rn(n, s), n), k = ez(0, dur, u); return Array.isArray(b) ? mix(a, b, k) : a + (b - a) * k; };
  /* anahtar kareler: [[an, [x, y, z]], …]; aralar yumuşak */
  const track = (K, u) => { if (u <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (u < K[i][0]) return mix(K[i - 1][1], K[i][1], ez(K[i - 1][0], K[i][0], u)); return K[K.length - 1][1]; };
  const bump = (u, a, b, c, d) => ez(a, b, u) * (1 - ez(c, d, u));
  const YAW = -PI / 2 - 0.55, HY = PI - 0.30, HP = [3.5, 0, -11];   // kişinin ve atın yönü, atın yeri

  /* ---------------- işler: [ad, başlangıç, süre] bir turda ---------------- */
  const LOOP = 122, SMOKE = [5, 34.5], DRAG = [12.4, 18.8, 25.2], PET = [51, 11.5], KS = 0.823;
  const DUR = { hat: 3.2, watch: 4.4, neck: 4.4, roll: 3.6, brow: 4.8, warm: 6.2, yawn: 4.6, belt: 3.4, scuff: 5.6, arms: 9.4 };
  const FINGER = [1.25, 8.9, 4.2], GRIP = 0.80, UNDER = 0.55, CIG = 0.8, MATCH = 1.05;   // parmak uçları (ön kolun ekseninde), sigaranın tutulduğu yer, içerken elin altta kalma payı (sigarayı kapatmasın), sigaranın ve kibritin boyu
  const isCold = (h) => h < 8.2 || h > 20.3;
  /* n: tur, hr: saat. Sigara ve atını sevme hep vardır; aradaki boşluklara sıra her turda başka */
  const plan = (F, n, hr) => {
    const P = ['hat', 'roll', 'scuff', 'belt', 'arms', F.w >= 2 ? 'watch' : 'neck'].map((a, i) => [rn(n, i + 40), a]); if (isCold(hr)) P.push([-1, 'warm'], [rn(n, 50) * 0.7, 'yawn']); else if (hr > 10.5 && hr < 17) P.push([-1, 'brow']);
    P.sort((a, b) => a[0] - b[0]); if (P[0][1] === 'arms') P.push(P.shift()); return [['smoke', ...SMOKE], ['pet', ...PET], ...[43.2, 66.2, 88.6, 101, 111.4, 77].map((a, i) => [P[i][1], a + rn(n, i + 60) * 0.6, DUR[P[i][1]]])];
  };

  /* gevşek ip: tanecikleri dünyadadır, atın gövdesine yaslanır. tip: ucuna asılı şey (matara) */
  class Rope {
    constructor(n, len, make) { this.n = n; this.len = len; this.p = new Float64Array(n * 3 + 3); this.q = new Float64Array(n * 3 + 3); this.bones = new Float32Array(24 * 16); this.mesh = make; }
    step(HB, at, dt, drag = 1.6, r = 0.2, wind = 0) {
      const M = D3.M4, a = M.xform(HB, at), n = this.n, p = this.p, q = this.q, L = this.len * KS, c0 = M.xform(HB, [-8.4, 21.3, 0]), c1 = M.xform(HB, [6, 21, 0]), cr = 5.45 * KS + r, cx = c1.map((v, i) => v - c0[i]), cc = cx[0] ** 2 + cx[1] ** 2 + cx[2] ** 2;
      if (dt < 0) { for (let i = 0; i <= n; i++) { p[i * 3] = a[0]; p[i * 3 + 1] = a[1] - i * L; p[i * 3 + 2] = a[2]; } q.set(p); dt = 1; }
      const st = Math.min(90, Math.max(1, Math.ceil(dt * 100))), h = Math.min(dt / st, 1 / 60), a0 = [p[0], p[1], p[2]], k = Math.exp(-drag * h);
      for (let s = 1; s <= st; s++) {
        for (let i = 1; i <= n; i++) for (let j = 0; j < 3; j++) { const o = i * 3 + j, v = (p[o] - q[o]) * k; q[o] = p[o]; p[o] += v - (j === 1 ? 150 * h * h : j === 0 ? -wind * h * h : 0); }
        for (let j = 0; j < 3; j++) p[j] = q[j] = a0[j] + (a[j] - a0[j]) * s / st;
        for (let it = 0; it < 8; it++) for (let i = 1; i <= n; i++) {
          const o = i * 3, b = o - 3, d = [p[o] - p[b], p[o + 1] - p[b + 1], p[o + 2] - p[b + 2]], l = Math.hypot(...d) || 1e-5, e = (l - L) / l, w = i === 1 ? 1 : 0.5; for (let j = 0; j < 3; j++) { p[o + j] -= d[j] * e * w; if (i > 1) p[b + j] += d[j] * e * 0.5; }
          const g = [p[o] - c0[0], p[o + 1] - c0[1], p[o + 2] - c0[2]], u = clamp((g[0] * cx[0] + g[1] * cx[1] + g[2] * cx[2]) / cc, 0, 1), f = g.map((v, j) => v - cx[j] * u), m = Math.hypot(...f), R = cr + (i === n && this.tip ? this.tip : 0); if (m < R && m > 1e-4) for (let j = 0; j < 3; j++) p[o + j] += f[j] * (R - m) / m;
        }
      }
      const side = [HB[0] / KS, HB[1] / KS, HB[2] / KS]; for (let i = 0; i < n; i++) { const b = i * 3, y = [p[b] - p[b + 3], p[b + 1] - p[b + 4], p[b + 2] - p[b + 5]], l = Math.hypot(...y) || 1; for (let j = 0; j < 3; j++) y[j] /= l; const e = side[0] * y[0] + side[1] * y[1] + side[2] * y[2], x = side.map((v, j) => v - y[j] * e), m = Math.hypot(...x) || 1; for (let j = 0; j < 3; j++) x[j] /= m; const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; this.bones.set([x[0] * KS, x[1] * KS, x[2] * KS, 0, y[0] * KS, y[1] * KS, y[2] * KS, 0, z[0] * KS, z[1] * KS, z[2] * KS, 0, p[b], p[b + 1], p[b + 2], 1], i * 16); }
    }
  }

  class Life {
    /* F: kaydın özeti { look, horse, load, w: varlık 0-3, h: itibar, gun, bty } */
    constructor(F, age) {
      this.F = F; this.B = new Float32Array(24 * 16); this.HB = new Float32Array(24 * 16); this.fixed = []; this.need = []; this.hr = isFinite(F.hr) ? +F.hr : 17.6; this.pt = null; this.ropes = []; this.load = [];
      this.need.push(() => { const L = Object.assign(InkModel.look(F.look), {}), HL = D3.humanLook(L, { hasGun: !!F.gun }, age); this.man = D3.buildHuman(HL); this.wrists(); });
      if (F.horse) { this.need.push(() => { this.nag = D3.buildHorse(D3.horseHL(F.horse, !F.horse.bare, F.w > 0 && !(F.load || []).length)); }); if (F.load && F.load.length) this.need.push(() => { this.load = D3.saddleLoads(F.load, KS); }); if (!F.horse.bare) this.need.push(() => this.tack()); this.need.push(() => { this.horse(0); this.sway(-1); }); }
      this.need.push(() => this.props());
    }
    /* hazırlık her karede bir parça */
    step() { const f = this.need.shift(); if (f) f(); return !this.need.length; }
    get ready() { return !this.need.length; }

    /* palto eteği biraz bollaşır (bacak yana kayınca pantolon taşmasın). Bilek: elin köşeleri ön koldan ayrılıp boş kemiklere (22 sağ, 23 sol) bağlanır; açık el (dört parmak, başparmak) ayrı ağdır */
    wrists() {
      const m = this.man, F = m.f32, U = m.u8; let c = null; for (let i = 0; i < m.count; i++) { const b = U[i * 32 + 28], y = F[i * 8 + 1]; if (U[i * 32 + 27] === 30 && y < 10.9) { const k = 1 + 0.13 * clamp((10.9 - y) / 1.1, 0, 1); F[i * 8] *= k; F[i * 8 + 2] *= k; } if ((b === 5 || b === 7) && y < 10.35 && U[i * 32 + 27] === D3.MAT.FACE) { U[i * 32 + 28] = b === 7 ? 22 : 23; if (y < 9.6 && b === 7) c = [U[i * 32 + 24] / 255, U[i * 32 + 25] / 255, U[i * 32 + 26] / 255]; } }
      if (!c) return; const g = new D3.Mesh(1600), T = (b, a, q, r1, r2) => { g.set({ mat: D3.MAT.FACE, bone: b }); g.tube(a, q, r1, r2, c, { seg: 8 }); }; g.set({ mat: D3.MAT.FACE, bone: 0 }); g.ell(0.58, 9.5, 4.55, 0.74, 0.82, 0.40, c, { nu: 14, nv: 9 }); g.tube([0.55, 10.35, 4.55], [0.57, 9.9, 4.55], 0.42, 0.5, c, { seg: 9 });
      this.fing = [[-0.02, 8.86, 0.60, 0.46], [0.34, 8.80, 0.70, 0.54], [0.70, 8.82, 0.68, 0.50], [1.06, 8.92, 0.60, 0.44]].map(([x, y, a, b], i) => { T(1 + i, [x, y + 0.15, 4.55], [x, y - a, 4.55], 0.215, 0.20); T(5 + i, [x, y - a, 4.55], [x, y - a - b, 4.55], 0.20, 0.155); return [x, y, y - a]; });
      T(9, [1.02, 9.85, 4.40], [1.50, 9.20, 4.18], 0.25, 0.22); T(9, [1.50, 9.20, 4.18], [1.62, 8.66, 4.05], 0.22, 0.17); this.palm = { mesh: g, bones: new Float32Array(24 * 16) };
    }
    /* sağ elin açık hâli: M elin çerçevesi, c: parmakların kapanması (0 açık, 1 yumruk) */
    fingers(M, c) {
      const X = D3.M4, B = this.palm.bones, piv = (q, a) => X.mul(X.translate(...q), X.mul(X.rotX(a), X.translate(-q[0], -q[1], -q[2]))); for (let i = 0; i < 24; i++) B.set(M, i * 16);
      this.fing.forEach(([x, y, y2], i) => { const a = X.mul(M, piv([x, y, 4.55], 0.10 + 1.45 * c + 0.03 * i)); B.set(a, (1 + i) * 16); B.set(X.mul(a, piv([x, y2, 4.55], 0.12 + 1.6 * c)), (5 + i) * 16); }); B.set(X.mul(M, X.mul(X.translate(1.02, 9.85, 4.4), X.mul(X.rotZ(-0.35 * c + 0.12), X.mul(X.rotX(0.75 * c), X.translate(-1.02, -9.85, -4.4))))), 9 * 16);
    }

    /* yükün bağları, ipin sallanan uçları, matara */
    tack() {
      const { Mesh, C: K, MAT } = D3, rope = K('#c8ae7c'), dark = K('#a98d5c'), m = new Mesh(2400), all = (p) => { for (let i = 0; i < 24; i++) p.bones.set(this.HB.subarray(16, 32), i * 16); }; m.set({ mat: MAT.SOLID });
      const line = (m, P, r) => { for (let i = 1; i < P.length; i++) m.tube(P[i - 1], P[i], r, r, i % 2 ? rope : dark, { seg: 6 }); };
      this.load.forEach((l, k) => {
        const [x, y0, y1, w, own] = l.tie, over = (z) => { const P = []; for (let i = 0; i <= 18; i++) { const a = -0.6 + (PI + 1.2) * i / 18; P.push([x + w * C(a), (y0 + y1) / 2 + (y1 - y0) / 2 * S(a), z]); } return P; };
        if (!w) { line(m, [[x + 1.2, 27.0, y1 * 0.55], [x + 0.6, 26.3, y1 * 0.88], [x, 25.1, y1]], 0.15); return; }   // küçük av: eyere bağlı kısa ip
        if (own) { const q = new Mesh(1400); q.set({ mat: MAT.SOLID }); for (const z of [-1.5, 1.5]) line(q, over(z), 0.17); l.lash = { mesh: q, bones: new Float32Array(24 * 16) }; } else for (const z of [-1.2, 1.2]) line(m, over(z), 0.18);
        if (k < 2) { const make = (n, s) => { const r = new Mesh(700); r.set({ mat: MAT.SOLID }); for (let i = 0; i < n; i++) { r.set({ bone: i }); r.tube([0, 0, 0], [0, -s, 0], 0.17, 0.17, i % 2 ? rope : dark, { seg: 6 }); } r.ell(0, -s, 0, 0.3, 0.34, 0.3, dark, { nu: 8, nv: 6 }); for (const e of [-1, 0, 1]) r.tube([0, -s, 0], [e * 0.22, -s - 0.75, e * 0.08], 0.07, 0.04, rope, { seg: 4 }); return r; };
          const a = new Rope(6, 1.15, make(6, 1.15)); a.at = [Math.max(-8.3, x - 1.4), 24.2, -4.4]; const b = new Rope(4, 1.1, make(4, 1.1)); b.at = [Math.max(-8.7, x - 1.8), 24.3, -4.35]; this.ropes.push(a, b); }
      });
      if (m.count) { this.lash = { mesh: m, bones: new Float32Array(24 * 16), set: all }; }
      // matara: kayışıyla eyerin arkasında
      const c = new Mesh(1600), lea = K('#6a3a20'), felt = K('#7d7a5c'); c.set({ mat: MAT.SOLID, bone: 0 }); c.tube([0, 0, 0], [0, -1.3, 0], 0.14, 0.14, lea, { seg: 6 }); c.set({ bone: 1 }); c.tube([0, 0, 0], [0, -1.3, 0], 0.14, 0.14, lea, { seg: 6 }); c.set({ bone: 2 }); c.tube([0, 0, 0], [0, -0.5, 0], 0.14, 0.14, lea, { seg: 6 }); c.cyl(0, -1.15, 0, 0.3, 0.75, K('#8d8a84'), { seg: 9 }); c.ell(0, -2.35, 0, 1.55, 1.6, 0.62, felt, { nu: 18, nv: 12 }); c.tube([-1.5, -2.35, 0], [1.5, -2.35, 0], 0.64, 0.64, lea, { seg: 10, caps: false });
      const r = new Rope(3, 1.3, c); r.at = [-2.6, 25.2, -4.55]; r.tip = 0.55; this.ropes.push(r);
    }
    /* yük ve ipler: dt < 0 yerine koyar ve durultur */
    sway(dt) {
      const X = this.HB.subarray(16, 32), w = -34 * (this.gust || 0) * (0.7 + 0.5 * S(this.pt * 4.1) + 0.3 * S(this.pt * 7.7)); for (const l of this.load) { if (dt > 0.05) { const n = Math.ceil(dt / 0.034); for (let i = 0; i < n; i++) l.step(X, dt / n, w); } else l.step(X, dt, w); if (l.lash) { const M = D3.M4.mul(l.bones.subarray(0, 16), l.inv || (l.inv = D3.M4.invert(D3.M4.mul(D3.M4.invert(X), l.bones.subarray(0, 16))))); for (let i = 0; i < 24; i++) l.lash.bones.set(M, i * 16); } }
      if (dt) for (const r of this.ropes) r.step(X, r.at, dt, r.tip ? 1.1 : 1.8, r.tip ? 0.1 : 0.2, r.tip ? w * 0.5 : w); if (this.lash) this.lash.set(this.lash);
    }

    /* ---------------- çevredeki eşya ---------------- */
    props() {
      const F = this.F, { Mesh, C: K, MAT, M4 } = D3, put = (m, M, yaw = 0) => { const b = new Float32Array(24 * 16); for (let i = 0; i < 24; i++) b.set(M, i * 16); const p = { mesh: m, bones: b, yaw }; this.fixed.push(p); return p; }, at = (x, z, a = 0, y = 0) => M4.mul(M4.translate(x, y, z), M4.rotY(a)), mk = (n, f) => { const m = new Mesh(n), b = m.box; m.box = function (x, y, z, w, h, d, c, o) { return b.call(this, x, y, z, w / 2, h / 2, d / 2, c, o); }; m.lid = (x, y, z, q, c) => m.tube([x, y, z], [x + q * 0.04, y, z], c[1], 0.02, c[0], { seg: 16, caps: false }); f(m); return m; };   // kutular tam ölçüyle; lid: düz kapak
      { const g = mk(1200, (m) => { m.cyl(0, -0.02, 0, 30, 0.02, K('#000000'), { seg: 40 }); }); this.fixed.push(Object.assign(put(g, at(0, -3)), { ground: true })); }
      const wood = K('#7a5330'), dark = K('#4a3020'), brass = K('#c9a04a'), iron = K('#4c4a48'), lea = K('#8a4f2c'), lea2 = K('#6a3a20'), cloth = K('#a8583a'), rope = K('#cbb487');
      // fener: herkeste var, gece yanar
      { const [x, z, y] = F.w >= 2 ? [13.6, 0.9, 4.32] : [6.4, 8.2, 0]; this.lamp = [x, y + 1.6, z]; for (const lit of [0, 1]) this[lit ? 'lit' : 'dim'] = put(mk(1400, (m) => { m.set({ mat: MAT.SOLID }); m.cyl(0, 0, 0, 1.05, 0.55, iron, { seg: 14 }); m.cyl(0, 2.35, 0, 0.72, 0.5, iron, { seg: 14 }); m.cyl(0, 2.85, 0, 0.36, 0.45, iron, { seg: 10 }); m.set({ mat: lit ? MAT.EMIT : MAT.GLASS }); m.ell(0, 1.45, 0, 0.74, 0.98, 0.74, K(lit ? '#ffcf74' : '#a9b6b4'), { nu: 14, nv: 9 }); m.set({ mat: MAT.SOLID }); for (const s of [-1, 1]) m.tube([s * 0.95, 0.4, 0], [s * 0.82, 2.6, 0], 0.09, 0.09, iron, { seg: 5 }); let q = null; for (let i = 0; i <= 8; i++) { const a = PI * i / 8, r = [C(a) * 0.95, 2.7 + S(a) * 1.25, 0]; if (q) m.tube(q, r, 0.08, 0.08, iron, { seg: 5 }); q = r; } }), at(x, z, 0.4, y)); this.fixed.length -= 2; }
      if (F.w <= 0) put(mk(900, (m) => { m.tube([-3.6, 0.3, 0], [3.4, 3.4, -0.5], 0.17, 0.14, wood, { seg: 7 }); m.ell(3.0, 1.9, -0.4, 1.9, 1.75, 1.7, cloth, { nu: 16, nv: 11 }); m.ell(3.2, 3.6, -0.5, 0.55, 0.5, 0.5, cloth, { nu: 9, nv: 6 }); for (const s of [-1, 1]) m.tube([3.2, 3.6, -0.5], [3.2 + s * 1.0, 4.3, -0.4 + s * 0.3], 0.3, 0.08, cloth, { seg: 6 }); }), at(9.6, 3.6, 0.35), 0.35);
      if (F.w === 1) put(mk(1500, (m) => { const g = K('#6f7f58'), g2 = K('#8c9a70'); m.tube([-2.7, 1.15, 0], [2.7, 1.15, 0], 1.15, 1.15, g, { seg: 18, caps: false }); for (const q of [-1, 1]) { m.lid(2.7 * q, 1.15, 0, q, [g2, 1.15]); for (const [a, c] of [[0.82, g], [0.52, g2], [0.24, g]]) m.lid(2.71 * q, 1.15, 0, q * (1 + a), [c, a]); } for (const x of [-1.5, 1.5]) m.tube([x - 0.18, 1.15, 0], [x + 0.18, 1.15, 0], 1.23, 1.23, lea2, { seg: 18, caps: false }); }), at(10.6, 2.2, 0.62), 0.62);
      if (F.w >= 2) put(mk(2400, (m) => {   // deri yolculuk sandığı
        m.box(0, 1.55, 0, 7.4, 3.1, 4.0, lea); m.surf(14, 1, (u, v) => { const a = PI * u; return [-3.7 + 7.4 * v, 3.1 + S(a) * 1.25, C(a) * 2.0]; }, lea, [0, 2, 0], false); for (const s of [-1, 1]) m.surf(14, 1, (u, v) => { const a = PI * u; return [s * 3.7, 3.1 + S(a) * 1.25 * v, C(a) * 2.0 * v]; }, lea2, [0, 3, 0], false);
        for (const x of [-2.3, 2.3]) { m.box(x, 1.55, 0, 0.62, 3.2, 4.14, lea2); m.surf(14, 1, (u, v) => { const a = PI * u; return [x - 0.31 + 0.62 * v, 3.1 + S(a) * 1.33, C(a) * 2.08]; }, lea2, [x, 2, 0], false); m.box(x, 2.75, 2.13, 0.8, 0.8, 0.14, brass); }
        m.box(0, 2.9, 2.08, 1.2, 1.0, 0.2, brass); for (const x of [-3.62, 3.62]) for (const z of [-1.9, 1.9]) for (const y of [0.2, 2.9]) m.box(x, y, z, 0.42, 0.42, 0.42, brass);
      }), at(13.4, 0.6, 0.26), 0.26);
      if (F.w >= 3) { put(mk(2600, (m) => {   // kapağı açık para kasası
        m.box(0, 0.12, 0, 3.6, 0.24, 2.5, wood); for (const q of [-1, 1]) { m.box(0, 0.95, q * 1.15, 3.6, 1.9, 0.22, wood); m.box(q * 1.7, 0.95, 0, 0.22, 1.9, 2.5, wood); } for (const x of [-1.35, 1.35]) for (const q of [-1, 1]) m.box(x, 0.95, q * 1.2, 0.36, 1.98, 0.26, iron); m.box(0, 1.2, 1.28, 0.7, 0.8, 0.14, brass); m.box(0, 2.55, -1.45, 3.7, 1.7, 0.5, wood); for (const x of [-1.35, 1.35]) m.box(x, 2.55, -1.42, 0.36, 1.78, 0.58, iron);
        const gold = K('#e3b53c'); for (let i = 0; i < 46; i++) { const a = rn(i, 3) * 6.28, r = Math.sqrt(rn(i, 5)); m.cyl(C(a) * r * 1.45, 1.55 + (1 - r) * 0.85 + rn(i, 8) * 0.1, S(a) * r * 0.92, 0.36, 0.09, i % 4 ? gold : K('#d8d4c8'), { seg: 9 }); } for (let i = 0; i < 5; i++) m.cyl(-2.6 + rn(i, 2) * 5, 0, 1.7 + rn(i, 4) * 1.2, 0.36, 0.08, gold, { seg: 9 });
      }), at(9.4, 5.4, -0.2), -0.2); }
      const h = F.h || 0;
      if (h <= -30 || F.bty) put(mk(1500, (m) => {   // kazığa çakılı ilan
        m.tube([0, 0, 0], [0.12, 9.6, 0], 0.34, 0.27, wood, { seg: 8, caps: true }); const pap = K('#e6cf9a'), ink = K('#3a2418'), z = 0.42; m.box(0.1, 7.1, z, 4.4, 5.4, 0.07, pap); m.box(0.1, 9.0, z + 0.06, 3.5, 0.62, 0.05, ink); m.box(0.1, 6.95, z + 0.05, 2.5, 2.7, 0.04, K('#c9ae78')); m.ell(0.1, 7.1, z + 0.08, 0.52, 0.66, 0.05, K('#a97e58'), { nu: 12, nv: 7 }); m.box(0.1, 7.62, z + 0.12, 1.75, 0.16, 0.05, ink); m.box(0.1, 7.92, z + 0.12, 0.95, 0.5, 0.05, ink); m.box(0.1, 6.1, z + 0.09, 1.7, 0.75, 0.05, ink); m.box(0.1, 5.2, z + 0.05, 2.9, 0.34, 0.04, ink); m.box(0.1, 4.75, z + 0.05, 2.0, 0.26, 0.04, K('#8a1c12')); m.ell(0.1, 9.55, z + 0.1, 0.14, 0.14, 0.12, iron, { nu: 7, nv: 5 });
      }), M4.mul(at(-12.4, 1.0, 0.22), M4.rotZ(0.05)), 0.22);
      // kuşlar: kötü ünlüde karga, iyi ünlüde serçe
      const bird = (b, w, l) => { const col = K(b), wing = K(w), beak = K(l); return [mk(900, (m) => { m.ell(0, 1.0, 0, 1.15, 0.66, 0.62, col, { nu: 14, nv: 9 }); m.box(-1.65, 0.98, 0, 1.3, 0.14, 0.52, wing); for (const s of [-1, 1]) { m.ell(-0.28, 1.08, s * 0.52, 0.92, 0.44, 0.16, wing, { nu: 11, nv: 7 }); m.tube([0.12, 0.5, s * 0.22], [0.2, 0, s * 0.24], 0.06, 0.05, iron, { seg: 4 }); } }), mk(500, (m) => { m.ell(0.95, 1.62, 0, 0.5, 0.46, 0.42, col, { nu: 12, nv: 8 }); m.tube([1.32, 1.6, 0], [1.98, 1.52, 0], 0.17, 0.03, beak, { seg: 6 }); for (const s of [-1, 1]) m.ell(1.16, 1.72, s * 0.36, 0.08, 0.08, 0.05, K('#0c0a0a'), { nu: 6, nv: 4 }); })]; };
      const P = h <= -30 ? [['#26222a', '#1a171e', '#3a3230', 1.35], [[-12.7, 1.1, 9.65, 1], [-7.6, 8.0, 0, 0], [17.5, 7.0, 0, 2]]] : h >= 35 ? [['#a2744a', '#6e4a2e', '#caa052', 0.82], [[-8.6, 7.2, 0, 0], [-11.0, 4.6, 0, 1], [-5.0, 9.6, 0, 2]]] : null;
      this.birds = []; if (P) { const [a, b] = bird(...P[0]); for (const [x, z, y, i] of P[1]) { const q = { x, z, y, i, s: P[0][3], body: put(a, at(x, z)), head: put(b, at(x, z)) }; this.birds.push(q); } }
      // eldeki küçük şeyler: sigara (zenginde puro), kibrit, köstekli saat
      const cigar = F.w >= 3, stick = (lit) => put(mk(500, (m) => { const r = cigar ? 0.2 : 0.125, l = cigar ? 2.5 : 1.9; m.tube([0, 0, 0], [l, 0, 0], r * (cigar ? 0.8 : 1), r, K(cigar ? '#6b4327' : '#efe6d0'), { seg: 8 }); if (cigar) m.tube([0.8, 0, 0], [1.1, 0, 0], r * 1.06, r * 1.08, brass, { seg: 8 }); if (lit) m.set({ mat: MAT.FIRE }); m.ell(l + 0.05, 0, 0, 0.17, r * 1.05, r * 1.05, K(lit ? '#ff7a2e' : cigar ? '#4a2c18' : '#d8cdb4'), { nu: 8, nv: 5 }); }), at(0, 0)); [this.cig0, this.cig] = [stick(0), stick(1)]; this.cigL = cigar ? 2.55 : 1.95;
      this.match = put(mk(300, (m) => { m.tube([-0.25, 0, 0], [MATCH, 0, 0], 0.07, 0.07, K('#d9b987'), { seg: 5 }); m.ell(MATCH, 0, 0, 0.12, 0.12, 0.12, K('#5a2a1a'), { nu: 7, nv: 5 }); }), at(0, 0));
      this.flame = put(mk(400, (m) => { m.set({ mat: MAT.FIRE }); m.ell(0, 0.16, 0, 0.21, 0.26, 0.21, K('#ffb03a'), { nu: 9, nv: 6 }); m.tube([0, 0.22, 0], [0, 0.86, 0], 0.19, 0.03, K('#ffc65a'), { seg: 8 }); }), at(0, 0));   // hep yukarı yanar
      this.watch = put(mk(700, (m) => { m.tube([0, 0, -0.12], [0, 0, 0.12], 0.66, 0.66, brass, { seg: 16, caps: true }); m.tube([0, 0, 0.12], [0, 0, 0.15], 0.52, 0.52, K('#f2ead6'), { seg: 16, caps: true }); m.box(0.1, 0.12, 0.17, 0.07, 0.42, 0.03, iron); m.cyl(0, 0.66, 0, 0.14, 0.2, brass, { seg: 7 }); }), at(0, 0));
      if (F.w >= 2 && !(F.look.coatLen > 0.5 && F.look.outfit !== 'vest')) { this.chain = put(mk(500, (m) => { let q = null; for (let i = 0; i <= 10; i++) { const u = i / 10, r = [2.62 - 0.35 * Math.abs(u - 0.5), 11.9 - S(u * PI) * 0.85, -0.3 + u * 2.1]; if (q) m.tube(q, r, 0.09, 0.09, brass, { seg: 5 }); q = r; } }), at(0, 0)); }
      this.stone = put(mk(200, (m) => m.ell(0, 0, 0, 0.36, 0.26, 0.3, K('#8d8272'), { nu: 8, nv: 6 })), at(0, 0)); this.fixed = this.fixed.filter(p => ![this.cig, this.cig0, this.match, this.flame, this.watch, this.chain, this.stone].includes(p)); void rope; void dark;
    }

    /* ---------------- kişi ---------------- */
    man_(t) {
      const F = this.F, M4 = D3.M4, A = {}, u0 = t % LOOP, turn = Math.floor(t / LOOP); if (this.pn !== turn) { this.pn = turn; this.pl = plan(F, turn, this.hr); } for (const [n, a, d] of this.pl) if (u0 >= a && u0 < a + d) { A.n = n; A.u = u0 - a; A.d = d; }
      const was = A.n === this.an ? this.au : -1, hit = (at) => was < at && A.u >= at; this.an = A.n; this.au = A.u; this.mist = 0; this.dust = null;   // hit: bu karede o ana gelindi
      const sm = A.n === 'smoke' ? A.u : -1, shy = F.h <= -30 ? 1 : 0, proud = F.h >= 35 ? 1 : 0;
      // ağırlık: -1 sol bacak, 1 sağ. Yana kayarken kalça hafifçe iner
      let wt = hold(t, 9.4, 4, 1.7, (v, n) => (n % 2 ? 1 : -1) * (0.55 + 0.45 * v)); const mv = Math.abs(hold(t + 0.35, 9.4, 4, 1.7, (v, n) => (n % 2 ? 1 : -1)) - hold(t - 0.35, 9.4, 4, 1.7, (v, n) => (n % 2 ? 1 : -1))), drift = 0.05 * S(t * 0.83) + 0.035 * S(t * 1.37 + 1) + 0.02 * S(t * 2.9 + 2);
      // soluk: alış kısa, veriş uzun; nefes çekerken derin
      let deep = 0, ember = 0, blow = 0; if (sm > 0) { for (const d of [8.35, ...DRAG.map(q => q + 1.1)]) { deep += bump(sm, d, d + 0.75, d + 1.7, d + 3.1); ember = Math.max(ember, bump(sm, d, d + 0.2, d + 0.7, d + 1.0)); blow = Math.max(blow, bump(sm, d + 1.75, d + 1.9, d + 2.9, d + 3.3)); } }
      const bp = (t * 0.235) % 1, br = (bp < 0.4 ? ez(0, 0.4, bp) : 1 - ez(0.42, 0.95, bp)) * (1 - deep) + deep * 1.9;
      // bakış: gözler önde, baş ardından, gövde en son
      const G8 = shy ? [[-0.62, -0.06], [0.42, -0.10], [-0.2, -0.26], [0.86, 0.0], [-0.85, 0.02]] : [[-0.58, 0.04], [0.40, 0.03], [-0.34, 0.20], [0.78, 0.05], [-0.15, -0.10], [-0.80, 0.06], [0.52, 0.0]], pickG = (v, n) => G8[Math.floor(v * G8.length * 0.999)], lookAt = (T, d) => hold(T, 5.2, 21, d, pickG);
      // adım atarak dönüş (atına): önce o yandaki ayak, sonra öbürü; gövde ikisinin arasında döner
      const TW = A.n === 'pet' ? -0.60 : 0, lead = TW < 0 ? 1 : 0, st = [0, 1].map(i => TW ? (i === lead ? [ez(0.30, 0.85, A.u), ez(A.d - 1.45, A.d - 0.90, A.u)] : [ez(0.80, 1.35, A.u), ez(A.d - 0.95, A.d - 0.40, A.u)]) : [0, 0]), psi = TW ? TW * ez(0.25, 1.5, A.u) * (1 - ez(A.d - 1.55, A.d - 0.35, A.u)) : 0, root = M4.rotY(YAW + psi); this.yaw = YAW + psi;
      let gz = lookAt(t, 0.62), ge = lookAt(t + 0.13, 0.16), gb = lookAt(t - 0.25, 1.1); const aim = (y, p, k) => { gz = mix(gz, [y, p], k); ge = mix(ge, [y, p], k); gb = mix(gb, [y, p], k * 0.7); };
      const scuff = A.n === 'scuff' ? bump(A.u, 0, 0.9, 4.7, 5.6) : 0; if (scuff) wt += (-0.95 - wt) * scuff;
      const p = [], T = p.t = {}, pel = wt * 0.62 + drift, roll = -wt * 0.055, low = -0.10 - 0.34 * mv;
      T[1] = [0.05 * S(t * 0.6), low + 0.04 * br, pel]; p[1] = [roll, gb[0] * 0.10, -0.012];
      p[2] = [-roll * 1.5 - 0.018 * drift, gb[0] * 0.17, 0.02 + 0.03 * br - 0.03 * shy + 0.02 * proud]; T[2] = [0.02 * br, 0.10 * br, 0];
      // kollar: sağ el belde (duruş), sol el yanda sarkar; ağırlık değişince geriden gelir
      const lag = hold(t - 0.3, 9.4, 4, 2.0, (v, n) => (n % 2 ? 1 : -1)), rest = hold(t, 21, 9, 1.4, (v) => (v > 0.45 ? 1 : 0));
      p[4] = [0.13 + 0.03 * lag, 0, -0.04 + 0.05 * S(t * 0.9) * 0.4 + 0.03 * lag]; p[5] = [0, 0, 0.26 + 0.03 * br];
      p[6] = [-0.30 - 0.015 * br, 0, -0.42 + 0.02 * br]; p[7] = [0.62, 0, 1.12];
      let R = null, wr = 0, Lh = null, wl = 0, bow = 0, tw = 0, tilt = 0, jaw = 0, squint = 0.10 + 0.10 * shy, roll2 = 0;
      if (rest > 0) { Lh = [1.95, 10.5, -2.5]; wl = rest; }   // sol başparmağı kemerinde
      const HIP = [0.55, 10.7, 3.55], go = (K) => track([[0, HIP], ...K, [A.d, HIP]], A.u).slice(), left = (q, k) => { Lh = Lh ? mix(Lh, q, k) : q; wl = Math.max(wl, k); };
      // elin dünyadaki hedefi göğsün ekseninde: gövde dönüşü belli olunca çözülür
      let touch = null, mouth = 0, flame = 0;
      if (sm >= 0) {
        const K = [[0, [0.55, 10.7, 3.55]], [0.6, [1.0, 9.5, 3.75]], [0.88, [0.85, 9.95, 3.7]], [1.16, [1.0, 9.45, 3.75]], [1.46, [0.9, 9.95, 3.7]], [1.85, [2.3, 10.7, 4.5]], [2.5, [4.9, 14.0, 3.6]], [3.25, [4.35, 19.15, 0.95]], [3.6, [4.35, 19.1, 0.95]], [4.42, [1.0, 9.7, 3.7]], [4.55, [0.7, 9.4, 3.7]], [4.76, [2.6, 10.6, 4.2]], [5.55, [4.75, 18.6, 0.75]], [6.95, [4.75, 18.65, 0.75]], [7.35, [4.9, 15.6, 2.6]], [7.75, [4.9, 15.2, 2.8]], [8.25, [4.35, 19.15, 0.95]], [9.25, [4.35, 19.15, 0.95]], [10.5, [4.1, 12.6, 3.5]]];
        for (const d of DRAG) K.push([d, [4.1 + 0.2 * S(d), 12.6, 3.5]], [d + 1.05, [4.35, 19.15, 0.95]], [d + 2.0, [4.35, 19.15, 0.95]], [d + 3.15, [4.15, 12.7 - 0.3 * S(d), 3.5]]); K.push([31.0, [3.9, 13.0, 3.0]], [31.25, [5.4, 13.6, 4.3]], [31.9, [4.4, 12.2, 3.9]], [33.6, [0.55, 10.7, 3.55]]);
        R = track(K, sm).slice(); wr = ez(0, 0.7, sm) * (1 - ez(33.0, 34.3, sm)); if (sm > 7.3 && sm < 7.85) R[2] += S((sm - 7.3) * 34) * 0.42; for (const q of [16.4, 23.0]) R[1] += S(clamp((sm - q) / 0.34, 0, 1) * PI * 2) * -0.28;   // külünü silker
        mouth = Math.max(bump(sm, 2.45, 3.25, 3.6, 4.0), bump(sm, 7.7, 8.25, 9.25, 9.85), ...DRAG.map(d => bump(sm, d + 0.4, d + 1.05, d + 2.0, d + 2.6))); flame = bump(sm, 4.9, 5.6, 6.95, 7.3);
        bow = bump(sm, 0.3, 0.9, 1.9, 2.8) * 0.30 + bump(sm, 3.7, 4.2, 4.8, 5.3) * 0.24 + bump(sm, 5.0, 5.6, 6.9, 7.6) * 0.17; aim(-0.12, -0.05, Math.min(1, bow * 5)); aim(-0.16, -0.02, Math.max(bump(sm, 2.5, 3.1, 3.7, 4.2), bump(sm, 7.7, 8.15, 9.3, 9.9), ...DRAG.map(d => bump(sm, d + 0.3, d + 0.95, d + 2.05, d + 2.7)))); const up = blow;   // eli ağzına gelirken başı ona döner
         if (up > 0) { aim(-0.42, 0.16, up * 0.9); tilt -= 0.03 * up; } jaw = blow * 0.42; squint += 0.30 * Math.max(ember, bump(sm, 5.2, 5.7, 6.9, 7.3));
      } else if (A.n === 'hat') { const k = bump(A.u, 0, 0.8, 2.1, 3.1); R = track([[0, [0.55, 10.7, 3.55]], [0.85, [3.6, 22.4, 1.9]], [1.9, [3.7, 22.2, 1.9]], [3.1, [0.55, 10.7, 3.55]]], A.u); wr = k; const n = bump(A.u, 0.8, 1.2, 1.5, 2.1); bow = 0.20 * n; aim(0.46, 0.0, k); }
      else if (A.n === 'watch') { const k = bump(A.u, 0.1, 0.9, 3.3, 4.3); R = track([[0, [0.55, 10.7, 3.55]], [0.8, [3.3, 12.1, 1.6]], [1.5, [4.9, 14.0, 1.1]], [3.0, [4.9, 14.0, 1.1]], [3.6, [3.3, 12.1, 1.6]], [4.4, [0.55, 10.7, 3.55]]], A.u); wr = k; const n = bump(A.u, 1.0, 1.5, 2.8, 3.4); bow = 0.32 * n; aim(0.10, -0.06, n); A.watch = A.u > 0.85 && A.u < 3.62; }
      else if (A.n === 'neck') { const k = bump(A.u, 0, 0.9, 3.1, 4.2), s = S(A.u * 8.5) * 0.5; R = track([[0, [0.55, 10.7, 3.55]], [0.9, [-0.4, 20.6, 2.4]], [3.1, [-0.4, 20.6, 2.4]], [4.3, [0.55, 10.7, 3.55]]], A.u).slice(); R[1] += s * k; R[0] += s * 0.4 * k; wr = k; tilt = -0.16 * k; bow = 0.12 * k; }
      else if (A.n === 'roll') { const k = bump(A.u, 0, 0.8, 2.6, 3.5); tilt = 0.20 * S(A.u * 1.9) * k; T[2][1] += 0.45 * bump(A.u, 0.2, 0.9, 1.3, 2.2); p[2][2] += 0.06 * k; aim(-0.1, 0.08, k * 0.6); }
      else if (A.n === 'brow') { const k = bump(A.u, 0, 0.9, 3.9, 4.8), n = bump(A.u, 0.9, 1.3, 2.6, 3.1); R = go([[0.95, [3.3, 21.7, 3.1]], [1.3, [3.45, 21.9, 2.4]], [2.35, [3.5, 21.8, -0.5]], [2.7, [3.4, 21.0, 1.6]], [3.1, [4.9, 14.6, 4.6]], [3.3, [4.4, 13.2, 4.3]]]); wr = k; bow = -0.10 * n; squint += 0.45 * n; aim(-0.05, 0.12, k * 0.8); jaw = 0.16 * bump(A.u, 2.7, 3.0, 3.6, 4.2); }   // alnının terini siler, elini silkeler
      else if (A.n === 'warm') {   // avuçlarını birbirine sürter, içine üfler
        const k = bump(A.u, 0, 0.9, 5.2, 6.2), up = bump(A.u, 2.1, 2.6, 3.7, 4.2), s = S(A.u * 13) * 0.42 * (1 - up), y = 14.9 + 4.0 * up, x = 3.95 + 0.1 * up; R = mix(HIP, [x + s, y + s * 0.5, 0.62 + 0.25 * up], k); wr = 1; left([x - s, y - s * 0.5, -0.62 - 0.25 * up], k);
        bow = 0.14 * k + 0.08 * up; aim(-0.05, -0.05, k); jaw = 0.30 * up; this.mist = bump(A.u, 2.6, 2.75, 3.5, 3.8); blow = 0; T[2][1] += 0.25 * k;
      } else if (A.n === 'yawn') { const k = bump(A.u, 0.6, 1.7, 2.9, 3.6), h = bump(A.u, 0.4, 1.5, 3.1, 4.2); left([3.75, 19.6, -0.35], h); jaw = 0.95 * k; bow = -0.17 * k; squint += 0.85 * k; T[2][1] += 0.45 * k; p[2][2] -= 0.05 * k; tilt = 0.07 * S(A.u * 9) * bump(A.u, 3.4, 3.6, 4.1, 4.5); aim(0.12, 0.05, h); }
      else if (A.n === 'belt') { const k = bump(A.u, 0, 0.7, 2.6, 3.4), tug = Math.max(bump(A.u, 0.8, 1.0, 1.15, 1.45), bump(A.u, 1.6, 1.8, 1.95, 2.3)); R = mix(HIP, [2.25, 9.9 + 0.55 * tug, 2.3], k); wr = 1; left([2.25, 9.9 + 0.55 * tug, -2.3], k); T[1][1] += 0.16 * tug; roll2 = 0.035 * S(A.u * 5.2) * k; bow = 0.05 * k; }
      else if (A.n === 'arms') { const k = bump(A.u, 0, 1.1, A.d - 1.2, A.d), b2 = 0.12 * br; R = mix(HIP, [2.75, 13.35 + b2, -1.55], k); wr = 1; left([3.55, 12.9 + b2, 1.75], bump(A.u, 0.25, 1.25, A.d - 1.4, A.d - 0.2)); p[2][2] += 0.04 * k; }
      else if (A.n === 'scuff') { left([1.95, 10.5, -2.5], scuff); aim(-0.30, -0.36, scuff * (1 - bump(A.u, 3.9, 4.2, 5.0, 5.4))); bow = 0.12 * scuff; }
      else if (A.n === 'pet' && this.nag) {   // ata döner, yanağını sıvazlar: eli göz altından burnunun yanına iner, kalkıp geri döner; sonunda iki kez hafifçe vurur
        const u = A.u, H = this.HB.subarray(48, 64), k = bump(u, 0.95, 2.7, 9.2, 10.95), w = clamp((u - 2.85) / 1.62, 0, 2.999), f = w % 1, down = ez(0, 0.62, f) * (1 - ez(0.66, 1, f)), off = u < 2.85 || w > 2.99 ? 0 : 0.75 * bump(f, 0.62, 0.74, 0.86, 1), end = ez(7.7, 8.3, u), tap = 0.9 * end * (1 - Math.max(bump(u, 8.35, 8.5, 8.55, 8.7), bump(u, 8.8, 8.95, 9.05, 9.3))), s = (0.46 + 0.46 * down) * (1 - end) + 0.52 * end;
        const N = [-H[8], -H[9], -H[10]], l = Math.hypot(...N), up = [-(5.6 * H[0] - 4.8 * H[4]), -(5.6 * H[1] - 4.8 * H[5]), -(5.6 * H[2] - 4.8 * H[6])], m = Math.hypot(...up); touch = { side: 1, C: M4.xform(H, [16 + 5.6 * s, 31.1 - 4.8 * s, -1.80 + 0.35 * s]), N: N.map(v => v / l), up: up.map(v => v / m), off: off + tap + 1.3 * (1 - ez(0.8, 1, k)), k, c: 1 - ez(0.35, 0.8, k) };
        tw = -0.15 * bump(u, 0.4, 1.8, 9.6, 11.2); aim(-0.52, 0.10, bump(u, 0.1, 0.9, 9.9, 11.2)); const nud = bump(u, 3.9, 4.15, 4.3, 5.1) + 0.8 * bump(u, 6.3, 6.5, 6.65, 7.4); T[1][0] += 0.05 * k - 0.25 * nud; T[1][2] += 0.25 * bump(u, 1, 2.2, 9.3, 10.6); bow = 0.03 * k; p[2][2] -= 0.07 * k; tilt = -0.07 * bump(u, 1.5, 2.4, 7.5, 9); jaw = 0.10 * bump(u, 3, 3.3, 3.8, 4.4) * (1 + S(u * 14)); squint += 0.18 * k;
      }
      p[1][0] += roll2; p[1][1] += tw * 0.38; p[2][1] += tw * 0.62;
      p[3] = [tilt - roll * 0.4 - roll2, gz[0] - p[2][1] - p[1][1], gz[1] * 0.85 - bow - 0.02 * br + 0.03 * proud - 0.07 * shy - p[2][2]];
      if (touch || mouth > 0 || flame > 0) {
        D3.skelPose(D3.HUMAN_SK, p, root, this.B, 0, 4); const W = this.B.subarray(32, 48), I = M4.invert(W);
        if (touch) { const h = this.settle(p, root, W, I, touch), k = touch.k; R = HIP.map((v, i) => (1 - k) ** 2 * v + 2 * k * (1 - k) * [5.0, 12.6, 4.9][i] + k * k * h[i]); wr = 1; }   // el kalçadan önden dolaşarak kalkar, gövdenin içinden geçmez
        // sigarayı ağızlık yanından tutar; kibritin başı sigaranın ucuna gelir
        else { const [lip, lipD] = this.lips(), k = Math.max(mouth, flame), at = mouth > flame ? lip.map((v, i) => v + lipD[i] * GRIP - (i === 1 ? UNDER : 0)) : this.matchAt(W, lip, lipD).base; R = mix(R, this.pinch(p, root, I, at), k); }
      }
      { const hip = [0.55, 10.7 + 0.05 * br, 3.55]; D3.contactHands(p, null, null, 1, null, { right: R ? mix(hip, R, wr) : hip, left: Lh || [0, 11, -4], wr: 1, wl }); }
      // bacaklar: ayaklar yerinde, kalça nereye giderse diz onu izler
      { const r = p[1], piv = [0, 9.6, 0], R1 = M4.mul(M4.rotY(r[1]), M4.mul(M4.rotZ(r[2]), M4.rotX(r[0]))), I = (v) => [0, 1, 2].map(k => R1[k * 4] * v[0] + R1[k * 4 + 1] * v[1] + R1[k * 4 + 2] * v[2]); let sx = 0, sy = 0, sz = 0; if (scuff) { const u = A.u, a = bump(u, 0.9, 1.4, 1.6, 2.1), b = bump(u, 2.2, 2.7, 2.9, 3.4), c = bump(u, 3.75, 3.95, 4.05, 4.7); sx = (1.5 + 1.7 * a + 1.5 * b + 3.0 * c) * scuff; sz = (0.5 * a - 0.5 * b) * scuff; sy = 0.10 * scuff + 0.35 * Math.max(bump(u, 1.4, 1.7, 1.8, 2.1), bump(u, 2.7, 3.0, 3.1, 3.5)) + 1.0 * c + 0.7 * bump(u, 0.1, 0.5, 0.6, 1.0) + 0.7 * bump(u, 4.7, 5.0, 5.1, 5.5); if (u > 1.0 && u < 1.45 || u > 2.3 && u < 2.75 || u > 3.8 && u < 3.95) this.dust = [M4.xform(M4.rotY(YAW), [0.8 + sx, 0.2, 2.3 + sz]), 1]; if (hit(3.9)) this.peb = { t, o: M4.xform(M4.rotY(YAW), [3.4, 0.25, 2.3]) }; }
        const cs = (a, x, z) => [C(a) * x + S(a) * z, C(a) * z - S(a) * x];
        for (const [i, z, bx, bz, by] of [[8, -1.75, 0.95, -2.15, 0], [10, 1.75, -0.75 + sx, 2.45 + sz, sy]]) {
          // basılan yer: duruştaki yeri ile döndükten sonraki yeri; adım havada geçer
          const [g, b] = st[i === 8 ? 0 : 1], kf = g * (1 - b), fa = TW * kf, w0 = [bx, bz], w1 = cs(TW, bx * 0.2, bz), [fx, fz] = cs(-psi, w0[0] + (w1[0] - w0[0]) * kf, w0[1] + (w1[1] - w0[1]) * kf), fy = by + 1.1 * (S(PI * g) + S(PI * b)) * (TW ? 1 : 0), yw = fa - psi - r[1], q = M4.xform(R1, [0, 9.4 - piv[1], z]), h = [0, 1, 2].map(k => q[k] + piv[k] + T[1][k]), V = I([fx - h[0], fy - h[1], fz - h[2]]), vv = cs(-yw, V[0], V[2]), v = [vv[0], V[1], vv[1]], [a, k] = D3.legIK(v[0], Math.hypot(v[1], v[2])); p[i] = [Math.asin(clamp(-v[2] / (4.2 + 5.2 * C(k)), -0.6, 0.6)), yw, a]; p[i + 1] = [0, 0, k]; } }
      D3.skelPose(D3.HUMAN_SK, p, root, this.B); this.face(t + turn * 0.1, ge, gz, jaw, squint, Math.max(0, ember * 0.6)); this.hands(touch);
      Object.assign(this, { sm, ember, blow, act: A, toLip: mouth, toTip: flame });
    }
    /* dudağın yeri ve sigaranın ağızdaki yönü */
    lips() { const H = this.B.subarray(48, 64), d = [0, 1, 2].map(i => H[i] * 0.97 + H[4 + i] * 0.02 + H[8 + i] * 0.22), l = Math.hypot(...d); return [D3.M4.xform(H, [2.75, 20.3, 0.32]), d.map(v => v / l)]; }
    /* yakan kibrit: başı sigaranın ucunun hemen altında, çöpü aşağıdan ve sağ elin yanından gelir */
    matchAt(W, lip, lipD) { const d = [0, 1, 2].map(i => W[4 + i] * 0.60 - W[8 + i] * 0.80), head = lip.map((v, i) => v + lipD[i] * (this.cigL * CIG - 0.12) - (i === 1 ? 0.20 : 0)); return { d, head, base: head.map((v, i) => v - d[i] * MATCH) }; }
    /* sağ elin parmak uçlarını dünyadaki T noktasına getiren hedef (göğsün ekseninde) */
    pinch(p, root, I, T) {
      const M4 = D3.M4, keep = [p[6], p[7]], B = this.B; let q = T.slice(), loc = null;
      for (let n = 0; n < 5; n++) { loc = M4.xform(I, q); D3.contactHands(p, null, null, 1, null, { right: loc, left: loc, wr: 1, wl: 0 }); D3.skelPose(D3.HUMAN_SK, p, root, B, 6, 8); const g = M4.xform(B.subarray(112, 128), FINGER); q = q.map((v, i) => v + T[i] - g[i]); }
      p[6] = keep[0]; p[7] = keep[1]; return loc;
    }
    /* avucu yüzeye yaslayan kol: C değen yer, N yüzeyin dışa bakan yönü, up parmakların gideceği yön, off yüzeyden uzaklık. Bilek
       ön koldan en çok 50 derece kırılır; elin hedefini (göğsün ekseninde) verir, parmak yönünü H.F'ye yazar */
    settle(p, root, W, I, H) {
      const M4 = D3.M4, arm = H.side > 0 ? 6 : 4, B = this.B, un = (v) => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], N = H.N, keep = [p[arm], p[arm + 1]]; let fa = un(M4.xform(W, [-0.1, 16.9, 4.1 * H.side]).map((v, i) => H.C[i] - v)), loc = null;
      for (let n = 0; n < 4; n++) {
        const raw = H.up.map((v, i) => 0.75 * v + 0.55 * fa[i]), d = dot(raw, N); let F = un(raw.map((v, i) => v - N[i] * d)); for (let q = 0; q < 6 && dot(F, fa) < 0.64; q++) F = un(F.map((v, i) => v + 0.28 * fa[i])); H.F = F;
        const tgt = H.C.map((v, i) => v + N[i] * (0.36 + H.off) - F[i] * 0.95 + fa[i] * 0.95); loc = M4.xform(I, tgt); D3.contactHands(p, null, null, 1, null, { right: loc, left: loc, wr: H.side > 0 ? 1 : 0, wl: H.side > 0 ? 0 : 1 });
        D3.skelPose(D3.HUMAN_SK, p, root, B, 3, arm + 2); const b = B.subarray(arm * 16 + 16, arm * 16 + 32), e = M4.xform(b, D3.HUMAN_SK.piv[arm + 1]), h = M4.xform(b, [0.6, 9.25, 4.55 * H.side]); fa = un(h.map((v, i) => v - e[i]));
      }
      p[arm] = keep[0]; p[arm + 1] = keep[1]; return loc;
    }
    /* eller: kendi hâlinde ön kolun devamıdır; yüzeye değen el yüzeyin yönüne döner ve açılır */
    hands(H) {
      const B = this.B, M4 = D3.M4; this.open = false; B.copyWithin(22 * 16, 7 * 16, 8 * 16); B.copyWithin(23 * 16, 5 * 16, 6 * 16); if (!H || !this.palm || H.k <= 0.02) return;
      const b = B.subarray(112, 128), k = ez(0.3, 0.95, H.k), w = M4.xform(b, [0.55, 10.25, 4.55]), Y = H.F.map(v => -v), Z = H.N, X = [Y[1] * Z[2] - Y[2] * Z[1], Y[2] * Z[0] - Y[0] * Z[2], Y[0] * Z[1] - Y[1] * Z[0]], un = (v) => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); }, col = (i, T) => [0, 1, 2].map(j => b[i * 4 + j] * (1 - k) + T[j] * k), y = un(col(1, Y)), x0 = col(0, X), d = x0[0] * y[0] + x0[1] * y[1] + x0[2] * y[2], x = un(x0.map((v, i) => v - y[i] * d)), z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
      const M = new Float32Array([...x, 0, ...y, 0, ...z, 0, 0, 0, 0, 1]), o = M4.xform(M, [0.55, 10.25, 4.55]); for (let i = 0; i < 3; i++) M[12 + i] = w[i] - o[i]; this.fingers(M, H.c); this.open = true; for (let i = 0; i < 12; i++) B[22 * 16 + i] = 0; for (let i = 0; i < 3; i++) B[22 * 16 + 12 + i] = w[i]; B[22 * 16 + 15] = 1;
    }
    face(t, ge, gz, jaw, squint, suck) {
      const B = this.B, H = B.subarray(48, 64), c = Math.floor(t / 3.3), u = t - c * 3.3 - 0.3 - rn(c, 7) * 2.2, dbl = rn(c, 8) > 0.72 ? 0.34 : 9, one = (v) => clamp(v / 0.07, 0, 1) * clamp((0.20 - v) / 0.11, 0, 1), bl = squint + (1 - squint) * Math.max(one(u), one(u - dbl)), dart = (s) => { const n = Math.floor(t * 1.4), k = ez(0, 0.1, t * 1.4 - n); return (rn(n - 1, s) * (1 - k) + rn(n, s) * k) - 0.5; };
      const ey = clamp(ge[0] - gz[0], -0.5, 0.5), ep = clamp(ge[1] - gz[1], -0.4, 0.4), one3 = [1, 1, 1], Z = { 14: [[2.3, 20.36, 0], [0, 0, 0], [1, 1 + jaw * 4.8, 1 - 0.09 * jaw - 0.30 * suck]], 15: [[2.15, 22, 0], [0, 0, 0], [1, 1 - 0.96 * bl, 1]], 16: [[2.2, 22.5, 0], [0, 0.05 * dart(3) - 0.05 * bl, 0], one3], 17: [[2.15, 22, 0], [0, ep * 0.09 + dart(4) * 0.02, ey * 0.2 + dart(5) * 0.05], [1, 1 - 0.96 * bl, 1]], 18: [[2.3, 20.36, 0], [0.03 * suck, 0.05 * jaw, 0], [1, 1, 1 - 0.3 * suck]], 19: [[2.3, 20.36, 0], [0.035 * jaw + 0.03 * suck, -0.146 * jaw, 0], [1, 1, 1 - 0.3 * suck]], 20: [[2, 22.47, 0], [0, 0, 0], [1, 1 + 0.59 * bl, 1]], 21: [[2, 21.48, 0], [0, 0, 0], [1, 1 + 0.32 * bl, 1]] };
      for (let i = 12; i < 24; i++) { const o = i * 16, z = Z[i]; if (!z) { B.copyWithin(o, 48, 64); continue; } const [q, d, s] = z, x = [0, 1, 2].map(k => q[k] + d[k] - q[k] * s[k]); for (let r = 0; r < 3; r++) { B[o + r] = H[r] * s[0]; B[o + 4 + r] = H[4 + r] * s[1]; B[o + 8 + r] = H[8 + r] * s[2]; B[o + 12 + r] = H[r] * x[0] + H[4 + r] * x[1] + H[8 + r] * x[2] + H[12 + r]; } B[o + 3] = B[o + 7] = B[o + 11] = 0; B[o + 15] = 1; }
    }

    /* ---------------- at ---------------- */
    horse(t) {
      const M = D3.M4, turn = Math.floor(t / LOOP), v = (rn(turn, 77) - 0.5) * 2, c = t % LOOP, near = bump(c, 50.2, 52.0, 60.4, 62.3), HS = D3.horseShift;
      const shake = bump(c, 21.0 + v, 21.3 + v, 22.4 + v, 23.0 + v), shud = bump(c, 72.2 + v, 72.45 + v, 73.7 + v, 74.3 + v), sniff = bump(c, 31.0 + v, 33.0 + v, 38.4 + v, 40.2 + v), man = Math.max(bump(c, 8.5, 9.6, 14.5, 16.0), bump(c, 78, 79.2, 83.6, 85)), cam = bump(c, 90.5 + v, 92.0 + v, 96.0 + v, 97.6 + v), doze = bump(c, 107.5, 111, 119.2, 119.9);
      const nod = bump(c, 26.0 + v, 26.3 + v, 26.5 + v, 26.9 + v) + bump(c, 26.9 + v, 27.2 + v, 27.4 + v, 27.9 + v) * 0.7 + bump(c, 63.4, 63.6, 63.8, 64.3), PW = [101.0, 102.1, 103.2].map(q => bump(c, q + v, q + 0.42 + v, q + 0.5 + v, q + 0.95 + v)), stomp = bump(c, 45.0 + v, 45.25 + v, 45.3 + v, 45.5 + v) + bump(c, 86.4, 86.65, 86.7, 86.9) + PW.reduce((a, b) => Math.max(a, b), 0) * 0.95;
      // gövdesi: ağırlığını yana, öne verir; ayak vurunca, silkinince sarsılır (yük bunu duyar)
      const jolt = [45.5 + v, 86.9, 102.0 + v, 103.1 + v, 104.2 + v].reduce((a, q) => a + (c > q ? Math.exp(-(c - q) * 7) * S((c - q) * 21) : 0), 0);
      HS[0] = hold(t, 13, 31, 1.5, (q) => (q - 0.5) * 1.2) + 0.7 * near; HS[1] = 0.5 * jolt + 0.25 * doze; HS[2] = hold(t, 8.3, 33, 1.1, (q) => (q - 0.5) * 2.1) + 0.10 * S(t * 0.9);
      const p = D3.HPOSE.stand(t, 0.7, nod, stomp, man * 0.55), P = p.t || (p.t = {}), add = (i, x, y, z) => { const q = p[i] = (p[i] || [0, 0, 0]).slice(); q[0] += x; q[1] += y; q[2] += z; }, to = (k, a, b) => { if (k > 0) { p[2] = mix(p[2] || [0, 0, 0], a, k); p[3] = mix(p[3] || [0, 0, 0], b, k); } }; HS[0] = HS[1] = HS[2] = 0;
      if (sniff > 0) { const g = D3.HPOSE.graze(t, 0.7); for (const i of [1, 2, 3]) { p[i] = mix(p[i] || [0, 0, 0], g[i] || [0, 0, 0], sniff * (i > 1 ? 0.92 : 1)); const a = P[i] || [0, 0, 0], b = (g.t && g.t[i]) || [0, 0, 0]; P[i] = mix(a, b, sniff); } for (let i = 5; i < 13; i++) p[i] = mix(p[i] || [0, 0, 0], g[i] || [0, 0, 0], sniff); }
      { const chew = bump(c, 39.5 + v, 40.5 + v, 46, 47); if (chew > 0) add(3, 0.016 * S(t * 5.1) * chew, 0, 0.022 * S(t * 5.1 + 1) * chew); }   // ağzındaki otu çiğner
      // kameraya, sahibine; burnunu omzuna dayar, itip çeker; uyuklarken başı düşer, sonra irkilip kalkar
      to(cam, [0, 0.52, -0.10 + 0.02 * S(t * 0.9)], [0.10, 0.46, 0.02]); { const n = bump(c, 54.9, 55.15, 55.3, 56.1) + 0.8 * bump(c, 57.3, 57.5, 57.65, 58.4), b = 0.02 * S(t * 1.7); to(near, [-0.10, 0.95 + b, -0.39 + 0.04 * n + 0.02 * S(t * 1.1)], [0.03 * S(t * 0.8), 0.57 + 0.09 * n, -0.05 + b]); }
      if (doze > 0) { const d = 0.05 * S(t * 0.7) - 0.10 * bump(c, 114.4, 116.4, 116.5, 116.9); to(doze, [0.02, 0.08, -0.58 + d], [0, 0.05, 0.24 - d * 0.5]); for (const [i, s] of [[13, -1], [14, 1]]) p[i] = mix(p[i] || [0, 0, 0], [s * 0.34, s * 0.7, 0.3], doze); }
      if (near > 0) for (const i of [13, 14]) p[i] = mix(p[i] || [0, 0, 0], [0, 0, -0.08 + 0.12 * S(t * 3.1 + i)], near * 0.8);
      if (shake > 0) { const s = S(t * 24) * shake; add(2, 0.13 * s, 0.05 * s, 0.05 * shake); add(3, 0.34 * S(t * 24 - 0.9) * shake, 0, -0.08 * shake); for (const i of [13, 14]) add(i, 0.7 * S(t * 24 - 1.8 + i) * shake, 0, 0); add(1, 0.022 * s, 0, 0); for (const i of [5, 7, 9, 11]) add(i, -0.022 * s, 0, 0); }
      if (shud > 0) { const s = S(t * 25) * shud; add(1, 0.075 * s, 0, 0); for (const i of [5, 7, 9, 11]) add(i, -0.075 * s, 0, 0); add(2, 0.10 * S(t * 25 - 1.1) * shud, 0, -0.10 * shud); add(3, 0.20 * S(t * 25 - 2) * shud, 0, -0.04 * shud); add(4, 0.4 * S(t * 25 - 2.4) * shud, 0, 0); for (const i of [13, 14]) add(i, 0.5 * S(t * 25 - 2.6 + i) * shud, 0, 0); }   // yelesinden kuyruğuna silkinir
      const fly = Math.pow(Math.max(0, S(t * 0.71 + 1.3)), 14), gust = this.gust = Math.pow(Math.max(0, S(t * 0.23 + 0.6)), 6); add(4, 0.55 * S(t * 7.4) * fly + 0.10 * gust, 0, -0.1 * fly); add(15, 0.8 * S(t * 7.4 - 1.0) * fly + (0.16 + 0.05 * S(t * 5.3)) * gust, 0, 0); add(1, 0.006 * S(t * 41) * bump((t * 0.21) % 1, 0.4, 0.42, 0.46, 0.5), 0, 0);   // kuyruğun savruluşu, derisini titretmesi, esinti
      const r = M.mul(M.translate(...HP), M.mul(M.rotY(HY), M.scale(KS, KS, KS))); D3.skelPose(D3.HORSE_SK, p, r, this.HB); const b = 1 + (0.011 + 0.008 * doze) * S(t * 1.3 + 0.7); this.belly = b;
      // burnundan soluk: silkelenince, uyuklarken ve soğukta görünür
      const bp = (t * 0.21) % 1; this.snort = Math.max(isCold(this.hr) ? 0.5 * bump(bp, 0.45, 0.5, 0.7, 0.85) : 0, isCold(this.hr) ? bump(c, 63.5, 63.6, 63.9, 64.3) + bump(c, 22.6 + v, 22.8 + v, 23.1 + v, 23.5 + v) : 0);
      { const q = PW.findIndex((w, i) => c > 101.0 + 1.1 * i + v + 0.5 && c < 101.0 + 1.1 * i + v + 0.8); if (q >= 0 || c > 45.5 + v && c < 45.6 + v || c > 86.9 && c < 87) this.hoof = [M.xform(this.HB.subarray(6 * 16, 7 * 16), [6.9, 0.3, -2.6]), 1]; else this.hoof = null; }
    }

    /* ---------------- eldeki ve uçan şeyler ---------------- */
    frame(t) {
      let dt = this.pt === null || t < this.pt - 1e-6 || t - this.pt > 2.5 ? -1 : (this.ac = (this.ac || 0) + Math.max(0, t - this.pt)); this.pt = t; if (dt < 0) this.ac = 0; else if (dt < 0.007) dt = 0; else this.ac = 0;   // çok kısa adım birikir: fizik onda patlar
      if (dt < 0) this.an = this.peb = null; if (this.nag) this.horse(t); this.man_(t); if (this.nag) { this.sway(dt); for (let i = 24; i < 27; i++) this.HB[i] *= this.belly; }   // böğrü solukla kabarır
      const M = D3.M4, B = this.B, out = [], lamps = [], put = (p, m) => { for (let i = 0; i < 24; i++) p.bones.set(m, i * 16); out.push(p); };
      const hand = M.xform(B.subarray(112, 128), FINGER), W = B.subarray(32, 48), H = B.subarray(48, 64), dir = (F, d) => { const q = [0, 1, 2].map(i => F[i] * d[0] + F[4 + i] * d[1] + F[8 + i] * d[2]), l = Math.hypot(...q); return q.map(v => v / l); }, frame = (o, x, s = 1) => { const y0 = Math.abs(x[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], z = [x[1] * y0[2] - x[2] * y0[1], x[2] * y0[0] - x[0] * y0[2], x[0] * y0[1] - x[1] * y0[0]], l = Math.hypot(...z), Z = z.map(v => v / l), y = [Z[1] * x[2] - Z[2] * x[1], Z[2] * x[0] - Z[0] * x[2], Z[0] * x[1] - Z[1] * x[0]]; return new Float32Array([x[0] * s, x[1] * s, x[2] * s, 0, y[0] * s, y[1] * s, y[2] * s, 0, Z[0] * s, Z[1] * s, Z[2] * s, 0, o[0], o[1], o[2], 1]); };
      const sm = this.sm, [lip, lipD] = this.lips(); this.tip = this.fire = null; void H;
      if (sm > 1.72 && sm < 32.4) {   // parmaklarının arasında, ağızlığa yakın yerinden tutulur; 3.25-8.25 arası yalnız dudağında
        const fly = sm - 31.22, inLip = sm >= 3.25 && sm <= 8.25, k = this.toLip, hd = dir(W, [0.52, 0.42, 0.75]), un = (v) => { const l = Math.hypot(...v); return v.map(q => q / l); }; let d = inLip ? lipD : un(mix(hd, lipD, k)), o = inLip ? lip : hand.map((v, i) => v - d[i] * GRIP + (i === 1 ? UNDER * k : 0)); const ho = o;
        if (fly > 0) { if (!this._fl || this._fl.n !== Math.floor(t / LOOP)) this._fl = { n: Math.floor(t / LOOP), o: ho.slice(), v: dir(W, [0.75, 0.55, 0.35]).map(v => v * 17) }; const f = this._fl, y = f.o[1] + f.v[1] * fly - 38 * fly * fly; o = [f.o[0] + f.v[0] * fly, Math.max(0.15, y), f.o[2] + f.v[2] * fly]; d = [C(fly * 19), y > 0.15 ? S(fly * 19) : 0, 0.2]; const l = Math.hypot(...d); d = d.map(v => v / l); }
        { const m = frame(o, d, CIG), g = ez(1.72, 2.0, sm); if (g < 1) for (let i = 0; i < 3; i++) { m[12 + i] = hand[i] + (m[12 + i] - hand[i]) * g; m[i] *= g; } put(sm > 6.0 ? this.cig : this.cig0, m); } const L = this.cigL * CIG, tip = o.map((v, i) => v + d[i] * L); if (sm > 6.0) { this.tip = tip; const g = 0.10 + 0.05 * S(t * 3) + 0.62 * this.ember; lamps.push([...tip.map((v, i) => v + d[i] * 0.6), g]); }
      }
      if (sm > 4.3 && sm < 7.8) {   // kibrit: kalçasına sürter, alevi sigaranın ucuna tutar, sallayıp söndürür
        const w = this.matchAt(W, lip, lipD), k = this.toTip, d0 = dir(W, [0.55, 0.60, -0.35]), d = w.d.map((v, i) => d0[i] + (v - d0[i]) * k), l = Math.hypot(...d), u = d.map(v => v / l), g = ez(4.3, 4.45, sm) * (1 - ez(7.6, 7.8, sm)), f = ez(4.62, 4.8, sm) * (1 - ez(7.35, 7.5, sm)), h = hand.map((v, i) => v + u[i] * MATCH * g); put(this.match, frame(hand, u, Math.max(0.05, g)));
        if (f > 0.02) { const q = 1.2 * f * (0.92 + 0.12 * S(t * 23) + 0.08 * S(t * 37)), flare = 1 + 0.5 * bump(sm, 4.62, 4.75, 4.85, 5.1); put(this.flame, M.mul(M.translate(...h), M.mul(M.rotZ(0.10 * S(t * 11)), M.scale(q * flare, q * flare, q * flare)))); this.fire = h; lamps.unshift([h[0], h[1] + 0.5, h[2] + 0.3, (0.75 + 0.2 * S(t * 23)) * f]); }
      }
      if (this.act.watch) { const d = dir(W, [0.25, 0.1, 0.96]); const m = frame(hand.map((v, i) => v + dir(W, [0.6, 0.5, -0.3])[i] * 0.8), dir(W, [0.1, 0.05, 1])); void d; put(this.watch, M.mul(m, M.rotY(PI / 2 - 0.4))); }
      if (this.chain) { this.chain.bones.set(W, 0); for (let i = 1; i < 24; i++) this.chain.bones.set(W, i * 16); out.push(this.chain); }
      for (const q of this.birds) {   // sıçrar, yem arar, başını kesik kesik çevirir
        const s = 31 + q.i * 7, n = Math.floor(t / 2.6 + q.i * 0.37), u = (t / 2.6 + q.i * 0.37 - n) * 2.6, hop = q.y ? 0 : (rn(n, s) - 0.5) * 2.4, hop0 = q.y ? 0 : (rn(n - 1, s) - 0.5) * 2.4, k = ez(0, 0.26, u), a = rn(n, s + 1) * 1.6 - 0.8 + (q.x > 0 ? PI : 0), a0 = rn(n - 1, s + 1) * 1.6 - 0.8 + (q.x > 0 ? PI : 0), x = q.x + hop0 + (hop - hop0) * k, y = q.y + (q.y ? 0 : S(k * PI) * 0.7), yaw = a0 + (a - a0) * k, pk = q.y || rn(n, s + 2) < 0.4 ? 0 : bump((u * 1.7) % 1, 0.1, 0.25, 0.4, 0.6) * (u > 0.6 ? 1 : 0), ht = hold(t + q.i, 0.9, s + 3, 0.08, (v) => (v - 0.5) * 1.5);
        const base = M.mul(M.translate(x, y, q.z), M.mul(M.rotY(yaw), M.scale(q.s, q.s, q.s))), bd = M.mul(base, M.mul(M.translate(0, 0.9, 0), M.mul(M.rotZ(-0.75 * pk), M.translate(0, -0.9, 0)))); put(q.body, bd); put(q.head, M.mul(bd, M.mul(M.translate(0.7, 1.5, 0), M.mul(M.rotY(ht * (1 - pk)), M.translate(-0.7, -1.5, 0))))); q.body.yaw = q.head.yaw = yaw;
      }
      const parts = [...this.fixed.filter(p => !this.birds.some(q => q.body === p || q.head === p)), { mesh: this.man, bones: this.B, yaw: this.yaw }]; if (this.open) parts.push({ mesh: this.palm.mesh, bones: this.palm.bones, yaw: this.yaw }); if (this.nag) { parts.push({ mesh: this.nag, bones: this.HB, yaw: HY }); for (const l of this.load) { parts.push({ mesh: l.mesh, bones: l.bones, yaw: HY }); if (l.lash) parts.push(l.lash); } if (this.lash) parts.push(this.lash); for (const q of this.ropes) parts.push({ mesh: q.mesh, bones: q.bones, yaw: HY }); }
      if (this.peb) { const u = t - this.peb.t, q = this.peb.o; if (u > 0 && u < 6) { const f = Math.min(u, 0.62), h = Math.max(0, 9 * f - 14.5 * f * f), w = u < 0.62 ? u : 0.62 + (1 - Math.exp(-(u - 0.62) * 3)) * 0.35; put(this.stone, M.mul(M.translate(q[0] - w * 13, q[1] + h, q[2] + w * 5), M.rotZ(w * 14))); } }
      // soluk buharı ve toz: [yer, yön, kuvvet]; js/menu-scene.js çizer
      const puff = []; if (this.mist > 0.05) puff.push([lip, lipD, this.mist]); else if (isCold(this.hr) && sm < 0) { const b = (t * 0.235) % 1, k = bump(b, 0.45, 0.52, 0.70, 0.85); if (k > 0.05) puff.push([lip, lipD, k * 0.4]); } if (this.nag && this.snort > 0.05) { const N = this.HB.subarray(48, 64); puff.push([M.xform(N, [21.9, 27.6, 0]), dir(N, [0.8, -0.6, 0]), this.snort]); }
      parts.push(...out); return { parts, lamps, mouth: lip, mouthD: lipD, puff, dust: [this.dust, this.hoof].filter(Boolean) };
    }
  }
  return { Life, YAW, HP, LOOP, SMOKE, PET, plan };
})();
