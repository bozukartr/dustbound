'use strict';
/* ==========================================================
   FRONTIER'S END — ana menüdeki kişi ve atın canlılığı (yalnız menüde; oyundaki bekleyiş js/models3d.js'dedir)
   Kişi: ağırlığını bir bacağından öbürüne verir (ayakları yerinde, dizleri kendiliğinden bükülür), soluk alır, bakışını gezdirir
   (önce gözü, sonra başı, en son gövdesi döner), göz kırpar. Arada cebinden sigarasını çıkarır, kibriti çakar, rüzgâra siper eder,
   içer, izmariti fırlatır; şapkasına dokunur, saatine bakar, ensesini ovar.
   At: bacak dinlendirir, sinek kovalar, başını silker, ön ayağını vurur, yeri koklar. Son kayıttaki yükü eyerinin arkasındadır.
   Çevresi hayatına göredir: fakirin çıkını, işini bilenin yatak rulosu, zenginin deri sandığı ve para kasası; iyi ünlünün
   çevresinde serçeler, kötü ünlünün çevresinde kargalar ve kendi ilanı.
   Her şey saniyeye (t) bağlıdır: aynı t aynı kareyi verir.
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
  const LOOP = 66, SMOKE = [5, 34.5], DRAG = [12.4, 18.8, 25.2];
  const LIST = (F) => [['smoke', ...SMOKE], ['hat', 43, 3.2], [F.w >= 2 ? 'watch' : 'neck', 50, 4.4], ['roll', 58.5, 3.6]];

  class Life {
    /* F: kaydın özeti { look, horse, load, w: varlık 0-3, h: itibar, gun, bty } */
    constructor(F, age) {
      this.F = F; this.B = new Float32Array(24 * 16); this.HB = new Float32Array(24 * 16); this.queue = []; this.parts = []; this.fixed = []; this.smoke = []; this.last = 0; this.need = [];
      this.need.push(() => { const L = Object.assign(InkModel.look(F.look), {}), HL = D3.humanLook(L, { hasGun: !!F.gun }, age); this.man = D3.buildHuman(HL); });
      if (F.horse) { this.need.push(() => { this.nag = D3.buildHorse(D3.horseHL(F.horse, !F.horse.bare, F.w > 0 && !(F.load || []).length)); }); if (F.load && F.load.length) this.need.push(() => { this.load = D3.saddleLoads(F.load); }); }
      this.need.push(() => this.props());
    }
    /* hazırlık her karede bir parça */
    step() { const f = this.need.shift(); if (f) f(); return !this.need.length; }
    get ready() { return !this.need.length; }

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
      const cigar = F.w >= 3; this.cig = put(mk(500, (m) => { const r = cigar ? 0.2 : 0.125, l = cigar ? 2.5 : 1.9; m.tube([0, 0, 0], [l, 0, 0], r * (cigar ? 0.8 : 1), r, K(cigar ? '#6b4327' : '#efe6d0'), { seg: 8 }); if (cigar) m.tube([0.8, 0, 0], [1.1, 0, 0], r * 1.06, r * 1.08, brass, { seg: 8 }); m.set({ mat: MAT.FIRE }); m.ell(l + 0.05, 0, 0, 0.17, r * 1.05, r * 1.05, K('#ff7a2e'), { nu: 8, nv: 5 }); }), at(0, 0)); this.cigL = cigar ? 2.55 : 1.95;
      this.match = put(mk(300, (m) => { m.tube([0, 0, 0], [1.15, 0, 0], 0.07, 0.07, K('#d9b987'), { seg: 5 }); m.set({ mat: MAT.FIRE }); m.ell(1.3, 0.22, 0, 0.2, 0.42, 0.2, K('#ffb03a'), { nu: 8, nv: 6 }); }), at(0, 0));
      this.watch = put(mk(700, (m) => { m.tube([0, 0, -0.12], [0, 0, 0.12], 0.66, 0.66, brass, { seg: 16, caps: true }); m.tube([0, 0, 0.12], [0, 0, 0.15], 0.52, 0.52, K('#f2ead6'), { seg: 16, caps: true }); m.box(0.1, 0.12, 0.17, 0.07, 0.42, 0.03, iron); m.cyl(0, 0.66, 0, 0.14, 0.2, brass, { seg: 7 }); }), at(0, 0));
      if (F.w >= 2 && !(F.look.coatLen > 0.5 && F.look.outfit !== 'vest')) { this.chain = put(mk(500, (m) => { let q = null; for (let i = 0; i <= 10; i++) { const u = i / 10, r = [2.62 - 0.35 * Math.abs(u - 0.5), 11.9 - S(u * PI) * 0.85, -0.3 + u * 2.1]; if (q) m.tube(q, r, 0.09, 0.09, brass, { seg: 5 }); q = r; } }), at(0, 0)); }
      this.fixed = this.fixed.filter(p => ![this.cig, this.match, this.watch, this.chain].includes(p)); void rope; void dark;
    }

    /* ---------------- kişi ---------------- */
    man_(t) {
      const F = this.F, M4 = D3.M4, A = {}, u0 = t % LOOP, turn = Math.floor(t / LOOP); for (const [n, a, d] of LIST(F)) if (u0 >= a && u0 < a + d) { A.n = n; A.u = u0 - a; A.d = d; }
      const sm = A.n === 'smoke' ? A.u : -1, shy = F.h <= -30 ? 1 : 0, proud = F.h >= 35 ? 1 : 0;
      // ağırlık: -1 sol bacak, 1 sağ. Yana kayarken kalça hafifçe iner
      const wt = hold(t, 9.4, 4, 1.7, (v, n) => (n % 2 ? 1 : -1) * (0.55 + 0.45 * v)), mv = Math.abs(hold(t + 0.35, 9.4, 4, 1.7, (v, n) => (n % 2 ? 1 : -1)) - hold(t - 0.35, 9.4, 4, 1.7, (v, n) => (n % 2 ? 1 : -1))), drift = 0.05 * S(t * 0.83) + 0.035 * S(t * 1.37 + 1) + 0.02 * S(t * 2.9 + 2);
      // soluk: alış kısa, veriş uzun; nefes çekerken derin
      let deep = 0, ember = 0, blow = 0; if (sm > 0) { for (const d of [8.35, ...DRAG.map(q => q + 1.1)]) { deep += bump(sm, d, d + 0.75, d + 1.7, d + 3.1); ember = Math.max(ember, bump(sm, d, d + 0.2, d + 0.7, d + 1.0)); blow = Math.max(blow, bump(sm, d + 1.75, d + 1.9, d + 2.9, d + 3.3)); } }
      const bp = (t * 0.235) % 1, br = (bp < 0.4 ? ez(0, 0.4, bp) : 1 - ez(0.42, 0.95, bp)) * (1 - deep) + deep * 1.9;
      // bakış: gözler önde, baş ardından, gövde en son
      const G8 = shy ? [[-0.62, -0.06], [0.42, -0.10], [-0.2, -0.26], [0.86, 0.0], [-0.85, 0.02]] : [[-0.58, 0.04], [0.40, 0.03], [-0.34, 0.20], [0.78, 0.05], [-0.15, -0.10], [-0.80, 0.06], [0.52, 0.0]], pickG = (v, n) => G8[Math.floor(v * G8.length * 0.999)], lookAt = (T, d) => hold(T, 5.2, 21, d, pickG);
      let gz = lookAt(t, 0.62), ge = lookAt(t + 0.13, 0.16), gb = lookAt(t - 0.25, 1.1); const aim = (y, p, k) => { gz = mix(gz, [y, p], k); ge = mix(ge, [y, p], k); gb = mix(gb, [y, p], k * 0.7); };
      const p = [], T = p.t = {}, pel = wt * 0.62 + drift, roll = -wt * 0.055, low = -0.10 - 0.34 * mv;
      T[1] = [0.05 * S(t * 0.6), low + 0.04 * br, pel]; p[1] = [roll, gb[0] * 0.10, -0.012];
      p[2] = [-roll * 1.5 - 0.018 * drift, gb[0] * 0.17, 0.02 + 0.03 * br - 0.03 * shy + 0.02 * proud]; T[2] = [0.02 * br, 0.10 * br, 0];
      // kollar: sağ el belde (duruş), sol el yanda sarkar; ağırlık değişince geriden gelir
      const lag = hold(t - 0.3, 9.4, 4, 2.0, (v, n) => (n % 2 ? 1 : -1)), rest = hold(t, 21, 9, 1.4, (v) => (v > 0.45 ? 1 : 0));
      p[4] = [0.13 + 0.03 * lag, 0, -0.04 + 0.05 * S(t * 0.9) * 0.4 + 0.03 * lag]; p[5] = [0, 0, 0.26 + 0.03 * br];
      p[6] = [-0.30 - 0.015 * br, 0, -0.42 + 0.02 * br]; p[7] = [0.62, 0, 1.12];
      let R = null, wr = 0, Lh = null, wl = 0, bow = 0, nod = 0, tilt = 0, jaw = 0, squint = 0.10 + 0.10 * shy, mouthCig = 0;
      if (rest > 0) { Lh = [1.95, 10.5, -2.5]; wl = rest; }   // sol başparmağı kemerinde
      if (sm >= 0) {
        const K = [[0, [0.55, 10.7, 3.55]], [0.95, [3.0, 14.4, -0.7]], [1.25, [2.75, 14.1, -0.9]], [1.55, [2.95, 14.35, -0.75]], [1.95, [2.8, 14.15, -0.85]], [2.5, [4.9, 14.9, 0.6]], [3.25, [4.35, 19.15, 0.95]], [3.65, [4.35, 19.1, 0.95]], [4.35, [1.0, 9.7, 3.7]], [4.55, [0.7, 9.4, 3.7]], [4.72, [3.0, 10.9, 4.1]], [5.55, [4.75, 18.6, 0.75]], [6.95, [4.75, 18.65, 0.75]], [7.35, [4.9, 15.6, 2.6]], [7.75, [4.9, 15.2, 2.8]], [8.25, [4.35, 19.15, 0.95]], [9.25, [4.35, 19.15, 0.95]], [10.5, [4.1, 12.6, 3.5]]];
        for (const d of DRAG) K.push([d, [4.1 + 0.2 * S(d), 12.6, 3.5]], [d + 1.05, [4.35, 19.15, 0.95]], [d + 2.0, [4.35, 19.15, 0.95]], [d + 3.15, [4.15, 12.7 - 0.3 * S(d), 3.5]]); K.push([31.0, [3.9, 13.0, 3.0]], [31.25, [5.4, 13.6, 4.3]], [31.9, [4.4, 12.2, 3.9]], [33.6, [0.55, 10.7, 3.55]]);
        R = track(K, sm).slice(); wr = ez(0, 0.7, sm) * (1 - ez(33.0, 34.3, sm)); if (sm > 7.3 && sm < 7.85) R[2] += S((sm - 7.3) * 34) * 0.42; if (sm > 0.95 && sm < 1.95) R[1] += S(sm * 19) * 0.12; for (const q of [16.4, 23.0]) R[1] += S(clamp((sm - q) / 0.34, 0, 1) * PI * 2) * -0.28;   // külünü silker
        const cup = bump(sm, 4.75, 5.6, 6.95, 7.7); if (cup > 0) { Lh = Lh ? mix(Lh, [4.7, 18.5, -0.95], cup) : [4.7, 18.5, -0.95]; wl = Math.max(wl, cup); }
        bow = bump(sm, 0.3, 0.9, 1.9, 2.8) * 0.30 + bump(sm, 3.7, 4.2, 4.8, 5.3) * 0.24 + bump(sm, 5.0, 5.6, 6.9, 7.6) * 0.17; aim(-0.12, -0.05, Math.min(1, bow * 5)); aim(-0.16, -0.02, Math.max(bump(sm, 2.5, 3.1, 3.7, 4.2), bump(sm, 7.7, 8.15, 9.3, 9.9), ...DRAG.map(d => bump(sm, d + 0.3, d + 0.95, d + 2.05, d + 2.7)))); const up = blow;   // eli ağzına gelirken başı ona döner
         if (up > 0) { aim(-0.42, 0.16, up * 0.9); tilt -= 0.03 * up; } jaw = blow * 0.42; squint += 0.30 * Math.max(ember, bump(sm, 5.2, 5.7, 6.9, 7.3)); mouthCig = sm > 3.2 && sm < 8.4 ? 1 : 0;
      } else if (A.n === 'hat') { const k = bump(A.u, 0, 0.8, 2.1, 3.1); R = track([[0, [0.55, 10.7, 3.55]], [0.85, [3.6, 22.4, 1.9]], [1.9, [3.7, 22.2, 1.9]], [3.1, [0.55, 10.7, 3.55]]], A.u); wr = k; const n = bump(A.u, 0.8, 1.2, 1.5, 2.1); bow = 0.20 * n; aim(0.46, 0.0, k); }
      else if (A.n === 'watch') { const k = bump(A.u, 0.1, 0.9, 3.3, 4.3); R = track([[0, [0.55, 10.7, 3.55]], [0.8, [2.7, 12.1, 1.5]], [1.5, [4.9, 14.0, 1.1]], [3.0, [4.9, 14.0, 1.1]], [3.6, [2.7, 12.1, 1.5]], [4.4, [0.55, 10.7, 3.55]]], A.u); wr = k; const n = bump(A.u, 1.0, 1.5, 2.8, 3.4); bow = 0.32 * n; aim(0.10, -0.06, n); A.watch = A.u > 0.85 && A.u < 3.62; }
      else if (A.n === 'neck') { const k = bump(A.u, 0, 0.9, 3.1, 4.2), s = S(A.u * 8.5) * 0.5; R = track([[0, [0.55, 10.7, 3.55]], [0.9, [-0.4, 20.6, 2.4]], [3.1, [-0.4, 20.6, 2.4]], [4.3, [0.55, 10.7, 3.55]]], A.u).slice(); R[1] += s * k; R[0] += s * 0.4 * k; wr = k; tilt = -0.16 * k; bow = 0.12 * k; }
      else if (A.n === 'roll') { const k = bump(A.u, 0, 0.8, 2.6, 3.5); tilt = 0.20 * S(A.u * 1.9) * k; T[2][1] += 0.45 * bump(A.u, 0.2, 0.9, 1.3, 2.2); p[2][2] += 0.06 * k; aim(-0.1, 0.08, k * 0.6); }
      { const hip = [0.55, 10.7 + 0.05 * br, 3.55]; D3.contactHands(p, null, null, 1, null, { right: R ? mix(hip, R, wr) : hip, left: Lh || [0, 11, -4], wr: 1, wl }); }
      p[3] = [tilt - roll * 0.4, gz[0] - p[2][1] - p[1][1], gz[1] * 0.85 - bow - 0.02 * br + 0.03 * proud - 0.07 * shy - p[2][2]];
      // bacaklar: ayaklar yerinde, kalça nereye giderse diz onu izler
      { const r = p[1], piv = [0, 9.6, 0], R1 = M4.mul(M4.rotY(r[1]), M4.mul(M4.rotZ(r[2]), M4.rotX(r[0]))), I = (v) => [0, 1, 2].map(k => R1[k * 4] * v[0] + R1[k * 4 + 1] * v[1] + R1[k * 4 + 2] * v[2]); for (const [i, z, fx, fz] of [[8, -1.75, 0.95, -2.15], [10, 1.75, -0.75, 2.45]]) { const q = M4.xform(R1, [0, 9.4 - piv[1], z]), h = [0, 1, 2].map(k => q[k] + piv[k] + T[1][k]), v = I([fx - h[0], -h[1], fz - h[2]]), [a, k] = D3.legIK(v[0], Math.hypot(v[1], v[2])); p[i] = [Math.asin(clamp(-v[2] / (4.2 + 5.2 * C(k)), -0.6, 0.6)), 0, a]; p[i + 1] = [0, 0, k]; } }
      D3.skelPose(D3.HUMAN_SK, p, M4.rotY(YAW), this.B); this.face(t + turn * 0.1, ge, gz, jaw, squint, Math.max(0, ember * 0.6));
      Object.assign(this, { sm, ember, blow, mouthCig, act: A });
    }
    face(t, ge, gz, jaw, squint, suck) {
      const B = this.B, H = B.subarray(48, 64), c = Math.floor(t / 3.3), u = t - c * 3.3 - 0.3 - rn(c, 7) * 2.2, dbl = rn(c, 8) > 0.72 ? 0.34 : 9, one = (v) => clamp(v / 0.07, 0, 1) * clamp((0.20 - v) / 0.11, 0, 1), bl = squint + (1 - squint) * Math.max(one(u), one(u - dbl)), dart = (s) => { const n = Math.floor(t * 1.4), k = ez(0, 0.1, t * 1.4 - n); return (rn(n - 1, s) * (1 - k) + rn(n, s) * k) - 0.5; };
      const ey = clamp(ge[0] - gz[0], -0.5, 0.5), ep = clamp(ge[1] - gz[1], -0.4, 0.4), one3 = [1, 1, 1], Z = { 14: [[2.3, 20.36, 0], [0, 0, 0], [1, 1 + jaw * 4.8, 1 - 0.09 * jaw - 0.30 * suck]], 15: [[2.15, 22, 0], [0, 0, 0], [1, 1 - 0.96 * bl, 1]], 16: [[2.2, 22.5, 0], [0, 0.05 * dart(3) - 0.05 * bl, 0], one3], 17: [[2.15, 22, 0], [0, ep * 0.09 + dart(4) * 0.02, ey * 0.2 + dart(5) * 0.05], [1, 1 - 0.96 * bl, 1]], 18: [[2.3, 20.36, 0], [0.03 * suck, 0.05 * jaw, 0], [1, 1, 1 - 0.3 * suck]], 19: [[2.3, 20.36, 0], [0.035 * jaw + 0.03 * suck, -0.146 * jaw, 0], [1, 1, 1 - 0.3 * suck]], 20: [[2, 22.47, 0], [0, 0, 0], [1, 1 + 0.59 * bl, 1]], 21: [[2, 21.48, 0], [0, 0, 0], [1, 1 + 0.32 * bl, 1]] };
      for (let i = 12; i < 24; i++) { const o = i * 16, z = Z[i]; if (!z) { B.copyWithin(o, 48, 64); continue; } const [q, d, s] = z, x = [0, 1, 2].map(k => q[k] + d[k] - q[k] * s[k]); for (let r = 0; r < 3; r++) { B[o + r] = H[r] * s[0]; B[o + 4 + r] = H[4 + r] * s[1]; B[o + 8 + r] = H[8 + r] * s[2]; B[o + 12 + r] = H[r] * x[0] + H[4 + r] * x[1] + H[8 + r] * x[2] + H[12 + r]; } B[o + 3] = B[o + 7] = B[o + 11] = 0; B[o + 15] = 1; }
    }

    /* ---------------- at ---------------- */
    horse(t) {
      const M = D3.M4, c = t % 47, shake = bump(c, 15.2, 15.5, 16.5, 17.1), stomp = bump(c, 27.0, 27.25, 27.3, 27.5) + bump(c, 27.7, 27.95, 28.0, 28.2), sniff = bump(c, 33.0, 35.0, 39.6, 41.4), man = bump(c, 6.5, 7.6, 11.6, 13.0), nod = bump(c, 21, 21.3, 21.5, 21.9) + bump(c, 21.9, 22.2, 22.4, 22.9) * 0.7;
      const p = D3.HPOSE.stand(t, 0.7, nod, stomp, man * 0.55), P = p.t || (p.t = {}), add = (i, x, y, z) => { const q = p[i] = (p[i] || [0, 0, 0]).slice(); q[0] += x; q[1] += y; q[2] += z; };
      if (sniff > 0) { const g = D3.HPOSE.graze(t, 0.7); for (const i of [1, 2, 3]) { p[i] = mix(p[i] || [0, 0, 0], g[i] || [0, 0, 0], sniff * (i > 1 ? 0.92 : 1)); const a = P[i] || [0, 0, 0], b = (g.t && g.t[i]) || [0, 0, 0]; P[i] = mix(a, b, sniff); } for (let i = 5; i < 13; i++) p[i] = mix(p[i] || [0, 0, 0], g[i] || [0, 0, 0], sniff); }
      if (shake > 0) { const s = S(t * 24) * shake; add(2, 0.13 * s, 0.05 * s, 0.05 * shake); add(3, 0.34 * S(t * 24 - 0.9) * shake, 0, -0.08 * shake); for (const i of [13, 14]) add(i, 0.7 * S(t * 24 - 1.8 + i) * shake, 0, 0); add(1, 0.012 * s, 0, 0); }
      const fly = Math.pow(Math.max(0, S(t * 0.71 + 1.3)), 14); add(4, 0.55 * S(t * 7.4) * fly, 0, -0.1 * fly); add(15, 0.8 * S(t * 7.4 - 1.0) * fly, 0, 0); add(1, 0.006 * S(t * 41) * bump((t * 0.21) % 1, 0.4, 0.42, 0.46, 0.5), 0, 0);   // kuyruğun savruluşu, derisini titretmesi
      const k = 0.823, r = M.mul(M.translate(...HP), M.mul(M.rotY(HY), M.scale(k, k, k))); D3.skelPose(D3.HORSE_SK, p, r, this.HB); const b = 1 + 0.011 * S(t * 1.3 + 0.7); for (let i = 24; i < 27; i++) this.HB[i] *= b;   // böğrü solukla kabarır
    }

    /* ---------------- eldeki ve uçan şeyler ---------------- */
    frame(t) {
      this.man_(t); if (this.nag) this.horse(t); const M = D3.M4, B = this.B, out = [], lamps = [], put = (p, m) => { for (let i = 0; i < 24; i++) p.bones.set(m, i * 16); out.push(p); };
      const hand = M.xform(B.subarray(112, 128), [0.75, 9.0, 4.45]), W = B.subarray(32, 48), H = B.subarray(48, 64), dir = (F, d) => { const q = [0, 1, 2].map(i => F[i] * d[0] + F[4 + i] * d[1] + F[8 + i] * d[2]), l = Math.hypot(...q); return q.map(v => v / l); }, frame = (o, x, s = 1) => { const y0 = Math.abs(x[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], z = [x[1] * y0[2] - x[2] * y0[1], x[2] * y0[0] - x[0] * y0[2], x[0] * y0[1] - x[1] * y0[0]], l = Math.hypot(...z), Z = z.map(v => v / l), y = [Z[1] * x[2] - Z[2] * x[1], Z[2] * x[0] - Z[0] * x[2], Z[0] * x[1] - Z[1] * x[0]]; return new Float32Array([x[0] * s, x[1] * s, x[2] * s, 0, y[0] * s, y[1] * s, y[2] * s, 0, Z[0] * s, Z[1] * s, Z[2] * s, 0, o[0], o[1], o[2], 1]); };
      const sm = this.sm, lip = M.xform(H, [2.75, 20.3, 0.32]), lipD = dir(H, [0.97, 0.02, 0.22]); this.tip = null;
      if (sm > 1.95 && sm < 32.4) {
        let o, d, fly = sm - 31.22; const at = sm > 3.2 && sm < 8.4 ? 1 : sm <= 3.2 ? ez(2.75, 3.2, sm) : Math.max(1 - ez(9.2, 9.7, sm), ...DRAG.map(q => bump(sm, q + 0.75, q + 1.05, q + 2.0, q + 2.4)));
        const hd = dir(W, [0.52, 0.42, 0.75]), ho = hand.map((v, i) => v + hd[i] * 0.35); o = mix(ho, lip, at); d = mix(hd, lipD, at); { const l = Math.hypot(...d); d = d.map(v => v / l); }
        if (fly > 0) { if (!this._fl || this._fl.n !== Math.floor(t / LOOP)) this._fl = { n: Math.floor(t / LOOP), o: ho.slice(), v: dir(W, [0.75, 0.55, 0.35]).map(v => v * 17) }; const f = this._fl, y = f.o[1] + f.v[1] * fly - 38 * fly * fly; o = [f.o[0] + f.v[0] * fly, Math.max(0.15, y), f.o[2] + f.v[2] * fly]; d = [C(fly * 19), y > 0.15 ? S(fly * 19) : 0, 0.2]; const l = Math.hypot(...d); d = d.map(v => v / l); }
        put(this.cig, frame(o, d, 0.86)); const L = this.cigL * 0.86, tip = o.map((v, i) => v + d[i] * L); if (sm > 6.0) { this.tip = tip; const g = 0.10 + 0.05 * S(t * 3) + 0.62 * this.ember; lamps.push([...tip.map((v, i) => v + d[i] * 0.6), g]); }
      }
      if (sm > 4.62 && sm < 7.8) { const d = dir(W, [0.25, 0.9, -0.3]), o = hand.map((v, i) => v + d[i] * 0.3); put(this.match, frame(o, d, 0.95 * (1 - ez(7.45, 7.75, sm) * 0.6))); if (sm < 7.5) lamps.unshift([o[0] + d[0] * 1.5, o[1] + d[1] * 1.5, o[2] + d[2] * 1.5 + 0.3, (0.75 + 0.2 * S(t * 23)) * ez(4.62, 4.8, sm) * (1 - ez(7.3, 7.5, sm))]); }
      if (this.act.watch) { const d = dir(W, [0.25, 0.1, 0.96]); const m = frame(hand.map((v, i) => v + dir(W, [0.6, 0.5, -0.3])[i] * 0.8), dir(W, [0.1, 0.05, 1])); void d; put(this.watch, M.mul(m, M.rotY(PI / 2 - 0.4))); }
      if (this.chain) { this.chain.bones.set(W, 0); for (let i = 1; i < 24; i++) this.chain.bones.set(W, i * 16); out.push(this.chain); }
      for (const q of this.birds) {   // sıçrar, yem arar, başını kesik kesik çevirir
        const s = 31 + q.i * 7, n = Math.floor(t / 2.6 + q.i * 0.37), u = (t / 2.6 + q.i * 0.37 - n) * 2.6, hop = q.y ? 0 : (rn(n, s) - 0.5) * 2.4, hop0 = q.y ? 0 : (rn(n - 1, s) - 0.5) * 2.4, k = ez(0, 0.26, u), a = rn(n, s + 1) * 1.6 - 0.8 + (q.x > 0 ? PI : 0), a0 = rn(n - 1, s + 1) * 1.6 - 0.8 + (q.x > 0 ? PI : 0), x = q.x + hop0 + (hop - hop0) * k, y = q.y + (q.y ? 0 : S(k * PI) * 0.7), yaw = a0 + (a - a0) * k, pk = q.y || rn(n, s + 2) < 0.4 ? 0 : bump((u * 1.7) % 1, 0.1, 0.25, 0.4, 0.6) * (u > 0.6 ? 1 : 0), ht = hold(t + q.i, 0.9, s + 3, 0.08, (v) => (v - 0.5) * 1.5);
        const base = M.mul(M.translate(x, y, q.z), M.mul(M.rotY(yaw), M.scale(q.s, q.s, q.s))), bd = M.mul(base, M.mul(M.translate(0, 0.9, 0), M.mul(M.rotZ(-0.75 * pk), M.translate(0, -0.9, 0)))); put(q.body, bd); put(q.head, M.mul(bd, M.mul(M.translate(0.7, 1.5, 0), M.mul(M.rotY(ht * (1 - pk)), M.translate(-0.7, -1.5, 0))))); q.body.yaw = q.head.yaw = yaw;
      }
      const parts = [...this.fixed.filter(p => !this.birds.some(q => q.body === p || q.head === p)), { mesh: this.man, bones: this.B, yaw: YAW }]; if (this.nag) { parts.push({ mesh: this.nag, bones: this.HB, yaw: HY }); if (this.load) for (const l of this.load) { l.place(this.HB.subarray(16, 32)); parts.push({ mesh: l.mesh, bones: l.bones, yaw: HY }); } }
      parts.push(...out); return { parts, lamps, mouth: lip, mouthD: lipD };
    }
  }
  return { Life, YAW, HP, LOOP, SMOKE };
})();
