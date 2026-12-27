'use strict';
/* =====================================================================
   FRONTIER'S END — jestler (3B): kasabalıların gündelik hareketleri, oyuncunun sargısı ve merhemi
   Her jest gövdeyle oynanır: ağırlık bir bacağa geçer, omuz ve baş katılır, eller en son varır ve en son iner.
   Eller göğsün ekseninde hedef noktalara gider (js/models3d.js contactHands), ayaklar yerde kalır (POSE.plant).
   Süre ve seçim js/npcacts.js'dedir (ANIM_DUR); yeme, içme, sigara js/juice.js activityFrame'dedir. Ölçüler model birimi
   (x ileri, y yukarı, z sağ), kişi 22 birimdir. Çizim: js/view3d.js actors.
   ===================================================================== */
const Gest = (() => {
  const E = (q) => { q = q < 0 ? 0 : q > 1 ? 1 : q; return q * q * (3 - 2 * q); }, S = Math.sin, C = Math.cos, mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const o = { tw: 0, ln: 0, sd: 0, px: 0, py: 0, hy: 0, hp: 0, hr: 0, right: null, left: null, wr: 0, wl: 0, w: 0, k: '', u: 0 };
  const R = (x, y, z, w = 1) => { o.right = [x, y, z]; o.wr = w; }, Lh = (x, y, z, w = 1) => { o.left = [x, y, z]; o.wl = w; }, B = (tw, ln, sd, py = 0) => { o.tw = tw; o.ln = ln; o.sd = sd; o.py = py; }, H = (hy, hp, hr = 0) => { o.hy = hy; o.hp = hp; o.hr = hr; };
  // bir an süren vurgu: a'da başlar, b'de tepede, c'de biter
  const hit = (q, a, b, c) => E((q - a) / (b - a)) * (1 - E((q - b) / (c - b)));

  /* t: jestin başından beri geçen süre, D: toplam süre, f: kişinin kendi evresi */
  const G3 = {
    wave(t, D, f) { const w = S(t * 13), u = E(t / 0.35); B(0.10, -0.03, -0.07 * u, 0.15 * u); R(2.2, 23.9, 6.3 + 1.7 * w); H(0.05, 0.05, -0.10 + 0.03 * w); },
    point(t, D, f) { const u = E((t - 0.18) / 0.22), b = 0.5 * S(t * 7) * hit(t, 0.4, 0.9, D); B(0.30 * u - 0.12 * (1 - u), 0.10 * u, 0); R(3.6 + 4.5 * u + b * 0.4, 15.6 + 1.9 * u + b, 3.2 - 1.2 * u); Lh(0.5, 10.9, -3.5, 0.8); H(0, 0.02); o.px = 0.4 * u; },
    gesture(t, D, f) {   // konuşurken: üç ayrı el dili
      const v = Math.floor(Math.abs(f) * 7) % 3, a = t * 5.2 + f, p = Math.max(0, S(a)), n = S(t * 1.7 + f);
      if (v === 0) { R(5.0 + 1.6 * p, 13.8 + 2.4 * p, 3.0 + 0.7 * n); Lh(1.4, 10.6, -3.6, 0.5); B(0.08 + 0.10 * p, 0.05 * p, 0.03 * n); }
      else if (v === 1) { const q = Math.max(0, S(a * 0.8)); R(4.6 + 0.8 * q, 13.2 + 1.5 * q, 2.4 + 2.8 * q); Lh(4.6 + 0.8 * q, 13.0 + 1.4 * q, -2.4 - 2.8 * q); B(0.10 * n, 0.04, 0, 0.12 * q); }
      else { Lh(4.6, 13.6, -0.9); R(4.6 + 0.4 * n, 14.2 + 2.0 * Math.abs(S(a * 0.7)), 0.4); B(0.14, 0.06, 0.03 * n); o.hp = -0.1; }
      H(0.10 * n, -0.05 - 0.07 * p, 0.05 * n);
    },
    shrug(t, D, f) { const u = hit(t, 0.02, 0.34, D), z = 6.0 + 0.6 * u; B(0, -0.05 * u, 0.05 * u, 0.35 * u); R(3.4, 12.0 + 3.0 * u, z); Lh(3.4, 12.0 + 3.0 * u, -z); H(0.12 * u, 0.04 * u, 0.20 * u); },
    laugh(t, D, f) { const e = Math.max(0, 1 - t / Math.max(1, D)), b = S(t * 21) * (0.35 + 0.65 * e), k = hit(t, 0.35, 0.8, D * 0.85), back = 1 - k; B(0.04 * b, 0.42 * k - 0.16 * back, 0.03 * b, 0.35 * b - 0.6 * k); R(3.4, 12.4 + 0.3 * b, 1.0); const s = hit(t, 0.7, 0.92, 1.35); Lh(3.2 + 1.2 * s, 11.6 - 3.0 * s, -2.8 - 0.4 * s, 0.5 + 0.5 * s); H(0.06 * b, 0.20 * back - 0.10 * k, 0.05); },
    cross(t, D, f) { const n = S(t * 0.9 + f), g = S(t * 0.55 + f * 2); B(0.04 * g, -0.02, 0.05 * n, 0); R(3.0, 14.5, -2.1); Lh(3.5, 13.9, 2.0); H(0.42 * g, 0.02 + 0.03 * n); },
    hips(t, D, f) { const n = S(t * 0.8 + f), g = S(t * 0.6 + f * 2); B(0.06 * g, -0.06, 0.06 * n); R(0.2, 10.8, 3.7); Lh(0.2, 10.8, -3.7); H(0.40 * g, 0.04); },
    stretch(t, D, f) { const u = E(t / 0.7) * (1 - E((t - D + 0.75) / 0.6)), n = S(t * 2.2); B(0.05 * n * u, -0.20 * u, 0.12 * n * u, 0.5 * u); R(-0.6, 13 + 12.4 * u, 5.4 - 1.6 * u); Lh(-0.6, 13 + 12.0 * u, -5.4 + 1.6 * u); H(0.06 * n, 0.26 * u); },
    scratch(t, D, f) { const s = S(t * 24) * 0.45; B(0.06, 0.02, -0.05); R(-0.4 + s, 22.0 + s * 0.5, 2.3); H(-0.22, -0.05, -0.17); },
    watch(t, D, f) { const u = E((t - 0.25) / 0.4) * (1 - E((t - D + 0.6) / 0.4)); B(0.05, 0.05 * u, 0); R(1.9 + 2.9 * u, 11.0 + 3.6 * u, 2.4 - 1.5 * u); H(0.10 * u, -0.36 * u, 0); },
    read(t, D, f) { const l = (t * 0.9 + f) % 1; B(0, 0.05, 0.02 * S(t * 0.8)); R(5.0, 14.4, 1.5); Lh(5.0, 14.4, -1.5); H(-0.12 + 0.24 * l, -0.27, 0); },
    rub(t, D, f) {   // ellerini ovuşturur, arada avuçlarına hohlar
      const c = (t + f) % 2.8, b = hit(c, 1.7, 2.0, 2.7), s = S(t * 17) * 0.8 * (1 - b), sh = S(t * 31) * 0.05; B(sh, 0.12 + 0.05 * b, 0, -0.35 + sh); R(4.2 + s - 0.7 * b, 14.0 + 4.4 * b, 0.65); Lh(4.2 - s - 0.7 * b, 14.0 + 4.4 * b, -0.65); H(sh, -0.14 - 0.10 * b, 0); },
    pat(t, D, f) { const a = t * 3.6; B(0.22, 0.10 + 0.02 * S(a), 0); R(6.9 + 1.1 * S(a), 16.4 + 0.9 * C(a), 1.8); H(0.05, -0.05, 0.06); o.px = 0.3; },
    fan(t, D, f) { const s = S(t * 25); B(0, -0.05, 0.03); R(4.0, 18.4 + 0.4 * s, 2.2 + 1.0 * s); H(-0.08, 0.10, 0.05); },
    handsup(t, D, f) { const s = S(t * 23) * 0.10; B(0, -0.09, 0.02 * S(t * 2), 0); R(1.4 + s, 23.4, 4.9); Lh(1.4 - s, 23.2, -4.9); H(0.05 * S(t * 3), -0.03, 0); },
    chest(t, D, f) { const s = S(t * 4.6); B(0, -0.04 - 0.04 * s, 0, 0.1 * s); R(3.4, 15.6, 0.2); Lh(1.4, 10.8, -3.4, 0.4); H(0, 0.12 - 0.05 * E((t - D * 0.5) / 0.4), 0); },
    gasp(t, D, f) { const u = 1 - E(t / 0.22) * 0.5; B(0.03, -0.16 * u, 0, 0.3 * u); R(3.2, 19.6, 0.4); Lh(3.4, 15.0, -0.6); H(0.05 * S(t * 5), 0.03, 0); },
    cough(t, D, f) { const c = Math.pow(Math.max(0, S(t * 8.5)), 2) * (S(t * 2.1) > -0.4 ? 1 : 0.15); B(0, 0.24 + 0.24 * c, 0, -0.5 - 0.4 * c); R(3.6, 19.0 - 0.5 * c, 0.6); Lh(3.4, 12.8, -0.8); H(0, -0.12 - 0.16 * c, 0); },
    fist(t, D, f) { const s = S(t * 13), u = E(t / 0.25); B(0.18 * u + 0.05 * s, 0.13 * u, 0); R(3.6 + 0.9 * s, 20.2 + 1.2 * s, 5.2); Lh(1.8, 11.2, -4.2); H(0, -0.03 + 0.03 * s, 0); o.px = 0.5 * u; },
  };
  /* oyuncunun kendine baktığı işler: a.t, a.dur */
  const ACT = {
    bandage(u) {   // sol kol önde durur, sağ el sargıyı çevresinden dolar; ucunu çekip sıkar
      const w = E((u - 0.10) / 0.06), a = Math.min(1, Math.max(0, (u - 0.14) / 0.62)) * Math.PI * 2 * 3.5, k = Math.min(1, Math.max(0, (u - 0.14) / 0.62)), pull = hit(u, 0.78, 0.86, 0.96);
      Lh(5.6, 14.6 + 0.3 * S(a), 0.4); const c = [4.0 + 1.1 * k, 14.2, -1.8 + 1.3 * k], g = [c[0] + 1.9 * S(a), c[1] + 1.9 * C(a), c[2]]; const p = mix([2.2, 11.2, 3.4], g, w), q = mix(p, [6.2, 17.4, 3.4], pull); R(q[0], q[1], q[2]);
      B(0.06 + 0.10 * pull, 0.12, 0, -0.2); H(0.10, -0.36 + 0.10 * pull, 0.10 * pull); o.u = k;
    },
    rub(u) {   // merhem ya da sabun: sağ el sol kolu bilekten dirseğe ovar
      const s = 0.5 - 0.5 * C(Math.min(1, Math.max(0, (u - 0.14) / 0.72)) * Math.PI * 2 * 3), a = [5.4, 15.0, 0.6], b = [2.8, 14.2, -2.6], w = E((u - 0.04) / 0.10), q = mix([2.2, 12.0, 3.2], mix(a, b, s), w);
      Lh(5.7, 14.0, 0.8); R(q[0], q[1] + 0.4, q[2]); B(0.08 - 0.06 * s, 0.10, 0.02 * s, -0.15); H(-0.10 * s, -0.30, 0); o.u = u;
    },
  };
  const clear = () => { o.tw = o.ln = o.sd = o.px = o.py = o.hy = o.hp = o.hr = 0; o.right = o.left = null; o.wr = o.wl = 0; o.w = 0; o.u = 0; };
  /* kasabalının jesti (st.anim) ya da null: burada yazılı olmayanlar POSE.gesture'dadır */
  function sample(st, ph = 0) {
    const g = st.anim && !st.hatK && G3[st.anim]; if (!g) return null; clear();
    const t = st.animT || 0, D = Number.isFinite(st.animDur) ? st.animDur : 1e9; g(t, Math.min(D, 60), ph); o.k = st.anim; o.w = E(Math.min(t / 0.30, (D - t) / 0.36)); return o.w > 0.002 ? o : null;
  }
  function act(a) { const g = a && ACT[a.k]; if (!g) return null; clear(); const u = Math.min(1, a.t / a.dur); g(u); o.k = a.k; o.w = E(u / 0.12) * (1 - E((u - 0.90) / 0.10)); return o; }
  /* gövde, baş ve kalça; low: oturuyor ya da çökmüş (kalça yerinde kalır) */
  function body(p, q, low) {
    const w = q.w, c = p[2] || [0, 0, 0], h = p[3] || [0, 0, 0]; p[2] = [c[0] + q.sd * w, c[1] + q.tw * w, c[2] - q.ln * w]; p[3] = [h[0] - q.hr * w - q.sd * w * 0.6, h[1] * (1 - w * 0.7) - q.hy * w - q.tw * w * 0.8, h[2] * (1 - w * 0.5) + q.hp * w + q.ln * w * 0.5];
    if (!low) { const b = (p.t && p.t[1]) || [0, 0, 0]; p.t = p.t || {}; p.t[1] = [b[0] + q.px * w, b[1] + q.py * w - Math.abs(q.sd) * 2.2 * w, b[2] + q.sd * 7 * w]; }
  }
  /* aletle çalışmak: gövde, dizler ve iki el birlikte. k 0 yerde, 1 yukarıda; inişte hızlanır, yere değince bir an durur */
  const cyc = (ph) => (ph < 0.50 ? E(ph / 0.50) : ph < 0.58 ? 1 : ph < 0.74 ? 1 - ((ph - 0.58) / 0.16) ** 2 : 0);
  const TL = { w: 1, tw: 0, ln: 0, sd: 0, px: 0, py: 0, hy: 0, hp: 0, hr: 0, right: [0, 0, 0], left: [0, 0, 0], wr: 1, wl: 1, yaw: 0, pitch: 0, k: '' };
  function tool(id, t) {
    const o = TL, l = (a, b, k) => a + (b - a) * k; let gap = 2.6; o.k = id; o.hy = o.hr = 0;
    if (id === 'pickaxe') {   // baş üstünden indirir
      const k = cyc((t * 1.55) % 1), j = k * k; o.tw = l(0.22, -0.30, k); o.ln = l(0.58, -0.16, k); o.sd = 0.05 * k; o.px = l(0.9, -0.5, k); o.py = l(-1.5, 0.1, k); o.hp = l(-0.02, 0.05, k);
      o.right[0] = l(4.9, 0.8, j); o.right[1] = l(10.4, 21.8, k); o.right[2] = l(0.9, 2.0, k); o.pitch = l(-0.66, 2.05, k); o.yaw = -0.10;
    } else if (id === 'shovel') {   // saplar, kaldırır, yana savurur
      const p = (t * 0.95) % 1, dig = E(p / 0.16) * (1 - E((p - 0.24) / 0.22)), up = E((p - 0.26) / 0.22) * (1 - E((p - 0.72) / 0.24)), side = E((p - 0.46) / 0.14) * (1 - E((p - 0.74) / 0.22)); gap = 3.6;
      o.tw = 0.10 + 0.55 * side; o.ln = 0.30 + 0.24 * dig - 0.18 * up; o.sd = 0; o.px = 0.5 + 0.7 * dig - 0.4 * up; o.py = -0.9 - 0.9 * dig + 0.6 * up; o.hp = -0.05;
      o.right[0] = 2.0 + 1.3 * dig; o.right[1] = 13.4 - 1.9 * dig + 0.6 * up; o.right[2] = 2.4 - 0.8 * side; o.pitch = -0.72 - 0.16 * dig + 0.62 * up; o.yaw = -0.12 + 0.95 * side;
    } else return null;
    const c = Math.cos(o.pitch); o.left[0] = o.right[0] + c * Math.cos(o.yaw) * gap; o.left[1] = o.right[1] + Math.sin(o.pitch) * gap; o.left[2] = o.right[2] - c * Math.sin(o.yaw) * gap; return o;
  }
  /* balta: elleri js/view3d.js tutar, burada yalnız gövde. k: baltanın yüksekliği */
  function chop(k) { const o = TL, l = (a, b) => a + (b - a) * k; o.tw = l(0.30, -0.34); o.ln = l(0.34, -0.12); o.sd = 0.04 * k; o.px = l(0.9, -0.4); o.py = l(-1.2, 0.1); o.hy = 0; o.hr = 0; o.hp = 0; o.k = 'axe'; return o; }
  return { sample, act, body, tool, chop, cyc, G3, ACT };
})();
