/* Dikey (9:16) çekimler: film.js ... --extra tools/trailer/vertical.js --size 1080x1920. Aynı sahneler; görüş açısı k kat
   genişler (dar kadrajda özne sığsın), pan sağa (+) sola (−), up yukarı kaydırır (uzaklığın oranı). Çekim adı: dik_<sahne> */
(() => {
  const V = {
    // dikey tanıtım (REEL)
    e1_mask: { k: 1.35 }, s25_law: { pan: 0.07 }, q6_throw: { k: 1.7 }, f3_blast: {}, s21_race: {}, s22_wolves: {}, s26_bear: {}, s18_saloon: {}, g4_carchase: {}, s12_lasso: { pan: -0.14 }, s11_boat: {}, s27_city: {}, s23_storm: {}, q5_ntrain: {}, s28_rear: {},
    s29a_wide: {}, s29b_eyes: { k: 1.35 }, s29c_foe: { k: 1.35 }, s29d_hand: { pan: -0.05 }, s29e_draw: {}, s30_title: { pan: 0.05 },
    // gönderi görselleri
    s02_sun: {}, s03_vista: {}, s04_gallop: {}, b1_canyon: {}, b2_train: {}, b3_arch: {}, b5_sequoia: {}, c3_house: { k: 2.2 }, d1_era: { k: 2.2 }, s20_coach: {}, e4_carry: { pan: 0.14 },
  };
  // yatay ve 4:5 görseller (YouTube kapağı, küçük resim, Instagram gönderileri): social.js bunları still ile çeker
  const I = { kapak: ['s30_title', { k: 1.7, pan: -0.155, up: -0.055 }], kucuk: ['e1_mask', { k: 1.12, pan: -0.17 }], g1: ['b3_arch', { k: 1.25 }], g2: ['s21_race', { k: 1.3 }], g3: ['s25_law', { k: 1.25, pan: 0.03 }], g4: ['d1_era', { k: 1.45 }], g5: ['s22_wolves', { k: 1.25 }], g6: ['b1_canyon', { k: 1.3 }] };
  for (const [name, id, o] of [...Object.entries(V).map(([id, o]) => ['dik_' + id, id, o]), ...Object.entries(I).map(([n, [id, o]]) => ['gor_' + n, id, o])]) {
    const S = ST.shots[id], K = o.k || 1.6; if (!S) continue;
    ST.add(name, { ...S, cam(t, D) {
      const c = S.cam.call(this, t, D), f = c.fov || 34, d = [0, 1, 2].map(i => c.at[i] - c.eye[i]), q = o.pan || 0, u = o.up || 0, L = Math.hypot(...d);
      return { ...c, fov: 2 * Math.atan(Math.tan(f * Math.PI / 360) * K) * 180 / Math.PI, at: [c.at[0] - d[2] * q, c.at[1] + u * L, c.at[2] + d[0] * q] };
    } });
  }
})();
