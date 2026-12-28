'use strict';
/* ==========================================================
   FRONTIER'S END — filmin doğa katmanı (js/film3d.js)
   Sinematikte yakından bakılan ağaçlar, çalılar, kayalar ve kaktüsler daha ayrıntılı kurulur; kameranın çevresinde rüzgârda
   dalgalanan çimen ve çakıl akar; oyuncuların şapkaları gerçek kalıbıyla çizilir. N.on kapalıyken (oyun) hiçbiri devrede
   değildir: oyunun modelleri olduğu gibi kurulur.
   ========================================================== */
(() => {
  if (typeof D3 === 'undefined' || !D3.film) return;
  const TR = D3.film;
  const { P3, C, MAT, F, V3, M4, noise3, RNG } = D3, TAU2 = Math.PI * 2, base = { oak: P3.oak, pine: P3.pine, bush: P3.bush, rock: P3.rock, tuft: P3.tuft };
  const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], nrm = V3.norm;
  const N = TR.nature = { on: false, seen: false, lod: null, near: 340, mid: 800, far: 1600 };
  const lodAt = (x, z) => { let d = 1e9; for (const p of N.lod || [[TR.eye[0], TR.eye[2]]]) d = Math.min(d, Math.hypot(p[0] - x, p[1] - z)); return d < N.near ? 2 : d < N.mid ? 1 : d < N.far ? 0 : -1; };
  /* yaprak kümesi: elipsoidin yüzeyine dağılmış küçük eşkenar yapraklar; yüzey yönü taçtan dışa (yumuşak ışık) */
  function leaves(m, cx, cy, cz, rx, ry, rz, cols, rng, lod, o = {}) {
    const area = 4.19 * (rx * ry + ry * rz + rx * rz), dens = [0.05, 0.17, 0.55][lod] * (o.dens || 1), sz = [4.6, 2.9, 1.62][lod] * (o.size || 1), n = Math.min(4000, Math.round(area * dens)), others = o.others, me = o.me, fl = F.TWOSIDED;
    for (let i = 0; i < n; i++) {
      const u = rng() * 2 - 1, a = rng() * TAU2, s = Math.sqrt(1 - u * u), d = [Math.cos(a) * s, u, Math.sin(a) * s];
      const lump = 0.84 + 0.42 * (noise3(d[0] * 2.1 + cx * 0.37, d[1] * 2.1 + cy, d[2] * 2.1 + cz * 0.37) - 0.5) + rng() * 0.26, p = [cx + d[0] * rx * lump, cy + d[1] * ry * lump, cz + d[2] * rz * lump];
      if (others) { let hid = false; for (const q of others) if (q !== me) { const e = ((p[0] - q[0]) / q[3]) ** 2 + ((p[1] - q[1]) / q[4]) ** 2 + ((p[2] - q[2]) / q[3]) ** 2; if (e < 0.5) { hid = true; break; } } if (hid) continue; }
      const nn = nrm([d[0] / rx * ry + (rng() - 0.5) * 0.7, d[1] + 0.18 + (rng() - 0.5) * 0.5, d[2] / rz * ry + (rng() - 0.5) * 0.7]);
      const t = nrm([rng() - 0.5, (rng() - 0.65) * 0.9, rng() - 0.5]), b = nrm(V3.cross(nn, t)), t2 = V3.cross(b, nn), L = sz * (0.65 + rng() * 0.75), W = L * (o.wide || 0.46);
      const k = rng(), c0 = mix3(cols[0], cols[k > 0.6 ? 2 : 1], Math.max(0, Math.min(1, 0.45 + d[1] * 0.45 + (rng() - 0.5) * 0.5))), c = k > 0.965 ? mix3(c0, [0.72, 0.62, 0.24], 0.45) : mul(c0, 0.86 + rng() * 0.3);
      const A = [p[0] - t2[0] * L * 0.5, p[1] - t2[1] * L * 0.5, p[2] - t2[2] * L * 0.5], B = [p[0] + b[0] * W * 0.5, p[1] + b[1] * W * 0.5 - W * 0.12, p[2] + b[2] * W * 0.5], D = [p[0] - b[0] * W * 0.5, p[1] - b[1] * W * 0.5 - W * 0.12, p[2] - b[2] * W * 0.5], T = [p[0] + t2[0] * L * 0.55, p[1] + t2[1] * L * 0.55, p[2] + t2[2] * L * 0.55];
      m.set({ flags: fl | (i % 2 ? F.NOSHADOW : 0) }); m.tri(A, B, T, nn, nn, nn, c); m.tri(A, T, D, nn, nn, nn, c);
    }
  }
  const limb = (m, a, b, r1, r2, col, rng, seg = 6, bow = 0.08) => { // kıvrık dal: üç parça
    const L = V3.len(V3.sub(b, a)), j = () => (rng() - 0.5) * L * bow * 2; let p = a, r = r1; for (let i = 1; i <= 3; i++) { const k = i / 3, q = i === 3 ? b : [a[0] + (b[0] - a[0]) * k + j(), a[1] + (b[1] - a[1]) * k + j() * 0.6 + Math.sin(k * 3.14) * L * bow * 0.6, a[2] + (b[2] - a[2]) * k + j()], r3 = r1 + (r2 - r1) * k; m.tube(p, q, r, r3, col, { seg, caps: false }); p = q; r = r3; }
  };
  P3.oak = (m, x, y, z, s, rng, pal, form = 'oak') => {
    N.seen = true; const lod = N.on ? lodAt(x, z) : -1; if (lod < 0) return base.oak(m, x, y, z, s, rng, pal, form);
    const birch = form === 'birch', slender = birch || form === 'poplar', fruit = form === 'apple', tr = C(birch ? '#cfc8b4' : slender ? '#7a6c52' : '#54412f');
    const h = 39 * s, w = (slender ? 0.57 : fruit ? 0.82 : 1.15) * (0.82 + 0.24 * s), r = (slender ? 1.14 : 1.65) * (0.69 + 0.36 * s), bend = (rng() - 0.5) * w * 5, cols = (pal || [C('#314d22'), C('#3f6129'), C('#557a35')]).map(c => mix3(c, [c[1] * 0.92, c[1] * 0.95, c[1] * 0.45], 0.25));
    m.set({ mat: MAT.SOLID, wind: 0, flags: 0, bone: 0 }); const seg = lod === 2 ? 10 : 6, bark = (p) => mul(tr, 0.78 + 0.42 * noise3(p[0] * 1.7, p[1] * 0.45, p[2] * 1.7)), top = [x + bend, y + h * 0.66, z], q1 = [x + bend * 0.2 + (rng() - 0.5) * 2 * w, y + h * 0.3, z + (rng() - 0.5) * 2 * w];
    m.tube([x, y - 2, z], [x, y + 2.4, z], r * 1.75, r * 1.12, bark, { seg, caps: false }); m.tube([x, y + 2.4, z], q1, r * 1.12, r * 0.86, bark, { seg, caps: false }); m.tube(q1, top, r * 0.86, r * 0.42, bark, { seg, caps: false });
    if (birch && lod === 2) for (let i = 1; i < 13; i++) { const t = 0.035 + i * 0.045 + rng() * 0.02, rad = r * (1.05 - t * 0.75) + 0.05, a = rng() * 6; m.tube([x + (q1[0] - x) * Math.min(1, t / 0.3), y + h * t, z + (q1[2] - z) * Math.min(1, t / 0.3)], [x + (q1[0] - x) * Math.min(1, t / 0.3) + Math.cos(a) * 0.1, y + h * t + 0.3, z + (q1[2] - z) * Math.min(1, t / 0.3)], rad, rad, C('#5d5145'), { seg: 6, caps: false }); }
    const n = slender ? 7 : 9, cy = y + h * (slender ? 0.62 : 0.70), B = [];
    for (let i = 0; i < n; i++) { const a = i * 2.4 + rng() * 0.55, dist = w * (6 + rng() * 6.5), bx = x + bend + Math.cos(a) * dist, bz = z + Math.sin(a) * dist, by = cy + (slender ? i * 0.055 - 0.18 : rng() * 0.26 - 0.17) * h, rr = (5.4 + rng() * 3.4) * w; B.push([bx, by, bz, rr, h * (slender ? 0.17 : 0.125 + rng() * 0.04)]); }
    B.push([x + bend, cy + h * 0.03, z, 10.5 * w, h * (slender ? 0.33 : 0.235)], [x + bend - w, y + h * 0.88, z - w, 6.4 * w, h * 0.115]);
    for (let i = 0; i < n; i++) { const b = B[i]; m.set({ mat: MAT.SOLID, wind: 0, flags: 0 }); const k = 0.30 + (i % 4) * 0.09, f = [q1[0] + (top[0] - q1[0]) * Math.max(0, (k - 0.3) / 0.36), y + h * k, q1[2] + (top[2] - q1[2]) * Math.max(0, (k - 0.3) / 0.36)]; if (lod) limb(m, f, [b[0], b[1], b[2]], r * 0.42, 0.22, tr, rng, lod === 2 ? 5 : 3, 0.09); if (lod === 2) for (let q = 0; q < 2; q++) { const a = rng() * 6.28; limb(m, V3.add(mul(f, 0.45), mul(b, 0.55)), [b[0] + Math.cos(a) * b[3] * 0.8, b[1] + (rng() - 0.2) * b[4], b[2] + Math.sin(a) * b[3] * 0.8], r * 0.2, 0.1, tr, rng, 3, 0.1); } }
    const wind = { mat: MAT.FOLIAGE, wind: 0.7, windBase: y + h * 0.35, windH: h * 0.65, flags: F.TWOSIDED };
    for (const b of B) { m.set(wind); const k = 0.66; m.ell(b[0], b[1], b[2], b[3] * k, b[4] * k, b[3] * k, mul(cols[0], 0.55), { nu: 8, nv: 5, amp: 0.2, fr: 2.4, seed: b[0] }); leaves(m, ...b.slice(0, 4), b[4], b[3], cols, rng, lod, { others: B, me: b }); if (fruit) { m.set({ flags: F.NOSHADOW }); for (let i = 0; i < 4; i++) { const a = rng() * 6.28; m.ell(b[0] + Math.cos(a) * b[3] * 0.95, b[1] - rng() * b[4] * 0.7, b[2] + Math.sin(a) * b[3] * 0.95, 0.75, 0.8, 0.75, C('#b03e2c'), { nu: 6, nv: 4 }); } } }
    m.set({ wind: 0, flags: 0 });
  };
  /* iğne yapraklı: katman katman sarkan dallar; her dal iki yanı iğneli bir tüy */
  P3.pine = (m, x, y, z, s, rng, snowy, form = 'pine') => {
    N.seen = true; const lod = N.on ? lodAt(x, z) : -1; if (lod < 0 || form === 'cypress') return base.pine(m, x, y, z, s, rng, snowy, form);
    const giant = form === 'sequoia', fir = form === 'fir', h = 46 * s, r = giant ? 5.4 : 1.3 + 0.4 * s, bs = giant ? 0.42 : fir ? 0.10 : 0.20 + rng() * 0.14, width = (giant ? 19 : fir ? 14 : 12.5) * (0.79 + 0.14 * s), tr = C(giant ? '#80442c' : '#4e3a2a');
    const bark = (p) => mul(tr, 0.72 + 0.5 * noise3(p[0] * 1.5, p[1] * 0.3, p[2] * 1.5)); m.set({ mat: MAT.SOLID, wind: 0, flags: 0, bone: 0 }); const seg = lod === 2 ? (giant ? 16 : 9) : 6;
    m.tube([x, y - 2, z], [x, y + 2.5, z], r * 1.6, r * 1.08, bark, { seg, caps: false }); m.tube([x, y + 2.5, z], [x + (rng() - 0.5) * r, y + h * 0.5, z], r * 1.08, r * 0.62, bark, { seg, caps: false }); m.tube([x, y + h * 0.5, z], [x, y + h * 0.99, z], r * 0.62, r * 0.05, bark, { seg: Math.min(seg, 6), caps: false });
    if (giant) for (let i = 0; i < 7; i++) { const a = i * 0.9 + rng() * 0.3; m.tube([x + 8.5 * Math.cos(a), y - 3, z + 8.5 * Math.sin(a)], [x + Math.cos(a) * 2.2, y + 24 + rng() * 12, z + Math.sin(a) * 2.2], 2.6, 0.9, bark, { seg: 7, caps: false }); }
    if (lod) for (let i = 0; i < (giant ? 5 : 8); i++) { const a = rng() * 6.28, hh = y + h * (0.06 + rng() * Math.max(0.05, bs - 0.04)); m.tube([x, hh, z], [x + Math.cos(a) * (r + 2 + rng() * 5), hh + (rng() - 0.6) * 3, z + Math.sin(a) * (r + 2 + rng() * 5)], 0.28, 0.06, tr, { seg: 3, caps: false }); }
    const dark = C(fir ? '#22392f' : '#24391f'), mid = C(fir ? '#36584a' : '#38552c'), lt = C(fir ? '#5f8272' : '#5c7a3c'), snw = [0.93, 0.95, 1.0];
    const tiers = Math.round((giant ? 15 : fir ? 15 : 12) * (lod === 2 ? 1.25 : lod === 1 ? 0.85 : 0.55)), per = [6, 10, 17][lod], seg2 = [2, 4, 11][lod];
    m.set({ mat: MAT.FOLIAGE, wind: 0.36, windBase: y + bs * h, windH: (1 - bs) * h, flags: F.TWOSIDED });
    m.surf(8, 2, (u, v) => { const a = u * TAU2, q = width * 0.20 * (1 - v); return [x + Math.cos(a) * q, y + h * (bs + 0.04 + (0.93 - bs) * v), z + Math.sin(a) * q]; }, () => mul(dark, 0.6), [x, y, z]);
    for (let t = 0; t < tiers; t++) {
      const k = t / (tiers - 1), hh = y + h * (bs + (0.985 - bs) * k), R0 = width * (1 - 0.90 * k ** 1.05) * (0.86 + rng() * 0.24), dr = 0.34 - k * 0.72, cnt = Math.max(4, Math.round(per * (1 - 0.45 * k))), ph = rng() * 6;
      for (let i = 0; i < cnt; i++) {
        const a = ph + i / cnt * TAU2 + (rng() - 0.5) * 0.35, R = R0 * (0.72 + rng() * 0.42), ca = Math.cos(a), sa = Math.sin(a), y0 = hh + (rng() - 0.5) * h * 0.035, side = [-sa, 0, ca], wd = R * (0.24 + rng() * 0.08);
        const P = (u) => [x + ca * R * u, y0 - dr * R * (u * 0.55 + u * u * 0.55) + Math.max(0, u - 0.8) * R * 0.18, z + sa * R * u], sh = i % 2 ? F.NOSHADOW : 0;
        for (let q = 0; q < seg2; q++) {   // iki yanda öne eğik iğne tutamları
          const u0 = 0.16 + q / seg2 * 0.80, u1 = u0 + 0.98 / seg2, p0 = P(u0), p1 = P(Math.min(1.04, u0 + (lod === 2 ? 0.62 : 1) / seg2)), wq = wd * (1 - 0.55 * (q / seg2)) * (0.8 + rng() * 0.4), c = mix3(dark, rng() > 0.45 ? lt : mid, 0.35 + 0.55 * u0), cT = mix3(c, lt, 0.4), n0 = nrm([ca * 0.55, 0.85, sa * 0.55]);
          for (const d of [-1, 1]) { const fw = lod === 2 ? wq * 0.62 : wq * 0.2, tip = [p1[0] + side[0] * wq * d + ca * fw, p1[1] - wq * 0.30 - rng() * 0.8, p1[2] + side[2] * wq * d + sa * fw], nn = nrm([n0[0] + side[0] * d * 0.45, n0[1], n0[2] + side[2] * d * 0.45]), sn = snowy && rng() > 0.25; m.set({ flags: F.TWOSIDED | sh }); m.tri(p0, p1, tip, nn, nn, nn, sn ? mix3(c, snw, 0.72) : c, sn ? snw : cT, sn ? mix3(cT, snw, 0.4) : cT); }
        }
      }
    }
    m.set({ wind: 0, flags: 0 });
  };
  P3.bush = (m, x, y, z, s, rng, cols) => {
    N.seen = true; const lod = N.on ? lodAt(x, z) : -1; if (lod < 0) return base.bush(m, x, y, z, s, rng, cols);
    cols = (cols || (rng() > 0.5 ? [C('#3a5a26'), C('#4a6e30'), C('#5e8440')] : [C('#40562a'), C('#506a34'), C('#688246')])).map(c => mix3(c, [c[1] * 0.95, c[1] * 0.93, c[1] * 0.5], 0.3)); const n = 4 + Math.floor(rng() * 3), B = [];
    for (let i = 0; i < n; i++) { const a = rng() * 6.28, r = rng() * 4.4 * s, rr = (2.9 + rng() * 2.4) * s; B.push([x + Math.cos(a) * r, y + rr * 0.72, z + Math.sin(a) * r, rr, rr * 0.85]); }
    m.set({ mat: MAT.SOLID, wind: 0, flags: F.NOSHADOW, bone: 0 }); if (lod) for (const b of B) limb(m, [x + (b[0] - x) * 0.2, y - 0.4, z + (b[2] - z) * 0.2], [b[0], b[1] + b[4] * 0.5, b[2]], 0.34, 0.1, C('#4c3c2c'), rng, 3, 0.12);
    const w = { mat: MAT.FOLIAGE, wind: 0.5, windBase: y, windH: 10 * s, flags: F.TWOSIDED, bone: 0 }; for (const b of B) { m.set(w); m.ell(b[0], b[1], b[2], b[3] * 0.62, b[4] * 0.62, b[3] * 0.62, mul(cols[0], 0.5), { nu: 7, nv: 4, amp: 0.18, seed: b[0], ymin: -0.6 }); leaves(m, b[0], b[1], b[2], b[3], b[4], b[3], cols, rng, lod, { others: B, me: b, size: 0.72, dens: 1.7, wide: 0.42 }); } m.set({ wind: 0, flags: 0 });
  };
  P3.rock = (m, x, y, z, r, rng, col) => {
    N.seen = true; if (!N.on) return base.rock(m, x, y, z, r, rng, col);
    const c1 = C(col || '#77706a'), c2 = mix3(c1, [0.66, 0.62, 0.55], 0.35), sd = rng() * 60, big = r > 3, nu = big ? 22 : 9, nv = big ? 14 : 6, rz = r * (0.8 + rng() * 0.3), cut = Array.from({ length: 9 }, () => { const u = rng() * 1.7 - 0.7, a = rng() * 6.28, q = Math.sqrt(Math.max(0, 1 - u * u)); return [Math.cos(a) * q, u, Math.sin(a) * q, 0.68 + rng() * 0.26]; });
    m.set({ mat: MAT.STONE, wind: 0, flags: 0, bone: 0 });
    const P = (u, v) => { const th = u * TAU2, yy = -0.55 + 1.55 * v, sv = Math.sqrt(Math.max(0, 1 - Math.min(1, yy * yy))), d = [Math.cos(th) * sv, yy, Math.sin(th) * sv]; let q = 1 + (noise3(d[0] * 1.6 + sd, d[1] * 1.6, d[2] * 1.6 - sd) - 0.5) * 0.36; for (const c of cut) { const k = d[0] * c[0] + d[1] * c[1] + d[2] * c[2]; if (k * q > c[3]) q = c[3] / k; } q += (noise3(d[0] * 5.1 + sd, d[1] * 5.1, d[2] * 5.1) - 0.5) * 0.07; return [x + d[0] * r * q, y + r * 0.2 + d[1] * r * 0.78 * q, z + d[2] * rz * q]; };
    m.surf(nu, nv, P, (p, n) => mul(mix3(c1, c2, Math.max(0, Math.min(1, n[1] * 0.9 + (noise3(p[0] * 0.4, p[1] * 0.4, p[2] * 0.4) - 0.5)))), 0.80 + 0.34 * noise3(p[0] * 1.3, p[1] * 1.3, p[2] * 1.3)), [x, y + r * 0.2, z]);
  };
  P3.tuft = (m, x, y, z, rng, cols, hgt = 3.2) => {
    N.seen = true; if (!N.on) return base.tuft(m, x, y, z, rng, cols, hgt); const lod = lodAt(x, z); if (lod < 1) return base.tuft(m, x, y, z, rng, cols, hgt);
    m.set({ mat: 60, wind: 0, flags: F.TWOSIDED | F.NOSHADOW, bone: 0 }); const n = (lod === 2 ? 34 : 14) * (hgt > 5 ? 1.2 : 1);
    for (let i = 0; i < n; i++) blade(m, x + (rng() - 0.5) * 7 * Math.sqrt(rng()), y - 0.2, z + (rng() - 0.5) * 7 * Math.sqrt(rng()), hgt * (0.7 + rng() * 0.8), 0.22 + rng() * 0.16, rng, mul(cols[Math.floor(rng() * cols.length)], 0.8 + rng() * 0.35), 1);
    m.set({ wind: 0, flags: 0 });
  };
  /* kaktüs: oyunun silindiri yerine oluklu, kubbeli gövde ve kıvrılan kollar */
  const MP = D3.Mesh.prototype, cyl0 = MP.cyl, tube0 = MP.tube; const cact = (m, c) => m.st.mat === MAT.FOLIAGE && !m.st.wind && !m.st.flags && !Array.isArray(c[0]) && typeof c !== 'function' && c[1] > c[0] && c[1] < 0.5 && ((N.seen = true), N.on);
  const rib = (m, path, r, c) => { const nu = 26, nv = path.length + 5, L = path.length - 1, at = (v) => { const k = Math.min(1, v / 0.86) * L, i = Math.min(L - 1, Math.floor(k)), f = k - i; return path[i].map((q, j) => q + (path[i + 1][j] - q) * f); }, dome = (v) => v < 0.86 ? 1 : Math.sqrt(Math.max(0, 1 - ((v - 0.86) / 0.14) ** 2)); m.surf(nu, nv * 2, (u, v) => { const p = at(v), q = at(Math.min(1, v + 0.03)), ax = nrm([q[0] - p[0] || 0, q[1] - p[1] || 1e-3, q[2] - p[2] || 0]), e1 = nrm(V3.cross(ax, [0.02, 0.01, 1])), e2 = V3.cross(ax, e1), a = u * TAU2, R = r * dome(v) * (0.90 + 0.13 * Math.cos(a * 9)) * (0.94 + 0.12 * Math.sin(v * 7 + p[0])), up = v > 0.86 ? (v - 0.86) / 0.14 * r * 0.9 : 0; return [p[0] + (e1[0] * Math.cos(a) + e2[0] * Math.sin(a)) * R + ax[0] * up, p[1] + (e1[1] * Math.cos(a) + e2[1] * Math.sin(a)) * R + ax[1] * up, p[2] + (e1[2] * Math.cos(a) + e2[2] * Math.sin(a)) * R + ax[2] * up]; }, (p, n) => mul(mix3(c, [0.42, 0.46, 0.27], 0.45), 0.72 + 0.4 * noise3(p[0] * 0.8, p[1] * 0.5, p[2] * 0.8)), [path[0][0], path[0][1] - 1, path[0][2]]); };
  MP.cyl = function (x, y, z, r, h, c, o) { if (cact(this, c) && r > 2 && r < 3) { rib(this, [[x, y - 1, z], [x + 0.2, y + h * 0.5, z], [x, y + h, z]], r * 0.95, c); return; } return cyl0.call(this, x, y, z, r, h, c, o); };
  MP.tube = function (a, b, r1, r2, c, o) { if (cact(this, c) && r1 > 1 && r1 < 2.4 && Math.abs(r1 - r2) < 0.6) { rib(this, [a, V3.lerp(a, b, 0.5), b], r1 * 0.95, c); return; } return tube0.call(this, a, b, r1, r2, c, o); };
  const arch0 = P3.arch; P3.arch = (m, x, y, z, rng) => {
    if (!N.on) return arch0(m, x, y, z, rng); const c1 = C('#a8553a'), c2 = C('#c47a55'), sd = rng() * 40, W2 = 38, H2 = 52; m.set({ mat: MAT.STONE, wind: 0, flags: 0, bone: 0 });
    m.surf(26, 46, (u, v) => { const a = (v * 1.10 - 0.05) * Math.PI, cx = -Math.cos(a) * W2, cy = Math.sin(a) * H2, th = u * TAU2, foot2 = Math.pow(Math.abs(Math.cos(a)), 3), q0 = 5.6 + foot2 * 6.5 + (noise3(v * 7 + sd, u * 2, 1) - 0.5) * 4.6, d = [Math.cos(a) * -Math.cos(th), Math.sin(a) * Math.cos(th), Math.sin(th)], n = (noise3(cx * 0.16 + d[0] * 1.6 + sd, cy * 0.30 + d[1] * 1.6, d[2] * 1.9) - 0.5) * 3.8, bed = Math.sin((cy + d[1] * q0) * 1.15 + Math.sin(cx * 0.2) * 1.2) * 0.42, R = q0 + n + bed; return [x + cx + d[0] * R, y + cy + d[1] * R - 3, z + d[2] * R * 0.92]; }, (p) => { const b = noise3(p[0] * 0.05, p[1] * 0.55, p[2] * 0.05 + sd), k = noise3(p[0] * 0.5, p[1] * 0.5, p[2] * 0.5); return mul(mix3(c1, c2, b), 0.74 + 0.42 * k); }, [x, y + 8, z]);
    for (let i = 0; i < 9; i++) { const s = i % 2 ? 1 : -1, r = 2 + rng() * 4.5; P3.rock(m, x + s * (W2 + (rng() - 0.35) * 16), y, z + (rng() - 0.5) * 26, r, rng, '#a05236'); }
  };
  TR.hat = (m, kind, hc, band, wide) => {
    // şapkanın altındaki saç tepenin içinde kalır (ak saçta bağın üstünden taşıyordu)
    for (let i = 0, Q = m.f32, u = m.u8; i < m.count; i++) { const y = Q[i * 8 + 1]; if (y > 23.4 && (u[i * 32 + 27] === MAT.HAIR || u[i * 32 + 27] === MAT.LOCK)) { const k = y > 24.1 ? 0.66 : 0.86; Q[i * 8] = -0.1 + (Q[i * 8] + 0.1) * k; Q[i * 8 + 2] *= k; if (y > 25.4) Q[i * 8 + 1] = 25.4; } }
    const fed = kind === 'fedora', H = kind === 'boss' ? 3.5 : fed ? 2.7 : 3.15, y0 = 23.45, R = wide * (fed ? 0.98 : 1.06), curl = fed ? 0.35 : 1.25, felt = (p, k) => { const q = 0.86 + 0.24 * noise3(p[0] * 1.9 + 3, p[1] * 1.7, p[2] * 1.9) - 0.10 * k; return [hc[0] * q, hc[1] * q, hc[2] * q]; }; m.set({ mat: MAT.CLOTH, flags: 0 });
    const crown = (u, v) => { const a = u * TAU2, c = Math.cos(a), s = Math.sin(a), t = Math.min(1, v / 0.72), top = Math.max(0, (v - 0.72) / 0.28), front = Math.max(0, c), rx = 2.62 - 0.42 * t * t, rz = 2.44 - 0.62 * t * t - 0.42 * t * front * front, k = 1 - top, dent = -1.0 * Math.sin(top * 1.57) * (0.75 + 0.25 * c), pinch = 1 - 0.20 * t * Math.exp(-(((Math.abs(a > Math.PI ? a - TAU2 : a) - 0.62) / 0.30) ** 2)); return [-0.12 + c * rx * k * pinch, y0 + H * (t * (0.94 + 0.08 * c)) + dent + 0.16 * Math.sin(Math.min(1, top * 4) * 3.14) , s * rz * k * pinch]; };
    m.surf(36, 18, crown, (p, n) => felt(p, n[1] < 0.2 ? 1 : 0), [0, y0 + 0.6, 0]); m.cyl(-0.12, y0 + 0.06, 0, 2.70, 0.62, band, { seg: 26, r2: 2.62, top: false });
    const br = (u, v, d) => { const a = u * TAU2, c = Math.cos(a), s = Math.sin(a), r = 2.35 + (R - 2.35) * v, side = Math.pow(Math.abs(s), 1.7); return [-0.1 + c * r * (1.02 + 0.03 * c), y0 + 0.08 + curl * side * v * v - 0.42 * Math.max(0, c) ** 2 * v * v - 0.18 * Math.max(0, -c) * v + d * (v < 0.99 ? 1 : 0.35), s * r * (0.95 - 0.05 * side * v)]; };
    m.surf(44, 6, (u, v) => br(u, v, 0.09), (p) => felt(p, 0), [0, y0 - 9, 0]); m.surf(44, 6, (u, v) => br(u, v, -0.09), (p) => felt(p, 1.4), [0, y0 + 9, 0]);
  };
  /* tek çimen: köşenin konumu, kökten uzaklığı (yüzey yönü alanında), renk, yükseklik payı ve sönme uzaklığı */
  function vert(m, rt, of, c, hf, R) { if (m.count >= m.cap) m.grow(); const i = m.count++, f = i * 8, b = i * 32, Q = m.f32, u = m.u8, bb = m.bb, p = [rt[0] + of[0], rt[1] + of[1], rt[2] + of[2]]; Q[f] = p[0]; Q[f + 1] = p[1]; Q[f + 2] = p[2]; Q[f + 3] = of[0]; Q[f + 4] = of[1]; Q[f + 5] = of[2]; for (let k = 0; k < 3; k++) { if (p[k] < bb[k]) bb[k] = p[k]; if (p[k] > bb[k + 3]) bb[k + 3] = p[k]; u[b + 24 + k] = Math.max(0, Math.min(255, c[k] * 255)); } u[b + 27] = 60; u[b + 28] = 0; m.boneMask |= 1; u[b + 29] = hf * 255; u[b + 30] = F.TWOSIDED | F.NOSHADOW; u[b + 31] = Math.max(1, Math.min(255, Math.round(R * 255))); }
  function blade(m, x, y, z, h, w, rng, c, R, dry = 0) {
    const a = rng() * TAU2, ln = (0.15 + rng() * 0.55) * h, la = rng() * TAU2, sx = Math.cos(a) * w, sz = Math.sin(a) * w, lx = Math.cos(la) * ln, lz = Math.sin(la) * ln, rt = [x, y, z], c0 = mul(c, 0.46), c1 = mul(c, 0.96), c2 = mix3(c, [0.80, 0.72, 0.42], 0.22 + dry), hm = 0.52;
    const A = [-sx, 0, -sz], B = [sx, 0, sz], M1 = [-sx * 0.8 + lx * 0.3, h * hm, -sz * 0.8 + lz * 0.3], M2 = [sx * 0.8 + lx * 0.3, h * hm, sz * 0.8 + lz * 0.3], T = [lx, h * (0.94 - ln / h * 0.2), lz];
    vert(m, rt, A, c0, 0, R); vert(m, rt, B, c0, 0, R); vert(m, rt, M2, c1, hm, R); vert(m, rt, A, c0, 0, R); vert(m, rt, M2, c1, hm, R); vert(m, rt, M1, c1, hm, R); vert(m, rt, M1, c1, hm, R); vert(m, rt, M2, c1, hm, R); vert(m, rt, T, c2, 1, R);
  }
  /* çimen ve çakıl hücreleri: 64 birimlik kareler, kameranın çevresinde istendikçe kurulur; uzaklaştıkça seyrelir ama iri kalır */
  const CS = 64, Rm = N.R = 820, cells = new Map(), TB = {}; let tick = 0;
  const KIND = { 5: { d: 0.50, h: [3.4, 7.2], g: 1 }, 6: { d: 0.20, h: [2.2, 5.0], g: 1, dark: 0.72 }, 7: { d: 0.36, h: [4.5, 9.5], g: 1, dark: 0.85 }, 4: { d: 0.26, h: [2.8, 6.0], g: 0.25, dry: 0.5, cl: 1 }, 3: { d: 0.028, h: [2.4, 5.2], g: 0, dry: 0.7, cl: 2 }, 13: { d: 0.012, h: [1.4, 2.8], g: 0.5, dry: 0.3, cl: 2 }, 23: { d: 0.02, h: [1.4, 3], g: 0.4, dry: 0.3, cl: 2 } }, ST_ = { 3: 34, 2: 14, 4: 20, 13: 26, 12: 30, 23: 44, 9: 30, 10: 30, 16: 20, 17: 20, 5: 6, 6: 10 };
  function build(cx, cz) {
    const W = G.world, rng = RNG((cx * 73856093 ^ cz * 19349663 ^ 77) >>> 0), m = new D3.Mesh(9000), pal = N.pal, X0 = cx * CS, Z0 = cz * CS, tb = pal && pal.tb, gr = pal && pal.grass;
    const tile = (x, z) => W.tileAtPx(x, z), at3 = (A, i) => [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]], winter = W.season === 3;
    const mid = tile(X0 + 32, Z0 + 32); m.set({ mat: MAT.STONE, wind: 0, flags: 0, bone: 0, param: 0 });
    for (let i = 0, n = ST_[mid] || 0; i < n; i++) { const x = X0 + rng() * CS, z = Z0 + rng() * CS, t = tile(x, z); if (!ST_[t] || isWaterT(t) || W.isWaterPx(x, z) || inB(x, z)) continue; const r = 0.22 + rng() ** 3.2 * 1.35, y = W.groundZ(x, z), c = mix3(tb ? at3(tb, t) : [0.5, 0.42, 0.34], [0.46, 0.43, 0.40], 0.35 + rng() * 0.5); stone(m, x, y, z, r, rng, mul(c, 0.72 + rng() * 0.45)); }
    const S = m.count, L = [], few = TR.tier === 0; let tries = Math.round(CS * CS * (few ? 0.26 : 0.52));   // telefon: seyrek, uzakta geniş yapraklı çimen
    for (let i = 0; i < tries; i++) {
      const x = X0 + rng() * CS, z = Z0 + rng() * CS, jx = x + (noise3(x * 0.09, 1, z * 0.09) - 0.5) * 20 + (rng() - 0.5) * 9, jz = z + (noise3(x * 0.09, 9, z * 0.09) - 0.5) * 20 + (rng() - 0.5) * 9, t = tile(jx, jz), t0 = tile(x, z), K = KIND[t]; if (!K || rng() > K.d / 0.52) continue;
      if (isWaterT(t0) || t0 === 15 || t0 === 19 || t0 === 21 || t0 === 22 || t0 === 24 || t0 === 14 || (W.flags[(z >> 4) * WW + (x >> 4)] & 10) || inB(x, z)) continue;
      const pa = noise3(x * 0.028 + 5, 3, z * 0.028), pb = noise3(x * 0.11, 7, z * 0.11); if (K.cl && rng() > (K.cl > 1 ? (pb > 0.62 ? 1 : 0.12) : (pa * 0.5 + pb * 0.6 > 0.5 ? 1 : 0.22))) continue; if (!K.cl && pb < 0.27 && rng() > 0.35) continue;
      L.push([x, z, K, pa, pb, Math.min(1, 118 / Rm * Math.pow(rng() + 1e-4, -0.88))]);
    }
    L.sort((a, b) => b[5] - a[5]); const Rs = new Float32Array(L.length);
    L.forEach(([x, z, K, pa, pb, R], i) => {
      const g = gr ? mix3(at3(gr, Math.min(5, Math.floor(1 + pa * 3))), at3(gr, Math.min(5, Math.floor(2 + pb * 4))), rng()) : [0.36, 0.46, 0.2], straw = winter ? 0.75 : 0.18 + 0.5 * (1 - K.g) + 0.25 * Math.max(0, pa - 0.5) + (rng() > 0.86 ? 0.35 : 0); let c = mix3(g, [0.60, 0.51, 0.28], Math.min(1, straw)); c = mul(c, (K.dark || 1) * (0.82 + rng() * 0.38));
      const big = Math.sqrt(Math.max(1, R * Rm / 118)), h = (K.h[0] + (K.h[1] - K.h[0]) * (0.25 * rng() + 0.75 * Math.max(0, Math.min(1, pa * 0.7 + pb * 0.6 - 0.15)))) * (0.8 + rng() * 0.4) * (1 + 0.06 * big);
      blade(m, x, W.groundZ(x, z) - 0.25, z, h, (0.13 + rng() * 0.09) * Math.min(big, 2.6) * (few && big > 1.3 ? 1.6 : 1), rng, c, R, (K.dry || 0) * 0.5); Rs[i] = R * Rm;
    });
    if (!m.count) return { n: 0 };
    const gl = D3.renderer.gl, g = new D3.GPUMesh(gl, m, gl.TRIANGLES); g.bb.noSh = true;
    return { n: L.length, S, Rs, g, cx: X0 + 32, cz: Z0 + 32, part: { mesh: { bb: g.bb, draw() { const c = g.count; g.count = this.c; if (this.c > 0) g.draw(); g.count = c; }, c: 0 } } };
  }
  const inB = (x, z) => { const b = G.world.buildingAtPx(x, z); return !!b; };
  function stone(m, x, y, z, r, rng, c) { const p = [], k = 5; for (let i = 0; i < k; i++) { const a = (i + rng() * 0.6) / k * TAU2, q = r * (0.75 + rng() * 0.5); p.push([x + Math.cos(a) * q, y - r * 0.2, z + Math.sin(a) * q]); } const t1 = [x + (rng() - 0.5) * r * 0.7, y + r * (0.5 + rng() * 0.35), z + (rng() - 0.5) * r * 0.7]; for (let i = 0; i < k; i++) { const a = p[i], b = p[(i + 1) % k], n = nrm(V3.cross(V3.sub(b, a), V3.sub(t1, a))), nn = n[1] < 0 ? mul(n, -1) : n; m.tri(a, b, t1, nn, nn, nn, mul(c, 0.7), mul(c, 0.7), c); } }
  const cellAt = (cx, cz) => { const key = cx * 10007 + cz; let c = cells.get(key); if (!c) cells.set(key, c = build(cx, cz)); return c; };
  /* bu görüntüde gerekecek hücreleri film başlamadan kur (js/film.js, her çekimin birkaç anı için çağırır): çimen eskiden
     sahne oynarken kuruluyordu ve kesmelerde kare 300 ms'yi aşıyordu. until: bu karede sürenin bittiği an; hepsi hazırsa doğru */
  N.prime = (pal, until, far = 1e9) => {
    if (TR.look.grass === 0) return true; N.pal = pal || N.pal;
    const e = TR.eye, R = Math.min(Rm, TR.q.grass, TR.look.grassR || Rm), z = Math.min(3.2, Math.max(1, 34 / TR.fov)), Rv = Math.min(R * z, 2200), L = [];
    for (let cz = Math.floor((e[2] - Rv) / CS); cz <= (e[2] + Rv) / CS; cz++) for (let cx = Math.floor((e[0] - Rv) / CS); cx <= (e[0] + Rv) / CS; cx++) {
      const D = Math.hypot(cx * CS + 32 - e[0], cz * CS + 32 - e[2]) - 46; if (D <= Math.min(Rv, far) && !cells.has(cx * 10007 + cz) && vis(cx * CS, cz * CS)) L.push([D, cx, cz]);
    }
    L.sort((a, b) => a[0] - b[0]); for (const [, cx, cz] of L) { if (performance.now() > until) return false; cellAt(cx, cz).used = 1e12; } return true;   // çekimine dek atılmaz
  };
  /* bu karede çizilecek hücreler. Önceden kurulmamış hücre kalan süreye sığarsa kurulur, yoksa sonraki kareye kalır */
  N.parts = () => {
    if (!TR.on || TR.look.grass === 0) return []; const out = [], e = TR.eye, R = Math.min(Rm, TR.q.grass, TR.look.grassR || Rm), zoom = Math.max(1, 34 / TR.fov); tick++; N.zoom = Math.min(3.2, zoom);
    const Rv = Math.min(R * N.zoom, 2200), c0 = Math.floor((e[0] - Rv) / CS), c1 = Math.floor((e[0] + Rv) / CS), d0 = Math.floor((e[2] - Rv) / CS), d1 = Math.floor((e[2] + Rv) / CS), until = TR.sync ? Infinity : performance.now() + (TR.tier === 0 ? 4 : 9), miss = []; let made = 0;
    const add = (c, D) => {
      c.used = tick; if (!c.g) return;
      const dn = Math.max(0, D) / N.zoom; let lo = 0, hi = c.n; while (lo < hi) { const q = (lo + hi) >> 1; if (c.Rs[q] > dn) lo = q + 1; else hi = q; } c.part.mesh.c = c.S + lo * 9; if (c.part.mesh.c) out.push(c.part);
    };
    for (let cz = d0; cz <= d1; cz++) for (let cx = c0; cx <= c1; cx++) {
      const X = cx * CS + 32, Z = cz * CS + 32, dx = X - e[0], dz = Z - e[2], D = Math.hypot(dx, dz) - 46; if (D > Rv) continue;
      if (!vis(cx * CS, cz * CS)) continue; const c = cells.get(cx * 10007 + cz); if (c) add(c, D); else miss.push([D, cx, cz]);
    }
    // eksik hücreler yakından uzağa; kameranın dibindekiler (karede en çok dört) süreye bakmaz
    miss.sort((a, b) => a[0] - b[0]); for (const [D, cx, cz] of miss) { if (made && performance.now() > until && !(D < 150 && made < 4)) break; add(cellAt(cx, cz), D); made++; }
    if (cells.size > 900) for (const [k, c] of cells) if (tick - c.used > 40) { if (c.g) c.g.dispose(); cells.delete(k); }
    N.made = made; return out;
  };
  const vis = (x, z) => { const e = TR.eye, h = G.world.groundZ(x + 32, z + 32), cx = x + 32 - e[0], cy = h + 4 - e[1], cz = z + 32 - e[2]; for (const p of TR.planes) if (p[0] * cx + p[1] * cy + p[2] * cz + p[3] + Math.abs(p[0]) * 40 + Math.abs(p[1]) * 26 + Math.abs(p[2]) * 40 < 0) return false; return true; };
  N.reset = () => { for (const [, c] of cells) if (c.g) c.g.dispose(); cells.clear(); };
})();
