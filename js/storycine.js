'use strict';
/* ==========================================================
   FRONTIER'S END — hikâye sinematikleri (Sully'nin Senedi)
   Bölüm geçişlerinde oynayan kısa 3D sahneler: varış sinematikleriyle
   aynı alçak poligon çizici, aynı post işlem ve piksel kademesi.
   Sahneler oyuncunun başladığı yerin doğasına göre (ova, kıyı, çöl,
   kurak bozkır, orman) renk ve bitki değiştirir; günün saati de
   (gündüz, akşam, gece, şafak) ışığı, göğü ve sisi belirler.
   ========================================================== */

(() => {
  const K = Cinema.kit, { M4, V, C, ease, cl01, flatW, Mesh } = K;

  const ENV = {
    plains: { g: ['#9aa04a', '#b89c4c', '#8a9a44', '#c8a858'], road: '#9a7c56', far: 'mountain', mc: ['#8a98a8', '#e8ecf0'] },
    coast:  { g: ['#7a9a50', '#6a8a48', '#86a458', '#70904a'], road: '#9a8a66', far: 'mountain', mc: ['#8a9aa8', '#eef2f4'] },
    desert: { g: ['#d08a52', '#c07a48', '#c89060', '#b87048'], road: '#b8784a', far: 'mesa' },
    dry:    { g: ['#b0a05a', '#a0904e', '#b8a868', '#98884a'], road: '#9a7c56', far: 'mountain', mc: ['#9aa0a8', '#eef0f2'] },
    forest: { g: ['#4a6a3a', '#3e5e34', '#56703e', '#46663a'], road: '#7a6a4a', far: 'mountain', mc: ['#6a7a88', '#eef2f6'] },
  };
  const treeKind = (env, R) => env === 'desert' ? (R.chance(0.6) ? 'saguaro' : 'dry') : env === 'forest' ? 'pine' : env === 'dry' ? (R.chance(0.45) ? 'dry' : 'oak') : 'oak';
  const TOD = {
    day:   { L: { dir: [0.5, 0.55, -0.6], amb: 0.55, dif: 0.75, ambC: '#b8c8e0', sunC: '#ffe8c0' }, sky: { top: '#5a8cc8', hor: '#f0dcb0', sun: [0.5, 0.3, -0.75], sunC: '#fff2c8', sunR: 0.045 }, fog: '#e4d8bc', fogD: 0.0042,
             grade: { lift: [0.02, 0.02, 0], gain: [1.05, 1, 0.92], sat: 1.05, con: 1.05 }, cloud: 0.45, cloudC: '#fff6e6' },
    dusk:  { L: { dir: [-0.2, 0.2, -1], amb: 0.42, dif: 0.85, ambC: '#8a70a0', sunC: '#ffa860' }, sky: { top: '#3a3060', hor: '#f09050', sun: [-0.15, 0.07, -1], sunC: '#ffc070', sunR: 0.07 }, fog: '#c87850', fogD: 0.005,
             grade: { lift: [0.05, 0.01, 0.05], gain: [1.1, 0.95, 0.86], sat: 1.12, con: 1.1 }, cloud: 0.38, cloudC: '#f09a80' },
    night: { L: { dir: [0.3, 0.6, 0.5], amb: 0.34, dif: 0.38, ambC: '#4a5a8a', sunC: '#a8b8e0' }, sky: { top: '#070a1c', hor: '#1e2848', sun: [0.35, 0.45, -0.75], sunC: '#e8ecff', sunR: 0.022 }, fog: '#141c30', fogD: 0.0065,
             grade: { lift: [0, 0.01, 0.04], gain: [0.85, 0.9, 1.06], sat: 0.82, con: 1.08 }, cloud: 0.22, cloudC: '#3a4a6a', stars: true },
    dawn:  { L: { dir: [0.6, 0.22, -0.7], amb: 0.5, dif: 0.7, ambC: '#a8a0c0', sunC: '#ffc8a0' }, sky: { top: '#4a6aa0', hor: '#f8c8a0', sun: [0.6, 0.08, -0.75], sunC: '#ffe0b0', sunR: 0.06 }, fog: '#e0c0b0', fogD: 0.0055, fogH: 4,
             grade: { lift: [0.04, 0.02, 0.04], gain: [1.06, 0.98, 0.95], sat: 0.98, con: 1.04 }, cloud: 0.5, cloudC: '#f8d0c0' },
  };
  const def = (o, R) => Object.assign({ env: 'plains', sully: randomLook('m', R), jack: randomLook('m', R) }, o || {});
  const light = (T) => ({ dir: V.norm(T.L.dir), amb: T.L.amb, dif: T.L.dif, ambC: C(T.L.ambC), sunC: C(T.L.sunC) });
  /* ışıktan etkilenmeyen parlak parçalar (fener, pencere, ateş) */
  const GLOW = { dir: [0, 1, 0], amb: 1, dif: 0, ambC: [1.25, 1.2, 1.1], sunC: [0, 0, 0] };

  /* Sahnenin ortak kurulumu: zemin, uzak dağlar, ağaçlar, gök */
  function base(R, opts, tod, hf, area, avoid) {
    const T = TOD[tod], E = ENV[opts.env] || ENV.plains, L = light(T);
    const m = new Mesh(L);
    const [x0, z0, x1, z1] = area;
    m.terrain(x0, z0, x1, z1, 5, hf, (x, z) => { const k = (hash2(x | 0, z | 0, 11) < 0.5 ? 0 : 1) + (Math.sin(x * 0.04 + z * 0.03) > 0.25 ? 2 : 0); return E.g[k]; });
    if (E.far === 'mesa') for (let k = 0; k < 8; k++) { const s = k % 2 ? 1 : -1; K.mesa(m, s * R.range(70, 220), R.range(-320, -120), R.range(30, 70), R.range(25, 55), R.range(20, 45), R); }
    else for (let k = 0; k < 6; k++) K.mountain(m, -360 + k * 140 + R.range(-30, 30), -360 - R.range(0, 80), R.range(80, 120), R.range(50, 95), E.mc[0], E.mc[1]);
    const nT = opts.env === 'forest' ? 120 : opts.env === 'desert' ? 50 : 45;
    for (let k = 0; k < nT; k++) {
      const x = R.range(x0 + 10, x1 - 10), z = R.range(z0 + 10, z1 - 10);
      if (avoid && avoid(x, z)) continue;
      K.tree(m, x, z, hf(x, z), R.range(0.9, opts.env === 'forest' ? 2 : 1.5), treeKind(opts.env, R), R);
    }
    const S = { L, m, E, T, static: [], sky: Object.assign({}, T.sky), fog: T.fog, fogD: T.fogD, fogH: T.fogH || 0, grade: T.grade, cloud: T.cloud, cloudC: T.cloudC };
    return S;
  }
  function finish(S, extra) { S.static.unshift(K.build(S.m)); if (extra) for (const e of extra) S.static.push(K.build(e)); return S; }
  /* yıldızlar: sabit piksel boyutlu uzak noktalar (bir kez eklenir) */
  function stars(S, R, add) {
    if (S._stars) return; S._stars = true;
    for (let k = 0; k < 160; k++) { const a = R.range(0, TAU), e = R.range(0.12, 1.2), r = 620; add([Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r * 0.8 + 40, Math.sin(a) * Math.cos(e) * r], [0, 0, 0], [0.95, 0.95, 1, R.range(0.5, 1)], -R.range(1, 2.2), 1e9); }
  }

  /* Ayakta ya da oturan biri (rider gövdesi + bacaklar) */
  function figure(m, look, x, y, z, ry, pose) {
    m.at(x, y, z, ry, () => {
      if (pose === 'sit') { K.rider(m, look, 0, 0.5, 0, true); return; }
      for (const s of [-1, 1]) { m.box(s * 0.13, 0, 0, 0.17, 0.85, 0.2, look.pants); m.box(s * 0.13, 0, 0.05, 0.19, 0.12, 0.3, '#1a120c'); }
      K.rider(m, look, 0, 0.85, 0, false);
    });
  }
  /* iki ağa (gölgeli + parlayan) aynı dönüşümle çizim */
  function at2(m, g, x, y, z, ry, fn) { m.at(x, y, z, ry, () => { const o = g.T; g.T = m.T; fn(); g.T = o; }); }
  /* geceleyin fener ya da ateş ışığında kalan kişiler */
  const warm = (amb) => ({ dir: V.norm([0.25, 0.55, 0.8]), amb: amb || 0.5, dif: 0.65, ambC: C('#7080b0'), sunC: C('#ffc080') });
  /* Çiftlik: ev ve verandası, ambar, kümes, çit, yel değirmeni, kuyu */
  function ranch(m, g, R, x, y, z, ry, night) {
    at2(m, g, x, y, z, ry, () => {
      m.box(0, 0, 0, 9, 3.6, 6.5, '#a07850'); m.roof(0, 3.6, 0, 9, 2, 6.5, '#6a4030', 0.5);
      m.box(0, 0, 4.6, 9, 0.25, 2.6, '#7a5a3a');                                   // veranda
      m.box(0, 3.0, 4.7, 9.4, 0.2, 2.9, '#5a3a22');
      for (const sx of [-4.2, -1.4, 1.4, 4.2]) m.box(sx, 0, 5.8, 0.2, 3.0, 0.2, '#4a3422');
      m.box(0, 0.2, 3.27, 1.1, 2.1, 0.1, '#2a1c12');
      const w = night ? g : m; w.box(-2.6, 1.2, 3.28, 1.2, 1.0, 0.06, night ? '#ffc870' : '#6a8aa0'); w.box(2.6, 1.2, 3.28, 1.2, 1.0, 0.06, night ? '#ffb860' : '#6a8aa0');
      m.box(3.4, 0, -1.5, 0.9, 6, 0.9, '#6a5a4a');                                  // baca
      // ambar
      m.at(-13, 0, -3, 0.15, () => { m.box(0, 0, 0, 7, 5, 9, '#8a2a20'); m.roof(0, 5, 0, 7, 2.6, 9, '#4a2a22', 0.4); m.box(0, 0, 4.55, 3, 3.6, 0.1, '#5a1a14'); m.box(0, 0, 4.6, 0.15, 3.6, 0.1, '#d8d0c0'); });
      // kümes
      m.at(9, 0, 6, -0.3, () => { m.box(0, 0.4, 0, 2.6, 1.4, 2, '#9a7a50'); m.roof(0, 1.8, 0, 2.6, 0.7, 2, '#5a3a22', 0.2); for (const [a, b] of [[-1.2, -0.9], [1.2, -0.9], [-1.2, 0.9], [1.2, 0.9]]) m.box(a, 0, b, 0.15, 0.4, 0.15, '#4a3422'); });
      // yel değirmeni
      m.at(14, 0, -6, 0, () => { for (const [a, b] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) m.box(a * 0.6, 0, b * 0.6, 0.18, 9, 0.18, '#7a6a54'); m.box(0, 9, 0.3, 0.4, 0.4, 0.6, '#5a4a3a');
        for (let k = 0; k < 8; k++) m.at(0, 9.2, 0.7, 0, () => { m.T = M4.mul(m.T, M4.rz(k * Math.PI / 4)); m.box(0, 0, 0, 0.35, 2.4, 0.06, '#d8d0c0'); }); });
      m.cyl(-5, 0, 8, 0.9, 0.9, 8, '#8a8070', 'y', '#2a3a4a');                    // kuyu
      m.box(-5, 0.9, 8, 0.12, 1.6, 0.12, '#5a3a22'); m.box(-5, 2.4, 8, 1.6, 0.15, 0.15, '#5a3a22');
      // çit
      for (let k = -9; k <= 9; k++) { m.box(k * 2, 0, 12, 0.18, 1.2, 0.18, '#6a4a2a'); if (k < 9) m.box(k * 2 + 1, 0.85, 12, 2, 0.12, 0.1, '#7a5a3a'); }
    });
  }
  function chickenMesh(L) { const c = new Mesh(L); c.box(0, 0.15, 0, 0.3, 0.3, 0.42, '#efe8dc'); c.box(0, 0.38, 0.2, 0.18, 0.2, 0.18, '#efe8dc'); c.box(0, 0.5, 0.22, 0.06, 0.08, 0.12, '#c8302a'); c.box(0, 0.36, 0.33, 0.06, 0.05, 0.08, '#e0a030'); return c; }
  /* dört ayaklı küçük yırtıcı (çakal): at parçaları gibi gövde + bacak */
  function coyoteParts(L) {
    const b = new Mesh(L), leg = new Mesh(L), col = '#a08260', d = '#7a6040';
    b.box(0, 0.55, 0, 0.36, 0.38, 1.0, col); b.box(0, 0.75, 0.62, 0.3, 0.3, 0.36, col); b.box(0, 0.7, 0.92, 0.14, 0.14, 0.3, d);
    for (const s of [-1, 1]) b.box(s * 0.09, 1.0, 0.56, 0.07, 0.16, 0.07, d);
    b.at(0, 0.66, -0.52, 0, () => { b.T = M4.mul(b.T, M4.rx(0.9)); b.box(0, -0.45, 0, 0.12, 0.5, 0.12, d); });
    leg.box(0, -0.5, 0, 0.09, 0.5, 0.1, d);
    return { body: K.build(b), leg: K.build(leg) };
  }
  function drawBeast(D, P, x, y, z, ang, ph, run) {
    const base = M4.chain(M4.tr(x, y + Math.abs(Math.sin(ph)) * (run ? 0.08 : 0.02), z), M4.ry(ang));
    D.push([K.blob(), M4.chain(M4.tr(x, y + 0.04, z), M4.ry(ang), [0.45, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0.9, 0, 0, 0, 0, 1]), 0.25]);
    D.push([P.body, base]);
    for (const [lx, lz, o] of [[0.12, 0.38, 0], [-0.12, 0.38, Math.PI], [0.12, -0.38, Math.PI], [-0.12, -0.38, 0]]) D.push([P.leg, M4.chain(base, M4.tr(lx, 0.5, lz), M4.rx(Math.sin(ph + o) * (run ? 0.8 : 0.3)))]);
  }
  function campfire(m, g, x, y, z) {
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; m.box(x + Math.cos(a) * 0.9, y, z + Math.sin(a) * 0.9, 0.35, 0.25, 0.35, '#6a6a64'); }
    for (let k = 0; k < 3; k++) m.at(x, y + 0.1, z, k * 1.05, () => m.box(0, 0, 0, 0.18, 0.18, 1.3, '#4a3020'));
    g.box(x, y + 0.04, z, 1.0, 0.06, 1.0, '#c84a18');   // kor
    K.flame(x, y, z, 1.35);   // canlı alev (oynatıcı her kare çizer)
  }
  function tent(m, x, y, z, ry, col) {
    m.at(x, y, z, ry, () => {
      m.face([[-1.3, 0, 1.4], [0, 1.7, 1.4], [0, 1.7, -1.4], [-1.3, 0, -1.4]], V.norm([-1.7, 1.3, 0]), col);
      m.face([[0, 1.7, 1.4], [1.3, 0, 1.4], [1.3, 0, -1.4], [0, 1.7, -1.4]], V.norm([1.7, 1.3, 0]), shadeHex(col, -0.12));
      m.face([[1.3, 0, -1.4], [-1.3, 0, -1.4], [0, 1.7, -1.4]], [0, 0, -1], shadeHex(col, -0.2));
      m.face([[-1.3, 0, 1.4], [1.3, 0, 1.4], [0, 1.7, 1.4]], [0, 0, 1], '#2a1c12');
    });
  }
  const fireParts = (R, add, x, y, z, k = 1) => {
    if (Math.random() < 0.9 * k) add([x + R.range(-0.25, 0.25), y + 0.4, z + R.range(-0.25, 0.25)], [R.range(-0.2, 0.2), R.range(1.2, 2.2), R.range(-0.2, 0.2)], [1, R.range(0.5, 0.8), 0.2, 0.9], 0.5, 0.5);
    if (Math.random() < 0.25 * k) add([x, y + 1, z], [R.range(-0.3, 0.3), R.range(0.6, 1.2), R.range(-0.3, 0.3)], [1, 0.7, 0.3, 1], -1.5, 2.2);
    if (Math.random() < 0.3 * k) add([x, y + 1.2, z], [R.range(-0.2, 0.2), 1.2, R.range(-0.2, 0.2)], [0.25, 0.24, 0.26, 0.5], 1.2, 3);
  };

  /* ---------- Bölüm 3: çiftliğe giden yol (gündüz, iki atlı) ---------- */
  Cinema.addScene('q_ride', (R, look, o) => {
    o = def(o, R);
    const trail = (z) => Math.sin(z * 0.04) * 3;
    const hf = (x, z) => (Math.sin(x * 0.03) * Math.cos(z * 0.025) * 5 + Math.sin(x * 0.07 + z * 0.04) * 1.2 + Math.max(0, -z - 60) * 0.06) * Math.min(1, Math.abs(x - trail(z)) / 10) * flatW(x, z, -25, 25, -110, -75, 25);
    const S = base(R, o, 'day', hf, [-240, -220, 240, 200], (x, z) => Math.abs(x - trail(z)) < 7 || (Math.abs(x) < 35 && z < -60 && z > -120));
    const E = S.E, m = S.m, g = new Mesh(GLOW);
    for (let z = -80; z < 190; z += 2) { const x = trail(z); m.box(x, hf(x, z) + 0.02, z, 3.2, 0.05, 2.2, E.road); }
    const ry = hf(0, -92);
    ranch(m, g, R, 0, ry, -92, 0, false);
    finish(S, [g]);
    const hp = K.horseParts(S.L, o.horseCol || '#6a4a2e', look), hs = K.horseParts(S.L, '#3a2a20', o.sully);
    const pz = (t) => 46 - t * 2.7, sz = (t) => pz(t) - 2.2;
    S.dyn = (t, D) => {
      const z1 = pz(t), x1 = trail(z1) - 1.3, z2 = sz(t), x2 = trail(z2) + 1.4;
      K.drawHorse(D, hp, x1, hf(x1, z1), z1, Math.PI, t * 6.2, false);
      K.drawHorse(D, hs, x2, hf(x2, z2), z2, Math.PI, t * 6.2 + 1.3, false);
      S.focus = [0, 2, z1];
    };
    S.shots = [
      { d: 5.2, cam: (t, u) => { const z = pz(t), x = trail(z), y = hf(x, z); return { e: [x + 8.5 - u * 1.2, y + 3.1, z - 8 + u * 1.5], c: [x + 0.2, y + 2.2, z - 1] }; } },
      { d: 4.6, cam: (t, u) => { const z = pz(t), x = trail(z), y = hf(x, z); return { e: [x + 1 - u * 0.6, y + 1.6, z - 10 + u * 1.5], c: [x, y + 2.3, z] }; } },
      { d: 5.6, cam: (t, u) => { const z = pz(t), x = trail(z), k = ease(u); return { e: V.lerp([x - 2.5, hf(x, z) + 3.2, z + 8], [x - 7, hf(x, z) + 13, z + 19], k), c: V.lerp([x, hf(x, z) + 2.4, z - 6], [0, ry + 3, -92], ease(cl01(u * 1.3))) }; } },
    ];
    S.capAt = 0.4; S.capEnd = 3.6;
    // iki atlı tırısta: nal sesleri, rüzgâr, kuşlar ve şahin
    S.sound = { amb: { wind: 0.07 }, cues: [[2.2, 'bird', { vol: 0.28 }], [7.5, 'hawk', { vol: 0.3 }], [12.4, 'bird', { vol: 0.22 }]],
      tick: (t, t0, play) => { for (const b of K.beats(t0, t, 0, 60, 3.1)) play('hoof_dirt', { vol: 0.36 }); for (const b of K.beats(t0, t, 0, 60, 3.1, 0.45)) play('hoof_dirt', { vol: 0.26 }); } };
    S.particles = (t, add) => { if (Math.random() < 0.4) { const z = pz(t); add([trail(z) + R.range(-1.5, 1.5), hf(0, z) + 0.2, z + 1.4], [0, 0.3, 0.8], [0.75, 0.64, 0.48, 0.45], 1.1, 1.3); } };
    return S;
  });

  /* ---------- Bölüm 4: akşam, kümese sokulan çakallar ---------- */
  Cinema.addScene('q_coyote', (R, look, o) => {
    o = def(o, R);
    const hf = (x, z) => (Math.sin(x * 0.025) * Math.cos(z * 0.03) * 4 + Math.sin(x * 0.06 + z * 0.05)) * flatW(x, z, -30, 30, -20, 25, 25);
    const S = base(R, o, 'dusk', hf, [-220, -240, 220, 160], (x, z) => Math.abs(x) < 40 && z > -30 && z < 40);
    const m = S.m, g = new Mesh(GLOW);
    ranch(m, g, R, 0, 0, 0, 0, true);
    g.box(-3.2, 2.2, 5.6, 0.25, 0.35, 0.25, '#ffd080');                               // verandadaki fener
    finish(S, [g]);
    const cp = coyoteParts(S.L), ch = K.build(chickenMesh(S.L));
    const sm = new Mesh(S.L); figure(sm, o.sully, -2.4, 0.25, 5.2, 1.3, 'stand'); const SB = K.build(sm);
    const pm = new Mesh(S.L); figure(pm, look, 1.2, 0.25, 4.9, 1.4, 'stand'); const PB = K.build(pm);
    const hens = []; for (let k = 0; k < 6; k++) hens.push([9 + R.range(-2.5, 2.5), 8 + R.range(-1, 2.5), R.range(0, TAU)]);
    const coy = [[30, 26, 0], [36, 18, 1.4], [26, 34, 2.6]];
    const cpos = (c, t) => { const k = Math.min(1, t / 11); return [c[0] + (12 - c[0]) * k * 0.75 + Math.sin(t * 0.7 + c[2]) * 0.6, c[1] + (10 - c[1]) * k * 0.75]; };
    S.dyn = (t, D) => {
      D.push([SB, M4.id()]); D.push([PB, M4.id()]);
      for (const [x, z, a] of hens) { const s = t > 7 ? 1 : 0; D.push([ch, M4.chain(M4.tr(x + Math.sin(t * 3 + a) * 0.2 * s, Math.abs(Math.sin(t * 9 + a)) * 0.1 * s, z), M4.ry(a + t * s))]); }
      for (const c of coy) { const [x, z] = cpos(c, t), a = Math.atan2(12 - x, 10 - z); drawBeast(D, cp, x, hf(x, z), z, a, t * 7 + c[2], false); }
      S.focus = [10, 1, 10];
    };
    S.shots = [
      { d: 4.6, cam: (t, u) => ({ e: [-1 + u * 1.2, 2.4, 13 - u * 1.5], c: [-1.5, 2, 4.5] }) },
      { d: 4.4, cam: (t, u) => { const [x, z] = cpos(coy[0], t); return { e: [x + 3.5, 0.9, z + 4.5 - u], c: [x - 2, 0.7, z - 3] }; } },
      { d: 5, cam: (t, u) => { const k = ease(u); return { e: V.lerp([2, 3, 18], [-6, 8, 24], k), c: V.lerp([9, 1, 8], [14, 1, 14], k) }; } },
    ];
    S.capAt = 0.4; S.capEnd = 3.6;
    // alacakaranlık: yaklaşan çakalların ulumaları, hırıltı
    S.sound = { amb: { wind: 0.05, crickets: 0.07 }, cues: [[1.6, 'coyote_howl', { vol: 0.38 }], [4.9, 'coyote_howl', { vol: 0.3, rate: 1.06 }], [7.4, 'growl', { vol: 0.28 }], [9.8, 'coyote_howl', { vol: 0.42 }]] };
    S.particles = (t, add) => { if (Math.random() < 0.06) add([R.range(-30, 30), R.range(1, 4), R.range(-10, 30)], [0, 0.2, 0], [0.9, 0.95, 0.5, 0.8], -1.2, 2); };
    return S;
  });

  /* ---------- Bölüm 6: gece, verandada itiraf ---------- */
  Cinema.addScene('q_porch', (R, look, o) => {
    o = def(o, R);
    const hf = (x, z) => (Math.sin(x * 0.025) * Math.cos(z * 0.03) * 4) * flatW(x, z, -30, 30, -20, 25, 25);
    const S = base(R, o, 'night', hf, [-220, -240, 220, 160], (x, z) => Math.abs(x) < 40 && z > -30 && z < 40);
    const m = S.m, g = new Mesh(GLOW);
    ranch(m, g, R, 0, 0, 0, 0, true);
    g.box(0.2, 1.05, 5.0, 0.22, 0.32, 0.22, '#ffd080');
    m.box(0.2, 0.25, 5.0, 0.8, 0.8, 0.6, '#5a3a22');                                      // sandık-masa
    for (const sx of [-1.4, 1.6]) { m.box(sx, 0.25, 4.9, 0.8, 0.5, 0.8, '#6a4a2a'); m.box(sx, 0.75, 4.45, 0.8, 0.9, 0.12, '#6a4a2a'); }
    const f = new Mesh(warm(0.55));
    figure(f, o.sully, -1.4, 0.3, 4.95, 0.15, 'sit');
    figure(f, look, 1.6, 0.3, 4.95, -0.25, 'sit');
    finish(S, [g, f]);
    S.dyn = (t, D) => { S.focus = [0, 1.5, 5]; };
    // fener ve pencerelerden sıcak ışık: verandada oturanlar karanlıkta kalmasın
    S.lights = [{ p: [0.2, 1.4, 5.3], c: '#ffb060', i: 1.15, r: 5.5, flick: true }, { p: [-2.6, 1.4, 4.0], c: '#ffc070', i: 0.55, r: 3.6 }, { p: [2.6, 1.4, 4.0], c: '#ffc070', i: 0.55, r: 3.6 }];
    S.shots = [
      { d: 5, cam: (t, u) => { const k = ease(u); return { e: V.lerp([0, 5, 30], [0, 3, 18], k), c: [0, 1.6, 4] }; } },
      { d: 5, cam: (t, u) => ({ e: [-4.2 + u * 0.4, 1.9, 9.5 - u * 0.5], c: [-1.2, 1.5, 5] }) },
      { d: 5, cam: (t, u) => ({ e: [4.8 - u * 0.4, 1.9, 9.2], c: [1.4, 1.5, 5] }) },
    ];
    S.capAt = 0.4; S.capEnd = 3.6;
    // gece verandası: cırcır böcekleri, baykuş, çok uzakta bir çakal
    S.sound = { amb: { crickets: 0.16, wind: 0.03 }, cues: [[3.6, 'owl', { vol: 0.3 }], [10.6, 'coyote_howl', { vol: 0.14, muffle: 2200 }]] };
    S.particles = (t, add) => {
      stars(S, R, add);
      if (Math.random() < 0.08) add([R.range(-14, 14), R.range(0.5, 2.5), R.range(6, 16)], [R.range(-0.2, 0.2), R.range(-0.1, 0.2), 0], [0.9, 1, 0.5, 0.9], -1.4, 2.5);
    };
    return S;
  });

  /* ---------- Bölüm 7: sabah, kasabanın ana caddesine iki atlı girer ---------- */
  Cinema.addScene('q_town', (R, look, o) => {
    o = def(o, R);
    const hf = (x, z) => (Math.sin(x * 0.03) * Math.cos(z * 0.02) * 4) * Math.min(1, Math.abs(x) / 12) * flatW(x, z, -40, 40, -80, 40);
    const S = base(R, o, 'day', hf, [-240, -200, 240, 220], (x, z) => Math.abs(x) < 50 && z < 60);
    const m = S.m;
    // haritadaki kasaba: atlılar ana caddenin kapısından girer (cadde -z yönüne döner)
    const T = o.town && typeof G !== 'undefined' && G.world && G.world.towns.find(t => t.id === o.town);
    const g0 = T && T.gates[0], g1 = T && T.gates[T.gates.length - 1];
    const WT = g0 && g1 ? K.worldTown(m, new Mesh(GLOW), T.id, { anchor: [g0.x * TS + 8, g0.y * TS + 8], at: [0, 0, 30], rot: -Math.PI / 2 - Math.atan2(g1.y - g0.y, g1.x - g0.x) }) : null;
    if (!WT) {
      K.town(m, R, 0, -70, 30, { street: 6, gable: o.env === 'forest' ? 0.7 : 0.25, church: o.env !== 'desert' });
      for (let z = -80; z < 30; z += 2) m.box(0, 0.02, z, 6, 0.05, 2.2, S.E.road);
    }
    for (let z = 30; z < 200; z += 2) m.box(0, 0.02, z, 6, 0.05, 2.2, S.E.road);
    // sokakta birkaç kişi (gerçek kasabada cadde noktalarında)
    for (let k = 0; k < 7; k++) { const L = randomLook(R.chance(0.5) ? 'm' : 'f', R);
      if (WT && T.streetPts.length) { const sp = R.pick(T.streetPts), [x, z] = WT.P(sp.x, sp.y); figure(m, L, x + R.range(-1, 1), 0.1, z, R.range(0, TAU), 'stand'); }
      else figure(m, L, R.pick([-4.6, 4.6]) + R.range(-0.4, 0.4), 0, R.range(-60, 20), R.range(0, TAU), 'stand'); }
    finish(S);
    const hp = K.horseParts(S.L, o.horseCol || '#6a4a2e', look), hs = K.horseParts(S.L, '#3a2a20', o.sully);
    const pz = (t) => 64 - t * 2.9;
    S.dyn = (t, D) => { const z = pz(t); K.drawHorse(D, hp, -1.1, 0, z, Math.PI, t * 6.4, false); K.drawHorse(D, hs, 1.2, 0, z - 1.6, Math.PI, t * 6.4 + 1, false); S.focus = [0, 2, z]; };
    S.shots = [
      { d: 5, cam: (t, u) => { const z = pz(t); return { e: [0.4, 1.3, z - 12 + u * 2], c: [0, 2.2, z] }; } },
      { d: 5, cam: (t, u) => { const z = pz(t); return { e: [4.6, 2.7, z - 2.5], c: [0.6, 2.4, z - 1] }; } },
      { d: 5, cam: (t, u) => { const z = pz(t), k = ease(u); return { e: V.lerp([-2, 3, z + 7], [-3, 9, z + 16], k), c: V.lerp([0, 2.3, z - 6], [0, 3, -40], k) }; } },
    ];
    S.capAt = 0.4; S.capEnd = 3.6;
    // sabah kasabası: kalabalık uğultusu, adımlayan iki atın nalları taşta ve toprakta
    S.sound = { amb: { crowd: 0.09, wind: 0.04 }, cues: [[3.2, 'horse_neigh', { vol: 0.28 }], [8.6, 'door_open', { vol: 0.16 }], [11.4, 'saloon_door', { vol: 0.2 }]],
      tick: (t, t0, play) => { for (const b of K.beats(t0, t, 0, 60, 2.4)) play('hoof_dirt', { vol: 0.34 }); for (const b of K.beats(t0, t, 0, 60, 2.4, 0.5)) play('hoof_dirt', { vol: 0.26 }); } };
    return S;
  });

  /* Sahnede yürünen yol (x, z noktaları): köşeler yumuşatılır, yay uzunluğuyla gidilir.
     at(s): konum; dir(s): yumuşatılmış yön (kamera dönemeçte savrulmasın) */
  function scenePath(pts) {
    let P = pts.map(q => q.slice());
    for (let it = 0; it < 2; it++) { const Q = [P[0]]; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; Q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } Q.push(P[P.length - 1]); P = Q; }
    const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const len = L[L.length - 1];
    const at = (s) => { s = Math.max(0, Math.min(len, s)); let i = 1; while (i < P.length - 1 && L[i] < s) i++; const a = P[i - 1], b = P[i], k = (s - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };
    const dir = (s, w = 2.5) => { const a = at(s - w), b = at(s + w), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
    return { len, at, dir };
  }

  /* ---------- Bölüm 8: gece, saloonun ışıkları ---------- */
  Cinema.addScene('q_saloon', (R, look, o) => {
    o = def(o, R);
    const hf = (x, z) => (Math.sin(x * 0.03) * Math.cos(z * 0.02) * 4) * Math.min(1, Math.abs(x) / 12) * flatW(x, z, -40, 40, -80, 40);
    const S = base(R, o, 'night', hf, [-240, -200, 240, 200], (x, z) => Math.abs(x) < 50 && z < 60);
    const m = S.m, g = new Mesh(GLOW);
    // haritadaki kasabanın saloonu: kapısı sahnede (6.6, 22), cephesi -x'e bakar
    const DOOR = [6.6, 22];
    const T = o.town && typeof G !== 'undefined' && G.world && G.world.towns.find(t => t.id === o.town);
    const SB0 = T && G.world.buildings.find(b => b.town === T.id && (b.type === 'saloon' || b.type === 'cantina'));
    const WT = SB0 ? K.worldTown(m, g, T.id, { anchor: [SB0.door.x, SB0.door.y], at: [DOOR[0], 0, DOOR[1]], rot: Math.PI / 2, night: true }) : null;
    if (!WT) { K.town(m, R, 0, -60, 10, { street: 6, gable: 0.2, church: false, tower: false }); for (let z = -70; z < 120; z += 2) m.box(0, 0.02, z, 6, 0.05, 2.2, S.E.road); }
    // saloon: yan sokakta, cepheye bakar (gerçek kasaba yoksa)
    if (!WT) at2(m, g, 12, 0, 22, -Math.PI / 2, () => {
      m.box(0, 0, 0, 12, 6, 9, '#7a4f33'); m.box(0, 0, 4.6, 12, 8.2, 0.3, '#86593a');
      m.box(0, 3.4, 5.6, 12.4, 0.2, 2.2, '#46291c'); m.box(0, 0, 5.6, 12, 0.22, 2.2, '#6a4a2e');
      for (const sx of [-5.8, -2, 2, 5.8]) m.box(sx, 0, 6.6, 0.2, 3.4, 0.2, '#3a2416');
      m.box(0, 6.4, 4.8, 5, 0.9, 0.08, '#a83a26');
      for (const sx of [-4, 4]) g.box(sx, 1.2, 4.78, 2, 1.4, 0.06, '#ffc060');
      g.box(0, 0.2, 4.78, 1.6, 2.2, 0.06, '#ffb050');
      g.box(0, 4.4, 4.78, 1.4, 1.2, 0.06, '#ffd080'); g.box(-4, 4.4, 4.78, 1.4, 1.2, 0.06, '#f0a050');
    });
    /* yürüyüş yolu: gerçek kasabada 15-26 m ötedeki bir sokak noktasından saloonun kapısının önüne, kasabanın
       yol bulucusuyla (binaların arasından, sokak boyunca); kasaba yoksa düz cadde */
    let path = null;
    if (WT && typeof TownPath !== 'undefined') {
      const W = G.world, ax = SB0.door.x, ay = SB0.door.y + 20, open = (x, y) => !W.blocked(x, y, 6) && !W.buildingAtPx(x, y) && !W.isWaterPx(x, y);
      const tryFrom = (sx, sy, maxK) => {
        let pts = null; try { pts = TownPath.find(T, sx, sy, ax, ay, 5); } catch (e) { pts = null; }
        if (!pts || !pts.length) return null;
        const sp = scenePath([WT.P(sx, sy), ...pts.map(q => WT.P(q[0], q[1]))]), d = Math.hypot(sx - ax, sy - ay) / TS;
        return sp.len > 10 && sp.len < 32 && sp.len < d * maxK + 2 ? sp : null;
      };
      // saloonun baktığı cadde: kapıdan dışarı (güneye) açık kalan 2-5 karo; yürüyüş cadde boyunca doğudan ya da batıdan gelir
      let fy = ay; for (let k = 2; k <= 5; k++) { const y = SB0.door.y + k * TS; if (!open(ax, y)) break; fy = y; }
      for (const d of [18, 15, 21, 12]) { for (const sg of [-1, 1]) for (const dy of [0, -1, 1, 2]) { const sx = ax + sg * d * TS, sy = fy + dy * TS; if (!path && open(sx, sy)) path = tryFrom(sx, sy, 1.35); } if (path) break; }
      // olmazsa kasabanın sokak noktalarından biri (dolambaçlı olabilir)
      if (!path) for (const c of T.streetPts.map(q => ({ q, d: Math.hypot(q.x - ax, q.y - ay) / TS })).filter(c => c.d > 15 && c.d < 26).sort((a, b) => Math.abs(a.d - 19) - Math.abs(b.d - 19)).slice(0, 16)) if ((path = tryFrom(c.q.x, c.q.y, 2))) break;
    }
    if (!path) path = scenePath([[2.2, 44], [2.2, 25.3]]);
    const NF = [-1, 0], end = path.at(path.len);
    // yanal yön: cepheden uzağa (cadde tarafı); kamera hep o yandan bakar
    const out = (f) => { const v = [-f[1], f[0]]; return v[0] * NF[0] + v[1] * NF[1] >= 0 ? v : [-v[0], -v[1]]; };
    // bağlı atlar kapının yolun gelmediği yanında (yürüyenler atların içinden geçmesin)
    const from = Math.sign(path.at(path.len - 4)[1] - DOOR[1]) || 1, HZ = DOOR[1] - from * 3, HX = WT ? 4.6 : 3.4;
    // verandada sızmış bir sarhoş, bağlı atlar
    figure(m, randomLook('m', R), DOOR[0], 0.22, DOOR[1] - from * 2.5, -Math.PI / 2, 'sit');
    finish(S, [g]);
    const hp = K.horseParts(S.L, o.horseCol || '#6a4a2e', null), hs = K.horseParts(S.L, '#3a2a20', null);
    const pm = new Mesh(warm(0.5)); figure(pm, look, 0, 0, 0, 0, 'stand'); const PB = K.build(pm);
    const sm = new Mesh(warm(0.5)); figure(sm, o.sully, 0, 0, 0, 0, 'stand'); const SB = K.build(sm);
    const v = clamp(path.len / 12, 1.4, 2.1), ws = (t) => Math.min(path.len, t * v), walking = (t) => t * v < path.len;
    S.dyn = (t, D) => {
      K.drawHorse(D, hp, HX, 0, HZ, Math.PI / 2, 0.4, false); K.drawHorse(D, hs, HX, 0, HZ - from * 2.5, Math.PI / 2, 1.8, false);
      const s = ws(t), p = path.at(s), f = path.dir(s), sv = [-f[1], f[0]], a = Math.atan2(f[0], f[1]), sw = walking(t) ? Math.sin(t * 6) * 0.05 : 0;
      D.push([PB, M4.chain(M4.tr(p[0] - sv[0] * 0.9, sw, p[1] - sv[1] * 0.9), M4.ry(a))]);
      D.push([SB, M4.chain(M4.tr(p[0] + sv[0] * 0.9 - f[0] * 0.3, -sw, p[1] + sv[1] * 0.9 - f[1] * 0.3), M4.ry(a))]);
      S.focus = [p[0], 1.6, p[1]];
    };
    // saloonun içi (kapıdan bakınca ışıklı salon)
    const IN = [DOOR[0] + 2.4, 2.4, DOOR[1]];
    /* kamera yerleşimi: sokağın genişliği kasabadan kasabaya değişir; her çekim için adaylar arasından, çekim boyunca
       o kasabanın binalarına çarpmayan (en çok örnekte açık kalan) seçilir */
    const kD = o.dur && o.dur > 15.2 ? o.dur / 15.2 : 1;
    const pickCam = (cands, mk, a, b) => { let best = cands[0], bn = -1; for (const cd of cands) { let n = 0; for (let k = 0; k <= 16; k++) { const q = mk(cd)(a + (b - a) * k / 16, k / 16); if (K.camClear(q.e, q.c)) n++; } if (n > bn) { bn = n; best = cd; } if (n === 17) break; } return mk(best); };
    // sokaktan saloona: yolun başından alçalan vinç
    const crane = (cd) => (t, u) => { const k = ease(u), p0 = path.at(0), p1 = path.at(Math.min(path.len, 4)), f0 = path.dir(0), o0 = out(f0);
      return { e: V.lerp([p0[0] + o0[0] * cd.l - f0[0] * 2, cd.y, p0[1] + o0[1] * cd.l - f0[1] * 2], [p1[0] + o0[0] * cd.l * 0.75, 3.5, p1[1] + o0[1] * cd.l * 0.75], k), c: [DOOR[0] + 3.4, 3, DOOR[1]] }; };
    // önden: yürüyen iki kişi (cadde tarafından ya da öbür yandan); dar sokakta kamera yolun üstünde, önlerinde geri geri gider
    const front = (cd) => (t, u) => { const s = ws(t), p = path.at(s), f = path.dir(s), ov = out(f);
      if (cd.lead) { const q = path.at(s + cd.d); return { e: [q[0] + ov[0] * cd.l, cd.y, q[1] + ov[1] * cd.l], c: [p[0], 1.6, p[1]] }; }
      return { e: [p[0] + f[0] * cd.d + ov[0] * cd.l, cd.y, p[1] + f[1] * cd.d + ov[1] * cd.l], c: [p[0], 1.6, p[1]] }; };
    // arkadan: saloonun kapısına yürürler (dar sokakta kamera yolun üstünde, arkalarından gelir)
    const back = (cd) => (t, u) => { const s = ws(t), p = path.at(s), f = path.dir(s), ov = out(f);
      if (cd.trail) { const q = path.at(s - cd.d + u); return { e: [q[0] + ov[0] * cd.l, cd.y, q[1] + ov[1] * cd.l], c: IN }; }
      return { e: [p[0] - f[0] * (cd.d - u) + ov[0] * cd.l, cd.y, p[1] - f[1] * (cd.d - u) + ov[1] * cd.l], c: IN }; };
    S.shots = [
      { d: 5.2, cam: pickCam([{ l: 4, y: 7 }, { l: 2, y: 7 }, { l: 0, y: 8 }, { l: -2, y: 8 }, { l: 1, y: 11 }, { l: 0, y: 14 }, { l: 3, y: 14 }], crane, 0, 5.2 * kD) },
      { d: 5, cam: pickCam([{ d: 5, l: 3.6, y: 1.8 }, { d: 5, l: -3.6, y: 1.8 }, { d: 4, l: 2.2, y: 1.8 }, { d: 4, l: -2.2, y: 1.8 }, { lead: 1, d: 4.5, l: 0.7, y: 1.8 }, { lead: 1, d: 4, l: -0.7, y: 1.8 }, { lead: 1, d: 4, l: 0, y: 2.4 }], front, 5.2 * kD, 10.2 * kD) },
      { d: 5, cam: pickCam([{ d: 5, l: 2.2, y: 2.1 }, { d: 5, l: -2.2, y: 2.1 }, { d: 4, l: 1.2, y: 2.1 }, { d: 4, l: -1.2, y: 2.1 }, { trail: 1, d: 5, l: 0.7, y: 2.1 }, { trail: 1, d: 4.5, l: -0.7, y: 2.1 }, { trail: 1, d: 4, l: 0, y: 2.6 }], back, 10.2 * kD, 15.2 * kD) },
    ];
    // saloonun kapısından ve pencerelerinden sokağa vuran sıcak ışık (yürüyenler yaklaştıkça aydınlanır)
    S.lights = [{ p: [5.4, 1.9, DOOR[1]], c: '#ffb050', i: 1.1, r: 7, flick: true }, { p: [5.4, 1.6, DOOR[1] - 3.8], c: '#ffc070', i: 0.6, r: 4.5 }, { p: [5.4, 1.6, DOOR[1] + 3.8], c: '#ffc070', i: 0.6, r: 4.5 }];
    S.capAt = 0.4; S.capEnd = 3.6;
    // gece kasabası: içeriden boğuk piyano ve kalabalık, cırcır böcekleri, yürüyenlerin adımları; sonunda kanatlı kapı
    S.sound = { amb: { crickets: 0.07, crowd: 0.05, piano: 0.55, pianoMuf: 0.45 }, cues: [[4.0, 'horse_neigh', { vol: 0.2 }], [path.len / v + 0.4, 'saloon_door', { vol: 0.35 }]],
      tick: (t, t0, play) => { for (const b of K.beats(t0, t, 0, path.len / v, v * 1.15)) play('step_dirt', { vol: 0.3 }); } };
    S.particles = (t, add) => { stars(S, R, add); if (Math.random() < 0.3) add([13 + R.range(-0.3, 0.3), 9, 18], [R.range(-0.2, 0.2), 1, 0], [0.3, 0.3, 0.34, 0.5], 1, 2.5); };
    return S;
  });

  /* ---------- Bölüm 9: kamp ateşi başında ---------- */
  Cinema.addScene('q_fire', (R, look, o) => {
    o = def(o, R);
    const hf = (x, z) => (Math.sin(x * 0.04) * Math.cos(z * 0.03) * 5 + Math.sin(x * 0.09 + z * 0.06) * 1.4) * flatW(x, z, -10, 10, -10, 10, 18);
    const S = base(R, o, 'night', hf, [-200, -200, 200, 200], (x, z) => Math.abs(x) < 14 && Math.abs(z) < 14);
    const m = S.m, g = new Mesh(GLOW);
    S.L.dir = V.norm([-0.4, 0.5, 0.6]); S.L.sunC = C('#ff9a50'); S.L.dif = 0.55;
    campfire(m, g, 0, 0, 0);
    m.at(-2.2, 0, 0.4, 0.2, () => m.box(0, 0, 0, 0.6, 0.5, 2.4, '#5a3a22'));
    m.at(2.3, 0, -0.3, -0.3, () => m.box(0, 0, 0, 0.6, 0.5, 2.4, '#5a3a22'));
    const f = new Mesh({ dir: V.norm([0, 0.5, 0.2]), amb: 0.45, dif: 0.2, ambC: C('#ffb070'), sunC: C('#ffc080') });
    figure(f, o.sully, -2.2, 0.0, 0.4, Math.PI / 2 + 0.2, 'sit');
    figure(f, look, 2.3, 0.0, -0.3, -Math.PI / 2 - 0.3, 'sit');
    m.at(1.4, 0, 2.6, 0.3, () => { m.box(0, 0, 0, 2, 0.25, 0.9, '#6a2a20'); m.box(0.8, 0.2, 0, 0.4, 0.2, 0.8, '#d8c8a8'); });   // uyku tulumu
    finish(S, [g, f]);
    const hp = K.horseParts(S.L, o.horseCol || '#6a4a2e', null), hs = K.horseParts(S.L, '#3a2a20', null);
    S.dyn = (t, D) => { K.drawHorse(D, hp, -6, hf(-6, -5), -5, 0.6, 0.3, false); K.drawHorse(D, hs, -7.5, hf(-7.5, -3), -3, 0.9, 1.2, false); S.focus = [0, 1, 0]; };
    S.shots = [
      { d: 5, cam: (t, u) => { const a = 0.6 + u * 0.5; return { e: [Math.cos(a) * 9, 3.2, Math.sin(a) * 9], c: [0, 0.8, 0] }; } },
      { d: 5, cam: (t, u) => ({ e: [1.8, 1.4, 3.2 - u * 0.3], c: [-2.2, 1.2, 0.3] }) },
      { d: 5, cam: (t, u) => ({ e: [-1.6, 1.4, 3.0 - u * 0.3], c: [2.3, 1.2, -0.3] }) },
    ];
    S.capAt = 0.4; S.capEnd = 3.6;
    // kamp ateşi: çıtırtı, cırcır böcekleri, uzakta kurt ve baykuş
    S.sound = { amb: { fire: 0.19, crickets: 0.1, wind: 0.03 }, cues: [[5.8, 'wolf_howl', { vol: 0.16 }], [11.2, 'owl', { vol: 0.24 }]] };
    S.lights = [{ p: [0, 0.8, 0], c: '#ff8a3a', i: 1.1, r: 7, flick: true }];
    S.particles = (t, add) => { stars(S, R, add); fireParts(R, add, 0, 0, 0, 1.6); };
    return S;
  });

  /* ---------- Bölüm 10: şafak, sırttan haydut kampı ---------- */
  Cinema.addScene('q_dawn', (R, look, o) => {
    o = def(o, R);
    const hf = (x, z) => { const ridge = Math.max(0, 1 - Math.abs(z - 40) / 14) * 7; return (Math.sin(x * 0.03) * Math.cos(z * 0.025) * 4 + Math.sin(x * 0.08) * 1.2) * flatW(x, z, -14, 14, -14, 14, 20) + ridge; };
    const S = base(R, o, 'dawn', hf, [-220, -220, 220, 200], (x, z) => (Math.abs(x) < 18 && Math.abs(z) < 18) || (Math.abs(x) < 8 && Math.abs(z - 42) < 6));
    const m = S.m, g = new Mesh(GLOW);
    campfire(m, g, 0, 0, 0);
    for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + 0.4; tent(m, Math.cos(a) * 7, 0, Math.sin(a) * 7, -a + Math.PI / 2, R.pick(['#c8b890', '#a89870', '#8a7a5a'])); }
    m.box(3, 0, -6, 1.2, 1, 1.2, '#7a5a3a'); m.cyl(-6, 0, 3, 0.55, 1.2, 8, '#6a4a2a', 'y', '#4a3020');
    const bl = o.bandits || [randomLook('m', R), randomLook('m', R), randomLook('m', R)];
    m.at(-2.4, 0, 1.2, 0, () => m.box(0, 0, 0, 1.8, 0.3, 0.7, '#5a4a3a')); figure(m, bl[0], -2.4, -0.1, 1.2, 0.3, 'sit');        // nöbetçi, uyukluyor
    m.at(2.6, 0, 2.4, 0.4, () => { m.box(0, 0, 0, 0.9, 0.3, 2, '#5a2a20'); });                                                   // uyuyan biri
    figure(m, o.jack, 1.6, 0, -2.4, Math.PI * 0.9, 'stand');                                                                     // Kızıl Jack
    // sırttaki iki gözcü (oyuncu ve Sully), yüzüstü uzanmış
    finish(S, [g]);
    const lie = (look2) => { const lm = new Mesh(S.L); lm.at(0, 0, 0, 0, () => { lm.T = M4.mul(lm.T, M4.rx(Math.PI / 2 - 0.25)); K.rider(lm, look2, 0, 0, 0, false); lm.box(-0.12, -0.85, 0, 0.17, 0.85, 0.2, look2.pants); lm.box(0.12, -0.85, 0, 0.17, 0.85, 0.2, look2.pants); }); return K.build(lm); };
    const PL = lie(look), SL = lie(o.sully);
    const ry = hf(0, 40) + 0.3;
    S.dyn = (t, D) => { D.push([PL, M4.chain(M4.tr(-0.8, ry, 41.5), M4.ry(Math.PI))]); D.push([SL, M4.chain(M4.tr(0.9, ry, 41.8), M4.ry(Math.PI))]); S.focus = [0, 1, 0]; };
    S.shots = [
      { d: 5, cam: (t, u) => { const k = ease(u); return { e: V.lerp([0, ry + 1.4, 46], [0, ry + 1.8, 44], k), c: V.lerp([0, ry + 0.5, 30], [0, 0.8, 0], k) }; } },
      { d: 5, cam: (t, u) => ({ e: [-9 + u * 1.5, 1.2, 8], c: [0.6, 1.2, -1] }) },
      { d: 5, cam: (t, u) => ({ e: [0.3 - u * 0.3, 1.7, -6.4 + u * 0.6], c: [1.6, 1.65, -2.4] }) },
    ];
    S.capAt = 0.4; S.capEnd = 3.6;
    // şafak: sönmeye yüz tutmuş ateş, rüzgâr, uyanan kuşlar
    S.sound = { amb: { fire: 0.07, wind: 0.06 }, cues: [[1.5, 'bird', { vol: 0.26 }], [4.2, 'bird', { vol: 0.22 }], [8.4, 'horse_neigh', { vol: 0.2 }], [11.5, 'bird', { vol: 0.25 }]] };
    S.lights = [{ p: [0, 0.8, 0], c: '#ff8a3a', i: 0.8, r: 6, flick: true }];
    S.particles = (t, add) => { fireParts(R, add, 0, 0, 0, 0.5); if (Math.random() < 0.12) add([R.range(-60, 60), R.range(0.5, 3), R.range(-60, 30)], [0.4, 0, 0], [0.95, 0.9, 0.85, 0.35], 6, 6); };
    return S;
  });

  /* ---------- Final: gün batımında çiftlik, senet yerinde ---------- */
  Cinema.addScene('q_finale', (R, look, o) => {
    o = def(o, R);
    const hf = (x, z) => (Math.sin(x * 0.025) * Math.cos(z * 0.03) * 4 + Math.sin(x * 0.06 + z * 0.05)) * flatW(x, z, -30, 30, -20, 25, 25);
    const S = base(R, o, 'dusk', hf, [-240, -260, 240, 180], (x, z) => Math.abs(x) < 40 && z > -30 && z < 40);
    const m = S.m, g = new Mesh(GLOW);
    S.sky.sun = [0.1, 0.06, -1]; S.L.dir = V.norm([0.35, 0.35, 1]); S.L.ambC = C('#a888a8');
    ranch(m, g, R, 0, 0, 0, 0, false);
    figure(m, o.sully, -1.0, 0.25, 5.4, 0.15, 'stand');
    figure(m, look, 1.0, 0.25, 5.3, -0.15, 'stand');
    m.box(-0.62, 1.25, 5.75, 0.36, 0.46, 0.03, '#efe4c8');                                 // tapu kâğıdı
    finish(S, [g]);
    const hens = K.build(chickenMesh(S.L)), hp = K.horseParts(S.L, o.horseCol || '#6a4a2e', null);
    S.dyn = (t, D) => { for (let k = 0; k < 4; k++) D.push([hens, M4.chain(M4.tr(7 + k * 0.9, 0, 9 + Math.sin(k * 2) * 0.8), M4.ry(k + t * 0.4))]); K.drawHorse(D, hp, -7, 0, 14, 0.3, t * 0.5, false); S.focus = [0, 1.6, 5]; };
    S.shots = [
      { d: 5, cam: (t, u) => ({ e: [0.2, 1.7, 11 - u * 1.5], c: [0, 1.6, 5.4] }) },
      { d: 5, cam: (t, u) => ({ e: [-3.4, 1.8, 9.4], c: [-0.8, 1.6, 5.4] }) },
      { d: 6, cam: (t, u) => { const k = ease(u); return { e: V.lerp([2, 3, 16], [-8, 16, 34], k), c: V.lerp([0, 1.8, 5], [0, 3, -40], ease(cl01(u * 1.2))) }; } },
    ];
    S.capAt = 0.4; S.capEnd = 3.6;
    // son: akşam rüzgârı, kuşlar, atın kişnemesi
    S.sound = { amb: { wind: 0.07, crickets: 0.04 }, cues: [[2.0, 'bird', { vol: 0.25 }], [6.4, 'horse_neigh', { vol: 0.24 }], [12.0, 'hawk', { vol: 0.24 }]] };
    S.particles = (t, add) => { if (Math.random() < 0.3) add([R.range(-2, 2) + 3.4, 6.6, -1.5], [R.range(-0.2, 0.2), 0.9, 0], [0.35, 0.33, 0.33, 0.45], 1, 2.5); };
    return S;
  });
  /* ---------- Trenle yolculuk (oyunda yolu atlayınca, js/trainride.js): kırda hızla giden yolcu treni, ray kenarından
     geçişi, varış istasyonuna yanaşıp duruşu. Ortam varış yerinin doğası (o.env), ışık varış saati (o.tod); lokomotif
     ve vagonlar açılış sinematiğinin modelleri (js/opencine.js) ---------- */
  Cinema.addScene('trip_train', (R, look, o) => {
    o = def(o, R);
    const tod = TOD[o.tod] ? o.tod : 'day', night = tod === 'night';
    // lokomotifin z'si (tren −z yönünde gider): seyir hızıyla gelir, T1'den sonra düzgün yavaşlayıp ZS'de durur
    const ZS = -40, V0 = 26, T1 = 3.8, T = 6.0, DEC = V0 * (T - T1) / 2;
    const F = (t) => t <= T1 ? ZS + DEC + V0 * (T1 - t) : t < T ? ZS + V0 * (T - t) * (T - t) / (2 * (T - T1)) : ZS;
    const hf = (x, z) => (Math.sin(x * 0.02) * Math.cos(z * 0.018) * 5 + Math.sin(x * 0.05 + z * 0.03) * 1.4) * Math.min(1, Math.max(0, (Math.abs(x) - 5) / 18)) * flatW(x, z, -42, 14, ZS - 32, ZS + 52, 25);
    const S = base(R, o, tod, hf, [-260, -260, 260, 260], (x, z) => Math.abs(x) < 10 || (x > -44 && x < 16 && z > ZS - 34 && z < ZS + 54));
    const m = S.m, g = new Mesh(GLOW), L = S.L;
    // ray: traversler, raylar, telgraf direkleri
    for (let z = -258; z < 258; z += 1.15) m.box(0, 0.05, z, 2.8, 0.14, 0.32, '#5a3e26');
    for (const s of [-1, 1]) m.box(s * 0.75, 0.19, 0, 0.12, 0.14, 258, '#8a8a92');
    for (let z = -250; z < 250; z += 26) { m.box(4.2, 0, z, 0.25, 6, 0.25, '#5a3a22'); m.box(4.2, 5.4, z, 1.6, 0.15, 0.15, '#5a3a22'); }
    // istasyon: peron, bina (geceleyin pencereler yanar), su deposu
    m.box(-4.4, 0, ZS + 12, 4, 0.7, 34, '#7a5a3a');
    m.at(-11, 0, ZS + 12, Math.PI / 2, () => {
      m.box(0, 0, 0, 16, 4.2, 7, '#8a6a4a'); m.roof(0, 4.2, 0, 16, 1.6, 7, '#3a4a5a', 0.3); m.box(0, 2.5, 5.2, 18, 0.2, 3.4, '#3a4a5a');
      for (const sx of [-7.5, -2.5, 2.5, 7.5]) m.box(sx, 0, 6.6, 0.18, 2.5, 0.18, '#4a3422');
      const w = night ? g : m;
      for (const sx of [-5, 0, 5]) w.box(sx, 1.4, 3.56, 1.4, 1.2, 0.06, night ? '#ffc870' : '#6a8aa0');
    });
    m.at(9, 0, ZS + 30, 0, () => { for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) m.box(a * 1.4, 0, b * 1.4, 0.3, 6, 0.3, '#5a3a22'); m.cyl(0, 6, 0, 2.2, 2.4, 12, '#7a5a3a', 'y', '#6a4a2a'); m.cone(0, 8.4, 0, 2.4, 1.1, 12, '#5a4030'); });
    finish(S, [g]);
    // yolcu treni: lokomotif, kömür vagonu, iki yolcu vagonu, yük vagonu
    const lg = new Mesh(GLOW), LB = K.build(K.locoParts(L, lg)), LG = K.build(lg);
    const TB = K.build((() => { const t = new Mesh(L); t.box(0, 0.6, 0, 2.4, 2.2, 4.5, '#2a2a2e'); t.box(0, 2.8, 0, 2.2, 0.5, 4.2, '#1a1410'); return t; })());
    const PB = K.build(K.carMesh(L, 'pass')), BB = K.build(K.carMesh(L, 'box'));
    S.dyn = (t, D) => {
      const z = F(t), bob = t < T ? Math.sin(t * 23) * 0.015 : 0;
      D.push([LB, M4.chain(M4.tr(0, 0.2 + bob, z), M4.ry(Math.PI))]); D.push([LG, M4.chain(M4.tr(0, 0.2 + bob, z), M4.ry(Math.PI))]);
      D.push([TB, M4.tr(0, 0.2 + bob, z + 8.2)]); D.push([PB, M4.tr(0, 0.2 - bob, z + 15.5)]); D.push([PB, M4.tr(0, 0.2 + bob, z + 27)]); D.push([BB, M4.tr(0, 0.2 - bob, z + 38.5)]);
      S.focus = [0, 2, z + 10];
    };
    S.shots = [
      // yanından: kırda hızla giden tren, buhar arkaya savrulur
      { d: 2.2, cam: (t, u) => { const z = F(t); return { e: [15 - u * 2, 4.6 + u * 0.8, z + 20], c: [0, 2.4, z + 12], shake: 0.006 }; } },
      // ray kenarından: lokomotif kameranın yanından geçer
      { d: T1 - 2.2, cam: (t) => ({ e: [4.6, 1.5, F(2.2) - 28], c: [0, 2.6, F(t) + 4], shake: 0.012 }) },
      // peron: tren istasyona yanaşıp durur
      { d: T - T1 + 0.4, cam: (t, u) => ({ e: [-5.6, 2.4, ZS - 13 + u * 1.5], c: [-0.4, 2.1, F(t) + 7] }) },
    ];
    S.capAt = T1 + 0.3; S.capEnd = T + 0.4;
    S.cap = { k: '', n: '', s: '' };
    // düdük, rüzgâr, ray tıkırtısı (seyirde sık, yavaşlarken seyrek)
    S.sound = { amb: { wind: 0.08, crickets: night ? 0.03 : 0 }, cues: [[0.2, 'train_whistle', { vol: 0.5 }], [T1 + 0.2, 'train_whistle', { vol: 0.38, rate: 0.95 }]],
      tick: (t, t0, play) => { for (const b of K.beats(t0, t, 0, T1, 2.6)) play('step_wood', { vol: 0.12, rate: 0.7 }); for (const b of K.beats(t0, t, 0, T1, 2.6, 0.3)) play('step_wood', { vol: 0.09, rate: 0.75 }); for (const b of K.beats(t0, t, T1, T - 0.3, 1.1)) play('step_wood', { vol: 0.08, rate: 0.7 }); } };
    S.particles = (t, add) => {
      if (S.T.stars) stars(S, R, add);
      const z = F(t), moving = t < T;
      // bacadan buhar: giderken arkaya savrulur, dururken yukarı kabarır
      if (Math.random() < (moving ? 0.85 : 0.3)) add([R.range(-0.2, 0.2), 5.2, z - 2.2], [R.range(-0.3, 0.3), moving ? 1.6 : 2.4, moving ? 4 + R.range(0, 3) : R.range(-0.3, 0.3)], [0.86, 0.86, 0.84, 0.6], 1.3, 2.4);
      // tekerleklerin kaldırdığı toz
      if (moving && Math.random() < 0.35) add([R.pick([-1.6, 1.6]), 0.25, z + R.range(4, 40)], [R.range(-0.5, 0.5), 0.3, 2], [0.72, 0.64, 0.5, 0.35], 1.2, 1);
    };
    return S;
  });
})();
