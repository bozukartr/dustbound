'use strict';
/* ==========================================================
   FRONTIER'S END — yanan binanın görünüşü (yalnız 3B)
   Yanık, tutuştuğu pencereden bütün binaya yayılır (js/gl3d.js
   uBurn): duvar sararır, kor bir kenarla kömürleşir, camlar sırayla
   patlar, kapı yanar, çatı delinip mertekleri çıkar, sarkar ve
   çöker. Alev, duman ve korlar zamandan hesaplanır: tanecik
   listesini doldurmaz, telefonda sayıları azalır.
   Oyunun kuralı js/townfire.js'tedir; burası yalnız gösterir.
   ========================================================== */
const Burn = (() => {
  const h1 = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const rn = (v) => (Math.random() * 2 - 1) * v;
  const lite = () => typeof Pace !== 'undefined' && Pace.lite();
  const FALL = 0.95;   // çatının inişi (saniye)

  /* binanın kendi eksenlerinde ölçüsü: cephe +z; at(x, y, z) dünyaya çevirir. Pencere, kapı ve çatı kuralı js/scene3d.js ile aynı */
  function geo(b) {
    const [w, h] = Facade.dims(b), K = typeof BLook !== 'undefined' ? BLook.of(b) : null, gz = b.type === 'barn', W = w * TS, H = h * TS;
    const hw = (K && K.Hw) || (b.type === 'house' || b.type.startsWith('hs_') ? 34 : 38), o = Facade.point(b, 0, 0), ex = Facade.vector(b.facing, 1, 0), ez = Facade.vector(b.facing, 0, 1);
    const dx = (b.door.x - o[0]) * ex[0] + (b.door.y - o[1]) * ex[1], n = Math.max(1, Math.floor(w / 3)), rise = gz ? 0.3 * W : 0.25 * H, st = K && K.st ? K.st : 1, win = [];
    for (let k = 0; k < n; k++) { const x = (k + 0.5) * W / n; if (Math.abs(x - dx) >= 10) for (let s = 0; s < st; s++) win.push([x, s ? 14 + 19 * s : 11, s ? 26 + 19 * s : 25]); }
    return { W, H, hw, gz, rise, dx, win, ez, at: (x, y, z) => [o[0] + ex[0] * x + ez[0] * z, y, o[1] + ex[1] * x + ez[1] * z], top: (x, z) => hw + rise * (gz ? 1 - Math.abs(x - W / 2) / (W / 2) : 1 - Math.abs(z - H / 2) / (H / 2)) };
  }
  /* yanığın kaynağı ve yarıçapı: kaynak, ox'e en yakın pencere; yarıçap hasarla büyür, geri küçülmez */
  function origin(b, ox) {
    const g = geo(b); let q = [g.dx, 14]; for (const w of g.win) if (Math.abs(w[0] - ox * g.W) < Math.abs(q[0] - ox * g.W) || q[0] === g.dx) q = [w[0], w[1] + 5];
    const o = g.at(q[0], q[1], g.H - 1); let m = 0; for (const x of [0, g.W]) for (const z of [0, g.H]) for (const y of [0, g.hw + g.rise]) m = Math.max(m, reach(o, g.at(x, y, z))); return { g, o, R: m + 34 };
  }
  const reach = (a, p) => Math.hypot(p[0] - a[0], (p[1] - a[1]) * 0.8, (p[2] - a[2]) * 0.9);
  const radius = (O, d) => 8 + O.R * Math.pow(clamp(d / 0.92, 0, 1), 0.82);
  const seedOf = (b) => hash2(b.x, b.y, 31) * 9;

  /* sahnenin alev yerleri: pencereler, kapı, çatı ve döşeme. k: ocağın gücü (0-1), yanık oraya varınca büyür */
  function setup(S) {
    const b = S.b, O = origin(b, S.ox), g = O.g, L = [], add = (k, x, y, z, s) => { const p = g.at(x, y, z); L.push({ k: 0, t: k, l: [x, z], p, s, r: reach(O.o, p), sd: h1(L.length + 1, b.x + b.y * 3) * 40 }); };
    for (const w of g.win) add('win', w[0], w[1], g.H, (w[2] - w[1]) / 14); add('door', g.dx, 1, g.H, 1.4);
    const nx = Math.max(3, Math.round(g.W / 19)), nz = Math.max(3, Math.round(g.H / 19)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = (i + 0.5 + (h1(i, j) - 0.5) * 0.6) * g.W / nx, z = (j + 0.5 + (h1(j, i + 7) - 0.5) * 0.6) * g.H / nz; if ((i + j) % 2 === 0) add('roof', x, g.top(x, z), z, 0.8 + h1(i * 3, j) * 0.7); else add('in', x, 1, z, 1 + h1(i, j * 5) * 0.6); }
    S.v = { O, g, L, heat: clamp(S.f.h * 1.25, 0, 1), live: 1, sag: 0, fall: 0, roof: 1, t: 0, drop: 3, crk: 2, flare: 0, z: typeof G.floorZ === 'function' ? G.floorZ(b.door.x, b.door.y) : 0, q: new Float32Array(8), charT: 0 };
    const R = radius(O, S.f.d); for (const s of L) { s.on = R > s.r + 6; s.k = s.on ? 1 : 0; } return S.v;
  }
  const near = (S, r = 820) => { const C = G.cam || G.player, b = S.b; return dist2(C.x, C.y, (b.x + b.w / 2) * TS, (b.y + b.h / 2) * TS) < r * r; };

  /* ---------------- olaylar: cam patlar, tahta düşer, çatı iner ---------------- */
  function pop(S, s) {
    const v = S.v, d = v.g.ez, x = s.p[0], y = v.z + s.p[1] + 7, z = s.p[2]; v.flare = 1; s.fl = 1; Audio_.play('cup', { x, y: z, vol: 0.9, rate: 1.45, dist: 700 }); Audio_.play('debris', { x, y: z, vol: 0.35, rate: 1.9, dist: 600 });
    const n = lite() ? 9 : 26; for (let i = 0; i < n; i++) { const u = rn(4), f = 24 + Math.random() * 62; Phys.bit({ x: x + d[1] * u, y: y + rn(6), z: z + d[0] * u, vx: d[0] * f + rn(26), vy: 8 + Math.random() * 46, vz: d[1] * f + rn(26), s: 0.25 + Math.random() * 0.55, c: Math.random() < 0.6 ? [0.80, 0.90, 0.94] : [1.0, 0.78, 0.46], a: 0.9, k: 1, d: 2.4 + Math.random() * 3, rest: true, drag: 0.3 }); }
    for (let i = 0; i < (lite() ? 3 : 8); i++) Phys.bit({ x: x + rn(3), y: y + rn(4), z: z + 1, vx: d[0] * (20 + Math.random() * 34) + rn(8), vy: 14 + Math.random() * 22, vz: d[1] * (20 + Math.random() * 34) + rn(8), s: 3 + Math.random() * 3, a: 0.85, d: 0.5 + Math.random() * 0.3, g: -0.08, drag: 2.2, grow: 0.7, soft: 2, hot: 1.6 + Math.random(), in: 0.03 });
    S.pops = (S.pops || 0) + 1; Reflex.crack(x, z, 130, 0.9);
  }
  function sparks(x, y, z, n, k = 1) { if (lite()) n = Math.ceil(n * 0.35); for (let i = 0; i < n; i++) Phys.bit({ x: x + rn(5 * k), y: y + rn(2), z: z + rn(5 * k), vx: rn(34 * k), vy: (18 + Math.random() * 62) * (0.6 + k * 0.4), vz: rn(34 * k), s: 0.36 + Math.random() * 0.2, c: [2.6, 1.25, 0.38], k: 3, d: 0.6 + Math.random() * 1.3, g: 0.12, drag: 0.7, glow: 1, tail: 0.03, swirl: 36, air: 0.8 }); }
  function plank(S) {
    const v = S.v, L = v.L.filter(s => s.t === 'roof' && s.on); if (!L.length) return; const s = pick(L), g = v.g, d = g.ez, u = rn(g.W * 0.42), p = g.at(g.W / 2 + u, g.hw - 1, g.H + 3), f = 8 + Math.random() * 16;
    Phys.chunk([1.6 + Math.random() * 2.6, 0.4, 0.8], pick(['#1c1613', '#2a1f18', '#15110f']), [p[0], v.z + p[1], p[2]], [d[0] * f + rn(5), 6 + Math.random() * 10, d[1] * f + rn(5)], [rn(6), rn(6), rn(6)], { life: 14, rot: [rn(1), rn(3), rn(1)] });
    sparks(p[0], v.z + p[1], p[2], 16); sparks(s.p[0], v.z + s.p[1] + 2, s.p[2], 10); Audio_.play('hit_wood', { x: p[0], y: p[2], vol: 0.6, rate: 0.75, when: 0.55, dist: 600 });
    S.drops = (S.drops || 0) + 1;
  }
  function crash(S) {
    Reflex.crack(S.b.door.x, S.b.door.y, 190, 1.3);
    const v = S.v, g = v.g, n = lite() ? 3 : 7; G.fx.shake = Math.max(G.fx.shake || 0, 3); Audio_.play('tree_fall', { x: S.b.door.x, y: S.b.door.y, dist: 900 }); Audio_.play('debris', { x: S.b.door.x, y: S.b.door.y, dist: 900, rate: 0.7 });
    for (let i = 0; i < n; i++) { const p = g.at(rnd(6, g.W - 6), 0, rnd(6, g.H + 6)); Phys.dust(p[0], p[2], 9, 1.9); sparks(p[0], v.z + 14, p[2], 14, 1.8); }
    for (let i = 0; i < (lite() ? 8 : 22); i++) { const p = g.at(rnd(4, g.W - 4), rnd(6, 26), rnd(4, g.H - 2)); Phys.bit({ x: p[0], y: v.z + p[1], z: p[2], vx: rn(30), vy: 16 + Math.random() * 30, vz: rn(30), s: 9 + Math.random() * 7, c: [0.20, 0.18, 0.17], a: 0.55, d: 2.4 + Math.random() * 2.4, g: -0.02, drag: 1.1, grow: 1.5, soft: 9, swirl: 14, air: 0.8, in: 0.1 }); }
    for (let i = 0; i < (lite() ? 5 : 16); i++) { const p = g.at(rnd(4, g.W - 4), rnd(8, 22), rnd(8, g.H + 2)); Phys.bit({ x: p[0], y: v.z + p[1], z: p[2], vx: rn(18), vy: 34 + Math.random() * 46, vz: rn(18), s: 6 + Math.random() * 6, a: 0.9, d: 0.8 + Math.random() * 0.7, g: -0.1, drag: 1.4, grow: 0.5, soft: 3, hot: 0.9 + Math.random() * 0.8, in: 0.05, swirl: 24 }); }
    for (let i = 0; i < 3; i++) { const p = g.at(g.W * (0.2 + 0.3 * i) + rn(8), 0, g.H + rnd(6, 16)); Juice.decals.push({ x: p[0], y: p[2], r: rnd(9, 14), seed: Math.random() * 1000, age: 0, life: 420 }); } while (Juice.decals.length > 20) Juice.decals.shift();
    for (let i = 0; i < 6; i++) { const p = g.at(rnd(4, g.W - 4), g.hw, g.H + 2), d = g.ez; Phys.chunk([2 + Math.random() * 3, 0.5, 0.8], '#1a1411', [p[0], v.z + p[1], p[2]], [d[0] * 34 + rn(18), 14 + Math.random() * 26, d[1] * 34 + rn(18)], [rn(8), rn(8), rn(8)], { life: 20, rot: [rn(2), rn(3), rn(2)] }); }
  }
  /* her kare (js/townfire.js fireFx). true: görüntüyü burası çizdi */
  function step(S, dt) {
    if (typeof Phys === 'undefined' || !Phys.on) return false;
    const v = S.v || setup(S), f = S.f, out = S.end === 'out', lost = S.end === 'lost', e = (a, b, k) => a + (b - a) * (1 - Math.exp(-dt * k)); v.t += dt;
    v.heat = e(v.heat, S.end ? 0 : clamp(f.h * 1.3, 0, 1), S.end ? 1.1 : 1.6); if (S.end) v.live = Math.max(0, v.live - dt / (out ? 30 : 70)); v.flare = Math.max(0, v.flare - dt * 1.3);
    if (lost) { if (v.roof) { v.fall = Math.min(1, v.fall + dt / FALL); if (!v.hit && v.fall > 0.55) { v.hit = 1; if (near(S)) crash(S); } if (v.fall >= 1) { v.roof = 0; G.world.buildingDirty(S.b); } } } else if (!out) v.sag = clamp((f.d - 0.66) / 0.34, 0, 1) ** 2 * 0.2;
    const R = v.r = radius(v.O, f.d), vis = near(S); for (const s of v.L) { const c = R - s.r, was = s.on; if (!was && c > (s.t === 'win' ? 7 : s.t === 'door' ? 16 : s.t === 'in' ? 4 : 12)) { s.on = true; if (s.t === 'win' && vis && v.t > 0.5 && !S.end) pop(S, s); } if (s.fl) s.fl = Math.max(0, s.fl - dt * 1.1); s.k = e(s.k, s.on ? clamp(0.3 + c / 34, 0, 1) : 0, 0.8); if (s.wet) s.wet = Math.max(0, s.wet - dt * 0.35); }
    if (S.end || !vis) return true;
    if (f.d > 0.34 && f.h > 0.12 && (v.drop -= dt) < 0) { v.drop = rnd(4, 9) * (1.35 - f.d); plank(S); }
    if ((v.crk -= dt) < 0) { v.crk = rnd(0.5, 2.2) / (0.5 + v.heat); const s = pick(v.L.filter(q => q.on)) || v.L[0]; sparks(s.p[0], v.z + s.p[1] + 5, s.p[2], 7); }
    return true;
  }
  /* su çarpan yerde alev bir süre çekilir */
  function douse(S, x, y) { if (S.v) for (const s of S.v.L) if (dist2(s.p[0], s.p[2], x, y) < 34 * 34) s.wet = 1; }

  /* ---------------- çizim ---------------- */
  const STILL = new WeakMap();
  /* bina parçasının yanığı (js/view3d.js buildingState): [x, y, z, yarıçap, alev, hasar, soğuma, tohum]; yoksa null */
  function part(g, p) {
    const b = p.b, S = g._fireS; p.fall = 0;
    if (S && S.b === b && S.v && (!S.end || S.end === 'lost' || S.end === 'out')) {
      const v = S.v, q = v.q, o = v.O.o; q[0] = o[0]; q[1] = o[1]; q[2] = o[2]; q[3] = v.r || radius(v.O, S.f.d); q[4] = v.heat; q[5] = v.roof ? S.f.d : 0.62; q[6] = v.live; q[7] = seedOf(b); if (S.end === 'lost' && !v.roof) q[3] = 900;
      const wob = v.sag > 0.02 && !S.end ? Math.sin(v.t * 9) * Math.sin(v.t * 2.3) * 0.012 : 0; p.fall = S.end === 'lost' ? (v.roof ? 0.2 + 0.8 * v.fall * v.fall : 0) : v.sag + wob; return q;
    }
    const F = g.tfire, k = F && F.soot && F.soot.b === g.bKey(b) ? F.soot : null; if (!b.burnt && !k) return null;
    let q = STILL.get(b); const sig = b.burnt ? 1 : 2; if (!q || q.sig !== sig) { q = new Float32Array(8); if (b.burnt) q.set([b.door.x, 0, b.door.y, 900, 0, 0.62, 0, seedOf(b)]); else { const O = origin(b, k.o); q.set([O.o[0], O.o[1], O.o[2], radius(O, k.d), 0, k.d, 0, seedOf(b)]); } q.sig = sig; STILL.set(b, q); if (k && !b.soot) { b.soot = 1; g.world.buildingDirty(b); } } if (k) q[7] = seedOf(b) * (p.cut ? -1 : 1) - (p.cut ? 0.01 : 0); return q;   // eksi tohum: içerideyken eşya seçilsin diye is açılır
  }
  /* kapı kanadı: 0 sağlam, 1 kömürleşmiş, 2 yanıp gitmiş */
  function leaf(g, b) { if (b.burnt) return 2; const S = g._fireS; if (!S || S.b !== b || !S.v) { const q = b.soot && STILL.get(b); return q && q[3] - reach(q, [b.door.x, 1, b.door.y]) > 2 ? 1 : 0; } const s = S.v.L.find(q => q.t === 'door'); if (!s) return 0; const c = (S.v.r || 0) - s.r; return c > 46 ? 2 : c > 2 ? 1 : 0; }

  const C = [0, 0, 0];
  function bits(g, B, n, OX, OZ) {
    const S = g._fireS; if (!S || !S.v || !near(S)) return n;
    const v = S.v, L = v.L, T = g.t % 1000, lt = lite(), W = FX.wind || { x: 0, y: 0 }, wx = W.x * 22, wz = W.y * 22, heat = v.heat, pit = S.end === 'lost' ? 0.55 : 1;
    // duman: ocaklardan kalkan yumaklar yükselir, açılır, rüzgârla yatar; dibi alevden kızarır
    const sm = clamp(S.end ? S.fs * 0.75 : 0.25 + heat * 0.9, 0, 1), act = L.filter(s => s.k > 0.12); if (sm > 0.02 && act.length) {
      const N = Math.round((lt ? 14 : 42) * (0.35 + 0.65 * sm)), LIFE = 6.2, steam = S.end === 'out' ? 0.42 : 0; for (let i = 0; i < N; i++) {
        const u = T / LIFE + i / N, cy = Math.floor(u), a = u - cy, s = act[Math.floor(h1(cy * 7 + i, 3) * act.length)], h = h1(cy, i * 5 + 1), top = s.t === 'win' || s.t === 'door' ? s.p[1] + 14 : s.p[1] + 8 * pit, rise = a * (92 + 46 * h) * (0.7 + 0.5 * sm), dr = a * a * 1.7 + a * 0.4;
        const al = Math.min(1, a * 7) * Math.pow(1 - a, 1.05) * (0.44 + 0.34 * sm), glow = Math.max(0, 1 - a * 5.5) * heat, c = 0.13 + 0.10 * a + 0.05 * h + steam * (0.5 + a * 0.5);
        n = B.add(n, s.p[0] + wx * dr * 1.6 + Math.sin(u * 5 + i) * 5 * a + (h - 0.5) * 9 - OX, v.z + top + rise, s.p[2] + wz * dr * 1.6 + Math.cos(u * 4 + i * 2) * 5 * a - OZ, (6 + 25 * Math.sqrt(a)) * (0.75 + 0.5 * h) * (0.7 + 0.35 * sm), c + glow * 0.62, c * 0.95 + glow * 0.22, c * 0.9 + glow * 0.05, al, 0, 0, 0, 0, 7, h * 40 + i, 0);
      }
    }
    // alev dilleri: pencerede dışarı yalar, çatıda ve döşemede ayağa kalkar
    if (heat > 0.03) {
      const D = B.data, d = v.g.ez, put = (x, y, z, s, bx, by, bz, a, hot, sd) => { const m = n; n = B.add(n, x - OX, v.z + y, z - OZ, s, 1, 1, 1, a, bx, by, bz, 10, hot, sd, 1); if (n > m) D[m * 16 + 15] = T * (0.92 + (sd % 1) * 0.3) + sd * 3; };
      for (const s of L) {
        const k = s.k * heat * (1 - 0.8 * (s.wet || 0)) * (1 + 0.9 * (s.fl || 0)); if (k < 0.05 || (S.end === 'lost' && s.t === 'roof')) continue; const fl = 0.86 + 0.14 * Math.sin(T * 7.3 + s.sd) + 0.08 * Math.sin(T * 17 + s.sd * 2), [x, y, z] = s.p, a = Math.min(1, k * 2.4);
        if (s.t === 'win' || s.t === 'door') {
          const q = s.t === 'door', hh = (q ? 24 : 15) * (0.6 + 0.4 * Math.min(1.4, k)) * fl; put(x + d[0] * 0.6, y + 2, z + d[1] * 0.6, q ? 8.5 : 6.6, d[0] * 2 + wx * 0.05, hh * 1.15, d[1] * 2 + wz * 0.05, a, 1, s.sd);
          if (k > 0.3) { put(x + d[0] * 2.4 + d[1] * 1.6, y + (q ? 17 : 9), z + d[1] * 2.4 + d[0] * 1.6, 7.4 * Math.min(1.3, 0.5 + k * 0.6), d[0] * 5 + wx * 0.22, (15 + 13 * k) * fl, d[1] * 5 + wz * 0.22, a, 0.75, s.sd + 5); if (!lt) put(x + d[0] * 3.2 - d[1] * 2.2, y + (q ? 20 : 12), z + d[1] * 3.2 - d[0] * 2.2, 5.4, d[0] * 6 + wx * 0.26, (11 + 10 * k) / fl, d[1] * 6 + wz * 0.26, a * 0.9, 0.6, s.sd + 11); }
        } else {
          const r = s.t === 'roof', H = (r ? 13 + 21 * k : 17 + 24 * k) * s.s * fl, w = (r ? 9.5 : 11.5) * s.s * (0.55 + 0.45 * Math.min(1.2, k)), y0 = r ? y - 3 - v.sag * 40 : y + 1; put(x, y0, z, w, wx * 0.34 + Math.sin(T * 1.7 + s.sd) * 2.4, H, wz * 0.34 + Math.cos(T * 1.3 + s.sd) * 1.6, a, r ? 0.85 : 1, s.sd);
          if (!lt || (s.sd | 0) % 3 === 0) put(x + 5 * Math.sin(s.sd), y0, z + 4 * Math.cos(s.sd), w * 0.7, wx * 0.4 + Math.sin(T * 2.3 + s.sd) * 3, H * 0.62 / fl, wz * 0.4, a, 0.7, s.sd + 7);
        }
      }
    }
    // kor taneleri: dumanla döne döne yükselir
    const em = Math.max(heat, S.end ? v.live * 0.3 * (S.end === 'lost' ? 1 : 0.4) : 0); if (em > 0.05 && act.length) {
      const N = Math.round((lt ? 14 : 46) * em), LIFE = 3.1; for (let i = 0; i < N; i++) {
        const u = T / LIFE + i / N + 0.37, cy = Math.floor(u), a = u - cy, s = act[Math.floor(h1(cy * 3 + i, 9) * act.length)], h = h1(cy + 2, i * 7), r = 3 + 13 * a, w = u * 9 * (h > 0.5 ? 1 : -1) + i, tw = 0.65 + 0.35 * Math.sin(T * 23 + i * 5);
        n = B.add(n, s.p[0] + wx * a * a * 1.9 + Math.cos(w) * r * h - OX, v.z + s.p[1] * pit + 6 + a * (62 + 58 * h), s.p[2] + wz * a * a * 1.9 + Math.sin(w) * r * h - OZ, 0.62 + 0.4 * h, 2.6, 1.25 - 0.6 * a, 0.36 - 0.24 * a, Math.min(1, a * 9) * (1 - a) * tw * 1.2, 0, 0, 0, 2, 0.5, 0, 1);
      }
    }
    return n;
  }
  /* yangının ışığı: tutuşan yerlerin ortası ve cephe; cam patlayınca parlar (js/groundwork.js lampsIn) */
  function lights(S, fn) {
    const v = S.v; if (!v) return false; const h = Math.max(v.heat, S.end === 'lost' ? v.live * 0.3 : 0); if (h < 0.05) return true; const g = v.g, L = v.L.filter(s => s.k > 0.2 && s.t !== 'in'); if (!L.length) return true;
    let x = 0, z = 0, m = 0; for (const s of L) { x += s.l[0] * s.k; z += s.l[1] * s.k; m += s.k; } const c = [1.0, 0.50, 0.19], k = h * (1 + v.flare * 0.5), f = g.at(x / m, 0, g.H + 16), q = g.at(x / m, 0, z / m);
    fn({ x: f[0], y: f[2], id: 1, h: 16, r: 120 + 120 * h, c, k: [0.42 * k, 1.5 * k], fl: 0.13 }); fn({ x: q[0], y: q[2], id: 2, h: g.hw + 26, r: 150 + 110 * h, c, k: [0.3 * k, 1.15 * k], fl: 0.1 }); return true;
  }
  return { geo, origin, radius, setup, step, douse, part, leaf, bits, lights, near, get lite() { return lite(); } };
})();
