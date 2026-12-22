'use strict';
/* Fragmanın fizik katmanı (sayfa içinde): eklemlerde kütle ve yay (gecikme, taşma), bez bebek (verlet), dağılan katı
   parçalar, araç süspansiyonu, omuz kamerasının nefesi. patch.js view3d.js'e bağlar; yalnız TR.on iken çalışır. */
(() => {
  const { M4, V3 } = D3, X = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
  const add = V3.add, sub = V3.sub, mul = V3.mul, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = V3.cross, nrm = V3.norm, len = (a) => Math.hypot(a[0], a[1], a[2]), cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const PH = TR.phys = { st: new WeakMap(), sus: new WeakMap(), rag: new Map(), bodies: [], bits: [], rings: [], att: [], last: new WeakMap(), G: 235, off: false };   // yerçekimi: insan 24 birim (1,78 m) → 9,8 m/sn² ≈ 132; film için biraz ağır
  const dt0 = () => (window.ST && ST.dt) || 1 / 30;
  /* ikinci dereceden yay: hedefe kütleyle gider, taşar, durulur */
  const spring = (s, k, target, f, z, dt) => { let q = s[k]; if (!q) q = s[k] = [target, 0]; const w = 6.2832 * f, n = 4, h = dt / n; for (let i = 0; i < n; i++) { q[1] += (w * w * (target - q[0]) - 2 * z * w * q[1]) * h; q[0] += q[1] * h; } return q[0]; };
  /* kökün ivmesi (yerel: ileri, yukarı, yan) ve dönme hızı */
  function motion(s, root, dt) {
    const p = [root[12], root[13], root[14]], yaw = Math.atan2(-root[2], root[0]); if (!s.p || len(sub(p, s.p)) > 60) { s.p = p; s.v = [0, 0, 0]; s.a = [0, 0, 0]; s.yaw = yaw; s.w = 0; return s; }
    const v = mul(sub(p, s.p), 1 / dt), a = mul(sub(v, s.v), 1 / dt); let dy = yaw - s.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    s.p = p; s.v = add(mul(s.v, 0.45), mul(v, 0.55)); s.yaw = yaw; s.w += (dy / dt - s.w) * 0.4; const f = nrm([root[0], root[1], root[2]]), r = nrm([root[8], root[9], root[10]]), al = [dot(a, f), a[1], dot(a, r)].map(q => cl(q, -900, 900)); s.a = s.a.map((q, i) => q * 0.6 + al[i] * 0.4); return s;
  }
  /* insan: gövde ivmeye karşı esner, baş geriden gelir, kollar sallanır; durunca nefes ve ağırlık aktarma */
  TR.body = (e, pose, root, sk, o) => {
    if (PH.off || !e) return; const dt = dt0(); let s = PH.st.get(e); if (!s) PH.st.set(e, s = { ph: (e.id || 3) * 1.37 }); if (s.t === TR.now) return; s.t = TR.now; motion(s, root, dt); if (e._pose) e._pose(pose, root, s);
    const g = (i) => { const r = pose[i]; return r ? [r[0], r[1], r[2]] : [0, 0, 0]; }, t = TR.now || 0, idle = 1 - cl(len(s.v) / 26, 0, 1), br = Math.sin(t * 1.65 + s.ph), sw = Math.sin(t * 0.53 + s.ph * 2.1) + 0.4 * Math.sin(t * 0.31 + s.ph), aim = o.aim ? 1 : 0;
    const c = g(2), h = g(3); const lean = cl(-s.a[0] * 0.00036, -0.22, 0.22), roll = cl(s.a[2] * 0.00034 - s.w * len(s.v) * 0.00042, -0.20, 0.20), bob = cl(-s.a[1] * 0.00012, -0.07, 0.07);
    c[2] += spring(s, 'cz', lean + bob, 2.6, 0.42, dt) * (o.grip ? 0.7 : 1) + (0.010 * br + 0.012 * idle * sw * 0.5); c[0] += spring(s, 'cx', roll, 2.4, 0.42, dt) + idle * 0.018 * sw; c[1] += idle * 0.02 * Math.sin(t * 0.41 + s.ph) + spring(s, 'cy', cl(-s.w * 0.035, -0.16, 0.16), 2.4, 0.4, dt) * (1 - aim);
    h[2] += spring(s, 'hz', -(lean + bob) * 0.9, 3.3, 0.32, dt) - 0.006 * br; h[0] += spring(s, 'hx', -roll * 0.8, 3.0, 0.36, dt) - idle * 0.012 * sw; h[1] += idle * 0.05 * Math.sin(t * 0.37 + s.ph * 1.7) * (1 - aim);
    pose[2] = c; pose[3] = h;
    if (idle > 0.01 && !o.seat && !o.kneel) { const r = g(1); r[0] += idle * 0.014 * sw; pose[1] = r; for (const i of [8, 10]) { const l = g(i); l[0] -= idle * 0.014 * sw; pose[i] = l; } }
    if (!o.hold && !e._arms) for (const i of [4, 5, 6, 7]) { const a = g(i), up = i === 4 || i === 6, sd = i < 6 ? -1 : 1, f = aim ? 9 : up ? 4.6 : 5.4, z = aim ? 0.8 : 0.42; if (!aim) { a[2] += up ? cl(s.a[0] * 0.00055, -0.35, 0.35) : cl(Math.abs(s.a[1]) * 0.00022 + Math.max(0, s.a[0]) * 0.0004, 0, 0.35); if (up) a[0] += cl(s.a[2] * 0.0005, -0.25, 0.25) - sd * 0.02 * br * 0.4; } for (let k = 0; k < 3; k++) a[k] = spring(s, 'l' + i + k, a[k], f, z, dt); pose[i] = a; }
  };
  /* at: boyun ve kuyruk kütleli; kulak ve baş gecikir */
  TR.horseBody = (e, pose, root) => {
    if (PH.off || !e) return; const dt = dt0(); let s = PH.st.get(e); if (!s) PH.st.set(e, s = { ph: (e.id || 5) * 0.77 }); if (s.t === TR.now) return; s.t = TR.now; motion(s, root, dt); const g = (i) => { const r = pose[i]; return r ? [r[0], r[1], r[2]] : [0, 0, 0]; }, t = TR.now || 0, w = TR.look.windK || 0.5;
    const n = g(2), h = g(3), q = g(4), q2 = g(15); n[2] = spring(s, 'n2', n[2] + cl(-s.a[0] * 0.00022 - s.a[1] * 0.00016, -0.2, 0.2), 3.6, 0.45, dt); n[1] = spring(s, 'n1', n[1] - cl(s.w * 0.05, -0.18, 0.18), 2.6, 0.5, dt); h[2] = spring(s, 'h2', h[2] + cl(s.a[1] * 0.0002, -0.14, 0.14), 4.2, 0.38, dt);
    const fl = 0.10 * w * (Math.sin(t * 3.1 + s.ph) + 0.6 * Math.sin(t * 5.3 + s.ph * 2)), sp = cl(len(s.v) / 220, 0, 1); q[2] = spring(s, 'q2', q[2] + cl(-s.a[1] * 0.0006 - s.a[0] * 0.0004, -0.5, 0.5) - 0.35 * sp, 2.2, 0.28, dt); q[0] = spring(s, 'q0', q[0] + fl + cl(s.w * 0.14, -0.5, 0.5), 1.9, 0.25, dt); q2[2] = spring(s, 'r2', q2[2] + cl(-s.a[1] * 0.0009, -0.7, 0.7), 2.6, 0.24, dt); q2[0] = spring(s, 'r0', q2[0] + fl * 1.9 + cl(s.w * 0.2, -0.6, 0.6), 2.3, 0.22, dt);
    pose[2] = n; pose[3] = h; pose[4] = q; pose[15] = q2;
  };
  /* araç: yaylar üstünde gövde (hızlanınca kıçına oturur, dönüşte yatar, yolda sekerek gider) */
  TR.susp = (e, k = 1) => {
    if (PH.off || !e) return M4.ident(); const dt = dt0(); let s = PH.sus.get(e); if (!s) PH.sus.set(e, s = { ph: (e.id || 9) * 0.61, m: M4.ident() }); if (s.t === TR.now) return s.m; s.t = TR.now; const z = G.world.groundZ(e.x, e.y), a = e.ang || 0; motion(s, M4.mul(M4.translate(e.x, z, e.y), M4.rotY(-a)), dt);
    const v = len([s.v[0], 0, s.v[2]]), d = (s.d = (s.d || 0) + v * dt), n = (f, o) => (D3.noise3(d * f + o, s.ph, 0.5) - 0.5) * 2, r = cl(v / 60, 0, 1.4), jolt = r * k; const y = spring(s, 'y', n(0.035, 1) * 0.55 * jolt + n(0.13, 9) * 0.35 * jolt, 2.7, 0.22, dt), pz = spring(s, 'z', cl(s.a[0] * 0.00035, -0.09, 0.09) + n(0.05, 31) * 0.030 * jolt, 2.2, 0.22, dt), px = spring(s, 'x', cl(s.w * v * 0.00042, -0.1, 0.1) + n(0.042, 57) * 0.038 * jolt, 2.0, 0.2, dt);
    return (s.m = M4.mul(M4.translate(0, y, 0), M4.mul(M4.rotZ(pz), M4.rotX(px))));
  };
  PH.keep = (e, B, sc) => { if (e) { const q = PH.last.get(e); PH.last.set(e, { B: B.slice(0, 224), P: q ? q.B : null, t: TR.now }); } };

  /* ---------------- bez bebek ---------------- */
  // tanecikler: 0 kalça, 1 boyun, 2 tepe, 3/4 omuz, 5/6 dirsek, 7/8 el, 9/10 kalça eklemi, 11/12 diz, 13/14 ayak, 15 göğüs önü
  const RP = [[0, 9.6, 0], [0, 17.4, 0], [0.1, 23.4, 0], [-0.1, 16.9, -4.1], [-0.1, 16.9, 4.1], [0.25, 13.2, -4.45], [0.25, 13.2, 4.45], [0.6, 9.25, -4.55], [0.6, 9.25, 4.55], [0, 9.4, -1.75], [0, 9.4, 1.75], [0.25, 5.2, -1.8], [0.25, 5.2, 1.8], [0.3, 1.0, -1.85], [0.3, 1.0, 1.85], [2.0, 14.0, 0]];
  const RB = [1, 2, 3, 4, 6, 5, 7, 5, 7, 8, 10, 9, 11, 9, 11, 2], RR = [2.3, 2.0, 2.2, 1.6, 1.6, 1.1, 1.1, 0.9, 0.9, 1.8, 1.8, 1.3, 1.3, 1.0, 1.0, 1.0], RM = [3, 2.4, 1.6, 1.4, 1.4, 0.8, 0.8, 0.6, 0.6, 1.8, 1.8, 1.2, 1.2, 1, 1, 1.4];
  const RL = []; const link = (a, b, k = 1, lo = 1, hi = 1) => { const L = len(sub(RP[a], RP[b])); RL.push([a, b, L * lo, L * hi, k]); };
  for (const [a, b] of [[0, 1], [0, 3], [0, 4], [1, 3], [1, 4], [3, 4], [0, 9], [0, 10], [9, 10], [9, 3], [10, 4], [9, 4], [10, 3], [15, 0], [15, 1], [15, 3], [15, 4], [15, 9], [15, 10]]) link(a, b, a === 15 || b === 15 ? 0.8 : 0.9, 0.95, 1.05);
  link(1, 2); link(2, 3, 0.35, 0.72, 1.25); link(2, 4, 0.35, 0.72, 1.25); link(2, 0, 0.3, 0.86, 1.02); link(2, 15, 0.3, 0.62, 1.2);
  for (const [a, b] of [[3, 5], [5, 7], [4, 6], [6, 8], [9, 11], [11, 13], [10, 12], [12, 14]]) link(a, b);
  link(3, 7, 0.6, 0.34, 1); link(4, 8, 0.6, 0.34, 1); link(9, 13, 0.6, 0.42, 1); link(10, 14, 0.6, 0.42, 1); link(11, 12, 0.3, 0.45, 2.6); link(7, 0, 0.2, 0.42, 3); link(8, 0, 0.2, 0.42, 3); link(11, 1, 0.3, 0.62, 1.12); link(12, 1, 0.3, 0.62, 1.12);
  const BP = { 0: [0, 0, 0], 1: [0, 9.6, 0] };
  const basis = (y, z) => { y = nrm(y); let x = nrm(cross(y, z)); if (len(x) < 0.5) x = nrm(cross(y, [0.3, 0.2, 1])); const z2 = cross(x, y); return [x, y, z2]; };
  const RF = (a, b, z) => basis(sub(RP[b], RP[a]), z);
  const frame = (rest, cur, pr, pw) => { const m = new Float32Array(16); for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) m[c * 4 + r] = cur[0][r] * rest[0][c] + cur[1][r] * rest[1][c] + cur[2][r] * rest[2][c]; for (let r = 0; r < 3; r++) m[12 + r] = pw[r] - (m[r] * pr[0] + m[4 + r] * pr[1] + m[8 + r] * pr[2]); m[15] = 1; return m; };
  class Rag {
    constructor(e, o) {
      const L = PH.last.get(e), dt = dt0(); this.e = e; this.t = 0; const z = G.world.groundZ(e.x, e.y); let B = L && L.B, P = L && L.P;
      const rt = M4.mul(M4.translate(e.x, z + (o.h || 0), e.y), M4.rotY(-(e.ang || 0))); this.p = RP.map((r, i) => B ? X(B.subarray(RB[i] * 16, RB[i] * 16 + 16), r) : X(rt, r)); this.q = this.p.map((p, i) => { let v = B && P ? sub(p, X(P.subarray(RB[i] * 16, RB[i] * 16 + 16), r0(i))) : [0, 0, 0]; if (len(v) > 14) v = mul(v, 14 / len(v)); return v; }).map(v => mul(v, 1 / dt));
      const v0 = o.v || [0, 0, 0], im = o.hit || null; this.v = this.q.map((v, i) => { let w = add(o.keep === undefined ? v : mul(v, o.keep), v0); if (im) { const d = len(sub(this.p[i], X(rt, im.at || [1, 15, 0]))), k = Math.exp(-d * d / (im.r || 60)); w = add(w, mul(im.v, k)); } if (o.spin) w = add(w, cross(o.spin, sub(this.p[i], this.p[0]))); return w; }); this.p0 = this.p.map(p => p.slice()); this.fric = o.fric || 0.62; this.water = o.water; this.pin = o.pin || null; this.floor = o.floor; this.first = new Set();
    }
    step(dt) {
      const n = 8, h = dt / n, p = this.p, v = this.v; for (let s = 0; s < n; s++) {
        const o = p.map(q => q.slice()); for (let i = 0; i < 16; i++) { const wet = this.water !== undefined && p[i][1] < this.water; v[i][1] -= PH.G * h * (wet ? 0.10 : 1); const d = wet ? 1 - 4.2 * h : 1 - 0.12 * h; v[i] = mul(v[i], d); p[i] = add(p[i], mul(v[i], h)); }
        for (let k = 0; k < 7; k++) { for (const [a, b, lo, hi, st] of RL) { const d = sub(p[b], p[a]), L = len(d) || 1e-5, t = L < lo ? lo : L > hi ? hi : L; if (t === L) continue; const wa = 1 / RM[a], wb = 1 / RM[b], c = mul(d, (L - t) / L * st / (wa + wb)); p[a] = add(p[a], mul(c, wa)); p[b] = sub(p[b], mul(c, wb)); }
          this.hinge(); if (this.pin) for (const [i, f] of this.pin) p[i] = f(this.t); for (let i = 0; i < 16; i++) { const g = (this.floor ? this.floor(p[i][0], p[i][2]) : G.world.groundZ(p[i][0], p[i][2])) + RR[i] * 0.8; if (p[i][1] < g) { const dv = (o[i][1] - p[i][1]) / h; p[i][1] = g; const f = this.fric; p[i][0] += (o[i][0] - p[i][0]) * f * 0.35; p[i][2] += (o[i][2] - p[i][2]) * f * 0.35; if (!this.first.has(i) && dv > 60) { this.first.add(i); if (this.onHit) this.onHit(i, p[i], dv); } } } }
        for (let i = 0; i < 16; i++) v[i] = mul(sub(p[i], o[i]), 1 / h);
      } this.t += dt;
    }
    /* diz arkaya, dirsek öne bükülür */
    hinge() { const p = this.p, z = nrm(sub(p[10], p[9])), up = nrm(sub(p[1], p[0])), f = cross(up, z); for (const [a, b, c, s] of [[9, 11, 13, 1], [10, 12, 14, 1], [3, 5, 7, -1], [4, 6, 8, -1]]) { const m = mul(add(p[a], p[c]), 0.5), d = dot(sub(p[b], m), f) * s; if (d < 0.05) { const q = mul(f, (0.05 - d) * s * 0.5); p[b] = add(p[b], q); p[a] = sub(p[a], mul(q, 0.4)); p[c] = sub(p[c], mul(q, 0.4)); } } }
    bones(B) {
      const p = this.p, zr = [0, 0, 1], zs = nrm(sub(p[4], p[3])), zh = nrm(sub(p[10], p[9])), set = (i, m) => B.set(m, i * 16), up = sub(p[1], p[0]), f = nrm(cross(up, zs));
      const chest = frame(RF(0, 1, zr), basis(up, zs), RP[1], p[1]), pel = frame(RF(0, 1, zr), basis(up, zh), RP[0], p[0]); set(0, pel); set(1, pel); set(2, chest);
      set(3, frame(RF(1, 2, zr), basis(sub(p[2], p[1]), zs), RP[1], p[1]));
      for (const [u, l, a, b, c, z] of [[4, 5, 3, 5, 7, zs], [6, 7, 4, 6, 8, zs]]) { set(u, frame(RF(a, b, zr), basis(sub(p[b], p[a]), z), RP[a], p[a])); set(l, frame(RF(b, c, zr), basis(sub(p[c], p[b]), z), RP[b], p[b])); }
      for (const [u, l, k, a, b, c] of [[8, 9, 12, 9, 11, 13], [10, 11, 13, 10, 12, 14]]) { set(u, frame(RF(a, b, zr), basis(sub(p[b], p[a]), zh), RP[a], p[a])); const m = frame(RF(b, c, zr), basis(sub(p[c], p[b]), zh), RP[b], p[b]); set(l, m); set(k, m); }
    }
  }
  const r0 = (i) => RP[i];
  PH.ragdoll = (e, o = {}) => { const r = new Rag(e, o); PH.rag.set(e, r); return r; };
  /* çizim sırasında çağrılır (view3d actors): bez bebekse kemikleri yazar */
  PH.pose = (e, B) => { const r = PH.rag.get(e); if (!r) return false; r.bones(B); return true; };

  /* ---------------- katı parçalar ---------------- */
  class Body {
    constructor(mesh, h, p, v, w, o = {}) { this.mesh = mesh; this.h = h; this.p = p.slice(); this.v = v.slice(); this.w = w.slice(); const a = o.rot || [0, 0, 0]; this.R = M4.mul(M4.rotY(a[1]), M4.mul(M4.rotX(a[0]), M4.rotZ(a[2]))); this.e = o.e === undefined ? 0.32 : o.e; this.f = o.f || 0.55; this.air = o.air || 0.15; this.B = new Float32Array(24 * 16); this.c = o.pts || [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => [x * h[0], y * h[1], z * h[2]]))); this.I = 0.55 * (h[0] ** 2 + h[1] ** 2 + h[2] ** 2) + 0.05; this.off = o.off || [0, 0, 0]; this.wind = o.wind || 0; this.T = o.delay || 0; this.sync(); }
    sync() { const m = M4.mul(this.R, M4.translate(-this.off[0], -this.off[1], -this.off[2])); this.B.set(m, 0); this.B[12] += this.p[0]; this.B[13] += this.p[1]; this.B[14] += this.p[2]; }
    step(dt) {
      if (this.T > 0) { this.T -= dt; return; } const n = 6, h = dt / n; for (let s = 0; s < n; s++) {
        this.v[1] -= PH.G * h * (1 - this.wind); for (let i = 0; i < 3; i++) this.v[i] *= 1 - this.air * h; this.p = add(this.p, mul(this.v, h)); const L = len(this.w); if (L > 1e-4) { const a = L * h, u = mul(this.w, 1 / L), c = Math.cos(a), q = Math.sin(a), t = 1 - c, r = new Float32Array(16); r[0] = t * u[0] * u[0] + c; r[1] = t * u[0] * u[1] + q * u[2]; r[2] = t * u[0] * u[2] - q * u[1]; r[4] = t * u[0] * u[1] - q * u[2]; r[5] = t * u[1] * u[1] + c; r[6] = t * u[1] * u[2] + q * u[0]; r[8] = t * u[0] * u[2] + q * u[1]; r[9] = t * u[1] * u[2] - q * u[0]; r[10] = t * u[2] * u[2] + c; r[15] = 1; this.R = M4.mul(r, this.R); }
        this.w = mul(this.w, 1 - 0.25 * h); let deep = 0; for (const c of this.c) { const r = X(this.R, c), P = add(this.p, r), g = G.world.groundZ(P[0], P[2]), d = g - P[1]; if (d <= 0) continue; deep = Math.max(deep, d); const v = add(this.v, cross(this.w, r)); if (v[1] >= 0) continue; const e = v[1] < -26 ? this.e : 0, j = -(1 + e) * v[1] / (1 + (r[0] ** 2 + r[2] ** 2) / this.I) * 0.5, vt = [v[0], 0, v[2]], lt = len(vt), jt = Math.min(this.f * j, lt * 0.35); const J = [lt > 0.01 ? -vt[0] / lt * jt : 0, j, lt > 0.01 ? -vt[2] / lt * jt : 0]; this.v = add(this.v, J); this.w = add(this.w, mul(cross(r, J), 1 / this.I)); }
        if (deep > 0) { this.p[1] += deep * 0.6; this.w = mul(this.w, 1 - 3.5 * h); if (len(this.v) < 6 && len(this.w) < 1.2) { this.v = mul(this.v, 0.8); this.w = mul(this.w, 0.8); } }
      } this.sync();
    }
  }
  const mc = new Map(); const boxMesh = (h, c, mat = D3.MAT.PLANKH) => { const k = h.map(v => v.toFixed(2)).join() + c + mat; if (!mc.has(k)) { const m = new D3.Mesh(64); m.set({ mat, flags: 0, wind: 0, bone: 0 }); m.box(0, 0, 0, h[0], h[1], h[2], D3.C(c)); mc.set(k, new D3.GPUMesh(D3.renderer.gl, m, D3.renderer.gl.TRIANGLES)); } return mc.get(k); };
  PH.box = (h, col, p, v, w, o = {}) => { const b = new Body(boxMesh(h, col, o.mat), h, p, v, w, o); PH.bodies.push(b); return b; };
  PH.add = (mesh, h, p, v, w, o) => { const b = new Body(mesh, h, p, v, w, o); PH.bodies.push(b); return b; };
  /* başından uçan şapka */
  PH.hat = (p, v, w, col = '#2a1f17') => { const k = 'hat' + col; if (!mc.has(k)) { const m = new D3.Mesh(1200), c = D3.C(col), d = D3.C('#15100c'); m.set({ mat: D3.MAT.CLOTH, flags: D3.F.TWOSIDED, wind: 0, bone: 0 }); m.cyl(0, 0.1, 0, 2.35, 2.5, c, { seg: 14, r2: 1.95, dome: -0.25 }); m.cyl(0, 0.1, 0, 2.42, 0.5, d, { seg: 14, top: false }); m.surf(18, 2, (u, q) => { const a = u * 6.2832, r = 2.2 + q * 2.3; return [Math.cos(a) * r, 0.1 + q * q * 0.75 * Math.abs(Math.sin(a)), Math.sin(a) * r]; }, c, [0, -2, 0]); mc.set(k, new D3.GPUMesh(D3.renderer.gl, m, D3.renderer.gl.TRIANGLES)); } return PH.add(mc.get(k), [4.2, 1.2, 4.2], p, v, w, { off: [0, 1.2, 0], air: 1.1, wind: 0.35, e: 0.15, pts: [[4.4, -1, 0], [-4.4, -1, 0], [0, -1, 4.4], [0, -1, -4.4], [0, 1.4, 0], [3, -1, 3], [-3, -1, -3]] }); };
  /* serbest tanecik: toprak, su, talaş, kıvılcım, buhar. g: yerçekimi payı, drag: hava, grow: büyüme, rest: yerde kalır, swirl: kıvrılma */
  PH.bit = (o) => { if (PH.bits.length < 4000) PH.bits.push(Object.assign({ v: [0, 0, 0], s: 1, c: [0.5, 0.4, 0.3], a: 1, k: 1, d: 1, g: 1, drag: 0.4, grow: 0, soft: 0.5, t: 0, seed: Math.random() * 50, swirl: 0 }, o)); };
  const stepBits = (dt) => { const W = TR.look.wind || [0, 0]; for (const q of PH.bits) { q.t += dt; if (q.t < 0 || q.lie) continue; q.v[1] -= PH.G * q.g * dt; const k = Math.exp(-q.drag * dt); q.v[0] = q.v[0] * k + (q.air ? W[0] * q.air * dt : 0); q.v[1] *= k; q.v[2] = q.v[2] * k + (q.air ? W[1] * q.air * dt : 0); if (q.swirl) { const t = TR.now * 0.9 + q.seed; q.v[0] += Math.sin(q.p[1] * 0.06 + t * 1.7) * q.swirl * dt; q.v[2] += Math.cos(q.p[1] * 0.05 + t * 1.3 + 2) * q.swirl * dt; } for (let i = 0; i < 3; i++) q.p[i] += q.v[i] * dt; if (q.g > 0.2) { const g = q.floor !== undefined ? q.floor : G.world.groundZ(q.p[0], q.p[2]); if (q.p[1] < g + q.s * 0.3) { q.p[1] = g + q.s * 0.3; if (q.rest) { q.v[0] *= 0.45; q.v[2] *= 0.45; q.v[1] *= -0.22; if (Math.abs(q.v[1]) < 6) q.lie = true; } else q.t = q.d; } } } PH.bits = PH.bits.filter(q => q.t < q.d); };
  PH.drawBits = () => { const pl = TR.tint(); for (const q of PH.bits) { if (q.t < 0) continue; const k = q.t / q.d, a = q.a * Math.min(1, q.t / (q.in || 0.02)) * (q.rest ? Math.min(1, (1 - k) * 6) : (1 - k) ** (q.fade || 1)); TR.puff(q.p[0], q.p[2], q.p[1], q.s * (1 + q.grow * Math.sqrt(k)), q.hot ? heat(q) : q.glow ? q.c : [q.c[0] * pl[0], q.c[1] * pl[1], q.c[2] * pl[2]], a, q.k, q.soft, q.seed); if (q.hot && q.t < 0.45) TR.puff(q.p[0], q.p[2], q.p[1], q.s * 1.1, [1.6, 0.8, 0.26], 0.22 * (1 - q.t / 0.45), 2, 6); } };
  const heat = (q) => { const T = Math.exp(-q.t * q.hot * 0.46), f = T * T * T; return [0.21 + 1.75 * f, 0.18 + 1.05 * f * T, 0.165 + 0.55 * f * f]; };
  PH.step = (dt) => { for (const r of PH.rag.values()) r.step(dt); for (const b of PH.bodies) b.step(dt); stepBits(dt); };
  /* suya düşen gövde: taç biçiminde sıçrama, sütun, halkalar */
  PH.splash = (x, y, h, k = 1) => { for (let i = 0; i < 260 * k; i++) { const a = Math.random() * 6.283, r = 2 + Math.random() * 7 * k, v = (24 + Math.random() * 46) * k; PH.bit({ p: [x + Math.cos(a) * r, h + 0.5, y + Math.sin(a) * r], v: [Math.cos(a) * v * 0.55, (52 + Math.random() * 78) * k, Math.sin(a) * v * 0.55], s: 0.09 + Math.random() ** 2 * 0.26, c: [0.86, 0.90, 0.92], a: 0.7, k: 5, d: 1.8, g: 1, drag: 0.5, floor: h - 0.4 }); } for (let i = 0; i < 26 * k; i++) PH.bit({ p: [x + (Math.random() - 0.5) * 10 * k, h + 2, y + (Math.random() - 0.5) * 10 * k], v: [(Math.random() - 0.5) * 26, 34 + Math.random() * 46 * k, (Math.random() - 0.5) * 26], s: 3.2, c: [0.84, 0.88, 0.90], a: 0.13, k: 0, d: 0.9 + Math.random() * 0.5, g: 0.55, drag: 1.4, grow: 1.6, soft: 5, floor: h - 3 }); for (let i = 0; i < 5; i++) PH.rings.push({ x, y, h: h + 0.25, t: -i * 0.22, k }); };
  PH.drawRings = (dt) => { for (const q of PH.rings) { q.t += dt; if (q.t < 0) continue; const r = 5 + q.t * 24 * q.k, a = 0.07 * Math.exp(-q.t * 1.1); if (a > 0.01) TR.ring(q.x, q.y, q.h, r, [0.86, 0.90, 0.93], a); } };
  /* ateş topu: sıcak gaz yükselir, soğudukça koyu dumana döner; içinden kıvılcım ve kor çıkar */
  PH.fireball = (x, y, z, k = 1) => { for (let i = 0; i < 230 * k; i++) { const a = Math.random() * 6.283, el = Math.asin(Math.random() * 0.96), v = (50 + Math.random() ** 0.6 * 190) * k, hot = Math.random(); PH.bit({ p: [x + Math.cos(a) * 5, z + 4 + Math.random() * 8, y + Math.sin(a) * 5], v: [Math.cos(a) * Math.cos(el) * v, Math.sin(el) * v * 0.95 + 26, Math.sin(a) * Math.cos(el) * v], s: 7 + Math.random() * 9, a: 0.34 + 0.3 * hot, k: 0, d: 1.5 + Math.random() * 2.2, g: -0.085, drag: 2.7 + Math.random(), grow: 1.7 + Math.random() * 1.2, soft: 9, swirl: 46, air: 0.4, hot: 0.9 + 6.0 * (1 - hot) ** 2.2, in: 0.02, fade: 1.4 }); } for (let i = 0; i < 26 * k; i++) { const a = i / 26 * 6.283 + Math.random() * 0.3, v = 170 + Math.random() * 90; PH.bit({ p: [x + Math.cos(a) * 12, z + 2, y + Math.sin(a) * 12], v: [Math.cos(a) * v, 6 + Math.random() * 14, Math.sin(a) * v], s: 8, c: [0.55, 0.42, 0.33], a: 0.30, k: 0, d: 2.2, g: 0.01, drag: 2.4, grow: 2.6, soft: 8, swirl: 20, fade: 1.3 }); } };
  /* savrulan toprak */
  PH.dirt = (p, v, n = 24, c = [0.30, 0.21, 0.14], sp = 14) => { for (let i = 0; i < n; i++) PH.bit({ p: [p[0] + rn(1.2), p[1] + rn(1), p[2] + rn(1.2)], v: [v[0] + rn(sp), v[1] + rn(sp), v[2] + rn(sp)], s: 0.18 + Math.random() ** 3 * 0.85, c: [c[0] * (0.7 + Math.random() * 0.6), c[1] * (0.7 + Math.random() * 0.6), c[2] * (0.7 + Math.random() * 0.6)], k: 5, d: 5, rest: true, drag: 0.3 }); };
  const rn = (k) => (Math.random() - 0.5) * 2 * k;
  /* toz bulutu: yerden kabarır, havada ağırlaşır, rüzgârla sürüklenir */
  PH.dust = (x, y, n = 12, k = 1, c = [0.77, 0.60, 0.42], v = [0, 0]) => { const z = G.world.groundZ(x, y); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = 10 + Math.random() * 26; PH.bit({ p: [x + rn(5 * k), z + 1.5, y + rn(5 * k)], v: [Math.cos(a) * s * k + v[0], 8 + Math.random() * 20 * k, Math.sin(a) * s * k + v[1]], s: (3 + Math.random() * 4) * k, c: c.map(q => q * (0.88 + Math.random() * 0.24)), a: 0.30, k: 0, d: 1.6 + Math.random() * 1.6, g: 0.02, drag: 1.9, grow: 2.6, soft: 8, air: 1.2, swirl: 16, in: 0.10, fade: 1.3 }); } };
  /* karaktere takılı eşya: kemiğin dinlenme uzayında yerleşir */
  PH.attach = (e, bone, mesh, M, o = {}) => { const q = { e, bone, mesh, M, B: new Float32Array(24 * 16), ...o }; PH.att.push(q); return q; };
  PH.gear = (id) => { const k = 'gear' + id; if (!mc.has(k)) mc.set(k, new D3.GPUMesh(D3.renderer.gl, D3.buildEquipment(id), D3.renderer.gl.TRIANGLES)); return mc.get(k); };
  PH.make = (k, fn, cap = 2000) => { if (!mc.has(k)) { const m = new D3.Mesh(cap); fn(m, D3); mc.set(k, new D3.GPUMesh(D3.renderer.gl, m, D3.renderer.gl.TRIANGLES)); } return mc.get(k); };
  PH.boneAt = (e, bone, p) => { const L = PH.last.get(e); return L ? X(L.B.subarray(bone * 16, bone * 16 + 16), p) : null; };
  PH.HAND = { L: [5, [0.6, 9.25, -4.55]], R: [7, [0.6, 9.25, 4.55]] };
  PH.hand = (e, s) => PH.boneAt(e, ...PH.HAND[s]);
  PH.reset = () => { PH.rag.clear(); PH.bodies.length = 0; PH.bits = []; PH.rings = []; PH.att = []; PH.st = new WeakMap(); PH.sus = new WeakMap(); PH.last = new WeakMap(); PH.shk = 0; cs = null; PH.treeA = null; };
  PH.draw = (out) => {
    for (const b of PH.bodies) if (b.T <= 0) out.push({ mesh: b.mesh, bones: b.B });
    for (const q of PH.att) { if (q.hide) continue; const L = PH.last.get(q.e); if (q.frame) { const m = q.frame(q); if (!m) continue; q.B.set(m, 0); } else { if (!L) continue; const M = typeof q.M === 'function' ? q.M(q) : q.M; q.B.set(M4.mul(L.B.subarray(q.bone * 16, q.bone * 16 + 16), M), 0); } out.push({ mesh: q.mesh, bones: q.B }); }
  };
  /* devrilen ağaç: tabanı menteşe, ağırlık merkezi düşer (θ″ = 3g/2h · sin θ), yere çarpınca bir kez seker */
  PH.tree = (f, t) => { let s = PH.treeA; if (!s || s.f !== f) s = PH.treeA = { f, a: f.a0 || 0.035, w: 0.05, t, h: f.phH || 60, hit: false }; let d = Math.max(0, Math.min(0.1, t - s.t)); s.t = t; for (let i = 0; i < 8; i++) { const h = d / 8; s.w += (1.5 * PH.G / s.h * Math.sin(s.a) * 1.15 - s.w * 0.12) * h; s.a += s.w * h; if (s.a > 1.55) { s.a = 1.55; if (!s.hit && f.onHit) f.onHit(); s.hit = true; s.w = -s.w * 0.16; if (Math.abs(s.w) < 0.12) s.w = 0; } } return s.a; };

  /* ---------------- omuz kamerası ---------------- */
  const n1 = (t, s) => (D3.noise3(t, s, 0.37) - 0.5) * 2, fr = (t, s) => n1(t * 0.55, s) * 0.62 + n1(t * 1.4, s + 9) * 0.28 + n1(t * 3.7, s + 21) * 0.10; let cs = null;
  PH.shake = (k) => { PH.shk = Math.max(PH.shk || 0, k); };
  /* el: derece cinsinden salınım; yay: hedefi geriden izleyen kamera */
  PH.cam = (t, c, dt) => {
    const V = TR.V; let e = TR.eye.slice(), a = TR.at.slice(); if (c.lag) { const f = c.lag === true ? 1.6 : c.lag; if (!cs) cs = { e: e.map(v => [v, 0]), a: a.map(v => [v, 0]) }; const go = (S, T) => S.map((q, i) => { const w = 6.2832 * f, n = 4, h = dt / n; for (let k = 0; k < n; k++) { q[1] += (w * w * (T[i] - q[0]) - 2 * 0.9 * w * q[1]) * h + (T[i] - (S.o ? S.o[i] : T[i])) / dt * w * 1.8 * h; q[0] += q[1] * h; } return q[0]; }); const e2 = go(cs.e, e), a2 = go(cs.a, a); cs.e.o = e; cs.a.o = a; e = e2; a = a2; }
    const h = (c.hand === undefined ? 0.28 : c.hand), k = PH.shk || 0, d = V.sub(a, e), L = Math.hypot(...d), f = V.norm(d), r = V.norm(V.cross(f, [0, 1, 0])), u = V.cross(r, f), T = t + 40, amp = (h * 0.0175 + 0) * L, sk = k * 0.02 * L; PH.shk = k * Math.exp(-dt * 6.5); if (PH.shk < 0.01) PH.shk = 0;
    const yx = fr(T, 1) * amp + n1(T * 13, 5) * sk, yy = fr(T, 40) * amp * 0.8 + n1(T * 14, 77) * sk; TR.at = V.add(a, V.add(V.mul(r, yx), V.mul(u, yy))); const pm = h * 0.9; TR.eye = V.add(e, V.add(V.mul(r, fr(T * 0.8, 70) * pm), V.mul(u, fr(T * 0.8, 90) * pm * 0.7))); TR.roll = (c.roll || 0) + fr(T * 0.7, 120) * h * 0.012 + n1(T * 11, 33) * k * 0.010;
  };
})();
