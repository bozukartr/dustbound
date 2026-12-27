'use strict';
/* =====================================================================
   FRONTIER'S END — yakın dövüş hareketleri (3B): oyuncu ve kasabalılar
   Yumruk    gard; sol direkt, sağ direkt, sol kroşe, sağ aparkat (ardı ardına vurdukça zincirlenir)
   Bıçak     çapraz kesik, ters kesik, saplama
   Meşale    omuzdan aşağı, yandan savurma
   Dipçik    tüfekte dipçik çakma ve namluyla itme; tabancada kabzayla indirme
   Güç bacaktan gelir: arka ayak iter, kalça döner, omuz öne geçer, yumruk en son çıkar; sonra garda döner.
   Oyun kuralı (hasar, menzil, bekleme) Player.melee'dedir; burası yalnız görüntüdür. Ölçüler kişinin ekseninde
   (x ileri, y yukarı, z sağ), kişi 22 birimdir. Çizim: js/view3d.js actors.
   ===================================================================== */
const Strike = (() => {
  const E = (q) => { q = q < 0 ? 0 : q > 1 ? 1 : q; return q * q * (3 - 2 * q); };
  /* satır: süre, gövde dönüşü (+ sağ omuz önde), öne eğilme, yana yatma, kalça ileri, kalça yukarı, sağ el xyz, sol el xyz, [silahın yönü, eğimi] */
  const G_ = [-0.34, 0.12, 0, 0.2, -0.55, 4.2, 16.5, 1.7, 6.0, 17.2, -1.7];      // yumruk gardı
  const K_ = [-0.10, 0.16, 0, 0.2, -0.7, 5.6, 13.8, 2.6, 4.4, 15.6, -2.4, -0.15, 0.35];   // bıçak gardı: bıçak önde alçakta, sol el göğsü korur
  const T_ = [0.05, 0.05, 0, 0, -0.3, 4.6, 16.0, 3.6, 3.6, 14.6, -2.8, -0.3, -0.35];
  const R_ = [-0.35, 0.06, 0, 0, -0.35, 3.0, 12.2, 2.2, 0, 0, 0, 0.75, 0.55];       // tüfek göğüste çapraz
  const P_ = [-0.05, 0.05, 0, 0, -0.2, 4.6, 14.2, 2.8, 3.8, 14.4, -2.6, 0, 0.3];
  const M = {
    jab: { g: G_, T: 0.36, K: [[0.03, -0.30, 0.13, 0, 0.1, -0.7, 4.0, 16.6, 1.7, 5.2, 17.0, -1.9], [0.09, -0.66, 0.20, 0, 1.2, -0.7, 3.4, 16.9, 1.5, 10.9, 17.7, -0.3], [0.13, -0.68, 0.20, 0, 1.3, -0.7, 3.4, 16.9, 1.5, 11.0, 17.6, -0.3]] },
    cross: { g: G_, T: 0.44, K: [[0.045, -0.62, 0.10, 0.05, -0.3, -0.95, 2.5, 16.2, 2.6, 6.0, 17.4, -1.4], [0.11, 0.66, 0.26, -0.06, 1.7, -0.8, 11.4, 17.6, 0.2, 3.4, 16.4, -2.2], [0.16, 0.74, 0.28, -0.07, 1.8, -0.8, 11.3, 17.3, -0.2, 3.3, 16.3, -2.3]] },
    hook: { g: G_, T: 0.46, K: [[0.06, 0.38, 0.14, -0.10, 0.2, -1.15, 4.0, 16.8, 1.4, 2.4, 15.4, -5.6], [0.13, -0.62, 0.18, 0.06, 0.9, -0.6, 3.6, 16.9, 1.6, 8.4, 18.0, -0.6], [0.19, -0.98, 0.16, 0.08, 0.9, -0.6, 3.4, 16.8, 1.8, 6.4, 18.0, 3.0]] },
    upper: { g: G_, T: 0.50, K: [[0.075, -0.52, 0.38, 0.14, 0.4, -2.1, 3.0, 10.8, 3.2, 5.2, 16.0, -1.8], [0.15, 0.50, 0.02, -0.06, 1.3, 0.1, 7.6, 18.2, 0.9, 3.6, 16.2, -2.4], [0.21, 0.62, -0.10, -0.08, 1.2, 0.3, 6.4, 21.2, 0.4, 3.4, 15.8, -2.6]] },
    slash: { g: K_, T: 0.46, K: [[0.07, -0.72, 0.02, 0.06, -0.2, -0.6, 1.0, 19.2, 6.2, 5.0, 15.4, -1.8, -1.2, 0.95], [0.135, 0.26, 0.26, -0.04, 1.4, -0.9, 10.2, 16.6, 1.4, 3.0, 14.8, -3.2, -0.25, 0.15], [0.20, 0.86, 0.34, -0.06, 1.5, -1.1, 6.4, 12.0, -4.6, 1.6, 13.6, -4.4, 0.95, -0.35]] },
    back: { g: K_, T: 0.46, K: [[0.07, 0.80, 0.16, -0.05, 0.2, -0.8, 3.0, 15.4, -4.8, 2.2, 14.2, -4.2, 1.5, 0.1], [0.135, 0.18, 0.20, 0, 1.2, -0.7, 10.4, 16.8, 0.4, 3.4, 15.0, -3.2, 0.35, 0.1], [0.20, -0.60, 0.12, 0.05, 1.1, -0.6, 5.8, 17.6, 7.2, 4.6, 15.4, -2.2, -1.1, 0.25]] },
    stab: { g: K_, T: 0.44, K: [[0.065, -0.66, 0.10, 0.04, -0.3, -1.0, 0.6, 13.2, 4.2, 5.6, 16.0, -1.4, 0, 0.1], [0.125, 0.70, 0.30, -0.05, 2.1, -1.2, 11.8, 15.4, 0.3, 2.6, 14.8, -3.4, 0, 0.05], [0.18, 0.76, 0.32, -0.05, 2.2, -1.2, 11.9, 15.2, 0.2, 2.5, 14.7, -3.5, 0, 0]] },
    club: { g: T_, T: 0.58, K: [[0.10, -0.55, -0.16, 0.05, -0.5, -0.1, -0.4, 21.6, 4.4, 5.4, 16.0, -1.8, 0.1, 0.75], [0.17, 0.30, 0.24, 0, 1.4, -0.7, 8.8, 18.6, 1.6, 2.8, 14.6, -3.2, 0, -0.6], [0.24, 0.60, 0.42, 0, 1.6, -1.2, 8.6, 12.2, 0.2, 2.0, 13.6, -3.8, 0, -1.4]] },
    sweep: { g: T_, T: 0.58, K: [[0.10, -0.85, 0.02, 0.06, -0.3, -0.4, 1.0, 17.2, 7.2, 5.0, 15.6, -1.8, -1.2, -0.7], [0.17, 0.20, 0.18, 0, 1.2, -0.7, 9.6, 16.2, 1.6, 2.6, 14.6, -3.4, -0.2, -1.1], [0.24, 0.90, 0.24, -0.04, 1.3, -0.8, 6.0, 15.0, -5.2, 0.8, 14.0, -4.6, 1.0, -1.1]] },
    butt: { g: R_, T: 0.56, long: 1, K: [[0.09, -0.72, 0.04, 0.05, -0.5, -0.8, 0.8, 12.6, 4.0, 0, 0, 0, 0.55, 0.62], [0.16, 0.52, 0.24, -0.04, 1.8, -0.8, 7.2, 14.6, 1.6, 0, 0, 0, 0.95, 1.75], [0.23, 0.66, 0.26, -0.05, 1.9, -0.8, 7.6, 16.0, 0.8, 0, 0, 0, 1.0, 2.05]] },
    shove: { g: R_, T: 0.52, long: 1, K: [[0.08, -0.40, 0.00, 0, -0.5, -0.9, 0.4, 13.4, 3.4, 0, 0, 0, 0.10, 0.12], [0.15, 0.16, 0.24, 0, 1.9, -0.9, 4.8, 15.0, 2.2, 0, 0, 0, 0.12, 0.06], [0.21, 0.20, 0.26, 0, 2.0, -0.9, 5.0, 15.0, 2.1, 0, 0, 0, 0.12, 0.04]] },
    whip: { g: P_, T: 0.50, K: [[0.085, -0.58, -0.06, 0.05, -0.3, -0.3, 0.8, 21.4, 4.6, 5.4, 15.6, -1.8, 0.25, 1.35], [0.15, 0.40, 0.24, 0, 1.4, -0.8, 9.0, 18.0, 1.0, 3.0, 14.4, -3.2, 0.1, 0.75], [0.21, 0.66, 0.36, -0.03, 1.5, -1.1, 8.0, 13.2, -0.8, 2.2, 13.6, -3.8, 0.35, 0.2]] },
  };
  const CHAIN = { fists: ['jab', 'cross', 'hook', 'upper'], knife: ['slash', 'back', 'stab'], torch: ['club', 'sweep'], long: ['butt', 'shove'], pistol: ['whip'] };
  const GUARD = { fists: G_, knife: K_, torch: T_, long: R_, pistol: P_ }, STAY = { fists: 1.5, knife: 1.1, torch: 0.5, long: 0.25, pistol: 0.2 };

  /* vuruş başlar: kind silahın türü. Kasabalılar sırayı biraz karıştırır */
  function start(e, kind = 'fists') {
    const C = CHAIN[kind] || CHAIN.fists, t = G.t, S = e._stk, same = S && S.kind === kind && t - S.t0 < 1.3 && t >= S.t0;
    let i = same ? (S.i + 1) % C.length : 0; if (e !== G.player && C.length > 2 && Math.random() < 0.4) i = Math.floor(Math.random() * C.length);
    const w = S && t - S.t1 < 0.25 && t >= S.t1 ? S.w : 0; let from = null; if (same && w > 0.4) from = S.v;   // önceki vuruşun kaldığı yerden bağlanır
    Phys.hide(e, '_stk', { kind, i, k: C[i], t0: t, w, t1: t, v: null, from, gd: t + M[C[i]].T + STAY[kind], up: 1 });
  }
  /* gardda dur (vurmadan): kavgacılar her karede çağırır */
  function guard(e, kind = 'fists') {
    const t = G.t, S = e._stk; if (S && S.kind === kind && t - S.t1 < 1) { S.gd = Math.max(S.gd, t + 0.2); return; }
    Phys.hide(e, '_stk', { kind, i: -1, k: null, t0: t - 9, w: 0, t1: t, v: null, from: null, gd: t + 0.2, up: 1 });
  }
  const at = (a, b, q) => { const o = new Array(13); for (let j = 0; j < 13; j++) { const x = a[j] || 0; o[j] = x + ((b[j] || 0) - x) * q; } return o; };
  /* o anki duruş; dövüşmüyorsa null. mv: yürüyüş hızı */
  function sample(e, t, mv = 0) {
    const S = e && e._stk; if (!S) return null;
    const dt = Math.max(0, Math.min(0.1, t - S.t1)); if (t < S.t1 - 0.01 || t - S.t1 > 0.6) { e._stk = null; return null; } S.t1 = t;
    const m = S.k && M[S.k], u = t - S.t0, hit = !!m && u < m.T, run = Math.max(0, Math.min(1, (mv - 0.85) / 0.3));
    const want = hit ? 1 : t < S.gd ? 1 - run : 0; S.w += Math.max(-dt * 4.2, Math.min(dt * (hit ? 22 : 9), want - S.w));
    if (S.w <= 0 && !hit && t >= S.gd) { e._stk = null; return null; }
    const g = GUARD[S.kind]; let v;
    if (hit) {   // garddan gerilme, vuruş (hızlanarak), garda dönüş (yavaşlayarak)
      const K = m.K, a0 = S.from || g; let i = 0; while (i < K.length && u >= K[i][0]) i++;
      if (i === 0) v = at(a0, K[0].slice(1), E(u / K[0][0])); else if (i < K.length) { const q = (u - K[i - 1][0]) / (K[i][0] - K[i - 1][0]); v = at(K[i - 1].slice(1), K[i].slice(1), i === 1 ? q * (0.55 + 0.45 * q) : 1 - (1 - q) * (1 - q)); } else { const L = K[K.length - 1]; v = at(L.slice(1), g, E((u - L[0]) / (m.T - L[0]))); }
    } else {   // gardda canlı durur: ağırlık ayaktan ayağa, eller hafifçe oynar
      v = at(g, g, 0); const p = (e.id || 0) * 1.7, s = Math.sin(t * 5.2 + p), c = Math.sin(t * 3.1 + p * 2); v[4] += 0.22 * s; v[3] += 0.25 * c; v[6] += 0.28 * s; v[9] += 0.28 * Math.sin(t * 5.2 + p + 0.7); v[5] += 0.3 * c; v[8] -= 0.25 * c; v[2] += 0.02 * c;
    }
    S.v = v; const w = E(S.w), long = S.kind === 'long';
    if (long) { const y = v[11], q = v[12], d = 5.4; v[8] = v[5] + Math.cos(q) * Math.cos(y) * d; v[9] = v[6] + Math.sin(q) * d + 0.3; v[10] = v[7] - Math.cos(q) * Math.sin(y) * d; }
    const o = S.o || (S.o = { frame: null, left: [0, 0, 0], right: [0, 0, 0], wl: 0, wr: 0, gun: { yaw: 0, pitch: 0, roll: 0 } });
    o.w = w; o.kind = S.kind; o.hit = hit; o.tw = v[0]; o.ln = v[1]; o.sd = v[2]; o.px = v[3]; o.py = v[4]; o.right[0] = v[5]; o.right[1] = v[6]; o.right[2] = v[7]; o.left[0] = v[8]; o.left[1] = v[9]; o.left[2] = v[10]; o.gun.yaw = v[11] || 0; o.gun.pitch = v[12] || 0; o.wl = o.wr = 1; o.long = long;
    return o;
  }
  /* gövde ve kalça: ayaklar POSE.plant ile yerde kalır (m.fs: sol ayak önde açıklık) */
  function body(p, q, m) {
    const w = q.w, c = p[2] || [0, 0, 0], h = p[3] || [0, 0, 0], still = 1 - Math.min(1, m.mv * 2);
    p[2] = [c[0] + q.sd * w, c[1] * (1 - w) + q.tw * w, c[2] * (1 - w * 0.6) - q.ln * w]; p[3] = [h[0] * (1 - w), h[1] * (1 - w) - q.tw * w * 0.92, h[2] * (1 - w * 0.6) + q.ln * w * 0.7];
    const b = (p.t && p.t[1]) || [0, 0, 0]; p.t = p.t || {}; p.t[1] = [b[0] + q.px * w * still, b[1] + q.py * w * (0.4 + 0.6 * still), b[2]]; m.fs = w * still * (q.kind === 'fists' || q.kind === 'long' ? 1 : 0.8);
  }
  return { start, guard, sample, body, M, CHAIN };
})();
