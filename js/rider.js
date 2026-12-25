'use strict';
/* =====================================================================
   FRONTIER'S END — binicilik (3B): at, araba, otomobil, kayık
   Binicinin duruşu bineğin hareketinden çıkar (yalnız çizim; kayda girmez, oynanışı değiştirmez):
     adım      kalça atın sırtıyla sağa sola yürür, bir el dizginde, öbürü uylukta
     tırıs     her iki vuruşta bir üzengiye basıp kalkar, oturur
     dörtnal   eyerden kalkmış, öne yatık; dizleri sıçramayı yutar, elleri atın boynuyla gidip gelir
     fren      geriye yaslanır, ayaklar önde, dizgin karna çekili; at başını kaldırır
     dönüş     at ve binici içe yatar, bakış virajın içinde
     şahlanma, ürkme: öne kapanıp yeleye tutunur
   Ayaklar her durumda üzengidedir: bacak, kalçadan üzengiye çözülür (leg). Ölçüler eyerin çerçevesinde (kemik 1), x ileri, z sağ.
   ===================================================================== */
const Rider = (() => {
  const E = (q) => { q = q < 0 ? 0 : q > 1 ? 1 : q; return q * q * (3 - 2 * q); };
  const mixv = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const SEAT = [-0.45, 18.4, 0], STIRRUP = [0.35, 21.75, 5.0];   // binicinin kökü ve üzengideki ayak bileği (atın gövde çerçevesinde)
  const h1 = (n, s) => { const x = Math.sin(n * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
  // dur–kıpırda ve seyrek kısa hareket (js/models3d.js hold, burst)
  const hold = (t, per, s, move) => { const n = Math.floor(t / per), a = h1(n - 1, s); return a + (h1(n, s) - a) * E((t / per - n) / move); };
  const burst = (t, per, s, dur) => { const n = Math.floor(t / per), u = (t - n * per - h1(n, s + 9) * (per - dur)) / dur; return u > 0 && u < 1 ? u : 0; };
  const gaits = (mv) => { const T = E((mv - 0.45) / 0.85), G = E((mv - 1.4) / 0.96), k = Math.min(1, mv * 1.65); return { k, T, G, W: k * (1 - T), J: T * (1 - G) }; };

  /* ---------------- bineğin ivmesi ----------------
     m: ActorMotion izi. br fren, ac hızlanma (0–1), kk dörtnala kalkarken topuk vuruşu (0–1 ilerleyiş) */
  function track(m) {
    const t0 = m.rT, dt = m.t - t0;
    if (t0 === undefined || dt < 0 || dt > 0.25) { m.rT = m.t; m.rV = m.mv; m.rA = 0; m.br = 0; m.ac = 0; m.kk = 0; m.kG = 1; return m; }
    if (dt <= 0) return m;
    const a = (m.mv - m.rV) / dt * 60, f = 1 - Math.exp(-dt * 7);
    m.rT = m.t; m.rV = m.mv; m.rA += (clampN(a, -420, 420) - m.rA) * f;
    m.br += (clampN((-m.rA - 34) / 130, 0, 1) - m.br) * (1 - Math.exp(-dt * 9)); m.ac += (clampN((m.rA - 16) / 80, 0, 1) - m.ac) * (1 - Math.exp(-dt * 6));
    const gal = E((m.mv - 1.4) / 0.96);
    if (gal > 0.12 && !m.kG) { m.kG = 1; m.kk = 0.001; } else if (gal < 0.02) m.kG = 0;
    if (m.kk) { m.kk += dt / 0.62; if (m.kk >= 1) m.kk = 0; }
    return m;
  }
  const clampN = (v, a, b) => v < a ? a : v > b ? b : v;

  /* ---------------- bacak: kalçadan ayak bileği hedefine ----------------
     p: duruş (p.t[1] kalçanın yeri), s: −1 sol, 1 sağ, A: bilek hedefi (binicinin ekseninde), out: dizin dışa açıklığı, heel: topuğun inikliği */
  function leg(p, s, A, out = 0.34, heel = 0.16, w = 1) {
    const V = D3.LIVE_SK.piv, i = s < 0 ? 8 : 10, H = V[i], K = V[i + 1], F = V[s < 0 ? 12 : 13], t1 = (p.t && p.t[1]) || [0, 0, 0];
    const dx = A[0] - H[0] - t1[0], dy = A[1] - H[1] - t1[1], dz = A[2] - H[2] - t1[2], y = -s * out, cy = Math.cos(y), sy = Math.sin(y);
    const ex = cy * dx - sy * dz, ez = sy * dx + cy * dz;                     // Ry(−y)·d
    const ux = K[0] - H[0], uy = K[1] - H[1], vx = F[0] - K[0], vy = F[1] - K[1], lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy);
    const D = clampN(Math.hypot(dx, dy, dz), 1.2, lu + lv - 0.02);
    const k = -Math.acos(clampN((D * D - lu * lu - lv * lv) / (2 * lu * lv), -1, 1)) - (Math.atan2(vy, vx) - Math.atan2(uy, ux));
    const c = Math.cos(k), n = Math.sin(k), qx = ux + c * vx - n * vy, qy = uy + n * vx + c * vy;
    const x = Math.asin(clampN(ez / qy, -0.95, 0.95)), z = Math.atan2(dy, ex) - Math.atan2(qy * Math.cos(x), qx);
    const zz = Math.atan2(Math.sin(z), Math.cos(z)), put = (j, v) => { p[j] = w >= 1 ? v : mixv(p[j] || [0, 0, 0], v, w); };
    put(i, [x, y, zz]); put(i + 1, [0, 0, k]); put(s < 0 ? 12 : 13, [-x * 0.7, 0, -(zz + k) + heel]);
    return D;
  }

  /* ---------------- at üstünde ----------------
     g: atın hareket izi (track), o: { ph, id, aim, rear, shy, tilt, slack }. Döner: duruş; H: ellerin yeri ve ağırlığı */
  const H0 = { left: [0, 0, 0], right: [0, 0, 0], rein: 1, slack: 1 };
  function ride(t, g, o) {
    const mv = g.mv || 0, p = g.phase || 0, q = gaits(mv), { k, T, G, W, J } = q, ph = o.ph || 0, still = 1 - Math.min(1, k * 1.4), calm = 1 - (o.aim ? 0.45 : 0);
    const tn = clampN(g.turn || 0, -1, 1), sp = Math.min(1, mv / 1.7), br = (g.br || 0) * Math.min(1, 0.25 + mv), ac = g.ac || 0, id = o.id || 0, breath = Math.sin(t * 1.63 + ph);
    const one = h1(id, 5) < 0.4 && !o.hero;   // kimileri dizgini hep tek elle tutar
    // yükseliş: tırısta iki vuruşta bir kalkıp oturur, dörtnalda eyerden kalkık kalıp sıçramayı dizleriyle yutar
    const post = 0.5 - 0.5 * Math.cos(p + 0.5), up = J * post * 1.2 * calm + G * (0.95 - 0.55 * Math.sin(p)), hip = Math.sin(p) * W;
    let lean = -0.03 + 0.02 * breath - 0.05 * W - J * (0.15 + 0.13 * post) - G * (0.50 * calm - 0.065 * Math.cos(p + 0.3)) + br * 0.34 - ac * 0.1 * (1 - G);
    const T1 = [0.10 * Math.sin(2 * p) * W + 0.55 * J * post + 0.75 * G - 0.45 * br, up, 0.26 * hip + 0.12 * tn];
    let side = 0.055 * hip + tn * sp * 0.13, yaw = 0.07 * Math.cos(p) * W - tn * 0.16, hx = 0, hy = -tn * 0.26, hz = 0;
    // ayaklar üzengide: frende öne, hızlanırken geriye; dörtnala kalkarken topuklar açılıp vurur
    const kk = g.kk || 0, open = kk ? Math.sin(Math.PI * Math.min(1, kk * 2.2)) : 0, dig = kk > 0.38 ? Math.sin(Math.PI * (kk - 0.38) / 0.62) : 0;
    const foot = [STIRRUP[0] + 1.7 * br - 0.7 * ac - 0.55 * G, STIRRUP[1] - 0.12 * Math.sin(2 * p) * T, STIRRUP[2]];
    // beklerken: ağırlığını değiştirir, çevresine bakar, arada üzengide doğrulur, atının boynunu okşar
    const pat = still > 0.95 && !o.busy ? burst(t, 19, ph + 3, 2.6) : 0, pa = Math.sin(Math.PI * Math.min(1, pat * 1.0)) ** 0.6 * (pat ? 1 : 0), rise = still > 0.95 && !pat ? Math.sin(Math.PI * burst(t, 31, ph + 6, 1.7)) : 0;
    if (still > 0) {
      const sh = hold(t, 6.7, ph, 0.12) - 0.5; T1[2] += sh * 0.5 * still; side += sh * 0.05 * still; lean += (0.03 + 0.05 * (hold(t, 9.3, ph + 2, 0.12) - 0.5)) * still; hy += (hold(t, 4.3, ph + 5, 0.16) - 0.5) * 0.95 * still * (1 - pa); hx += sh * 0.04 * still;
      if (rise > 0) { T1[1] += 0.95 * rise; T1[0] += 0.35 * rise; lean -= 0.10 * rise; }
      if (pa) { lean -= 0.44 * pa; yaw -= 0.14 * pa; hy -= 0.12 * pa; T1[0] += 0.3 * pa; }
    }
    // şahlanma ve ürkme: gövde boyna kapanır, dizler sıkar
    const re = o.rear || 0, sy = o.shy || 0;
    lean -= 0.58 * re + 0.16 * sy; T1[0] += 0.5 * re; T1[1] += 0.35 * re; foot[0] -= 0.9 * re; side += (o.shySide || 0) * 0.16 * sy;
    if (g.back) { lean += 0.10; }
    lean -= (o.pitch || 0) * 0.75;
    const P = { t: { 1: T1 }, 2: [side, yaw, lean], 3: [-side * 0.8 + hx, hy, hz - lean * 0.84 + br * 0.05],
      4: [0.12, 0, 0.75], 5: [0, 0, 0.77], 6: [-0.12, 0, 0.75], 7: [0, 0, 0.77], 8: [0.6, 0, 1], 9: [0, 0, -1.1], 10: [-0.6, 0, 1], 11: [0, 0, -1.1], foot, open, dig };
    // eller: yerleri atın gövdesinde sabit; gövde inip kalkarken dirsekler esner
    const rowx = G * 0.75 * Math.cos(p + 0.5), pull = br * 1.5 + (g.back ? 0.8 : 0), hz1 = tn * 0.7;
    const two = one ? Math.max(br, re, sy) : Math.min(1, Math.max(T, br, re, sy, Math.abs(tn) * sp * 1.5));
    const L = mixv(mixv([3.5, 30.75, -0.25], [3.9, 30.8, -0.7], T), [7.5, 31.1, -1.05], G), R = mixv(mixv([3.5, 30.75, 0.25], [3.9, 30.7, 0.7], T), [7.5, 31.0, 1.05], G);
    for (const a of [L, R]) { a[0] += rowx - pull; a[1] += 0.45 * br + 0.10 * Math.sin(2 * p) * W; a[2] += hz1; }
    const mane = [6.3, 29.9, 0.95]; for (const [a, s] of [[L, -1], [R, 1]]) { const z = Math.max(re, sy * 0.6), v = mixv(a, [mane[0], mane[1], s * mane[2]], z); a[0] = v[0]; a[1] = v[1]; a[2] = v[2]; }
    // boştaki sağ el: uylukta; hızlanınca denge için yana açılır
    const thigh = [1.75 + 0.12 * hip, 27.35 + up * 0.75, 3.35], free = mixv(thigh, [1.0, 29.6 + 0.5 * Math.sin(p * 2), 5.6], Math.max(J * 0.7, G)), neck = [7.7 + 0.9 * Math.sin(pat * 22), 29.0 - 0.25 * Math.abs(Math.sin(pat * 22)), 2.5];
    let RR = mixv(free, R, two); if (pa) RR = mixv(RR, neck, E(pa));
    H0.left = L; H0.right = RR; H0.two = two; H0.slack = (still * 1.7 + W * 0.9 + 0.25 * J) * (1 - Math.max(br, re)); P.H = H0;
    return P;
  }
  /* yokuş dengesi ve refleks gövdeyi oynattıktan sonra: ayakları üzengiye bas (js/view3d.js) */
  function feet(p, w = 1) {
    const f = p.foot; if (!f) return;
    for (const s of [-1, 1]) leg(p, s, [f[0] - SEAT[0] - 1.0 * p.dig, f[1] - SEAT[1] + 0.35 * p.dig, s * (f[2] + 1.5 * p.open)], 0.34 + 0.1 * p.open, 0.18, w);
  }

  /* dizgin: elden boynun yanına, oradan gem halkasına. B: atın kemikleri, hl/hr: sol ve sağ elin dünyadaki yeri */
  const NECK = [10.9, 28.9, 2.75], BIT = [19.3, 28.15, 1.62], REIN = [0.24, 0.13, 0.08];
  function reins(out, B, hl, hr, slack) {
    const X = D3.M4.xform, neck = B.subarray(32, 48), head = B.subarray(48, 64);
    for (const s of [-1, 1]) {
      const a = s < 0 ? hl : hr, b = X(neck, [NECK[0], NECK[1] - 0.5 * slack, s * NECK[2]]), c = X(head, [BIT[0], BIT[1], s * BIT[2]]);
      out.push({ a, b, sag: 0.25 + 0.9 * slack, c: REIN, r: 0.2, n: 3 }, { a: b, b: c, sag: 0.1 + 0.5 * slack, c: REIN, r: 0.2, n: 3 });
    }
  }

  /* ---------------- biniş ve iniş ----------------
     k: 0 yerde, 1 eyerde; side: atın hangi yanında (−1 sol, 1 sağ). ground: yerdeki kök (eyerin çerçevesinde). Yakındaki ayak
     üzengiye girer, iki el eyer kaşında; öbür ayak yeri iter, bacak sağrının üstünden geçer, oturup dizgini toplar.
     Döner: { p: duruş, at: kökün yeri (eyerin çerçevesinde), grip: eller, foot: bacakların hedefi } */
  function mount(t, ph, k, side, ground, rideP) {
    const a = E((k - 0.16) / 0.36), b = E((k - 0.50) / 0.36), sit = E((k - 0.80) / 0.2);
    const stand = [-0.5, 20.3, side * 3.55];
    let at = mixv(ground, stand, a); at = mixv(at, SEAT, b); at[1] += 1.15 * Math.sin(Math.PI * b) + 0.5 * Math.sin(Math.PI * a) * (1 - b);
    const p = D3.POSE.mix(D3.POSE.stand(t, ph), rideP, sit), c = Math.sin(Math.PI * Math.min(1, k * 1.08));
    p.t = { 1: rideP.t[1].map(v => v * sit) };
    p[2] = mixv(p[2] || [0, 0, 0], [-side * 0.20 * (1 - b) - side * 0.12 * Math.sin(Math.PI * b), side * 0.22 * (1 - b), -0.30 - 0.26 * Math.sin(Math.PI * b)], Math.min(1, c * 1.15) * (1 - sit));
    p[3] = mixv(p[3] || [0, 0, 0], [0, side * 0.2 * (1 - b), 0.20], c * (1 - sit));
    // hedefler (binicinin ekseninde): üzengi ve yer
    const st = (s) => [STIRRUP[0] - at[0], STIRRUP[1] - at[1], s * STIRRUP[2] - at[2]], gr = (s) => [ground[0] - at[0] + 0.05, ground[1] - at[1] + 1.05, ground[2] - at[2] + s * 1.85];
    const n = E(k / 0.17), A = mixv(gr(side), st(side), n); A[1] += 1.6 * Math.sin(Math.PI * n) * (n < 1 ? 1 : 0); A[2] += side * 0.9 * Math.sin(Math.PI * n);
    leg(p, side, A, 0.22, 0.1);
    // öbür bacak: yerden iter, geriye ve yukarı açılıp sağrıyı aşar, öbür üzengiyi bulur
    const f = -side, sw = E((k - 0.36) / 0.22), over = E((k - 0.56) / 0.22), dn = E((k - 0.78) / 0.2), V = D3.LIVE_SK.piv[side < 0 ? 10 : 8];
    let F = mixv(gr(f), [V[0] - 0.6, V[1] - 7.7, V[2] + side * 0.4], E((k - 0.2) / 0.2));
    F = mixv(F, [-6.6, 30.4 - at[1], side * 1.4 - at[2] * 0.4], sw); F = mixv(F, [-5.2, 28.9 - at[1], -side * 4.4 - at[2]], over); F = mixv(F, st(f), dn);
    leg(p, f, F, 0.12 + 0.2 * dn, 0.1 - 0.5 * Math.sin(Math.PI * over));
    return { p, at, grip: E((k - 0.03) / 0.14) };
  }

  /* ---------------- araba sürücüsü ve yolcu ----------------
     Kalkışta ve arada bir dizgini şaklatır, frende geriye yaslanıp ayağını tahtaya dayar, tekerlek sekince oturduğu yerde hoplar */
  const teams = new WeakMap();
  function coach(p, w, t, ph, drives) {
    let S = teams.get(w); if (!S) teams.set(w, S = { t, v: w.mv || 0, a: 0, br: 0, fl: 0, nx: t + 5, y: 0, vy: 0, an: w.bang || 0, tn: 0 });
    const dt = clampN(t - S.t, 0, 0.1);
    if (t < S.t || t - S.t > 1) { S.t = t; S.v = w.mv || 0; S.a = S.br = S.fl = 0; S.nx = t + 5; }
    if (dt > 0) {
      const mv = w.mv || 0, a = (mv - S.v) / dt * 60; S.t = t; S.v = mv; S.a += (clampN(a, -300, 300) - S.a) * (1 - Math.exp(-dt * 6));
      S.br += (clampN((-S.a - 22) / 90, 0, 1) - S.br) * (1 - Math.exp(-dt * 7));
      if (mv > 0.12 && (S.a > 26 && t > S.nx - 4.5 || t > S.nx)) { S.fl = 0.001; S.nx = t + 6 + h1(Math.floor(t), ph) * 7; }
      if (S.fl) { S.fl += dt / 0.55; if (S.fl >= 1) S.fl = 0; }
      let da = (w.bang || 0) - S.an; da = Math.atan2(Math.sin(da), Math.cos(da)); S.an = w.bang || 0; S.tn += (clampN(da / dt / 0.9, -1, 1) - S.tn) * (1 - Math.exp(-dt * 5));
      S.vy += ((-S.y * 210 - S.vy * 13) + (Math.sin((w.phase || 0) * 1.7 + ph) * 14 + Math.sin((w.phase || 0) * 3.1) * 9) * Math.min(1, mv)) * dt; S.y += S.vy * dt;
    }
    const mv = Math.min(1, w.mv || 0), y = clampN(S.y, -0.5, 0.9), k = drives ? 1 : 0.8;
    p.t[1][1] += y * 1.6 * k; p[2][2] += S.br * 0.26 - y * 0.10; p[3][2] -= S.br * 0.14 - y * 0.12;
    if (S.br > 0.01) { p[8][2] -= 0.10 * S.br; p[9][2] += 0.42 * S.br; p[10][2] -= 0.06 * S.br; p[11][2] += 0.55 * S.br; }
    if (!drives) return { l: [0.2, 6.6, -4.9], r: [0.2, 6.6, 4.9], wl: 1, wr: 1, wave: 0 };
    // şaklatma: eller kalkar, sert iner; dalga kayış boyunca atlara gider
    const u = S.fl, lift = u ? (u < 0.42 ? E(u / 0.42) : 1 - E((u - 0.42) / 0.2)) : 0, tn = S.tn, bob = 0.32 * Math.sin((w.phase || 0) * 2) * mv;
    p[2][2] -= 0.12 * lift; p[3][2] += 0.05 * lift;
    const x = 5.1 + 0.5 * lift - 2.4 * S.br, h = 9.3 + 2.9 * lift + 1.0 * S.br;
    return { l: [x + bob * 0.4 - tn * 0.9, h + bob, -1.5], r: [x - bob * 0.4 + tn * 0.9, h - 0.3 - bob, 1.5], wl: 1, wr: 1, wave: u };
  }

  /* ---------------- otomobil ----------------
     Geri giderken sağ omzunun üstünden arkaya bakar, sağ eli yandaki koltuğun sırtına gider. Döner: 0–1 */
  const cars = new WeakMap();
  function motor(p, h, t) {
    let S = cars.get(h); if (!S) cars.set(h, S = { t, bk: 0 });
    const dt = clampN(t - S.t, 0, 0.1), on = h.back || (h.vf !== undefined && h.vf < -3) ? 1 : 0; S.t = t; S.bk += (on - S.bk) * (1 - Math.exp(-dt * 6));
    const k = E(S.bk); p[2][1] -= 0.46 * k; p[2][2] -= 0.05 * k; p[3][1] -= 0.95 * k; return k;
  }

  /* ---------------- makinist ----------------
     Kabinin camından yola sarkar, bir eli pencere kenarında; düdük çalarken içerideki ipe asılır, ara ara yanından geçtiği yere bakar.
     s: hangi camda (−1 sol, 1 sağ), wh: düdük (0–1), mv: 0–1 */
  function engineer(t, id, s, wh, mv) {
    const b = Math.sin(t * 1.4 + id), out = 0.55 + 0.45 * E((hold(t, 6.1, id, 0.14) - 0.25) / 0.4), look = hold(t, 3.7, id + 2, 0.16);
    const p = D3.POSE.stand(t, id), jolt = 0.012 * Math.sin(t * 17) * mv;
    p[2] = [s * (0.9 * out + jolt) * (1 - 0.5 * wh), -s * 0.18, -0.20 * out + 0.02 * b]; p[3] = [-s * 0.58 * out, -s * (0.1 + 0.75 * E((look - 0.62) / 0.12)), 0.06 + jolt];
    const near = {}, far = {}; D3.reach(near, s, [2.9, 11.2, s * 7.4]); for (const j in near) p[j] = near[j];                 // dirsek pencerenin kenarında
    D3.reach(far, -s, [1.6, 12.4 + 9.5 * wh, -s * 2.6]); for (const j in far) p[j] = far[j];
    return p;
  }

  /* ---------------- kürek ----------------
     Kürekçi kıça dönük oturur. ph: küreğin evresi; önce öne uzanır (kollar düz), kürek suya girer, bacaklarla iterek geriye
     yaslanır, kolları karna çeker, bilekleri kırıp öne döner. Döner: { p, sweep, dip } */
  function stroke(ph) {
    const f = ((ph / (Math.PI * 2)) % 1 + 1) % 1, pull = f < 0.46, u = pull ? E(f / 0.46) : 1 - E((f - 0.46) / 0.54);   // u: 0 öne uzanmış, 1 çekmiş
    const dip = pull ? Math.min(1, E(f / 0.07), E((0.46 - f) / 0.06)) : 0;
    return { u, dip, pull };
  }
  function row(t, ph, id, k) {
    const s = stroke(ph), u = 0.5 + (s.u - 0.5) * k, b = Math.sin(t * 1.5 + id), look = hold(t, 5.1, id, 0.14) > 0.62 ? 1 : 0;
    const p = { t: { 1: [-0.6 - 0.3 * u * k, -4.0, 0] }, 2: [0, 0, 0.02 * b + (-0.50 + 0.80 * u) * k - 0.06 * (1 - k)], 3: [0, look * 0.75 * k + 0.1 * Math.sin(t * 0.5), (0.30 - 0.42 * u) * k],
      8: [0.16, 0, 1.40 - 0.05 * u * k], 9: [0, 0, -1.12 + 0.24 * u * k], 10: [-0.16, 0, 1.40 - 0.05 * u * k], 11: [0, 0, -1.12 + 0.24 * u * k], 4: [0, 0, 1], 5: [0, 0, 0.5], 6: [0, 0, 1], 7: [0, 0, 0.5] };
    return p;
  }

  return { SEAT, STIRRUP, track, gaits, leg, ride, feet, reins, mount, coach, motor, engineer, stroke, row, hold, burst };
})();
