'use strict';
/* ==========================================================
   FRONTIER'S END — hikâyenin sinematikleri ("Geriye Kalan İsim")
   Film yönetmeni: js/film.js. Işık ayarları fragmanınkilerdir.
     acilis   Hollow Rock'tan kaçış (1876) → çiftliğin kapısı → oyuncunun başladığı yer (1890); kamera oyuncunun omzundan
              yükselip oyunun kamerası olur, kumanda oyuncuya geçer.
   Oyuncunun yazdığı ad hiçbir sahnede seslendirilmez; yalnız ekranda belirir.
   ========================================================== */
const FILM_LIGHT = {
  dawn: { skyTop: [0.24, 0.34, 0.56], skyHor: [0.98, 0.70, 0.46], glow: [0.62, 0.34, 0.12], cloud: 0.5, fogD: 2300, fogP: 1.5, mtn: [0.075, 1.3, 0], mtnCol: [0.40, 0.33, 0.44], motes: 0.3, thr: 1.1, bloom: 0.13, rays: 0.45, env: { sunCol: [1.0, 0.72, 0.46], sunK: 1.7, ambK: 0.19, sky: [0.66, 0.64, 0.86], ground: [0.82, 0.6, 0.46], nightMul: 1, night: false } },
  day: { skyTop: [0.20, 0.42, 0.70], skyHor: [0.80, 0.80, 0.72], glow: [0.36, 0.25, 0.12], cloud: 0.5, fogD: 2900, fogP: 1.6, mtn: [0.075, 1.3, 0], mtnCol: [0.40, 0.44, 0.54], thr: 1.1, bloom: 0.13, rays: 0.3, env: { sunCol: [1.0, 0.90, 0.72], sunK: 1.0, ambK: 0.23, sky: [0.80, 0.85, 0.98], ground: [0.9, 0.78, 0.6], nightMul: 1, night: false } },
  dusk: { skyTop: [0.17, 0.25, 0.46], skyHor: [0.96, 0.62, 0.38], glow: [0.62, 0.30, 0.10], cloud: 0.55, fogD: 2100, fogP: 1.45, mtn: [0.08, 1.3, 0], mtnCol: [0.36, 0.28, 0.38], motes: 0.25, thr: 1.1, bloom: 0.14, rays: 0.4, env: { sunCol: [1.0, 0.66, 0.40], sunK: 1.75, ambK: 0.24, sky: [0.54, 0.60, 0.86], ground: [0.74, 0.52, 0.38], nightMul: 1, night: false } },
  night: { skyTop: [0.03, 0.05, 0.115], skyHor: [0.10, 0.145, 0.25], glow: [0.06, 0.085, 0.14], cloud: 0.25, stars: 1, disc: 0, moon: 1, fogD: 1900, fogP: 1.4, mtn: [0.075, 1.3, 0], mtnCol: [0.05, 0.07, 0.13], thr: 0.9, bloom: 0.2, rays: 0, emis: 1.9, part: [0.42, 0.5, 0.7], contrast: 0.14, sh: [0.0, 0.004, 0.014], hi: [0.012, 0.004, -0.008], exposure: 1.15, env: { sunCol: [0.55, 0.68, 1.0], sunK: 0.9, ambK: 0.34, sky: [0.42, 0.55, 0.95], ground: [0.28, 0.3, 0.46], nightMul: 0.62, night: true } },
};
/* çiftçi çocuğunun başladığı yer: Miller Çiftliği'nin çiti; at çite bağlı (yalnız hikâyede) */
const FARM_START = { x: 22902, y: 21722, ang: 0.55, horse: [22912, 21694, 0.12] };
/* hikâyenin insanları: 1876'daki ve oyundaki hâlleri */
const STORY_CAST = {
  silas76: { sex: 'm', skin: '#c89a74', hair: '#33241a', hairStyle: 0, beard: 4, beardLen: 0.45, hat: 'wide', hatCol: '#2c241c', coat: '#3a332a', shirt: '#a89a80', pants: '#2a251f', eyes: '#4a5a5e', coatLen: 0.9 },
  silas: { sex: 'm', skin: '#c08f69', hair: '#a8a298', hairStyle: 0, beard: 4, beardLen: 0.75, hat: 'wide', hatCol: '#2c241c', coat: '#3f382e', shirt: '#9a8d74', pants: '#2a251f', eyes: '#4a5a5e', coatLen: 0.9 },
  reddick76: { sex: 'm', skin: '#c08a68', hair: '#4a3a2c', hairStyle: 0, beard: 6, beardLen: 0.8, hat: 'boss', hatCol: '#1c1814', coat: '#26272c', shirt: '#8a8272', pants: '#22211f', eyes: '#5a6a72', coatLen: 1 },
  reddick: { sex: 'm', skin: '#b98662', hair: '#c4beb2', hairStyle: 0, beard: 6, beardLen: 1, hat: 'boss', hatCol: '#1c1814', coat: '#2e2f35', shirt: '#a49a86', pants: '#26241f', eyes: '#5a6a72', coatLen: 0.6 },
  garrick: { sex: 'm', skin: '#dcb290', hair: '#a8a196', hairStyle: 6, beard: 6, beardLen: 0.8, hat: 'none', hatCol: '#1a1614', coat: '#23262e', shirt: '#e6e1d6', pants: '#22242a', eyes: '#5d6a74', coatLen: 0.8 },
  marsh: { sex: 'f', skin: '#e0b896', hair: '#5a4030', hairStyle: 2, beard: 0, hat: 'none', hatCol: '#3a2a1e', coat: '#4b5560', shirt: '#eae5da', pants: '#363b42', eyes: '#5a7a5a', coatLen: 1 },
  oakes: { sex: 'm', skin: '#dbb497', hair: '#e2ded4', hairStyle: 9, beard: 7, beardLen: 0.7, hat: 'none', hatCol: '#1a1614', coat: '#17171b', shirt: '#eeeade', pants: '#17171b', eyes: '#7a92a4', coatLen: 1 },
  reyes: { sex: 'm', skin: '#a8734c', hair: '#5f5850', hairStyle: 0, beard: 6, beardLen: 0.7, hat: 'straw', hatCol: '#c0a878', coat: '#6e4630', shirt: '#cfc3a6', pants: '#3c3226', eyes: '#3a2a1a', coatLen: 0 },
  edith: { sex: 'f', skin: '#e2bd9e', hair: '#b8b0a6', hairStyle: 6, beard: 0, hat: 'bonnet', hatCol: '#5a4a56', coat: '#54424f', shirt: '#e4dccf', pants: '#3a2f38', eyes: '#6a7a8a', coatLen: 1 },
  farmwife: { sex: 'f', skin: '#d8ab86', hair: '#7a5232', hairStyle: 2, beard: 0, hat: 'none', hatCol: '#d8c8a8', coat: '#5d4a44', shirt: '#d9cdb6', pants: '#4a3a34', eyes: '#5a7a4a', coatLen: 1 },
};
(() => {
  const L = FILM_LIGHT, V = Film.V, E = Film.ease, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  /* küçük çocuk: oyuncunun yüzünden (ten, saç, göz); sakalsız, şapkasız, yün battaniyeye sarılı */
  const childOf = (l, blanket) => ({ sex: l.sex, skin: l.skin, hair: l.hair, eyes: l.eyes, hairStyle: l.sex === 'f' ? 1 : 0, beard: 0, hat: 'none', hatCol: '#000000', coat: blanket ? '#8d7f6a' : '#7a6a56', shirt: '#cfc4ae', pants: '#4a4034', coatLen: 0, outfit: blanket ? 'poncho' : 'linen' });
  /* atın önünde oturan çocuk: kökü binicinin kökünden */
  const frontRider = (S, a, by) => { a.root = (root) => { const R = by.H.R; if (!R) return; const M = D3.M4, k = a.scale, m = M.mul(R, M.mul(M.translate(4.6, 9.6 - 9.6 * k + 0.4, 0), M.scale(k, k, k))); for (let i = 0; i < 16; i++) root[i] = m[i]; }; };
  const sub = (t, a, b) => E((t - a) / (b - a));

  Film.add('acilis', (S, o) => {
    const P = G.player, look = P.look, bg = G.background, K = Cinema.kit;
    S.enter = 'black'; S.exit = 'game'; S.fadeIn = 3.4; S.noCam = true;

    /* ---------------- 1. gece: kaya sırtının altındaki kuru dere ---------------- */
    S.at = [20860, 41420]; S.lod = [[20760, 41330], [20800, 41120], [21040, 41640]]; S.hour = 23.6;
    S.clearLine([20500, 41330], [21100, 41330], 26);
    const Y0 = 41330, X0 = 20620, RV = 27, STOP = 15.2, GO = 34.5;   // atlının yolu: durur, yeniden yürür
    const rideX = (t) => X0 + RV * (t < STOP ? t : t < GO ? STOP + (1 - Math.exp(-(t - STOP) * 2.2)) * 0.45 : STOP + 0.45 + (t - GO) - (1 - Math.exp(-(t - GO) * 1.2)) / 1.2);
    // nöbetçi: atlının durduğu yerden bakınca göğe değen sırt noktası
    const rx = rideX(STOP + 3), eyeZ = S.z(rx, Y0) + 40; let crest = [rx + 70, Y0 + 300], best = -1;
    for (let y = Y0 + 120; y < Y0 + 560; y += 8) { const e = (S.z(rx + 70, y) - eyeZ) / Math.hypot(70, y - Y0); if (e > best) { best = e; crest = [rx + 70, y]; } }
    const RX = crest[0], RY = crest[1]; S.clear(RX, RY, 60); S.clear(RX, RY - 60, 60);

    const silas = S.actor('S', STORY_CAST.silas76, X0, Y0, 0, { age: 38, horse: { col: '#2e2620', mane: '#120e0c' }, fn(a, t) { a.x = rideX(t); a.y = Y0 + Math.sin(a.x * 0.013) * 5; a.ang = Math.cos(a.x * 0.013) * 0.06; } });
    const kid = S.actor('C', childOf(look, true), X0, Y0, 0, { scale: 0.56, headK: 1.2, age: 20, fn(a) { a.x = silas.x + 0.01; a.y = silas.y + 0.01; a.ang = silas.ang; } });
    frontRider(S, kid, silas);
    const ridge = [RX, S.z(RX, RY) + 24, RY];
    silas.act.arms = 'reins';
    silas.act.look = (t) => t > STOP + 0.6 && t < GO - 1 ? ridge : [silas.x + 200, S.z(silas.x, silas.y) + 26, silas.y + 20];
    silas.act.reach = () => (kid.H.R ? [{ side: -1, w: 0.95, p: K.M4.pt(kid.H.R, [3.3, 13.4 + (S.t > 25 ? 0.8 : 0), -1.2]) }] : null);
    kid.act.base = (t) => { const p = K.P.sit(t, 3); p.t = {}; p[2] = [0, 0.1, -0.1]; return p; }; kid.act.arms = 'lap';
    kid.act.look = (t) => (t > STOP + 1.4 && t < GO ? ridge : t < 7 ? 0 : [silas.x + 60, S.z(silas.x, silas.y) + 30, silas.y - 90]); kid.act.lookK = 0.9;

    const up = (t) => (t < 21.2 ? 0 : t < 30.6 ? sub(t, 21.2, 23.0) : 1 - sub(t, 30.6, 33.4));   // tüfek kalkar, uzun bir an durur, yavaşça iner
    const red = S.actor('R', STORY_CAST.reddick76, RX, RY + 34, -Math.PI / 2, { age: 49, fn(a, t) { const k = sub(t, 15.4, 18.0); a.n.hide = t < 15.3; a.x = RX; a.y = RY + 34 - 34 * k; a.ang = -Math.PI / 2 - 0.25; } });
    const down = () => [silas.x, S.z(silas.x, silas.y) + 36, silas.y];
    red.act.look = () => down(); red.pitch = () => { const q = down(), r = [red.x, S.z(red.x, red.y) + 17, red.y]; return Math.atan2(q[1] - r[1], Math.hypot(q[0] - r[0], q[2] - r[2])); };
    S.rifle(red, up);

    const NL = Object.assign({}, L.night, { sun: [196, 24], sky2: [190, 17], mtn: [0.05, 2.1, 0], fogD: 1500, cloud: 0.32, sat: 0.70 });
    const hs = () => S.z(silas.x, silas.y);
    S.shot(10.6, (t, u) => ({ eye: S.pt(20700 + 34 * E(u), 40990, 15), at: [20745 + 60 * u, S.z(20760, Y0) + 40, Y0 + 40], fov: 34, look: { dof: 0, exposure: 1.2 } }), { look: NL });
    S.shot(6.2, (t, u) => ({ eye: [silas.x + 44 - 8 * u, hs() + 33, silas.y - 30], at: [silas.x + 3, hs() + 36.5, silas.y], fov: 27, look: { dof: 1.1, focus: 52 } }), { look: Object.assign({}, NL, { sky2: [214, 15] }) });
    S.shot(4.6, (t, u) => ({ eye: [silas.x - 26, hs() + 45, silas.y - 26], at: mix([RX, ridge[1] - 14, RY], ridge, E(u)), fov: 30 - 6 * E(u), look: { dof: 0.5, focus: 300 } }), { look: NL });
    S.shot(3.6, (t, u) => { const z = S.z(red.x, red.y); return { eye: [RX - 25, z + 21.4, RY - 27], at: [RX - 0.5, z + 21.2, RY - 2], fov: 24, look: { dof: 1.4, focus: 36 } }; }, { look: Object.assign({}, NL, { sun: [232, 22], sky2: [214, 14] }) });
    S.shot(5.0, (t, u) => ({ eye: [silas.x + 25 - 2 * u, hs() + 35.6, silas.y + 21 - 2 * u], at: [silas.x + 2.6, hs() + 36.0, silas.y + 0.2], fov: 23, look: { dof: 1.5, focus: 31 } }), { look: Object.assign({}, NL, { sun: [150, 26], sky2: [330, 13], mtn: [0.06, 2.6, 0] }) });
    S.shot(4.4, (t, u) => { const z = S.z(red.x, red.y); return { eye: [RX + 36, z + 20.5, RY - 9], at: [RX, z + 20.0, RY - 4], fov: 27, look: { dof: 1.2, focus: 37 } }; }, { look: Object.assign({}, NL, { sky2: [262, 12], sun: [250, 20] }) });
    S.shot(6.4, (t, u) => { const z = S.z(red.x, red.y); return { eye: [RX + 24, z + 27 + 3 * u, RY + 44], at: [silas.x + 30, hs() + 20, silas.y], fov: 40, look: { dof: 0.35, focus: 60 } }; }, { look: Object.assign({}, NL, { sun: [16, 22], sky2: [20, 14] }) });

    /* ---------------- 2. şafak: ovadaki çiftlik ---------------- */
    const T2 = S.dur, FX = 22935, FARM = S.place([22980, 21710], [[22915, 21710], [23000, 21640], [22850, 21760]]);
    const DAWN = Object.assign({}, L.dawn, { sun: [112, 5.5], cloud: 0.45, fogD: 1500, fogP: 1.3, mtn: [0.045, 1.9, 0], sat: 0.93 });
    const door = [23001, 21645], step = [23006, 21643];
    const mareAt = FARM_START.horse.slice(0, 2), mareAng = FARM_START.horse[2], YOUNG = { col: '#7a4f2f', mane: '#1d1410', blaze: true, blanket: '#6a4a2a' };
    const mare = S.horse(YOUNG, mareAt[0], mareAt[1], mareAng);
    // yular: atın başından çitin direğine
    S.mesh((m, D) => { const z = S.z(FX, 21690), c = D.C('#6e5638'), a = [FX - 5.5, z + 22.5, 21696], b = [FX, z + 11.5, 21703]; m.set({ bone: 0, mat: D.MAT.SOLID, flags: 0, wind: 0 }); const q = [(a[0] + b[0]) / 2 - 0.5, z + 13.6, (a[2] + b[2]) / 2]; m.tube(a, q, 0.16, 0.16, c, { seg: 5 }); m.tube(q, b, 0.16, 0.16, c, { seg: 5 }); });

    const sil2 = S.actor('S2', STORY_CAST.silas76, step[0] - 14, step[1] + 6, 0, { age: 38 });
    const kid2 = S.actor('C2', childOf(look, true), step[0], step[1], Math.PI / 2, { scale: 0.56, headK: 1.2, age: 20 });
    const wife = S.actor('W', STORY_CAST.farmwife, door[0], door[1] - 6, Math.PI / 2, { age: 34 });
    const WALK = T2 + 23.5, KID0 = [FARM_START.x, FARM_START.y];   // Silas uzaklaşır; çocuk çitin yanında, kısrağın omzu hizasında
    sil2.fn = (a, t) => {
      if (t < T2 + 7) { a.x = FX - 14; a.y = 21712; a.ang = -0.45; }                       // yuları bağlar
      else if (t < WALK) { a.x = step[0] - 17; a.y = step[1] + 5; a.ang = -0.08; }                // kapının önünde, eğilmiş
      else { const s = (t - WALK) * 27; const p = [[22930, 21738], [22990, 21800], [23110, 21856], [23500, 21862]]; let d = s, i = 0; for (; i < p.length - 1; i++) { const q = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]); if (d < q || i === p.length - 2) { const k = d / q; a.x = p[i][0] + (p[i + 1][0] - p[i][0]) * k; a.y = p[i][1] + (p[i + 1][1] - p[i][1]) * k; a.ang = Math.atan2(p[i + 1][1] - p[i][1], p[i + 1][0] - p[i][0]); break; } d -= q; } }
    };
    kid2.fn = (a, t) => { if (t < WALK) { a.x = step[0]; a.y = step[1]; a.ang = Math.PI / 2; } else { a.x = KID0[0]; a.y = KID0[1]; a.ang = FARM_START.ang; } };
    wife.fn = (a, t) => { const k = sub(t, T2 + 8.6, T2 + 11.2); a.x = door[0] + 12 * k; a.y = door[1] - 9 + 8 * k; a.ang = Math.PI / 2 + 0.5 * k; };
    const tie = () => S.t < T2 + 7;
    sil2.act.reach = () => (tie() ? [{ side: 1, w: 0.9, p: S.pt(FX - 1.5, 21704.5, 12 + Math.sin(S.t * 3.1) * 0.7) }, { side: -1, w: 0.9, p: S.pt(FX - 2, 21701.5, 12.4 + Math.cos(S.t * 2.7) * 0.8) }] : null);
    sil2.act.look = (t) => (tie() ? S.pt(FX, 21703, 9) : t < WALK ? wife.head : null);
    sil2.act.pose = (p, t) => { if (!tie() && t < WALK) { const k = sub(t, T2 + 11.4, T2 + 13) * (1 - sub(t, T2 + 20.6, T2 + 22)); p[2] = [p[2] ? p[2][0] : 0, p[2] ? p[2][1] : 0, (p[2] ? p[2][2] : 0) - 0.30 * k]; } };
    kid2.act.look = (t) => (t < T2 + 9 ? mare.x && [mare.x, S.z(mare.x, mare.y) + 26, mare.y] : t < WALK ? sil2.head : [sil2.x, S.z(sil2.x, sil2.y) + 22, sil2.y]);
    wife.act.look = (t) => (t < T2 + 14 ? kid2.head : t < T2 + 19.6 ? sil2.head : kid2.head);
    // kadının dudakları bir ismi tekrar eder: ses duyulmaz
    wife.act.pose = (p, t) => { const u = t - (T2 + 17.2); if (u > 0 && u < 1.5) { const w = Math.max(0, Math.sin(u / 1.5 * Math.PI * 2.5)) * 0.62 * (u < 0.3 ? u / 0.3 : 1); p.s[12] = [1, 1 + w * 4.8, 1 - 0.09 * w]; p.t[16] = [0.017 * w, 0.058 * w, 0]; p.t[17] = [0.035 * w, -0.146 * w, 0]; } };

    const Z = (x, y, h) => S.z(x, y) + h;
    S.shot(7.4, (t, u) => ({ eye: S.pt(22842 + 10 * E(u), 21748 - 8 * E(u), 19), at: [22950, Z(22950, 21690, 17), 21684], fov: 33, look: { dof: 0.45, focus: 95 } }), { look: DAWN, place: FARM, hour: 5.9, cut: 'dip', dipD: 1.3 });
    S.shot(6.4, (t, u) => ({ eye: S.pt(22958 - 4 * u, 21700, 15), at: [23000, Z(23000, 21642, 15), 21642], fov: 30, look: { dof: 0.6, focus: 72 } }), { look: Object.assign({}, DAWN, { sun: [150, 9] }) });
    S.shot(4.4, (t, u) => { const h = wife.head; return { eye: [h[0] - 15 + u, h[1] - 0.8, h[2] + 25], at: [h[0] + 0.4, h[1] - 0.6, h[2]], fov: 21 - u, look: { dof: 1.4, focus: 29 } }; }, { look: Object.assign({}, DAWN, { sun: [168, 14] }) });
    S.shot(5.3, (t, u) => ({ eye: S.pt(23034, 21690 - 4 * u, 12), at: [22999, Z(23000, 21642, 13), 21643], fov: 31, look: { dof: 0.7, focus: 60 } }), { look: Object.assign({}, DAWN, { sun: [168, 12] }) });
    // çocuk çitin yanında, giden adama bakar
    S.clear(22858, 21712, 34);
    const EYE = [22846, 21716], AT = [22930, 21738], backCam = (h, k = 0) => ({ eye: [EYE[0] - 6 * k, Z(EYE[0], EYE[1], h + 2 * k), EYE[1] - 3 * k], at: [AT[0], Z(AT[0], AT[1], h - 3), AT[1]], fov: 38, look: { dof: 0.35, focus: 58 } });
    S.shot(9.4, (t, u) => backCam(17, u), { look: DAWN });

    /* ---------------- 3. on dört yıl sonra ---------------- */
    const T3 = S.dur, farm = bg === 'farm' && o.start !== false;
    if (farm) {
      D3.state.yaw = Math.atan2(EYE[0] - AT[0], EYE[1] - AT[1]);   // oyunun kamerası bu yöne bakarak başlar: süzülürken dönmez
      const me = S.actor('P', look, P.x, P.y, P.ang, { age: 18 }), old = G.horse ? S.horse(G.horse.look, mareAt[0], mareAt[1], mareAng) : null; if (old) old.breed = 'nag';
      S.tick = (t) => { const on = t >= T3; kid2.n.hide = sil2.n.hide = wife.n.hide = on; mare.hide = on; me.n.hide = !on; if (old) old.hide = !on; };
      me.act.look = (t) => (t < T3 + 3.4 ? S.pt(AT[0] + 260, AT[1] + 160, 24) : t < T3 + 6.4 ? [mareAt[0] + 14, S.z(...mareAt) + 27, mareAt[1]] : S.pt(AT[0] + 260, AT[1] + 160, 24));
      const MORN = Object.assign({}, L.dawn, { sun: [104, 13], cloud: 0.5, fogD: 2400, mtn: [0.045, 1.9, 0], sat: 0.95 });
      S.shot(6.8, (t, u) => backCam(19, 1 + u * 0.4), { look: MORN, hour: 6.9, cut: 'cross', crossD: 2.6 });
      S.shot(4.6, (t, u) => S.glide(backCam(19, 1.4), S.gameCam(), u), { look: MORN });
    } else {
      const HERE = S.place([P.x, P.y], [[P.x, P.y]]), yaw = D3.state.yaw, f = [-Math.sin(yaw), -Math.cos(yaw)];
      const me = S.actor('P', look, P.x, P.y, P.ang, { age: 18 });
      S.tick = (t) => { const on = t >= T3; kid2.n.hide = sil2.n.hide = wife.n.hide = on; mare.hide = on; me.n.hide = !on; };
      const cam = (k) => ({ eye: [P.x - f[0] * (52 - 8 * k) + f[1] * 16, S.z(P.x, P.y) + 24, P.y - f[1] * (52 - 8 * k) - f[0] * 16], at: [P.x + f[0] * 40, S.z(P.x, P.y) + 21, P.y + f[1] * 40], fov: 36, look: { dof: 0.5, focus: 52 } });
      const LK = Object.assign({}, L.day, { fogD: 2200 });
      S.shot(6.8, (t, u) => cam(E(u)), { look: LK, place: HERE, hour: G.hour, cut: 'dip', dipD: 1.0 });
      S.shot(4.6, (t, u) => S.glide(cam(1), S.gameCam(), u), { look: LK });
    }

    /* ---------------- söz, yazı, ses ---------------- */
    const vo = (at, text) => S.line(at, null, text, { dir: {} });
    vo(5.2, Tr('Bu topraklar kimseye söz vermez.'));
    vo(T2 + 19.4, Tr('Bazen bir at verir. Bazen bir isim.'));
    vo(T3 + 2.4, Tr('Gerisini sen kurarsın.'));
    S.card(T2 + 24.6, 5.2, escapeHtml(P.name));
    S.amb = { wind: 0.16, crickets: 0.12 };
    S.ambAt = (t) => (t < T2 - 0.6 ? { wind: 0.17 + (t > STOP && t < GO ? 0.05 : 0), crickets: t > STOP && t < GO ? 0.05 : 0.12 } : { wind: 0.08, crickets: 0.015, meadow: 0.07 + 0.05 * sub(t, T2, T3) });
    // nal sesi: atlının gittiği yola göre; dere yatağının taşında
    let hoof = 0; const tick0 = S.tick;
    S.tick = (t, dt) => { if (tick0) tick0.call(S, t, dt); if (t < T2 - 0.5) { hoof += Math.abs(rideX(t) - rideX(t - dt)); if (hoof > 7) { hoof = 0; const c = S.shots[S.si]; Audio_.cineSfx('hoof_stone', { vol: [0.45, 0.8, 0.5, 0.2, 0.5, 0.2, 0.3][S.si] || 0.3, rev: 0.7 }); } } };
    S.cue(3.2, 'coyote_howl', { vol: 0.35, rev: 1 }); S.cue(STOP + 0.2, 'horse_neigh', { vol: 0.12, rate: 0.92 }); S.cue(17.2, 'step_stone', { vol: 0.5, rev: 0.9 }); S.cue(18.1, 'step_stone', { vol: 0.4, rev: 0.9 });
    S.cue(21.6, 'reload_repeater', { vol: 0.5, rev: 0.5 }); S.cue(27.4, 'owl', { vol: 0.3, rev: 1 });
    S.cue(T2 + 0.8, 'bird', { vol: 0.5 }); S.cue(T2 + 2.0, 'rope', { vol: 0.35 }); S.cue(T2 + 4.1, 'bird', { vol: 0.4 }); S.cue(T2 + 8.7, 'door_open', { vol: 0.6 }); S.cue(T2 + 13.6, 'bird', { vol: 0.35 }); S.cue(T2 + 18.4, 'hawk', { vol: 0.18 }); S.cue(T3 + 1.2, 'bird', { vol: 0.5 }); S.cue(T3 + 4.0, 'horse_neigh', { vol: 0.16 });
    S.music = { start: 0, at: T2 + 21.6, from: 0, vol: 0.9, fade: 5 };
  });
  /* hikâyesiz başlangıç: başladığın yer ve kameranın oyuna inişi */
  Film.add('varis', (S) => {
    const P = G.player, town = G.world.towns.find(t => t.id === (BACKGROUNDS.find(b => b.id === G.background) || {}).town);
    S.enter = 'black'; S.exit = 'game'; S.fadeIn = 2.2; S.noCam = true; S.at = [P.x, P.y]; S.hour = G.hour;
    const yaw = D3.state.yaw, f = [-Math.sin(yaw), -Math.cos(yaw)], me = S.actor('P', P.look, P.x, P.y, P.ang, { age: 18 }), LK = Object.assign({}, FILM_LIGHT.day, { fogD: 2200 });
    if (G.horse) S.horse(G.horse.look, G.horse.x, G.horse.y, G.horse.ang);
    const cam = (k) => ({ eye: [P.x - f[0] * (62 - 14 * k) + f[1] * (22 - 8 * k), S.z(P.x, P.y) + 30 - 5 * k, P.y - f[1] * (62 - 14 * k) - f[0] * (22 - 8 * k)], at: [P.x + f[0] * 40, S.z(P.x, P.y) + 21, P.y + f[1] * 40], fov: 38, look: { dof: 0.4, focus: 56 } });
    S.shot(5.4, (t, u) => cam(E(u)), { look: LK }); S.shot(4.2, (t, u) => S.glide(cam(1), S.gameCam(), u), { look: LK });
    if (town) S.card(1.2, 3.8, `<small>${Tr`Amerika, ${START_YEAR}`}</small>${escapeHtml(town.n)}`, 'place');
    S.amb = { wind: 0.10, crowd: 0.05, meadow: 0.05 }; S.cue(1, 'bird', { vol: 0.5 }); S.cue(3.4, 'bird', { vol: 0.4 }); S.music = { start: 0, at: 0.6, from: 0, vol: 0.8, fade: 3 };
  });
})();
