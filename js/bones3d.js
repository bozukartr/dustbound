'use strict';
/* ==========================================================
   FRONTIER'S END — 3B çürüme ve kemikler (js/remains.js aşamaları)
   1 soluk ve 2 çürüyen beden aynı modelin rengi dönmüş hâlidir;
   3 yarı iskelet: kemiklerin üstünde yırtık giysi ya da post kalır;
   4 iskelet: yalnız kemik, bot, kemer ve birkaç parça bez.
   İnsan LIVE_SK kemiklerine oturur, düştüğü duruşu korur.
   ========================================================== */
(() => {
  const { Mesh, M4, C, shade, mixc, MAT, F, RNG, HORSE_SK, FAUNA } = D3, PI = Math.PI;
  const BONE = C('#e6dbbf'), BONE2 = C('#cdbd95'), DARK = C('#241a13'), LEATHER = C('#3b2a1d'), DRY = C('#6b4a33');

  /* renk: ten önce solar, sonra yeşilimsi kahveye döner; bez toza ve lekeye bulanır */
  const hex = (c) => '#' + c.slice(0, 3).map(v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');
  D3.rotLook = (L) => {
    const s = L.rot, m = (c, to, k) => hex(mixc(C(c), C(to), k)), o = Object.assign({}, L);
    o.skin = s === 1 ? m(L.skin, '#b9b5a6', 0.55) : m(L.skin, '#5a5a3c', 0.72); const dirt = s === 1 ? 0.12 : 0.42;
    for (const k of ['coat', 'pants', 'shirt']) o[k] = m(L[k], '#3d3324', dirt); if (L.hair && s === 2) o.hair = m(L.hair, '#3a3226', 0.4);
    return o;
  };
  D3.rotHide = (col, s) => hex(mixc(C(col), C(s === 1 ? '#8c8474' : '#40402a'), s === 1 ? 0.22 : 0.6));

  /* yırtık bez: gövdeyi a0..a1 yayı boyunca saran, alt kenarı düzensiz, iki yüzlü parça */
  function rag(m, y0, y1, rx, rz, a0, a1, col, seed, cx = -0.1) {
    const r = RNG(seed), n = 9, cut = Array.from({ length: n + 1 }, () => r()), F2 = m.st && m.st.flags;
    m.set({ mat: MAT.CLOTH, flags: F.TWOSIDED });
    m.surf(n, 3, (u, v) => { const i = Math.round(u * n), a = a0 + (a1 - a0) * u, y = y1 - (y1 - y0) * v * (0.62 + 0.38 * cut[i]), k = 1 - 0.05 * Math.sin(v * PI) + 0.03 * cut[(i + 3) % n]; return [cx + Math.cos(a) * rx * k, y, Math.sin(a) * rz * k]; }, (p) => shade(col, -0.16 * r()), [cx, (y0 + y1) / 2, 0], false);
    m.set({ flags: F2 || 0 });
  }

  D3.boneMan = (L, st) => {
    const m = new Mesh(7000), old = st >= 4, b = old ? BONE : mixc(BONE, DRY, 0.32), b2 = old ? BONE2 : mixc(BONE2, DRY, 0.4);
    const coat = mixc(C(L.coat || '#5a4a3a'), C(old ? '#6a5a44' : '#35291d'), old ? 0.6 : 0.45), pants = mixc(C(L.pants || '#3a3024'), C(old ? '#5e503c' : '#2c231a'), old ? 0.55 : 0.4);
    const B = (i, mat = MAT.SOLID) => m.set({ bone: i, mat, flags: 0, wind: 0 }), ell = (x, y, z, rx, ry, rz, c, nu = 8, nv = 6) => m.ell(x, y, z, rx, ry, rz, c, { nu, nv }), tube = (p, q, r, t, c, seg = 6) => m.tube(p, q, r, t, c, { seg });
    // leğen, omurga, kaburga kafesi (arkası koyu: aralıkları okunur)
    B(1); for (const s of [-1, 1]) ell(-0.25, 10.05, s * 1.45, 0.75, 1.15, 1.0, b); ell(-0.55, 10.2, 0, 0.75, 0.95, 0.9, b2); ell(0.45, 9.35, 0, 0.35, 0.35, 1.2, b);
    B(2); for (let i = 0; i < 8; i++) ell(-0.95 + 0.1 * Math.sin(i), 10.9 + i * 0.92, 0, 0.52, 0.42, 0.52, i % 2 ? b : b2, 6, 4);
    ell(-0.05, 14.7, 0, 1.35, 2.5, 2.05, DARK, 10, 7);
    [[2.35, 1.15], [2.75, 1.6], [2.95, 1.85], [2.9, 1.85], [2.6, 1.6], [2.0, 1.2]].forEach(([w, d], i) => { const y = 12.2 + i * 0.94, r = 0.29; for (const s of [-1, 1]) { const A = [-0.95, y + 0.45, s * 0.3], P = [-0.75, y + 0.35, s * w * 0.78], Q = [0.55, y + 0.02, s * w], R = [d, y - 0.38, s * 0.62]; tube(A, P, r, r, b, 5); tube(P, Q, r, r, b, 5); tube(Q, R, r, r * 0.85, b, 5); } });
    m.box(1.72, 14.55, 0, 0.2, 1.75, 0.42, b); for (const s of [-1, 1]) { tube([1.3, 17.0, s * 0.45], [-0.1, 17.25, s * 3.8], 0.28, 0.26, b, 5); ell(-1.2, 15.9, s * 2.35, 0.24, 1.25, 0.95, b2); }
    // kafatası
    B(3); tube([-0.55, 17.7, 0], [-0.2, 20.2, 0], 0.46, 0.46, b2, 6); ell(-0.3, 22.7, 0, 2.2, 1.95, 1.85, b, 14, 10); ell(0.95, 21.55, 0, 1.15, 1.35, 1.4, b, 10, 8); m.box(1.15, 20.05, 0, 0.95, 0.34, 0.95, b2);
    for (const s of [-1, 1]) ell(1.88, 22.05, s * 0.74, 0.4, 0.56, 0.52, DARK); ell(2.12, 21.25, 0, 0.2, 0.36, 0.27, DARK, 6, 4); m.box(1.95, 20.72, 0, 0.22, 0.26, 0.74, C('#f2ead4')); m.box(2.02, 20.42, 0, 0.18, 0.09, 0.7, DARK);
    if (!old) { B(3, MAT.HAIR); if (!L.bald) ell(-0.75, 23.2, 0, 1.95, 1.6, 1.8, mixc(C(L.hair || '#3a2618'), C('#4a4030'), 0.4), 10, 6); B(3); ell(0.6, 20.9, 1.1, 0.8, 0.8, 0.35, DRY, 7, 5); }
    // kollar ve bacaklar: iki ince kemikli ön kol ve baldır, mafsallarda topuz
    for (const s of [-1, 1]) {
      const a = s < 0 ? 4 : 6, l = s < 0 ? 8 : 10;
      B(a); ell(-0.1, 16.95, s * 4.05, 0.62, 0.62, 0.62, b); tube([-0.1, 16.9, s * 4.1], [0.25, 13.3, s * 4.45], 0.42, 0.36, b); B(a + 1); ell(0.25, 13.15, s * 4.45, 0.56, 0.5, 0.56, b); tube([0.4, 13.0, s * 4.25], [0.65, 10.2, s * 4.3], 0.27, 0.24, b, 5); tube([0.1, 13.0, s * 4.7], [0.5, 10.2, s * 4.78], 0.25, 0.23, b2, 5);
      ell(0.6, 9.75, s * 4.55, 0.42, 0.5, 0.36, b2); for (const z of [-0.26, 0, 0.26]) tube([0.62, 9.4, s * 4.55 + z], [0.85, 8.25, s * 4.5 + z * 1.25], 0.15, 0.1, b, 4);
      B(l); ell(0, 9.25, s * 1.7, 0.6, 0.6, 0.6, b); tube([0, 9.3, s * 1.75], [0.25, 5.35, s * 1.8], 0.5, 0.46, b); B(l + 1); ell(0.3, 5.15, s * 1.8, 0.7, 0.62, 0.66, b); tube([0.38, 4.95, s * 1.68], [0.12, 1.5, s * 1.75], 0.4, 0.3, b); tube([0.0, 4.9, s * 2.15], [0.0, 1.5, s * 2.15], 0.2, 0.18, b2, 5);
      // bot: deri kemikten uzun yaşar
      const boot = shade(LEATHER, old ? 0.1 : 0); m.cyl(0.05, 1.1, s * 1.85, 0.95, old ? 1.7 : 2.7, boot, { seg: 8, r2: 1.12 }); B(s < 0 ? 12 : 13); ell(0.75, 0.62, s * 1.85, 1.75, 0.68, 0.92, boot, 9, 5);
    }
    // giysiden kalan
    if (!old) {
      B(2); rag(m, 10.4, 17.4, 2.45, 3.35, PI * 0.42, PI * 1.58, coat, 7); B(1); rag(m, 7.4, 10.6, 2.35, 3.2, PI * 0.1, PI * 1.9, pants, 9);
      for (const s of [-1, 1]) { const a = s < 0 ? 4 : 6, l = s < 0 ? 8 : 10; B(a, MAT.CLOTH); tube([-0.1, 17.2, s * 4.05], [0.2, 13.8, s * 4.4], 1.05, 0.92, coat, 7); B(l, MAT.CLOTH); tube([0, 9.2, s * 1.75], [0.2, 5.6, s * 1.8], 1.3, 1.02, pants, 7); if (s > 0) { B(l + 1, MAT.CLOTH); tube([0.25, 5.2, s * 1.8], [0.12, 2.9, s * 1.8], 0.95, 0.8, pants, 7); } }
    } else {
      B(2); rag(m, 11.2, 13.6, 2.3, 3.15, PI * 0.65, PI * 1.5, coat, 5); B(1); rag(m, 8.2, 10.7, 2.2, 3.0, PI * 0.2, PI * 1.35, pants, 3); m.set({ mat: MAT.SOLID }); m.cyl(-0.1, 10.35, 0, 2.25, 0.42, LEATHER, { seg: 12, r2: 2.25, top: false });
      B(6, MAT.CLOTH); tube([-0.1, 17.2, 4.05], [0.08, 15.4, 4.25], 1.0, 0.92, coat, 7); B(8, MAT.CLOTH); tube([0, 9.2, -1.75], [0.1, 7.1, -1.78], 1.2, 1.05, pants, 7);
    }
    if (L.hat && L.hat !== 'none') D3.hatOf(m, B, Object.assign({}, L, { hatCol: hex(mixc(C(L.hatCol || '#5a4030'), C('#5e523e'), old ? 0.45 : 0.3)), faceRig: null, smallFace: false }));
    return m;
  };

  /* dört ayaklının iskeleti. q: sırt ekseni y, göğüs yarıçapı r, yarı genişlik w, sağrı ve omuz x0/x1, ense (nx,ny), kafa (hx,hy), burun boyu mz, kemik kalınlığı t, bacaklar */
  function beast(m, q, st, hide, seed) {
    const old = st >= 4, b = old ? BONE : mixc(BONE, DRY, 0.3), b2 = old ? BONE2 : mixc(BONE2, DRY, 0.4), { y, r, w, x0, x1, t } = q;
    m.set({ bone: 1, mat: MAT.SOLID, flags: 0, wind: 0 });
    const ell = (x, Y, z, rx, ry, rz, c, nu = 8, nv = 5) => m.ell(x, Y, z, rx, ry, rz, c, { nu, nv }), tube = (a, c, u, v, k, seg = 5) => m.tube(a, c, u, v, k, { seg });
    const sp = y + r * 0.62, len = x1 - x0, N = 11;
    for (let i = 0; i <= N; i++) { const x = x0 + len * i / N; ell(x, sp + r * 0.1 * Math.sin(i / N * PI), 0, len / N * 0.5, t * 0.95, t * 0.8, i % 2 ? b : b2, 6, 4); if (i > 1) tube([x, sp + t * 0.5, 0], [x - t * 0.6, sp + t * (q.hump && i > 5 ? 3.4 : 1.9), 0], t * 0.34, t * 0.18, b, 4); }
    ell((x0 + x1) / 2 + len * 0.14, y - r * 0.1, 0, len * 0.34, r * 0.7, w * 0.72, DARK, 10, 6);
    for (let i = 0; i < 8; i++) { const x = x0 + len * (0.33 + i * 0.09), k = 0.82 + 0.22 * Math.sin((i + 1) / 9 * PI); for (const s of [-1, 1]) { const A = [x, sp, s * t * 0.4], P = [x + t * 0.3, y + r * 0.3, s * w * 0.94 * k], Q = [x + t * 0.7, y - r * 0.45, s * w * 0.88 * k], R = [x + t * 1.2, y - r * 0.98 * k, s * t * 0.5]; tube(A, P, t * 0.36, t * 0.36, b, 4); tube(P, Q, t * 0.36, t * 0.34, b, 4); tube(Q, R, t * 0.34, t * 0.24, b, 4); } }
    for (const s of [-1, 1]) { ell(x0 + t * 1.6, y + r * 0.28, s * w * 0.42, t * 2.2, t * 1.5, t * 0.8, b); ell(x1 - t * 0.6, y + r * 0.12, s * w * 0.72, t * 1.15, r * 0.52, t * 0.36, b2); }
    // boyun
    const nk = 5; for (let i = 0; i <= nk; i++) { const u = i / nk; ell(x1 + (q.hx - t - x1) * u, sp + (q.hy - sp) * u - t * 0.7 * Math.sin(u * PI), 0, t * 0.85, t * 0.8, t * 0.72, i % 2 ? b : b2, 6, 4); }
    // bacaklar
    for (const g of q.legs) { tube(g.hip, g.mid, t * 0.78, t * 0.6, b, 6); ell(...g.mid, t * 0.82, t * 0.78, t * 0.78, b, 6, 4); tube(g.mid, g.foot, t * 0.56, t * 0.42, b, 6); ell(g.foot[0] + t * 0.3, g.foot[1], g.foot[2], t * 0.95, t * 0.6, t * 0.7, q.hoof ? DARK : b2, 6, 4); if (!old) { const M = g.mid, f = g.foot; m.set({ mat: MAT.HIDE }); tube([M[0] + (f[0] - M[0]) * 0.35, M[1] + (f[1] - M[1]) * 0.35, M[2] + (f[2] - M[2]) * 0.35], [f[0], f[1] + t * 0.5, f[2]], t * 0.95, t * 0.8, hide, 6); m.set({ mat: MAT.SOLID }); } }
    // kuyruk
    for (let i = 1; i <= 5; i++) ell(x0 - i * t * 1.35, sp - i * i * t * 0.16, 0, t * 0.62, t * (0.55 - i * 0.06), t * (0.5 - i * 0.05), b2, 5, 3);
    // kafatası: kutu, burun, alt çene, göz çukuru, dişler
    const h = q.hd, X = q.hx, Y = q.hy, mz = q.mz, dy = q.drop; ell(X, Y, 0, h * 1.12, h * 0.92, h * 0.86, b, 10, 7); tube([X + h * 0.4, Y - h * 0.1, 0], [X + mz, Y - dy, 0], h * 0.72, h * 0.42, b, 7); tube([X + h * 0.1, Y - h * 0.85, 0], [X + mz * 0.94, Y - dy - h * 0.62, 0], h * 0.3, h * 0.2, b2, 6);
    for (const s of [-1, 1]) ell(X + h * 0.72, Y + h * 0.12, s * h * 0.66, h * 0.36, h * 0.36, h * 0.26, DARK, 7, 5); ell(X + mz * 1.0, Y - dy + h * 0.12, 0, h * 0.22, h * 0.2, h * 0.24, DARK, 6, 4); m.box(X + mz * 0.7, Y - dy * 0.82 - h * 0.42, 0, mz * 0.26, h * 0.1, h * 0.3, C('#f2ead4'));
    if (q.fang) for (const s of [-1, 1]) tube([X + mz * 0.88, Y - dy - h * 0.2, s * h * 0.26], [X + mz * 0.9, Y - dy - h * 0.72, s * h * 0.26], h * 0.11, h * 0.02, C('#f4eedc'), 4);
    if (q.tusk) for (const s of [-1, 1]) tube([X + mz * 0.85, Y - dy - h * 0.4, s * h * 0.4], [X + mz * 1.02, Y - dy + h * 0.35, s * h * 0.66], h * 0.15, h * 0.03, C('#f4eedc'), 5);
    if (q.horns) for (const s of [-1, 1]) { const H = C('#4a3a2c'), a = [X - h * 0.1, Y + h * 0.6, s * h * 0.7], c = [X - h * 0.1, Y + h * 0.85, s * h * (1.4 + q.horns)], e = [X + h * 0.35, Y + h * (1.5 + q.horns * 0.4), s * h * (1.7 + q.horns)]; tube(a, c, h * 0.3, h * 0.22, H, 6); tube(c, e, h * 0.22, h * 0.03, H, 6); }
    // posttan kalan: sırtın ve sağrının üstünde yırtık parça
    if (!old) {
      const R = RNG(seed), n = 8, cut = Array.from({ length: 20 }, () => R()); m.set({ mat: MAT.HIDE, flags: F.TWOSIDED });
      for (const [u0, u1, a0, a1] of [[-0.03, 0.44, -0.12, 0.62], [0.55, 1.02, 0.3, 0.98]]) m.surf(n, 4, (u, v) => { const i = Math.round(u * n), k = u0 + (u1 - u0) * u, a = (a0 + (a1 - a0) * (v * (0.7 + 0.3 * cut[i]))) * PI, s = 1.06 + 0.06 * cut[(i + Math.round(v * 4)) % 20]; return [x0 + len * k, y + Math.sin(a) * r * s + r * 0.06, Math.cos(a) * w * s]; }, () => shade(hide, -0.2 * R()), [(x0 + x1) / 2, y, 0], false);
      m.set({ mat: MAT.SOLID, flags: 0 });
    }
  }
  /* ölü hayvanın kemikleri: canlısının ölçüsünde ve aynı kökte, yana yatmış çizilir */
  D3.carcassBones = (d, type, male, st, sk, hideCol) => {
    const m = new Mesh(9000), hide = mixc(C(hideCol || d.col), C(st >= 4 ? '#6e6350' : '#2f2519'), 0.5), { forms, antlers, kit } = FAUNA, old = st >= 4, b = old ? BONE : mixc(BONE, DRY, 0.3);
    if (sk === HORSE_SK) { beast(m, { y: 21, r: 5.3, w: 4.2, x0: -11.4, x1: 8.4, hx: 14.8, hy: 31, mz: 6.6, drop: 3.6, hd: 1.75, t: 0.72, hoof: 1, legs: [[6.6, 18.4, 9.2, 0.6], [-7.6, 19, 9.6, -0.9]].flatMap(([x, y, k, dx], i) => [-1, 1].map(s => ({ hip: [x, y, s * 2.7], mid: [x + dx, k, s * 2.7], foot: [x + dx * 0.4, 0.9, s * 2.7] }))) }, st, hide, 11); return m; }
    m.push(M4.scale(sk.s, sk.s, sk.s));
    if (sk.k === 'snake') { m.set({ bone: 1, mat: MAT.SOLID, flags: 0 }); for (let i = 0; i < 22; i++) { const x = (i - 11) * 0.56, z = Math.sin(i * 0.55) * 0.9; m.ell(x, 0.3, z, 0.27, 0.17, 0.17, b, { nu: 6, nv: 4 }); if (i > 1 && i < 20) for (const s of [-1, 1]) m.tube([x, 0.3, z], [x - 0.12, 0.12, z + s * 0.46], 0.06, 0.03, b, { seg: 4 }); } m.ell(6.2, 0.36, Math.sin(11 * 0.55) * 0.9, 0.6, 0.26, 0.36, b, { nu: 8, nv: 5 }); m.pop(); return m; }
    const [y, r, w, , , hx, hy, th] = forms[sk.k], k = sk.k;
    if (sk.legs.length === 2) {   // kuş: göğüs kemiği, kanatlar, gaga, birkaç tüy
      const { ell, tube, B } = kit(m); B(1); ell(0, y, 0, r * 0.62, r * 0.4, w * 0.5, old ? DARK : hide); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) tube([-1.4 + i * 0.7, y + r * 0.35, 0], [-1.1 + i * 0.7, y - r * 0.3, s * w * 0.62], 0.17, 0.12, b, 4); tube([-2.4, y + r * 0.3, 0], [2.3, y + r * 0.4, 0], 0.3, 0.28, b); tube([2.3, y + r * 0.4, 0], [hx, hy, 0], 0.24, 0.2, b); ell(hx + 0.1, hy, 0, 0.78, 0.68, 0.62, b); tube([hx + 0.6, hy - 0.05, 0], [hx + 1.7, hy - 0.3, 0], 0.32, 0.03, C('#8a7440'), 5); for (const s of [-1, 1]) { ell(hx + 0.45, hy + 0.15, s * 0.5, 0.2, 0.2, 0.14, DARK); tube([1.2, y + 0.5, s * w * 0.6], [-1.6, y + 0.1, s * w * 1.35], 0.2, 0.14, b); if (!old) tube([-1.0, y + 0.1, s * w * 1.2], [-3.2, y - 0.5, s * w * 1.7], 0.42, 0.05, hide, 4); }
      for (const g of sk.legs) { tube(g.hip, g.mid, 0.24, 0.18, b); tube(g.mid, g.foot, 0.17, 0.13, C('#a08a50')); } m.pop(); return m;
    }
    if (k === 'gator') { beast(m, { y, r: r * 0.95, w, x0: -2.4, x1: 2.4, hx, hy, mz: 2.3, drop: 0.12, hd: 0.55, t: 0.2, legs: sk.legs, fang: 1 }, st, hide, 5); m.set({ mat: MAT.SOLID, flags: 0 }); for (let i = 1; i < 9; i++) m.ell(-2.4 - i * 0.55, y - 0.05 * i, 0, 0.26, 0.2 - i * 0.012, 0.18 - i * 0.014, b, { nu: 6, nv: 4 }); m.pop(); return m; }
    const can = ['wolf', 'coyote', 'fox', 'cougar', 'bear'].includes(k), bov = k === 'cow' || k === 'bison', deer = !!d.antler || k === 'pronghorn';
    beast(m, { y, r, w, x0: k === 'rabbit' ? -3.2 : -4.0, x1: k === 'rabbit' ? 2.0 : 2.95, hx, hy, mz: bov ? 2.2 : deer ? 1.95 : k === 'boar' ? 2.1 : k === 'bear' ? 1.7 : k === 'cougar' ? 1.15 : k === 'rabbit' ? 0.9 : 1.6, drop: bov ? 1.35 : deer ? 0.85 : 0.5, hd: bov ? 0.95 : k === 'bear' ? 0.95 : k === 'rabbit' ? 0.68 : 0.72, t: Math.max(0.24, th * 0.62), legs: sk.legs, hoof: deer || bov || k === 'boar', hump: k === 'bison', fang: can, tusk: k === 'boar', horns: bov && (male || k === 'bison') ? (k === 'bison' ? 0.1 : 0.7) : 0 }, st, hide, 3);
    if (deer && male) for (const s of [-1, 1]) { m.set({ bone: 1, mat: MAT.SOLID, flags: 0 }); antlers(m, k, d, hx, hy, s); }
    m.pop(); return m;
  };

  /* akbaba: uçarken geniş kanatlı siluet (js/fauna3d.js uçuş iskeleti), yerde kambur, çıplak kızıl başlı */
  D3.vultMesh = (perch) => {
    const m = new Mesh(1600), blk = C('#241d1a'), brn = C('#3a2e27'), red = C('#a8423a'), pale = C('#cfc3a8'); if (!perch) {
      m.set({ bone: 0, mat: MAT.SOLID, flags: 0 }); m.ell(0, 0, 0, 2.1, 0.62, 0.72, blk, { nu: 8, nv: 5 }); m.ell(2.0, 0.05, 0, 0.45, 0.36, 0.34, red, { nu: 6, nv: 4 }); m.tube([2.3, 0.02, 0], [2.8, -0.12, 0], 0.14, 0.02, pale, { seg: 4 }); m.tube([-1.4, 0, 0], [-3.1, 0, 0], 0.34, 0.8, blk, { seg: 5 });
      for (const s of [-1, 1]) { m.set({ bone: s < 0 ? 1 : 2, flags: F.TWOSIDED }); m.quad([-1.3, 0, 0], [1.05, 0, 0], [0.95, 0, 2.33 * s], [-1.45, 0, 2.33 * s], brn, [0, 1, 0]); m.set({ bone: s < 0 ? 3 : 4, flags: F.TWOSIDED }); m.quad([-1.45, 0, 2.3 * s], [0.95, 0, 2.3 * s], [0.35, 0.1, 5.3 * s], [-1.5, 0.05, 4.9 * s], blk, [0, 1, 0]); for (let k = 0; k < 4; k++) m.tri([0.3 - k * 0.5, 0.08, 4.9 * s], [-0.05 - k * 0.5, 0.08, 4.9 * s], [0.2 - k * 0.62, 0.14, 6.6 * s], [0, 1, 0], [0, 1, 0], [0, 1, 0], blk, blk, blk); }
      return m;
    }
    m.set({ bone: 0, mat: MAT.SOLID, flags: 0 }); m.ell(-0.3, 3.5, 0, 2.3, 1.55, 1.45, blk, { nu: 10, nv: 7 }); for (const s of [-1, 1]) { m.ell(-0.6, 3.7, s * 1.15, 2.3, 1.25, 0.42, brn, { nu: 8, nv: 6 }); m.tube([0.1, 2.4, s * 0.5], [0.2, 0.2, s * 0.6], 0.24, 0.18, pale, { seg: 5 }); m.tube([0.2, 0.15, s * 0.6], [0.95, 0.12, s * 0.7], 0.16, 0.08, pale, { seg: 4 }); }
    m.tube([-2.0, 3.2, 0], [-4.0, 2.3, 0], 0.7, 0.55, blk, { seg: 6 }); m.ell(1.35, 4.3, 0, 0.85, 0.75, 0.95, C('#5a4c42'), { nu: 8, nv: 5 }); m.set({ bone: 1 }); m.tube([1.5, 4.5, 0], [2.5, 5.0, 0], 0.4, 0.3, red, { seg: 6 }); m.ell(2.75, 5.1, 0, 0.55, 0.45, 0.42, red, { nu: 7, nv: 5 }); m.tube([3.1, 5.05, 0], [3.75, 4.7, 0], 0.2, 0.03, pale, { seg: 5 }); return m;
  };
  D3.VULT_SK = { n: 2, par: [-1, 0], piv: [[0, 0, 0], [1.4, 4.4, 0]] };
})();
