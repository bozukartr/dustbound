'use strict';
/* ==========================================================
   FRONTIER'S END — kır yolları
   Harita dosyasında bazı yollar demiryoluyla aynı çizgiden gider: arabalar rayın üstünde yürürdü. mount harita yüklenince
   (js/fixed-world.js) bu bölümleri rayın yanından yeniden çizer; yol raya yalnız geçitte değer. Harita dosyası, harita
   kimliği ve kayıtlar değişmez: iş her yüklemede aynı sonucu verir.
   route: iki nokta arasını yolun kendi çizgisinden götürür (nakliyeci, posta arabası, fayton); aradaki kasabadan sokağıyla geçer.
   ========================================================== */

const RBED = { NEAR: 70, FAR: 110, CLEAR: 88, RUN: 260, JOIN: 420, SNAP: 28, OFF: 2.6 };

const RoadBed = {
  /* ---------------- raya uzaklık ---------------- */
  /* rayın geçtiği iri hücreler (araba kestirme giderken ray boyunca gitmesin, yalnız karşıya geçsin) */
  railCells(W) {
    if (W._railC) return W._railC; const G_ = W._railC = new Uint8Array(CW * CHH), PX = CG * TS;
    for (const r of W.rails || []) for (let i = 1; i < r.length; i++) { const n = Math.ceil(dist(r[i - 1][0], r[i - 1][1], r[i][0], r[i][1]) / 16) || 1; for (let k = 0; k <= n; k++) { const x = lerp(r[i - 1][0], r[i][0], k / n), y = lerp(r[i - 1][1], r[i][1], k / n); G_[((y / PX) | 0) * CW + ((x / PX) | 0)] = 1; } }
    return G_;
  },
  rails(W) {
    const M = new Map(), put = (k, s) => { const a = M.get(k); if (a) a.push(s); else M.set(k, [s]); };
    for (const r of W.rails || []) for (let i = 1; i < r.length; i++) {
      const s = [r[i - 1][0], r[i - 1][1], r[i][0], r[i][1]], x0 = Math.min(s[0], s[2]) >> 7, x1 = Math.max(s[0], s[2]) >> 7, y0 = Math.min(s[1], s[3]) >> 7, y1 = Math.max(s[1], s[3]) >> 7;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(y * 4096 + x, s);
    }
    // en yakın raya uzaklık (128 pikselden uzaksa 128)
    return (x, y) => {
      let m = 128 * 128; const cx = x >> 7, cy = y >> 7;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const s of M.get((cy + j) * 4096 + cx + i) || []) { const d = segDist2(x, y, s[0], s[1], s[2], s[3]); if (d < m) m = d; }
      return Math.sqrt(m);
    };
  },

  /* ---------------- yolları raydan ayır ---------------- */
  mount(W, sites = []) { for (const s of this.steps(W, sites)) void s; },
  /* adım adım (harita menüde arka planda hazırlanırken kareler takılmasın: js/fixed-world.js) */
  *steps(W, sites = []) {
    W._rnet = null;
    if (!W.rails || !W.rails.length || !W.roads || !W.roads.length) return;
    const RD = this.rails(W), K = RBED, PX = CG * TS, cache = new Map(), old = [], redo = new Set();
    const shut = new Uint8Array(CW * CHH), mark = (x, y, r) => { for (let j = Math.floor((y - r) / CG); j <= Math.floor((y + r) / CG); j++) for (let i = Math.floor((x - r) / CG); i <= Math.floor((x + r) / CG); i++) if (i >= 0 && j >= 0 && i < CW && j < CHH) shut[j * CW + i] = 1; };
    for (const p of W.pois) mark(p.tx, p.ty, p.kind === 'cemetery' ? 17 : p.type === 'ranch' || p.type === 'farm' ? 14 : 9);
    for (const s of sites) mark(s.x, s.y, 3);
    for (const i of W.chests.keys()) mark(i % WW, (i / WW) | 0, 3);
    for (const t of W.towns) for (let j = Math.floor(t.y / CG); j <= Math.floor((t.y + t.h - 1) / CG); j++) for (let i = Math.floor(t.x / CG); i <= Math.floor((t.x + t.w - 1) / CG); i++) if (i >= 0 && j >= 0 && i < CW && j < CHH) shut[j * CW + i] = 2;
    // raya uzaklık hücre hücre: hattın iki hücre çevresi
    const RG = new Float32Array(CW * CHH).fill(999); for (const r of W.rails) for (let i = 1; i < r.length; i++) { const A = r[i - 1], B = r[i], cx = Math.floor((A[0] + B[0]) / 2 / PX), cy = Math.floor((A[1] + B[1]) / 2 / PX); for (let y = Math.max(0, cy - 2); y <= Math.min(CHH - 1, cy + 2); y++) for (let x = Math.max(0, cx - 2); x <= Math.min(CW - 1, cx + 2); x++) { const d = Math.sqrt(segDist2(x * PX + PX / 2, y * PX + PX / 2, A[0], A[1], B[0], B[1])), q = y * CW + x; if (d < RG[q]) RG[q] = d; } }
    const lane = new Uint8Array(CW * CHH); let laneId = 0;   // arama eski yolun çevresinde kalır
    const TC = [30, 9, 2.2, 2.4, 2, 2, 3, 4, 4, 5, 70, 4, 0.6, 1.5, 3, 1, 3, 70, 70, 1, 12];
    // kaba hücrenin bedeli: hazır yol ucuz, su ve sarp yer pahalı, rayın dibi yalnız kesip geçmeye değer
    const cost = (ni) => {
      if (laneId && lane[ni] !== laneId) return 1e6;
      let c = cache.get(ni); if (c !== undefined) return c;
      const cx = ni % CW, cy = (ni / CW) | 0; let s = 0, mx = 0, ob = 0;
      for (let y = 0; y < CG; y++) for (let x = 0, i = (cy * CG + y) * WW + cx * CG; x < CG; x++, i++) {
        const v = TC[W.tile[i]] ?? 3; s += v; if (v > mx) mx = v;
        if (W.flags[i] & 8) mx = 1e6;
        const o = W.obj[i]; if (o && SOLID_O[o] && !devVeg(o) && o !== O.POLE) ob++;
      }
      c = Math.max(s / 16, mx * 0.6) + ob * 1.5;
      if (shut[ni]) c = shut[ni] === 2 ? 1e6 : c + 14;
      const d = RG[ni];
      if (d < K.CLEAR) c = Math.max(c, 2) + 3 + 12 * (1 - d / K.CLEAR);
      cache.set(ni, c); return c;
    };
    const cell = (v, m) => clamp((v / PX) | 0, 0, m - 1), len = (P, a, b) => { let d = 0; for (let i = a + 1; i <= b; i++) d += dist(P[i - 1][0], P[i - 1][1], P[i][0], P[i][1]); return d; };
    let laneN = 0; const near8 = (P) => { laneId = laneN = laneN % 255 + 1; if (laneN === 1) lane.fill(0); let px = -99, py = -99; for (const p of P) { const cx = cell(p[0], CW), cy = cell(p[1], CHH); if (Math.abs(cx - px) + Math.abs(cy - py) < 3) continue; px = cx; py = cy; for (let y = Math.max(0, cy - 13); y <= Math.min(CHH - 1, cy + 13); y++) lane.fill(laneId, y * CW + Math.max(0, cx - 13), y * CW + Math.min(CW, cx + 14)); } };
    const way = (A, B, P) => { let p = null; if (P) { near8([A, ...P, B]); p = path(A, B); laneId = 0; } return p || path(A, B); };
    const path = (A, B) => { const p = W.astar(cell(A[0], CW), cell(A[1], CHH), cell(B[0], CW), cell(B[1], CHH), cost); return p && World.chaikin([A, ...p.slice(1, -1).map(q => [q[0] * TS + 8, q[1] * TS + 8]), B], 2); };
    const lay = (P, spur) => {
      W.rasterRoad(P.map(p => [(p[0] - 8) / TS, (p[1] - 8) / TS]), spur ? 0.8 : 1.1, 'road');
      for (const p of P) { const c = cell(p[1], CHH) * CW + cell(p[0], CW); if (RD(p[0], p[1]) >= K.CLEAR - 24) cache.set(c, 0.6); }
      for (let i = 1; i < P.length; i++) for (let u = 0; u < 1; u += 0.34) { const x = lerp(P[i - 1][0], P[i][0], u) / TS, y = lerp(P[i - 1][1], P[i][1], u) / TS; W.carveCircle(x - 0.5, y - 0.5, 2.1, (tx, ty, d, k) => { if (!(W.flags[k] & 8)) W.obj[k] = 0; }); }
    };
    const fix = function* (r) {   // uzun yolda arama uzun sürer: her bölümden sonra ara verilebilir
      const P = r.pts, near = P.map(p => RD(p[0], p[1]) < K.NEAR), runs = [];
      for (let i = 0; i < P.length; i++) if (near[i]) { const L = runs[runs.length - 1]; if (L && len(P, L[1], i) < K.JOIN) L[1] = i; else runs.push([i, i]); }
      let out = P, moved = false;
      for (const [a0, b0] of runs.filter(q => len(P, q[0], q[1]) > K.RUN).reverse()) {   // sondan başa: öndeki sıra numaraları kaymaz
        let a = a0, b = b0, g = 0;
        while (a > 0 && (RD(P[a][0], P[a][1]) < K.FAR || g < 90)) { g += len(P, a - 1, a); a--; } g = 0;
        while (b < P.length - 1 && (RD(P[b][0], P[b][1]) < K.FAR || g < 90)) { g += len(P, b, b + 1); b++; }
        let M = way(P[a], P[b], P.slice(a, b + 1)); if (!M) continue;
        // yeni bölüm eski yolun üstünden geri dönüyorsa iki ucu da buluştukları yere çek
        for (let j = Math.max(0, a - 60); j < a; j++) { let k = -1; for (let q = 0; q < M.length / 2; q++) if (dist2(M[q][0], M[q][1], P[j][0], P[j][1]) < 22 * 22) k = q; if (k > 0) { a = j; M = M.slice(k); break; } }
        for (let j = Math.min(P.length - 1, b + 60); j > b; j--) { let k = -1; for (let q = M.length - 1; q > M.length / 2; q--) if (dist2(M[q][0], M[q][1], P[j][0], P[j][1]) < 22 * 22) k = q; if (k > 0 && k < M.length - 1) { b = j; M = M.slice(0, k + 1); break; } }
        old.push(P.slice(a, b + 1)); lay(M, r.spur);
        out = out.slice(0, a).concat(M, out.slice(b + 1)); moved = true; yield;
      }
      if (moved) {   // birleşme yerlerindeki köşeleri yumuşat
        const Q = out.map(p => [p[0], p[1]]);
        for (let t = 0; t < 2; t++) for (let i = 1; i < Q.length - 1; i++) { const ax = Q[i][0] - Q[i - 1][0], ay = Q[i][1] - Q[i - 1][1], bx = Q[i + 1][0] - Q[i][0], by = Q[i + 1][1] - Q[i][1]; if (Math.abs(ax * by - ay * bx) > 0.35 * Math.hypot(ax, ay) * Math.hypot(bx, by)) { Q[i][0] = (Q[i - 1][0] + 2 * Q[i][0] + Q[i + 1][0]) / 4; Q[i][1] = (Q[i - 1][1] + 2 * Q[i][1] + Q[i + 1][1]) / 4; } }
        r.pts = Q; redo.add(r);
      }
    };
    yield; for (const r of W.roads) if (!r.spur) { yield* fix(r); yield; }
    if (!redo.size) return;
    // çiftlik yolları: ucu kaldırılan yola bağlıysa yenisine uzanır
    const gone = (x, y) => old.some(P => P.some(p => dist2(p[0], p[1], x, y) < 40 * 40)), kept = (x, y) => W.roads.some(r => !r.spur && r.pts.some(p => dist2(p[0], p[1], x, y) < 34 * 34));
    for (const r of W.roads) if (r.spur) {
      yield; yield* fix(r);
      for (const end of [0, 1]) {
        const P = end ? r.pts.slice().reverse() : r.pts, e = P[0]; if (!gone(e[0], e[1]) || kept(e[0], e[1])) continue;
        let k = 0; while (k < P.length - 2 && RD(P[k][0], P[k][1]) < K.FAR) k++;
        let best = null, bd = 1e18; for (const q of W.roads) if (!q.spur) for (const p of q.pts) { const d = dist2(p[0], p[1], P[k][0], P[k][1]); if (d < bd) { bd = d; best = p; } }
        const M = best && bd < 900 * 900 && way([best[0], best[1]], P[k]); if (!M) continue;
        old.push(P.slice(0, k + 1)); lay(M, true); const Q = M.concat(P.slice(k + 1)); r.pts = end ? Q.reverse() : Q; redo.add(r);
      }
    }
    yield;
    // eski yolun toprağı: yakınındaki doğal zemine döner (rayın altı da)
    const by = new Set(); for (const P of old) for (const p of P) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) by.add(((p[1] >> 6) + j) * 4096 + (p[0] >> 6) + k);
    const keep = new Set(); for (const r of W.roads) for (let i = 1; i < r.pts.length; i++) if (by.has((r.pts[i][1] >> 6) * 4096 + (r.pts[i][0] >> 6))) for (let u = 0; u < 1; u += 0.25) { const x = lerp(r.pts[i - 1][0], r.pts[i][0], u) / TS, y = lerp(r.pts[i - 1][1], r.pts[i][1], u) / TS; for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) if (Math.hypot(Math.floor(x) + k + 0.5 - x, Math.floor(y) + j + 0.5 - y) < 1.75) keep.add((Math.floor(y) + j) * WW + Math.floor(x) + k); }
    const wild = (t) => t !== T.ROAD && t !== T.TOWN && t !== T.PLANK && t !== T.BRIDGE && t !== T.FARM && !isStoneT(t) && !isWaterT(t) && !isCliffT(t), ch = new Map();
    for (const P of old) for (let i = 1; i < P.length; i++) for (let u = 0; u < 1; u += 0.34) {
      const X = Math.floor(lerp(P[i - 1][0], P[i][0], u) / TS), Y = Math.floor(lerp(P[i - 1][1], P[i][1], u) / TS);
      for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) {
        const x = X + k, y = Y + j, q = y * WW + x; if (!W.inb(x, y) || W.tile[q] !== T.ROAD || keep.has(q) || ch.has(q) || W.flags[q] & 12 || W.townAt(x * TS + 8, y * TS + 8, 0)) continue;
        for (let n = 0; n < 40; n++) { const R = 3 + n * 0.12, a = hash2(x, y, 211 + n) * TAU, tx = Math.round(x + Math.cos(a) * R), ty = Math.round(y + Math.sin(a) * R); if (!W.inb(tx, ty)) continue; const t = W.tile[ty * WW + tx]; if (wild(t)) { ch.set(q, t); break; } }
      }
    }
    for (const [q, t] of ch) W.tile[q] = t;
    W._rbed = { moved: redo.size, tiles: ch.size };
  },

  /* ---------------- yol ağı ---------------- */
  /* Yolların noktaları düğümdür: aynı yolda komşu noktalar, yolların buluştuğu yerler ve bir kasabanın kapıları bağlıdır */
  net(W) {
    if (W._rnet && W._rnet.n === W.roads.length) return W._rnet;
    const off = [], X = [], Y = [], R = []; W.roads.forEach((r, ri) => { off.push(X.length); for (const p of r.pts) { X.push(p[0]); Y.push(p[1]); R.push(ri); } });
    const H = new Map(), key = (x, y) => (y >> 6) * 4096 + (x >> 6), J = new Map(), link = (a, b) => { let l = J.get(a); if (!l) J.set(a, l = []); if (!l.includes(b)) l.push(b); };
    for (let i = 0; i < X.length; i++) { const k = key(X[i], Y[i]), a = H.get(k); if (a) a.push(i); else H.set(k, [i]); }
    const near = (x, y, r, skip) => { const best = new Map(); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const q of H.get(((y >> 6) + j) * 4096 + (x >> 6) + i) || []) { if (R[q] === skip) continue; const d = dist(X[q], Y[q], x, y); if (d < r && (!best.has(R[q]) || best.get(R[q])[1] > d)) best.set(R[q], [q, d]); } return [...best.values()]; };
    for (let i = 0; i < X.length; i++) for (const [q] of near(X[i], Y[i], RBED.SNAP, R[i])) { link(i, q); link(q, i); }
    const G_ = new Map(), T_ = new Map();
    for (const t of W.towns) { const ids = []; for (const g of t.gates || []) for (const [q] of near(g.x * TS + 8, g.y * TS + 8, 60, -1)) if (!ids.includes(q)) ids.push(q); G_.set(t, ids); for (const q of ids) T_.set(q, t); }
    return W._rnet = { n: W.roads.length, N: X.length, off, X, Y, R, J, G: G_, T: T_, g: new Float64Array(X.length), from: new Int32Array(X.length), seen: new Uint32Array(X.length), id: 0 };
  },
  /* (ax, ay)'den (bx, by)'ye yolun çizgisinden geçen noktalar; yol yoksa null. town(t, x0, y0, x1, y1): kasabanın içi */
  route(W, ax, ay, bx, by, t0, t1, town) {
    const N = this.net(W); if (!N.N) return null;
    const { X, Y, R, J, g, from, seen } = N, id = ++N.id, heap = new Heap(), goal = new Map(), OFF = RBED.OFF;
    // yola çıkış: kasabadaysa kapılarından, kırdaysa en yakın birkaç yerden
    const doors = (t, x, y, f) => {
      const l = t && N.G.get(t); if (l && l.length) { for (const q of l) f(q, dist(X[q], Y[q], x, y) * 1.2); return; }
      const best = new Map(); for (let i = 0; i < N.N; i++) { const d = dist2(X[i], Y[i], x, y), o = best.get(R[i]); if (!o || o[1] > d) best.set(R[i], [i, d]); }
      for (const [q, d] of [...best.values()].sort((a, b) => a[1] - b[1]).slice(0, 5)) f(q, Math.sqrt(d) * OFF);
    };
    const push = (q, c, f) => { if (seen[q] !== id || c < g[q]) { seen[q] = id; g[q] = c; from[q] = f; heap.push(q, c); } };
    doors(t0, ax, ay, (q, c) => push(q, c, -1)); doors(t1, bx, by, (q, c) => goal.set(q, c));
    let end = -1, best = t0 || t1 ? Infinity : dist(ax, ay, bx, by) * OFF * 0.9, done = new Set();
    while (heap.size) {
      const q = heap.pop(); if (done.has(q)) continue; done.add(q); if (g[q] >= best) break;
      if (goal.has(q) && g[q] + goal.get(q) < best) { best = g[q] + goal.get(q); end = q; }
      for (const o of [q - 1, q + 1]) if (o >= 0 && o < N.N && R[o] === R[q]) push(o, g[q] + dist(X[o], Y[o], X[q], Y[q]), q);
      const l = J.get(q); if (l) for (const o of l) push(o, g[q] + dist(X[o], Y[o], X[q], Y[q]) + 12, q);
      const t = N.T.get(q); if (t) for (const o of N.G.get(t)) if (o !== q) push(o, g[q] + dist(X[o], Y[o], X[q], Y[q]) * 1.35 + 40, q);
    }
    if (end < 0) return t0 || t1 ? null : this.wild(W, ax, ay, bx, by);
    const seq = []; for (let q = end; q >= 0; q = from[q]) seq.push(q); seq.reverse();
    const out = [], a = seq[0], z = seq[seq.length - 1], g0 = t0 && N.G.get(t0)?.length, g1 = t1 && N.G.get(t1)?.length;
    out.push(...(g0 ? town(t0, ax, ay, X[a], Y[a]) : this.wild(W, ax, ay, X[a], Y[a])));
    for (let i = 0; i < seq.length; i++) {
      const q = seq[i], p = seq[i - 1], t = N.T.get(q);
      if (i && t && t === N.T.get(p) && Math.abs(p - q) !== 1 && dist(X[p], Y[p], X[q], Y[q]) > RBED.SNAP * 2) out.push(...town(t, X[p], Y[p], X[q], Y[q]));
      else out.push([X[q], Y[q]]);
    }
    out.push(...(g1 ? town(t1, X[z], Y[z], bx, by) : this.wild(W, X[z], Y[z], bx, by)));
    return out;
  },
  /* yolsuz arazi: kısa ise dümdüz, uzunsa sarp yeri ve suyu dolanır */
  wild(W, ax, ay, bx, by) {
    if (dist(ax, ay, bx, by) < 150 || !W.cost) return [[bx, by]];
    const C = W.cost, cell = (v, m) => clamp((v / TS / CG) | 0, 0, m - 1), p = W.astar(cell(ax, CW), cell(ay, CHH), cell(bx, CW), cell(by, CHH), (n) => { const c = C[n]; return c >= 1e5 ? 30 : c > 20 ? 40 : c; });
    return p && p.length > 2 ? [...World.chaikin([[ax, ay], ...p.slice(1, -1).map(q => [q[0] * TS + 8, q[1] * TS + 8]), [bx, by]], 2).slice(1)] : [[bx, by]];
  },
  /* pts üstünde (x, y)'ye en yakın noktanın sırası (eski kayıtlardaki yolcu ve arabalar yeni yola oturur) */
  nearest(pts, x, y) { let b = 0, bd = 1e18; for (let i = 0; i < pts.length; i++) { const d = dist2(pts[i][0], pts[i][1], x, y); if (d < bd) { bd = d; b = i; } } return b; },
};
