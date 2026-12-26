'use strict';
/* 3B hayvanlar. Yerel +X burun, +Y yukarı, +Z sağ. Tür profilleri on birimlik
   ölçüde çizilir. Aynı ölçek iskelet, kement ve taşınan model için de geçerlidir. */
(() => {
  const {Mesh, M4, C, shade, mixc, MAT, POSE, HORSE_SK, HPOSE, loft} = D3;
  const PI = Math.PI,
    tau = 2 * PI,
    sin = Math.sin,
    cos = Math.cos,
    ease = ActorMotion.ease;
  const dark = C('#211a19'),
    eye = C('#140f0c'),
    ivory = C('#eee2c5'),
    horn = C('#bfa17a');
  const sides = [-1, 1];
  // Sırt ekseni yüksekliği, göğüs yarıçapı, yarı genişlik, ense ve kafa eklemi, bacak kalınlığı.
  const forms = {
    deer: [6.15, 1.59, 1.32, 3.0, 6.65, 5.04, 9.55, 0.38],
    elk: [6.02, 1.82, 1.43, 2.9, 6.55, 5.17, 9.22, 0.44],
    pronghorn: [6.18, 1.56, 1.25, 2.9, 6.72, 4.92, 9.38, 0.36],
    cow: [5.48, 2.19, 1.75, 3.0, 5.9, 5.58, 6.43, 0.55],
    bison: [5.05, 2.23, 1.88, 2.8, 5.8, 5.08, 5.53, 0.64],
    bear: [4.56, 2.38, 2.03, 3.2, 5.2, 5.31, 5.44, 0.89],
    boar: [4.25, 2.12, 1.66, 3.0, 4.83, 5.12, 4.05, 0.52],
    wolf: [5.05, 1.64, 1.32, 3.05, 5.54, 5.2, 6.95, 0.44],
    coyote: [5.17, 1.49, 1.2, 3.05, 5.54, 5.22, 6.98, 0.38],
    fox: [4.12, 1.39, 1.19, 3.0, 4.58, 5.02, 5.92, 0.35],
    cougar: [4.33, 1.58, 1.31, 3.03, 4.64, 5.03, 5.14, 0.53],
    rabbit: [4.15, 2.52, 2.24, 2.1, 4.85, 3.69, 6.56, 0.56],
    chicken: [5.48, 3.35, 2.83, 2.55, 6.04, 4.35, 9.55, 0.32],
    turkey: [5.59, 3.06, 2.68, 2.55, 6.29, 4.6, 10.79, 0.31],
    gator: [1.16, 0.91, 1.04, 2.0, 1.2, 3.1, 1.28, 0.29],
    snake: [0.52, 0.48, 0.48, 0, 0, 0, 0, 0],
    whorse: [9.2, 2.35, 2, 4, 10, 6, 14, 0.5],
  };
  // Boynun uzunluğu ve ağız konumu her türde farklı. Otlanırken, yem yerken
  // veya başını avına indirirken yere kadar uzanabileceği oran.
  const feedReach = {
    deer: 0.84,
    elk: 0.8,
    pronghorn: 0.88,
    rabbit: 0.82,
    cow: 0.62,
    bison: 0.57,
    wolf: 0.8,
    coyote: 0.8,
    fox: 0.65,
    bear: 0.66,
    cougar: 0.72,
    boar: 0.34,
    gator: 0.055,
    turkey: 0.79,
    chicken: 0.81,
  };
  const names = new Map(Object.keys(ANIMALS).map((k) => [ANIMALS[k], k]));
  const shapeDefaults = {snake: 'snake', horse: 'whorse', gator: 'gator', bird: 'chicken', small: 'rabbit'};
  function species(d, type) {
    if (forms[type]) return type;
    if (names.has(d)) return names.get(d);
    // Efsanelerin tanımları temel türden kopyalanır. Kement modeline yalnızca tanım gelir.
    if (d.hump) return 'bison';
    if (d.bear) return 'bear';
    if (d.tail) return 'cougar';
    if (d.antler) return d.antler === 1 ? 'deer' : 'elk';
    return shapeDefaults[d.shape] || 'wolf';
  }
  const size = (d) => (d.len || 8) / 8;
  function animalWaterline(d, type) {
    const k = species(d, type);
    return k === 'whorse' ? 22 : forms[k][0] * size(d) * (k === 'gator' ? 1 : 0.88);
  }
  function animalDims(d, type) {
    const k = species(d, type),
      [y, r, w] = forms[k],
      s = size(d);
    if (k === 'whorse') return {L: 22.5, W: 9.2, yb: 21, bodyR: 5.4, legH: 18.6};
    return {L: 10 * s, W: 2 * w * s, yb: y * s, bodyR: r * s, legH: (y - 0.4 * r) * s};
  }
  // 1 gövde, 2 boyun, 3–6 üst bacak, 7 kuyruk, 8–11 alt bacak, 12–15 ayak,
  // 16 kafa, 17/18 kulak veya kanat, 19 çene, 20+ kuyruk. Kök önce gelir.
  const parents = [-1, 0, 1, 1, 1, 1, 1, 1, 3, 4, 5, 6, 8, 9, 10, 11, 2, 16, 16, 16, 7, 20, 21, 22];
  function animalSkel(d, type) {
    const k = species(d, type),
      s = size(d);
    if (k === 'whorse') return HORSE_SK;
    if (k === 'snake') {
      const piv = [[0, 0, 0]],
        par = [-1];
      // Omurgayı ortadan iki yöne kur. Sürünürken kafa ve çıngırak aynı zinciri izler.
      for (let i = 1; i <= 20; i++) {
        par.push(i === 11 ? 0 : i - 1);
        piv.push([(i <= 10 ? i - 1 : 11 - i) * 0.61 * s, 0.52 * s, 0]);
      }
      return {n: piv.length, par, piv, k, s};
    }
    const [y, r, w, nx, ny, hx, hy, thick] = forms[k];
    const bird = d.shape === 'bird',
      rabbit = k === 'rabbit',
      reptile = k === 'gator';
    const piv = Array.from({length: reptile ? 24 : 22}, () => [0, 0, 0]),
      par = parents.slice(0, piv.length);
    piv[1] = [0, y, 0];
    piv[2] = [nx, ny, 0];
    piv[16] = [hx, hy, 0];
    piv[19] = [hx + 0.23, hy - (reptile ? 0.13 : 0.44), 0];
    for (const side of sides) {
      const e = side < 0 ? 17 : 18;
      if (bird) {
        par[e] = 1;
        piv[e] = [1.8, y + 1.1, side * w * 0.68];
      } else piv[e] = [hx - 0.18, hy + (rabbit ? 1.32 : 0.69), side * (rabbit ? 0.83 : 0.63)];
    }
    const legs = [];
    for (let j = 0; j < (bird ? 2 : 4); j++) {
      const front = j < 2,
        side = j % 2 ? 1 : -1;
      const x = bird ? 0 : (front ? 1 : -1) * (reptile ? 1.62 : rabbit ? 2.32 : 3.02);
      const z = side * w * (bird ? 0.43 : reptile ? 0.78 : 0.63);
      const top = y - r * (bird ? 0.48 : 0.18);
      const sign = bird || !front ? -1 : 1;
      const bend = bird ? -0.74 : reptile ? (front ? -0.52 : 0.56) : rabbit && !front ? -1.4 : sign * (k === 'bear' ? 0.7 : 0.46);
      const h = bird ? 0.25 : reptile ? 0.14 : thick * 0.6;
      const knee = (top + h) * 0.5,
        reach = reptile ? side * 0.86 : 0;
      const hip = (piv[3 + j] = [x, top, z]),
        mid = (piv[8 + j] = [x + bend, knee, z + reach]);
      const foot = (piv[12 + j] = [x, h, z + reach * 1.65]);
      const length = Math.hypot(top - knee, bend);
      legs.push({hip, mid, foot, front, side, bend, length, rest: Math.asin(bend / length)});
    }
    const tx = reptile ? -2.1 : rabbit ? -3.68 : -4.24,
      ty = y + r * (bird ? 0.35 : reptile ? 0.04 : 0.32);
    piv[7] = [tx, ty, 0];
    for (let i = 20; i < piv.length; i++) {
      const n = i - 19;
      piv[i] = reptile ? [tx - n * 1.25, ty - n * 0.15, 0] : [tx - n * 1.75, ty - n * (k === 'cougar' ? 1.03 : 1.05), 0];
    }
    return {
      n: piv.length,
      piv: piv.map((p) => p.map((v) => v * s)),
      par,
      legs,
      k,
      s,
      grazer: ['deer', 'elk', 'pronghorn', 'cow', 'bison', 'rabbit'].includes(k),
    };
  }
  function kit(m) {
    const B = (bone, mat = MAT.SOLID) => m.set({bone, mat, flags: 0});
    const ell = (x, y, z, rx, ry, rz, c, nu = 8, nv = 5) => m.ell(x, y, z, rx, ry, rz, c, {nu, nv});
    const tube = (a, b, r, t, c, seg = 6) => m.tube(a, b, r, t, c, {seg, caps: false});
    const path = (points, c, seg = 6) => {
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1],
          b = points[i];
        tube(a, b, a[3], b[3], c, seg);
        if (i + 1 < points.length) ell(...b.slice(0, 3), b[3], b[3], b[3], c, seg, 3);
      }
    };
    return {B, ell, tube, path};
  }
  function antlers(m, k, d, x, y, sd) {
    const {path, tube} = kit(m);
    const prong = k === 'pronghorn',
      crown = d.antler >= 3;
    const a = crown ? 1.42 : k === 'elk' ? 1.18 : 1;
    const P = (u, v, w, r) => [x + a * u, y + a * v, sd * (0.48 + a * w), r];
    const col = prong ? dark : mixc(horn, ivory, 0.22);
    if (prong) {
      path([P(0.1, 0.65, 0, 0.22), P(0.22, 1.64, 0.16, 0.18), P(0.02, 2.25, 0.23, 0.11), P(-0.4, 2.42, 0.19, 0.015)], col);
      tube(P(0.17, 1.36, 0.11), P(0.68, 1.86, 0.16), 0.16, 0.02, col);
      return;
    }
    const beam = [
      P(0.06, 0.75, 0, 0.245),
      P(-0.32, 1.55, 0.5, 0.19),
      P(-1.1, 2.05, 1.09, 0.16),
      P(-1.85, 2.45, 1.39, 0.13),
      P(-2.46, 3.04, 1.55, 0.015),
    ];
    path(beam, col);
    for (let j = 1; j <= 3; j++) tube(beam[j], P(0.8 - 0.7 * (j - 1), 1.87 + j * 0.5, 0.43 * j), 0.165, 0.029, horn, 5);
    if (k === 'elk') tube(beam[2], P(-1.2, 3.68, 1.62), 0.11, 0.012, ivory, 5);
    if (crown) tube(beam[3], P(-2.25, 3.87, 2.02), 0.1, 0.01, ivory, 5);
  }
  function mammal(m, d, sk, male, legend) {
    const {B, ell, tube, path} = kit(m),
      {k, s} = sk;
    const [y, r, w, nx, ny, hx, hy, thick] = forms[k];
    const deer = !!d.antler || k === 'pronghorn',
      bovine = k === 'cow' || k === 'bison';
    const hoof = deer || bovine || k === 'boar',
      bison = k === 'bison',
      cow = k === 'cow';
    const bear = k === 'bear',
      pig = k === 'boar',
      cat = k === 'cougar',
      bun = k === 'rabbit',
      fox = k === 'fox';
    const canid = ['wolf', 'fox', 'coyote'].includes(k),
      round = bear || cat;
    const base = C(d.col),
      accent = C(d.col2 || '#d5c2a2'),
      belly = cow ? base : bison || pig ? shade(base, -0.25) : accent;
    const ruff = bison ? accent : k === 'elk' ? shade(base, -0.41) : shade(base, -0.16);
    const sock = fox ? dark : shade(base, hoof ? -0.29 : -0.19);
    const hump = bison ? 0.95 : bear ? 0.36 : pig ? 0.22 : 0.06;
    B(1);
    const rows = [
      [-4.92, 0.06, 0, 0],
      [-4.55, 0.04, 0.61, 0.63],
      [-3.55, 0.04, 1, 1.03],
      [-2.5, 0.02, 0.97, 0.97],
      [-1, 0.07, canid || cat ? 0.76 : 0.94, 0.88],
      [0.85, 0.01, 1, 1],
      [2.38, hump * 0.48, 1.08 + hump * 0.52, 1.08],
      [3.34, hump * 0.35, 1 + hump * 0.38, 1.02],
      [4.22, 0.02, 0.68, 0.74],
      [4.68, 0.04, 0, 0],
    ];
    loft(
      m,
      rows.map(([x, h, v, u]) => [x, y + h * r, v * r, u * w]),
      ([x, h, z]) => {
        const t = (h - y) / r;
        if (cow) return sin(1.53 * x + t + z) + cos(x * 0.68 - t * 3) + 0.4 * z > 0.52 && t > -0.86 ? accent : base;
        if (deer && x < -3.52 && t < 0.46) return belly;
        if (bison && x > 0.78) return t < 0.1 ? accent : shade(base, 0.055);
        if (t < -0.58) return belly;
        if (canid && !fox && t > 0.12) return shade(base, k === 'wolf' ? -0.32 : -0.18);
        return shade(base, t * 0.083);
      },
      12,
    );
    if (pig || bison || bear)
      for (let i = 0; i < 10; i++) {
        const x = 0.3 + i * 0.34,
          h = y + r * (1 + hump * Math.max(0, 1 - Math.abs(x - 2.38) * 0.45));
        tube([x, h - 0.42, 0], [x - 0.58, h + 0.32 + 0.14 * sin(i * 4), 0], 0.36, 0.01, shade(base, -0.13), 5);
      }
    if (cow && !male) {
      ell(-2.34, y - r * 0.86, 0, 1.32, 0.93, 1.2, C('#c68979'));
      for (const sd of sides) for (const x of [-2.8, -1.95]) tube([x, 2.98, 0.6 * sd], [x, 2.22, 0.65 * sd], 0.2, 0.12, C('#ad7566'));
    }
    B(2);
    const neck = bison ? 1.88 : bear ? 1.77 : pig ? 1.54 : bun ? 1.35 : deer ? 1.14 : 1.27;
    tube([nx - 0.38, ny - 0.32, 0], [hx, hy, 0], neck * 1.23, neck * 0.74, k === 'elk' || bison ? ruff : base, 10);
    ell(nx + 0.42, ny + 0.06, 0, neck * 1.13, neck * 1.28, neck, k === 'elk' || bison ? ruff : base);
    if (canid || deer || bison || cow) {
      tube([nx + 0.82, ny - 0.67, 0], [hx + 0.35, hy - 0.42, 0], neck * 0.64, 0.51, bison ? accent : belly, 8);
      if (canid || bison || k === 'elk')
        for (const sd of sides)
          for (let i = 0; i < 3; i++) {
            const x = nx + 0.52 + i * 0.46,
              h = ny + (hy - ny) * (0.26 + i * 0.22);
            tube([x, h, sd * neck * 0.67], [x - 0.63, h - 0.91 - 0.32 * (i % 2), sd * neck], 0.51, 0.015, bison ? accent : ruff, 5);
          }
    }
    B(16);
    const head = bison ? 1.68 : bear ? 1.36 : bun ? 1.77 : cow || pig ? 1.26 : cat ? 1.12 : 1.02;
    const nose = pig ? 2.83 : bun || cat ? 1.65 : canid ? 2.57 : deer ? 2.35 : 2.18;
    const slope = bovine || deer ? -0.94 : pig ? -0.67 : bun ? -0.32 : -0.44;
    const face = bison ? accent : pig ? shade(base, 0.06) : base;
    loft(
      m,
      [
        [-1, 0, 0, 0],
        [-0.63, 0.04, 0.81, 0.78],
        [0, 0.02, 1, 1],
        [0.56, 0.02, 0.92, 0.91],
        [0.94, -0.05, 0.6, 0.68],
      ].map(([x, v, h, w]) => [hx + x * head, hy + v * head, h * head, w * head]),
      ([x, h]) => (h < hy - head * 0.55 ? belly : face),
      12,
    );
    const muzzle = cow ? C('#c28b79') : pig ? C('#91675b') : bison ? shade(base, -0.48) : bear ? C('#a68360') : belly;
    const tip = hx + nose,
      lip = hy + slope,
      width = head * (bovine || pig ? 0.6 : bun ? 0.39 : cat ? 0.55 : 0.42);
    loft(
      m,
      [
        [hx + 0.28, hy - 0.12, 0.72 * head, 0.82 * head],
        [hx + nose * 0.57, hy + slope * 0.45, head * 0.55, width * 1.08],
        [tip - 0.26, lip, 0.44 * head, width],
        [tip + 0.07, lip, 0.35 * head, width * 0.84],
        [tip + 0.16, lip, 0, 0],
      ],
      ([x, h]) => (h < lip + 0.13 || x > tip - 0.46 ? muzzle : face),
      10,
    );
    if (!bovine && !pig) ell(tip + 0.055, lip + 0.15, 0, 0.245, 0.215, width * 0.82, bun ? C('#9c6c64') : dark);
    else ell(tip, lip, 0, 0.3, 0.42 * head, width * 1.06, muzzle);
    for (const sd of sides) {
      if (bovine || pig) ell(tip + 0.246, lip + 0.1, sd * width * 0.48, 0.1, 0.126, 0.129, dark, 6, 4);
      const ex = hx + head * 0.6,
        ey = hy + 0.19 * head,
        ez = 0.8 * head * sd;
      ell(ex, ey, ez, 0.225, 0.205, 0.157, eye);
      ell(ex + 0.115, ey + 0.075, ez + 0.104 * sd, 0.058, 0.052, 0.043, ivory, 5, 3);
      if (canid || cat || deer) {
        tube([ex - 0.25, ey + 0.27, ez], [ex + 0.26, ey + 0.19, ez * 0.91], 0.108, 0.053, belly, 5);
        ell(hx + 0.03, hy - 0.27, sd * head * 0.87, 0.69, 0.39, 0.19, belly);
      }
      if (pig)
        path(
          [
            [tip - 0.55, lip - 0.35, sd * 0.56, 0.16],
            [tip - 0.29, lip - 0.05, sd * 0.82, 0.115],
            [tip - 0.21, lip + 0.4, sd * 0.91, 0.01],
          ],
          ivory,
        );
      if (bovine) {
        const a = legend === 'iron' ? 1.46 : 1;
        path(
          [
            [hx, hy + 0.56, 0.78 * sd, 0.37],
            [hx, hy + 0.7, sd * 1.68 * a, 0.26],
            [hx + 0.18, hy + 1.54 * a, sd * 2.04 * a, 0.01],
          ],
          bison ? horn : ivory,
        );
      }
      if (deer && male) antlers(m, k, d, hx, hy, sd);
      if (legend === 'scar')
        for (let i = 0; i < 3; i++)
          tube([hx + 0.1 + i * 0.23, hy + 0.69, sd * 1.1], [hx + 0.45 + i * 0.23, hy - 0.55, sd * 1.14], 0.065, 0.028, C('#ce977f'), 4);
      B(sd < 0 ? 17 : 18);
      const [x, h, z] = sk.piv[sd < 0 ? 17 : 18].map((v) => v / s);
      if (round) {
        ell(x, h + 0.41, z + 0.25 * sd, 0.48, 0.54, 0.39, shade(face, -0.29));
        ell(x + 0.29, h + 0.43, z + 0.33 * sd, 0.22, 0.32, 0.21, muzzle);
      } else {
        const height = bun ? 3.85 : bovine ? 0.27 : deer ? 0.84 : k === 'coyote' ? 1.79 : 1.35;
        const out = bovine ? 1.68 : deer ? 1.15 : bun ? 0.54 : 0.41;
        tube([x, h, z], [x - 0.42, h + height, z + out * sd], bun ? 0.66 : 0.51, bun ? 0.24 : 0.035, fox ? dark : face, 7);
        tube(
          [x + 0.36, h + 0.08, z + 0.08 * sd],
          [x - 0.24, h + height * 0.87, z + out * 0.89 * sd],
          bun ? 0.33 : 0.24,
          0.02,
          bun ? C('#cd9c8a') : horn,
          5,
        );
        if (bun) ell(x - 0.42, h + height, z + out * sd, 0.24, 0.27, 0.24, dark, 6, 4);
      }
      B(16);
    }
    B(19);
    ell(hx + nose * 0.66, lip - 0.43 * head, 0, nose * 0.39, 0.23 * head, width * 0.8, muzzle);
    if (bison) tube([hx + 0.78, hy - 1.16, 0], [hx + 0.22, hy - 2.8, 0], 0.77, 0.07, accent, 8);
    B(7);
    const [x, h] = sk.piv[7].map((v) => v / s);
    if (canid || cat) {
      const radius = cat ? 0.31 : fox ? 0.93 : 0.66;
      for (let i = 0; i < 3; i++) {
        B([7, 20, 21][i]);
        const a = sk.piv[[7, 20, 21][i]].map((v) => v / s);
        const b = i < 2 ? sk.piv[20 + i].map((v) => v / s) : [a[0] - (cat ? 2.8 : 1.46), a[1] + (cat ? 0.06 : -0.42), 0];
        const color = i === 2 ? (fox ? ivory : dark) : base;
        tube(a, b, radius * (i ? 1 : 0.57), radius * (i === 2 ? 0.26 : 1), color, 8);
        ell(...b, radius * (i === 2 ? 0.3 : 1), radius * (i === 2 ? 0.3 : 1), radius * (i === 2 ? 0.3 : 1), color, 7, 4);
      }
    } else if (bovine) {
      path(
        [
          [x, h, 0, 0.19],
          [x - 0.57, h - 1.9, 0, 0.14],
          [x - 0.51, 1.73, 0, 0.13],
        ],
        base,
      );
      ell(x - 0.52, 1.51, 0, 0.29, 0.86, 0.3, dark);
    } else if (pig) {
      path(
        [
          [x, h, 0, 0.13],
          [x - 0.92, h + 0.27, 0, 0.11],
          [x - 0.85, h + 0.96, 0, 0.085],
          [x - 0.41, h + 0.79, 0, 0.04],
        ],
        muzzle,
        5,
      );
    } else ell(x - 0.39, h, 0, bun ? 1.06 : 0.62, bun ? 1.12 : 0.9, bun ? 0.95 : 0.43, bear ? base : belly);
    legs3D(m, sk, base, sock, hoof);
  }
  function legs3D(m, sk, col, sock, hoof) {
    const {B, ell, tube} = kit(m),
      {k} = sk;
    const f = forms[k][7],
      bird = sk.legs.length === 2,
      rabbit = k === 'rabbit',
      bear = k === 'bear';
    const gator = k === 'gator';
    for (let j = 0; j < sk.legs.length; j++) {
      const {hip, mid, foot, front, side} = sk.legs[j];
      const [x, y, z] = hip,
        [u, v, w] = mid,
        [a, b, c] = foot;
      B(3 + j);
      const muscle = bird ? 0.7 : gator ? 0.37 : rabbit && !front ? 1.6 : f * (front ? 1.56 : 2.02);
      if (!gator) ell(x, y - 0.24, z * 0.91, muscle * 1.25, (y - v) * 0.84, muscle * 0.87, col);
      tube(hip, mid, muscle * 0.82, f * 0.82, bird ? sock : col, 7);
      ell(u, v, w, f * 0.93, f * 0.93, f * 0.93, sock, 7, 4);
      B(8 + j);
      tube(mid, foot, f * 0.79, f * (bear ? 0.92 : 0.58), sock, 7);
      B(12 + j);
      if (bird || gator) {
        for (const toe of [-1, 0, 1])
          tube(foot, [a + 0.85 * (bird ? 1.24 : 0.46), 0.036, c + toe * 0.39 + side * (gator ? 0.16 : 0)], 0.119, 0.022, sock, 5);
        if (bird) tube(foot, [a - 0.5, 0.06, c], 0.11, 0.015, sock, 4);
      } else if (hoof) {
        ell(a, b * 1.35, c, 0.93 * f, 1.01 * f, 0.8 * f, sock, 7, 4);
        for (const s of sides) m.cyl(a + 0.25 * f, 0, c + s * 0.37 * f, 0.59 * f, 1.02 * f, dark, {seg: 6, r2: 0.46 * f});
      } else {
        const len = rabbit && !front ? 1.32 : f * 1.32;
        ell(a + len * 0.36, b, c, len, b, f * 1.05, sock, 8, 4);
        if (!rabbit)
          for (const toe of [-1, 0, 1])
            ell(a + len * 1.09, b * 0.76, c + toe * f * 0.62, 0.48 * f, b * 0.71, 0.38 * f, shade(sock, -0.12), 5, 3);
      }
    }
  }

  function fowl(m, d, sk) {
    const {B, ell, tube} = kit(m),
      turkey = sk.k === 'turkey';
    const [y, , w, nx, ny, hx, hy] = forms[sk.k],
      col = C(d.col),
      red = C(d.col2),
      feet = C('#bc853c');
    const blue = turkey ? C('#718694') : col,
      tip = turkey ? C('#c09264') : shade(col, -0.16);
    B(1);
    loft(
      m,
      [
        [-5, y + 1, 0, 0],
        [-3.6, y + 0.46, 2.16, 2.1],
        [-1.1, y, 3.01, w],
        [1.29, y, 3.2, w],
        [3.26, y + 0.24, 2.71, 1.9],
        [4.2, y + 0.33, 0, 0],
      ],
      ([, h]) => (h < y - 1.8 ? shade(col, -0.18) : col),
      12,
    );
    B(2);
    tube([nx, ny, 0], [hx, hy, 0], turkey ? 1.12 : 1.7, turkey ? 0.62 : 1.09, turkey ? red : col, 9);
    B(16);
    ell(hx, hy, 0, 1.39, 1.48, 1.27, blue, 10, 7);
    tube([hx + 0.96, hy - 0.03, 0], [hx + 2.48, hy - 0.39, 0], 0.51, 0.03, feet);
    for (const sd of sides) {
      ell(hx + 0.52, hy + 0.17, sd * 1.12, 0.233, 0.235, 0.135, dark);
      ell(hx + 1, hy - 0.95, sd * 0.28, 0.36, turkey ? 1.27 : 0.69, 0.31, red);
    }
    if (turkey) tube([hx + 0.62, hy + 1, 0], [hx + 1.68, hy - 0.94, 0], 0.36, 0.14, red);
    else for (let j = -1; j <= 2; j++) ell(hx + j * 0.48 - 0.31, hy + 1.26, 0, 0.45, 0.88 - 0.14 * Math.abs(j), 0.27, red);
    B(7);
    const spread = turkey ? 6 : 3;
    for (let j = -spread; j <= spread; j++) {
      const angle = (j / spread) * (turkey ? 1.26 : 0.75),
        h = cos(angle),
        z = sin(angle);
      const P = (f) => [-3.3 - (turkey ? 2.46 : 3.18) * f, y + 1 + (turkey ? 5.93 : 3.37) * f * h, (turkey ? 5.92 : 2.63) * f * z];
      tube(P(0), P(0.88), 0.33, 0.69, j % 2 ? col : shade(col, -0.25), 6);
      tube(P(0.88), P(1), 0.69, 0.54, tip, 6);
      ell(...P(1), 0.49, 0.54, 0.53, tip, 6, 4);
    }
    for (const sd of sides) {
      B(sd < 0 ? 17 : 18);
      ell(0.04, y + 0.14, sd * w * 0.75, 3.08, 2.08, 1.02, turkey ? C('#664933') : shade(col, -0.07));
      for (let j = 0; j < 5; j++)
        tube(
          [1.5, y + 1 - j * 0.43, sd * w * 0.94],
          [-3.58 + j * 0.43, y + 0.61 - j * 0.51, sd * (w + 0.07)],
          0.64,
          0.19,
          j % 2 ? tip : col,
        );
    }
    legs3D(m, sk, col, feet, false);
  }

  function alligator(m, d, sk, legend) {
    const {B, ell, tube} = kit(m),
      col = C(d.col),
      scute = C(d.col2),
      belly = shade(col, 0.29);
    B(1);
    loft(
      m,
      [
        [-2.67, 1, 0.45, 0.48],
        [-1.86, 1.2, 0.83, 0.93],
        [0, 1.14, 1.04, 1.19],
        [1.66, 1.16, 0.91, 1.06],
        [2.84, 1.22, 0.63, 0.79],
      ],
      ([, y]) => (y < 0.75 ? belly : col),
    );
    const ridges = (x, y, r) => {
      for (const side of sides) tube([x, y, side * r * 0.49], [x - 0.24, y + 0.39 * r, side * r * 0.56], r * 0.23, 0.016, scute, 5);
    };
    for (let i = -4; i <= 4; i++) ridges(i * 0.5, 2 - (0.073 * i * i) / 4, 1);
    B(2);
    tube([1.84, 1.17, 0], [3.33, 1.23, 0], 0.87, 0.78, col, 9);
    B(16);
    loft(
      m,
      [
        [2.52, 1.43, 0.52, 0.67],
        [3.38, 1.56, 0.56, 1.06],
        [4.16, 1.43, 0.38, 0.97],
        [5.73, 1.48, 0.27, 0.68],
        [6.19, 1.48, 0.35, 0.6],
        [6.52, 1.46, 0, 0],
      ],
      col,
    );
    for (const sd of sides) {
      ell(3.67, 1.99, sd * 0.7, 0.51, 0.43, 0.37, scute);
      ell(3.88, 2.04, sd * 0.953, 0.18, 0.19, 0.1, C('#d39832'));
      ell(3.94, 2.05, sd * 1.03, 0.052, 0.15, 0.042, eye, 5, 4);
      ell(6.03, 1.79, sd * 0.33, 0.14, 0.071, 0.094, dark, 6, 4);
      for (let j = 0; j < 7; j++) {
        const x = 4 + j * 0.34,
          z = sd * (0.91 - 0.05 * j);
        tube([x, 1.29, z], [x + 0.035, 1 - (j % 3 ? 0 : legend === 'tooth' ? 0.29 : 0.13), z], 0.083, 0.004, ivory, 5);
      }
    }
    B(19);
    loft(
      m,
      [
        [2.65, 1, 0.49, 0.58],
        [3.62, 0.98, 0.37, 0.99],
        [5.67, 1, 0.23, 0.67],
        [6.26, 1.05, 0.21, 0.51],
        [6.48, 1.13, 0, 0],
      ],
      ([, h]) => (h > 1.16 ? dark : belly),
      9,
    );
    for (let j = 0; j < 5; j++) {
      B(j ? 19 + j : 7);
      const x = -2.1 - j * 1.25,
        y = forms.gator[0] + 0.91 * 0.04 - j * 0.15,
        r = 0.89 - 0.16 * j;
      tube([x + 0.13, y, 0], [x - 1.27, y - 0.15, 0], r, r - 0.155, col, 8);
      ell(x, y, 0, r, r, r, col, 7, 4);
      ridges(x - 0.4, y + r * 0.76, r);
    }
    legs3D(m, sk, col, shade(col, -0.25), false);
  }

  function rattler(m, d) {
    const {B, ell, tube} = kit(m),
      col = C(d.col),
      band = C(d.col2);
    for (let i = 1; i <= 20; i++) {
      B(i);
      const dir = i <= 10 ? 1 : -1,
        x = (i <= 10 ? i - 1 : 11 - i) * 0.61;
      const radius = 0.49 - 0.029 * (i <= 10 ? i - 1 : i - 11),
        tc = i % 3 === 0 ? band : col;
      tube([x, 0.52, 0], [x + 0.61 * dir, 0.52, 0], radius, radius - 0.029, tc, 8);
      ell(x, 0.52, 0, radius, radius, radius, tc, 8, 4);
      if (i % 3 === 0) ell(x, 0.52 + radius * 0.91, 0, 0.24, 0.076, radius * 0.68, horn, 6, 4);
    }
    B(10);
    loft(
      m,
      [
        [5.72, 0.51, 0.26, 0.31],
        [6.3, 0.69, 0.52, 0.78],
        [6.83, 0.67, 0.45, 0.68],
        [7.41, 0.57, 0.29, 0.38],
        [7.58, 0.54, 0, 0],
      ],
      col,
    );
    for (const sd of sides) {
      ell(6.88, 0.85, sd * 0.53, 0.15, 0.14, 0.11, eye);
      tube([7.32, 0.48, 0], [7.97, 0.42, sd * 0.12], 0.056, 0.01, C('#913c33'), 4);
    }
    B(20);
    for (let i = 0; i < 5; i++)
      ell(-6.05 - i * 0.23, 0.57 + i * 0.068, 0, 0.21, 0.22 - i * 0.02, 0.22 - i * 0.02, i % 2 ? horn : ivory, 6, 4);
  }
  function buildAnimal(d, type, male = true, legend = '', sk = animalSkel(d, type)) {
    if (sk === HORSE_SK) return D3.buildHorse({col: d.col, mane: d.col2});
    const m = new Mesh(6400);
    m.push(M4.scale(sk.s, sk.s, sk.s));
    if (sk.k === 'snake') rattler(m, d);
    else if (sk.k === 'gator') alligator(m, d, sk, legend);
    else if (sk.legs.length === 2) fowl(m, d, sk);
    else mammal(m, d, sk, male, legend);
    m.pop();
    return m;
  }

  // Yerdeki adımın evresini geçen süre değil, kat edilen yol belirler. Dönüşte iç bacak
  // kısa basar. Zıplayan türlerde havadaki süre daha uzun, ağır türlerde basış daha uzun.
  function trackAnimal(m, a, sk, x, z, t) {
    const speed = clamp(a.mv || 0, 0, 4.5),
      size = sk.s;
    const run = ease((speed - 0.64) / 1.25);
    const stride =
      (sk.k === 'rabbit' ? 8 + run * 5 : sk.k === 'gator' ? 3.9 + run * 2 : sk.legs?.length === 2 ? 5 + run * 4 : 6.2 + run * 7) * size;
    const dt = t - m.lastAnimalT;
    if (!(dt >= 0 && dt < 0.26)) m.gait = a.phase || 0;
    else if (dt > 0) {
      const dx = x - m.lastAnimalX,
        dz = z - m.lastAnimalZ,
        dist = Math.hypot(dx, dz);
      const dir = dx * cos(m.ang) + dz * sin(m.ang) < -0.4 * dist ? -1 : 1;
      m.gait += dir * Math.min((dist * tau) / stride, dt * 30) + (m.pivot || 0) * dt * 10;
    }
    const feeding = a.state === 'eat' ? 1 : 0;
    m.feeding = dt >= 0 && dt < 0.26 ? feeding + (m.feeding - feeding) * Math.exp(-dt * 8) : feeding;
    m.stepLength = stride / size;
    m.lastAnimalX = x;
    m.lastAnimalZ = z;
    m.lastAnimalT = t;
  }
  function snakePose(a, t, m, sk, mv, swim) {
    const p = {t: {}},
      id = a.id || 0,
      threat = a.state === 'attack' ? 1 : 0;
    const wave = (m.gait ?? m.phase ?? 0) * 0.64 + t * 0.94 + id;
    for (const dir of sides) {
      let prev = 0;
      for (let i = 0; i < 10; i++) {
        const j = (dir === 1 ? 1 : 11) + i;
        const yaw = (0.39 + 0.48 * mv) * sin(i * 0.76 * dir + wave) + 0.22 * swim * sin(i * 0.76 * dir + t * 4 + id);
        const lift = dir > 0 && i >= 5 && i <= 8 ? threat * (i === 5 ? 0.87 : i === 8 ? -0.89 : 0) : 0;
        p[j] = [0, yaw - prev + (j === 20 ? 0.21 * sin(41 * t) * threat : 0), lift];
        prev = yaw;
      }
    }
    p.t[0] = [0, swim * 0.15 * sk.s, 0];
    return p;
  }
  function animalPose(a, t, swim = 0, m = a, sk = animalSkel(a.def || ANIMALS[a.type] || ANIMALS.wolf, a.type)) {
    if (a.dead) return {};
    if (sk === HORSE_SK) {
      const pose = HPOSE.motion(m, t, (a.id || 0) * 1.3, a);
      return swim ? POSE.mix(pose, HPOSE.swim(t, a.id || 0), swim, sk.n) : pose;
    }
    const id = (a.id || 0) * 1.791,
      turn = m.turn || 0,
      phase = m.gait ?? m.phase ?? 0,
      speed = m.mv || 0;
    const mv = ease((speed + 0.5 * (m.pivot || 0)) / 0.32),
      run = ease((speed - 0.61) / 0.79);
    const {k, s, legs} = sk;
    if (k === 'snake') return snakePose(a, t, m, sk, mv, swim);
    const bird = legs.length === 2,
      gator = k === 'gator',
      hop = k === 'rabbit',
      heavy = k === 'bison' || k === 'bear' || k === 'cow';
    const grazer = !!sk.grazer;
    const beat = sin(phase),
      idle = 1 - mv,
      breath = sin(t * (heavy ? 1.55 : 2.47) + id);
    const p = {t: {}},
      alert = a.state === 'attack' || a.state === 'hunt' || a.bound;
    const strike = clamp((1.1 - (a.atkCd || 0)) / 0.34, 0, 1);
    const bite = alert ? sin(PI * strike) ** 2 : 0;
    const peck = bird ? ease((sin(4.9 * t + id) - 0.07) / 0.91) : 0;
    const graze = grazer && !alert ? ease((sin(t * 0.74 + id) - 0.14) / 0.68) : 0;
    const eat = idle * (1 - swim) * feedReach[k] * (bird ? peck : (m.feeding ?? (a.state === 'eat' ? 1 : 0)) || graze);
    const rise = hop ? Math.max(0, beat) ** 2 * 1.42 : Math.sin(phase * 2 - 0.3) * (heavy ? 0.105 : 0.17) + run * 0.34 * beat;
    const pull = a.strainMax && a.state === 'lassoed' ? 0.4 + 0.6 * (a.dig || 0) : 0;   // kementte ipe asılıyor: başı eğik, omuzları yerde
    const dy = (mv * (rise - 0.21) + idle * breath * 0.052) * (gator ? 0.26 : 1) - 0.5 * pull - eat * (bird ? 0.62 : grazer ? 0.51 : 0.72);
    const pitch =
      -(bird ? 0.51 : grazer ? 0.24 : 0.28) * eat + mv * (hop ? 0.31 * cos(phase) : 0.061 * run * cos(phase)) - (gator ? 0 : 0.11) * bite - 0.1 * pull;
    p.t[1] = [bite * 0.64 * s, dy * s, 0];
    p[1] = [0, gator ? 0.12 * mv * beat : 0, pitch];
    p[2] = [
      0,
      0.19 * idle * sin(t * 0.77 + id) - 0.27 * turn,
      (gator ? 0.02 : 0.06) * breath +
        0.085 * mv * sin(2 * phase) -
        eat * (bird ? 1.44 : grazer ? 1.87 : 1.08) +
        (gator ? 0.19 : -0.17) * bite -
        pull * (0.42 + 0.14 * sin(9.5 * t + id)),
    ];
    p[16] = [
      0.06 * idle * sin(1.21 * t + id),
      0.17 * idle * sin(t * 0.94 + id) - 0.13 * turn,
      0.06 * sin(phase + 0.5) * mv + eat * (bird ? 0.4 : grazer ? 0.93 : 0.22) + 0.15 * bite,
    ];
    p[19] = [0, 0, -bite * (gator ? 0.54 : 0.37) - eat * 0.09 * (1 + sin(t * 9 + id))];
    const swish = sin(t * 2.62 + id),
      flick = ease((sin(t * 1.34 + id) - 0.6) * 2.5);
    p[7] = [heavy ? swish * flick * 0.66 : 0, 0.26 * swish + 0.19 * mv * beat + 0.27 * turn, (hop ? -0.18 : -0.24) * run + 0.095 * breath];
    p[20] = [0, 0.22 * sin(t * 2.6 + id - 0.7), -0.09 * run];
    p[21] = [0, 0.31 * sin(t * 2.6 + id - 1.2), -0.045 + 0.12 * breath];
    for (const side of sides) {
      const q = side < 0 ? 17 : 18;
      const twitch = ease((sin(2.1 * t + id + side * 2) - 0.86) / 0.14);
      p[q] = bird
        ? [-side * (0.1 + 0.53 * run * (1 + sin(phase * 2))), 0, 0.06 * beat]
        : [side * (0.07 * breath + twitch * 0.29), side * (0.18 * twitch + 0.07 * breath), 0.12 * twitch + run * (hop ? 0.83 : 0.16)];
    }
    if (gator) {
      for (let j = 0; j < 5; j++) {
        const offset = id - j * 0.76;
        const land = 0.08 * sin(t * 1.8 + offset) + 0.21 * mv * sin(phase + offset);
        p[j ? 19 + j : 7] = [0, (1 - swim) * land + swim * (0.19 + 0.24 * mv) * sin(t * 5 + offset), 0];
      }
      p[16][2] += 0.12 * swim;
    }
    const cp = cos(pitch), sp = sin(pitch);
    const stance = (heavy ? 0.69 : 0.61) - run * (hop ? 0.38 : 0.27);
    const stride = (m.stepLength || (bird ? 5 : 6.2) + run * 6) * stance * 0.5;
    for (let j = 0; j < legs.length; j++) {
      const {hip, front, side, bend, length, foot, rest} = legs[j];
      const off = bird
        ? j
          ? PI
          : 0
        : hop
          ? (front ? 1.12 : 0) + side * 0.06
          : (side > 0 ? PI - 2.34 * run : 0) + (front ? 0 : PI * (0.56 + 0.44 * ease(speed / 0.86)));
      const a0 = phase + off,
        q = (a0 / tau) % 1,
        cycle = q < 0 ? q + 1 : q;
      const swing = clamp((cycle - stance) / (1 - stance), 0, 1);
      const gain = mv * (1 - 0.18 * side * turn);
      const travel = (cycle < stance ? 1 - (2 * cycle) / stance : 2 * ease(swing) - 1) * stride * gain;
      const lift = sin(PI * swing) ** 2 * gain * (heavy ? 0.88 : 1.14 + run * 1.01);
      if (gator) {
        p[3 + j] = [side * (0.14 * mv * cos(a0) + 0.61 * swim), 0.46 * mv * sin(a0) - side * 0.95 * swim, 0.19 * mv * sin(a0)];
        p[8 + j] = [-side * (lift * 0.28 + 0.61 * swim), 0.24 * cos(a0) * mv, 0];
        continue;
      }
      // İki parçalı bacağın ters kinematiği. Gövde salınsa bile basan taban yatay kalır.
      const py = hip[1] - forms[k][0],
        tx = hip[0] * cp - py * sp,
        ty = hip[0] * sp + py * cp + forms[k][0] + dy;
      const dx = foot[0] + travel - tx,
        down = ty - foot[1] - lift - (hop ? Math.max(0, dy) : 0);
      const angle = Math.atan2(dx, down);
      const flex = Math.sign(bend) * Math.acos(clamp(Math.hypot(dx, down) / (2 * length), 0, 1));
      p[3 + j] = [0, 0, angle + flex - rest - pitch];
      p[8 + j] = [0, 0, 2 * (rest - flex)];
      p[12 + j] = [0, 0, -angle + flex - rest + 0.23 * lift];
    }
    if (!swim || gator) return p;
    const q = t * (heavy ? 4.2 : 6.2) + id;
    const paddle = {
      1: [0.051 * cos(q), 0.042 * sin(q), 0.06],
      2: [0, 0, grazer ? 0.02 : 0.16],
      16: [0, 0, 0.09],
      7: [0, 0.35 * sin(q), -0.36],
    };
    for (let j = 0; j < legs.length; j++) {
      const a0 = q + (j === 1 || j === 2 ? PI : 0);
      paddle[3 + j] = [0, 0, 0.64 * sin(a0) + (j < 2 ? 0.15 : -0.33)];
      paddle[8 + j] = [0, 0, -0.49 + 0.37 * cos(a0)];
      paddle[12 + j] = [0, 0, -0.35 * sin(a0)];
    }
    return POSE.mix(p, paddle, swim, sk.n);
  }

  // Göç kuşu. Dirsekten sonra kanat ucu gecikerek kapanır.
  const flightSkel = {
    n: 5,
    par: [-1, 0, 0, 1, 2],
    piv: [
      [0, 0, 0],
      [0, 0, -0.34],
      [0, 0, 0.34],
      [0, 0, -2.3],
      [0, 0, 2.3],
    ],
  };
  function flightMesh() {
    const m = new Mesh(720),
      {B, ell, tube} = kit(m),
      col = C('#443930');
    B(0);
    ell(0, 0, 0, 1.57, 0.48, 0.52, col, 7, 4);
    ell(1.2, 0.2, 0, 0.58, 0.51, 0.46, dark, 6, 4);
    tube([1.57, 0.22, 0], [2.13, 0.12, 0], 0.17, 0.01, horn, 4);
    tube([-0.85, 0, 0], [-2.3, 0, 0], 0.22, 0.46, dark, 5);
    for (const sd of sides) {
      B(sd < 0 ? 1 : 2);
      m.set({flags: D3.F.TWOSIDED});
      m.quad([-1, 0, 0], [0.82, 0, 0], [0.62, 0, 2.33 * sd], [-1, 0, 2.33 * sd], col, [0, 1, 0]);
      B(sd < 0 ? 3 : 4);
      m.set({flags: D3.F.TWOSIDED});
      m.quad([-1, 0, 2.3 * sd], [0.62, 0, 2.3 * sd], [-0.64, 0.14, 4.94 * sd], [-1.38, 0.1, 4.17 * sd], dark, [0, 1, 0]);
    }
    return m;
  }
  function flightPose(q) {
    const amp = 0.54 + 0.25 * cos(q * 0.31),
      up = amp * sin(q),
      tip = 0.43 * sin(q - 0.93);
    return {1: [up, 0, 0], 2: [-up, 0, 0], 3: [tip, 0, 0], 4: [-tip, 0, 0]};
  }
  Object.assign(D3, {
    FAUNA: {forms, antlers, kit},   // js/bones3d.js
    animalWaterline,
    animalDims,
    animalSkel,
    buildAnimal,
    animalPose,
    trackAnimal,
    flightPose,
    flightSkel,
    flightMesh,
  });
})();
