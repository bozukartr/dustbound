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

  /* ---------- oyuncular ve kurgu (js/cineactors.js) ----------
     İki kişilik sahnelerde P oyuncu, S karşısındaki (akıl hocası; hikâyeye göre rakip ya da akraba: o.sully görünüşü).
     Satırlar sahneye S.plan'da verilir (sesin şiddet zarfı, yönerge); konuşma kurgusu K.cutDialog'dan. */
  const SCL = (k) => new Float32Array([k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, 0, 0, 0, 1]);
  // fener (sol elde): demir çerçeve, ışıyan cam (gölgelendiricide ışığı yok: parlar), sapı avuçta
  const lantern = (L) => {
    const frame = K.prop(L, (m) => {
      const ir = D3.C('#2a2420');
      m.tube([0.6, 9.25, -4.55], [0.6, 8.5, -4.55], 0.12, 0.12, ir, { seg: 4 });
      m.cyl(0.6, 8.05, -4.55, 0.95, 0.45, ir, { seg: 8, r2: 0.4 });
      m.cyl(0.6, 5.85, -4.55, 1.0, 0.3, ir, { seg: 8 });
      for (const [a, b] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) m.box(0.6 + a, 7.0, -4.55 + b, 0.08, 0.95, 0.08, ir);
    });
    const gm = new Mesh(GLOW); gm.box(0.6, 6.15, -4.55, 1.2, 1.85, 1.2, '#ffd890'); gm.box(0.6, 6.6, -4.55, 0.5, 0.7, 0.5, '#fff4c0');
    return { frame, glow: K.build(gm) };
  };
  const cupProp = (L) => K.prop(L, (m) => { m.cyl(0.95, 8.7, 4.55, 0.55, 1.05, D3.C('#7a7a80'), { seg: 8 }); m.tube([1.5, 9.5, 4.55], [1.7, 9.0, 4.55], 0.12, 0.12, D3.C('#6a6a70'), { seg: 4 }); });
  // tapu kâğıdı: iki elin önünde, yüze doğru eğik (göğüs kemiğine bağlı)
  const deedProp = (L) => K.prop(L, (m) => {
    m.push(D3.M4.mul(D3.M4.translate(4.9, 15.0, 0), D3.M4.rotZ(0.55)));
    m.box(0, 0, 0, 0.05, 1.7, 1.3, D3.C('#efe4c8'));
    for (let k = 0; k < 6; k++) m.box(0.06, 1.1 - k * 0.38, 0, 0.01, 0.05, k ? 0.95 : 0.6, D3.C('#5a4a3a'));
    m.box(0.06, -1.2, 0.55, 0.01, 0.2, 0.2, D3.C('#a8281e'));
    m.pop();
  });
  /* iki kişilik konuşma: S.plan satırları alır, konuşma kurgusunu kurar. c: { A: oyuncu (P), B: karşıdaki (S),
     side, est, out, cu, over, a0 (satırsızken konuşmanın bittiği an), cams (setup ayarları) } */
  function dialog(S, tl, c) {
    S.plan = (lines, dur) => {
      tl.T = K.talk(lines || []);
      const last = tl.T.L[tl.T.L.length - 1];
      tl.a = last ? last.t + Math.min(last.d, last.vd + 0.3) : c.a0 || 4;
      const out = typeof c.out === 'function' ? c.out() : c.out, outD = out.seq ? out.seq.reduce((a, x) => a + x.d, 0) : out.d;
      tl.total = Math.max(dur || 0, tl.a + outD, c.min || 0);
      if (c.onPlan) c.onPlan(tl);
      const hP = () => c.A.head || c.hp, hS = () => c.B.head || c.hs;
      const cams = K.dialogCams(hP, hS, c.side || 1, c.cams || {});
      return K.cutDialog({ talk: tl.T, total: tl.total, min: c.minShot || 1.8, est: typeof c.est === 'function' ? c.est() : c.est, cam: c.cam || ((kind, who, l) => cams(kind, who, l)), out, cu: c.cu, over: c.over });
    };
  }

  /* ---------- Bölüm 3: çiftliğe giden yol (gündüz, iki atlı) ----------
     Yan yana adımla giderler, konuşurlar; Sully atının boynunu okşar ("şimdi at var"), Martha'yı anınca başı düşer.
     Konuşma bitince tırısa kalkarlar; vinç sırtın ardındaki çiftliği gösterir. */
  Cinema.addScene('q_ride', (R, look, o) => {
    o = def(o, R);
    const trail = (z) => Math.sin(z * 0.04) * 3, slope = (z) => 0.12 * Math.cos(z * 0.04);
    const hf = (x, z) => (Math.sin(x * 0.03) * Math.cos(z * 0.025) * 5 + Math.sin(x * 0.07 + z * 0.04) * 1.2 + Math.max(0, -z - 60) * 0.06) * Math.min(1, Math.abs(x - trail(z)) / 10) * flatW(x, z, -25, 25, -110, -75, 25);
    const S = base(R, o, 'day', hf, [-240, -220, 240, 200], (x, z) => Math.abs(x - trail(z)) < 7 || (Math.abs(x) < 35 && z < -60 && z > -120));
    const E = S.E, m = S.m, g = new Mesh(GLOW);
    for (let z = -80; z < 190; z += 2) { const x = trail(z); m.box(x, hf(x, z) + 0.02, z, 3.2, 0.05, 2.2, E.road); }
    const ry = hf(0, -92);
    ranch(m, g, R, 0, ry, -92, 0, false);
    finish(S, [g]);
    const PH = new K.Horse(S.L, { col: o.horseCol || '#6a4a2e', saddle: true, bags: true }, { seed: 7 }), SH = new K.Horse(S.L, { col: '#3a2a20', mane: '#1a1410', saddle: true, blanket: '#6a2a20' }, { seed: 8 });
    const PL = new K.Human(S.L, look, { seed: 21 }), SU = new K.Human(S.L, o.sully, { seed: 22 });
    const tl = { T: K.talk([]), a: 9 }, Z0 = 52;
    // yol: konuşurken adım (1.7 m/sn), konuşma bitince 1.5 sn'de tırısa (3.4 m/sn)
    const dist = (t) => { const u = Math.max(0, t - tl.a - 0.3); return 1.7 * t + 1.7 * (u < 1.5 ? u * u / 3 : 0.75 + (u - 1.5)); };
    const mvAt = (t) => 0.35 + 0.25 * cl01((t - tl.a - 0.3) / 1.5);
    const at = (t, side) => { const z = Z0 - dist(t), x = trail(z) + side, a = Math.atan2(-slope(z), -1); return { p: [x, hf(x, z), z], a, z }; };
    S.dyn = (t, D) => {
      const T = tl.T, d = dist(t), ph = K.gait(d, 'horse'), mv = mvAt(t), pp = at(t, -1.05), sp = at(t, 1.05);
      PH.draw(D, PH.root(pp.p, pp.a), D3.HPOSE.walk(ph, mv));
      SH.draw(D, SH.root(sp.p, sp.a), D3.HPOSE.walk(ph + 1.9, mv));
      const ahead = [trail(pp.z - 60), hf(0, pp.z - 60) + 4, pp.z - 60];
      PL.act(D, t, { R: PH.seat(), base: K.P.ride(t, mv, ph, 21), arms: 'reins', talk: T, key: 'P', other: SU, otherKey: 'S', away: ahead, blob: false });
      const pat = (() => { const l = T.own('S', t); if (!l || l.g !== 'touch') return 0; const u = t - l.t; return K.sm(u / 0.5) * K.sm((l.vd + 0.2 - u) / 0.5); })();
      SU.act(D, t, { R: SH.seat(), base: K.P.ride(t, mv, ph + 1.9, 22), arms: 'reins', talk: T, key: 'S', other: PL, otherKey: 'P', away: ahead, touch: SH.at(2, [10.6, 28.6, 1.9]), blob: false,
        pose: pat ? (p) => { p[2] = [p[2][0], p[2][1], p[2][2] - 0.35 * pat]; } : null });
      S.focus = [pp.p[0] + 1, pp.p[1] + 1.5, pp.z];
    };
    dialog(S, tl, { A: PL, B: SU, side: -1, hp: [0, 2.4, Z0], hs: [2, 2.4, Z0], cams: { ots: { back: 1.3, off: 1.1, fov: 0.55 }, cu: { dist: 2.1 } },
      est: { through: true, cam: (t, u) => { const p = at(t, 0); return { e: [p.p[0] + 8.5 - u * 1.4, p.p[1] + 3.0, p.z - 9 + u * 2], c: [p.p[0] + 0.2, p.p[1] + 2.0, p.z - 0.5], fov: 0.75 }; } },
      out: { d: 6.2, cam: (t, u) => { const p = at(t, 0), x = p.p[0], z = p.z, k = ease(u); return { e: V.lerp([x - 2.5, hf(x, z) + 3.0, z + 8], [x - 7, hf(x, z) + 13, z + 19], k), c: V.lerp([x, hf(x, z) + 2.2, z - 6], [0, ry + 3, -92], ease(cl01(u * 1.3))), fov: 0.85 }; } } });
    S.capAt = 0.4; S.capEnd = 3.6;
    // iki atlı: adımda dört vuruş, tırısta sık; rüzgâr, kuşlar ve şahin
    S.sound = { rev: 'open', voRev: 0.35, amb: { wind: 0.07 }, cues: [[2.2, 'bird', { vol: 0.28 }], [7.5, 'hawk', { vol: 0.3 }], [12.4, 'bird', { vol: 0.22 }]],
      tick: (t, t0, play) => { const hz = 2.6 + 1.2 * cl01((t - tl.a - 0.3) / 1.5), v = 0.26 + 0.1 * cl01((t - tl.a) / 1.5); for (const b of K.beats(t0, t, 0, 90, hz)) play('hoof_dirt', { vol: v }); for (const b of K.beats(t0, t, 0, 90, hz, 0.45)) play('hoof_dirt', { vol: v * 0.75 }); } };
    S.particles = (t, add) => { if (Math.random() < 0.25 + 0.3 * cl01(t - tl.a)) { const p = at(t, 0); add([p.p[0] + R.range(-1.5, 1.5), p.p[1] + 0.2, p.z + 1.4], [0, 0.3, 0.8], [0.75, 0.64, 0.48, 0.45], 1.1, 1.3); } };
    return S;
  });

  /* ---------- Bölüm 4: akşam, kümese sokulan çakallar ----------
     Verandada fenerli Sully birden susar, dinler ("Şşt"); oyuncunun sorusu karanlıktaki çakalların üstünden duyulur;
     Sully kümesi gösterir, oyuncu verandadan koşar. */
  Cinema.addScene('q_coyote', (R, look, o) => {
    o = def(o, R);
    const hf = (x, z) => (Math.sin(x * 0.025) * Math.cos(z * 0.03) * 4 + Math.sin(x * 0.06 + z * 0.05)) * flatW(x, z, -30, 30, -20, 25, 25);
    const S = base(R, o, 'dusk', hf, [-220, -240, 220, 160], (x, z) => Math.abs(x) < 40 && z > -30 && z < 40);
    const m = S.m, g = new Mesh(GLOW);
    ranch(m, g, R, 0, 0, 0, 0, true);
    finish(S, [g]);
    const PL = new K.Human(S.L, look, { seed: 21 }), SU = new K.Human(S.L, o.sully, { seed: 22 }), LN = lantern(S.L);
    const coy = [0, 1, 2].map(() => new K.Beast(S.L, 'coyote')), hen = new K.Beast(S.L, 'chicken');
    // çakalın gözleri: karanlıkta ışığı geri verir (başa bağlı iki küçük parlak nokta)
    const shine = (() => { const d = ANIMALS.coyote, Lh = d.len * 1.25, W = d.wid * 0.85, legH = Math.max(2.4, Lh * 0.42), bodyR = Math.max(1.6, W * 0.55), y = legH + bodyR * 0.8, e = new Mesh(GLOW);
      for (const sd of [-1, 1]) e.box(Lh * 0.62, y + bodyR * 0.62, sd * W * 0.17, 0.16, 0.14, 0.16, '#fff0a0'); return K.build(e); })();
    const hens = []; for (let k = 0; k < 6; k++) hens.push([9 + R.range(-2.5, 2.5), 8 + R.range(-1, 2.5), R.range(0, TAU), k]);
    const COOP = [9, 0.8, 6.5], FIELD = [26, 1.0, 24];
    const tl = { T: K.talk([]), a: 9 };
    // çakallar çalılıktan kümese sokulur: yol boyunca ilerler, başları alçakta
    const C0 = [[30, 26, 0], [36, 18, 1.4], [26, 34, 2.6]];
    const cpos = (c, t) => { const k = Math.min(1, t / 14); return [c[0] + (12.5 - c[0]) * k * 0.78 + Math.sin(t * 0.7 + c[2]) * 0.5, c[1] + (10.5 - c[1]) * k * 0.78]; };
    S.dyn = (t, D) => {
      const T = tl.T, run = t > tl.a + 0.2;
      const ru = Math.max(0, t - tl.a - 0.2), rd = ru * 4.2, pp = run ? [0.85 + rd * 0.55, 0.25 * Math.max(0, 1 - ru * 2), 5.0 + rd * 0.48] : [0.8, 0.25, 4.95];
      SU.act(D, t, { R: SU.root([-0.55, 0.25, 5.15], 1.05), talk: T, key: 'S', other: run ? null : PL, otherKey: 'P', away: FIELD, look: run ? COOP : null, pointAt: COOP, arms: 'lantern',
        pose: run ? (p) => { p[4] = [0.25, 0, 1.6]; p[5] = [0, 0, 0.2]; } : null });
      PL.act(D, t, { R: PL.root(pp, run ? 0.86 : -1.75), base: run ? K.P.walk(K.gait(rd, 'gallop') * 1.6, 1, t, 21) : null, talk: T, key: 'P', other: run ? null : SU, otherKey: 'S', away: FIELD, look: run ? COOP : null });
      // fener sol elde; ışığı elin yerinden
      SU.hold(D, LN.frame, 5); SU.hold(D, LN.glow, 5);
      S.lamp = SU.at(5, [0.6, 6.6, -4.55]);
      for (let i = 0; i < 3; i++) {
        const c = C0[i], [x, z] = cpos(c, t), [x1, z1] = cpos(c, t + 0.1), a = Math.atan2(x1 - x, z1 - z), mv = 0.45;
        const pose = D3.animalPose({ phase: t * 3.2 + c[2], mv, id: i }, t); pose[2] = [0, 0, -0.35 + Math.sin(t * 2 + i) * 0.06];
        coy[i].draw(D, coy[i].root([x, hf(x, z), z], a), pose, { bs: 1.3, yaw: a });
        D.push([shine, M4.mul(coy[i].R, coy[i].W[2])]);
      }
      const fl = t > 6;
      for (const [x, z, a, k] of hens) { const st = fl ? { phase: t * 9 + k, mv: 0.6, id: k } : { phase: 0, mv: 0, id: k, state: (k + Math.floor(t * 0.5)) % 3 ? 'eat' : 'idle' }; hen.draw(D, hen.root([x + (fl ? Math.sin(t * 3 + a) * 0.25 : 0), 0, z], a + (fl ? t * 1.5 : 0)), D3.animalPose(st, t), { bs: 0.6 }); }
      S.focus = run ? [pp[0], 1, pp[2]] : [0, 1.4, 5];
    };
    S.lights = (t) => [{ p: S.lamp || [-1.2, 1.0, 5.2], c: '#ffb060', i: 1.0, r: 6, flick: true }];
    dialog(S, tl, { A: PL, B: SU, side: 1, hp: [0.8, 1.85, 4.95], hs: [-0.55, 1.85, 5.15], cams: { ots: { back: 1.3, off: 0.7, fov: 0.5 } },
      est: { d: 3.2, cam: (t, u) => ({ e: [-0.5 + u * 0.8, 2.2, 12.5 - u * 1.4], c: [-0.2, 1.6, 5], fov: 0.7 }) },
      // oyuncunun sorusu karanlıktaki çakalların üstünden: yerden, otların arasından
      // gün batımına karşı, yerden: otların arasından sokulan çakalların karaltısı
      over: (l) => l.who === 'P' && l.i <= 2 ? (t, u) => { const [x, z] = cpos(C0[0], t); return { e: [x + 1.5 - u * 0.4, 0.38, z + 7.5], c: [x - 1.2, 0.55, z - 6], fov: 0.5 }; } : null,
      out: { d: 3.6, cam: (t, u) => ({ e: [14.5 - u * 0.6, 1.5, 15.5], c: [5.5, 1.1, 6.5], fov: 0.75 }) } });
    S.capAt = 0.4; S.capEnd = 3.6;
    // alacakaranlık: yaklaşan çakalların ulumaları, hırıltı; kaçışan tavuklar
    S.sound = { rev: 'open', voRev: 0.35, amb: { wind: 0.05, crickets: 0.07 }, cues: [[1.6, 'coyote_howl', { vol: 0.38 }], [4.9, 'coyote_howl', { vol: 0.3, rate: 1.06 }], [7.4, 'growl', { vol: 0.28 }], [9.8, 'coyote_howl', { vol: 0.42 }]] };
    S.particles = (t, add) => { if (Math.random() < 0.06) add([R.range(-30, 30), R.range(1, 4), R.range(-10, 30)], [0, 0.2, 0], [0.9, 0.95, 0.5, 0.8], -1.2, 2); };
    return S;
  });

  /* ---------- Bölüm 6: gece, verandada itiraf ----------
     Verandada iki sandalye, aralarında fener. Sully öne eğilmiş, dirsekleri dizlerinde anlatır; oyuncu dinler, sorar.
     Martha'nın mezarını anarken uzağa bakar. Sonunda dizlerine vurup kalkar, eve girer; oyuncu gecede yalnız kalır. */
  Cinema.addScene('q_porch', (R, look, o) => {
    o = def(o, R);
    const hf = (x, z) => (Math.sin(x * 0.025) * Math.cos(z * 0.03) * 4) * flatW(x, z, -30, 30, -20, 25, 25);
    const S = base(R, o, 'night', hf, [-220, -240, 220, 160], (x, z) => Math.abs(x) < 40 && z > -30 && z < 40);
    const m = S.m, g = new Mesh(GLOW);
    ranch(m, g, R, 0, 0, 0, 0, true);
    // iki sandalye direklerin arasında (önleri avluya açık), aralarında fenerli sandık
    const SX = -2.7, PX = -0.25, TX = -1.45;
    g.box(TX, 1.05, 5.0, 0.22, 0.32, 0.22, '#ffd080');
    m.box(TX, 0.25, 5.0, 0.7, 0.8, 0.6, '#5a3a22');                                      // sandık-masa
    for (const sx of [SX, PX]) { m.box(sx, 0.25, 4.9, 0.8, 0.5, 0.8, '#6a4a2a'); m.box(sx, 0.75, 4.45, 0.8, 0.9, 0.12, '#6a4a2a'); }
    // Martha'nın mezarı: evin yanında, küçük tepede tahta haç
    m.at(-14, hf(-14, 14), 14, 0.2, () => { m.box(0, 0, 0, 0.14, 1.2, 0.14, '#8a7a62'); m.box(0, 0.75, 0, 0.7, 0.12, 0.12, '#8a7a62'); m.box(0, 0, 0.6, 1.0, 0.15, 1.6, '#4a4030'); });
    finish(S, [g]);
    const AL = warm(0.5), PL = new K.Human(AL, look, { seed: 21 }), SU = new K.Human(AL, o.sully, { seed: 22 });
    const tl = { T: K.talk([]), a: 9 }, SEAT = K.sitY(0.75), GRAVE = [-14, 1.0, 14.6];
    S.dyn = (t, D) => {
      const T = tl.T, u = cl01((t - tl.a - 0.2) / 0.9), gone = t > tl.a + 3.3;
      // Sully: anlatırken öne eğik; konuşma bitince kalkar, kapıya yürür
      if (!gone) {
        // kapıya yürüyüş: sandalyeden kapının önüne (2.4 m)
        const up = ease(u), wk = cl01((t - tl.a - 1.1) / 2.0), dd = ease(wk) * 2.4, dir = [0.84, -0.54];
        const base = up < 1 ? K.P.mix(K.P.sit(t, 22, 0.32), K.P.stand(t, 22), up) : K.P.walk(K.gait(dd, 'h'), wk > 0 && wk < 1 ? 0.45 : 0, t, 22);
        SU.act(D, t, { R: SU.root([SX + dd * dir[0], SEAT + (0.25 - SEAT) * up, 4.95 + dd * dir[1]], 0.38 + (2.14 - 0.38) * ease(cl01((t - tl.a - 0.85) / 0.5))), base, arms: up > 0.5 ? null : 'clasp', armsK: 1 - up, talk: T, key: 'S', other: PL, otherKey: 'P', away: GRAVE, lookK: wk > 0 ? 0.2 : 1, blob: false });
      }
      PL.act(D, t, { R: PL.root([PX, SEAT, 4.95], -0.38), base: K.P.sit(t, 21, 0.05), arms: 'lap', talk: T, key: 'P', other: gone ? null : SU, otherKey: 'S', look: gone ? [6, 1.2, 30] : null, blob: false });
      S.focus = [0, 1.5, 5];
    };
    // fener ve pencerelerden sıcak ışık: verandada oturanlar karanlıkta kalmasın
    S.lights = [{ p: [TX, 1.4, 5.3], c: '#ffb060', i: 1.15, r: 5.5, flick: true }, { p: [-2.6, 1.4, 4.0], c: '#ffc070', i: 0.55, r: 3.6 }, { p: [2.6, 1.4, 4.0], c: '#ffc070', i: 0.55, r: 3.6 }];
    dialog(S, tl, { A: PL, B: SU, side: -1, hp: [PX, 1.35, 4.95], hs: [SX, 1.3, 4.95], cams: { ots: { back: 1.2, off: 0.7, fov: 0.5 }, cu: { dist: 1.9, nk: 0.22 } },
      est: { d: 4.2, cam: (t, u) => { const k = ease(u); return { e: V.lerp([0, 5, 30], [0, 2.6, 17], k), c: [0, 1.5, 4.5], fov: 0.7 }; } },
      out: { seq: [
        { d: 3.2, cam: (t, u) => ({ e: [1.0 - u * 0.4, 1.4, 9.6], c: [-1.2, 1.3, 4.6], fov: 0.62 }) },
        { d: 3.0, cam: (t, u) => { const k = ease(u); return { e: V.lerp([2, 2.2, 12], [4, 6.5, 30], k), c: [0, 1.6, 4.5], fov: 0.7 }; } },
      ] } });
    S.capAt = 0.4; S.capEnd = 3.6;
    // gece verandası: cırcır böcekleri, baykuş, çok uzakta bir çakal; Sully kalkınca tahta gıcırdar, kapı
    S.sound = { rev: 'open', voRev: 0.45, amb: { crickets: 0.16, wind: 0.03 }, cues: [[3.6, 'owl', { vol: 0.3 }], [10.6, 'coyote_howl', { vol: 0.14, muffle: 2200 }]],
      tick: (t, t0, play) => { const a = tl.a; if (t0 < a + 0.3 && t >= a + 0.3) play('step_wood', { vol: 0.3, rate: 0.8 }); for (const b of K.beats(t0, t, a + 1.2, a + 3.1, 1.6)) play('step_wood', { vol: 0.28 }); if (t0 < a + 3.2 && t >= a + 3.2) play('door_close', { vol: 0.3 }); } };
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
    const T0 = o.town && typeof G !== 'undefined' && G.world && G.world.towns.find(t => t.id === o.town);
    const g0 = T0 && T0.gates[0], g1 = T0 && T0.gates[T0.gates.length - 1];
    const WT = g0 && g1 ? K.worldTown(m, new Mesh(GLOW), T0.id, { anchor: [g0.x * TS + 8, g0.y * TS + 8], at: [0, 0, 30], rot: -Math.PI / 2 - Math.atan2(g1.y - g0.y, g1.x - g0.x) }) : null;
    if (!WT) {
      K.town(m, R, 0, -70, 30, { street: 6, gable: o.env === 'forest' ? 0.7 : 0.25, church: o.env !== 'desert' });
      for (let z = -80; z < 30; z += 2) m.box(0, 0.02, z, 6, 0.05, 2.2, S.E.road);
    }
    for (let z = 30; z < 200; z += 2) m.box(0, 0.02, z, 6, 0.05, 2.2, S.E.road);
    finish(S);
    // sokakta kasabalılar: kimi yürür, kimi durup bakar (gerçek kasabada cadde noktalarında)
    const folk = [];
    for (let k = 0; k < 6; k++) {
      const lk = randomLook(R.chance(0.5) ? 'm' : 'f', R);
      let x, z; if (WT && T0.streetPts.length) { const sp = R.pick(T0.streetPts); [x, z] = WT.P(sp.x, sp.y); x += R.range(-1, 1); } else { x = R.pick([-4.6, 4.6]) + R.range(-0.4, 0.4); z = R.range(-50, 20); }
      folk.push({ A: new K.Human(S.L, lk, { seed: 40 + k }), x, z, a: R.range(0, TAU), walk: k % 2 === 0, sp: R.range(1.0, 1.4), dir: R.chance(0.5) ? 1 : -1 });
    }
    const PH = new K.Horse(S.L, { col: o.horseCol || '#6a4a2e', saddle: true, bags: true }, { seed: 7 }), SH = new K.Horse(S.L, { col: '#3a2a20', mane: '#1a1410', saddle: true, blanket: '#6a2a20' }, { seed: 8 });
    const PL = new K.Human(S.L, look, { seed: 21 }), SU = new K.Human(S.L, o.sully, { seed: 22 });
    const tl = { T: K.talk([]), a: 7 }, pz = (t) => 47 - t * 1.75;
    S.dyn = (t, D) => {
      const T = tl.T, z = pz(t), d = t * 1.75, ph = K.gait(d, 'horse');
      PH.draw(D, PH.root([-1.0, 0, z], Math.PI), D3.HPOSE.walk(ph, 0.35));
      SH.draw(D, SH.root([1.05, 0, z + 0.3], Math.PI), D3.HPOSE.walk(ph + 2.2, 0.35));
      PL.act(D, t, { R: PH.seat(), base: K.P.ride(t, 0.35, ph, 21), arms: 'reins', talk: T, key: 'P', other: SU, otherKey: 'S', away: [0, 3, z - 40], blob: false });
      SU.act(D, t, { R: SH.seat(), base: K.P.ride(t, 0.35, ph + 2.2, 22), arms: 'reins', talk: T, key: 'S', other: PL, otherKey: 'P', away: [6, 2, z - 20], blob: false });
      for (const f of folk) {
        if (f.walk) { const w = (t - 6) * f.sp * f.dir; f.A.act(D, t, { R: f.A.root([f.x, 0.1, f.z + w], f.dir > 0 ? 0 : Math.PI), base: K.P.walk(K.gait(Math.abs(w), 'h'), 0.5, t, f.A.seed), look: [f.x, 1.6, f.z + w + f.dir * 5] }); }
        else f.A.act(D, t, { R: f.A.root([f.x, 0.1, f.z], Math.atan2(-f.x, z - f.z)), look: PL.head || [0, 2.4, z] });
      }
      S.focus = [0, 2, z];
    };
    dialog(S, tl, { A: PL, B: SU, side: 1, hp: [-1, 2.4, 62], hs: [1, 2.4, 62], cams: { ots: { back: 1.2, off: 1.0, fov: 0.55 }, cu: { dist: 2.0 } },
      est: { through: true, cam: (t, u) => { const z = pz(t); return { e: [0.4, 1.3, z - 12 + u * 2], c: [0, 2.1, z], fov: 0.72 }; } },
      out: { d: 5.5, cam: (t, u) => { const z = pz(t), k = ease(u); return { e: V.lerp([-2, 3, z + 7], [-3, 9, z + 16], k), c: V.lerp([0, 2.3, z - 6], [0, 3, -40], k), fov: 0.8 }; } } });
    S.capAt = 0.4; S.capEnd = 3.6;
    // sabah kasabası: kalabalık uğultusu, adımlayan iki atın nalları
    S.sound = { rev: 'street', voRev: 0.5, amb: { crowd: 0.09, wind: 0.04 }, cues: [[3.2, 'horse_neigh', { vol: 0.28 }], [8.6, 'door_open', { vol: 0.16 }], [11.4, 'saloon_door', { vol: 0.2 }]],
      tick: (t, t0, play) => { for (const b of K.beats(t0, t, 0, 60, 2.4)) play('hoof_dirt', { vol: 0.32 }); for (const b of K.beats(t0, t, 0, 60, 2.4, 0.5)) play('hoof_dirt', { vol: 0.24 }); } };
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

  /* ---------- Bölüm 8: gece, saloonun ışıkları ----------
     İkisi yan yana saloona yürür; konuşurken birbirine döner. Verandada sızmış bir sarhoş, bağlı atlar kuyruk sallar. */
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
    const NF = [-1, 0];
    // yanal yön: cepheden uzağa (cadde tarafı); kamera hep o yandan bakar
    const out = (f) => { const v = [-f[1], f[0]]; return v[0] * NF[0] + v[1] * NF[1] >= 0 ? v : [-v[0], -v[1]]; };
    // bağlı atlar kapının yolun gelmediği yanında (yürüyenler atların içinden geçmesin)
    const from = Math.sign(path.at(path.len - 4)[1] - DOOR[1]) || 1, HZ = DOOR[1] - from * 3, HX = WT ? 4.6 : 3.4;
    finish(S, [g]);
    const AL = warm(0.5);
    const H1 = new K.Horse(S.L, { col: o.horseCol || '#6a4a2e', saddle: true, bags: true }, { seed: 7 }), H2 = new K.Horse(S.L, { col: '#3a2a20', mane: '#1a1410', saddle: true, blanket: '#6a2a20' }, { seed: 8 });
    const PL = new K.Human(AL, look, { seed: 21 }), SU = new K.Human(AL, o.sully, { seed: 22 }), DR = new K.Human(AL, randomLook('m', R), { seed: 30 });
    const tl = { T: K.talk([]), a: 9 };
    const v = clamp(path.len / 12, 1.1, 1.7), ws = (t) => Math.min(path.len, t * v), walking = (t) => t * v < path.len;
    // yürüyenlerin yeri: yolun s noktasında oyuncu solda, Sully sağda ve çeyrek adım geride
    const place = (s) => { const p = path.at(s), f = path.dir(s), sv = [-f[1], f[0]]; return { p, f, pp: [p[0] - sv[0] * 0.75, 0, p[1] - sv[1] * 0.75], sp: [p[0] + sv[0] * 0.75 - f[0] * 0.25, 0, p[1] + sv[1] * 0.75 - f[1] * 0.25] }; };
    S.dyn = (t, D) => {
      const TT = tl.T;
      H1.draw(D, H1.root([HX, 0, HZ], Math.PI / 2), D3.HPOSE.stand(t, 0.4, 0)); H2.draw(D, H2.root([HX, 0, HZ - from * 2.5], Math.PI / 2), D3.HPOSE.stand(t, 1.8, 0));
      // verandada sızmış sarhoş: başı göğsünde, ağır ağır soluk alır
      DR.act(D, t, { R: DR.root([DOOR[0], K.sitY(0.22 + 0.42), DOOR[1] - from * 2.5], -Math.PI / 2), base: K.P.sit(t * 0.6, 30, 0.45), arms: 'lap', eyesShut: true, lookK: 0, pose: (p) => { p[3] = [0.15, 0, -0.55]; }, blob: false });
      const s = ws(t), { p, f, pp, sp } = place(s), a = Math.atan2(f[0], f[1]), wk = walking(t) ? 0.5 : 0;
      PL.act(D, t, { R: PL.root(pp, a), base: wk ? K.P.walk(K.gait(s, 'h'), wk, t, 21) : null, talk: TT, key: 'P', other: SU, otherKey: 'S', away: [DOOR[0] + 2.4, 2.2, DOOR[1]], lookK: 0.8 });
      SU.act(D, t, { R: SU.root(sp, a), base: wk ? K.P.walk(K.gait(s + 0.35, 'h'), wk, t, 22) : null, talk: TT, key: 'S', other: PL, otherKey: 'P', away: [DOOR[0] + 2.4, 2.2, DOOR[1]], lookK: 0.8 });
      S.focus = [p[0], 1.6, p[1]];
    };
    // saloonun içi (kapıdan bakınca ışıklı salon)
    const IN = [DOOR[0] + 2.4, 2.4, DOOR[1]];
    /* kamera yerleşimi: sokağın genişliği kasabadan kasabaya değişir; her çekim için adaylar arasından, çekim boyunca
       o kasabanın binalarına çarpmayan ve (see) yürüyen ikisinin de başını bir köşenin arkasında bırakmayan (en çok
       örnekte açık kalan) seçilir */
    const heads = (t) => { const w = place(ws(t)); return [[w.pp[0], 1.5, w.pp[2]], [w.sp[0], 1.5, w.sp[2]]]; };
    const pickCam = (cands, mk, a, b, see) => {
      let best = cands[0], bn = -1; const top = see ? 34 : 17;
      for (const cd of cands) {
        let n = 0;
        for (let k = 0; k <= 16; k++) { const tt = a + (b - a) * k / 16, q = mk(cd)(tt, k / 16); if (K.camClear(q.e, q.c)) n++; if (see && heads(tt).every(h => K.camSees(q.e, h))) n++; }
        if (n > bn) { bn = n; best = cd; } if (n === top) break;
      }
      return mk(best);
    };
    // sokaktan saloona: yolun başından alçalan vinç
    const crane = (cd) => (t, u) => { const k = ease(u), p0 = path.at(0), p1 = path.at(Math.min(path.len, 4)), f0 = path.dir(0), o0 = out(f0);
      return { e: V.lerp([p0[0] + o0[0] * cd.l - f0[0] * 2, cd.y, p0[1] + o0[1] * cd.l - f0[1] * 2], [p1[0] + o0[0] * cd.l * 0.75, 3.5, p1[1] + o0[1] * cd.l * 0.75], k), c: [DOOR[0] + 3.4, 3, DOOR[1]] }; };
    // önden: yürüyen iki kişi (cadde tarafından ya da öbür yandan); dar sokakta kamera yolun üstünde, önlerinde geri geri gider
    const front = (cd) => (t, u) => { const s = ws(t), p = path.at(s), f = path.dir(s), ov = out(f);
      if (cd.lead) { const q = path.at(s + cd.d); return { e: [q[0] + ov[0] * cd.l, cd.y, q[1] + ov[1] * cd.l], c: [p[0], 1.55, p[1]], fov: 0.7 }; }
      return { e: [p[0] + f[0] * cd.d + ov[0] * cd.l, cd.y, p[1] + f[1] * cd.d + ov[1] * cd.l], c: [p[0], 1.55, p[1]], fov: 0.7 }; };
    // arkadan: saloonun kapısına yürürler (dar sokakta kamera yolun üstünde, arkalarından gelir)
    const back = (cd) => (t, u) => { const s = ws(t), p = path.at(s), f = path.dir(s), ov = out(f);
      // bakış: yürüyenlerle kapının arası (ikisi kadrajda kalsın)
      const c = V.lerp([p[0], 1.5, p[1]], IN, 0.4);
      if (cd.trail) { const q = path.at(s - cd.d + u); return { e: [q[0] + ov[0] * cd.l, cd.y, q[1] + ov[1] * cd.l], c, fov: 0.75 }; }
      return { e: [p[0] - f[0] * (cd.d - u) + ov[0] * cd.l, cd.y, p[1] - f[1] * (cd.d - u) + ov[1] * cd.l], c, fov: 0.75 }; };
    S.plan = (lines, dur) => {
      tl.T = K.talk(lines || []);
      const last = tl.T.L[tl.T.L.length - 1];
      tl.a = last ? last.t + Math.min(last.d, last.vd + 0.3) : 9;
      const total = Math.max(dur || 0, 15.2, tl.a + 3.2), kD = total / 15.2;
      return [
        { d: 5.2 * kD, cam: pickCam([{ l: 4, y: 7 }, { l: 2, y: 7 }, { l: 0, y: 8 }, { l: -2, y: 8 }, { l: 1, y: 11 }, { l: 0, y: 14 }, { l: 3, y: 14 }], crane, 0, 5.2 * kD) },
        { d: 5 * kD, cam: pickCam([{ d: 4, l: 2.6, y: 1.75 }, { d: 4, l: -2.6, y: 1.75 }, { d: 3.4, l: 1.8, y: 1.75 }, { d: 3.4, l: -1.8, y: 1.75 }, { lead: 1, d: 3.8, l: 0.7, y: 1.75 }, { lead: 1, d: 3.4, l: -0.7, y: 1.75 }, { lead: 1, d: 3.4, l: 0, y: 2.3 }], front, 5.2 * kD, 10.2 * kD, true) },
        { d: 5 * kD, cam: pickCam([{ d: 5, l: 2.2, y: 2.1 }, { d: 5, l: -2.2, y: 2.1 }, { d: 4, l: 1.2, y: 2.1 }, { d: 4, l: -1.2, y: 2.1 }, { trail: 1, d: 5, l: 0.7, y: 2.1 }, { trail: 1, d: 4.5, l: -0.7, y: 2.1 }, { trail: 1, d: 4, l: 0, y: 2.6 }], back, 10.2 * kD, 15.2 * kD, true) },
      ];
    };
    // saloonun kapısından ve pencerelerinden sokağa vuran sıcak ışık (yürüyenler yaklaştıkça aydınlanır)
    S.lights = [{ p: [5.4, 1.9, DOOR[1]], c: '#ffb050', i: 1.1, r: 7, flick: true }, { p: [5.4, 1.6, DOOR[1] - 3.8], c: '#ffc070', i: 0.6, r: 4.5 }, { p: [5.4, 1.6, DOOR[1] + 3.8], c: '#ffc070', i: 0.6, r: 4.5 }];
    S.capAt = 0.4; S.capEnd = 3.6;
    // gece kasabası: içeriden boğuk piyano ve kalabalık, cırcır böcekleri, yürüyenlerin adımları; sonunda kanatlı kapı
    S.sound = { rev: 'street', voRev: 0.55, amb: { crickets: 0.07, crowd: 0.05, piano: 0.55, pianoMuf: 0.45 }, cues: [[4.0, 'horse_neigh', { vol: 0.2 }], [path.len / v + 0.4, 'saloon_door', { vol: 0.35 }]],
      tick: (t, t0, play) => { for (const b of K.beats(t0, t, 0, path.len / v, v * 1.38)) play('step_dirt', { vol: 0.28 }); } };
    S.particles = (t, add) => { stars(S, R, add); if (Math.random() < 0.3) add([13 + R.range(-0.3, 0.3), 9, 18], [R.range(-0.2, 0.2), 1, 0], [0.3, 0.3, 0.34, 0.5], 1, 2.5); };
    return S;
  });

  /* ---------- Bölüm 9: kamp ateşi başında ----------
     Kütüklerde karşılıklı otururlar; Sully elinde teneke kupa, ateşe bakarak konuşur. Atlar arkada otlar. */
  Cinema.addScene('q_fire', (R, look, o) => {
    o = def(o, R);
    const hf = (x, z) => (Math.sin(x * 0.04) * Math.cos(z * 0.03) * 5 + Math.sin(x * 0.09 + z * 0.06) * 1.4) * flatW(x, z, -10, 10, -10, 10, 18);
    const S = base(R, o, 'night', hf, [-200, -200, 200, 200], (x, z) => Math.abs(x) < 14 && Math.abs(z) < 14);
    const m = S.m, g = new Mesh(GLOW);
    S.L.dir = V.norm([-0.4, 0.5, 0.6]); S.L.sunC = C('#ff9a50'); S.L.dif = 0.55;
    campfire(m, g, 0, 0, 0);
    m.at(-2.2, 0, 0.4, 0.2, () => m.box(0, 0, 0, 0.6, 0.5, 2.4, '#5a3a22'));
    m.at(2.3, 0, -0.3, -0.3, () => m.box(0, 0, 0, 0.6, 0.5, 2.4, '#5a3a22'));
    m.at(1.4, 0, 2.6, 0.3, () => { m.box(0, 0, 0, 2, 0.25, 0.9, '#6a2a20'); m.box(0.8, 0.2, 0, 0.4, 0.2, 0.8, '#d8c8a8'); });   // uyku tulumu
    finish(S, [g]);
    // ateşin karşısındakiler: ay ışığı gibi soğuk ortam, sıcak ışık ateşten (nokta ışık)
    const AL = { dir: V.norm([0.2, 1, 0.1]), amb: 0.5, dif: 0.12, ambC: C('#6a78a8'), sunC: C('#a8b8e0') };
    const PL = new K.Human(AL, look, { seed: 21 }), SU = new K.Human(AL, o.sully, { seed: 22 }), CUP = cupProp(AL);
    const H1 = new K.Horse(S.L, { col: o.horseCol || '#6a4a2e', saddle: true }, { seed: 7 }), H2 = new K.Horse(S.L, { col: '#3a2a20', mane: '#1a1410', saddle: true, blanket: '#6a2a20' }, { seed: 8 });
    const tl = { T: K.talk([]), a: 9 }, FIRE = [0, 0.45, 0], SEAT = K.sitY(0.5);
    S.dyn = (t, D) => {
      const T = tl.T;
      H1.draw(D, H1.root([-6, hf(-6, -5), -5], 0.6), D3.HPOSE.graze(t, 0.3)); H2.draw(D, H2.root([-7.5, hf(-7.5, -3), -3], 0.9), D3.HPOSE.stand(t, 1.2, 0));
      SU.act(D, t, { R: SU.root([-2.2, SEAT, 0.4], Math.PI / 2 + 0.2), base: K.P.sit(t, 22, 0.22), arms: 'cup', talk: T, key: 'S', other: PL, otherKey: 'P', away: FIRE, blob: false });
      SU.hold(D, CUP, 7);
      PL.act(D, t, { R: PL.root([2.3, SEAT, -0.3], -Math.PI / 2 - 0.3), base: K.P.sit(t, 21, 0.28), arms: 'fire', talk: T, key: 'P', other: SU, otherKey: 'S', away: FIRE, blob: false });
      S.focus = [0, 1, 0];
    };
    dialog(S, tl, { A: PL, B: SU, side: 1, hp: [2.3, 1.2, -0.3], hs: [-2.2, 1.2, 0.4], cams: { ots: { back: 1.5, off: 0.8, fov: 0.48, up: 0.1 }, cu: { dist: 1.9 } },
      est: { d: 4.0, cam: (t, u) => { const a = 0.6 + u * 0.45; return { e: [Math.cos(a) * 8.5, 2.6, Math.sin(a) * 8.5], c: [0, 0.8, 0], fov: 0.72 }; } },
      out: { seq: [
        { d: 2.6, cam: (t, u) => ({ e: [0.5, 0.55, 3.2 - u * 0.4], c: [0, 0.5, 0], fov: 0.6 }) },
        { d: 3.2, cam: (t, u) => { const k = ease(u); return { e: V.lerp([4, 2.2, 7], [8, 9, 14], k), c: V.lerp([0, 0.8, 0], [0, 3, -6], k), fov: 0.75 }; } },
      ] } });
    S.capAt = 0.4; S.capEnd = 3.6;
    // kamp ateşi: çıtırtı, cırcır böcekleri, uzakta kurt ve baykuş
    S.sound = { rev: 'open', voRev: 0.3, amb: { fire: 0.19, crickets: 0.1, wind: 0.03 }, cues: [[5.8, 'wolf_howl', { vol: 0.16 }], [11.2, 'owl', { vol: 0.24 }]] };
    S.lights = [{ p: [0, 0.8, 0], c: '#ff8a3a', i: 1.25, r: 7.5, flick: true }];
    S.particles = (t, add) => { stars(S, R, add); fireParts(R, add, 0, 0, 0, 1.6); };
    return S;
  });

  /* ---------- Bölüm 10: şafak, sırttan haydut kampı ----------
     İkisi sırtta yüzüstü yatıp kampı gözetler; Sully'nin fısıltısı dürbünden görülen kampın üstünden duyulur
     (nöbetçi uyukluyor, Kızıl Jack ateşin başında ayakta). */
  Cinema.addScene('q_dawn', (R, look, o) => {
    o = def(o, R);
    const hf = (x, z) => { const ridge = Math.max(0, 1 - Math.abs(z - 40) / 14) * 7; return (Math.sin(x * 0.03) * Math.cos(z * 0.025) * 4 + Math.sin(x * 0.08) * 1.2) * flatW(x, z, -14, 14, -14, 14, 20) + ridge; };
    const S = base(R, o, 'dawn', hf, [-220, -220, 220, 200], (x, z) => (Math.abs(x) < 18 && Math.abs(z) < 18) || (Math.abs(x) < 8 && Math.abs(z - 42) < 6));
    const m = S.m, g = new Mesh(GLOW);
    campfire(m, g, 0, 0, 0);
    for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + 0.4; tent(m, Math.cos(a) * 7, 0, Math.sin(a) * 7, -a + Math.PI / 2, R.pick(['#c8b890', '#a89870', '#8a7a5a'])); }
    m.box(3, 0, -6, 1.2, 1, 1.2, '#7a5a3a'); m.cyl(-6, 0, 3, 0.55, 1.2, 8, '#6a4a2a', 'y', '#4a3020');
    const bl = o.bandits || [randomLook('m', R), randomLook('m', R), randomLook('m', R)];
    m.at(-2.4, 0, 1.2, 0, () => m.box(0, 0, 0, 1.8, 0.3, 0.7, '#5a4a3a'));                       // nöbetçinin oturağı
    m.at(2.6, 0, 2.4, 0.4, () => { m.box(0, 0, 0, 0.9, 0.3, 2, '#5a2a20'); });                   // uyuyanın yatağı
    m.at(-4.6, 0, -2.2, -0.5, () => { m.box(0, 0, 0, 0.9, 0.3, 2, '#3a4a5a'); });
    finish(S, [g]);
    const AL = S.L;
    const GU = new K.Human(AL, bl[0], { seed: 31 }), SL = new K.Human(AL, bl[1], { seed: 32 }), S2 = new K.Human(AL, bl[2], { seed: 33 }), JK = new K.Human(AL, o.jack, { seed: 34 });
    const PL = new K.Human(AL, look, { seed: 21 }), SU = new K.Human(AL, o.sully, { seed: 22 });
    const HS = [0, 1, 2].map(k => new K.Horse(AL, { col: ['#5a4030', '#2a2420', '#8a6a48'][k], saddle: true }, { seed: 50 + k }));
    const tl = { T: K.talk([]), a: 9 }, ry = hf(0, 40) + 0.02, JP = [1.6, 0, -2.4], GP = [-2.4, 0, 1.2];
    S.dyn = (t, D) => {
      const T = tl.T;
      // nöbetçi: oturduğu yerde uyuklar (başı düşer, birden kalkar)
      const dz = (t * 0.23) % 1, nod = dz < 0.8 ? -0.55 * ease(dz / 0.8) : -0.55 * (1 - ease((dz - 0.8) / 0.2));
      GU.act(D, t, { R: GU.root([GP[0], K.sitY(0.3), GP[2]], 0.3), base: K.P.sit(t, 31, 0.3), arms: 'lap', lookK: 0, eyesShut: nod < -0.3, pose: (p) => { p[3] = [0, 0, nod]; } });
      // uyuyanlar: yataklarında sırtüstü, ağır soluk
      SL.act(D, t, { R: K.lie(SL, [2.6, 0.3, 2.4], 0.4 + Math.PI / 2), base: K.P.lie(t, 32), lookK: 0, eyesShut: true, blob: false });
      S2.act(D, t, { R: K.lie(S2, [-4.6, 0.3, -2.2], -0.5 + Math.PI / 2), base: K.P.lie(t, 33), lookK: 0, eyesShut: true, blob: false });
      // Kızıl Jack: ateşin başında ayakta, ellerini ısıtır, arada kampa bakar
      JK.act(D, t, { R: JK.root(JP, Math.PI * 0.9), arms: 'fire', armsK: 0.8, look: (tt) => Math.sin(tt * 0.4) > 0.3 ? [8, 1.4, 6] : [0, 0.4, 0] });
      HS.forEach((H, k) => H.draw(D, H.root([-9 + k * 1.6, 0, -8], -0.3 + k * 0.1), k === 1 ? D3.HPOSE.graze(t, k) : D3.HPOSE.stand(t, k * 1.7, 0)));
      // sırttaki iki gözcü
      // gözcüler kampı izler; fısıldarken başlarını birbirine yarı döndürür, el yalnızca Jack'i göstermek için kalkar
      PL.act(D, t, { R: K.prone(PL, [-0.85, ry, 41.2], Math.PI), base: K.P.prone(t, 21), talk: T, key: 'P', other: SU, otherKey: 'S', away: [0, 1, 0], lookK: 0.45, gestOnly: [], blob: false });
      SU.act(D, t, { R: K.prone(SU, [0.85, ry, 41.4], Math.PI - 0.05), base: K.P.prone(t, 22), talk: T, key: 'S', other: PL, otherKey: 'P', away: [0, 1, 0], lookK: 0.45, pointAt: JK.head || [1.6, 1.6, -2.4], gestOnly: ['point'], gest: 0.7, blob: false });
      S.focus = [0, 1, 0];
    };
    // dürbünden: kampın bir köşesi, el titremesiyle
    const bino = (q) => (t, u) => { const sh = [Math.sin(t * 2.1) * 0.012, Math.sin(t * 2.7 + 1) * 0.01, 0]; return { e: [0.1, ry + 0.5, 40.4], c: [q[0] + sh[0], q[1] + sh[1], q[2]], fov: 0.14, bino: 1 }; };
    let over = 0;
    // sırtta yatanlar: kamera önlerinde, kampın yamacında alçakta; yüzlerine aşağıdan, arkada şafak göğü
    const front = (A, def, sd) => (t, u) => { const a = A.head || def; return { e: [a[0] + sd * 0.85, ry + 0.18, a[2] - 2.3 + u * 0.12], c: [a[0] - sd * 0.1, a[1] - 0.04, a[2]], fov: 0.46 }; };
    dialog(S, tl, { A: PL, B: SU, side: 1, hp: [-0.85, ry + 0.4, 40.3], hs: [0.85, ry + 0.4, 40.5],
      cam: (kind, who) => kind === 'two' ? (t, u) => ({ e: [0, ry + 0.25, 38.3], c: [0, ry + 0.42, 41], fov: 0.6 }) : who === 'P' ? front(PL, [-0.85, ry + 0.4, 40.3], -1) : front(SU, [0.85, ry + 0.4, 40.5], 1),
      est: { d: 4.4, cam: (t, u) => { const k = ease(u); return { e: V.lerp([0.2, ry + 1.5, 45.5], [0.1, ry + 1.2, 43.8], k), c: V.lerp([0, ry + 0.3, 30], [0, 0.6, 0], k), fov: 0.7 }; } },
      onPlan: () => { over = 0; },
      // ilk iki satır (Sully'nin fısıltısı) dürbünden görülen kampın üstünden: önce nöbetçi, sonra Jack
      over: (l) => l.who === 'S' && over < 2 && l.i < 3 ? bino(over++ === 0 ? [GP[0], 1.0, GP[2]] : [JP[0], 1.5, JP[2]]) : null,
      out: { seq: [
        { d: 3.4, cam: (t, u) => ({ e: [-9 + u * 1.5, 1.2, 8], c: [0.6, 1.2, -1], fov: 0.62 }) },
        { d: 3.0, cam: (t, u) => ({ e: [7.5, ry + 0.6, 45 - u * 0.5], c: [0, ry + 0.2, 41], fov: 0.55 }) },
      ] } });
    S.capAt = 0.4; S.capEnd = 3.6;
    // şafak: sönmeye yüz tutmuş ateş, rüzgâr, uyanan kuşlar
    S.sound = { rev: 'open', voRev: 0.2, amb: { fire: 0.07, wind: 0.06 }, cues: [[1.5, 'bird', { vol: 0.26 }], [4.2, 'bird', { vol: 0.22 }], [8.4, 'horse_neigh', { vol: 0.2 }], [11.5, 'bird', { vol: 0.25 }]] };
    S.lights = [{ p: [0, 0.8, 0], c: '#ff8a3a', i: 0.8, r: 6, flick: true }];
    S.particles = (t, add) => { fireParts(R, add, 0, 0, 0, 0.5); if (Math.random() < 0.12) add([R.range(-60, 60), R.range(0.5, 3), R.range(-60, 30)], [0.4, 0, 0], [0.95, 0.9, 0.85, 0.35], 6, 6); };
    return S;
  });

  /* ---------- Final: gün batımında çiftlik ----------
     Verandada ayakta; birinci kısmın sonunda Sully'nin elinde tapu (o.props.deed): kâğıda bakar, Martha'yı anarken
     ufka, kapıyı gösterir, sonunda cebine vurup güler. Vinç gün batımına yükselir. */
  Cinema.addScene('q_finale', (R, look, o) => {
    o = def(o, R);
    const hf = (x, z) => (Math.sin(x * 0.025) * Math.cos(z * 0.03) * 4 + Math.sin(x * 0.06 + z * 0.05)) * flatW(x, z, -30, 30, -20, 25, 25);
    const S = base(R, o, 'dusk', hf, [-240, -260, 240, 180], (x, z) => Math.abs(x) < 40 && z > -30 && z < 40);
    const m = S.m, g = new Mesh(GLOW);
    S.sky.sun = [0.1, 0.06, -1]; S.L.dir = V.norm([0.35, 0.35, 1]); S.L.ambC = C('#a888a8');
    ranch(m, g, R, 0, 0, 0, 0, false);
    finish(S, [g]);
    const PL = new K.Human(S.L, look, { seed: 21 }), SU = new K.Human(S.L, o.sully, { seed: 22 });
    const deed = !!(o.props && o.props.deed), DEED = deed ? deedProp(S.L) : null;
    const hen = new K.Beast(S.L, 'chicken'), HO = new K.Horse(S.L, { col: o.horseCol || '#6a4a2e', saddle: true, bags: true }, { seed: 7 });
    const tl = { T: K.talk([]), a: 9 }, DOOR = [0, 1.3, 3.3], SUN = [12, 4, 80];
    S.dyn = (t, D) => {
      const T = tl.T;
      for (let k = 0; k < 4; k++) { const st = { phase: t * 2 + k, mv: (k + Math.floor(t * 0.4)) % 3 ? 0 : 0.25, id: k, state: k % 2 ? 'eat' : 'idle' }; hen.draw(D, hen.root([7 + k * 0.9 + Math.sin(t * 0.3 + k) * 0.6, 0, 9 + Math.sin(k * 2) * 0.8], k + t * 0.15), D3.animalPose(st, t), { bs: 0.6 }); }
      HO.draw(D, HO.root([-7, 0, 14], 0.3), D3.HPOSE.graze(t, 0.7));
      SU.act(D, t, { R: SU.root([-0.95, 0.25, 5.4], 0.55), arms: deed ? 'paper' : null, talk: T, key: 'S', other: PL, otherKey: 'P', away: SUN, pointAt: DOOR, blob: false });
      if (DEED) SU.hold(D, DEED, 2);
      PL.act(D, t, { R: PL.root([0.95, 0.25, 5.3], -0.6), talk: T, key: 'P', other: SU, otherKey: 'S', away: SUN, blob: false });
      S.focus = [0, 1.6, 5];
    };
    dialog(S, tl, { A: PL, B: SU, side: 1, hp: [0.95, 1.85, 5.3], hs: [-0.95, 1.85, 5.4], cams: { ots: { fov: 0.5 }, cu: { dist: 1.9 } },
      est: { d: 4.2, cam: (t, u) => ({ e: [0.2, 1.75, 11.5 - u * 1.6], c: [0, 1.55, 5.4], fov: 0.62 }) },
      out: { d: 6.5, cam: (t, u) => { const k = ease(u); return { e: V.lerp([2, 3, 16], [-8, 16, 34], k), c: V.lerp([0, 1.8, 5], [0, 3, -40], ease(cl01(u * 1.2))), fov: 0.75 }; } } });
    S.capAt = 0.4; S.capEnd = 3.6;
    // son: akşam rüzgârı, kuşlar, atın kişnemesi
    S.sound = { rev: 'open', voRev: 0.35, amb: { wind: 0.07, crickets: 0.04 }, cues: [[2.0, 'bird', { vol: 0.25 }], [6.4, 'horse_neigh', { vol: 0.24 }], [12.0, 'hawk', { vol: 0.24 }]] };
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
