'use strict';
/* ==========================================================
   FRONTIER'S END — yananların görünüşü (yalnız 3B)
   Alev dilleri yanan gövdeyi kemik kemik izler, koşunca geriye
   yatar; altından kömürleşme yayılır (js/gl3d.js uBurn, küçük
   gövdeler için uBurnS ölçeğiyle). Yanan ağaç sahneden ayrılıp
   kendi modeliyle çizilir: yaprakları yanıp gider, gövde kararır.
   Alev, duman ve kor zamandan hesaplanır, tanecik listesi dolmaz.
   Kurallar js/blaze.js'tedir; burası yalnız gösterir.
   ========================================================== */
const Blaze = (() => {
  const h1 = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const rn = (v) => (Math.random() * 2 - 1) * v, lite = () => typeof Pace !== 'undefined' && Pace.lite(), on = () => typeof Phys !== 'undefined' && Phys.on;
  const hands = [];  // elde ve havada yanan küçük alevler: [x, y, z, boy, hız x, hız z] (meşale, çakmak, kibrit, molotof)
  const live = [];   // bu karede çizilen yananlar: { p: [[x, y, z, boy], …], h, sd, vx, vz, w }
  const TREES = new Map();   // karo → { mesh, H, R }
  // insanda alevin tuttuğu yerler: kemik, kemiğin çizim uzayındaki yeri, boy (js/models3d.js iskelet sırası)
  const MAN = [[2, 0.4, 14.2, 0, 1.3], [1, 0.1, 9.6, 0, 1.1], [3, 0, 19.6, 0, 0.85], [5, 0.3, 11, -4.2, 0.7], [7, 0.3, 11, 4.2, 0.7], [9, 0, 5, -1.8, 0.72], [11, 0, 5, 1.8, 0.72], [2, -0.9, 16.4, 0, 0.95]];
  const xf = (B, b, x, y, z) => { const o = b * 16; return [B[o] * x + B[o + 4] * y + B[o + 8] * z + B[o + 12], B[o + 1] * x + B[o + 5] * y + B[o + 9] * z + B[o + 13], B[o + 2] * x + B[o + 6] * y + B[o + 10] * z + B[o + 14]]; };

  /* çizilen modele yanık işler ve alevin yerlerini toplar. out[i0…]: bu varlığın modelleri; D: gövdenin en uzak noktası */
  function mark(e, k, out, i0, sc) {
    const f = e.fire, ch = e.char || 0, w = k === 'wagon' || k === 'car', x = w ? e.bx : e.x, y = w ? e.by : e.y, d = e.def || null, D = k === 'h' ? 15 : w ? 32 : k === 'horse' ? 30 : d ? Math.max(7, d.len * 1.05) : 14, S = clamp(66 / D, 1.6, 5.2), z = G.world.groundZ(x, y);
    const q = e._bq || (Phys.hide ? (Phys.hide(e, '_bq', new Float32Array(9)), e._bq) : (e._bq = new Float32Array(9))); q[0] = x - sc.OX; q[1] = z + (e.dead ? 3 : D * 0.55); q[2] = y - sc.OZ; q[3] = Math.max(0.1, (D + 46 / S) * Math.pow(ch, 0.75) + (f ? 2 : 0)); q[4] = f ? f.h * 0.8 : 0; q[5] = 0; q[6] = f ? f.h : 0; q[7] = ((e.id || 0) * 0.731) % 9; q[8] = S;
    for (let i = i0; i < out.length; i++) out[i].burn = q;
    if (!f) return; const B = out[i0].bones, P = [], px = e._bx === undefined ? x : e._bx, py = e._by === undefined ? y : e._by; const dt = Math.max(0.008, Phys.S.dt || 0.016), vx = clamp((x - px) / dt, -160, 160), vz = clamp((y - py) / dt, -160, 160); e._bx = x; e._by = y;
    if (k === 'h') for (const [b, a, h, c, s] of MAN) { const p = xf(B, b, a, h, c); p.push(s); P.push(p); }
    else if (w) for (const [a, h, c, s] of [[-9, 8, -3.4, 1.5], [-9, 8, 3.4, 1.4], [-2, 9, 0, 1.8], [5, 8, -3.2, 1.5], [6, 8, 3.2, 1.4], [-6, 4, 0, 1.2], [1, 13, 0, 1.3]]) { const p = xf(B, 0, a, h, c); p.push(s); P.push(p); }
    else { const hs = k === 'horse' || d && d.shape === 'horse', L = hs ? 11 : d ? d.len * 0.46 : 6, H = hs ? 18.5 : d ? D3.animalWaterline(d, e.type) * 1.12 : 6, s = hs ? 1.35 : clamp((d ? d.len : 9) / 11, 0.4, 1.6), n = L < 5 ? 3 : 5; for (let i = 0; i < n; i++) { const u = (i / (n - 1) - 0.5) * 2, p = xf(B, hs ? 1 : 0, u * L, H * (1 - 0.12 * Math.abs(u)), (i % 2 ? 1 : -1) * L * 0.1); p.push(s * (1 - 0.18 * Math.abs(u))); P.push(p); } }
    live.push({ p: P, h: f.h, sd: f.sd, vx, vz, w: w ? 1.5 : 1, base: z });
  }
  function begin() { live.length = 0; hands.length = 0; }
  /* elde yanan alev: p modelin o karedeki ucu; ışığı da buradan çıkar (js/firetools.js toolLights) */
  function torch(e, p, s, sc) { const x = p[0] + sc.OX, y = p[2] + sc.OZ, dt = Math.max(0.008, Phys.S.dt || 0.016), q = e._fl3, k = q && G.t - q.t < 0.3; const vx = k ? lerp(q.vx, clamp((x - q.x) / dt, -140, 140), 0.25) : 0, vy = k ? lerp(q.vy, clamp((y - q.y) / dt, -140, 140), 0.25) : 0; if (!k || q.s <= s || q.t !== G.t) e._fl3 = { x, y, z: p[1] - G.world.groundZ(x, y), t: G.t, vx, vy, s }; hands.push([p[0], p[1], p[2], s, vx, vy]); }
  /* yanan kişi koşarken kollarını savurur, gövdesini büker; sıcağa yaklaşan oyuncu sol kolunu yüzüne siper eder */
  function arms(p, e, ang, t, ph) {
    if (e.fire && !e.dead) {
      const k = Math.min(1, e.fire.t * 4), a = Math.sin(t * 13 + ph), b = Math.sin(t * 10.3 + ph * 2), mix3 = (i, v) => { const q = p[i] || (p[i] = [0, 0, 0]); for (let j = 0; j < 3; j++) q[j] += (v[j] - q[j]) * k; };
      mix3(4, [-0.9 - 0.35 * b, 0, 1.75 + 0.65 * a]); mix3(5, [0, 0, 0.7 + 0.45 * b]); mix3(6, [0.9 + 0.35 * a, 0, 1.75 - 0.65 * b]); mix3(7, [0, 0, 0.7 - 0.45 * a]);
      p[2] = p[2] ? p[2].slice() : [0, 0, 0]; p[2][0] += 0.14 * a * k; p[2][1] += 0.2 * b * k; p[2][2] -= 0.12 * k; p[3] = p[3] ? p[3].slice() : [0, 0, 0]; p[3][2] += 0.3 * k; p[3][1] += 0.3 * a * k; return;
    }
    const s = e.shield || 0; e._sh = (e._sh || 0) + (s - (e._sh || 0)) * 0.18; const k = clamp((e._sh - 0.1) * 2.1, 0, 1); if (k < 0.02) return; const d = clamp(angDiff(ang, e.shieldA || 0), -1.7, 1.7), j = 0.04 * Math.sin(t * 7), off = Math.abs(angDiff(ang, e.shieldA || 0)) > 2.2 ? 0.25 : 1;
    for (const [i, v] of [[4, [0.35 + d * 0.25, 0, 2.05 + j]], [5, [0.75, 0, 1.55]]]) { const q = p[i] ? p[i].slice() : [0, 0, 0]; for (let n = 0; n < 3; n++) q[n] += (v[n] - q[n]) * k * off; p[i] = q; }
    p[2] = p[2] ? p[2].slice() : [0, 0, 0]; p[2][2] += 0.14 * k * off; p[2][1] -= d * 0.2 * k; p[3] = p[3] ? p[3].slice() : [0, 0, 0]; p[3][1] += d * 0.3 * k * off; p[3][2] -= 0.16 * k * off;
  }

  /* ---------------- yanan ağaç, çalı, saman ---------------- */
  function trees(K, g) {
    if (TREES.size) for (const [i, t] of TREES) if (!g.blz || !g.blz.some(q => q.i === i)) { t.mesh?.dispose(); TREES.delete(i); }
    if (!g.blz) return; const { OX, OZ } = K.sc, W = g.world; for (const q of g.blz) {
      if (q.i === undefined || dist2(q.x, q.y, g.player.x, g.player.y) > 760 * 760) continue;
      let t = TREES.get(q.i); if (!t) { const tx = q.i % WW, ty = Math.floor(q.i / WW), keep = W.fireTiles; W.fireTiles = null; let r = null; try { r = D3.objectsPart(D3.renderer.gl, W, tx, ty, tx + 1, ty + 1); } finally { W.fireTiles = keep; } const age = hash2(tx, ty, W.seed ^ (q.o === O.OAK || q.o === O.BIRCH || q.o === O.APPLE ? 82 : 83)), con = q.o === O.PINE || q.o === O.SNOWPINE || q.o === O.CYPRESS;
        t = { mesh: r && r.mesh, con, H: q.k !== 'tree' ? 7 : q.o === O.DEAD ? 24 : con ? 38 + 30 * age : 34 + 26 * age, R: q.k !== 'tree' ? 5 : q.o === O.DEAD ? 4 : con ? 9 + 6 * age : 11 + 9 * age, q: new Float32Array(9) }; TREES.set(q.i, t); }
      q.H = t.H; q.R = t.R; if (!t.mesh) continue; const h = W.groundZ(q.x, q.y), S = q.k === 'tree' ? 1.35 : 4, B = t.q; B[0] = q.x - OX; B[1] = h + (q.k === 'tree' ? t.H * 0.12 : 1); B[2] = q.y - OZ; B[3] = Math.max(0.1, (t.H + t.R + 46 / S) * Math.pow(q.ch, 0.8)); B[4] = q.h; B[5] = 1; B[6] = q.h; B[7] = q.sd % 9; B[8] = S;
      const bones = K.bones(); K.next(); bones.set(D3.M4.translate(-OX, 0, -OZ), 0); K.out.push({ mesh: t.mesh, bones, burn: B });
    }
  }

  /* ---------------- alev, duman, kor ---------------- */
  function bits(g, B, n, OX, OZ) {
    if (!live.length && !hands.length && !(g.blz && g.blz.length)) return n; const T = g.t % 1000, lt = lite(), W = FX.wind || { x: 0, y: 0 }, wx = W.x * 22, wz = W.y * 22, D = B.data, C = g.cam || g.player;
    const put = (x, y, z, s, bx, by, bz, a, hot, sd) => { const m = n; n = B.add(n, x, y, z, s, 1, 1, 1, a, bx, by, bz, 10, hot, sd, 1); if (n > m) D[m * 16 + 15] = T * (0.95 + (sd % 1) * 0.35) + sd * 3; };
    const smoke = (x, y, z, r, H, k, sd, N) => { for (let i = 0; i < N; i++) { const u = T / 3.6 + i / N + sd, cy = Math.floor(u), a = u - cy, h = h1(cy, i * 5 + sd), dr = a * a * 1.7 + a * 0.4, c = 0.12 + 0.1 * a + 0.05 * h, gl = Math.max(0, 1 - a * 5) * k; n = B.add(n, x + wx * dr + Math.sin(u * 5 + i) * r * a, y + a * H * (0.8 + 0.4 * h), z + wz * dr + Math.cos(u * 4 + i * 2) * r * a, (r * 0.55 + r * 1.7 * Math.sqrt(a)) * (0.7 + 0.5 * h), c + gl * 0.6, c * 0.95 + gl * 0.2, c * 0.9 + gl * 0.05, Math.min(1, a * 7) * Math.pow(1 - a, 1.1) * 0.6 * k, 0, 0, 0, 0, 5, h * 9 + i, 0.5 * gl); } };
    const ember = (x, y, z, r, H, k, sd, N) => { for (let i = 0; i < N; i++) { const u = T / 1.9 + i / N + sd, cy = Math.floor(u), a = u - cy, h = h1(cy + 2, i * 7 + sd), w = u * 9 * (h > 0.5 ? 1 : -1) + i; n = B.add(n, x + wx * a * a * 1.6 + Math.cos(w) * r * h, y + a * H * (0.6 + 0.6 * h), z + wz * a * a * 1.6 + Math.sin(w) * r * h, 0.38 + 0.3 * h, 2.6, 1.25 - 0.6 * a, 0.36 - 0.24 * a, Math.min(1, a * 9) * (1 - a) * k, 0, 0, 0, 2, 0.5, 0, 1); } };
    for (let i = 0; i < hands.length; i++) {
      const [x, y, z, s, vx, vz] = hands[i], sd = 3.3 + i * 7.1, bx = clamp(-vx * 0.05, -7, 7) * s + wx * 0.12 * s, bz = clamp(-vz * 0.05, -7, 7) * s + wz * 0.12 * s, fl = 0.86 + 0.14 * Math.sin(T * 9.1 + sd) + 0.07 * Math.sin(T * 21 + sd), h = (s > 0.8 ? 6.4 : 8.2 * s) * fl;
      put(x, y - 0.8 * s, z, 2.5 * s, bx + Math.sin(T * 3.1 + sd) * 0.5 * s, h, bz, 1, 1, sd); put(x + Math.sin(sd) * 0.5 * s, y - 0.3 * s, z, 1.9 * s, bx * 1.2, h * 0.74, bz * 1.2, 1, 0.8, sd + 4); if (s < 0.4) { n = B.add(n, x, y + 1.2 * s, z, 3.1 * s, 1.9, 1.25, 0.55, 0.7, 0, 0, 0, 2, 0, 0, 1); continue; }
      if (s > 0.8) { smoke(x + bx, y + 6, z + bz, 1.5, 17, 0.4, sd, lt ? 2 : 5); ember(x, y + 1, z, 1.6, 17, 0.9, sd, lt ? 2 : 5); }
    }
    for (const e of live) {
      const k = e.h, bx = clamp(-e.vx * 0.075, -11, 11) + wx * 0.1, bz = clamp(-e.vz * 0.075, -11, 11) + wz * 0.1; let j = 0, mx = 0, my = 0, mz = 0;
      for (const [x, y, z, s] of e.p) { const sd = e.sd + j * 3.7, fl = 0.84 + 0.16 * Math.sin(T * 8.1 + sd) + 0.08 * Math.sin(T * 19 + sd * 2), h = (5.5 + 8.5 * k) * s * fl; put(x, y - 1.6 * s, z, (2.7 + 1.5 * k) * s, bx * s + Math.sin(T * 3 + sd) * 0.7, h, bz * s, Math.min(1, k * 2.6), 0.85, sd); if (!lt && j % 2 === 0) put(x + Math.sin(sd) * 1.6 * s, y - 0.6, z + Math.cos(sd) * 1.6 * s, 1.9 * s * (0.6 + 0.4 * k), bx * 1.2 * s, h * 0.72, bz * 1.2 * s, Math.min(1, k * 2), 0.6, sd + 9); mx += x; my += y; mz += z; j++; }
      mx /= j; my /= j; mz /= j; const r = 3.2 * e.w; smoke(mx + bx * 0.8, my + 7, mz + bz * 0.8, r, 34 * e.w, 0.35 + 0.65 * k, e.sd, lt ? 4 : 9); ember(mx, my + 3, mz, r * 1.6, 30 * e.w, k, e.sd, lt ? 3 : 8);
    }
    for (const q of g.blz || []) {
      if (q.h < 0.04 || dist2(q.x, q.y, C.x, C.y) > 620 * 620) continue; const X = q.x - OX, Z = q.y - OZ, Y = g.world.groundZ(q.x, q.y), k = q.h;
      if (q.k === 'pool') {   // yerdeki ateş: kenarı alçak, ortası yüksek
        const N = lt ? 9 : 19; for (let i = 0; i < N; i++) { const a = i * 2.399 + q.sd, r = q.r * 0.86 * Math.sqrt((i + 0.4) / N) * Math.min(1, 0.45 + q.t * 1.6), sd = q.sd + i * 5.3, fl = 0.8 + 0.2 * Math.sin(T * 7.7 + sd), m = 1 - 0.62 * r / q.r, h = (5 + 13 * m) * k * fl; put(X + Math.cos(a) * r, Y + 0.3, Z + Math.sin(a) * r * 0.94, 4.4 * (0.65 + 0.5 * m), wx * 0.22 + Math.sin(T * 2 + sd), h, wz * 0.22, Math.min(1, k * 2.2), 0.9, sd); }
        smoke(X, Y + 12, Z, q.r * 0.42, 52, 0.3 + 0.6 * k, q.sd, lt ? 5 : 12); ember(X, Y + 4, Z, q.r * 0.6, 40, k, q.sd, lt ? 4 : 11); continue;
      }
      if (q.k === 'oil') {   // petrol: yerden tepeye gür alev sütunu, üstünde kara duman direği. e: [dx, dy, alt, üst, alt yarıçap, üst yarıçap, boy]
        let hi = 0; q.e.forEach(([ex, ez, y0, y1, r0, r1, s], j) => {
          const N = Math.round((lt ? 7 : 17) * (q.e.length > 1 ? 0.6 : 1)); hi = Math.max(hi, y1);
          for (let i = 0; i < N; i++) { const u = (i + 0.4) / N, sd = q.sd + i * 4.3 + j * 11, a = i * 2.399 + sd, r = (r0 + (r1 - r0) * u) * (0.35 + 0.65 * h1(i, sd)), fl = 0.84 + 0.16 * Math.sin(T * 8.3 + sd) + 0.09 * Math.sin(T * 18 + sd); put(X + ex + Math.cos(a) * r + wx * 0.5 * u, Y + y0 + (y1 - y0) * u, Z + ez + Math.sin(a) * r + wz * 0.5 * u, s * (0.6 + 0.4 * k) * (1.08 - 0.35 * u), wx * 0.45 + Math.sin(T * 2.1 + sd) * 2, (15 + 15 * (1 - u)) * k * fl * s / 7, wz * 0.45 + Math.cos(T * 1.7 + sd), Math.min(1, k * 2.4), 0.95, sd); }
        });
        smoke(X, Y + hi * 0.8, Z, 9 + q.r * 0.35, 190, 0.5 + 0.6 * k, q.sd, lt ? 9 : 26); smoke(X + 3, Y + hi * 0.5, Z, 7 + q.r * 0.4, 120, 0.4 + 0.6 * k, q.sd + 0.37, lt ? 5 : 14); ember(X, Y + hi * 0.4, Z, 9 + q.r * 0.5, 95, k, q.sd, lt ? 6 : 20); continue;
      }
      const H = q.H || 7, R = q.R || 5, tree = q.k === 'tree', up = clamp(q.ch * 2.6, 0.16, 1), N = tree ? (lt ? 6 : 15) : (lt ? 3 : 6), leaf = tree ? clamp(1.25 - q.ch * 0.95, 0.25, 1) : 1;
      for (let i = 0; i < N; i++) { const u = (i + 0.5) / N, sd = q.sd + i * 4.1, a = i * 2.399 + q.sd, y = tree ? H * (0.1 + 0.82 * u * up) : 1 + 2 * h1(i, q.sd), crown = tree ? (u * up < 0.26 ? 0.16 : (q.o === O.PINE || q.o === O.SNOWPINE || q.o === O.CYPRESS ? 1.05 - u * up * 0.85 : Math.sin(Math.PI * clamp(u * up * 1.05 - 0.12, 0, 1)))) : 0.7, r = R * crown * (0.62 + 0.45 * h1(i, 3 + q.sd)) * leaf, fl = 0.84 + 0.16 * Math.sin(T * 7.1 + sd) + 0.08 * Math.sin(T * 16 + sd), s = tree ? 5.4 + 3.4 * crown : 3.4; put(X + Math.cos(a) * r, Y + y, Z + Math.sin(a) * r, s * (0.55 + 0.45 * k), wx * 0.3 + Math.sin(T * 1.9 + sd) * 1.6, (tree ? 12 + 13 * crown : 11) * k * fl, wz * 0.3 + Math.cos(T * 1.5 + sd), Math.min(1, k * 2.2), 0.85, sd); }
      smoke(X, Y + (tree ? H * 0.75 * up + 8 : 8), Z, tree ? R * 0.62 : 3, tree ? 74 : 36, 0.3 + 0.6 * k, q.sd, lt ? 5 : tree ? 14 : 7); ember(X, Y + H * 0.4 * up, Z, R * 0.8, tree ? 66 : 28, k, q.sd, lt ? 4 : tree ? 14 : 5);
    }
    return n;
  }

  /* ---------------- tek seferlik efektler ---------------- */
  const gz = (x, y) => typeof G.floorZ === 'function' && G.world.indoorPx(x, y) ? G.floorZ(x, y) : G.world.groundZ(x, y);
  // suya giren alevin buharı
  function steam(x, y, r) { if (!on()) { G.parts.burst('smoke', x, y, 6, 18, 0.8, 3, '220,225,230'); return; } const z = gz(x, y); for (let i = 0; i < (lite() ? 5 : 13); i++) Phys.bit({ x: x + rn(r), y: z + 3 + Math.random() * 8, z: y + rn(r), vx: rn(8), vy: 14 + Math.random() * 20, vz: rn(8), s: 3 + Math.random() * 2, c: [0.93, 0.94, 0.95], a: 0.4, d: 1.1 + Math.random() * 0.6, g: -0.03, drag: 0.9, grow: 1.9, soft: 5, swirl: 16 }); }
  // sönen gövdeden kalkan son duman
  function puff(x, y, r) { if (!on()) { G.parts.burst('smoke', x, y, 5, 14, 0.9, 3, '70,64,60'); return; } const z = gz(x, y); for (let i = 0; i < (lite() ? 4 : 9); i++) Phys.bit({ x: x + rn(r), y: z + 3 + Math.random() * 9, z: y + rn(r), vx: rn(5), vy: 10 + Math.random() * 14, vz: rn(5), s: 2.6 + Math.random() * 2, c: [0.2, 0.19, 0.18], a: 0.42, d: 1.6 + Math.random(), g: -0.03, drag: 0.8, grow: 1.8, soft: 5, swirl: 12, wait: Math.random() * 0.5 }); }
  // molotofun kırılması: yeşil cam parçaları ve yayılan alev dalgası
  function glass(x, y) {
    if (!on()) { G.parts.burst('spark', x, y, 16, 70, 0.6, 1); return; } const z = gz(x, y), l = lite(); for (let i = 0; i < (l ? 10 : 26); i++) Phys.bit({ x: x + rn(3), y: z + 2 + Math.random() * 4, z: y + rn(3), vx: rn(80), vy: 18 + Math.random() * 60, vz: rn(80), s: 0.3 + Math.random() * 0.5, c: Math.random() < 0.7 ? [0.36, 0.62, 0.36] : [0.8, 0.92, 0.8], k: 1, d: 0.6 + Math.random() * 0.5, g: 1, drag: 0.4 });
    for (let i = 0; i < (l ? 7 : 20); i++) { const a = i / (l ? 7 : 20) * TAU + rn(0.3), v = 40 + Math.random() * 50; Phys.bit({ x, y: z + 2, z: y, vx: Math.cos(a) * v, vy: 8 + Math.random() * 26, vz: Math.sin(a) * v, s: 4 + Math.random() * 4, a: 0.9, d: 0.4 + Math.random() * 0.35, g: -0.1, drag: 2.6, grow: 0.4, soft: 2, hot: 1.1 + Math.random() * 0.5, fade: 0.8 }); } Juice.flashes.push({ x, y, t: 0.12 });
  }
  // çöken dalın, kasanın kor yağmuru
  function fallout(x, y, k = 1) {
    if (!on()) { G.parts.burst('spark', x, y - 8, 10, 40, 0.7, 1); return; } const z = gz(x, y); for (let i = 0; i < (lite() ? 10 : 26) * k; i++) Phys.bit({ x: x + rn(7 * k), y: z + 5 + Math.random() * 22, z: y + rn(7 * k), vx: rn(34), vy: rn(26) + 12, vz: rn(34), s: 0.4, c: [2.6, 1.2, 0.36], k: 3, d: 0.8 + Math.random(), g: 0.5, drag: 0.6, glow: 1, tail: 0.03, swirl: 14 });
    for (let i = 0; i < 4 * k; i++) Phys.chunk([1.6 + Math.random() * 2.4, 0.4, 0.5], pick(['#1c1613', '#2a1f18', '#15110f']), [x + rn(4), z + 8 + Math.random() * 12, y + rn(4)], [rn(22), 10 + Math.random() * 16, rn(22)], [rn(6), rn(6), rn(6)], { life: 16, rot: [rn(1), rn(3), rn(1)] });
  }
  /* yanmış arabanın enkazı: çökmüş şasi, demir çemberli dört teker (ikisi yerde), kömür tahtalar (js/remains.js 'cart') */
  function cart(m, car, seed) {
    const C = D3.C, M = D3.MAT, coal = C('#1d1815'), coal2 = C('#2a221d'), iron = C('#4a443f'), h = (a) => { const s = Math.sin(a * 91.7 + seed * 13.1) * 9973; return s - Math.floor(s); }; m.set({ mat: M.SOLID, flags: 0, bone: 0, wind: 0 });
    for (const z of [-5.4, 5.4]) m.tube([-15, 2.2 + (z > 0 ? 1.6 : 0), z], [14, 1.2 + (z > 0 ? 3.4 : 0.4), z * 0.92], 0.75, 0.6, coal, { seg: 6 });
    for (let i = 0; i < 7; i++) { const x = -13 + i * 4.1; if (h(i) > 0.28) m.tube([x, 3 + h(i + 3), -6.4], [x + 1.6 * (h(i + 9) - 0.5), 2.2 + 3 * h(i + 5), 6.6 * (0.35 + 0.65 * h(i + 7))], 0.62, 0.34, i % 2 ? coal : coal2, { seg: 5 }); }
    for (let i = 0; i < 5; i++) { const x = -12 + i * 5.4, z = i % 2 ? 7 : -7; m.tube([x, 2.5, z * 0.9], [x + 1.2, 5 + 7 * h(i + 20), z * (1 + 0.18 * h(i))], 0.55, 0.2, coal, { seg: 5 }); }
    const wheel = (x, y, z, r, flat, tilt) => { const N = 18; for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, b = (i + 1) / N * Math.PI * 2, p = (q) => flat ? [x + Math.cos(q) * r, y + Math.sin(q) * tilt * r, z + Math.sin(q) * r] : [x + Math.cos(q) * r, y + r + Math.sin(q) * r, z + Math.sin(q) * tilt * r]; m.tube(p(a), p(b), 0.42, 0.42, iron, { seg: 5 }); if (i % 3 === 0 && h(i + r) > 0.3) m.tube(flat ? [x, y, z] : [x, y + r, z], p(a), 0.4, 0.3, coal, { seg: 4 }); } };
    if (car) { for (const [x, z] of [[-9, -6.6], [-9, 6.6], [9, -6.6], [9, 6.6]]) wheel(x, 0, z, 3.4, 0, 0.12 * (z > 0 ? 1 : -1)); m.box(8, 5, 0, 4.4, 2.4, 4.4, C('#2c2724')); }
    else { wheel(-10.5, 0, -8.2, 5.6, 0, 0.2); wheel(9.5, 0, 8.4, 4.6, 0, -0.28); wheel(-11, 0.6, 12.5, 5.6, 1, 0.05); wheel(14, 0.6, -10.5, 4.6, 1, 0.06); }
  }
  return { mark, begin, arms, trees, torch, hands, bits, steam, puff, fallout, glass, cart, live, TREES };
})();
