'use strict';
/* ==========================================================
   FRONTIER'S END — sinematik oyuncular ve kurgu
   Hikâye sinematiklerindeki insanlar, atlar ve hayvanlar oyunun 3B modelleridir (js/models3d.js: buildHuman,
   buildHorse, buildAnimal): oyundakiyle aynı görünüş ve aynı iskelet. Model kemik kemik ayrı ağlara bölünür, her
   kare kemiklerin duruşu hesaplanır ve her parça kendi dönüşümüyle çizilir; ışığı gölgelendiricide hesaplanır
   (js/cinema.js uDyn: parça döndükçe ışık doğru yandan düşer).
   Ölçek: insan modelinin baş tepesi ~1.77 m, atın sağrısı ~1.55 m (sinematikte 1 birim = 1 metre).

   Yakın çekim için yüze ağız, kaş ve göz kırpma eklenir. Duruş katmanları:
     - temel duruş: ayakta (soluk alıp verme, ağırlığı bir ayaktan öbürüne aktarma), yürüyüş (adım evresi
       gidilen yola bağlı: ayak kaymaz), oturuş, at üstünde, yüzüstü uzanma
     - konuşma: ağız seslendirme kaydının şiddet zarfıyla açılır (kayıt yoksa hece ritmi), vurgularda el ve baş
       iner, kaşlar kalkar; soruda baş yana eğilir; satırın yönergesi (dir: g jest, l bakış, m duygu) jesti seçer
     - dinleme: konuşana bakar, vurgularda arada başını sallar
     - bakış: baş ve gövde hedefe döner (yumuşak geçiş); uzun satırda konuşan düşünürken bir an başka yere bakar
   Her şey sinematiğin zamanının (t) işlevidir: dondurulmuş karede (testler) aynı görüntü çıkar.

   Kurgu (K.cutDialog): satırlara göre çekim listesi — açılış genel çekimi, konuşana omuz üstü çekim, duygulu
   satırda yakın çekim, aynı kişi uzun konuşunca açı değişir, en sonda kapanış çekimi; konuşmadaki kesmeler düz
   kesmedir (kararma yok). Kamera kuruluşları (K.setup) 180° kuralına uyar: kamera iki kişiyi birleştiren çizginin
   hep aynı yanında kalır.
   ========================================================== */
(() => {
  const K = Cinema.kit, { M4, V, ease, cl01 } = K;
  const HS = 0.0724, HORSE_S = 0.0596, BEAST_S = 0.085;
  // modelin eksenleri (x ileri, y yukarı, z sağ) → sinematiğin eksenleri (yüz +z yönüne bakar)
  const AX = M4.ry(-Math.PI / 2);
  const SC3 = (x, y, z) => new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]);
  const hsh = (a, b = 0) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const sm = (x) => { x = cl01(x); return x * x * (3 - 2 * x); };
  const lerp = (a, b, k) => a + (b - a) * k;
  const wrapA = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
  const D3C = (h) => D3.C(h);

  /* ---------------- modelden kemik kemik parçalar ---------------- */
  // D3 ağının köşeleri (32 bayt: konum, normal, renk, kemik) → kemik başına sinematik köşe dizisi (VSZ = 15)
  function split(dm, nb, L, remap) {
    const f = dm.f32, u = dm.u8, out = new Array(nb);
    for (let i = 0; i < dm.count; i++) {
      const o = i * 8, b = i * 32;
      let bone = u[b + 28];
      if (remap) bone = remap(bone, u[b + 24], u[b + 25], u[b + 26]);
      if (bone < 0) continue;
      const r = u[b + 24] / 255, g = u[b + 25] / 255, bl = u[b + 26] / 255;
      const A = out[bone] || (out[bone] = []);
      A.push(f[o], f[o + 1], f[o + 2], r * 0.8, g * 0.8, bl * 0.8, 0, 0, 0, r, g, bl, f[o + 3], f[o + 4], f[o + 5]);
    }
    const parts = [];
    for (let i = 0; i < nb; i++) parts.push(out[i] && out[i].length ? K.raw(new Float32Array(out[i]), L) : null);
    return parts;
  }
  /* kemik matrisleri (modelin uzayında): pose[i] = [x yana, y burulma, z öne-arkaya] dönme, pose.t[i] öteleme,
     pose.s[i] ölçek (dönme noktası çevresinde) */
  function bones(sk, pose, out) {
    for (let i = 0; i < sk.n; i++) {
      const P = sk.piv[i], r = pose[i], tr = pose.t && pose.t[i], sc = pose.s && pose.s[i];
      let L = M4.tr(P[0] + (tr ? tr[0] : 0), P[1] + (tr ? tr[1] : 0), P[2] + (tr ? tr[2] : 0));
      if (r) { if (r[1]) L = M4.mul(L, M4.ry(r[1])); if (r[2]) L = M4.mul(L, M4.rz(r[2])); if (r[0]) L = M4.mul(L, M4.rx(r[0])); }
      if (sc) L = M4.mul(L, SC3(sc[0], sc[1], sc[2]));
      L = M4.mul(L, M4.tr(-P[0], -P[1], -P[2]));
      out[i] = i === 0 ? L : M4.mul(out[sk.par[i]], L);
    }
    return out;
  }
  const rootM = (p, yaw, s) => M4.chain(M4.tr(p[0], p[1], p[2]), M4.ry(yaw || 0), AX, SC3(s, s, s));

  /* ---------------- insan ---------------- */
  // göz hizasından bakınca şapka başın üstünde havada durmasın: başa bu kadar daha derin oturur (modelin biriminde)
  const HAT_DROP = { bowler: 1.15, top: 1.05, flat: 0.7, fur: 0.35, bonnet: 0, cloche: 0 };
  function hLook(L, o) {
    const fem = L.sex === 'f', hs = L.hairStyle | 0;
    return {
      skin: L.skin || '#e0b48c', hair: L.hairNow || L.hair || '#3a2618', hat: o.noHat ? 'none' : L.hat || 'none', hatCol: (typeof hatColor === 'function' ? hatColor(L.hat, L.hatCol) : L.hatCol) || '#3a2a1e',
      coat: L.coat || '#5a4a3a', coatLen: L.coatLen || 0, shirt: L.shirt || '#d8cdb4', pants: L.pants || '#3a3024', beard: L.beard | 0, mask: L.mask || null, fem,
      longHair: fem ? [0, 1, 4, 5, 7].includes(hs) : [1, 4, 7].includes(hs), bun: fem && (hs === 2 || hs === 6),
      gun: !!o.gun, backGun: !!o.backGun, rod: false, broom: false, paper: false, badge: !!o.badge,
      hatDrop: HAT_DROP[L.hat] !== undefined ? HAT_DROP[L.hat] : 0.95, flatShirt: true,
    };
  }
  const ellX = (cx, cy, rx, ry, y) => { const q = (y - cy) / ry; return q * q >= 1 ? -1e9 : cx + rx * Math.sqrt(1 - q * q); };
  // ağzın yeri: yüzün (ya da sakalın, bıyığın altının) önünde
  function mouthAt(hl) {
    const bd = hl.beard | 0;
    if (hl.mask === 'bandana' || hl.mask === 'sack') return null;
    const my = bd === 1 || bd === 6 ? 20.28 : bd === 2 ? 20.38 : 20.55;
    let mx = ellX(0.2, 21.75, 2.4, 2.55, my);
    if (bd === 4 || bd === 8) mx = Math.max(mx, ellX(1.55, 20.1, 1.25, bd === 4 ? 1.35 : 1.0, my));
    if (bd === 2 || bd === 7) mx = Math.max(mx, 2.7);
    return [mx - 0.03, my];
  }
  const EYE = [2.5, 22.25, 0], BROW_Y = 22.8, NB = 16;
  // kemikler: 0-11 oyunun iskeleti (js/models3d.js HUMAN_SK), 12 ağız, 13 gözler (kırpılınca ezilir), 14 kaşlar
  // (üçü de başa bağlı), 15 göz bebekleri (gözlere bağlı: bakışın yönüne kayar)
  function humanSk(hl) {
    const S = D3.HUMAN_SK, m = mouthAt(hl) || [2.3, 20.5];
    return { n: NB, par: S.par.concat([3, 3, 3, 13]), piv: S.piv.concat([[m[0], m[1] + 0.09, 0], EYE, [2.4, BROW_Y, 0], EYE]) };
  }
  /* yakın çekim gözü: oyunun göz kutusu yerine ak, renkli göz bebeği ve üst kirpik çizgisi (yüzün yüzeyinde) */
  function eyes(dm, hl, look) {
    const x0 = ellX(0.2, 21.75, 2.4, 2.55, 22.25), skin = D3C(hl.skin), iris = D3C(look.eyes || '#4a3a28');
    for (const sd of [-1, 1]) {
      const z = sd * 0.84;
      dm.set({ bone: 13 });
      dm.box(x0 - 0.03, 22.25, z, 0.05, 0.15, 0.27, D3C('#e4dccb'));
      dm.box(x0 - 0.01, 22.42, z, 0.05, 0.045, 0.3, D3.shade(skin, -0.55));
      dm.box(x0 - 0.06, 22.07, z, 0.03, 0.03, 0.26, D3.shade(skin, -0.25));
      dm.set({ bone: 15 });
      dm.box(x0 + 0.005, 22.24, z, 0.03, 0.13, 0.13, D3.shade(iris, -0.15));
      dm.box(x0 + 0.03, 22.24, z, 0.015, 0.065, 0.065, D3C('#0c0806'));
    }
  }
  class Human {
    constructor(L, look, o = {}) {
      look = look || randomLook('m', new RNG(o.seed || 1));
      this.look = look; this.hl = hLook(look, o); this.sk = humanSk(this.hl); this.seed = o.seed || 1; this.sc = HS * (o.scale || 1);
      const dm = D3.buildHuman(this.hl), m = mouthAt(this.hl), hair = D3C(this.hl.hair);
      dm.set({ bone: 12, mat: D3.MAT.SOLID, flags: 0 });
      if (m) dm.box(m[0], m[1], 0, 0.08, 0.085, 0.34, D3C('#3a140e'));
      if (this.hl.mask !== 'sack') eyes(dm, this.hl, look);
      dm.set({ bone: 14 });
      const bx = ellX(0.2, 21.75, 2.4, 2.55, BROW_Y) + 0.02, bc = D3.shade(hair, this.hl.hair && /^#[cdef]/i.test(this.hl.hair) ? -0.18 : -0.35);
      for (const sd of [-1, 1]) dm.box(bx, BROW_Y, sd * 0.86, 0.07, 0.075, 0.42, bc);
      if (o.props) o.props(dm, this.hl);
      // oyunun göz kutuları (koyu) atılır: yerine yakın çekim gözü
      this.parts = split(dm, NB, o.L || L, (b, r, g, bl) => (b === 3 && r === 20 && g === 12 && bl === 8 ? (this.hl.mask === 'sack' ? 3 : -1) : b));
      this.W = new Array(NB); this.head = null; this.R = null;
      this.blinkPh = hsh(this.seed, 7) * 10;
    }
    // sinematik dünyasında kök: konum, yön (yaw: yüz +z'den saat yönünün tersine), ölçek
    root(p, yaw) { return rootM(p, yaw, this.sc); }
    // gözün dünyadaki yeri (bakış ve kamera hedefi için)
    eye(R, W) { return M4.pt(M4.mul(R || this.R, (W || this.W)[3]), [0.9, 22.2, 0]); }
    draw(D, R, pose, o = {}) {
      const W = bones(this.sk, pose, this.W);
      this.R = R;
      for (let i = 0; i < NB; i++) if (this.parts[i]) D.push([this.parts[i], M4.mul(R, W[i])]);
      if (o.blob !== false) {
        const fp = M4.pt(R, [0, 0, 0]), gy = o.gy !== undefined ? o.gy : fp[1];
        D.push([K.blob(), M4.chain(M4.tr(fp[0], gy + 0.03, fp[2]), M4.ry(o.yaw || 0), SC3(o.bw || 0.45, 1, o.bd || 0.34)), o.ba || 0.2]);
      }
      this.head = this.eye(R, W);
      return W;
    }
    // kemiğin dünyadaki dönüşümü (eldeki eşya, at üstündeki binici için)
    boneM(i) { return M4.mul(this.R, this.W[i]); }
  }

  /* ---------------- at ---------------- */
  class Horse {
    constructor(L, hl, o = {}) {
      this.hl = Object.assign({ col: '#7a5434', mane: '#1a1410', blaze: false, saddle: true, bags: false, blanket: '#8a2a20' }, hl || {});
      this.sk = D3.HORSE_SK; this.sc = HORSE_S * (o.scale || 1); this.seed = o.seed || 3;
      const dm = D3.buildHorse(this.hl);
      if (o.harness) {
        // koşum: boyunda hamut, sırtta kayış (araba atı)
        dm.set({ bone: 2, mat: D3.MAT.SOLID, flags: 0 });
        const lc = D3C('#3a2414'), br = D3C('#b89050');
        for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2, b = (k + 1) / 14 * Math.PI * 2, P = (q) => [9.6 + Math.cos(q) * 2.2, 24.6 + Math.cos(q) * 2.6 * 0.6, Math.sin(q) * 3.0]; dm.tube(P(a), P(b), 0.55, 0.55, k % 2 ? lc : D3.shade(lc, 0.1), { seg: 5, caps: false }); }
        dm.set({ bone: 1 }); dm.box(0.5, 25.6, 0, 1.2, 0.3, 4.6, lc); for (const sd of [-1, 1]) dm.box(0.5, 21.5, sd * 4.5, 0.6, 4.2, 0.15, lc); dm.box(0.5, 26.0, 0, 0.5, 0.4, 0.5, br);
      }
      this.parts = split(dm, 13, o.L || L);
      this.W = new Array(13); this.R = null;
    }
    root(p, yaw) { return rootM(p, yaw, this.sc); }
    draw(D, R, pose, o = {}) {
      const W = bones(this.sk, pose, this.W);
      this.R = R;
      for (let i = 0; i < 13; i++) if (this.parts[i]) D.push([this.parts[i], M4.mul(R, W[i])]);
      if (o.blob !== false) { const fp = M4.pt(R, [0, 0, 0]); D.push([K.blob(), M4.chain(M4.tr(fp[0], fp[1] + 0.04, fp[2]), M4.ry(o.yaw || 0), SC3(0.7, 1, 1.5)), 0.24]); }
      return W;
    }
    // binicinin kökü: eyerin oturağı (atın gövde kemiğine bağlı; insanın ölçeğine çevrilir)
    seat(o = {}) {
      const k = HS / HORSE_S;
      return M4.chain(this.R, this.W[1], M4.tr(o.x !== undefined ? o.x : -0.2, o.y !== undefined ? o.y : 27.2, 0), SC3(k, k, k), M4.tr(0, -7.0, 0));
    }
    head() { return M4.pt(M4.mul(this.R, this.W[3]), [17.5, 31, 0]); }
  }

  /* ---------------- hayvan (çakal, tavuk) ---------------- */
  class Beast {
    constructor(L, type, o = {}) {
      const d = (typeof ANIMALS !== 'undefined' && ANIMALS[type]) || { len: 8, wid: 3, col: '#8a7050' };
      this.d = d; this.sk = D3.animalSkel(d); this.sc = (o.scale || 1) * BEAST_S;
      this.parts = split(D3.buildAnimal(d, type), 8, o.L || L);
      this.W = new Array(8); this.R = null;
    }
    root(p, yaw) { return rootM(p, yaw, this.sc); }
    draw(D, R, pose, o = {}) {
      const W = bones(this.sk, pose, this.W);
      this.R = R;
      for (let i = 0; i < 8; i++) if (this.parts[i]) D.push([this.parts[i], M4.mul(R, W[i])]);
      if (o.blob !== false) { const fp = M4.pt(R, [0, 0, 0]); D.push([K.blob(), M4.chain(M4.tr(fp[0], fp[1] + 0.03, fp[2]), M4.ry(o.yaw || 0), SC3(0.3 * (o.bs || 1), 1, 0.6 * (o.bs || 1))), 0.22]); }
      return W;
    }
  }

  /* ---------------- duruşlar ---------------- */
  const Z3 = [0, 0, 0];
  const cp = (p) => { const o = {}; for (const k in p) o[k] = k === 't' || k === 's' ? Object.assign({}, p[k]) : p[k].slice ? p[k].slice() : p[k]; if (!o.t) o.t = {}; if (!o.s) o.s = {}; return o; };
  const add = (p, i, v) => { const a = p[i] || Z3; p[i] = [a[0] + v[0], a[1] + v[1], a[2] + v[2]]; };
  const mixArm = (p, q, k, bonesL) => { for (const i of bonesL) { const a = p[i] || Z3, b = q[i] || Z3; p[i] = [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]; } };
  // elin gövdenin dinlenme çerçevesindeki hedefine uzanan kol (js/models3d.js reach; önbellekli)
  const RQ = new Map();
  function reachP(side, T, key) {
    const k = key + side;
    let p = RQ.get(k);
    if (!p) { p = {}; D3.reach(p, side, T, 'cine:' + key); RQ.set(k, p); }
    return p;
  }
  const HAND = {
    beat: [3.7, 12.9, 2.5], beatL: [3.6, 12.7, -2.5], open: [3.6, 13.4, 4.3], openL: [3.6, 13.4, -4.3], chest: [2.9, 15.2, 0.9], pocket: [2.2, 15.6, 1.7],
    shh: [3.4, 20.4, 0.35], hips: [0.6, 10.4, 3.8], hipsL: [0.6, 10.4, -3.8], belt: [2.4, 10.6, 1.6], beltL: [2.4, 10.6, -1.6],
    reins: [3.9, 11.6, 1.5], reinsL: [3.9, 11.6, -1.5], paper: [4.7, 14.6, 1.0], paperL: [4.7, 14.6, -1.0], lap: [3.4, 10.9, 1.9], lapL: [3.4, 10.9, -1.9],
    cup: [3.9, 13.3, 0.9], fire: [4.6, 12.6, 1.6], fireL: [4.6, 12.6, -1.6], clasp: [4.0, 12.0, 1.2], claspL: [4.0, 12.0, -1.2], ear: [0.6, 21.6, 3.2],
    cross: [2.9, 13.7, -1.6], crossL: [2.7, 14.1, 1.7],
  };
  const arm = (p, side, name) => { const q = reachP(side, HAND[name], name); const a = side < 0 ? 4 : 6; p[a] = q[a].slice(); p[a + 1] = q[a + 1].slice(); };
  const ARMS = {
    hang: (p) => p, hips: (p) => { arm(p, 1, 'hips'); arm(p, -1, 'hipsL'); }, belt: (p) => { arm(p, 1, 'belt'); arm(p, -1, 'beltL'); },
    cross: (p) => { arm(p, 1, 'cross'); arm(p, -1, 'crossL'); }, reins: (p) => { arm(p, 1, 'reins'); arm(p, -1, 'reinsL'); },
    paper: (p) => { arm(p, 1, 'paper'); arm(p, -1, 'paperL'); }, lap: (p) => { arm(p, 1, 'lap'); arm(p, -1, 'lapL'); }, cup: (p) => { arm(p, 1, 'cup'); arm(p, -1, 'lapL'); },
    fire: (p) => { arm(p, 1, 'fire'); arm(p, -1, 'fireL'); }, clasp: (p) => { arm(p, 1, 'clasp'); arm(p, -1, 'claspL'); }, chest: (p) => arm(p, 1, 'chest'),
    lantern: (p) => { p[4] = [0.16, 0, 0.14]; p[5] = [0, 0, 0.38]; },
  };
  const P = {
    /* ayakta: soluk (göğüs), ağırlık aktarma (kalça yana kayar, yük almayan diz hafif bükük), başın küçük oynaması */
    stand(t, sd = 0) {
      const b = Math.sin(t * 1.85 + sd * 3.1), w = Math.sin(t * 0.23 + sd * 5.3) * 0.9 + Math.sin(t * 0.61 + sd) * 0.1;
      const kn = Math.max(0, w), kk = Math.max(0, -w);
      return {
        t: { 1: [0, -0.05 * Math.abs(w), w * 0.25] }, s: { 2: [1 + 0.012 * b, 1, 1 + 0.01 * b] },
        1: [w * 0.035, 0, 0], 2: [-w * 0.028, Math.sin(t * 0.13 + sd) * 0.04, 0.012 * b], 3: [w * 0.02, Math.sin(t * 0.31 + sd * 2) * 0.05, -0.02],
        4: [0.07 + 0.01 * b, 0, 0.03], 5: [0, 0, 0.15], 6: [-0.07 - 0.01 * b, 0, 0.03], 7: [0, 0, 0.15],
        8: [-w * 0.035, 0, 0.07 * kn], 9: [0, 0, -0.14 * kn], 10: [-w * 0.035, 0, 0.07 * kk], 11: [0, 0, -0.14 * kk],
      };
    },
    /* yürüyüş: w adım evresi (gidilen yoldan: K.gait), mv hız (0-1) */
    walk(w, mv, t = 0, sd = 0) {
      const p = cp(D3.POSE.walk(w, mv));
      p.s[2] = [1 + 0.01 * Math.sin(t * 2.4 + sd), 1, 1];
      add(p, 2, [Math.sin(w) * 0.03 * mv, 0, -0.03 * mv]);
      return p;
    },
    /* oturuş: kalça oturağın üstünde (kök oturak yüksekliğinin 0.22 m altında: K.sitY), uyluklar yatay */
    sit(t, sd = 0, lean = 0) {
      const b = Math.sin(t * 1.7 + sd * 3);
      return {
        t: { 1: [-0.6, -4.0, 0] }, s: { 2: [1 + 0.012 * b, 1, 1 + 0.01 * b] },
        2: [0, Math.sin(t * 0.17 + sd) * 0.04, 0.05 - lean + 0.012 * b], 3: [0, Math.sin(t * 0.29 + sd) * 0.05, lean * 0.6 - 0.02],
        8: [0.1, 0, 1.52], 9: [0, 0, -1.45], 10: [-0.12, 0, 1.5], 11: [0, 0, -1.42],
        4: [0.12, 0, 0.45], 5: [0, 0, 0.6], 6: [-0.12, 0, 0.45], 7: [0, 0, 0.6],
      };
    },
    /* at üstünde: bacaklar atın iki yanında, gövde adımla hafifçe sallanır (ph: atın adım evresi) */
    ride(t, mv, ph, sd = 0) {
      const g = mv > 0.7, b = mv > 0.05 ? Math.sin(ph * 2) : Math.sin(t * 1.7 + sd) * 0.3;
      return {
        t: { 1: [0, (g ? 0.5 : 0.25) * Math.abs(b) * Math.min(1, mv * 2), 0] }, s: { 2: [1 + 0.01 * Math.sin(t * 1.7 + sd), 1, 1] },
        2: [0, Math.sin(ph) * 0.03 * mv, 0.05 - (g ? 0.3 : 0.08 * mv) + 0.02 * b], 3: [0, 0, (g ? 0.22 : 0.05 * mv) - 0.02 * b],
        8: [0.55, 0, 1.0], 9: [0, 0, -1.2], 10: [-0.55, 0, 1.0], 11: [0, 0, -1.2],
        4: [0.12, 0, 0.75], 5: [0, 0, 0.75], 6: [-0.12, 0, 0.75], 7: [0, 0, 0.75],
      };
    },
    /* yüzüstü, dirseklere dayanmış (sırttan gözetleme): kök K.prone ile yatırılır */
    prone(t, sd = 0) {
      const b = Math.sin(t * 1.6 + sd * 2);
      return {
        s: { 2: [1 + 0.01 * b, 1, 1 + 0.012 * b] },
        2: [0, 0, 0.52 + 0.01 * b], 3: [0, Math.sin(t * 0.3 + sd) * 0.08, 0.55],
        4: [0.3, 0, 1.2], 5: [0, 0, 1.42], 6: [-0.3, 0, 1.2], 7: [0, 0, 1.42],
        8: [0.08, 0, 0.0], 10: [-0.1, 0, 0.0], 9: [0, 0, -0.1], 11: [0, 0, -0.25],
      };
    },
    /* sırtüstü uzanmış (uyuyan): kök K.lie ile yatırılır; ağır soluk, bacaklar hafif bükük */
    lie(t, sd = 0) {
      const b = Math.sin(t * 1.05 + sd);
      return { s: { 2: [1 + 0.02 * b, 1, 1 + 0.016 * b] }, 3: [0.25, 0.35, 0.12], 4: [0.32, 0, 0.25], 5: [0, 0, 0.55], 6: [-0.28, 0, 0.18], 7: [0, 0, 0.45],
        8: [0.06, 0, 0.32], 9: [0, 0, -0.55], 10: [-0.04, 0, 0.12], 11: [0, 0, -0.25] };
    },
    crouch: (t, sd = 0) => cp(D3.POSE.crouch(t, sd, 0, 0, false)),
    kneel: () => cp(D3.POSE.kneel()),
    mix(a, b, k) { if (k <= 0) return a; if (k >= 1) return b; const o = cp(a); for (let i = 0; i < 16; i++) if (a[i] || b[i]) { const u = a[i] || Z3, v = b[i] || Z3; o[i] = [lerp(u[0], v[0], k), lerp(u[1], v[1], k), lerp(u[2], v[2], k)]; }
      for (const f of ['t', 's']) { const A = a[f] || {}, B = b[f] || {}; for (const i in Object.assign({}, A, B)) { const d = f === 's' ? [1, 1, 1] : Z3, u = A[i] || d, v = B[i] || d; o[f][i] = [lerp(u[0], v[0], k), lerp(u[1], v[1], k), lerp(u[2], v[2], k)]; } }
      return o; },
  };
  // adım evresi gidilen yoldan (metre): insanın bir tam adım döngüsü ~1.45 m, at yürüyüşü ~1.9 m, dörtnal ~3.6 m
  const gait = (dist, kind) => dist * Math.PI * 2 / (kind === 'horse' ? 1.9 : kind === 'gallop' ? 3.6 : kind === 'trot' ? 2.5 : 1.45);
  // oturan kişinin kökü: oturağın yüksekliğinden
  const sitY = (seat) => seat - 2.95 * HS;
  // yüzüstü kök: gövde öne yatar (baş ileride), karın yerde
  // sırtüstü kök: baş yaw yönünde, sırt yerde (p: sırtın değdiği yüzey)
  const lieRoot = (A, p, yaw) => M4.chain(M4.tr(p[0], p[1], p[2]), M4.ry(yaw), AX, SC3(A.sc, A.sc, A.sc), M4.tr(-9.6, 2.6, 0), M4.rz(Math.PI / 2));
  const proneRoot = (A, p, yaw) => M4.chain(M4.tr(p[0], p[1], p[2]), M4.ry(yaw), AX, SC3(A.sc, A.sc, A.sc), M4.tr(-9.6, 2.5, 0), M4.rz(-Math.PI / 2 + 0.03));

  /* ---------------- konuşma takvimi ----------------
     Satırlar: { t, d, k (konuşanın harfi), self, dir, env (seslendirmenin şiddet zarfı, 50 Hz), x }.
     who: oyuncunun satırı 'P', öbürleri harfine göre (map ile eşlenir; eşlenmeyen 'S': karşıdaki kişi). */
  const ENV_HZ = 50;
  function accentsOf(env, vd, sd) {
    const A = [];
    if (env && env.length > 4) {
      const n = env.length, s = new Float32Array(n);
      for (let i = 0; i < n; i++) { let a = 0, c = 0; for (let j = -4; j <= 4; j++) { const k = i + j; if (k >= 0 && k < n) { a += env[k]; c++; } } s[i] = a / c; }
      let last = -1;
      for (let i = 2; i < n - 2; i++) if (s[i] > 0.5 && s[i] >= s[i - 1] && s[i] >= s[i + 1] && s[i] >= s[i - 2] && s[i] >= s[i + 2] && (last < 0 || (i - last) / ENV_HZ > 0.55)) { A.push({ t: i / ENV_HZ, v: Math.min(1, s[i]) }); last = i; }
    } else for (let x = 0.3 + hsh(sd, 1) * 0.4; x < vd - 0.3; x += 0.75 + hsh(sd, Math.floor(x * 10)) * 0.6) A.push({ t: x, v: 0.6 + hsh(sd, x * 7 | 0) * 0.4 });
    return A;
  }
  // satırın jesti: yönergeden ya da metinden (soru, ünlem, üç noktayla başlayan iç çekiş)
  function gestOf(l) {
    const d = l.dir || {}, x = (l.x || '').trim();
    if (d.g) return d.g;
    if (/^\.\.\./.test(x) || /^…/.test(x)) return 'still';
    if (/\?\s*$/.test(x)) return 'ask';
    if (/!/.test(x)) return 'strong';
    return l.vd < 1.8 ? 'small' : 'beat';
  }
  K.talk = (lines, map) => {
    const L = (lines || []).map((l, i) => {
      const who = l.self ? 'P' : (map && map[l.k]) || (l.k === 'P' ? 'P' : 'S');
      const env = l.env && l.env.length ? l.env : null, vd = env ? env.length / ENV_HZ : Math.max(0.7, l.d - 0.35);
      const o = Object.assign({}, l, { who, env, vd, i, sd: Math.floor(hsh(i + 1, (l.x || '').length) * 1e6) });
      o.acc = accentsOf(env, vd, o.sd); o.g = gestOf(o); o.m = (l.dir && l.dir.m) || (/^\.\.\./.test(l.x || '') ? 'sad' : null);
      return o;
    });
    const T = {
      L,
      // t anında konuşulan satır (satırın süresi içinde; sesin bittiği yerden sonra da satır ekranda)
      line(t) { for (const l of L) if (t >= l.t && t < l.t + l.d) return l; return null; },
      // k kişisinin t anındaki (ya da en son) satırı
      own(k, t) { let r = null; for (const l of L) if (l.who === k && l.t <= t) r = l; return r && t < r.t + r.d + 0.6 ? r : null; },
      last(t) { let r = null; for (const l of L) if (l.t <= t) r = l; return r; },
      end() { const l = L[L.length - 1]; return l ? l.t + l.d : 0; },
      // ağzın açıklığı (0-1): kaydın zarfından; kayıt yoksa hece ritmi
      mouth(k, t) {
        const l = T.own(k, t);
        if (!l) return 0;
        const u = t - l.t;
        if (u < 0 || u > l.vd) return 0;
        if (l.env) { const i = Math.floor(u * ENV_HZ), e = l.env, v = ((e[i - 1] || 0) + (e[i] || 0) * 2 + (e[i + 1] || 0)) / 4; return cl01((v - 0.1) / 0.55); }
        const w = Math.floor(u * 2.6), gate = hsh(l.sd, w) > 0.2 ? 1 : 0.15;
        return gate * (0.3 + 0.7 * Math.abs(Math.sin(u * Math.PI * 4.3 + hsh(l.sd, w) * 3))) * sm(u / 0.08) * sm((l.vd - u) / 0.12);
      },
      // vurgu atımı (0-1): sesin şiddet doruklarında kısa bir atım
      accent(k, t) {
        const l = T.own(k, t);
        if (!l) return 0;
        const u = t - l.t; let a = 0;
        for (const c of l.acc) { const x = (u - c.t + 0.08) / 0.17; a = Math.max(a, Math.exp(-x * x) * c.v); }
        return a;
      },
      // jestin ağırlığı: satır başında yükselir, sesin sonunda iner
      gest(k, t) { const l = T.own(k, t); if (!l) return [null, 0]; const u = t - l.t; return [l, sm(u / 0.4) * sm((l.vd + 0.3 - u) / 0.5)]; },
    };
    return T;
  };

  /* ---------------- bakış ----------------
     Kişinin dikkat dilimleri: konuşurken karşısındakine (yönerge 'l': away, down, horizon, front), uzun satırda
     ortada bir an yana; dinlerken konuşana. Dilim değişince baş yumuşakça (0.45 sn) döner. */
  function attnSegs(T, k) {
    const S = [{ t: -1e9, to: 'other' }];
    for (const l of T.L) {
      if (l.who === k) {
        // gösterirken gösterdiği yere, dokunurken dokunduğu yere bakar
        const look = (l.dir && l.dir.l) || (l.g === 'point' ? 'point' : l.g === 'touch' ? 'touch' : null) || (l.m === 'sad' ? 'down' : null);
        if (look) { S.push({ t: l.t - 0.15, to: look }); S.push({ t: l.t + Math.max(0.8, l.vd - 0.5), to: 'other' }); }
        else if (l.vd > 3.6) { const a = l.t + l.vd * (0.32 + hsh(l.sd, 3) * 0.1); S.push({ t: a, to: hsh(l.sd, 4) < 0.5 ? 'away' : 'down' }); S.push({ t: a + 0.9 + hsh(l.sd, 5) * 0.5, to: 'other' }); }
      } else S.push({ t: l.t + 0.12 + hsh(l.sd, 9) * 0.2, to: 'other' });
    }
    S.sort((a, b) => a.t - b.t);
    return S;
  }
  // baş ve gövdenin dönmesi: hedefin yatay açısı (kişinin önüne göre, sağa +) ve eğimi
  function aim(R, eye, q) {
    const f = M4.dir(R, [1, 0, 0]), r = M4.dir(R, [0, 0, 1]), d = V.sub(q, eye), h = Math.hypot(d[0], d[2]) || 1e-6;
    return [Math.atan2(d[0] * r[0] + d[2] * r[2], d[0] * f[0] + d[2] * f[2]), Math.atan2(d[1], h)];
  }

  /* ---------------- oyuncu yönetimi ----------------
     A.act(D, t, o): kişinin o anki duruşu katman katman kurulur ve çizilir.
       o.R      kök matrisi (A.root(p, yaw), at üstündeyse horse.seat(), yüzüstüyse K.prone)
       o.base   temel duruş (P.stand(t) ...); o.arms: kolların duruşu (hang, hips, cross, reins, paper, lap ...)
       o.talk   konuşma takvimi (K.talk), o.key: kişinin harfi ('S', 'P', 'F')
       o.other  karşısındaki kişi (Human: bakış hedefi), o.look: sabit bakış hedefi (dünya noktası) ya da işlev
       o.away   uzağa bakış hedefi (ufuk, mezar), o.gest: jest gücü (0-1.4), o.lookK: bakışın ağırlığı */
  Human.prototype.act = function (D, t, o) {
    const p = cp(o.base || P.stand(t, this.seed));
    const R = o.R;
    if (o.arms && ARMS[o.arms]) { const q = cp(p); ARMS[o.arms](q); mixArm(p, q, o.armsK === undefined ? 1 : o.armsK, [4, 5, 6, 7]); }
    const T = o.talk, k = o.key, gk = o.gest === undefined ? 1 : o.gest;
    // 1) bakış: dilimler arasında yumuşak geçiş (göz noktası bakışsız kemiklerden)
    if (!this._segs || this._segsT !== T || this._segsK !== k) { this._segs = T && k ? attnSegs(T, k) : [{ t: -1e9, to: 'other' }]; this._segsT = T; this._segsK = k; }
    const segs = this._segs;
    let si = 0; for (let i = 0; i < segs.length; i++) if (segs[i].t <= t) si = i;
    const W0 = bones(this.sk, p, this.W), eye = this.eye(R, W0);
    const fw = () => M4.dir(R, [1, 0, 0]), rt = () => M4.dir(R, [0, 0, 1]);
    const tgt = (to) => {
      if (typeof o.look === 'function') { const q = o.look(t, to); if (q) return q; }
      if (to === 'other') return o.other && o.other.head ? o.other.head : o.look && o.look.length === 3 ? o.look : null;
      if (to === 'down') { const f = fw(); return [eye[0] + f[0] * 1.5, eye[1] - 0.62, eye[2] + f[2] * 1.5]; }
      // away: sahnenin verdiği yer (mezar, ateş, ova); horizon: ufuk (sahne vermediyse önde, bir yana)
      if (to === 'away' && o.away) return o.away;
      if (to === 'horizon' && (o.horizon || o.away)) return o.horizon || o.away;
      if (to === 'away' || to === 'horizon') { const f = fw(), r = rt(), sg = hsh(this.seed, 2) < 0.5 ? 1 : -1; return [eye[0] + f[0] * 8 + r[0] * 5 * sg, eye[1] + (to === 'horizon' ? 0.3 : -0.4), eye[2] + f[2] * 8 + r[2] * 5 * sg]; }
      if (to === 'front') { const f = fw(); return [eye[0] + f[0] * 6, eye[1], eye[2] + f[2] * 6]; }
      if (to === 'point' && o.pointAt) return o.pointAt;
      if (to === 'touch' && o.touch) return o.touch;
      if (to === 'point' || to === 'touch') return o.other && o.other.head ? o.other.head : null;
      return null;
    };
    const ang = (to) => { const q = tgt(to); return q ? aim(R, eye, q) : [0, 0]; };
    const cur = ang(segs[si].to), f = si > 0 ? sm((t - segs[si].t) / 0.45) : 1, prev = f < 1 ? ang(segs[si - 1].to) : cur;
    const lk = o.lookK === undefined ? 1 : o.lookK;
    let yaw = Math.max(-1.45, Math.min(1.45, wrapA(lerp(prev[0], cur[0], f)))) * lk, pit = Math.max(-0.6, Math.min(0.45, lerp(prev[1], cur[1], f))) * lk;
    // gövde dönüşün bir kısmını alır (büyük açıda daha çok); modelde sola dönüş + (bu yüzden eksi)
    const tw = yaw * (Math.abs(yaw) > 0.7 ? 0.38 : 0.2);
    add(p, 2, [0, -tw, 0]);
    // 2) konuşma: ağız, vurgu, jest (gövde dönmüş hâliyle: gösterilen ve dokunulan yer doğru çıksın)
    let mouth = 0, acc = 0, brow = 0, nod = 0, tilt = 0;
    const torsoInv = () => { const W1 = bones(this.sk, p, this.W); return D3.M4.invert(M4.mul(R, W1[2])); };
    if (T && k) {
      mouth = T.mouth(k, t); acc = T.accent(k, t);
      const [l, w] = T.gest(k, t);
      if (l && w > 0) {
        const g = o.gestOf ? o.gestOf(l) || l.g : l.g, a = acc * w, riding = o.arms === 'reins';
        brow = 0.12 * w + 0.22 * a; nod = -0.07 * a;
        if (g === 'ask') { tilt = 0.13 * w; brow += 0.18 * w; }
        if (g === 'still' || l.m === 'sad') { nod -= 0.06 * w; brow = 0.1 * w; }
        if (gk > 0 && g !== 'still' && g !== 'nod' && (!o.gestOnly || o.gestOnly.includes(g))) {
          const q = cp(p);
          if (g === 'open' || g === 'strong' || g === 'shrug') { arm(q, 1, 'open'); if (!riding) arm(q, -1, 'openL'); }
          else if (g === 'chest') arm(q, 1, 'chest');
          else if (g === 'pocket') arm(q, 1, 'pocket');
          else if (g === 'shh') arm(q, 1, 'shh');
          else if (g === 'ear') arm(q, 1, 'ear');
          else if (g === 'point' && o.pointAt) {
            // sağ kol gösterilen yere uzanır (gövdenin çerçevesinde omuzdan yön)
            const v = M4.pt(torsoInv(), o.pointAt), dx = v[0] + 0.1, dy = v[1] - 16.9, dz = v[2] - 4.1;
            const ph = Math.max(-0.5, Math.min(1.6, Math.atan2(dz, dx))), th = Math.max(-0.5, Math.min(0.9, Math.atan2(dy, Math.hypot(dx, dz))));
            q[6] = [0, -ph, 1.48 + th]; q[7] = [0, 0, 0.08];
          } else if (g === 'touch' && o.touch) {
            const v = M4.pt(torsoInv(), o.touch), kk = 'touch' + v.map(x => Math.round(x * 2)).join(',');
            const rp = reachP(1, v, kk); q[6] = rp[6].slice(); q[7] = rp[7].slice();
          } else { arm(q, 1, 'beat'); if (g === 'strong' && !riding) arm(q, -1, 'beatL'); }
          const amt = (g === 'small' ? 0.45 : g === 'ask' ? 0.6 : 1) * gk * w;
          mixArm(p, q, Math.min(1, amt), riding ? [6, 7] : [4, 5, 6, 7]);
          // vurguda el iner, dirsek açılır (konuşmanın ritmi)
          if (g !== 'point' && g !== 'shh' && g !== 'chest' && g !== 'touch') { add(p, 6, [0, 0, -0.22 * a * gk]); add(p, 7, [0, 0, -0.18 * a * gk]); if (g === 'strong' || g === 'open') add(p, 4, [0, 0, -0.18 * a * gk]); }
          if (g === 'shrug') { p.t[2] = [0, 0.35 * w * gk, 0]; tilt += 0.08 * w; }
        }
      }
      // dinleyen: karşısındakinin vurgularında arada başını sallar
      if (!l && o.otherKey) {
        const ol = T.own(o.otherKey, t);
        if (ol) { const u = t - ol.t; for (const c of ol.acc) if (hsh(ol.sd, Math.round(c.t * 10)) < 0.28) { const x = (u - c.t - 0.3) / 0.22; nod -= 0.09 * Math.exp(-x * x); } }
      }
    }
    // 2b) sahnenin istediği uzanmalar (omza konan el, ip çeken eller): dünyadaki noktaya, ağırlıkla (0-1); hedef her kare
    //     çözülür (önbelleksiz), böylece el kayan hedefi yumuşakça izler
    if (o.reach) for (const r of [].concat(o.reach)) if (r && r.p && r.w > 0) {
      const v = M4.pt(torsoInv(), r.p), q = cp(p); D3.reach(q, r.side || 1, v, null);
      mixArm(p, q, Math.min(1, r.w), (r.side || 1) < 0 ? [4, 5] : [6, 7]);
    }
    // 3) baş (gövdenin aldığından kalanı), yüz: ağız, göz bebekleri, göz kırpma, kaşlar
    add(p, 3, [tilt, -(yaw - tw), pit * 0.85 + nod]);
    p.s[12] = [1, 1 + mouth * 2.4, 1 + mouth * 0.08];
    const ey = Math.max(-0.5, Math.min(0.5, cur[0] * lk - yaw)), ep = Math.max(-0.4, Math.min(0.4, cur[1] * lk - pit)), sj = Math.floor((t + this.blinkPh) * 1.3);
    p.t[15] = [0, ep * 0.16 + (hsh(this.seed, sj) - 0.5) * 0.03, ey * 0.2 + (hsh(this.seed + 9, sj) - 0.5) * 0.05];
    const bt = t + this.blinkPh, per = 3.1 + hsh(this.seed, Math.floor(bt / 3.7)) * 2.6, bu = bt % per;
    p.s[13] = [1, bu < 0.13 || o.eyesShut ? 0.12 : 1, 1];
    p.t[14] = [0, Math.min(0.42, brow) * (o.brow === undefined ? 1 : o.brow) + (o.browAdd || 0), 0];
    if (o.pose) o.pose(p, t);
    return this.draw(D, R, p, o);
  };

  /* ---------------- kamera kuruluşları ----------------
     hA/hB: konuşanın ve karşısındakinin göz noktası (işlev: t → nokta). side (+1/-1): kameranın iki kişiyi
     birleştiren çizginin hangi yanında durduğu; çizgi hep P'den karşıdakine doğru tanımlanır (açılar ters dönmez). */
  const hor = (a) => { const l = Math.hypot(a[0], a[2]) || 1; return [a[0] / l, 0, a[2] / l]; };
  const drift = (t, k, sd = 0) => [Math.sin(t * 0.71 + sd) * k, Math.sin(t * 0.93 + 1 + sd) * k * 0.6, Math.sin(t * 0.57 + 2 + sd) * k];
  K.setup = {
    // omuz üstü: kamera dinleyenin omzunun arkasında, konuşanın yüzüne
    ots: (hA, hB, side, o = {}) => (t, u) => {
      const a = hA(t), b = hB(t), d = hor(V.sub(b, a)), n = [-d[2] * side, 0, d[0] * side], k = 1 - 0.05 * ease(u), dr = drift(t, 0.012, side);
      const e = [b[0] + d[0] * (o.back || 1.4) * k + n[0] * (o.off || 0.78) + dr[0], b[1] + (o.up || 0.04) + dr[1], b[2] + d[2] * (o.back || 1.4) * k + n[2] * (o.off || 0.78) + dr[2]];
      return { e, c: [a[0] + n[0] * 0.2, a[1] - 0.1 + (o.cy || 0), a[2] + n[2] * 0.2], fov: o.fov || 0.5, dof: o.dof, focus: o.dof ? a : undefined };
    },
    // yakın çekim: konuşanın önünde, karşısındakinin yanından 30°; yavaşça yaklaşır
    cu: (hA, hB, side, o = {}) => (t, u) => {
      const a = hA(t), b = hB(t), d = hor(V.sub(b, a)), n = [-d[2] * side, 0, d[0] * side], dist = (o.dist || 2.0) * (1 - 0.07 * ease(u)), dr = drift(t, 0.008, 2 + side);
      const nk = o.nk !== undefined ? o.nk : 0.5, dir = V.norm([d[0] * 0.86 + n[0] * nk, 0, d[2] * 0.86 + n[2] * nk]);
      return { e: [a[0] + dir[0] * dist + dr[0], a[1] + (o.up || -0.04) + dr[1], a[2] + dir[2] * dist + dr[2]], c: [a[0], a[1] - 0.12, a[2]], fov: o.fov || 0.44, dof: o.dof, focus: o.dof ? a : undefined };
    },
    // iki kişi: çizgiye dik, ikisinin ortasından
    two: (hA, hB, side, o = {}) => (t, u) => {
      const a = hA(t), b = hB(t), m = V.lerp(a, b, 0.5), d = hor(V.sub(b, a)), n = [-d[2] * side, 0, d[0] * side], dist = (o.dist || 3.4) * (1 - 0.05 * ease(u)), dr = drift(t, 0.01, 4);
      return { e: [m[0] + n[0] * dist + dr[0], m[1] + (o.up || 0.15) + dr[1], m[2] + n[2] * dist + dr[2]], c: [m[0], m[1] - 0.12, m[2]], fov: o.fov || 0.62, dof: o.dof };
    },
  };
  /* iki kişilik konuşmanın kamera kuruluşları: hP oyuncunun, hO karşısındakinin göz noktası; çizgi hep P'den
     karşıdakine tanımlıdır, böylece iki omuz üstü çekim de aynı yanda kalır (180° kuralı) */
  K.dialogCams = (hP, hO, side, o = {}) => (kind, who, l) => {
    const sp = who === 'P' ? hP : hO, ls = who === 'P' ? hO : hP, sd = who === 'P' ? side : -side;
    // başı öne düşen (hüzünlü, aşağı bakan) konuşanın yakın çekimi biraz aşağıdan: yüz şapkanın kenarının altında kalmasın
    const down = l && (l.m === 'sad' || (l.dir && l.dir.l === 'down')), cu = down ? Object.assign({}, o.cu || {}, { up: -0.2 }) : o.cu;
    return kind === 'cu' ? K.setup.cu(sp, ls, sd, cu) : kind === 'two' ? K.setup.two(hP, hO, side, o.two) : K.setup.ots(sp, ls, sd, o.ots);
  };
  /* Konuşma kurgusu: o = { talk, total, est: { d, cam, through }, out: { d, cam }, cam(kind, who, line) → kamera işlevi,
     min (en kısa çekim, sn), cu(l): yakın çekim istenen satır }. Döner: play()'in çekim listesi. */
  K.cutDialog = (o) => {
    const L = o.talk.L, min = o.min || 1.7, total = o.total, last = L[L.length - 1];
    // kapanış çekimi son satırın sesi bitince başlar (en geç toplamdan out.d önce)
    const outD = o.out.seq ? o.out.seq.reduce((a, x) => a + (x.d || 0), 0) : o.out.d;
    const outStart = Math.min(total - 0.4, Math.max(total - outD, last ? last.t + Math.min(last.d, last.vd + 0.3) : 0));
    let estEnd = L.length ? Math.max(o.est.d || 0, L[0].t - 0.12) : total;
    if (L.length && o.est.through) estEnd = Math.max(estEnd, L[0].t + L[0].d - 0.15);
    estEnd = Math.min(estEnd, outStart);
    const segs = [{ t0: 0, cam: o.est.cam, hard: false }];
    let cur = { who: null, kind: 'est', t0: 0 };
    for (const l of L) {
      if (l.t >= outStart - 0.3) break;
      if (l.t + l.d <= estEnd + 0.4) continue;
      // o.over(l): satır başka bir çekimin üstünden duyulur (ör. dürbünden kamp, karanlıktaki çakallar)
      const ov = o.over ? o.over(l) : null;
      const look = l.dir && l.dir.l, off = look === 'away' || look === 'horizon';
      const cuWant = o.cu ? o.cu(l) : (l.m === 'sad' || l.g === 'still') && !off;
      let kind = ov ? 'over' + l.i : cuWant ? 'cu' : off && o.two !== false ? 'two' : 'ots';
      if (cur.who === l.who && !ov) {
        if (cur.kind === kind && l.t - cur.t0 < 5.5) continue;
        if (!cuWant && kind === 'ots') kind = cur.kind === 'ots' ? 'cu' : 'ots';
      }
      let cutT = Math.max(estEnd, l.t - 0.12);
      // önceki çekim daha kısa kalacaksa kesme biraz gecikir (ses resmin önünden gider): satırın yarısı geçmeden;
      // geçecekse bu satırda kesilmez
      if (cutT - cur.t0 < min) { const late = cur.t0 + min; if (cur.kind === 'est' || late < l.t + l.d * 0.5) cutT = late; else continue; }
      if (cutT > outStart - min * 0.8) break;
      segs.push({ t0: cutT, cam: ov || o.cam(kind, l.who, l), hard: true });
      cur = { who: l.who, kind, t0: cutT };
    }
    if (outStart - cur.t0 < min * 0.6 && segs.length > 1) segs.pop();
    // kapanış: tek çekim ya da çekim dizisi ({ d, cam, hard }); son çekim toplamın sonuna dek sürer
    let ot = outStart;
    for (const sh of o.out.seq || [o.out]) { segs.push({ t0: ot, cam: sh.cam, hard: !!sh.hard }); ot += sh.d || 0; }
    const shots = [];
    segs.forEach((g, i) => { const d = (i + 1 < segs.length ? segs[i + 1].t0 : total) - g.t0; if (d > 0.05) shots.push({ d, cam: g.cam, cut: g.hard ? 'hard' : undefined }); });
    return shots;
  };

  /* elde taşınan eşya: D3 ağıyla modelin biriminde kurulur (ışığı gölgelendiricide), kişinin bir kemiğine bağlı çizilir */
  K.prop = (L, build) => { const dm = new D3.Mesh(2000); dm.set({ bone: 0, mat: D3.MAT.SOLID, flags: 0 }); build(dm, D3); return split(dm, 1, L)[0]; };
  Human.prototype.hold = function (D, part, bone, local) { if (part && this.R) D.push([part, local ? M4.mul(M4.mul(this.R, this.W[bone]), local) : M4.mul(this.R, this.W[bone])]); };
  // kemiğin dünyadaki bir noktası (fenerin ışığı, sağrısı okşanan at)
  Human.prototype.at = function (bone, p) { return this.R ? M4.pt(M4.mul(this.R, this.W[bone]), p) : null; };
  Horse.prototype.at = function (bone, p) { return this.R ? M4.pt(M4.mul(this.R, this.W[bone]), p) : null; };
  Object.assign(K, { Human, Horse, Beast, P, ARMS, HS, HORSE_S, gait, sitY, prone: proneRoot, lie: lieRoot, bones, rootM, hsh, sm, AXM: AX });
})();
