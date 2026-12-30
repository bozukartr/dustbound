'use strict';
/* ==========================================================
   FRONTIER'S END — silah fabrikasının 3B modelleri (js/factory.js)
   - Fab3D.shell: binanın testere dişli çatısı, yan ve arka cephesi,
     tuğla bacası (js/scene3d.js building buradan çağırır).
   - Fab3D.furn: içerideki makineler (duran parçalar).
   - Fab3D.moving: dönen parçalar; volan, biyel, tavandaki mil,
     kayışlar, torna aynaları, şahmerdan tokmağı. Yalnız oyuncu
     içerideyken, her karede (js/view3d.js actors).
   - FabProp: bahçedeki kömür, kereste, demir yığınları, su kulesi ve
     bitmiş sandıklar; depodaki mala göre dolup boşalır.
   - FAB_POSE: işçilerin duruşları; vuruşlar FabBeat ile makineye denk.
   ========================================================== */
const Fab3D = (() => {
  const { M4, C, shade, MAT, F, SIDE, Mesh } = D3, PI = Math.PI;
  const IRON = C('#3b3e43'), STEEL = C('#7d838a'), DARK = C('#232528'), BRASS = C('#b8923e'), WOOD = C('#7a5836'), LITE = C('#9a744a'), BRK = C('#85493a'), RED = C('#7a2c24'), BELT = C('#4a3524');
  const S = (m, mat = MAT.SOLID, flags = 0, param = 0) => m.set({ mat, flags, param, wind: 0, bone: 0 });
  const along = (m, x, y, z, ax, fn) => { m.push(M4.mul(M4.translate(x, y, z), ax === 'x' ? M4.rotZ(-PI / 2) : M4.rotX(PI / 2))); fn(); m.pop(); };   // ax boyunca yatan silindir: fn içinde y ekseni o yöndedir
  const bar = (m, x, y, z, ax, r, L, col, seg = 14) => along(m, x, y, z, ax, () => m.cyl(0, 0, 0, r, L, col, { seg }));
  // kayış kasnağı: ax ekseninde, orta düzlemi (x, y, z)
  const pulley = (m, x, y, z, ax, r, w, col = IRON) => { const o = ax === 'x' ? [x - w / 2, y, z] : [x, y, z - w / 2]; bar(m, ...o, ax, r, w, col, 16); };

  /* ---------------- makineler: X, Z karo grubunun sol üst köşesi ---------------- */
  const ENG = { x: 58, y: 17, z: 26, r: 15.5, cr: 5, rod: 20 }, LSH = { y: 37, dz: 0 };   // volan merkezi (köşeden), krank kolu, biyel; tavan mili
  function boiler(m, X, Z) {
    S(m, MAT.BRICK); m.box(X + 31, 5.5, Z + 17, 29, 5.5, 12.5, BRK, { top: shade(BRK, -0.35) }); m.box(X - 5, 15, Z + 14, 9, 4, 4, BRK); S(m);
    bar(m, X + 3, 16, Z + 17, 'x', 10.5, 57, C('#33363b'), 24); for (const k of [6, 19, 32, 45, 57]) bar(m, X + k - 0.6, 16, Z + 17, 'x', 10.9, 1.2, C('#4a4e54'), 24);
    for (const e of [0, 1]) { const x = X + (e ? 60 : 2.6); for (let k = 0; k < 10; k++) { const a = k / 10 * PI * 2; m.ell(x + (e ? 0.2 : 0), 16 + Math.sin(a) * 8.6, Z + 17 + Math.cos(a) * 8.6, 0.35, 0.5, 0.5, STEEL, { nu: 5, nv: 4 }); } }
    // ocak kapağı, külhan ağzı
    m.box(X + 17, 8.5, Z + 30.4, 10, 8.5, 1.4, IRON); m.box(X + 17, 9.5, Z + 32, 6.4, 5, 0.35, DARK); m.box(X + 17, 2.4, Z + 32, 6.4, 1.3, 0.35, DARK); m.box(X + 9.6, 9.5, Z + 32.4, 0.8, 5.6, 0.5, STEEL);
    // kubbe, emniyet supabı, manometre, buhar borusu
    m.cyl(X + 44, 25, Z + 17, 4, 5.5, IRON, { seg: 14 }); m.ell(X + 44, 30.5, Z + 17, 4, 2, 4, IRON, { nu: 14, nv: 6 }); m.cyl(X + 32, 26, Z + 17, 1, 3.4, BRASS, { seg: 8 }); m.box(X + 34, 29.2, Z + 17, 3.4, 0.35, 0.35, BRASS);
    along(m, X + 26, 23.4, Z + 28, 'z', () => { m.cyl(0, 0, 0, 2.2, 0.7, BRASS, { seg: 14 }); m.cyl(0, 0.7, 0, 1.8, 0.1, C('#efe8d6'), { seg: 14 }); });
    m.tube([X + 44, 32, Z + 17], [X + 72, 32, Z + 17], 1.2, 1.2, C('#8a5a34'), { seg: 9 }); m.tube([X + 72, 32.6, Z + 17], [X + 95, 24.5, Z + 17], 1.2, 1.2, C('#8a5a34'), { seg: 9 });
  }
  function engine(m, X, Z) {
    S(m, MAT.STONE); m.box(X + 28, 2, Z + 16, 25, 2, 10, C('#6c675f')); m.box(X + ENG.x, 1, Z + 13, 8, 1, 8, C('#6c675f')); S(m);
    m.box(X + 28, 7.4, Z + 16, 24, 3.4, 4.6, C('#2f4a3c')); m.box(X + 28, 11.2, Z + 16, 24, 0.5, 5.2, C('#253a30'));
    bar(m, X + 5, ENG.y, Z + 16, 'x', 6, 20, C('#2f4a3c'), 18); for (const k of [4.4, 24.6]) bar(m, X + k, ENG.y, Z + 16, 'x', 6.7, 1.2, BRASS, 18); m.box(X + 15, 24.4, Z + 16, 5, 1.8, 2.6, IRON);
    for (const z of [-3.4, 3.4]) m.box(X + 38, ENG.y - 2.6, Z + 16 + z, 9, 0.5, 0.7, STEEL);   // kızak
    for (const z of [9, 21]) { m.box(X + ENG.x, 7, Z + z, 3, 7, 1.6, C('#2f4a3c')); bar(m, X + ENG.x, ENG.y, Z + z - 1.8, 'z', 2.6, 3.6, BRASS, 12); }
    m.cyl(X + 28.6, 23.6, Z + 16, 0.5, 6, STEEL, { seg: 7 });   // regülatör mili
    // tavana çıkan ana kayış (iki kol) ve üst mil yatağı
    S(m, MAT.SOLID, F.TWOSIDED); for (const s of [-1, 1]) m.quad([X + ENG.x + s * 5, ENG.y, Z + 3.4], [X + ENG.x + s * 5, ENG.y, Z + 6.6], [X + ENG.x + s * 3.6, LSH.y, Z + 6.6], [X + ENG.x + s * 3.6, LSH.y, Z + 3.4], BELT); S(m);
  }
  function hammer(m, x, z) {
    S(m, MAT.STONE); m.box(x, 0.8, z, 7.6, 0.8, 7, C('#5e5a54')); S(m); m.box(x, 5, z + 1, 4.6, 4.2, 4.2, IRON); m.box(x, 9.4, z + 1, 5.2, 0.5, 4.6, STEEL);
    for (const s of [-1, 1]) { m.box(x + s * 6, 18.5, z, 0.95, 18, 1.8, C('#4a2a26')); m.box(x + s * 4.9, 19, z + 0.6, 0.35, 15, 0.8, STEEL); } m.box(x, 37, z, 7.4, 1.6, 2.4, C('#4a2a26')); bar(m, x - 3, 39.6, z, 'x', 2.4, 6, IRON, 14);
  }
  function lathe(m, x, z) {   // x: sol karonun merkezi
    const X = x - 8; S(m); for (const k of [4, 27]) { m.box(X + k, 3.6, z, 1.3, 3.6, 3.4, C('#2f4a3c')); m.box(X + k, 0.5, z, 2.2, 0.5, 4.4, C('#2f4a3c')); }
    for (const s of [-1, 1]) m.box(X + 16, 7.9, z + s * 2.2, 14, 0.9, 0.8, STEEL); m.box(X + 16, 7.2, z, 14, 0.5, 3, C('#2f4a3c')); m.box(X + 5.4, 10.6, z + 2.4, 3.6, 2, 0.8, C('#2f4a3c')); m.box(X + 5.4, 10.6, z - 2.4, 3.6, 2, 0.8, C('#2f4a3c'));
    m.box(X + 27, 10.4, z, 2, 2.4, 2, C('#2f4a3c')); bar(m, X + 22.4, 12.4, z, 'x', 0.7, 4, STEEL, 8); m.box(X + 17, 9.6, z + 2, 2, 1, 1.8, IRON); m.tube([X + 17, 10.2, z + 3], [X + 17, 12.2, z + 0.9], 0.3, 0.25, STEEL, { seg: 5 });
    along(m, X + 29.4, 12.4, z, 'x', () => m.cyl(0, 0, 0, 1.9, 0.4, IRON, { seg: 12 })); m.ell(X + 16, 0.4, z + 3, 7, 0.5, 2.6, C('#8d8f8c'), { nu: 9, nv: 4 });   // talaş
    S(m, MAT.SOLID, F.TWOSIDED); for (const s of [-1, 1]) m.quad([X + 4, 12.4, z + s * 2.2], [X + 6.6, 12.4, z + s * 2.2], [X + 6.6, LSH.y, z + s * 3], [X + 4, LSH.y, z + s * 3], BELT); S(m);
  }
  function gun(m, x, y, z, r) {   // tezgâhta yatan tüfek
    m.push(M4.mul(M4.translate(x, y, z), M4.rotY(r))); S(m); m.tube([-1, 0.45, 0], [9.5, 0.5, 0], 0.3, 0.26, DARK, { seg: 6 }); m.box(-1.4, 0.45, 0, 1.7, 0.6, 0.36, STEEL); m.tube([-2.6, 0.45, 0], [-7.4, 0.35, 1.2], 0.55, 0.95, C('#6a3e22'), { seg: 7, caps: true }); m.box(3.4, 0.32, 0, 3, 0.36, 0.42, C('#6a3e22')); m.pop();
  }
  function bench(m, x, z, pack) {
    const X = x + 8; S(m, MAT.PLANKH); m.box(X, 10.2, z, 15, 0.8, 6.6, LITE); m.box(X, 3.4, z, 13.4, 0.5, 5.4, WOOD); S(m); for (const a of [-13.4, 13.4]) for (const b of [-5.2, 5.2]) m.box(X + a, 4.8, z + b, 0.9, 4.8, 0.9, WOOD);
    if (pack) { D3.P3.crate(m, X - 6, 11, z, 4.6, '#9a6e40'); S(m, MAT.STRAW); m.ell(X - 6, 19.8, z, 4, 0.8, 4, C('#c9ae6c'), { nu: 10, nv: 5 }); S(m); gun(m, X + 7, 11, z + 1, 0.2); gun(m, X + 7, 11, z - 2, -0.1); D3.P3.crate(m, X + 5, 3.9, z, 3, '#8a6038'); return; }
    gun(m, X - 4, 11, z + 2, 0.12); gun(m, X + 4, 11, z - 2.6, 3.0); m.box(X + 12, 12.4, z + 3, 1.6, 1.4, 1.2, IRON); m.box(X + 12, 13.4, z + 4.4, 1.9, 0.6, 0.5, STEEL); m.tube([X + 9.6, 12.6, z + 4.6], [X + 14.4, 12.6, z + 4.6], 0.22, 0.22, STEEL, { seg: 5 });
    m.box(X - 11, 11.8, z - 3.4, 2.4, 0.8, 1.8, WOOD); for (let k = 0; k < 4; k++) m.ell(X - 12.4 + k * 0.9, 12.7, z - 3.4 + (k % 2) * 0.8, 0.4, 0.3, 0.4, k % 2 ? BRASS : STEEL, { nu: 5, nv: 4 }); m.cyl(X + 1, 11, z + 4.6, 0.7, 2.2, C('#6a7a4a'), { seg: 8 }); for (const k of [-8, 0, 8]) D3.P3.crate(m, X + k, 3.9, z, 2.6, '#8a6038');
  }
  function trap(m, x, z) {   // kum dolu deneme sandığı ve hedef kâğıdı
    S(m, MAT.PLANKV); m.box(x, 11, z - 6.4, 7.6, 11, 0.8, WOOD); for (const s of [-1, 1]) m.box(x + s * 7, 9, z, 0.8, 9, 7, WOOD); m.box(x, 3, z + 6.6, 6.4, 3, 0.6, WOOD); S(m); m.box(x, 7.4, z - 1, 6.3, 7.4, 5.2, C('#b39a68')); m.ell(x, 14.6, z - 1, 6.2, 2.4, 5, C('#bda473'), { nu: 10, nv: 6 });
    m.box(x, 17.5, z - 1.4, 3.6, 4.4, 0.12, C('#eee4c8')); for (const [r, c] of [[2.6, '#2a2320'], [1.9, '#eee4c8'], [1.1, '#9c2f24']]) along(m, x, 17.7, z - 1.2 + (2.6 - r) * 0.06, 'z', () => m.cyl(0, 0, 0, r, 0.08, C(c), { seg: 14 }));
  }
  function coalBin(m, x, z, L, R) { S(m, MAT.PLANKH); m.box(x, 3.4, z + 7, 8, 3.4, 0.6, WOOD); m.box(x, 3.4, z - 7, 8, 3.4, 0.6, WOOD); if (!L) m.box(x - 7.4, 3.4, z, 0.6, 3.4, 7, WOOD); if (!R) m.box(x + 7.4, 3.4, z, 0.6, 3.4, 7, WOOD); S(m); for (let k = 0; k < 11; k++) { const a = k * 2.4, r = 5.6 * Math.sqrt((k + 0.4) / 11); m.ell(x + Math.cos(a) * r, 5 + (k % 3) * 0.7 - r * 0.2, z + Math.sin(a) * r, 2.6, 1.9, 2.4, C(k % 3 ? '#26272a' : '#34363a'), { nu: 6, nv: 4 }); } }
  function ironRack(m, x, z, L, R) { S(m); if (!L) for (const y of [2, 7, 12]) m.box(x - 7, y, z, 0.6, 0.5, 6, IRON); for (const b of [-5.6, 5.6]) { if (!L) m.box(x - 7, 7, z + b, 0.7, 7, 0.7, IRON); if (!R) m.box(x + 7, 7, z + b, 0.7, 7, 0.7, IRON); } for (let j = 0; j < 3; j++) for (let k = 0; k < 5; k++) m.box(x, 2.9 + j * 5, z - 4.4 + k * 2.2, 8, 0.5, 0.8, k % 2 ? C('#6a5f58') : STEEL); }
  function furn(m, o, x, z, lx, ly, at) {
    const L = at(lx - 1, ly) === o, R = at(lx + 1, ly) === o; S(m);
    switch (o) {
      case O.FBOILER: boiler(m, x - 8, z - 8); break; case O.FENGINE: engine(m, x - 8, z - 8); break; case O.FHAMMER: hammer(m, x, z); break; case O.FLATHE: lathe(m, x, z); break;
      case O.FBENCH: bench(m, x, z, ly > 7); break; case O.FTRAP: trap(m, x, z); break; case O.FCOAL: coalBin(m, x, z, L, R); break; case O.FIRON: ironRack(m, x, z, L, R); break;
    }
    S(m);
  }

  /* ---------------- bina kabuğu ---------------- */
  /* q: { X0, X1, Z0, Z1, Hw, wallC, roofC }. Testere dişli çatı, tuğla ayaklar, yan ve arka pencereler, baca */
  function shell(m, b, q) {
    const { X0, X1, Z0, Z1, Hw } = q, W = X1 - X0, n = Math.round(b.w / 4.3), tw = W / n, rise = 15, ov = 2.5, ZA = Z0 - ov, ZB = Z1 - 1, gl = C('#6f8894');
    for (let k = 0; k < n; k++) {
      const a = X0 + k * tw, e = a + tw, y0 = Hw, y1 = Hw + rise, xr = e - 2.2;
      S(m, MAT.SHINGLE, F.ROOF | F.TWOSIDED); m.quad([a - 0.4, y0, ZB], [xr, y1, ZB], [xr, y1, ZA], [a - 0.4, y0, ZA], q.roofC);
      S(m, MAT.GLASS, F.ROOF | F.TWOSIDED); m.quad([xr, y1, ZB], [e, y0, ZB], [e, y0, ZA], [xr, y1, ZA], gl);
      S(m, MAT.SOLID, F.ROOF); m.box(xr, y1 + 0.3, (ZA + ZB) / 2, 0.9, 0.6, (ZB - ZA) / 2, shade(q.roofC, -0.3)); for (let j = 0; j <= 6; j++) { const z = lerp(ZA, ZB, j / 6); m.tube([xr + 0.2, y1, z], [e + 0.2, y0, z], 0.4, 0.4, shade(q.roofC, -0.4), { seg: 4 }); }
      S(m, MAT.BRICK, F.ROOF); for (const [z, nz] of [[ZB, 1], [ZA + ov, -1]]) m.tri([a, y0, z], [e, y0, z], [xr, y1 - 0.3, z], [0, 0, nz], null, null, q.wallC);
    }
    // tuğla ayaklar ve kör pencereler: arka ve yan cepheler
    const pier = (x, z, hx, hz, sd) => { S(m, MAT.BRICK, F.HIDECUT, sd); m.box(x, Hw / 2, z, hx, Hw / 2, hz, shade(q.wallC, -0.08)); }, pane = (x, z, hx, hz, sd) => { for (const y of [17, 37]) { S(m, MAT.GLASS, F.HIDECUT | F.NOSHADOW, sd); m.box(x, y, z, hx || 0.25, 6.6, hz || 0.25, C('#3a4a54')); S(m, MAT.SOLID, F.HIDECUT, sd); m.box(x, y - 7.2, z, (hx || 0) + 0.8, 0.6, (hz || 0) + 0.8, C('#b0a48e')); m.box(x, y + 7.2, z, (hx || 0) + 0.8, 0.6, (hz || 0) + 0.8, C('#b0a48e')); m.box(x, y, z, hx ? 0.35 : 0.4, 6.6, hz ? 0.35 : 0.4, C('#b0a48e')); } };
    for (let k = 0; k <= 8; k++) { const x = X0 + 2 + (W - 4) * k / 8; pier(x, Z0 - 0.2, 2, 1, SIDE.n); if (k < 8) pane(x + (W - 4) / 16, Z0 + 0.3, 6.8, 0, SIDE.n); if (k === 0 || k === 8 || Math.abs(x - q.dx) > 26) pier(x, Z1 + 0.3, 1.8, 0.8, SIDE.s); }
    const D = Z1 - Z0; for (const [x, sd] of [[X0, SIDE.w], [X1, SIDE.e]]) for (let k = 0; k <= 4; k++) { const z = Z0 + 2 + (D - 4) * k / 4; pier(x, z, 1, 2, sd); if (k < 4 && !(sd === SIDE.w && k === 0)) pane(x, z + (D - 4) / 8, 0, 6.8, sd); }
    S(m, MAT.SOLID, F.HIDECUT, SIDE.s); m.box((X0 + X1) / 2, Hw - 1, Z1 + 0.5, W / 2, 0.8, 0.7, C('#b0a48e'));
    // baca: kare kaide, incelen yuvarlak gövde, demir çemberler, taç
    const cx = X0 - 48, cz = Z0 + 48, H = 126; S(m, MAT.BRICK); m.box(cx, 8, cz, 11, 8, 11, BRK, { top: shade(BRK, -0.3) }); m.box((cx + X0) / 2, 14, cz, (X0 - cx) / 2, 4, 4.4, BRK); m.cyl(cx, 16, cz, 8.2, H - 16, BRK, { seg: 20, r2: 5.4 }); m.cyl(cx, H - 5, cz, 6.6, 5, shade(BRK, -0.12), { seg: 20 }); S(m); m.cyl(cx, H, cz, 6.9, 1.2, C('#4a4038'), { seg: 20 }); m.cyl(cx, H + 1.2, cz, 4.2, 0.15, C('#0e0c0b'), { seg: 16 });
    for (const y of [34, 58, 82, 106]) m.cyl(cx, y, cz, 8.35 - (y - 16) / (H - 16) * 2.8, 1, IRON, { seg: 20 }); for (let y = 20; y < H - 4; y += 4) { const r = 8.4 - (y - 16) / (H - 16) * 2.8; m.box(cx, y, cz + r + 0.8, 1.6, 0.25, 0.25, IRON); }
    // yükleme yerinin saçağı ve sundurma feneri: kapının iki yanı
    S(m, MAT.SOLID, F.HIDECUT, SIDE.s); for (const s of [-1, 1]) { m.box(q.dx + s * 17, 33, Z1 + 3, 0.4, 0.4, 3, IRON); m.cyl(q.dx + s * 17, 29.4, Z1 + 5.6, 1.6, 2.6, C('#e8c878'), { seg: 8, r2: 1.1 }); m.cyl(q.dx + s * 17, 32, Z1 + 5.6, 2, 0.8, IRON, { seg: 8, r2: 0.6 }); }
    S(m, MAT.SOLID, 0, 0); return [cx, cz, H + 2];
  }

  /* ---------------- dönen parçalar ---------------- */
  const rotX = M4.rotX, rotZ = M4.rotZ, T_ = M4.translate, mul = M4.mul;
  const MK = {
    fly() { const m = new Mesh(2600), r = ENG.r; S(m); for (let k = 0; k < 28; k++) { const a = k / 28 * PI * 2, e = (k + 1) / 28 * PI * 2; for (const z of [-1.1, 1.1]) m.tube([Math.cos(a) * r, Math.sin(a) * r, z], [Math.cos(e) * r, Math.sin(e) * r, z], 1.35, 1.35, RED, { seg: 6, caps: false }); } for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2; m.tube([Math.cos(a) * 2, Math.sin(a) * 2, 0], [Math.cos(a) * (r - 1), Math.sin(a) * (r - 1), 0], 0.95, 0.75, RED, { seg: 6 }); } bar(m, 0, 0, -2, 'z', 3, 4, BRASS, 14); bar(m, 0, 0, -24, 'z', 1.5, 25, STEEL, 10); bar(m, 0, 0, -22.8, 'z', 5, 3.6, IRON, 18); return m; },
    crank() { const m = new Mesh(400); S(m); m.push(rotZ(0)); m.box(ENG.cr / 2, 0, 0, ENG.cr / 2 + 1.8, 1.7, 0.9, STEEL); m.pop(); bar(m, ENG.cr, 0, 0, 'z', 1, 3, BRASS, 10); return m; },
    rod() { const m = new Mesh(300); S(m); m.tube([0, 0, 0], [ENG.rod, 0, 0], 0.8, 1, STEEL, { seg: 8, caps: true }); return m; },
    cross() { const m = new Mesh(400); S(m); m.box(0, 0, 0, 2.2, 2.2, 3.6, IRON); bar(m, -17, 0, 0, 'x', 0.9, 16, STEEL, 9); return m; },
    gov() { const m = new Mesh(400); S(m); for (const s of [-1, 1]) { m.tube([0, 4, 0], [s * 3.4, 0, 0], 0.28, 0.28, STEEL, { seg: 5 }); m.ell(s * 3.4, -0.4, 0, 1.2, 1.2, 1.2, BRASS, { nu: 9, nv: 7 }); } m.cyl(0, 3.6, 0, 0.9, 1, BRASS, { seg: 8 }); return m; },
    cross2(L) { const m = new Mesh(600); S(m); bar(m, 0, 0, 0, 'z', 1, L, STEEL, 9); pulley(m, 0, 0, 5, 'z', 3.6, 3.6); pulley(m, 0, 0, L - 2, 'z', 3.2, 1.6, BRASS); for (let k = 0; k < 3; k++) { const a = k / 3 * PI * 2; m.box(Math.cos(a) * 2.2, Math.sin(a) * 2.2, 7.2, 0.7, 0.7, 0.4, BRASS); } return m; },
    line(L, at) { const m = new Mesh(1800); S(m); bar(m, 0, 0, 0, 'x', 1.05, L, STEEL, 9); for (const x of at) { pulley(m, x, 0, 0, 'x', 3, 3.4); for (let k = 0; k < 2; k++) m.box(x + 2, k ? -1.9 : 1.9, 0, 0.35, 0.6, 0.6, BRASS); } return m; },
    spin() { const m = new Mesh(700); S(m); bar(m, 2, 0, 0, 'x', 1.1, 7.4, STEEL, 9); for (const [x, r] of [[3.6, 2.7], [5.2, 2.2], [6.8, 1.7]]) pulley(m, x, 0, 0, 'x', r, 1.5); bar(m, 9.4, 0, 0, 'x', 2.6, 1.6, IRON, 12); for (let k = 0; k < 3; k++) { const a = k / 3 * PI * 2; m.box(11.4, Math.cos(a) * 1.5, Math.sin(a) * 1.5, 0.6, 0.55, 0.55, STEEL); } m.tube([11.4, 0, 0], [22.8, 0, 0], 0.62, 0.5, C('#5a5f66'), { seg: 8, caps: true }); m.box(16, 0.55, 0, 3.2, 0.12, 0.2, C('#a8aeb4')); return m; },
    ram() { const m = new Mesh(400); S(m); m.box(0, 2.6, 0, 3.8, 2.6, 3.4, IRON); m.box(0, 0.3, 0, 4.1, 0.4, 3.7, STEEL); m.cyl(0, 5.2, 0, 0.9, 14, STEEL, { seg: 8 }); return m; },
    glow(h) { const m = new Mesh(200); S(m, MAT.EMIT); if (h) m.box(0, 0, 0, 3.4, 0.6, 0.9, C('#ff9a3c')); else { m.box(0, 0, 0, 5.6, 4.3, 0.15, C('#ff7a28')); m.box(0, -1.4, 0.1, 3.8, 2.2, 0.1, C('#ffd070')); } return m; },
    lace(L) { const m = new Mesh(900); S(m); for (const [x, z, s] of L) for (let k = 0; k < 4; k++) m.box(x, k * 5.5, z, 1.4, 0.55, 0.16, C('#8a6a48')); return m; },
  };
  /* put(ağ, matris), mesh(anahtar, kur): js/view3d.js. N: G.fabNow() */
  function moving(put, mesh, N, t, OX, OZ, st) {
    const b = N.b, X = b.x * 16 - OX, Z = b.y * 16 - OZ, dt = Math.min(0.1, Math.max(0, t - (st.t === undefined ? t : st.t))); st.t = t; st.v = (st.v || 0) + ((N.on ? 1 : 0) - (st.v || 0)) * Math.min(1, dt * 0.9); if (N.on && dt === 0 && !st.v) st.v = 1; st.a = ((st.a || 0) + dt * 5.2 * st.v) % (PI * 200);
    const a = st.a, ex = X + 6 * 16, ez = Z + 16, fx = ex + ENG.x, c = Math.cos(-a), s = Math.sin(-a), px = ENG.cr * c, py = ENG.cr * s, xc = px - Math.sqrt(ENG.rod * ENG.rod - py * py);
    put(mesh('fab|fly', MK.fly), mul(T_(fx, ENG.y, ez + ENG.z), rotZ(-a))); put(mesh('fab|crank', MK.crank), mul(T_(fx, ENG.y, ez + 14.6), rotZ(-a))); put(mesh('fab|rod', MK.rod), mul(T_(fx + xc, ENG.y, ez + 16.6), rotZ(Math.asin(py / ENG.rod)))); put(mesh('fab|cross', MK.cross), T_(fx + xc, ENG.y, ez + 16));
    put(mesh('fab|gov', MK.gov), mul(T_(ex + 28.6, 27, ez + 16), M4.rotY(a * 1.6)));
    const lz = Z + 4.5 * 16, L = [1, 4, 7, 15, 18].map(k => k * 16), w = a * 1.7, x0 = X + 10, len = b.w * 16 - 90; put(mesh('fab|cs', () => MK.cross2(lz - ez)), mul(T_(fx, LSH.y, ez), rotZ(-w))); put(mesh('fab|ls', () => MK.line(len, L.map(q => q + 5.3 - 10))), mul(T_(x0, LSH.y, lz), rotX(w)));
    for (const q of L) put(mesh('fab|spin', MK.spin), mul(T_(X + q, 12.4, lz), rotX(w * 2.2 + q)));
    const mv = (w * 3) % 5.5, bx = L.map(q => q + 5.3); put(mesh('fab|lu', () => MK.lace(bx.map(x => [x, 2.75]))), T_(X, 14.5 + mv, lz)); put(mesh('fab|ld', () => MK.lace(bx.map(x => [x, -2.75]))), T_(X, 20 - mv, lz));
    for (const [i, lx] of [[3, 16.5], [13, 20.5]]) { const k = N.on ? FabBeat.ram(i, t) : 0, hz = Z + 24; put(mesh('fab|ram', MK.ram), T_(X + lx * 16, 11.2 + k * 13, hz + 1)); if (N.on) put(mesh('fab|bil', () => MK.glow(1)), T_(X + lx * 16, 10.5, hz + 1)); }
    if (N.on) { put(mesh('fab|fire', () => MK.glow(0)), T_(X + 33, 9.5, Z + 48.5)); for (const q of [15.5, 19.5]) put(mesh('fab|bil', () => MK.glow(1)), T_(X + q * 16, 10.6, Z + 40)); }
  }
  /* tavandaki milin direkleri (içeride duran parça; js/scene3d.js interior sonrası) */
  function posts(m, X0, Z0) { S(m, MAT.SOLID, F.HOLE); const z = Z0 + 4.5 * 16; for (const lx of [3.5, 6.5, 9.5, 14.5, 17.5, 20.5]) { const x = X0 + lx * 16; m.cyl(x, 0, z, 1.5, 0.8, IRON, { seg: 10 }); m.cyl(x, 0, z, 0.85, LSH.y - 2, C('#2f4a3c'), { seg: 9 }); m.box(x, LSH.y - 1.2, z, 1.5, 1.4, 2, C('#2f4a3c')); } S(m); }
  /* ambarın rampası: tahta sundurma, direkler, araba tamponları, kapının üstünde vinç kolu, el arabası ve kantar (js/scene3d.js) */
  function dock(m, b, q) {
    const { X0, X1, Z1, dx } = q, Wd = X1 - X0, zE = Z1 + 31, zS = Z1 + 13, y0 = 40, y1 = 36;
    S(m, MAT.PLANKH); m.box((X0 + X1) / 2, 1.1, zE + 0.5, Wd / 2, 1.1, 1, shade(WOOD, -0.25)); S(m);
    for (let k = 0; k <= 7; k++) { const x = X0 + 3 + (Wd - 6) * k / 7; if (Math.abs(x - dx) < 9) continue; m.cyl(x, 0, zE + 1.4, 1.5, 4.6, shade(WOOD, -0.35), { seg: 9 }); m.cyl(x, 3, zE + 1.4, 1.7, 0.7, IRON, { seg: 9 }); }
    S(m, MAT.SOLID, F.HIDECUT, SIDE.s); for (const k of [0, 0.32, 0.68, 1]) { const x = X0 + 2 + (Wd - 4) * k; m.tube([x, y1 - 12, Z1 + 0.6], [x, y1 - 0.8, zS - 1], 0.7, 0.7, shade(WOOD, -0.3), { seg: 6 }); m.box(x, y1 - 5, Z1 + 0.6, 0.8, 8, 0.6, shade(WOOD, -0.3)); }
    m.box((X0 + X1) / 2, y1 - 0.6, zS - 1, Wd / 2, 0.8, 0.8, shade(WOOD, -0.25)); S(m, MAT.SHINGLE, F.HIDECUT | F.HOLE | F.TWOSIDED, SIDE.s); m.quad([X0 - 1, y1, zS + 1], [X1 + 1, y1, zS + 1], [X1 + 1, y0, Z1], [X0 - 1, y0, Z1], C('#4a4540')); S(m, MAT.SOLID, F.HIDECUT, SIDE.s); m.box((X0 + X1) / 2, y1 - 0.3, zS + 1, Wd / 2 + 1, 0.6, 0.35, C('#2e2a27'));
    // kantar: demir tabla, direk, terazi kolu
    const kx = dx + 40, kz = Z1 + 12; S(m); m.box(kx, 1, kz, 6, 1, 5, IRON); m.box(kx, 2.1, kz, 5.4, 0.2, 4.4, STEEL); m.box(kx + 5, 8.6, kz - 4, 0.6, 7.6, 0.6, C('#2f4a3c')); m.box(kx + 1.4, 16.4, kz - 4, 5.4, 0.4, 0.4, BRASS); m.cyl(kx - 1.4, 14.6, kz - 4, 0.9, 1.6, BRASS, { seg: 9 });
    // iki tekerlekli el arabası, duvara dayalı
    const hx = dx - 74; m.push(M4.mul(M4.translate(hx, 0, Z1 + 5), M4.rotX(-0.3))); for (const s of [-1, 1]) { m.box(s * 2.6, 9.5, 0, 0.5, 9, 0.5, WOOD); bar(m, s * 3.4 - 0.4, 1.8, 1, 'x', 1.8, 0.8, IRON, 12); } for (const y of [4, 9, 14]) m.box(0, y, 0, 2.6, 0.4, 0.4, WOOD); m.box(0, 1.2, 3, 3, 0.35, 2.4, IRON); m.pop(); S(m);
  }
  return { shell, furn, moving, posts, pulley, dock };
})();

/* ---------------- bahçedeki yığınlar ---------------- */
class FabProp extends TownProp {
  constructor(x, y, type, o) { super(x, y, type, o); this.low = type !== 'ftank' && type !== 'fmeal'; }
  draw(ctx) { ctx.fillStyle = { fcoal: '#26272a', fwood: '#9a744a', firon: '#6a6e74', fcrate: '#8a6038', ftank: '#5a4632' }[this.type] || '#555'; ctx.fillRect(this.x - 14, this.y - 8, 28, 16); }
  build3(m, D3_) {
    const { C, MAT, F, shade, P3 } = D3_, S = (mat = MAT.SOLID, flags = 0) => m.set({ mat, flags, param: 0, wind: 0, bone: 0 }), n = this.n, wood = C('#6f4c2d'), R = D3_.RNG(97 + n * 7); S();
    if (this.type === 'fcoal') {   // tahta bölmeli kömürlük
      S(MAT.PLANKH); m.box(0, 5, -23, 32, 5, 0.8, wood); for (const s of [-1, 1]) m.box(s * 31.4, 5, 0, 0.8, 5, 23, wood); S(); for (const x of [-31, 0, 31]) m.box(x, 6, -24, 1.2, 6, 1.2, shade(wood, -0.3)); m.box(0, 0.25, 0, 30, 0.25, 22, C('#2c2a28'));
      if (n) { const h = 3 + n * 3; m.ell(0, 0, -2, 29, h, 20, C('#222326'), { nu: 18, nv: 10 }); for (let k = 0; k < 46 + n * 8; k++) { const a = R() * 6.28, r = Math.sqrt(R()), x = Math.cos(a) * r * 28, z = -2 + Math.sin(a) * r * 19; m.ell(x, h * Math.sqrt(Math.max(0, 1 - r * r)) + 0.3, z, 1.5 + R() * 1.6, 1.1 + R(), 1.4 + R() * 1.5, C(R() < 0.3 ? '#3c3e43' : '#26272b'), { nu: 6, nv: 4 }); } }
    } else if (this.type === 'fwood') {   // istiflenmiş kereste
      S(); for (const x of [-24, 0, 24]) m.box(x, 1, 0, 1.4, 1, 14, shade(wood, -0.3)); S(MAT.PLANKH); for (let j = 0; j < n * 3; j++) for (let k = 0; k < 6; k++) m.box((R() - 0.5) * 2, 3 + j * 2.1, -11.5 + k * 4.6, 28.5, 0.95, 2.1, C(['#a8834f', '#9a744a', '#b28d5a', '#8f6b42'][Math.floor(R() * 4)]));
    } else if (this.type === 'firon') {   // demir çubuk ve levhalar
      S(); for (const x of [-22, 0, 22]) m.box(x, 1, 0, 1.4, 1, 14, shade(wood, -0.3)); for (let j = 0; j < n * 2; j++) for (let k = 0; k < 9; k++) m.box((R() - 0.5) * 3, 2.8 + j * 1.9, -11 + k * 2.75, 27, 0.8, 1.05, C(R() < 0.4 ? '#7a5a48' : R() < 0.5 ? '#6e7379' : '#565b61')); for (const x of [-30, 30]) for (const z of [-14, 14]) m.box(x, 6, z, 0.8, 6, 0.8, C('#3b3e43'));
    } else if (this.type === 'fcrate') {   // iki palet, on iki sandık
      for (const s of [-24, 24]) { S(MAT.PLANKH); m.box(s, 1.6, 0, 15, 0.5, 7.4, wood); S(); for (const x of [-12, 0, 12]) m.box(s + x, 0.6, 0, 1, 0.6, 7.2, shade(wood, -0.3)); }
      for (let k = 0; k < n; k++) { const p = k % 4, j = k >> 2; P3.crate(m, [-31, -17, 17, 31][p] + (R() - 0.5), 2.1 + j * 11.6, (R() - 0.5) * 1.6, 5.7, ['#9a6e40', '#8a6038', '#a57a48'][k % 3]); S(); m.box([-31, -17, 17, 31][p], 2.1 + j * 11.6 + 5.6, 6.6, 3, 1.6, 0.15, C('#2a2018')); }
    } else if (this.type === 'fmeal') {   // kantin masası: iki kâse, ekmek, maşrapalar
      if (n) for (const s of [-1, 1]) { m.cyl(s * 3.6, 11.5, 1, 1.5, 0.9, C('#8a8f94'), { seg: 11, r2: 1.9 }); m.cyl(s * 3.6, 12.2, 1, 1.6, 0.2, C('#7a4a26'), { seg: 11 }); m.cyl(s * 4.4, 11.5, -2.6, 0.8, 1.7, C('#a8adb2'), { seg: 9 }); m.ell(s * 1, 12, -2.4 + s * 0.6, 1.5, 0.8, 0.9, C('#b98246'), { nu: 9, nv: 6 }); }
    } else if (this.type === 'ftank') {   // su kulesi
      S(); for (const x of [-12, 12]) for (const z of [-12, 12]) m.tube([x * 1.15, 0, z * 1.15], [x * 0.8, 40, z * 0.8], 1.3, 1.1, wood, { seg: 7 }); for (const z of [-1, 1]) for (const y of [4, 21]) { m.tube([-13, y, z * 13 * (1 - y / 130)], [11, y + 16, z * 11 * (1 - y / 130)], 0.6, 0.6, shade(wood, -0.2), { seg: 5 }); m.tube([z * 13 * (1 - y / 130), y, -13], [z * 11 * (1 - y / 130), y + 16, 11], 0.6, 0.6, shade(wood, -0.2), { seg: 5 }); }
      S(MAT.PLANKH); m.box(0, 41, 0, 14, 1, 14, wood); S(MAT.PLANKV); m.cyl(0, 42, 0, 13, 22, C('#7a5636'), { seg: 22, r2: 12.4 }); S(); for (const y of [45, 52, 59]) m.cyl(0, y, 0, 13.3 - (y - 42) * 0.025, 0.9, C('#3b3e43'), { seg: 22 }); S(MAT.SHINGLE, F.TWOSIDED); m.cyl(0, 64, 0, 14.6, 8, C('#4a3c34'), { seg: 22, r2: 0.4 }); S(); m.tube([0, 41, 0], [0, 0, 0], 1.4, 1.4, C('#4a4e54'), { seg: 8 });
    }
  }
}

/* ---------------- işçi duruşları (e.act3: duruş, kök, süre, durum) ---------------- */
const FAB_POSE = (() => {
  const A = {}, B = {}, E = (u) => u * u * (3 - 2 * u), mix = (p, side, a, b, k, key) => { D3.reach(A, side, a, 'fab-' + key + 'a'); const i = side < 0 ? 4 : 6; if (!b) { p[i] = A[i].slice(); p[i + 1] = A[i + 1].slice(); return; } const q0 = A[i].slice(), q1 = A[i + 1].slice(); D3.reach(B, side, b, 'fab-' + key + 'b'); p[i] = q0.map((v, j) => lerp(v, B[i][j], k)); p[i + 1] = q1.map((v, j) => lerp(v, B[i + 1][j], k)); };
  /* vuruş: 0 kalkık, 1 inmiş */
  const strike = (u, h) => (u < 0.32 ? 1 - E(u / 0.32) : u < h - 0.13 ? 0 : u < h ? ((u - h + 0.13) / 0.13) ** 2 : 1);
  const beat = (e, w) => { const k = FabBeat.of(w, e.post ? e.post.i : 0); return [FabBeat.at(k, G.t), k.hit]; }, lean = (p, z, y = 0, head = -0.2) => { p[2] = [0, y, z]; p[3] = [0, -y * 0.5, head]; };
  return {
    /* tesisin görevlileri (js/factoryyard.js) */
    write(p) { const t = G.t * 3.1, k = 0.5 + 0.5 * Math.sin(t), l = 0.5 + 0.5 * Math.sin(G.t * 0.35); lean(p, -0.2, 0.05 * Math.sin(G.t * 0.3), -0.32); mix(p, 1, [7.4, 12.8, 1.4 - l * 2], [7.9, 13, 2.1 - l * 2], k, 'yaz' + Math.round(l * 6)); mix(p, -1, [7.2, 12.6, -2.6], null, 0, 'kagit'); },
    note(p) { const k = 0.5 + 0.5 * Math.sin(G.t * 2.6); lean(p, -0.05, 0.12 * Math.sin(G.t * 0.4), -0.3); mix(p, 1, [5.6, 17, 0.6], [6, 16.4, 1.3], k, 'not1'); mix(p, -1, [5.8, 15.4, -1], null, 0, 'not2'); },
    stir(p) { const a = G.t * 2.2; lean(p, -0.16, 0.06 * Math.sin(a), -0.34); mix(p, 1, [7.4, 16.4, 0.4], [8.6, 16.2, 2.2], 0.5 + 0.5 * Math.sin(a), 'kar1'); mix(p, -1, [6.8, 13.4, -3.4], null, 0, 'kar2'); },
    serve(p) { const u = (G.t * 0.42) % 1, k = u < 0.5 ? E(u * 2) : E(2 - u * 2); lean(p, -0.14 - 0.08 * k, 0.25 * (1 - k), -0.2); mix(p, 1, [5, 14.6, 4.6], [8.6, 14, 1], k, 'ser1'); mix(p, -1, [7, 13, -2.6], [8, 13.6, -1.4], k, 'ser2'); },
    eat(p) { const u = (G.t * 0.5 + (this.post ? this.post.i * 0.31 : 0)) % 1, k = u < 0.45 ? E(u / 0.45) : u < 0.6 ? 1 : E((1 - u) / 0.4); p[2] = [0, 0, -0.2 + 0.05 * k]; p[3] = [0, 0, -0.18]; mix(p, 1, [6.6, 13.4, 1.8], [3.6, 19.4, 0.6], k, 'ye1'); mix(p, -1, [6.6, 13.2, -2.4], null, 0, 'ye2'); },
    tool: { smith: 'hammer', stoke: 'shovel', engine: 'oilcan', pack: 'hammer' },
    smith(p) { const [u, h] = beat(this, 'smith'), s = strike(u, h); lean(p, -0.1 - 0.15 * s, 0.08 - 0.12 * s, -0.24); mix(p, 1, [3.2, 23.5, 5.2], [8.4, 12.4, 1.6], s, 'dov'); mix(p, -1, [7.4, 11.6, -2.6], null, 0, 'masa'); if (this.prop3) this.prop3.pit = lerp(1.7, -0.12, s); },
    pack(p) { const [u, h] = beat(this, 'pack'), s = strike(u, h); lean(p, -0.2, 0, -0.3); mix(p, 1, [7, 16.5, 2.8], [8, 13.6, 1.6], s, 'civi'); mix(p, -1, [7.6, 12.6, -2.2], null, 0, 'tut'); if (this.prop3) this.prop3.pit = lerp(0.95, -0.1, s); },
    hammer(p) { const [u, h] = beat(this, 'hammer'), s = u > h && u < h + 0.12 ? Math.sin((u - h) / 0.12 * Math.PI) : 0, k = 0.5 + 0.5 * Math.sin(u * Math.PI * 2); lean(p, -0.14 + 0.05 * s, 0, -0.18); mix(p, 1, [8.2, 13, 2], [8.8, 12.4, 1.2], k, 'masa1'); mix(p, -1, [8.4, 12.4, -1.8], [8.9, 13, -1.2], k, 'masa2'); },
    lathe(p) { const t = G.t * 0.7 + (this.post ? this.post.i : 0), k = 0.5 + 0.5 * Math.sin(t); lean(p, -0.17, 0.12 * Math.sin(t * 0.5), -0.3); mix(p, 1, [7.6, 13.4, 1.6], [8.4, 14.2, 4], k, 'torna1'); mix(p, -1, [7.4, 14.4, -4], [8, 13.6, -3], 0.5 + 0.5 * Math.sin(t * 1.7), 'torna2'); },
    bench(p) { const t = G.t * 1.5 + (this.post ? this.post.i * 2 : 0); lean(p, -0.2, 0.07 * Math.sin(t * 0.4), -0.34); mix(p, 1, [7.2, 12.8, 1], [8, 13.8, 3], 0.5 + 0.5 * Math.sin(t), 'bir1'); mix(p, -1, [7.6, 12.8, -1.2], [7.4, 13.4, -3.2], 0.5 + 0.5 * Math.sin(t * 0.63 + 1), 'bir2'); },
    engine(p) { const t = G.t * 0.8, k = 0.5 + 0.5 * Math.sin(t); lean(p, -0.1, 0.18 * Math.sin(t * 0.37), -0.05); mix(p, 1, [7.6, 15, 3], [8.4, 18, 1.4], E(k), 'yag'); p[4] = [-0.55, 0, 0.1]; p[5] = [0, 0, 1.25]; if (this.prop3) this.prop3.pit = lerp(0.25, -0.35, k); },
    stoke(p) {
      const [u, h] = beat(this, 'stoke'), th = u < h ? E(clamp((u - h + 0.2) / 0.2, 0, 1)) : 1 - E(clamp((u - h - 0.12) / 0.3, 0, 1)), dig = u > 0.7 ? Math.sin((u - 0.7) / 0.3 * Math.PI) : 0;   // ocağa savur, dön, doldur
      lean(p, -0.18 - 0.12 * dig, 0.5 * (1 - th) - 0.05, -0.2); mix(p, 1, [5.4, 11, 3.4], [8, 14.4, 2], th, 'kom1'); mix(p, -1, [8.2, 9.6, -0.4], [9.2, 15, -0.6], th, 'kom2'); if (this.prop3) { this.prop3.pit = lerp(-0.42, 0.12, th) - 0.12 * dig; this.prop3.yaw = 0.32; }
    },
  };
})();
