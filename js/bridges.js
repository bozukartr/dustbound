'use strict';
/* ==========================================================
   FRONTIER'S END — köprüler
   Yol ve demiryolu suyu karolarla değil gerçek bir köprüyle geçer. Köprünün ekseni yolun kendi eğrisidir (World.roads, World.rails),
   karo ızgarasından bağımsızdır: çapraz ve kıvrılan köprüler de pürüzsüzdür. Üç bölümü vardır:
     rampa    kıyıda toprak dolgu; yolun zemini üstünde sürer, yanları şevlidir, yürüyerek çıkılır
     döşeme   suyun üstünde: kazık ayaklar, başlık kirişleri, boyuna kirişler, enine tahtalar
     korkuluk iki yanda dikme ve tırabzan; geçilmez (yaya, at, araba, yüzen): hit, World.blocked
   Yükseklik World.groundZ'den gelir: üstündeki her şey (kişi, at, araba, tren, ray) köprüyle birlikte yükselir.
   mount harita yüklenince bir kez çalışır (js/fixed-world.js); çizim js/scene3d.js objectTiles.
   ========================================================== */

const BRIDGE = { STEP: 8, HW: 30, HW_S: 24, HW_RAIL: 26, RAMP: 58, RAMP_RAIL: 250, SIDE: 0.8, POST: 3, PIER: 7, RIM: 8.4 };

class Bridge {
  constructor(kind, pts, wa, wb, H, hw) {
    this.kind = kind; this.hw = hw;
    // eksen: STEP aralıklı noktalar
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const n = Math.max(4, Math.round(cum[cum.length - 1] / BRIDGE.STEP)), P = this.p = [];
    for (let k = 0, j = 0; k <= n; k++) {
      const s = cum[cum.length - 1] * k / n; while (j < cum.length - 2 && cum[j + 1] < s) j++;
      const u = (s - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]); P.push([lerp(pts[j][0], pts[j + 1][0], u), lerp(pts[j][1], pts[j + 1][1], u)]);
    }
    this.n = n; this.step = cum[cum.length - 1] / n; this.L = cum[cum.length - 1]; this.wa = wa; this.wb = wb;
    this.ra = Math.max(0, wa - 20); this.rb = Math.min(this.L, wb + 20);   // korkuluğun başı ve sonu
    const wet = wb - wa, over = kind === 'rail' ? -8 : Math.min(48, wet * 0.34);   // yol köprüsü suyun üstünde de yükselmeyi sürdürür
    this.ru = Math.max(24, wa + over); this.rd = Math.max(24, this.L - wb + over);
    this.H = Math.min(H, 0.222 / 1.5 * Math.min(this.ru, this.rd));   // yürüyüşü yavaşlatan dik yokuştan (0,27) hafif kalır
    this.b0 = this.b1 = 0;
    this.q = { s: 0, v: 0, x: NaN, y: NaN, ok: false };
  }
  static ease(u) { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); }
  /* eksen boyunca döşemenin yüksekliği */
  z(s) { return lerp(this.b0, this.b1, s / this.L) + this.H * Math.min(Bridge.ease(s / this.ru), Bridge.ease((this.L - s) / this.rd)) + (this.kind === 'rail' ? 0 : 1.6 * Math.sin(Math.PI * clamp((s - this.wa) / Math.max(1, this.wb - this.wa), 0, 1))); }
  wet(s) { return s > this.wa && s < this.wb; }
  at(k) { return this.p[k < 0 ? 0 : k > this.n ? this.n : k]; }
  /* (x, y)'nin eksendeki yeri: s boyuna, v enine; [a, b] bakılacak parçalar. Dışındaysa ok false */
  loc(x, y, a, b) {
    const Q = this.q, P = this.p; if (Q.x === x && Q.y === y) return Q;
    let best = 1e18; Q.x = x; Q.y = y; Q.ok = false;
    for (let k = a; k <= b; k++) {
      const A = P[k], B = P[k + 1], dx = B[0] - A[0], dy = B[1] - A[1], l2 = dx * dx + dy * dy, u = ((x - A[0]) * dx + (y - A[1]) * dy) / l2, t = u < 0 ? 0 : u > 1 ? 1 : u, ex = x - A[0] - dx * t, ey = y - A[1] - dy * t, d = ex * ex + ey * ey;
      if (d < best) { best = d; Q.ok = !((k === 0 && u < 0) || (k === this.n - 1 && u > 1)); Q.s = (k + t) * this.step; Q.v = (dx * ey - dy * ex < 0 ? -1 : 1) * Math.sqrt(d); }
    }
    return Q;
  }
  /* zeminin yüksekliği; köprünün üstü değilse -1 */
  height(x, y, a, b) {
    const Q = this.loc(x, y, a, b); if (!Q.ok) return -1;
    const z = this.z(Q.s), v = Math.abs(Q.v);
    if (Q.s > this.wa - 5 && Q.s < this.wb + 5) return v <= this.hw + 2 ? z : -1;
    const top = this.hw + 3; return v <= top ? z : z - (v - top) * BRIDGE.SIDE;
  }
  /* r yarıçaplı gövde korkuluğa değiyor mu */
  hit(x, y, r, a, b) {
    const Q = this.loc(x, y, a, b);
    return Q.ok && Q.s > this.ra - r && Q.s < this.rb + r && Math.abs(Math.abs(Q.v) - this.hw) < r + 0.8;
  }
}

const Bridges = {
  /* karo → [köprü, ilk parça, son parça] listesi; S: 16 karoluk bölgede köprü var mı (sıcak yollarda önce buna bakılır) */
  key: (tx, ty) => ty * WW + tx, SN: Math.ceil(WW / 16),
  near(W, x, y) { const B = W._brg; if (!B) return null; const tx = x >> 4, ty = y >> 4; if (tx < 0 || ty < 0 || tx >= WW || ty >= WH || !B.S[(ty >> 4) * this.SN + (tx >> 4)]) return null; return B.M.get(ty * WW + tx) || null; },
  /* köprünün ya da rampasının yüksekliği (yoksa -1) */
  height(W, x, y) { const L = this.near(W, x, y); let z = -1; if (L) for (const [b, i, j] of L) { const h = b.height(x, y, i, j); if (h > z) z = h; } return z; },
  hit(W, x, y, r) { const L = this.near(W, x, y); if (L) for (const [b, i, j] of L) if (b.hit(x, y, r, i, j)) return true; return false; },

  /* çizginin suya giren bölümleri: [ilk, son] nokta; 28 pikselden dar kara parçası bölmez */
  runs(W, pts) {
    const wet = (p) => { const t = W.tileAtPx(p[0], p[1]); return t === T.BRIDGE || isWaterT(t); }, R = []; let a = -1, z = -1, gap = 0;
    for (let i = 0; i < pts.length; i++) {
      if (i) gap += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (wet(pts[i])) { if (a >= 0 && gap > 28) { R.push([a, z]); a = -1; } if (a < 0) a = i; z = i; gap = 0; }
    }
    if (a >= 0) R.push([a, z]);
    return R;
  },
  /* bölümü iki yanda ext piksel uzatıp ekseni çıkarır: { pts, wa, wb } */
  axis(pts, a, b, ext, W) {
    const out = pts.slice(a, b + 1).map(p => [p[0], p[1]]), wet = (p) => { const t = W.tileAtPx(p[0], p[1]); return t === T.BRIDGE || isWaterT(t); };
    // su kıyısını iki nokta arasında bul
    const edge = (i, o) => { if (o < 0 || o >= pts.length) return null; let lo = 0, hi = 1; for (let k = 0; k < 6; k++) { const m = (lo + hi) / 2, p = [lerp(pts[i][0], pts[o][0], m), lerp(pts[i][1], pts[o][1], m)]; if (wet(p)) lo = m; else hi = m; } return [lerp(pts[i][0], pts[o][0], hi), lerp(pts[i][1], pts[o][1], hi)]; };
    const len = (L) => { let d = 0; for (let i = 1; i < L.length; i++) d += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); return d; };
    const side = (i, dir) => { const L = []; let d = 0, o = edge(i, i + dir) || pts[i]; L.push(o); for (let k = i + dir; k >= 0 && k < pts.length && d < ext; k += dir) { const p = pts[k], h = Math.hypot(p[0] - o[0], p[1] - o[1]); if (h < 1e-6) continue; if (d + h > ext) { const u = (ext - d) / h; L.push([lerp(o[0], p[0], u), lerp(o[1], p[1], u)]); d = ext; break; } L.push([p[0], p[1]]); d += h; o = p; } if (d < ext * 0.5 && L.length) { const q = L[L.length - 1], r = L.length > 1 ? L[L.length - 2] : pts[i - dir] || [q[0] - 1, q[1]], h = Math.hypot(q[0] - r[0], q[1] - r[1]) || 1; L.push([q[0] + (q[0] - r[0]) / h * (ext * 0.7 - d), q[1] + (q[1] - r[1]) / h * (ext * 0.7 - d)]); } return L; };
    const A = side(a, -1).reverse(), B = side(b, 1), P = [...A, ...out, ...B], wa = len(A), wb = len([...A, ...out, B[0]]);
    return { pts: P, wa, wb };
  },
  /* ucu suda kalan yol (çiftliğe giden patika) en yakın kıyıya uzatılır: köprü suyun ortasında bitmesin */
  landed(W, pts) {
    const wet = (x, y) => { const t = W.tileAtPx(x, y); return t === T.BRIDGE || isWaterT(t); }, out = pts.slice();
    for (const end of [0, 1]) {
      const e = end ? pts[pts.length - 1] : pts[0]; if (!wet(e[0], e[1])) continue;
      const q = pts[end ? Math.max(0, pts.length - 12) : Math.min(pts.length - 1, 12)], l = Math.hypot(e[0] - q[0], e[1] - q[1]) || 1, dx = (e[0] - q[0]) / l, dy = (e[1] - q[1]) / l; let best = null;
      for (let k = 0; k < 32; k++) { const a = k / 32 * TAU, c = Math.cos(a), s = Math.sin(a), f = c * dx + s * dy; if (f < -0.1) continue; for (let d = 8; d < 150; d += 6) { if (wet(e[0] + c * d, e[1] + s * d)) continue; let dry = true; for (let n = 12; n <= BRIDGE.RAMP; n += 12) if (wet(e[0] + c * (d + n), e[1] + s * (d + n))) dry = false; const cost = d * (1.6 - 0.6 * f); if (dry && (!best || cost < best.cost)) best = { cost, p: [e[0] + c * (d + 4), e[1] + s * (d + 4)], q: [e[0] + c * (d + BRIDGE.RAMP + 6), e[1] + s * (d + BRIDGE.RAMP + 6)] }; break; } }
      if (best) if (end) out.push(best.p, best.q); else out.unshift(best.q, best.p);
    }
    return out;
  },
  /* köşeleri yumuşat: iki uç sabit */
  smooth(pts, it) {
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const L = cum[cum.length - 1], n = Math.max(4, Math.round(L / 8)); let P = []; for (let k = 0, j = 0; k <= n; k++) { const s = L * k / n; while (j < cum.length - 2 && cum[j + 1] < s) j++; const u = (s - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]); P.push([lerp(pts[j][0], pts[j + 1][0], u), lerp(pts[j][1], pts[j + 1][1], u)]); }
    for (let t = 0; t < it; t++) P = P.map((p, i) => i && i < P.length - 1 ? [(P[i - 1][0] + 2 * p[0] + P[i + 1][0]) / 4, (P[i - 1][1] + 2 * p[1] + P[i + 1][1]) / 4] : p);
    return P;
  },
  mount(W) { for (const s of this.steps(W)) void s; },
  *steps(W) {   // adım adım (js/fixed-world.js)
    const B = W._brg = { list: [], M: new Map(), D: new Map(), S: new Uint8Array(this.SN * Math.ceil(WH / 16)) }, K = BRIDGE;
    const built = (p, r) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const x = (p[0] >> 4) + i, y = (p[1] >> 4) + j; if (W.inb(x, y) && W.flags[y * WW + x] & 8) return true; } return false; };
    // demiryolu: çizgi olduğu gibi kalır (trenler üstünde yürür); uzun, yatık rampa. Rampa binaya dayanıyorsa kısalır
    for (const r of W.rails || []) for (const [a, z] of this.runs(W, r)) {
      yield;
      let A = null; for (const ext of [K.RAMP_RAIL, 190, 140, 100]) { A = this.axis(r, a, z, ext, W); if (!A.pts.some(p => built(p, 3))) break; }
      if (A.wb - A.wa < 14) continue;
      B.list.push(new Bridge('rail', A.pts, A.wa, A.wb, 15, K.HW_RAIL));
    }
    // yollar: aynı yerden geçen ikinci yol var olan köprüyü kullanır
    for (const r of W.roads || []) { yield; const pts = this.landed(W, r.pts); for (const [a, z] of this.runs(W, pts)) {
      const m = pts[(a + z) >> 1], old = B.list.find(b => { const q = b.loc(m[0], m[1], 0, b.n - 1); return q.ok && Math.abs(q.v) < 34; });
      if (old) { old.road = true; continue; }
      const A = this.axis(pts, a, z, K.RAMP, W), wet = A.wb - A.wa; if (wet < 14) continue;
      const S = this.smooth(A.pts, wet > 500 ? 14 : 26), b = new Bridge('road', S, A.wa, A.wb, clamp(13 + wet * 0.03, 14, 22), r.spur ? K.HW_S : K.HW), k = b.L / (A.pts.reduce((d, p, i) => i ? d + Math.hypot(p[0] - A.pts[i - 1][0], p[1] - A.pts[i - 1][1]) : 0, 0) || 1);
      B.list.push(k > 0.5 ? new Bridge('road', S, A.wa * k, A.wb * k, clamp(13 + wet * 0.03, 14, 22), b.hw) : b);
    } }
    for (const b of B.list) { yield* this.lay(W, B, b); yield; }
    for (const r of W.roads || []) { this.snap(B, r.pts); yield; }
    W.bridges = B.list;
  },
  /* karoları hazırla: köprünün altı ve çevresi */
  *lay(W, B, b) {
    b.b0 = Math.max(0, W.groundZ(b.p[0][0], b.p[0][1])); b.b1 = Math.max(0, W.groundZ(b.p[b.n][0], b.p[b.n][1]));
    const R = b.hw + 6 + (b.H + 2) / BRIDGE.SIDE, r = Math.ceil(R / 16) + 1, seen = new Map();
    for (let k = 0; k < b.n; k++) {
      if (k % 16 === 15) yield;
      const x = (b.p[k][0] + b.p[k + 1][0]) / 2, y = (b.p[k][1] + b.p[k + 1][1]) / 2, tx = x >> 4, ty = y >> 4;
      const d = B.D.get(ty * WW + tx); if (d) d.push([b, k]); else B.D.set(ty * WW + tx, [[b, k]]);
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        if (Math.hypot(Math.max(0, Math.abs((tx + i) * 16 + 8 - x) - 8), Math.max(0, Math.abs((ty + j) * 16 + 8 - y) - 8)) > R + 5 || !W.inb(tx + i, ty + j)) continue;
        const q = (ty + j) * WW + tx + i, s = seen.get(q); if (s) { s[1] = Math.min(s[1], k); s[2] = Math.max(s[2], k); } else seen.set(q, [b, k, k]);
      }
    }
    let n = 0; for (const [i, s] of seen) {
      if (++n % 64 === 0) yield;
      s[1] = Math.max(0, s[1] - 1); s[2] = Math.min(b.n - 1, s[2] + 1);
      const L = B.M.get(i); if (L) L.push(s); else B.M.set(i, [s]);
      const tx = i % WW, ty = (i / WW) | 0; B.S[(ty >> 4) * this.SN + (tx >> 4)] = 1;
      const q = b.loc(tx * 16 + 8, ty * 16 + 8, s[1], s[2]), v = Math.abs(q.v), t = W.tile[i];
      if (!q.ok || W.flags[i] & 8) continue;
      if (q.s > b.wa - 14 && q.s < b.wb + 14) { if (isWaterT(t) && v < b.hw + 7) W.tile[i] = T.BRIDGE; else if (t === T.BRIDGE && v > b.hw + 9 && !(W.flags[i] & 2)) W.tile[i] = T.WATER; }
      if (v < b.hw + 8 && W.obj[i]) W.obj[i] = 0;
      if (v < b.hw + 8) W.flags[i] |= 1;   // bitki bitmez
    }
  },
  /* yolun noktaları köprüde eksene oturur (arabalar ve yolcular korkuluğa sürtmesin); nokta sayısı değişmez */
  snap(B, pts) {
    for (const p of pts) for (const b of B.list) {
      if (Math.abs(p[0] - b.p[0][0]) > b.L + 60 || Math.abs(p[1] - b.p[0][1]) > b.L + 60) continue;
      const q = b.loc(p[0], p[1], 0, b.n - 1); if (!q.ok || Math.abs(q.v) > 44) continue;
      const w = Bridge.ease((q.s - (b.wa - 46)) / 34) * Bridge.ease((b.wb + 46 - q.s) / 34); if (w <= 0) continue;
      const k = q.s / b.step, i = Math.min(b.n - 1, k | 0), u = k - i, A = b.p[i], C = b.p[i + 1];
      p[0] = lerp(p[0], lerp(A[0], C[0], u), w); p[1] = lerp(p[1], lerp(A[1], C[1], u), w); q.x = NaN;
    }
  },

  /* ---------------- 3B: bir parça ---------------- */
  draw(m, W, i, OX, OZ) {
    const L = W._brg && W._brg.D.get(i); if (!L) return;
    for (const [b, k] of L) this.seg(m, W, b, k, OX, OZ);
  },
  seg(m, W, b, k, OX, OZ) {
    const { M4, MAT, C } = D3, s = (k + 0.5) * b.step, A = b.p[k], Z = b.p[k + 1], hs = b.step / 2, z0 = b.z(k * b.step), z1 = b.z((k + 1) * b.step), zm = (z0 + z1) / 2, x = (A[0] + Z[0]) / 2 - OX, y = (A[1] + Z[1]) / 2 - OZ;
    const ang = Math.atan2(Z[1] - A[1], Z[0] - A[0]), hw = b.hw, h = (n) => hash2((A[0] | 0) + n * 7, (A[1] | 0) + k, 61), wet = s > b.wa - 3 && s < b.wb + 3;
    const oak = C('#8f6a42'), oak2 = C('#a07a4e'), oak3 = C('#7c5a37'), dark = C('#513a26'), post = C('#6b4c2e'), stone = C('#857c6e');
    const nor = (e) => { const P0 = b.at(e - 1), P1 = b.at(e + 1), l = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]) || 1; return [-(P1[1] - P0[1]) / l, (P1[0] - P0[0]) / l]; };
    if (!wet) {   // toprak rampa: üstü yolun zemini (aynı gölgelendirici), yanları şev
      const n0 = nor(k), n1 = nor(k + 1), top = hw + 3, P = (E, n, v, z) => [E[0] - OX + n[0] * v, z, E[1] - OZ + n[1] * v], e0 = z0 / BRIDGE.SIDE, e1 = z1 / BRIDGE.SIDE, up = 0.10;
      m.set({ mat: MAT.TERRAIN, flags: 0, wind: 0, bone: 0, param: 0 }); const col = [0.4, 0.5, 0.3];
      m.quad(P(A, n0, -top, z0 + up), P(A, n0, top, z0 + up), P(Z, n1, top, z1 + up), P(Z, n1, -top, z1 + up), col, [-(z1 - z0) / b.step * Math.cos(ang), 1, -(z1 - z0) / b.step * Math.sin(ang)]);
      for (const v of [-1, 1]) { const nn = [n0[0] * v * 0.62, 0.78, n0[1] * v * 0.62]; m.quad(P(A, n0, v * top, z0 + up), P(A, n0, v * (top + e0), -0.2), P(Z, n1, v * (top + e1), -0.2), P(Z, n1, v * top, z1 + up), col, nn); }
    }
    m.push(M4.mul(M4.translate(x, zm, y), M4.mul(M4.rotY(-ang), M4.rotZ(Math.atan2(z1 - z0, b.step)))));
    m.set({ mat: MAT.PLANKH, flags: 2, wind: 0, bone: 0, param: 0 });
    if (wet) {
      for (const q of [-1, 1]) { const r = h(q + 3); m.box(q * hs / 2, -0.75, 0, hs / 2 - 0.12, 0.75, hw + 1 + r * 1.3, r < 0.33 ? oak : r < 0.7 ? oak2 : oak3); }
      for (const v of [-hw + 6, 0, hw - 6]) m.box(0, -3.0, v, hs + 0.3, 1.6, 1.3, dark);
      for (const v of [-1, 1]) m.box(0, 0.7, v * (hw - 1.2), hs + 0.2, 0.9, 0.8, post);   // teker kirişi
    }
    if (s > b.ra && s < b.rb) for (const v of [-1, 1]) {   // korkuluk
      if (k % BRIDGE.POST === 0) { m.box(-hs, 4.4, v * hw, 0.95, 5.0, 0.95, post); m.box(-hs, 9.7, v * hw, 1.25, 0.35, 1.25, dark); if (wet) m.tube([-hs, 5.4, v * (hw + 0.4)], [-hs, -2.6, v * (hw + 3.2)], 0.5, 0.5, post, { seg: 4, caps: false }); }
      m.box(0, BRIDGE.RIM, v * hw, hs + 0.25, 0.62, 0.8, oak2); m.box(0, 5.0, v * hw, hs + 0.25, 0.45, 0.4, oak);
    }
    m.pop();
    // ayaklar: dikey kazıklar suya iner, üstünde başlık, aralarında çapraz bağ
    const mid = (b.wa + b.wb) / 2, gap = BRIDGE.PIER * b.step, off = Math.abs(((s - mid) / gap) - Math.round((s - mid) / gap)) * gap;
    if (s > b.wa + 14 && s < b.wb - 14 && off <= hs) {
      m.push(M4.mul(M4.translate(x, 0, y), M4.rotY(-ang))); m.set({ mat: MAT.LOG, flags: 2 });
      const t = zm - 4.4; for (const v of [-hw + 7, 0, hw - 7]) m.tube([0, -9, v * 1.12], [0, t, v], 2.0, 1.75, dark, { seg: 6, caps: false });
      m.set({ mat: MAT.PLANKH }); m.box(0, t - 0.6, 0, 1.9, 1.6, hw - 1, dark);
      if (t > 7) { m.tube([1.7, 0.6, -hw + 7], [1.7, t - 1.5, hw - 7], 0.7, 0.7, post, { seg: 4, caps: false }); m.tube([-1.7, 0.6, hw - 7], [-1.7, t - 1.5, -hw + 7], 0.7, 0.7, post, { seg: 4, caps: false }); }
      m.pop();
    }
    // kıyı ayağı: taş duvar, rampanın toprağını tutar
    for (const [e, d] of [[b.wa, 1], [b.wb, -1]]) if (Math.abs(s - e) <= hs + 1e-6) {
      m.push(M4.mul(M4.translate(x, 0, y), M4.rotY(-ang))); m.set({ mat: MAT.STONE, flags: 2 });
      m.box(-d * 3, (zm - 1.6) / 2 - 1.5, 0, 3.4, (zm - 1.6) / 2 + 1.5, hw + 4, stone);
      for (const v of [-1, 1]) m.box(-d * 7, zm * 0.36 - 1, v * (hw + 7), 5.5, zm * 0.36 + 1, 3.2, stone);
      m.pop();
    }
    m.set({ mat: MAT.SOLID, flags: 0 });
  },
};
