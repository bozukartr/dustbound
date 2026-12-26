/* Yere yakın işlerin duruşları: dua, saygı, zar, kilit açma, sürünme (3B). Her işin kendi hareketi vardır: dizler yere gerçekten
   değer, gövde işe doğru eğilir, eller yaptığı şeyin üstündedir. Ölçüler model birimidir (kişi 22 birim); açı: z öne-arkaya, x yana.
   Kullanım: LowPose.hold(e, 'pray') her karede çağrılır; çağrı kesilince kişi kendiliğinden doğrulur. Oyuncunun basılı tutulan işleri
   aynı duruşları st.kneel adıyla alır (js/entities.js kneelPose). Çizim: js/view3d.js actors. */
const LOW = {
  DOWN: 0.52,      // yere inme ve doğrulma süresi (sn)
  LAY: 0.6,        // yanarken yere kapanma ve ellerinin üstünde doğrulma
  UP: 0.45,        // kalkarken yürümeye başlamadan beklenen süre
  TURN: 2.9,       // zar: bir atışın süresi
  THROW: 1.56,     // zar: elden çıktığı an
  ROLL: 0.8,       // zar: yuvarlanma süresi
  LEAD: 0.95,      // zar: ilk atıştan önce çömelme payı
};
const LowPose = {
  KINDS: new Set(['pray', 'bow', 'dice', 'lock', 'crawl', 'roll', 'light', 'lightlow']),
  /* ---------------- oyun tarafı ---------------- */
  hold(e, k, o = null) {
    let L = e.low;
    if (!L || L.k !== k) L = e.low = { k, t: 0, hold: 0, v: (e.id || 0) % 5 };
    L.on = true; L.hold = 0; if (o) Object.assign(L, o);   // hold: başkası tutuyorsa (zar arkadaşı) kaçan bir iki kare payı
    return L;
  },
  // dua eden herkes aynı durmaz: kimi iki dizinin üstünde ellerini kavuşturur, kimi tek diz çöküp başını eğer
  grief(e) { return (e.id || 0) % 5 < 2 ? 'bow' : 'pray'; },
  tick(e, dt) {
    const L = e.low; L.t += dt;
    if (!e.dead && !e.bound) { if (L.on) { L.on = false; return; } if ((L.hold -= dt) > 0) return; }
    e.low = null; if (e.state !== 'flee' && !e.hostile && !e.hide) e.getUp = LOW.UP;
  },
  /* ızgaradan geçiş: önce çömelip demiri yana çeker, sonra ellerinin ve dizlerinin üstünde öte yana geçer; bitince true */
  crawl(e, w, x, y0, y1, dt, hot) {
    const A = hot ? 0.5 : 1.1, B = hot ? 1.6 : 2.3, u = clamp((w.tm - A) / B, 0, 1);
    e.act3 = null; e.mv = 0; e.ang = turnTo(e.ang, -Math.PI / 2, dt * 8);
    if (w.x0 === undefined) { w.x0 = e.x; w.y0 = e.y; }
    if (w.tm < A) { const q = ActorMotion.ease(w.tm / 0.4); e.x = lerp(w.x0, x, q); e.y = lerp(w.y0, y0, q); LowPose.hold(e, 'lock'); return false; }
    const y = lerp(y0, y1, u); LowPose.hold(e, 'crawl', { w: (y0 - y) / 8.8 * Math.PI * 2 }); e.x = x; e.y = y;
    return u >= 1;
  },
  st(e) { const L = e.low; return { kneel: L.k, kneelT: L.t, low: L, ground: LowPose.ground(e, L) }; },
  /* yerden alma ve üst arama: oyuncunun yer işleriyle aynı çözüm (js/entities.js GroundMotion) */
  ground(e, L) {
    if (L.k !== 'loot' && L.k !== 'pick' && L.k !== 'work') return null;
    const d = dist(e.x, e.y, L.x, L.y), T = L.dur || 3;
    return GroundMotion.sample(L.k, d, L.t, 0.5, clamp((L.t - T + 0.5) / 0.5, 0, 1));
  },

  /* ---------------- zar ---------------- */
  diceNew(a, b) { return { t: 0, i: -1, r: Math.max(0, dist(a.x, a.y, b.x, b.y) / 2 - 8.6), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, ang: Math.atan2(b.y - a.y, b.x - a.x), sum: [0, 0], f: [3, 4], d: null, hand: null }; },
  reach(D, e) { const d = D.d; return d ? dist(e.x, e.y, (d[0][0] + d[1][0]) / 2, (d[0][1] + d[1][1]) / 2) : 9; },
  // o anki atış: kim, atışın içindeki süre
  turn(D) { const q = (D.t - LOW.LEAD) / LOW.TURN, i = Math.floor(q); return { i, who: i < 0 ? 0 : i & 1, u: (q - i) * LOW.TURN }; },
  roll(D, i) {
    D.i = i; D.f = [rndi(1, 6), rndi(1, 6)]; D.sum[i & 1] += D.f[0] + D.f[1];
    // karşıdakinin önüne yuvarlanır: sırası gelen uzanıp alır
    const s = (i & 1 ? -1 : 1) * D.r, x = D.x + Math.cos(D.ang) * s, y = D.y + Math.sin(D.ang) * s, a = D.ang + Math.PI / 2 + rnd(-0.5, 0.5), g = rnd(0.7, 1.5);
    D.d = [-1, 1].map(j => [x + Math.cos(a) * g * j + rnd(-0.5, 0.5), y + Math.sin(a) * g * j + rnd(-0.5, 0.5), rnd(0, 6.28), rnd(9, 15)]);
  },

  /* ---------------- iskelet ---------------- */
  // ayağı yere basan bacak: bilekten geriye iki eklemli çözüm (js/models3d.js POSE.plant ile aynı ölçüler)
  foot(p, side, fx, spread = 0, lift = 0, heel = 0) {
    const h = p.t[1], tilt = p[1] ? p[1][2] : 0, leg = side < 0 ? 8 : 10, U = Math.hypot(4.2, 0.25), W = Math.hypot(4.15, 0.2);
    const dx = fx - h[0], dy = 8.35 + h[1] - lift - heel * 1.5, d = clamp(Math.hypot(dx, dy), 0.2, U + W - 0.001);
    const kn = Math.acos(clamp((d * d - U * U - W * W) / (2 * U * W), -1, 1));
    const a = Math.atan2(dx, dy) + Math.atan2(W * Math.sin(kn), U + W * Math.cos(kn)), th = a - Math.atan2(0.25, 4.2), sh = a - kn + Math.atan2(0.2, 4.15);
    p[leg] = [-side * spread, 0, th - tilt]; p[leg + 1] = [0, 0, sh - th]; p[side < 0 ? 12 : 13] = [side * spread, 0, -sh - heel * 0.85];
    return [h[0] + Math.sin(th) * 4.2, 9.4 + h[1] - Math.cos(th) * 4.2, side * (1.8 + Math.sin(spread) * 4.2)];   // diz
  },
  // dizi yerde bacak: uyluk açısı, baldırın yatıklığı; ayak ya sırtüstü yatar ya parmak ucuna basar
  knee(p, side, th, sh = -1.5, toe = -1.2, spread = 0) {
    const leg = side < 0 ? 8 : 10, tilt = p[1] ? p[1][2] : 0;
    p[leg] = [-side * spread, 0, th - tilt]; p[leg + 1] = [0, 0, sh - th]; p[side < 0 ? 12 : 13] = [0, 0, toe];
  },
  make(L, t, ph, m) { return LowPose['p_' + L.k](L, t, ph, L.t || 0, m); },
  /* çökmüşken iş değişti (demiri çekti, şimdi sürünüyor): ayağa kalkmadan bir duruştan öbürüne geçer. m: çizimdeki hareket kaydı */
  blend(m, low, t) {
    if (m.lowL !== m.low) { m.lowB = m.lowL && m.lowR && m.kneel > 0.5 ? { p: m.lowR.p, h: m.lowR.h, f: m.lowR.f, t } : null; m.lowL = m.low; }
    const B = m.lowB; if (B) {
      const q = ActorMotion.ease((t - B.t) / 0.4); if (q >= 1 || q < 0) m.lowB = null; else {
        low.p = D3.POSE.mix(B.p, low.p, q, D3.LIVE_SK.n);
        if (B.f === low.f && B.h && low.h) for (const s of ['left', 'right']) low.h[s] = low.h[s].map((v, i) => lerp(B.h[s][i], v, q));
      }
    }
    return m.lowR = low;
  },

  /* iki diz yerde, gövde hafif öne, baş eğik, eller çenenin altında kavuşuk; diz çöktükten sonra haç çıkarabilir */
  p_pray(L, t, ph, s) {
    const b = Math.sin(t * 1.5 + ph), n = Math.max(0, Math.sin(t * 0.8 + ph)), sw = Math.sin(t * 0.55 + ph);
    const p = { t: { 1: [-0.7, -4.15, 0], 2: [0.05 * b, 0.08 * b, 0] }, 2: [0.02 * sw, 0, -0.2 - 0.02 * b], 3: [0, 0.03 * sw, -0.46 - 0.09 * n] };
    LowPose.knee(p, -1, 0.1); LowPose.knee(p, 1, 0.06);
    const h = { left: [3.75, 15.5 + 0.1 * b, -0.42], right: [3.8, 15.55 + 0.1 * b, 0.42] };
    if (L.v % 2 === 0 && s > 0.7 && s < 3) {   // alın, göğüs, sol omuz, sağ omuz
      const K = [[0.7, h.right], [1.15, [3.3, 20.4, 0.5]], [1.55, [3.2, 14, 0.3]], [2.0, [2.7, 16.8, -2.5]], [2.45, [2.6, 16.8, 2.9]], [3, h.right]];
      let i = 0; while (i < K.length - 2 && s > K[i + 1][0]) i++;
      const q = ActorMotion.ease((s - K[i][0]) / (K[i + 1][0] - K[i][0]) * 1.12), A = K[i][1], B = K[i + 1][1];
      h.right = [lerp(A[0], B[0], q) + 0.5 * Math.sin(Math.PI * q), lerp(A[1], B[1], q), lerp(A[2], B[2], q)]; h.left = [3.2, 14.2, -0.9]; p[3][2] += 0.16;
    }
    return { p, h, f: 'chest', eyes: 1 };
  },
  /* tek diz: ön dizin üstünde üst üste eller, baş önde */
  p_bow(L, t, ph) {
    const b = Math.sin(t * 1.4 + ph), p = { t: { 1: [-0.5, -4.0, 0], 2: [0.05 * b, 0.08 * b, 0] }, 2: [0, -0.06, -0.42 - 0.02 * b], 3: [0, 0.04 * Math.sin(t * 0.5 + ph), -0.42] };
    const k = LowPose.foot(p, -1, 3.5, 0.06); LowPose.knee(p, 1, -0.04, -1.8, 0.65);
    return { p, h: { left: [k[0] + 0.3, k[1] + 1.35, k[2] - 0.2], right: [k[0] - 0.1, k[1] + 2.0, k[2] + 0.75] }, f: 'root', eyes: 0.6 };
  },
  /* kapı kilidi: tek diz üstünde, iki eli kilitte küçük bilek hareketleri, kulağı kapıda; arada omzunun üstünden bakar */
  p_lock(L, t, ph, s) {
    const j = Math.sin(t * 7.3 + ph) * Math.max(0, Math.sin(t * 1.9 + ph)), c = (t + ph) % 4.6, back = ActorMotion.ease(Math.min((c - 3.3) / 0.25, (4.6 - c) / 0.3)), sd = Math.floor((t + ph) / 4.6) % 2 ? 1 : -1;
    const p = { t: { 1: [-0.2, -4.0, 0] }, 2: [0, sd * 0.2 * back, -0.26], 3: [0.2 * (1 - back), sd * 1.05 * back - 0.25 * (1 - back), 0.06] };
    LowPose.foot(p, -1, 3.7, 0.1); LowPose.knee(p, 1, -0.02, -1.8, 0.65);
    return { p, h: { left: [6.1, 9.0, -0.5], right: [6.2 + 0.22 * j, 9.6 + 0.16 * j, 0.55 + 0.2 * j] }, f: 'root' };
  },
  /* dizlerinin ve ellerinin üstünde: karşı el ve diz birlikte ilerler */
  p_crawl(L, t, ph, s) {
    const w = (L.w || 0), a = Math.sin(w), c = Math.cos(w), p = { t: { 1: [-3.4, -4.1 - 0.12 * Math.abs(a), 0] }, 1: [0, 0.05 * a, -0.62], 2: [0, 0.07 * a, -0.62], 3: [0, 0.1 * a, 0.86] };
    LowPose.knee(p, -1, 0.34 * a, -1.5 + 0.1 * Math.max(0, c)); LowPose.knee(p, 1, -0.34 * a, -1.5 + 0.1 * Math.max(0, -c));
    return { p, h: { left: [4 - 2.2 * a, 0.8 + 1.1 * Math.max(0, -c), -2.7], right: [4 + 2.2 * a, 0.8 + 1.1 * Math.max(0, c), 2.7] }, f: 'root' };
  },
  /* ---------------- üstü yanıyor: yere kapanıp yuvarlanma ----------------
     Dizlerinin üstüne çöker, ellerini yere koyup öne kapanır; sonra bir yana tam bir tur, geri bir tur yuvarlanır. Omuzlar öncülük
     eder, kalça arkadan gelir; üstte kalan kol ve bacak dönüşü sürükler. Bitince yüzüstü döner, ellerinin üstünde doğrulur.
     Gövde gerçekten yer değiştirir (rollMove); a: gövdenin kendi ekseninde dönüşü (0 yüzüstü, π sırtüstü) */
  ROLL: { AT: 0.5, T: 1.2, R: 3.1 },   // yuvarlanmanın başlaması, bir turun süresi, bir radyanda alınan yol
  rollA(s) { const q = LowPose.ROLL; return s <= q.AT ? 0 : Math.PI * (1 - Math.cos(Math.PI * (s - q.AT) / q.T)); },
  /* yuvarlanan kişiyi yana kaydırır. L: { t } sayaç; sd: yön; ang: başının baktığı yön */
  rollMove(e, L, sd, ang) { const a = LowPose.rollA(L.t), d = (a - (L.ra || 0)) * LowPose.ROLL.R * sd; if (d) e.move(-Math.sin(ang) * d, Math.cos(ang) * d);
    // omuz yere her vurduğunda toz ve kumaş sesi
    if (Math.floor((a + 1) / Math.PI) !== Math.floor(((L.ra || 0) + 1) / Math.PI)) { Audio_.play('cloth', { x: e.x, y: e.y, vol: 0.7, rate: rnd(0.7, 0.9), dist: 420 }); if (typeof Phys !== 'undefined') Phys.dust(e.x + Math.cos(ang) * 4, e.y + Math.sin(ang) * 4, 5, 0.8); } L.ra = a;
  },
  p_roll(L, t, ph, s, m) {
    const E = ActorMotion.ease, K = m ? m.kneel : 1, sd = L.sd || 1; if (L.lt !== s) { L.lt = s; L.fz = t; } const out = t - L.fz > 0.04 && K < 1 || s > LowPose.ROLL.AT + 0.3 && K < 0.98;   // sayaç durduysa kalkıyor
    let a = LowPose.rollA(s); const v = out ? 0 : clamp((LowPose.rollA(s + 0.02) - LowPose.rollA(s - 0.02)) / 0.04 / 7, -1, 1), Q = out ? E((K - 0.4) / 0.42) : E((K - 0.4) / 0.6);
    if (out) a = Math.atan2(Math.sin(a), Math.cos(a)) * E((K - 0.74) / 0.24);   // önce yüzüstü döner
    a *= sd; const vs = v * sd, S = Math.sin(a), C = Math.cos(a), pos = Math.max(0, S), neg = Math.max(0, -S), push = Math.max(0, C) * (1 - Math.abs(v)), k = Math.sin(t * 13 + ph) * 0.06 * (out ? 0 : 1);
    // across: üstteki kol ve bacak öne savrulur; back: arkaya atılır
    const LA = pos * Math.max(0, -vs), LB = pos * Math.max(0, vs), RA = neg * Math.max(0, vs), RB = neg * Math.max(0, -vs), sup = (1 - C) / 2;
    const arm = (sg, ac, bk) => [[-sg * (0.12 + 0.2 * bk), 0, 0.72 + 0.75 * ac - 0.95 * bk + 0.55 * push + k * sg], [sg * 0.5 * (1 - Math.max(ac, bk, push)), 0, 1.9 - 1.25 * ac - 1.2 * bk - 0.75 * push]];
    const leg = (sg, ac, bk) => [[-sg * (0.07 + 0.1 * sup), 0, 0.12 + 0.24 * sup + 0.85 * ac - 0.3 * bk - k * sg], [0, 0, -0.28 - 0.3 * sup - 0.95 * ac - 0.75 * bk]];
    const [l1, l2] = arm(-1, LA, LB), [r1, r2] = arm(1, RA, RB), [l3, l4] = leg(-1, LA, LB), [r3, r4] = leg(1, RA, RB);
    const roll = { t: { 1: [0, 0, 0] }, 1: [0, -0.24 * vs, 0.03], 2: [0, 0.42 * vs, 0.12 - 0.42 * sup + 0.1 * push], 3: [0, 0.4 * vs, 0.3 - 0.62 * sup], 4: l1, 5: l2, 6: r1, 7: r2, 8: l3, 9: l4, 10: r3, 11: r4, 12: [0, 0, -0.55], 13: [0, 0, -0.55] };
    const four = { t: { 1: [-3.2, -4.1, 0] }, 1: [0, 0, -0.62], 2: [0, 0, -0.5], 3: [0, 0, 0.62], 4: [0.1, 0, 1.32], 5: [0, 0, 0.3], 6: [-0.1, 0, 1.32], 7: [0, 0, 0.3] }; LowPose.knee(four, -1, 0.06); LowPose.knee(four, 1, -0.06);
    const h = Math.sqrt((3.9 * S) ** 2 + (2.4 * C) ** 2) + 0.15;
    return { p: Q <= 0 ? four : Q >= 1 ? roll : D3.POSE.mix(four, roll, Q, D3.LIVE_SK.n), h: null, f: 'root', eyes: 0.5, w: E(K / 0.4), lay: { a, h, q: Q } };
  },
  /* tutuşturma: kibriti çakar (çakmağı açar), alevi avucuyla rüzgârdan korur, sonra uzanıp hedefe tutar. low: tek diz üstünde, yerdekine */
  strike(s) { const E = ActorMotion.ease, k = E(s / 0.15) * (1 - E((s - 0.2) / 0.12)), r = E((s - 0.42) / 0.42); return { k, r, w: Math.sin(s * 11) * 0.12 * r }; },
  p_light(L, t, ph, s) {
    const { k, r, w } = LowPose.strike(s), p = { t: { 1: [0.3 * r, -1.1 - 0.8 * r, 0] }, 2: [0, 0.05, -0.12 - 0.24 * r], 3: [0, -0.05, -0.3 + 0.16 * r] }; LowPose.foot(p, -1, 2.2, 0.08); LowPose.foot(p, 1, -1.3, 0.08, 0, 0.3 * r);
    return { p, h: { left: [lerp(3.7, 5.9, r), lerp(13.4, 12.6, r), lerp(-0.9, -1.0, r)], right: [lerp(3.8, 6.9, r) + 1.3 * k, lerp(13.5, 12.4, r) + 1.1 * k + w, lerp(0.7, 0.9, r) + 1.8 * k] }, f: 'root', tool: 1 };
  },
  p_lightlow(L, t, ph, s) {
    const { k, r, w } = LowPose.strike(s), p = { t: { 1: [-0.3, -4.0, 0] }, 2: [0, 0.04, -0.3 - 0.34 * r], 3: [0, 0, -0.3 + 0.12 * r] }; LowPose.foot(p, -1, 3.4, 0.12); LowPose.knee(p, 1, -0.04, -1.8, 0.65);
    return { p, h: { left: [lerp(3.6, 6.0, r), lerp(9.4, 5.0, r), lerp(-0.9, -1.2, r)], right: [lerp(3.7, 6.9, r) + 1.3 * k, lerp(9.5, 4.1, r) + 1.1 * k + w, lerp(0.7, 0.8, r) + 1.8 * k] }, f: 'root', tool: 1 };
  },
  // öne kapanış: q yatış oranı (0 diz üstünde, 1 yüzüstü), h gövde ekseninin yerden yüksekliği, a eksenindeki dönüş
  layRoot(low) { const { a, h, q } = low.lay, M4 = D3.M4; return M4.mul(M4.translate(-12.5 * q, h * q - 3 * Math.sin(Math.PI * q), 0), M4.mul(M4.rotZ(-q * Math.PI / 2), M4.rotY(a * q))); },
  /* zar: biri çömelir, biri tek diz üstünde. Atan zarları yerden toplar, avucunda sallar, alçaktan savurur; öteki eğilip izler.
     İyi gelirse yumruğunu sıkar, kötü gelirse elini dizine vurur */
  p_dice(L, t, ph) {
    const E = ActorMotion.ease, D = L.D, T = LowPose.turn(D), me = L.side === T.who && T.i >= 0, u = T.u, sm = L.v % 2 === L.side % 2, b = Math.sin(t * 1.7 + ph);
    const rolled = D.i === T.i && T.i >= 0, sum = D.f[0] + D.f[1], good = sum === 7 || sum === 11, bad = sum <= 3 || sum === 12, end = T.i >= 4, win = D.sum[L.side] >= D.sum[1 - L.side];
    const get = me && T.i < 4 ? E(u / 0.3) * (1 - E((u - 0.34) / 0.3)) : 0, shake = me && T.i < 4 ? E((u - 0.5) / 0.15) * (1 - E((u - 1.3) / 0.16)) : 0, cast = me && T.i < 4 ? E((u - 1.3) / 0.12) * (1 - E((u - 1.95) / 0.35)) : 0;
    const watch = T.i >= 0 && T.i < 4 ? E((u - 1.6) / 0.25) * (1 - E((u - 2.35) / 0.3)) : 0, tell = end ? 1 : me ? E((u - 2.3) / 0.16) * (1 - E((u - 2.75) / 0.15)) : 0;
    const lean = 0.48 + 0.5 * get + 0.18 * cast + 0.1 * watch - 0.06 * shake + 0.012 * b, p = { t: {} };
    // sallarken bütün gövde hafifçe tempo tutar
    const beat = Math.sin(u * 21) * shake;
    p.t[1] = sm ? [-1.5 + 0.8 * get + 0.5 * cast, -5.0 + 0.1 * beat, 0] : [-0.4 + 0.5 * get, -4.0 + 0.07 * beat, 0];
    p[2] = [0, (me ? -0.22 * shake + 0.3 * cast - 0.12 * get : 0), -lean]; p[3] = [0, 0.05 * Math.sin(t * 0.7 + ph), 0.26 * shake - 0.05 * watch + (tell && !good && !win ? -0.1 : 0.12 * tell)];
    if (tell && bad && me && !end) p[3][1] += 0.35 * Math.sin(t * 9) * tell;
    if (!me && T.i >= 0 && rolled && bad && u > 2.3 && !end) p[2][2] += 0.05 * Math.sin(t * 17);   // karşısındakinin talihsizliğine güler
    let k0, k1; if (sm) { k0 = LowPose.foot(p, -1, 0.5, 0.34, 0, 0.25); k1 = LowPose.foot(p, 1, 0.9, 0.34, 0, 0.1); } else { k0 = LowPose.foot(p, -1, 3.4, 0.14); LowPose.knee(p, 1, -0.05, -1.8, 0.65); k1 = [2.6, 5.4, 2.4]; }
    const rest = sm ? [k1[0] + 2.5, k1[1] + 0.35, 1.2] : [k0[0] + 1.0, k0[1] + 1.9, 0.0], left = sm ? [k0[0] + 2.3, k0[1] + 0.2, -1.0] : [k0[0] + 0.3, k0[1] + 1.25, k0[2]];
    const R = rest.slice(), mix = (T2, q) => { for (let i = 0; i < 3; i++) R[i] = lerp(R[i], T2[i], q); };
    const dd = clamp(L.dd || 9, 6, 10);
    if (get) mix([dd - 0.6, 0.9, 0.5], get);
    if (shake) { const blow = T.i % 3 === 1 ? E((u - 0.75) / 0.12) * (1 - E((u - 1.1) / 0.12)) : 0; mix([4.4 + 0.35 * beat - 0.6 * blow, 10.4 + 0.75 * beat + 1.9 * blow, 3.7 - 2.6 * blow], shake); }
    if (cast) { const q = E((u - 1.36) / 0.26); mix([lerp(1.6, 8.8, q), lerp(5.2, 2.6, q) - 1.2 * Math.sin(Math.PI * q), lerp(4.6, 1.2, q)], cast); }
    if (tell && (me || end)) { if (end ? win : good) mix([4.2, 13.2 + 0.7 * Math.sin(t * 13) * (end ? 0.4 : 1), 3.6], tell); else if (end || bad) mix([k1[0] + 0.4, k1[1] + 1.3, k1[2] + 0.2], tell); }
    return { p, h: { left, right: R }, f: 'root', dice: L.side === 0 ? D : null, who: T };
  },
};
