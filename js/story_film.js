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
/* oyuncunun başladığı yer: büyüdüğü çiftliğin (Miller) çiti; at çite bağlı */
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
  /* oyuncunun dört yaşındaki hâli: yüzü oyuncunun teni, saçı ve gözüyle; battaniyeye sarılı (wrap 1: at sırtında, 2: ayakta) */
  const childOf = (l, wrap) => ({ sex: l.sex, skin: l.skin, hair: l.hair, eyes: l.eyes, hairStyle: 0, beard: 0, hat: 'none', hatCol: '#000000', coat: '#8d7f6a', shirt: '#d9d0bc', pants: '#4a4034', coatLen: 0, kid: 1, wrap });
  const KID = { scale: 0.56, headK: 1.18, headY: -0.75, age: 20 };
  /* atın önünde oturan çocuk: kökü binicinin kökünden; sırtı onun göğsünde */
  const frontRider = (S, a, by) => { a.root = (root) => { const R = by.H.R; if (!R) return; const M = D3.M4, k = a.scale, m = M.mul(R, M.mul(M.translate(5.9, 9.6 - 9.6 * k - 1.1, 0), M.scale(k, k, k))); for (let i = 0; i < 16; i++) root[i] = m[i]; }; };
  const sub = (t, a, b) => E((t - a) / (b - a));
  /* bir yol boyunca (köşe noktaları) d kadar gidince: [x, y, yön]; köşelerde yön yumuşar */
  const along = (p, d) => { let i = 0, q = 0; for (; i < p.length - 1; i++) { q = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]); if (d < q || i === p.length - 2) break; d -= q; } const k = d / q, A = (j) => Math.atan2(p[j + 1][1] - p[j][1], p[j + 1][0] - p[j][0]); let a = A(i); if (i < p.length - 2 && q - d < 16) a += (A(i + 1) - a) * 0.5 * (1 - (q - d) / 16); if (i > 0 && d < 16) a += (A(i - 1) - a) * 0.5 * (1 - d / 16); return [p[i][0] + (p[i + 1][0] - p[i][0]) * k, p[i][1] + (p[i + 1][1] - p[i][1]) * k, a]; };

  Film.add('acilis', (S, o) => {
    const P = G.player, look = P.look, bg = G.background, K = Cinema.kit, M4 = D3.M4;
    S.enter = 'black'; S.exit = 'game'; S.fadeIn = 3.4; S.noCam = true;
    // altyazıda konuşanlar: adları henüz bilinmiyor
    const N = { C: Tr('Çocuk'), A: Tr('Atlı'), K: Tr('Komutan'), X: Tr('Asker'), W: Tr('Çiftçi Kadın') };
    const YOUNG = { col: '#7a4f2f', mane: '#1d1410', blaze: true, blanket: '#6a4a2a' };   // çocuğu getiren kısrak: çiftlikte kalan da odur

    /* ================ 1. gece: kaya sırtının altındaki kuru dere ================ */
    S.at = [20860, 41420]; S.lod = [[20760, 41330], [20800, 41120], [21040, 41640]]; S.hour = 23.6;
    S.clearLine([20440, 41330], [21240, 41330], 30);
    const Y0 = 41330, XS = 21030;   // atlının durduğu yer
    // nöbetçi: atlının durduğu yerden bakınca göğe değen sırt noktası
    const rx = XS + 12, eyeZ = S.z(rx, Y0) + 40; let crest = [rx + 70, Y0 + 300], best = -1;
    for (let y = Y0 + 120; y < Y0 + 560; y += 8) { const e = (S.z(rx + 70, y) - eyeZ) / Math.hypot(70, y - Y0); if (e > best) { best = e; crest = [rx + 70, y]; } }
    const RX = crest[0], RY = crest[1]; S.clear(RX, RY, 60); S.clear(RX, RY - 60, 60);
    const ridge = [RX, S.z(RX, RY) + 24, RY];
    // ilk çekimin görüş alanında atlıyı kapatan kaktüs olmasın (öbürleri yerinde kalır)
    for (let y = 40990; y < Y0 - 20; y += 16) { const k = (y - 40960) / (Y0 - 40960); for (let x = 20660 - 130 * k; x < 20710 + 250 * k; x += 16) if ([O.SAGUARO, O.CACTUS, O.DEAD].includes(G.world.obj[(y >> 4) * WW + (x >> 4)])) S.obj(x, y, 0, 0); }

    const silas = S.actor('S', STORY_CAST.silas76, 20560, Y0, 0, { age: 38, horse: YOUNG });
    const kid = S.actor('C', childOf(look, 1), 20560, Y0, 0, KID); frontRider(S, kid, silas);
    const red = S.actor('R', STORY_CAST.reddick76, RX, RY, -Math.PI / 2, { age: 49 });
    const hs = () => S.z(silas.x, silas.y), hk = (dx, dy, dz) => { const h = kid.head; return [h[0] + dx, h[1] + dz, h[2] + dy]; }, hr = (dx, dy, dz) => { const h = silas.head; return [h[0] + dx, h[1] + dz, h[2] + dy]; };
    /* atlı: dere yatağı boyunca; x yerine göre hafifçe kıvrılır */
    const ride = (a, x) => { a.x = x; a.y = Y0 + Math.sin(x * 0.013) * 5; a.ang = Math.cos(x * 0.013) * 0.06; };
    const from = (x0, v) => (a, u) => ride(a, x0 + v * u);
    const sit = (t) => { const p = K.P.sit(t, 3); p.t = {}; p[2] = [0, 0.1, 0.02]; p[3] = [0, 0, 0.02]; return p; };
    const hug = () => (kid.H.R ? [{ side: -1, w: 0.95, p: K.M4.pt(kid.H.R, [3.5, 13.2, -1.4]) }] : null);   // sol kolu çocuğun üstünde, sağ eli dizginde
    const ahead = (dy = 0, dz = 24) => () => [silas.x + 220, hs() + dz, silas.y + dy];
    const S1 = (at, look, more) => Object.assign({ at, look, arms: 'reins', reach: hug, gest: 0 }, more), C1 = (look, more) => Object.assign({ at: (a) => { a.x = silas.x + 0.01; a.y = silas.y + 0.01; a.ang = silas.ang; }, look, base: sit, gest: 0 }, more);

    const NL = Object.assign({}, L.night, { sun: [196, 22], sky2: [190, 17], mtn: [0.05, 2.1, 0], fogD: 1500, cloud: 0.32, sat: 0.70 });
    const NK = Object.assign({}, NL, { sun: [66, 15], sky2: [232, 15] });   // yakın planların ay ışığı: yüzün önünden, siperliğin altına girer
    const C = 'C', A = 'S';
    // 1. geniş: iki kişi, bir at, koca bir gece
    S.shot(9.8, (t, u) => ({ eye: S.pt(20660 + 34 * E(u), 40990, 15), at: [20700 + 60 * u, S.z(20760, Y0) + 40, Y0 + 40], fov: 34, look: { dof: 0, exposure: 1.2 } }), {
      look: NL, hoof: 0.42, block: { S: S1(from(20560, 27), ahead()), C: C1(ahead()) }, cards: [[1.8, 4.0, `<small>${Tr('Temmuz')}</small>1876`, 'place']], cues: [[3.0, 'coyote_howl', { vol: 0.32, rev: 1 }]],
      say: [[5.0, null, Tr('Bu topraklar kimseye söz vermez.')]], tail: 1.2 });
    // 2. ikisi önden: çocuk sorar, atlı kısa keser
    const nod = (t) => sub(t, 0, 1);
    S.shot(6.5, (t, u) => ({ eye: [silas.x + 42 - 5 * u, hs() + 34, silas.y - 22], at: [silas.x + 4, hs() + 34.6, silas.y - 0.4], fov: 25, look: { dof: 1.0, focus: 47 } }), {
      look: NK, hoof: 0.5, block: { S: S1(from(20720, 22), () => mix(ahead(-30)(), kid.head, 0)), C: C1(() => mix(ahead(-40, 34)(), hr(8, -3, 0), 0.0)) },
      say: [[0.7, C, Tr('Sabaha varır mıyız?'), { name: N.C }], [0.8, A, Tr('Bilmem. Gidiyoruz işte.'), { name: N.A }], [1.1, C, Tr('Annem de gelecek mi?'), { name: N.C }]], tail: 1.0 });
    // 3. atlının yüzü: cevabı yok, başka bir şey söyler
    S.shot(5.5, (t, u) => ({ eye: [silas.x + 25 - 2 * u, hs() + 35.4, silas.y - 17], at: [silas.x + 2.8, hs() + 35.9, silas.y - 0.2], fov: 25, look: { dof: 1.5, focus: 30 } }), {
      look: NK, hoof: 0.42, block: { S: S1(from(20862, 22), () => mix(mix(ahead(-60, 26)(), [silas.x + 60, hs() + 70, silas.y - 50], sub(S.u, 1.2, 2.0) * (1 - sub(S.u, 3.0, 3.8))), hk(14, -8, 0), 0.62 * sub(S.u, 3.6, 4.4))), C: C1(() => hr(0, -1, 0)) },
      say: [[1.5, A, Tr('Yıldızları say sen.'), { name: N.A }], [0.45, C, Tr('Kaça kadar?'), { name: N.C }], [0.5, A, Tr('Şaşırana kadar. Şaşırınca baştan başla.'), { name: N.A }]], tail: 0.5 });
    // 4. çocuk sayar; at durur, sayı yarıda kalır
    const stopAt = (c) => c.say[0].t + c.say[0].vd - 0.35 - c.t0, STAR = () => [silas.x + 130, hs() + 150, silas.y - 70];
    const s4 = S.shot(6, (t, u) => ({ eye: hk(14.5, -15, 1.2), at: hk(0.4, 0, 0.3), fov: 25, look: { dof: 1.5, focus: 21 } }), {
      look: NK, hoof: 0.42, block: { S: S1((a, u) => { const q = u - stopAt(s4); ride(a, XS + 22 * (q < 0 ? q : (1 - Math.exp(-q * 2.2)) / 2.2)); }, ahead(40)), C: C1(() => mix(STAR(), [silas.x + 90, hs() + 30, silas.y + 60], sub(S.u, stopAt(s4) + 0.35, stopAt(s4) + 0.95)), { browAdd: 0.05 }) },
      say: [[0.8, C, Tr('Bir... iki... üç... dört...'), { name: N.C, dir: { g: 'still', l: 'front' } }], [0.9, C, Tr('Niye durduk?'), { name: N.C }], [0.45, A, Tr('Kıpırdama.'), { name: N.A }]], tail: 0.25,
      cues: [[(c) => stopAt(c) - 0.1, 'step_stone', { vol: 0.5, rev: 0.9 }], [(c) => stopAt(c) + 0.5, 'horse_neigh', { vol: 0.12, rate: 0.92 }], [(c) => stopAt(c) + 0.8, 'step_stone', { vol: 0.4, rev: 0.9 }]] });
    // 5. sırtta bir karartı
    const halt = (a) => ride(a, XS + 10), HOLD = () => ridge;
    S.shot(4.4, (t, u) => ({ eye: [silas.x - 21, hs() + 42.5, silas.y - 33], at: mix([RX + 6, ridge[1] - 16, RY], [RX + 6, ridge[1] - 4, RY], E(u)), fov: 25 - 3 * E(u), look: { dof: 0.5, focus: 300 } }), {
      look: NL, block: { S: S1(halt, HOLD), C: C1(HOLD), R: { at: (a, u) => { a.x = RX; a.y = RY + 34 - 34 * sub(u, 0.1, 3.0); a.ang = -Math.PI / 2 - 0.25; }, look: () => down() } },
      say: [[1.0, 'X', Tr('Komutanım! Derede biri mi var?'), { name: N.X, vol: 0.8 }]], tail: 0.9 });
    // 6. tüfeğin ucundaki adam: göğsünde çapraz taşıdığı tüfeği omzuna kaldırır, gövdesi yana döner
    const down = () => [silas.x, hs() + 36, silas.y], rz = () => S.z(RX, RY);
    red.aimAt = down;
    const R1 = (up, more) => Object.assign({ at: (a, u) => { a.x = RX; a.y = RY; a.ang = S.blade(Math.atan2(silas.y - RY, silas.x - RX), up(u)); }, look: down, up }, more);
    S.shot(3.8, (t, u) => ({ eye: [RX - 25, rz() + 21.4, RY - 27], at: [RX - 0.5, rz() + 21.2, RY - 2], fov: 24, look: { dof: 1.4, focus: 36 } }), {
      look: Object.assign({}, NL, { sun: [250, 18], sky2: [214, 14] }), block: { S: S1(halt, HOLD), C: C1(HOLD), R: R1((u) => sub(u, 1.0, 2.7)) }, cues: [[1.3, 'reload_repeater', { vol: 0.5, rev: 0.5 }]] });
    // 7. aşağıda, nefes alınmayan yerde
    S.shot(4.5, (t, u) => ({ eye: [silas.x + 27 - 2 * u, hs() + 34.8, silas.y + 23 - 2 * u], at: [silas.x + 3.8, hs() + 35.2, silas.y + 0.3], fov: 26, look: { dof: 1.4, focus: 33 } }), {
      look: Object.assign({}, NL, { sun: [142, 17], sky2: [330, 13], mtn: [0.06, 2.6, 0] }), block: { S: S1(halt, HOLD), C: C1(() => mix(HOLD(), hr(0, 2, 0), sub(S.u, 0.3, 0.9) * (1 - sub(S.u, 3.6, 4.4))), { browAdd: 0.08 }) },
      say: [[0.9, C, Tr('Bize kızdı mı?'), { name: N.C, vol: 0.85 }], [0.75, A, Tr('Yok. Korkuyor.'), { name: N.A, vol: 0.9 }]], tail: 0.9 });
    // 8. nişan; uzun bir an; iner
    const s8 = S.shot(6, (t, u) => ({ eye: [RX + 36, rz() + 20.5, RY - 9], at: [RX, rz() + 20.0, RY - 4], fov: 27 - 2 * E(u), look: { dof: 1.2, focus: 37 } }), {
      look: Object.assign({}, NL, { sky2: [262, 12], sun: [70, 18] }), block: { S: S1(halt, HOLD), C: C1(HOLD), R: R1((u) => 1 - sub(u, 2.4, 4.6), { blink: 0, look: () => mix(down(), [RX + 46, rz() + 21, RY - 44], sub(S.u, 4.4, 5.1)) }) },
      say: [[4.7, 'R', Tr('Yok bir şey. Çakal.'), { name: N.K, dir: { g: 'still', l: 'front' } }]], tail: 0.8, cues: [[1.4, 'owl', { vol: 0.3, rev: 1 }]] });
    // 9. adamın omzundan: atlı yeniden yürür, ses karanlığa karışır
    S.shot(6.8, (t, u) => ({ eye: [RX + 24, rz() + 27 + 3 * u, RY + 44], at: [XS + 40, hs() + 20, Y0], fov: 40, look: { dof: 0.35, focus: 60 } }), {
      look: Object.assign({}, NL, { sun: [16, 22], sky2: [20, 14] }), hoof: 0.24, block: { S: S1((a, u) => ride(a, XS + 10 + (u < 0.9 ? 0 : 24 * (u - 0.9 - (1 - Math.exp(-(u - 0.9) * 1.2)) / 1.2))), ahead()), C: C1(ahead()), R: R1(() => 0, { look: () => [silas.x, hs() + 30, silas.y] }) },
      say: [[2.0, C, Tr('Kaçta kalmıştım?'), { name: N.C, vol: 0.85 }], [0.6, A, Tr('Baştan başla.'), { name: N.A, vol: 0.85 }]], tail: 1.5 });
    S.rifle(red, () => (S.cur.block.R && S.cur.block.R.up ? S.cur.block.R.up(S.u) : 0));

    /* ================ 2. şafak: ovadaki çiftlik ================ */
    const FX = 22935, FARM = S.place([22980, 21710], [[22915, 21710], [23000, 21640], [22850, 21760]]);
    const DAWN = Object.assign({}, L.dawn, { sun: [112, 5.5], cloud: 0.45, fogD: 1500, fogP: 1.3, mtn: [0.045, 1.9, 0], sat: 0.93 }), day = (az, el, more) => Object.assign({}, DAWN, { sun: [az, el] }, more);
    const door = [23001, 21645], mareAt = FARM_START.horse.slice(0, 2), mareAng = FARM_START.horse[2], KID0 = [FARM_START.x, FARM_START.y];
    S.clearLine([22770, 21676], [22900, 21692], 22); S.clear(22858, 21712, 34); S.clear(22890, 21730, 30); S.clearLine([22862, 21790], [22905, 21712], 22); S.clearLine([22960, 21672], [23016, 21672], 12);
    const mare = S.horse(YOUNG, mareAt[0], mareAt[1], mareAng, 'M'), tied = { at: [mareAt[0], mareAt[1], mareAng] };
    // yular: atın başından çitin direğine (kısrak bağlandıktan sonra)
    S.mesh((m, D) => { const z = S.z(FX, 21690), c = D.C('#6e5638'), a = [FX - 5.5, z + 22.5, 21696], b = [FX, z + 11.5, 21703]; m.set({ bone: 0, mat: D.MAT.SOLID, flags: 0, wind: 0 }); const q = [(a[0] + b[0]) / 2 - 0.5, z + 13.6, (a[2] + b[2]) / 2]; m.tube(a, q, 0.16, 0.16, c, { seg: 5 }); m.tube(q, b, 0.16, 0.16, c, { seg: 5 }); });

    const sil2 = S.actor('S2', STORY_CAST.silas76, door[0] - 5, door[1] + 24, -Math.PI / 2, { age: 38 });
    const kid2 = S.actor('C2', childOf(look, 2), door[0] + 6, door[1] + 24, -Math.PI / 2, KID);
    const wife = S.actor('W', STORY_CAST.farmwife, door[0], door[1], Math.PI / 2, { age: 34 });
    const B = 'S2', CH = 'C2', W = 'W', Z = (x, y, h) => S.z(x, y) + h;
    const SD = [door[0] + 6, door[1] + 25], CD = [door[0] - 7, door[1] + 23], WD = [door[0] + 1, door[1] + 7];   // kapının önünde: atlı, çocuk, kadın
    const wat = (look, more) => Object.assign({ at: [WD[0], WD[1], Math.PI / 2 + 0.1], look, other: sil2 }, more), sat = (look, more) => Object.assign({ at: [SD[0], SD[1], -Math.PI / 2 - 0.2], look, other: wife, gest: 0.5 }, more), cat = (look, more) => Object.assign({ at: [CD[0], CD[1], -Math.PI / 2 + 0.25], look, gest: 0 }, more);
    const hd = (a, dx, dy, dz) => { const h = a.head; return [h[0] + dx, h[1] + dz, h[2] + dy]; };

    // 10. varış: at çitin önünde durur, kapı açılır
    const VX = 24, D0 = 132;   // geliş hızı ve yolu; son adımlarda yavaşlar
    const come = (u) => { const T = 4.4, s = VX * Math.min(u, T) + (u > T ? VX * (1 - Math.exp(-(u - T) * 1.5)) / 1.5 : 0); return Math.max(0, D0 - s); };
    S.shot(8.2, (t, u) => ({ eye: S.pt(22862 + 8 * E(u), 21790 - 6 * E(u), 22), at: [22928, Z(22905, 21690, 21), 21682], fov: 35, look: { dof: 0.4, focus: 100 } }), {
      look: DAWN, place: FARM, hour: 5.9, cut: 'dip', dipD: 1.3, hoof: 0.4,
      block: { S: S1((a, u) => { const d = come(u); a.x = mareAt[0] - Math.cos(mareAng) * d; a.y = mareAt[1] - Math.sin(mareAng) * d; a.ang = mareAng; }, () => mix(S.pt(23001, 21645, 20), hk(0, 0, 0), sub(S.u, 6.0, 6.8))), C: C1(() => S.pt(23001, 21645, 14)), W: { at: (a, u) => { const k = sub(u, 5.2, 7.4); a.x = door[0]; a.y = door[1] - 9 + 16 * k; a.ang = Math.PI / 2 + 0.7 * k; }, look: () => silas.head } },
      cues: [[0.9, 'bird', { vol: 0.5 }], [3.6, 'bird', { vol: 0.4 }], [5.0, 'door_open', { vol: 0.5 }], [6.0, 'horse_neigh', { vol: 0.14 }]] });
    // 11. kapının önü
    S.shot(5, (t, u) => ({ eye: S.pt(22964 + 2 * u, 21692 - u, 17.5), at: [22999.5, Z(23000, 21660, 15.6), 21660], fov: 31, look: { dof: 0.6, focus: 48 } }), {
      look: day(150, 10), block: { S2: sat(() => mix(wife.head, kid2.head, sub(S.u, 2.2, 2.8) * (1 - sub(S.u, 3.6, 4.2)))), C2: cat(() => wife.head), W: wat(() => mix(sil2.head, kid2.head, sub(S.u, 0.1, 0.6))), M: tied },
      say: [[0.5, W, Tr('Kimin bu çocuk?'), { name: N.W }], [0.85, B, Tr('Kimsesi kalmadı.'), { name: N.A, dir: { g: 'still' } }], [0.8, W, Tr('Hasta mı?'), { name: N.W }], [0.6, B, Tr('Artık değil.'), { name: N.A, dir: { g: 'still' } }]], tail: 0.7 });
    // 12. kadın, sonra atlı
    S.shot(2.6, () => ({ eye: hd(wife, -15, 25, -0.4), at: hd(wife, 0.2, 0, -0.7), fov: 22, look: { dof: 1.4, focus: 29 } }), {
      look: day(160, 13), block: { S2: sat(() => wife.head), C2: cat(() => wife.head), W: wat(() => mix(kid2.head, sil2.head, sub(S.u, 0.0, 0.5))) }, say: [[0.5, W, Tr('Siz nereden geliyorsunuz?'), { name: N.W }]], tail: 0.45 });
    S.shot(3, () => ({ eye: hd(sil2, -20, -21, 0), at: hd(sil2, 0.2, 0, -0.7), fov: 22, look: { dof: 1.4, focus: 29 } }), {
      look: day(83, 13, { exposure: 1.12 }), block: { S2: sat(() => mix(hd(wife, -30, 0, -12), wife.head, sub(S.u, 0.9, 1.4))), C2: cat(() => sil2.head), W: wat(() => sil2.head) }, say: [[1.0, B, Tr('Sormazsanız yalan söylemem.'), { name: N.A, dir: { g: 'still' } }]], tail: 0.6 });
    S.shot(3, (t, u) => ({ eye: hd(wife, -15, 25, -0.4), at: hd(wife, 0.2, 0, -0.7), fov: 22 - u, look: { dof: 1.4, focus: 29 } }), {
      look: day(160, 13), block: { S2: sat(() => wife.head), C2: cat(() => wife.head), W: wat(() => mix(sil2.head, kid2.head, sub(S.u, 0.4, 1.0) * (1 - sub(S.u, 2.4, 2.9)))) }, say: [[1.0, W, Tr('Peki adı? Adı ne?'), { name: N.W }]], tail: 0.5 });
    // 13. isim: duyulmaz, yazılır
    const lean = (u) => sub(u, 1.3, 2.4) * (1 - sub(u, 4.2, 5.0));
    S.shot(5.0, (t, u) => ({ eye: S.pt(22958 + 5 * E(u), 21667, 18), at: [23000, Z(23000, 21660, 17.4), 21660.5], fov: 27 - 2 * E(u), look: { dof: 0.7, focus: 42 } }), {
      look: day(96, 7), block: { S2: sat(() => mix(kid2.head, hd(wife, 3, -3, 0), sub(S.u, 0.8, 1.4)), { at: (a, u) => { const k = sub(u, 0.9, 2.1); a.x = SD[0] + 1.5 * k; a.y = SD[1] - 8 * k; a.ang = -Math.PI / 2 - 0.2 - 0.15 * k; }, pose: (p) => { const k = lean(S.u); p[2] = [p[2] ? p[2][0] : 0, p[2] ? p[2][1] : 0, (p[2] ? p[2][2] : 0) - 0.22 * k]; } }), C2: cat(() => sil2.head), W: wat(() => hd(sil2, 0, 6, 0)) },
      cards: [[1.9, 7.4, escapeHtml(P.name), 'isim']], cues: [[2.2, 'bird', { vol: 0.35 }]] });
    // 14. kadının dudakları ismi tekrar eder: ses duyulmaz
    const lips = (p) => { const u = S.u - 0.5; if (u > 0 && u < 1.5) { const w = Math.max(0, Math.sin(u / 1.5 * Math.PI * 2.5)) * 0.62 * (u < 0.3 ? u / 0.3 : 1); p.s[12] = [1, 1 + w * 4.8, 1 - 0.09 * w]; p.t[16] = [0.017 * w, 0.058 * w, 0]; p.t[17] = [0.035 * w, -0.146 * w, 0]; } };
    S.shot(4.4, (t, u) => ({ eye: hd(wife, -13, 21, -0.6), at: hd(wife, 3.0, 1.75, -0.5), fov: 21 - u, look: { dof: 1.6, focus: 25 } }), {
      look: day(160, 13), block: { C2: cat(() => wife.head), W: wat(() => kid2.head, { pose: lips, browAdd: 0.05 }) }, say: [[2.6, null, Tr('Bazen bir at verir. Bazen bir isim.')]], tail: -1.4 });
    // 15. çitin yanında, kısrağın önünde: veda
    const SK = [KID0[0] - 12.5, KID0[1] + 1.5], kneel = () => { const p = K.P.kneel(); p[2] = [0, 0, -0.05]; p[3] = [0, 0, 0]; p[4] = [0.08, 0, 0.42]; p[5] = [0, 0, 0.75]; p[6] = [-0.08, 0, 0.42]; p[7] = [0, 0, 0.75]; return p; };
    const shoulder = () => { const h = kid2.head; return [h[0] - 0.6, h[1] - 4.6, h[2] + 2.6]; };
    const kn = (look, more) => Object.assign({ at: [SK[0], SK[1], 0.02], look, other: kid2, base: kneel, gest: 0 }, more), ck = (look, more) => Object.assign({ at: [KID0[0], KID0[1], Math.PI + 0.05], look, gest: 0 }, more);
    const V1 = day(118, 8);
    S.shot(6, (t, u) => ({ eye: [KID0[0] - 10 + 3 * u, Z(...KID0, 14), KID0[1] + 40 - 2 * u], at: [KID0[0] - 3, Z(...KID0, 13.6), KID0[1]], fov: 33, look: { dof: 0.8, focus: 36 } }), {
      look: V1, block: { S2: kn(() => mix(hd(mare0, 0, 0, 0), kid2.head, sub(S.u, 1.2, 1.8)), { reach: () => [{ side: 1, w: sub(S.u, 3.0, 3.8), p: shoulder() }] }), C2: ck(() => sil2.head), M: tied },
      say: [[1.4, B, Tr('Kısrak sende kalsın. İyi bak ona.'), { name: N.A }], [0.9, CH, Tr('Sen gelmiyor musun?'), { name: N.C }]], tail: 0.35 });
    const mare0 = { get head() { return [mareAt[0] + 14, S.z(...mareAt) + 26, mareAt[1]]; } };
    const camS = (k) => ({ eye: hd(sil2, 20 - 2 * k, 11, -4), at: hd(sil2, 0.3, 0, -0.5), fov: 24, look: { dof: 1.5, focus: 23 } }), camC = (k) => ({ eye: hd(kid2, -14.5 + k, 10, 1.4), at: hd(kid2, 0, 0, -0.3), fov: 25, look: { dof: 1.5, focus: 18 } });
    S.shot(2.4, (t, u) => camS(0), { look: V1, block: { S2: kn(() => mix(hd(kid2, 0, 0, 3.6), hd(kid2, 40, 34, 8), sub(S.u, 0.1, 0.7) * (1 - sub(S.u, 1.4, 2.0)))), C2: ck(() => sil2.head), M: tied }, say: [[0.9, B, Tr('Uzağa gitmem.'), { name: N.A }]], tail: 0.4 });
    S.shot(2.6, (t, u) => camC(u), { look: V1, block: { S2: kn(() => kid2.head), C2: ck(() => sil2.head, { browAdd: 0.08 }), M: tied }, say: [[0.6, CH, Tr('Söz mü?'), { name: N.C }]], tail: 1.1 });
    // cevap vermez
    S.shot(3.4, (t, u) => camS(u), { look: V1, block: { S2: kn(() => mix(hd(kid2, 0, 0, 3.6), hd(kid2, 16, 26, 0), sub(S.u, 1.5, 2.3)), { browAdd: 0.06 }), C2: ck(() => sil2.head), M: tied } });
    // 16. uzaklaşan adam
    const EYE = [22846, 21716], AT = [22930, 21738], backCam = (h, k = 0) => ({ eye: [EYE[0] - 6 * k, Z(EYE[0], EYE[1], h + 2 * k), EYE[1] - 3 * k], at: [AT[0], Z(AT[0], AT[1], h - 3), AT[1]], fov: 38, look: { dof: 0.35, focus: 58 } });
    const ROAD = [[22917, 21776], [22960, 21800], [23060, 21818], [23240, 21842], [23700, 21880]];
    const s16 = S.shot(9.6, (t, u) => backCam(17, u), {
      look: DAWN, block: { S2: { at: (a, u) => { const q = along(ROAD, 26 * Math.max(0, u + 0.6)); a.x = q[0]; a.y = q[1]; a.ang = q[2]; }, look: (t) => null }, C2: { at: [KID0[0], KID0[1], FARM_START.ang], look: () => [sil2.x, Z(sil2.x, sil2.y, 22), sil2.y], gest: 0 }, M: tied },
      say: [[3.4, CH, Tr('Bir... iki... üç...'), { name: N.C }]], tail: 3.6, cues: [[2.4, 'hawk', { vol: 0.16 }]] });

    /* ================ 3. on dört yıl sonra ================ */
    const farm = bg === 'farm' && o.start !== false, me = S.actor('P', Object.assign({}, P.lookNow ? P.lookNow() : look, { gun: false, backGun: false }), P.x, P.y, P.ang, { age: 18 });   // katalogdan aldığı üstlük üstünde
    const card = [2.2, 4.2, `<small>${Tr('On dört yıl sonra')}</small>1890`, 'place'];
    const say3 = [[2.6, null, Tr('On dört yıl oldu. Nereden geldiğini hiç sormadı.')], [0.9, null, Tr('Bir gün sorar. Şimdilik kendi yolunu bulsun.')]];
    let s17;
    if (farm) {
      D3.state.yaw = Math.atan2(EYE[0] - AT[0], EYE[1] - AT[1]);   // oyunun kamerası bu yöne bakarak başlar: süzülürken dönmez
      const old = G.horse ? S.horse(G.horse.look, mareAt[0], mareAt[1], mareAng, 'H') : null; if (old) old.breed = 'nag';
      const far = () => S.pt(AT[0] + 260, AT[1] + 160, 24), MORN = Object.assign({}, L.dawn, { sun: [104, 13], cloud: 0.5, fogD: 2400, mtn: [0.045, 1.9, 0], sat: 0.95 });
      s17 = S.shot(7, (t, u) => backCam(19, 1 + u * 0.4), { look: MORN, hour: 6.9, cut: 'cross', crossD: 2.6, block: { P: { at: [P.x, P.y, P.ang], look: () => mix(far(), [mareAt[0] + 14, S.z(...mareAt) + 27, mareAt[1]], sub(S.u, 3.6, 4.6) * (1 - sub(S.u, 6.6, 7.6))) }, H: { at: tied.at } }, cards: [card], say: say3, tail: 0.2, cues: [[1.2, 'bird', { vol: 0.5 }], [4.2, 'horse_neigh', { vol: 0.16 }]] });
      S.shot(4.6, (t, u) => S.glide(backCam(19, 1.4), S.gameCam(), u), { look: MORN, block: { P: { at: [P.x, P.y, P.ang], look: far }, H: { at: tied.at } } });
    } else {
      const HERE = S.place([P.x, P.y], [[P.x, P.y]]), yaw = D3.state.yaw, f = [-Math.sin(yaw), -Math.cos(yaw)], LK = Object.assign({}, L.day, { fogD: 2200 }), here = { P: { at: [P.x, P.y, P.ang] } };
      const cam = (k) => ({ eye: [P.x - f[0] * (52 - 8 * k) + f[1] * 16, S.z(P.x, P.y) + 24, P.y - f[1] * (52 - 8 * k) - f[0] * 16], at: [P.x + f[0] * 40, S.z(P.x, P.y) + 21, P.y + f[1] * 40], fov: 36, look: { dof: 0.5, focus: 52 } });
      s17 = S.shot(7, (t, u) => cam(E(u)), { look: LK, place: HERE, hour: G.hour, cut: 'dip', dipD: 1.0, block: here, cards: [card], say: say3, tail: 0.2 });
      S.shot(4.6, (t, u) => S.glide(cam(1), S.gameCam(), u), { look: LK, block: here });
    }

    /* ================ doğa sesi, nal, müzik ================ */
    const iF = S.shots.findIndex(c => c.place === FARM), i17 = S.shots.indexOf(s17), quiet = (c) => c.block.S && !c.hoof;
    S.amb = { wind: 0.16, crickets: 0.12 };
    S.ambAt = (t) => { const i = S.si, c = S.cur; return i < iF && t < S.shots[iF].t0 - 0.6 ? { wind: quiet(c) ? 0.22 : 0.17, crickets: quiet(c) ? 0.05 : 0.12 } : { wind: 0.08 + (S.cur === s16 ? 0.05 : 0), crickets: 0.015, meadow: 0.07 + 0.05 * sub(t, S.shots[iF].t0, s17.t0) }; };
    let hoof = 0, hx = null, hi = -1;   // nal sesi: atın gerçekten gittiği yola göre
    S.tick = () => {
      if (S.props) D3.extraParts = S.cur.block.M ? S.props : null;   // yular yalnız kısrak bağlıyken
      const c = S.cur; if (!c.hoof || !c.block.S) { hx = null; return; } if (hi !== S.si || hx === null) { hi = S.si; hx = silas.x; return; }
      hoof += Math.abs(silas.x - hx); hx = silas.x; if (hoof > 7) { hoof = 0; Audio_.cineSfx(S.si < iF ? 'hoof_stone' : 'hoof_dirt', { vol: c.hoof, rev: S.si < iF ? 0.7 : 0.2 }); }
    };
    S.music = { start: 0, at: 1e9, from: 0, vol: 0.9, fade: 5 }; s16.cues.push([1.2, () => { S.music.at = 0; }]);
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
