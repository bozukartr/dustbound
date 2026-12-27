'use strict';
/* =====================================================================
   FRONTIER'S END — ateşli silahla el işleri (3B): çekme, yerine koyma, doldurma
   Çekme      el kılıfa ya da omzun arkasına gider, silahı alır, hazır duruşa getirir; eskisini önce yerine koyar
   Doldurma   tabanca: namlu yukarı, boş kovanlar itilir, namlu aşağı, fişekler kemerden tek tek yuvaya
              karabina: tüfek göğüste çapraz, fişekler yan kapaktan; sonunda kol bir kez çekilir
              tek atımlık: takoz açılır, bir fişek, kapanır.  çifte: namlular kırılır, iki fişek, silkip kapatılır
              yay: el sırttaki kılıftan oku alır
   Kasabalılar da aynı hareketlerle silah çeker, doldurur, yerine koyar. Kural (süre, mermi) js/entities.js'dedir.
   Ölçüler kişinin ekseninde: x ileri, y yukarı, z sağ. Silahın kökü sağ elin kavradığı yerdir.
   ===================================================================== */
const Gunplay = (() => {
  const E = (q) => { q = q < 0 ? 0 : q > 1 ? 1 : q; return q * q * (3 - 2 * q); }, L = (a, b, k) => a + (b - a) * k, mix = (a, b, k) => [L(a[0], b[0], k), L(a[1], b[1], k), L(a[2], b[2], k)];
  const kind = (id) => { const k = id && WEAPONS[id] && WEAPONS[id].kind; return k === 'long' || k === 'pistol' ? k : null; };
  // silahın durduğu yer: elin gittiği nokta, silahın oradaki yönü ve eğimi
  const HIP = { p: [-0.7, 10.3, 4.5], yaw: 0, pitch: -1.45 }, BACK = { p: [-1.9, 20.0, 3.2], yaw: 0.15, pitch: 1.95 }, BELT = { p: [1.5, 10.4, -2.6], yaw: 1.2, pitch: -0.9 }, BAG = { p: [-1.8, 10.0, 3.9], yaw: -0.6, pitch: -0.4 };
  const stow = (id) => (kind(id) === 'pistol' ? HIP : kind(id) === 'long' || id === 'bow' ? BACK : id === 'knife' ? BELT : BAG);
  const T = { put: 0.17, reach: 0.11, turn: 0.05, draw: 0.21 };

  /* oyuncu: eldeki şey değişti mi? ok: eller serbest. Döner: { id: şu an elde görünen, w, p, yaw, pitch } ya da null */
  function swap(P, t, held, ok) {
    let S = P._sw; if (!S) Phys.hide(P, '_sw', S = { cur: ok ? held : null, prev: null, t0: -9, t });
    const gap = t - S.t > 0.4 || t < S.t; S.t = t;
    if (!ok || gap) { S.cur = ok ? held : null; S.prev = null; S.t0 = -9; return null; }
    if (held !== S.cur) { const u = t - S.t0, a = S.prev ? T.put : T.reach; S.prev = u < a ? S.prev : S.cur; S.cur = held; S.t0 = t; }
    const u = t - S.t0, a = S.prev ? T.put : T.reach, end = S.cur ? a + T.turn + T.draw : a + T.draw;
    if (u >= end || (P.gunShot && P.gunShot.t >= S.t0)) { if (u < end) S.t0 = -9; return null; }
    const A = stow(S.prev || S.cur), Z = stow(S.cur || S.prev), q = u < a ? 0 : E((u - a) / T.turn), o = S.o || (S.o = {});
    o.id = u < a ? S.prev : S.cur; o.w = u < a ? E(u / a) : 1 - E((u - a - (S.cur ? T.turn : 0)) / T.draw); o.p = mix(A.p, Z.p, q); const F = u < a ? A : Z; o.yaw = F.yaw; o.pitch = F.pitch; return o;
  }

  /* kasabalı: nişan alacaksa çeker, tehlike geçince yerine koyar. Döner: { id, kind, hand: elinde mi, w, p, yaw, pitch, lift, back } */
  const SHOW = new Set(['bandit', 'hunter', 'soldier', 'guard', 'target', 'rider', 'bounty']);
  function npc(e, st, t) {
    const id = e.weapon, k = kind(id); let S = e._gp; const want = !!k && (!!st.aim || !!st.reload), long = k === 'long' && (e.isLaw || e.hostile || SHOW.has(e.role));
    if (!k) { if (S) e._gp = null; return null; } if (!S) { if (!want && !long) return null; Phys.hide(e, '_gp', S = { d: 0, r: 0, t, last: -9, o: {} }); }
    const gap = t - S.t, dt = gap < 0 || gap > 0.12 ? 0.016 : gap; if (gap > 1.5 || gap < 0) { S.d = want ? 1 : 0; S.r = 0; } S.t = t; if (want) S.last = t;
    const on = want || t - S.last < 1.3 && t >= S.last; S.d = Math.max(0, Math.min(1, S.d + (on ? dt / 0.36 : -dt / 0.46)));
    const up = want && !st.reload && !(st.mv > 1.15) ? 1 : 0; S.r = Math.max(0, Math.min(1, S.r + (up ? dt * 8 : -dt * 6)));
    if (S.d <= 0 && !long && !on) { e._gp = null; return null; }
    const o = S.o, C = 0.42, F = stow(id); o.id = id; o.kind = k; o.hand = S.d > C; o.w = S.d <= 0 ? 0 : S.d < C ? E(S.d / C) : 1 - E((S.d - C) / (1 - C)); o.p = F.p; o.yaw = F.yaw; o.pitch = F.pitch; o.lift = o.hand ? E(S.r) * E((S.d - C) / (1 - C)) : 0; o.back = long && !o.hand; o.on = S.d > 0; return o;
  }

  /* ---------------- doldurma ----------------
     satır: ilerleme, silahın yeri xyz, yönü (+ sola), eğimi (+ namlu yukarı), yatması */
  const K = {
    pistol: [[0, 5.2, 14.0, 1.8, 0.05, 0.35, 0], [0.09, 5.5, 14.9, 0.5, 0.45, 1.05, -0.3], [0.27, 5.5, 15.2, 0.5, 0.45, 1.2, -0.3], [0.34, 5.3, 14.0, 0.6, 0.6, -0.18, -0.7], [0.87, 5.3, 14.1, 0.6, 0.6, -0.14, -0.7], [0.95, 5.7, 14.8, 1.6, 0.1, 0.55, 0], [1, 5.6, 14.4, 1.9, 0, 0.3, 0]],
    long: [[0, 3.4, 13.2, 2.4, 0.3, 0.2, 0], [0.08, 3.3, 13.5, 2.5, 0.72, 0.30, -0.6], [0.86, 3.3, 13.6, 2.5, 0.72, 0.32, -0.6], [0.92, 3.5, 13.8, 2.3, 0.55, 0.30, 0], [1, 3.4, 13.2, 2.4, 0.3, 0.2, 0]],
    single: [[0, 3.4, 13.2, 2.4, 0.3, 0.2, 0], [0.08, 3.4, 13.9, 2.2, 0.5, 0.14, -0.35], [0.88, 3.4, 13.9, 2.2, 0.5, 0.14, -0.35], [1, 3.4, 13.4, 2.4, 0.3, 0.2, 0]],
    shotgun: [[0, 3.4, 13.2, 2.4, 0.3, 0.2, 0], [0.09, 3.6, 13.9, 2.1, 0.45, 0.30, -0.1], [0.19, 3.6, 13.5, 2.1, 0.45, 0.22, -0.1], [0.83, 3.6, 13.5, 2.1, 0.45, 0.22, -0.1], [0.90, 3.6, 14.6, 2.1, 0.40, 0.42, 0], [1, 3.4, 13.2, 2.4, 0.3, 0.2, 0]],
  };
  const CART = [1.7, 10.6, 3.7];   // kemerdeki fişekler
  function key(R, q) { let i = 0; while (i < R.length - 2 && q > R[i + 1][0]) i++; const a = R[i], b = R[i + 1], k = E((q - a[0]) / (b[0] - a[0])), o = []; for (let j = 1; j < a.length; j++) o.push(L(a[j], b[j], k)); return o; }
  // silahın üstündeki nokta → kişinin ekseni
  function on(f, a, b, c) {
    const cr = Math.cos(f[5]), sr = Math.sin(f[5]), cp = Math.cos(f[4]), sp = Math.sin(f[4]), cy = Math.cos(f[3]), sy = Math.sin(f[3]), b1 = b * cr - c * sr, c1 = b * sr + c * cr, a2 = a * cp - b1 * sp, b2 = a * sp + b1 * cp;
    return [f[0] + a2 * cy + c1 * sy, f[1] + b2, f[2] - a2 * sy + c1 * cy];
  }
  const out = { w: 0, g: null, yaw: 0, pitch: 0, roll: 0, left: null, right: null, wl: 1, wr: 1, brk: 0, cart: null, wk: '' };
  function reload(r) {
    const q = r.q, wk = r.wk, o = out; o.wk = wk; o.brk = 0; o.cart = null; o.wl = 1; o.wr = 1; o.g = null;
    if (wk === 'bow') { const Q = [-1.6, 20.4, 2.8], N = [3.4, 15.8, 0.4]; o.w = E(q / 0.12) * (1 - E((q - 0.9) / 0.1)); o.right = q < 0.4 ? mix(N, Q, E(q / 0.36)) : mix(Q, N, E((q - 0.44) / 0.4)); o.left = null; o.wl = 0; return o; }
    const R = K[wk] || K.long, f = key(R, q), P = (a, b, c) => on(f, a, b, c), grip = P(0, 0, 0); o.w = E(q / 0.08) * (1 - E((q - 0.93) / 0.07)); o.g = f; o.yaw = f[3]; o.pitch = f[4]; o.roll = f[5];
    // n kez: yuvadan kemere, kemerden yuvaya; sonunda fişeği iter
    const trips = (a, b, n, slot, from) => {
      const s = Math.min(n - 1e-6, Math.max(0, (q - a) / (b - a) * n)), i = Math.floor(s), u = s - i, S = slot(i), Z = i ? slot(i - 1) : from;
      if (u > 0.42 && u < 0.94) o.cart = wk; return u < 0.38 ? mix(Z, CART, E(u / 0.38)) : u < 0.5 ? CART : u < 0.84 ? mix(CART, S, E((u - 0.5) / 0.34)) : S;
    };
    if (wk === 'pistol') {
      o.left = P(1.05, -0.35, -0.55); const rod = (k) => P(3.5 - 1.1 * k, 0.35, 0.5), gate = () => P(0.15, 1.05, 0.8);
      o.right = q < 0.05 ? grip : q < 0.11 ? mix(grip, rod(0), E((q - 0.05) / 0.06)) : q < 0.28 ? rod(Math.sin((q - 0.11) / 0.17 * Math.PI * 3) ** 2) : q < 0.86 ? trips(0.28, 0.86, r.n || 3, gate, rod(0)) : mix(gate(), grip, E((q - 0.86) / 0.06));
    } else if (wk === 'shotgun') {
      const b = E((q - 0.1) / 0.08) * (1 - E((q - 0.83) / 0.05)) * 0.6; o.brk = b; const hx = 1.4, hy = 0.35, c = Math.cos(-b), s = Math.sin(-b), x = 2.0, y = -0.15;
      o.left = P(hx + x * c - y * s, hy + x * s + y * c, 0); const slot = (i) => P(1.35, 1.35, i ? 0.35 : -0.25);
      o.right = q < 0.16 ? grip : q < 0.8 ? trips(0.16, 0.8, 2, slot, grip) : mix(slot(1), grip, E((q - 0.8) / 0.08));
    } else if (wk === 'single') {
      o.left = P(3.0, 0.1, 0); const blk = (k) => P(0.3 - 1.1 * k, 1.45, 0.35), slot = () => P(0.7, 1.4, 0.4);
      o.right = q < 0.06 ? grip : q < 0.12 ? mix(grip, blk(0), E((q - 0.06) / 0.06)) : q < 0.22 ? blk(E((q - 0.12) / 0.08)) : q < 0.72 ? trips(0.22, 0.72, 1, slot, blk(1)) : q < 0.86 ? mix(slot(), blk(0), 0.5) : mix(blk(0), grip, E((q - 0.86) / 0.07));
    } else {
      o.left = P(3.1, 0.1, 0); const slot = () => P(1.2, 0.8, 0.75), lev = (k) => P(0.15 + 0.7 * k, -0.7 - 1.0 * k, 0);
      o.right = q < 0.06 ? grip : q < 0.84 ? trips(0.06, 0.84, r.n || 3, slot, grip) : q < 0.88 ? mix(slot(), lev(0), E((q - 0.84) / 0.04)) : q < 0.95 ? lev(Math.sin((q - 0.88) / 0.07 * Math.PI)) : mix(lev(0), grip, E((q - 0.95) / 0.03));
    }
    return o;
  }
  /* doldururken baş işe eğilir, omuzlar toplanır */
  function body(p, r) { const w = r.w, h = p[3] || [0, 0, 0], c = p[2] || [0, 0, 0]; p[3] = [h[0], h[1] * (1 - w) + (r.wk === 'bow' ? 0 : 0.10) * w, h[2] - (r.wk === 'bow' ? 0 : 0.26) * w]; p[2] = [c[0], c[1] - (r.wk === 'pistol' ? 0 : 0.10) * w, c[2] - 0.05 * w]; }
  return { swap, npc, reload, body, kind, stow, T };
})();
