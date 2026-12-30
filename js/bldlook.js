'use strict';
/* ==========================================================
   FRONTIER'S END — binaların gelişmesi: seviye ve 3B görünüş
   Her binanın 0-5 arası bir seviyesi vardır:
     0 yıpranmış: boyası solmuş, yamalı tahta          3 tuğla ya da taş cephe, korniş, tente ya da sütunlu giriş
     1 sade ahşap                                        (evde boyalı, iki katlı)
     2 boyalı: beyaz pervaz, köşe tahtaları, saçak     4 iki kat (evde tuğla)
                                                       5 üç katlı şehir binası (yalnız büyük dükkânlar ve kamu)
   Seviye kasabayla yükselir (js/devworld.js) ya da oyuncu kendi dükkânını geliştirir (G.bizRaise). Çarpışma
   değişmez; iç mekânda döşeme ve duvar kaplaması seviyeyi izler, iki katlı görünenin içinde de üst kat olur (js/upstairs.js). Çalışma sürerken cephede iskele kurulur (b.wip);
   kapanan binanın kapısı ve pencereleri tahtayla çakılır (b.shut).
   ========================================================== */

const BL_TIER = { eco: 0, std: 1, adv: 2, lux: 3 };   // oyuncunun kurduğu yapının kademesi
const BL_TALL = new Set(['hotel', 'bank', 'county', 'general', 'saloon', 'gambling', 'post', 'pharmacy', 'tailor']);   // üç kata çıkabilen
const BL_LOW = new Set(['stable', 'barn', 'church', 'school', 'station', 'docks', 'warehouse', 'mill', 'lumber', 'mine', 'ranch', 'cabin', 'property']);   // ahşap kalan
const BL_NONE = new Set(['armsworks', 'fabhq', 'fabmess', 'fabstore', 'market', 'lighthouse', 'mineentrance', 'hermit', 'ruin', 'lot']);
const bLvCap = (type) => BL_NONE.has(type) || !BUILDINGS[type] || BUILDINGS[type].ruin ? 1 : BL_LOW.has(type) ? 2 : BL_TALL.has(type) ? 5 : 4;
/* Binanın seviyesi: kayıttaki (b.face), oyuncunun kurduğunda kademesi, yoksa kasabanın başlangıçtaki hâline göre (b.lv0) */
function bLv(b) {
  if (b.ext || b.depth || b.def.ruin) return 1;
  const v = b.face !== undefined ? b.face : b.tier ? BL_TIER[b.tier] : b.lv0 !== undefined ? b.lv0 : b.modern ? 3 : 1;
  return Math.max(0, Math.min(v, bLvCap(b.type)));
}

const BL_BACK = { skip: ['n', 'bottom'] }, BL_HUNG = { skip: ['n', 'top'] };   // duvara yaslı parçanın görünmeyen yüzleri çizilmez
const BLook = (() => {
  const { C, shade, mixc, MAT, F, SIDE, RNG } = D3;
  const CREAM = '#ece6d8', LIME = '#d2c8b2', BARN = ['#7a3226', '#56684e', '#8a8478', '#6e4a30'];
  const CIVIC = new Set(['bank', 'county', 'hotel', 'club', 'mansion', 'sheriff', 'post', 'doctor']);

  /* Görünüş: renkler, malzemeler, yükseklik, saçak türü. ext'li (oyuncunun tasarladığı) evde null */
  function of(b) {
    if (b.ext) return null;
    const lv = bLv(b), d = b.def, t = b.type, u = (s) => bHash(b, s), house = t === 'house', pick = (A, s) => A[Math.floor(u(s) * A.length)];
    const o = { lv, house, st: d.tall ? 2 : 1, wall: d.wall || '#8a6a48', roof: d.roof || '#4a3424', trim: null, mat: null, roofMat: null, awn: 'roof', stone: false };
    if (lv === 0) { o.wall = hexOf(mixHex(o.wall, '#7c7064', 0.6)); o.roof = hexOf(mixHex(o.roof, '#4a4440', 0.55)); o.trim = hexOf(shadeHex(o.wall, -0.22)); }
    else if (lv === 1) { if (!d.brick && t !== 'church' && !b.modern) o.wall = hexOf(shadeHex(o.wall, (u(64) - 0.5) * 0.22)); }
    else if (lv === 2 || (house && lv === 3)) {
      o.trim = CREAM; o.roof = pick(ADV_ROOF, 62);
      if (t === 'stable' || t === 'barn' || t === 'warehouse' || t === 'mill' || t === 'lumber' || t === 'docks' || t === 'mine') o.wall = pick(BARN, 61);
      else if (t !== 'church' && t !== 'school' && !d.brick) o.wall = pick(ADV_PAINT, 61);
    } else {
      const br = house || u(66) < 0.7, M = modernWall(b, pick(MODERN_WALLS.filter(w => w.brick === br), 7));   // çoğu tuğla, azı kesme taş
      o.wall = M.c; o.mat = M.brick ? MAT.BRICK : MAT.PLASTER; o.stone = true; o.trim = M.brick ? LIME : hexOf(shadeHex(M.c, 0.28));
      o.roof = house ? '#2e343c' : '#3c3a3c';
      o.awn = MODERN_SHOP.has(t) ? 'cloth' : CIVIC.has(t) ? 'portico' : 'canopy';
    }
    if (house ? lv >= 3 : lv >= 4) o.st = 2;
    if (lv >= 5) o.st = 3;
    o.Hw = o.st === 3 ? 71 : o.st === 2 ? 52 : 0;
    if (b.burnt) { o.wall = '#2a2420'; o.roof = '#1b1715'; o.trim = null; o.mat = null; o.awn = 'none'; o.stone = false; }   // yangından kalan kömürleşmiş duvarlar
    o.accent = C(pick(MODERN_AWN, 65));
    return o;
  }

  /* İç kaplama seviyeyi izler: [döşeme, duvar] ya da null (türün kendi kaplaması) */
  function inside(b, lv) {
    const S = typeof IntDeco !== 'undefined' && IntDeco.tables ? IntDeco.tables : null, t = b.type;
    if (!S || lv === 1 || b.ext) return null;
    const T1 = S.TIER[t] || {}, r = lv === 0 ? T1.eco : lv === 2 ? T1.adv : (b.tier && T1.lux) || S.RICH[t] || T1.lux;
    return r || null;
  }

  /* Seviyenin süsleri (cepheye takılan her şey kesitte gizlenir). c: scene3d.building'in ölçüleri */
  function extras(m, b, K, c) {
    const { X0, X1, Z0, Z1, Hw, dx, DW, DH, wins, gable, trim, wallC, roofC, porch } = c, Wd = X1 - X0, xm = (X0 + X1) / 2, lv = K.lv, rng = RNG(b.x * 71 + b.y * 1013 + 5);
    const front = (mat = MAT.SOLID, flags = F.HIDECUT) => m.set({ mat, flags, param: SIDE.s, wind: 0, bone: 0 });
    const top = Hw + (gable ? 0 : 13), stone = C(LIME);
    if (lv === 0 && !b.modern) {
      // yamalar: çarpık çakılmış, rengi tutmayan tahtalar
      front();
      for (let k = 0; k < 2 + (b.w >> 2); k++) { const x = X0 + 6 + rng() * (Wd - 12), y = 5 + rng() * (Hw - 12); if (Math.abs(x - dx) < DW + 5) continue; const q = rng() * 0.24 - 0.12; m.push(D3.M4.mul(D3.M4.translate(x, y, Z1 + 0.35), D3.M4.rotZ(q))); m.box(0, 0, 0, 3.5 + rng() * 3, 0.95, 0.3, shade(wallC, rng() * 0.3 - 0.22)); m.pop(); }
      m.set({ mat: MAT.SOLID, flags: F.ROOF, param: 0 });
    }
    if (lv >= 2 && !K.stone) {
      // boyalı ahşap: köşe tahtaları, saçak altı kuşağı
      front();
      for (const x of [X0 + 0.5, X1 - 0.5]) for (const z of [Z1 - 0.5, Z0 + 0.6]) m.box(x, Hw / 2, z, 1.1, Hw / 2, 1.1, trim);
      m.box(xm, Hw - 1.1, Z1 + 0.25, Wd / 2, 1.1, 0.4, trim);
      if (K.st > 1) m.box(xm, 29.6, Z1 + 0.2, Wd / 2, 0.8, 0.35, trim);
    }
    if (K.stone) {
      // taş süpürgelik, köşe taşları, kat kuşağı, pencere başlıkları
      front(MAT.STONE);
      for (const [a, e] of [[X0 - 0.4, dx - DW - 1], [dx + DW + 1, X1 + 0.4]]) if (e - a > 1) m.box((a + e) / 2, 1.9, Z1 + 0.3, (e - a) / 2, 1.9, 0.5, shade(stone, -0.28));
      front();
      for (let y = 5, k = 0; y < Hw - 2; y += 4.6, k++) for (const s of [0, 1]) { const w = k & 1 ? 1.5 : 2.4; m.box(s ? X1 - w + 0.5 : X0 + w - 0.5, y, Z1 + 0.15, w, 1.9, 0.45, shade(stone, k % 3 ? -0.05 : -0.13), BL_BACK); }
      for (let k = 1; k < K.st; k++) m.box(xm, 10 + 19 * k + 0.6, Z1 + 0.35, Wd / 2 + 0.6, 0.8, 0.6, stone, BL_BACK);
      for (const o of wins) { m.box(o.cx, o.y1 + 1.5, Z1 + 0.5, o.hw + 1.9, 1.1, 0.5, stone, BL_BACK); m.box(o.cx, o.y1 + 2, Z1 + 0.7, 1.1, 1.7, 0.6, shade(stone, 0.12), BL_BACK); }
    }
    if (!gable && lv >= 2) {
      // korniş: dişler, taşan başlık, köşelerde topuz
      front();
      const cc = K.stone ? stone : trim, n = Math.max(4, Math.round(Wd / 9));
      for (let k = 0; k < n; k++) m.box(X0 + (k + 0.5) * Wd / n, top - 0.9, Z1 + 0.9, 1.1, 0.9, 0.9, cc, BL_HUNG);
      m.box(xm, top + 1.3, Z1 - 0.2, Wd / 2 + 3.2, 0.9, 2.8, cc);
      if (K.stone) for (const x of [X0 + 1.5, X1 - 1.5]) { m.box(x, top + 3.4, Z1 - 0.8, 1.9, 1.6, 1.9, cc); m.ell(x, top + 6.3, Z1 - 0.8, 1.5, 1.6, 1.5, shade(cc, -0.06), { nu: 8, nv: 5 }); }
      if (K.stone && (b.type === 'bank' || b.type === 'county' || b.type === 'mansion' || lv >= 5)) {
        // alınlık
        const w = Math.min(Wd * 0.3, 30), h = 8.5, y = top + 2, z = Z1 + 0.4;
        m.set({ mat: MAT.PLASTER, flags: F.HIDECUT | F.TWOSIDED, param: SIDE.s }); m.tri([xm - w, y, z], [xm + w, y, z], [xm, y + h, z], [0, 0, 1], null, null, cc);
        m.set({ mat: MAT.SOLID }); for (const s of [-1, 1]) m.quad([xm + s * (w + 1.4), y - 0.4, z + 1], [xm, y + h + 0.6, z + 1], [xm, y + h + 0.6, z - 3], [xm + s * (w + 1.4), y - 0.4, z - 3], shade(cc, -0.12));
      }
    }
    if (K.house && lv >= 2) {
      // kepenkler ve pencere önü çiçekleri
      const sc = K.accent, cols = ['#c8483a', '#e0a83a', '#d8d0e0', '#b85a90'];
      for (const o of wins) {
        front(MAT.PLANKH); for (const s of [-1, 1]) m.box(o.cx + s * (o.hw + 2.5), (o.y0 + o.y1) / 2, Z1 + 0.35, 1.5, (o.y1 - o.y0) / 2 + 0.3, 0.35, sc);
        if (o.y0 > 20 && lv < 4) continue;
        front(); m.box(o.cx, o.y0 - 2.3, Z1 + 1.7, o.hw + 0.6, 0.9, 1.3, C('#5a3a24'));
        for (let k = -2; k <= 2; k++) { m.ell(o.cx + k * 2 + rng() * 0.6, o.y0 - 0.9, Z1 + 1.8, 1.15, 0.9, 1, C(k & 1 ? '#4e6a34' : '#5e7a3a'), { nu: 6, nv: 4 }); if (rng() < 0.75) m.ell(o.cx + k * 2, o.y0 - 0.2, Z1 + 2.3, 0.55, 0.5, 0.55, C(cols[Math.floor(rng() * 4)]), { nu: 5, nv: 3 }); }
      }
      if (lv >= 3) {
        // sokağa bakan küçük alınlık (tavan arası penceresiyle)
        const w = Math.min(15, Wd * 0.2), h = w * 0.72, z = Z1 + 1.2, zb = Z1 - h / 0.5 - 2, e = 1.6;
        m.set({ mat: K.stone ? MAT.BRICK : MAT.SHINGLE, flags: F.ROOF, param: SIDE.s }); m.tri([xm - w, Hw - 1, z], [xm + w, Hw - 1, z], [xm, Hw - 1 + h, z], [0, 0, 1], null, null, K.stone ? wallC : shade(wallC, -0.08));
        m.set({ mat: MAT.SHINGLE, flags: F.ROOF | F.TWOSIDED, param: 0 });
        m.quad([xm - w - e, Hw - 2, z + 1.4], [xm, Hw + h + 0.2, z + 1.4], [xm, Hw + h + 0.2, zb], [xm - w - e, Hw - 2, zb], roofC); m.quad([xm, Hw + h + 0.2, z + 1.4], [xm + w + e, Hw - 2, z + 1.4], [xm + w + e, Hw - 2, zb], [xm, Hw + h + 0.2, zb], roofC);
        m.set({ mat: MAT.SOLID, flags: F.ROOF, param: 0 }); for (const s of [-1, 1]) m.tube([xm + s * (w + e), Hw - 1.8, z + 1.5], [xm, Hw + h + 0.6, z + 1.5], 0.6, 0.6, trim, { seg: 4 });
        m.set({ mat: MAT.GLASS, flags: F.ROOF | F.NOSHADOW }); m.box(xm, Hw + h * 0.3, z + 0.2, 1.9, 2.1, 0.12, C('#3a4a54'));
        m.set({ mat: MAT.SOLID }); for (const [ox, oy, sx, sy] of [[0, 2.5, 2.7, 0.45], [0, -2.5, 2.7, 0.45], [-2.4, 0, 0.45, 2.6], [2.4, 0, 0.45, 2.6]]) m.box(xm + ox, Hw + h * 0.3 + oy, z + 0.35, sx, sy, 0.3, trim);
      }
    }
    // girişin üstü: çizgili bez tente, sütunlu kapı (üstü balkon) ya da ince direkli düz saçak
    if (porch && K.awn === 'cloth') {
      const y1 = 31, y0 = 25.2, z0 = Z1 + 0.6, z1 = Z1 + 8.4, n = Math.max(6, Math.round(Wd / 7)), w = (Wd - 3) / n, A = K.accent, B = C('#ece4d2');
      m.set({ mat: MAT.CLOTH, flags: F.HIDECUT | F.HOLE | F.TWOSIDED, param: SIDE.s, wind: 0 });
      for (let k = 0; k < n; k++) {
        const a = X0 + 1.5 + k * w, e = a + w, col = k & 1 ? B : A; m.quad([a, y0, z1], [e, y0, z1], [e, y1, z0], [a, y1, z0], col);
        const q = (a + e) / 2; m.tri([a, y0, z1 + 0.05], [q, y0 - 2.6, z1 + 0.05], [e, y0, z1 + 0.05], [0, 0, 1], null, null, shade(col, -0.1));
      }
      front(MAT.SOLID, F.HIDECUT | F.HOLE); for (const x of [X0 + 1.8, X1 - 1.8]) m.tube([x, y0 + 0.2, z1], [x, y0 - 3, z0], 0.3, 0.3, C('#3a342e'), { seg: 5 });
    } else if (porch && K.awn !== 'roof' && K.awn !== 'none') {
      const civ = K.awn === 'portico', w = civ ? Math.min(Wd / 2 - 2, 22) : Wd / 2 - 1, zc = Z1 + 6.6, y = 29.4, cc = civ ? stone : C('#e8e0d0'), n = civ ? (w > 17 ? 4 : 2) : Math.max(2, Math.round(Wd / 40) + 1);
      front(MAT.SOLID, F.HIDECUT);
      for (let k = 0; k < n; k++) {
        const x = dx0(civ ? dx : xm, w - 1.8, k, n); if (Math.abs(x - dx) < DW * 0.8) continue;
        if (civ) { m.cyl(x, 1, zc, 1.5, y - 3.6, cc, { seg: 10, r2: 1.2 }); m.box(x, 1.3, zc, 2.1, 0.9, 2.1, shade(cc, -0.1)); m.box(x, y - 2.2, zc, 1.9, 0.7, 1.9, shade(cc, -0.05)); }
        else m.box(x, y / 2, zc, 0.6, y / 2, 0.6, C('#4e4a46'));
      }
      const x = civ ? dx : xm; m.set({ mat: MAT.SOLID, flags: F.HIDECUT | F.HOLE, param: SIDE.s });
      m.box(x, y, Z1 + 4.2, w, 1.3, 4.4, cc); m.box(x, y + 1.6, Z1 + 4.4, w + 0.9, 0.5, 5, shade(cc, -0.08));
      if (civ && K.st > 1) { m.box(x, y + 6.6, Z1 + 8.8, w, 0.4, 0.45, cc); for (let q = x - w + 0.6; q <= x + w; q += 2.6) m.box(q, y + 4.2, Z1 + 8.8, 0.32, 2.2, 0.32, cc); for (const s of [-1, 1]) m.box(x + s * w, y + 6.6, Z1 + 4.8, 0.4, 0.4, 4, cc); }
    }
    if (!gable && lv >= 4) {
      // çatı: ışıklık, baca; şehir binasında su deposu
      m.set({ mat: MAT.BRICK, flags: F.ROOF, param: 0 }); m.box(X1 - 12, Hw + 5, Z0 + 14, 3.2, 8, 3.2, C('#7a4334')); m.set({ mat: MAT.SOLID }); m.box(X1 - 12, Hw + 13.4, Z0 + 14, 4, 0.7, 4, shade(stone, -0.2));
      m.set({ mat: MAT.SOLID, flags: F.ROOF }); m.box(xm + 8, Hw + 1.6, Z0 + 52, 11, 1.8, 8, shade(stone, -0.35)); m.set({ mat: MAT.GLASS }); m.box(xm + 8, Hw + 3.7, Z0 + 52, 9.6, 0.5, 6.6, C('#4a5c66'));
      if (lv >= 5) {
        const x = X0 + 20, z = Z0 + 34, h0 = Hw + 11; m.set({ mat: MAT.SOLID, flags: F.ROOF });
        for (const [a, e] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) m.tube([x + a * 6.4, Hw - 2, z + e * 6.4], [x + a * 5, h0, z + e * 5], 0.7, 0.7, C('#4a3524'), { seg: 5 });
        m.box(x, h0, z, 7, 0.6, 7, C('#5a4028')); m.set({ mat: MAT.PLANKV }); m.cyl(x, h0 + 0.6, z, 7.4, 13, C('#7c5a3a'), { seg: 14, r2: 7 }); m.set({ mat: MAT.SOLID }); for (const y of [3, 7.5, 11.5]) m.cyl(x, h0 + y, z, 7.55, 0.6, C('#3a342e'), { seg: 14 });
        m.set({ mat: MAT.SHINGLE, flags: F.ROOF | F.TWOSIDED }); m.cyl(x, h0 + 13.6, z, 8.4, 6, C('#4a4240'), { seg: 14, r2: 0.3, top: false });
        // tabelanın altında cam küreler (gece yanar)
        if (b.def.sign) for (let k = 0; k < 9; k++) { m.set({ mat: MAT.GLASS, flags: F.HIDECUT | F.NOSHADOW, param: SIDE.s }); m.ell(xm + (k - 4) * Wd * 0.085, Hw - 0.6, Z1 + 2.2, 0.8, 0.9, 0.8, C('#e8dcb0'), { nu: 7, nv: 5 }); }
      }
    }
    if (b.shut && !b.fire && !b.burnt) boards(m, b, c);
    if (b.wip) scaffold(m, b, c, top, rng);
  }
  const dx0 = (x, w, k, n) => x - w + 2 * w * k / (n - 1);

  /* Kapanan bina: kapı ve zemin kat pencereleri çapraz tahtalarla çakılı */
  function boards(m, b, c) {
    const wood = ['#7a6248', '#6a543c', '#8a7050'], rng = RNG(b.x * 13 + b.y * 7 + 3), nail = (cx, cy, hw, q, k) => { m.push(D3.M4.mul(D3.M4.translate(cx, cy, c.Z1 + 1.1 + k * 0.25), D3.M4.rotZ(q))); m.box(0, 0, 0, hw, 1.25, 0.32, C(wood[Math.floor(rng() * 3)])); m.pop(); };
    m.set({ mat: MAT.PLANKH, flags: F.HIDECUT, param: SIDE.s, wind: 0, bone: 0 });
    for (const o of c.wins) { if (o.y0 > 20) continue; const y = (o.y0 + o.y1) / 2; nail(o.cx, y + 3.2, o.hw + 3, rng() * 0.16 - 0.08, 0); nail(o.cx, y - 2.6, o.hw + 3, rng() * 0.2 - 0.1, 0); if (rng() < 0.6) nail(o.cx, y, o.hw + 3.6, 0.7, 1); }
    nail(c.dx, 18, c.DW + 3.4, 0.1 + rng() * 0.1, 0); nail(c.dx, 9, c.DW + 3.4, -0.12 - rng() * 0.1, 0); nail(c.dx, 13.5, c.DW + 5, 0.75, 1);
  }

  /* Yapı iskelesi: ön cephede direkler, iki çalışma katı, çapraz, merdiven; yanda kereste ve testere sehpası. Kapının önü açık */
  function scaffold(m, b, c, top, rng) {
    const { X0, X1, Z1, dx, DW } = c, wood = C('#a98352'), dk = C('#8a6a40'), z0 = Z1 + 9.6, z1 = Z1 + 15.2, H = Math.max(40, top + 2), n = Math.max(3, Math.round((X1 - X0) / 26) + 1);
    m.set({ mat: MAT.SOLID, flags: F.HIDECUT | F.HOLE, param: SIDE.s, wind: 0, bone: 0 });
    const xs = []; for (let k = 0; k < n; k++) { let x = X0 - 1 + (X1 - X0 + 2) * k / (n - 1); if (Math.abs(x - dx) < DW + 4) x = dx + (x < dx ? -1 : 1) * (DW + 4); xs.push(x); }
    for (const x of xs) { for (const z of [z0, z1]) m.tube([x, 0, z], [x + rng() * 0.6, H, z], 0.62, 0.52, wood, { seg: 6 }); for (const y of [30, H - 8]) m.tube([x, y - 1, z0 - 0.8], [x, y - 1, z1 + 0.8], 0.45, 0.45, dk, { seg: 5 }); }
    for (const y of [30, H - 8]) for (const z of [z0, z1]) m.tube([X0 - 2, y - 1.8, z], [X1 + 2, y - 1.8, z], 0.42, 0.42, dk, { seg: 5 });
    m.set({ mat: MAT.PLANKH });
    for (const y of [30, H - 8]) for (let k = 0; k < 3; k++) m.box((X0 + X1) / 2 + rng() * 3 - 1.5, y + 0.2, z0 + 0.8 + k * 2, (X1 - X0) / 2 + 1, 0.35, 0.85, shade(wood, rng() * 0.2 - 0.1));
    m.set({ mat: MAT.SOLID });
    for (let k = 0; k + 1 < n; k += 2) m.tube([xs[k], 31, z1 + 0.4], [xs[k + 1], H - 9, z1 + 0.4], 0.4, 0.4, dk, { seg: 5 });
    const lx = X1 - 9; if (Math.abs(lx - dx) > DW + 6) { for (const s of [-1, 1]) m.tube([lx + s * 2.6, 0, z1 + 5], [lx + s * 2.6, 35, z1 + 0.6], 0.45, 0.45, wood, { seg: 5 }); for (let k = 1; k < 9; k++) { const f = k / 9; m.box(lx, 35 * f, z1 + 5 - 4.4 * f, 2.6, 0.32, 0.4, dk); } }
    m.set({ mat: MAT.PLANKH, flags: 0, param: 0 });
    const px = X0 - 10; for (let k = 0; k < 7; k++) m.box(px + (k % 3) * 0.6, 0.9 + (k >> 1) * 1.5, Z1 + 4 + (k & 1) * 3.4, 2.1 - (k % 3) * 0.2, 0.7, 12, shade(wood, rng() * 0.24 - 0.12));
  }
  return { of, inside, extras };
})();
