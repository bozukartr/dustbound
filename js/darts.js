'use strict';
/* ==========================================================
   FRONTIER'S END — dart (salon, kumarhane ve cantinalarda duvardaki tahta)
   - Nişan: halka, dartın gidebileceği alanı gösterir. Basılı tutunca el durulur, halka küçülür ve kamera yaklaşır; çok
     beklenirse el yorulur, halka yeniden büyür. Bırakınca dart atılır. Farede imleç, dokunmatikte parmak gezdirme (bağıl:
     parmak tahtayı kapatmaz), tuşlarda yönler ve onay.
   - 301: 301'den geriye, tam sıfıra ilk inen kazanır (sıfırı aşan tur sayılmaz). Sayı Toplama: beş tur, en çok sayı.
     Saat Turu: sırayla 1'den 12'ye.
   - Sarhoşluk halkayı büyütür. Bahis büyüdükçe rakip ustalaşır. Birim: milimetre, tahtanın ortası (0, 0).
   ========================================================== */
const DART_BETS = [0.25, 0.5, 1];
const DART_MODES = () => ({ 301: '301', sum: Tr('Sayı Toplama'), clock: Tr('Saat Turu') });

const DT = {
  N: [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5],
  R: { bull: 7, ring: 17, t0: 96, t1: 108, d0: 159, d1: 171, edge: 226 },
  SKILL: [24, 17, 12],   // bahse göre rakibin sapması (mm)
  STEADY: 0.85, HOLD: 1.5, ROUNDS: 5, CLOCK: 12,
  /* Hazır haritadaki salon, kumarhane ve cantinaların arka duvarına tahtayı asar (plandaki 'φ' yeri doluysa boş bir karoya).
     Harita dosyası ve kayıt değişmez: tahta her yüklemede asılır, üstünden geçilir */
  mount(w) {
    for (const b of w.buildings) {
      if (!['saloon', 'gambling', 'cantina'].includes(b.type) || !b.enter || b.facing || b.rotatedPlan) continue;
      const P = INT_PLANS[b.type], L = b.lay && (P[b.lay[0] === 'r' ? 'rich' : 'std'] || [])[+b.lay.slice(1)], k = L ? L.m[0].indexOf('φ') + 1 : 0, at = (x, y) => (b.y + y) * WW + b.x + x, sx = b.staff ? (b.staff.x >> 4) - b.x : -9;
      const ok = (x) => x > 0 && x < b.w - 1 && !w.obj[at(x, 1)] && !SOLID_O[w.obj[at(x, 2)]] && !(w._authored && w._authored.cells.has(at(x, 1)));
      if (Array.from({ length: b.w - 2 }, (_, x) => w.obj[at(x + 1, 1)]).includes(O.DARTBOARD)) continue;
      const x = ok(k) ? k : Array.from({ length: b.w - 2 }, (_, i) => i + 1).filter(i => ok(i) && Math.abs(i - sx) > 1).sort((p, q) => Math.abs(q - sx) - Math.abs(p - sx))[0]; if (x) w.obj[at(x, 1)] = O.DARTBOARD;
    }
  },
  /* Noktanın sayısı: { n, k (kat), p (puan) } */
  score(x, y) {
    const d = Math.hypot(x, y), R = this.R; if (d > R.d1) return { n: 0, k: 0, p: 0 };
    if (d <= R.bull) return { n: 25, k: 2, p: 50 }; if (d <= R.ring) return { n: 25, k: 1, p: 25 };
    const a = (Math.atan2(x, -y) + TAU + Math.PI / 20) % TAU, n = this.N[Math.floor(a / (Math.PI / 10)) % 20], k = d >= R.t0 && d <= R.t1 ? 3 : d >= R.d0 ? 2 : 1; return { n, k, p: n * k };
  },
  /* n sayısının k katlı bölgesinin ortası */
  spot(n, k = 1) { if (n === 25) return [0, 0]; const a = this.N.indexOf(n) * Math.PI / 10, R = this.R, r = k === 3 ? (R.t0 + R.t1) / 2 : k === 2 ? (R.d0 + R.d1) / 2 : 134; return [Math.sin(a) * r, -Math.cos(a) * r]; },
  /* Basılı tutma süresine göre halkanın yarıçapı (dartların %95'i içine düşer) */
  spread(t, drunk = 0) { const k = 1 + drunk / 100 * 1.4, s = clamp(t / this.STEADY, 0, 1), e = 1 - (1 - s) * (1 - s); return (52 - 27 * e + Math.max(0, t - this.STEADY - this.HOLD) * 9) * k; },
  gauss() { let u = 0; while (!u) u = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * Math.random()); },
  land(x, y, sd) { return [x + this.gauss() * sd, y + this.gauss() * sd]; },
  fresh: (mode) => ({ mode, sc: mode === '301' ? [301, 301] : mode === 'clock' ? [1, 1] : [0, 0], rounds: [[], []], cur: 0, turn: 0, from: 0, n: 0 }),
  /* Bir dartın sonucu: { bust, win, got }. g.n turdaki dart sayısı */
  apply(g, h) {
    const w = g.turn; if (!g.n) { g.from = g.sc[w]; g.cur = 0; } g.n++;
    if (g.mode === '301') { if (h.p > g.sc[w]) { g.sc[w] = g.from; g.cur = 0; return { bust: true }; } g.sc[w] -= h.p; g.cur += h.p; return { win: g.sc[w] === 0, got: h.p > 0 }; }
    if (g.mode === 'clock') { if (h.n !== g.sc[w]) return {}; g.sc[w]++; g.cur++; return { win: g.sc[w] > this.CLOCK, got: true }; }
    g.sc[w] += h.p; g.cur += h.p; return { got: h.p > 0 };
  },
  /* Tur biter: sıra döner. Sayı Toplama'da son turda önde olan kazanır (eşitlikte birer tur daha): kazananı ya da null */
  endTurn(g) {
    g.rounds[g.turn].push(g.cur); g.turn = 1 - g.turn; g.n = 0; g.cur = 0;
    if (g.mode === 'sum' && !g.turn && g.rounds[0].length >= this.ROUNDS && g.sc[0] !== g.sc[1]) return g.sc[0] > g.sc[1] ? 0 : 1;
    return null;
  },
  /* Rakibin hedefi */
  target(g, sd) {
    const s = g.sc[g.turn]; if (g.mode === 'clock') return this.spot(s);
    if (g.mode === 'sum' || s > 60) return sd > 15 ? this.spot(pick([20, 19]), 1) : this.spot(20, 3);
    if (s <= 20) return this.spot(s); if (s === 25 || s === 50) return [0, 0]; if (s <= 40 && s % 2 === 0 && sd < 10) return this.spot(s / 2, 2);
    return this.spot(clamp(s - 20, 1, 20) > 12 ? 20 : Math.min(20, Math.max(1, s - pick([10, 14, 16, 20].filter(v => s - v > 0 && s - v <= 20)))));
  },
};

/* ---------------- görünüm ---------------- */
const DTV = {
  /* Tahta, çevresinde sayılar: S piksel/mm, merkez ortada */
  board(S) {
    const Q = 236, n = Math.ceil(Q * 2 * S), cv = makeCanvas(n, n), g = cv.getContext('2d'), R = DT.R, INK = '#1c110a'; g.setTransform(S, 0, 0, S, n / 2, n / 2);
    const ring = (a, b, i, c) => { const m = (i - 0.5) * Math.PI / 10 - Math.PI / 2; g.beginPath(); g.arc(0, 0, b, m, m + Math.PI / 10); g.arc(0, 0, a, m + Math.PI / 10, m, true); g.closePath(); g.fillStyle = c; g.fill(); };
    const circ = (r, c, w, s) => { g.beginPath(); g.arc(0, 0, r, 0, TAU); if (c) { g.fillStyle = c; g.fill(); } if (s) { g.lineWidth = w; g.strokeStyle = s; g.stroke(); } };
    circ(R.edge, '#2b1a10'); circ(R.edge - 2, null, 2.4, 'rgba(236,190,120,0.35)'); circ(R.edge - 5, '#1d1511'); circ(R.edge, null, 2.6, INK);
    for (let i = 0; i < 20; i++) { const d = i % 2 === 0; ring(R.ring, R.t0, i, d ? '#2a211b' : '#e6d3a6'); ring(R.t1, R.d0, i, d ? '#2a211b' : '#e6d3a6'); ring(R.t0, R.t1, i, d ? '#a8321f' : '#2f6a42'); ring(R.d0, R.d1, i, d ? '#a8321f' : '#2f6a42'); }
    // karaağaç dokusu ve eski dart delikleri
    g.save(); g.beginPath(); g.arc(0, 0, R.d1, 0, TAU); g.clip();
    for (let k = 0; k < 120; k++) { const y = -R.d1 + k * R.d1 / 60; g.strokeStyle = k % 3 ? 'rgba(60,30,10,0.13)' : 'rgba(255,236,190,0.08)'; g.lineWidth = 0.4 + hash2(k, 3, 7) * 1.2; g.beginPath(); g.moveTo(-R.d1, y); for (let x = -R.d1; x <= R.d1; x += 24) g.lineTo(x, y + (hash2(k, x + 200, 9) - 0.5) * 3.4 + Math.sin(x / 46 + k / 9) * 1.8); g.stroke(); }
    for (let k = 0; k < 190; k++) { const a = hash2(k, 1, 4) * TAU, r = Math.pow(hash2(k, 2, 4), 0.7) * (k % 3 ? 150 : 108); g.fillStyle = k % 2 ? 'rgba(20,10,4,0.5)' : 'rgba(255,240,205,0.22)'; g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, 0.55 + hash2(k, 5, 4) * 0.5, 0, TAU); g.fill(); }
    const l = g.createRadialGradient(-50, -80, 10, 0, 0, R.d1 * 1.15); l.addColorStop(0, 'rgba(255,232,170,0.2)'); l.addColorStop(0.5, 'rgba(255,232,170,0)'); l.addColorStop(0.5, 'rgba(20,8,0,0)'); l.addColorStop(1, 'rgba(20,8,0,0.34)'); g.fillStyle = l; g.fillRect(-Q, -Q, Q * 2, Q * 2); g.restore();
    circ(R.ring, '#2f6a42', 1.6, INK); circ(R.bull, '#a8321f', 1.6, INK);
    // teller
    g.lineCap = 'round'; for (const [w, c] of [[2, INK], [0.8, '#c9b88c']]) { g.lineWidth = w; g.strokeStyle = c; for (let i = 0; i < 20; i++) { const a = (i + 0.5) * Math.PI / 10; g.beginPath(); g.moveTo(Math.sin(a) * R.ring, -Math.cos(a) * R.ring); g.lineTo(Math.sin(a) * (R.d1 + 4), -Math.cos(a) * (R.d1 + 4)); g.stroke(); } for (const r of [R.t0, R.t1, R.d0, R.d1]) circ(r, null, w, c); }
    g.fillStyle = '#ecd9a8'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '27px Rye, Georgia, serif'; for (let i = 0; i < 20; i++) { const a = i * Math.PI / 10; g.fillText(String(DT.N[i]), Math.sin(a) * 196, -Math.cos(a) * 196 + 1.5); }
    return cv;
  },
  /* Arka plan: tahta kaplı duvar, dart tahtasının altlığı, lamba ışığı, kara tahta */
  wall(V) {
    const { w, h, q } = V, cv = makeCanvas(Math.round(w * q), Math.round(h * q)), g = cv.getContext('2d'), INK = '#1c110a'; g.scale(q, q); const pw = h < 420 ? 46 : 74;
    for (let i = 0, x = -pw * 0.4; x < w; i++, x += pw) {
      g.fillStyle = shadeHex('#5d3b23', (hash2(i, 2, 8) - 0.5) * 0.16); g.fillRect(x, 0, pw + 1, h);
      for (let k = 0; k < 9; k++) { const a = x + (k + hash2(i, k, 3)) * pw / 9; g.strokeStyle = k % 3 ? 'rgba(28,14,6,0.26)' : 'rgba(222,164,98,0.14)'; g.lineWidth = 0.6 + hash2(k, i, 7) * 1.1; g.beginPath(); g.moveTo(a, 0); for (let y = 0; y <= h; y += 40) g.lineTo(a + Math.sin(y / 60 + k + i * 2) * 1.8, y); g.stroke(); }
      if (i % 2) { const y = h * (0.2 + hash2(i, 9, 1) * 0.6), kx = x + pw * (0.3 + hash2(i, 8, 1) * 0.4); g.strokeStyle = 'rgba(24,12,5,0.55)'; g.lineWidth = 1.1; for (const r of [2.2, 4.4, 6.8]) { g.beginPath(); g.ellipse(kx, y, r * 0.6, r, 0, 0, TAU); g.stroke(); } }
      g.fillStyle = INK; g.fillRect(x - 0.9, 0, 1.8, h); g.fillStyle = 'rgba(240,196,130,0.16)'; g.fillRect(x + 1.2, 0, 1, h); for (const y of [h * 0.06, h * 0.94]) for (const d of [0.22, 0.78]) { g.fillStyle = '#20140c'; g.beginPath(); g.arc(x + pw * d, y, 1.6, 0, TAU); g.fill(); }
    }
    const l = g.createRadialGradient(V.bx, V.by - h * 0.1, h * 0.1, V.bx, V.by, Math.max(w * 0.75, h)); l.addColorStop(0, 'rgba(255,214,140,0.3)'); l.addColorStop(0.45, 'rgba(255,214,140,0)'); l.addColorStop(0.45, 'rgba(8,4,2,0)'); l.addColorStop(1, 'rgba(8,4,2,0.62)'); g.fillStyle = l; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(8,4,2,0.4)'; g.beginPath(); g.arc(V.bx + 5 * V.s, V.by + 9 * V.s, 229 * V.s, 0, TAU); g.fill();
    // kara tahta
    const C = V.ch; g.fillStyle = 'rgba(8,4,2,0.4)'; g.fillRect(C.x + 4, C.y + 6, C.w, C.h); g.fillStyle = '#6b4526'; g.fillRect(C.x, C.y, C.w, C.h); g.lineWidth = 2; g.strokeStyle = INK; g.strokeRect(C.x, C.y, C.w, C.h); const f = h < 420 ? 6 : 11; g.fillStyle = '#27302b'; g.fillRect(C.x + f, C.y + f, C.w - f * 2, C.h - f * 2); g.strokeRect(C.x + f, C.y + f, C.w - f * 2, C.h - f * 2);
    g.save(); g.beginPath(); g.rect(C.x + f, C.y + f, C.w - f * 2, C.h - f * 2); g.clip(); for (let k = 0; k < 26; k++) { const a = hash2(k, 4, 2), b = hash2(k, 5, 2); g.strokeStyle = 'rgba(236,240,230,0.035)'; g.lineWidth = 6 + hash2(k, 6, 2) * 16; g.beginPath(); g.moveTo(C.x + a * C.w, C.y + b * C.h); g.quadraticCurveTo(C.x + a * C.w + 40, C.y + b * C.h - 14, C.x + a * C.w + 90, C.y + b * C.h + 8); g.stroke(); } g.restore();
    return cv;
  },
  /* Tebeşirle skor: iki sütun, eski sayılar çizili */
  chalk(g, V, st) {
    const C = V.ch, G = st.g, sm = V.h < 420, cx = C.x + C.w / 2, top = C.y + (sm ? 26 : 46), big = sm ? 34 : 56, ink = 'rgba(240,240,228,0.92)', F = (s) => `${s}px "IM Fell English SC", Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeStyle = 'rgba(240,240,228,0.6)'; g.lineWidth = sm ? 1.4 : 2;
    g.beginPath(); g.moveTo(cx, C.y + (sm ? 14 : 26)); g.quadraticCurveTo(cx + 1.6, C.y + C.h / 2, cx - 0.6, C.y + C.h - (sm ? 14 : 26)); g.moveTo(C.x + (sm ? 14 : 26), top + (sm ? 13 : 22)); g.quadraticCurveTo(cx, top + (sm ? 11 : 19), C.x + C.w - (sm ? 14 : 26), top + (sm ? 14 : 23)); g.stroke();
    for (let i = 0; i < 2; i++) {
      const x = cx + (i ? 1 : -1) * C.w * 0.235, on = st.phase !== 'bet' && st.phase !== 'over' && G.turn === i; g.fillStyle = on ? '#ffe08a' : ink; g.font = F(sm ? 17 : 26); g.fillText(i ? st.first : Tr('Sen'), x, top, C.w * 0.4);
      const v = G.sc[i], L = G.rounds[i], y0 = top + (sm ? 40 : 68), show = sm ? 4 : 5; g.fillStyle = ink; g.font = F(big); g.fillText(G.mode === 'clock' ? (v > DT.CLOCK ? '✓' : String(v)) : String(v), x, y0);
      g.font = F(sm ? 17 : 25); L.slice(-show).forEach((p, k) => { g.globalAlpha = 0.62; g.fillText(G.mode === 'clock' ? '•'.repeat(p) || '–' : p ? (G.mode === '301' ? '−' : '+') + p : '–', x, y0 + (sm ? 33 : 54) + k * (sm ? 21 : 32)); }); g.globalAlpha = 1;
    }
  },
  /* Saplanmış ya da uçan dart: ucu (0,0); a: yön, z: büyüklük */
  dart(g, x, y, z, a, me, fly) {
    g.save(); g.translate(x, y); g.scale(z, z);
    if (!fly) { g.save(); g.rotate(a + 0.5); g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(48, -4.5); g.lineTo(52, 0); g.lineTo(48, 4.5); g.fill(); g.restore(); }
    g.rotate(a); g.lineJoin = 'round'; g.strokeStyle = '#1c110a'; g.lineWidth = 1.5;
    const P = (c, ...p) => { g.beginPath(); p.forEach(([u, v], i) => (i ? g.lineTo(u, v) : g.moveTo(u, v))); g.closePath(); g.fillStyle = c; g.stroke(); g.fill(); };
    P('#c8ccd0', [0, 0], [10, -0.9], [10, 0.9]); P('#c89a3c', [9, -2.3], [24, -2.9], [24, 2.9], [9, 2.3]); g.fillStyle = 'rgba(255,240,190,0.7)'; g.fillRect(10, -1.6, 13, 1); g.fillStyle = 'rgba(40,20,5,0.55)'; for (const u of [13, 16, 19]) g.fillRect(u, -2.4, 1, 4.9);
    P('#8a5a30', [24, -1.4], [40, -1.1], [40, 1.1], [24, 1.4]);
    const c = me ? ['#b3301f', '#e8dcc0'] : ['#2c4f8c', '#e8dcc0']; P(c[0], [35, 0], [41, -9.5], [56, -10.5], [52, 0]); P(c[0], [35, 0], [41, 9.5], [56, 10.5], [52, 0]); P(c[1], [37, 0], [42, -4.4], [57, -4.6], [53, 0]); P(shadeHex(c[0], -0.25), [36, -0.8], [54, -1.6], [54, 1.6], [36, 0.8]);
    g.restore();
  },
  draw(V, st) {
    const { g, q, s } = V, z = st.zoom, zx = V.bx + st.zx * s, zy = V.by + st.zy * s, k = q * z; g.setTransform(1, 0, 0, 1, 0, 0);
    // yakınlaşma: nişan noktası sabit kalır, kadraj duvarın dışına taşmaz
    const ox = clamp(zx * q - zx * k, V.w * q - V.w * k, 0), oy = clamp(zy * q - zy * k, V.h * q - V.h * k, 0); g.imageSmoothingQuality = 'high';
    g.drawImage(V.bg, ox, oy, V.w * k, V.h * k); g.setTransform(k, 0, 0, k, ox, oy); const n = 236 * s; g.drawImage(V.board, V.bx - n, V.by - n, n * 2, n * 2); this.chalk(g, V, st);
    const X = (x) => V.bx + x * s, Y = (y) => V.by + y * s, dz = s * 1.05;
    for (const d of st.darts) this.dart(g, X(d.x), Y(d.y), dz, d.a + (d.t > 0 ? Math.sin(d.t * 70) * d.t * 0.5 : 0), d.me);
    const f = st.fly; if (f) { const t = clamp(f.t / f.T, 0, 1), e = t * t, sx = X(f.x) + (1 - t) * (f.me ? -30 : 46) * s, sy = Y(f.y) + (1 - t) * 150 * s - Math.sin(t * Math.PI) * 26 * s; this.dart(g, sx, sy, dz * (1 + (1 - e) * 2.4), f.a + (1 - t) * 0.5, f.me, true); }
    if (st.phase === 'aim' || (st.phase === 'ai' && !f && st.ai)) {
      const x = X(st.ax), y = Y(st.ay), r = Math.max(2, st.spr * s), hold = st.hold > 0, best = hold && st.hold >= DT.STEADY && st.hold <= DT.STEADY + DT.HOLD, me = st.phase === 'aim'; g.globalAlpha = me ? 1 : 0.6;
      g.lineWidth = 3.2 / z; g.strokeStyle = 'rgba(20,10,4,0.75)'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.lineWidth = 1.7 / z; g.strokeStyle = best ? '#ffd45a' : '#fff3d2'; g.stroke(); g.fillStyle = best ? 'rgba(255,212,90,0.14)' : 'rgba(255,243,210,0.07)'; g.fill();
      for (const [w, c] of [[3.4, 'rgba(20,10,4,0.8)'], [1.5, '#fff3d2']]) { g.lineWidth = w / z; g.strokeStyle = c; g.beginPath(); for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + u * 3.4 / z, y + v * 3.4 / z); g.lineTo(x + u * 9 / z, y + v * 9 / z); } g.stroke(); } g.globalAlpha = 1;
    }
    if (st.pop && st.pop.t > 0) { const p = st.pop, a = clamp(p.t * 2, 0, 1); g.globalAlpha = a; g.font = `${(V.h < 420 ? 24 : 38) / z}px Rye, Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const y = Y(p.y) - (34 + (1.1 - p.t) * 24) * s; g.lineWidth = 5 / z; g.lineJoin = 'round'; g.strokeStyle = '#1c110a'; g.strokeText(p.s, X(p.x), y); g.fillStyle = p.c; g.fillText(p.s, X(p.x), y); g.globalAlpha = 1; }
  },
};

Object.assign(UI, {
  /* cup: panayır turnuvası (js/streetfair.js): rakip bellidir, en çok sayı oynanır, bahis yoktur, sonucu cup.done alır */
  openDarts(b, cup) {
    const P = G.player, bets = DART_BETS, sex = chance(0.8) ? 'm' : 'f', opp = cup ? cup.foe : { name: randomName(sex), sex, age: rndi(22, 66) }, M = DART_MODES();
    const st = { phase: 'bet', bet: bets.includes(G.settings.dartBet) ? G.settings.dartBet : bets[0], g: DT.fresh(cup ? 'sum' : M[G.settings.darts] ? G.settings.darts : '301'), darts: [], fly: null, rx: 0, ry: -60, ax: 0, ay: -60, spr: 52, hold: 0, tm: 0, zoom: 1, zx: 0, zy: 0, first: opp.name.split(' ')[0], opp: opp.name, games: 0, msgT: 0, quitT: 0, wait: 0, fast: 1, pop: null, ai: null, won: null };
    const el = this.gameTable('darts billiards', cup ? Tr('Dart Turnuvası') : Tr('Dart'), cup ? '' : `<div class="gt-seg">${['301', 'sum', 'clock'].map(k => `<button type="button" data-v="${k}">${M[k]}</button>`).join('')}</div>`), main = el.querySelector('.gt-main'), bar = el.querySelector('.gt-bar');
    main.innerHTML = '<div class="bl-st"><canvas class="bl-cv"></canvas><div class="gt-msg"></div></div>';
    const plate = (i, n) => `<div class="bl-pl" data-p="${i}"><canvas class="pk-face" width="100" height="120"></canvas><div><b>${n}</b><span class="bl-left"></span></div></div>`;
    bar.innerHTML = `${plate(1, escapeHtml(opp.name))}${plate(0, Tr('Sen'))}<div class="bl-act"></div>`;
    const $ = (s) => el.querySelector(s), cv = $('.bl-cv'), msg = $('.gt-msg'), pls = [$('[data-p="0"]'), $('[data-p="1"]')], key = Cards.key, V = { cv, g: cv.getContext('2d'), w: 0 };
    drawFace(pls[1].querySelector('canvas'), opp); try { Spr.portrait(pls[0].querySelector('canvas').getContext('2d'), 100, 120, P.look, P.age || 30); } catch (e) { /* çerçeve boş kalır */ }
    let sig = '', dirty = true, D = null;
    const fit = () => {
      const W = cv.parentElement.clientWidth, H = cv.parentElement.clientHeight; if (!W || !H || (W === V.w && H === V.h)) return;
      V.w = W; V.h = H; V.q = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(W * V.q); cv.height = Math.round(H * V.q);
      const side = W > H * 1.45; V.s = Math.min(H / 2 / 236, (side ? W * 0.6 : W) / 2 / 236); const R = 236 * V.s, cw = Math.min((W - R * 2) * (H < 420 ? 0.86 : 0.78), H * 0.95), gap = (W - R * 2 - cw) / 3; V.bx = side ? gap + R : W / 2; V.by = H / 2;
      const ch = Math.min(H * 0.86, cw * 1.15); V.ch = side ? { x: V.bx + R + gap, y: (H - ch) / 2, w: cw, h: ch } : { x: 6, y: 6, w: 150, h: 170 };
      V.board = DTV.board(Math.min(V.s * V.q * 1.7, 1500 / 472)); V.bg = DTV.wall(V); dirty = true;
    };
    const say = (t, s = 2.2, cls = '') => { this.setT(msg, t); msg.className = 'gt-msg ' + cls; st.msgT = t ? s : 0; }, live = () => st.phase !== 'bet' && st.phase !== 'over';
    const B = (a, t, c = '') => `<button type="button" class="pk-b ${c}" data-a="${a}">${t}</button>`;
    const hud = () => {
      const k = bets.indexOf(st.bet), h = live() ? '' : cup ? B('go', key('confirm') + (st.won === null || st.won === undefined ? Tr('Başla') : Tr('Tamam')), 'pref big') : `<div class="pk-ante">${B('n-', '−', k ? '' : 'off')}<span><small>${Tr('Bahis')}</small><b>${fmtMoney(st.bet)}</b></span>${B('n+', '+', k < bets.length - 1 ? '' : 'off')}</div>${B('go', key('confirm') + (st.games ? Tr('Yeni Oyun') : Tr('Başla')), 'pref big')}`;
      if (h !== sig) { sig = h; $('.bl-act').innerHTML = h; } el.classList.toggle('playing', live());
      for (const e of el.querySelectorAll('.gt-seg button')) { e.classList.toggle('on', e.dataset.v === st.g.mode); e.disabled = live(); }
      this.setT($('.gt-cash'), fmtMoney(P.money));
      pls.forEach((e, i) => { const on = live() && st.g.turn === i; e.classList.toggle('turn', on); e.classList.toggle('win', st.phase === 'over' && st.won === i); const left = on ? 3 - st.g.n - (st.fly ? 1 : 0) : 0; this.setT(e.querySelector('.bl-left'), on ? [0, 1, 2].map(j => `<svg class="dt-i${j < left ? '' : ' gone'}" viewBox="0 0 34 12"><path d="M1 6 9 5v2z" fill="#c8ccd0"/><rect x="8" y="4" width="9" height="4" fill="#c89a3c"/><rect x="17" y="5.2" width="8" height="1.6" fill="#8a5a30"/><path d="M22 6l4-4.6 7-.6-2 5.2 2 5.2-7-.6z" fill="${i ? '#2c4f8c' : '#b3301f'}"/></svg>`).join('') : ''); });
      dirty = true;
    };
    const start = () => {
      if (cup && st.phase === 'over') { leave(); return; }
      if (!cup && !G.spend(st.bet)) { say(Tr('Bu bahse yetecek paran yok.')); Audio_.ui('error'); return; }
      Audio_.ui(cup ? 'ok' : 'cash'); st.games++; st.g = DT.fresh(st.g.mode); st.darts = []; st.won = null; st.quitT = 0; st.pop = null; turn();
      say(G.settings.dtTip ? '' : Tr('Basılı tut, halka küçülünce bırak'), 5);
    };
    const turn = () => { st.darts = []; st.hold = 0; st.fast = 1; D = null; if (st.g.turn) { st.phase = 'ai'; st.ai = null; st.wait = 0.5; } else { st.phase = 'aim'; } hud(); };
    const sd = () => cup ? cup.sd : DT.SKILL[bets.indexOf(st.bet)] || 13;
    /* dart uçar: (x, y) düşeceği yer */
    const toss = (x, y) => { st.fly = { x, y, t: 0, T: 0.26, me: st.g.turn === 0, a: Math.PI * (0.22 + (hash2(x | 0, y | 0, 3) - 0.5) * 0.12) }; st.hold = 0; D = null; Audio_.play('swing', { vol: 0.35, rate: 1.5 }); if (st.phase === 'aim') st.phase = 'fly'; hud(); };
    const throwIt = () => { const [x, y] = DT.land(st.ax, st.ay, st.spr / 2.1); if (!G.settings.dtTip) { G.settings.dtTip = 1; G.saveSettings(); } if (st.msgT > 2) say(''); toss(x, y); };
    const landed = () => {
      const f = st.fly, h = DT.score(f.x, f.y), who = st.g.turn; st.fly = null; st.darts.push({ x: f.x, y: f.y, a: f.a, me: f.me, t: 0.3 }); Audio_.play('hit_wood', { vol: 0.5, rate: h.p ? 1.25 : 0.95 }) || Audio_.thud(0.12);
      const r = DT.apply(st.g, h), clock = st.g.mode === 'clock';
      st.pop = { x: f.x, y: f.y, t: 1.1, s: r.bust ? Tr('Fazla!') : clock ? String(h.n === 25 ? '•' : h.n) : String(h.p), c: r.bust || (!r.got && clock) || !h.p ? '#e6a08e' : h.k > 1 ? '#ffd45a' : '#fff3d2' };
      if (r.got && who === 0 && (h.k === 3 || h.p === 50)) Audio_.ui('pick');
      if (r.win) { finish(who); return; }
      st.phase = who ? 'ai' : 'aim'; st.ai = null; st.wait = 0.35;
      if (r.bust || st.g.n >= 3) { st.phase = 'pause'; st.wait = 1.15; }
      hud();
    };
    const finish = (w) => {
      st.phase = 'over'; st.won = w; st.zoomTo = 1;
      if (cup) { Audio_.ui(w ? 'error' : 'ok'); if (!w) G.stat('dartWins', 1); say(w ? Tr`${escapeHtml(st.first)} kazandı` : Tr('Kazandın!'), 99, w ? 'end' : 'won'); }
      else if (!w) { G.earn(st.bet * 2, Tr('Dart')); G.stat('dartWins', 1); say(Tr`Kazandın! ${fmtMoney(st.bet * 2)}`, 99, 'won'); } else { Audio_.ui('error'); G.qEvent('gambleLost'); say(Tr`${escapeHtml(st.first)} kazandı`, 99, 'end'); }
      hud();
    };
    const leave = () => { if (live()) { if (!(st.quitT > 0)) { st.quitT = 2.5; say(cup ? Tr('Kalkarsan elenirsin. Kalkmak için yeniden bas.') : Tr('Kalkarsan bahsi kaybedersin. Kalkmak için yeniden bas.'), 2.5, 'end'); return; } finish(1); } if (st.games) G.advanceClock(st.games * 15); this.pop(m); if (cup && st.phase === 'over') cup.done(!st.won); };
    const pickBet = (d) => { if (cup) return; const k = clamp(bets.indexOf(st.bet) + d, 0, bets.length - 1); if (bets[k] === st.bet) return; st.bet = bets[k]; G.settings.dartBet = st.bet; G.saveSettings(); Audio_.play('chip'); hud(); };
    const setMode = (v) => { if (cup || live() || v === st.g.mode) return; G.settings.darts = v; G.saveSettings(); st.phase = 'bet'; st.g = DT.fresh(v); st.darts = []; say(''); Audio_.ui('move'); hud(); };
    /* ---- fare ve dokunma ---- */
    const mm = (e) => { const R = cv.getBoundingClientRect(), z = st.zoom, zx = V.bx + st.zx * V.s, zy = V.by + st.zy * V.s, ox = clamp(zx - zx * z, V.w - V.w * z, 0), oy = clamp(zy - zy * z, V.h - V.h * z, 0); return [(((e.clientX - R.left) / R.width * V.w - ox) / z - V.bx) / V.s, (((e.clientY - R.top) / R.height * V.h - oy) / z - V.by) / V.s]; };
    const aimAt = (x, y) => { const d = Math.hypot(x, y), k = d > 215 ? 215 / d : 1; st.rx = x * k; st.ry = y * k; };
    cv.addEventListener('pointerdown', (e) => {
      if (e.button) return; e.preventDefault(); if (st.phase === 'ai' || st.phase === 'pause') { st.fast = 2.6; return; } if (st.phase !== 'aim') return;
      try { cv.setPointerCapture(e.pointerId); } catch (_) { /* yapay olay */ } const touch = e.pointerType !== 'mouse'; if (!touch) aimAt(...mm(e));
      D = { id: e.pointerId, touch, x: e.clientX, y: e.clientY, n: 0 }; st.hold = 1e-4;
    });
    cv.addEventListener('pointermove', (e) => {
      if (st.phase !== 'aim') return; if (!D) { if (e.pointerType === 'mouse') aimAt(...mm(e)); return; } if (e.pointerId !== D.id) return;
      const R = cv.getBoundingClientRect(), k = V.w / R.width / V.s / st.zoom * (D.touch ? 1 : 0.7), dx = e.clientX - D.x, dy = e.clientY - D.y; D.n += Math.hypot(dx, dy); D.x = e.clientX; D.y = e.clientY; aimAt(st.rx + dx * k, st.ry + dy * k);
    });
    for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, (e) => {
      if (!D || D.id !== e.pointerId) return; const d = D; D = null; if (st.phase !== 'aim') { st.hold = 0; return; }
      // kısa dokunuş atmaz: nişanı oraya taşır
      if (t === 'pointerup' && st.hold > 0.22) throwIt(); else { if (t === 'pointerup' && d.touch && d.n < 8) aimAt(...mm(e)); st.hold = 0; }
    });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('click', (e) => { const v = e.target.closest('.gt-seg [data-v]'); if (v) { setMode(v.dataset.v); return; } const a = e.target.closest('[data-a]'); if (!a) return; const k = a.dataset.a; if (k === 'n-') pickBet(-1); else if (k === 'n+') pickBet(1); else if (k === 'go') start(); });
    const m = this.makeModal(el, { customInput: true, noFocus: true, onBack: leave }); m.darts = st; let dev = Input.device, ramp = 0;
    m.update = (dt) => {
      const I = Input; fit(); dt = Math.min(dt, 0.1); if (dev !== I.device) { dev = I.device; sig = ''; hud(); } st.tm += dt;
      if (st.quitT > 0) st.quitT -= dt; if (st.msgT > 0 && (st.msgT -= dt) <= 0) say(''); if (st.pop && st.pop.t > 0) { st.pop.t -= dt; dirty = true; } for (const d of st.darts) if (d.t > 0) { d.t -= dt; dirty = true; }
      const f = st.fast * dt;
      if (st.phase === 'aim' && m.born < this.frame - 1 && this.top() === m) {
        const x = (I.down('right') ? 1 : 0) - (I.down('left') ? 1 : 0), y = (I.down('down') ? 1 : 0) - (I.down('up') ? 1 : 0); ramp = x || y ? Math.min(1, ramp + dt * 1.6) : 0; if (x || y) aimAt(st.rx + x * dt * (30 + 190 * ramp) / st.zoom, st.ry + y * dt * (30 + 190 * ramp) / st.zoom);
        if (st.wait > 0) st.wait -= dt; else if (I.pressed('confirm')) st.key = true;
        if (st.key) { if (I.down('confirm')) st.hold = Math.max(st.hold, 1e-4); else { st.key = false; if (st.hold > 0.22) throwIt(); else st.hold = 0; } }
      } else st.key = false;
      if (st.hold > 0) st.hold += dt;
      if (st.phase === 'aim') { const k = 1 + (P.drunk || 0) / 100 * 2.6, w = (st.hold > 0 ? 9 : 4) * k, t = st.tm; st.spr = DT.spread(st.hold, P.drunk || 0); st.sw = st.sw === undefined ? w : st.sw + (w - st.sw) * Math.min(1, dt * 3); st.ax = st.rx + (Math.sin(t * 1.5) + Math.sin(t * 2.6 + 1)) * st.sw * 0.55; st.ay = st.ry + (Math.sin(t * 1.9 + 2) + Math.sin(t * 3.1)) * st.sw * 0.55; dirty = true; }
      else if (st.phase === 'ai' && !st.fly) {
        dirty = true;
        if (st.wait > 0) st.wait -= f;
        else if (!st.ai) { const [x, y] = DT.target(st.g, sd()); st.ai = { x, y, x0: st.ax, y0: st.ay, t: 0 }; }
        else { const A = st.ai; A.t += f; const k = clamp(A.t / 0.55, 0, 1), e = k * k * (3 - 2 * k); st.ax = A.x0 + (A.x - A.x0) * e; st.ay = A.y0 + (A.y - A.y0) * e; st.spr = lerp(52, sd() * 2.1, clamp((A.t - 0.2) / 0.6, 0, 1)); if (A.t > 0.95) { const [x, y] = DT.land(A.x, A.y, sd()); st.ai = null; toss(x, y); } }
      } else if (st.phase === 'pause' && (st.wait -= f) <= 0) { const w = DT.endTurn(st.g); if (w !== null) finish(w); else turn(); }
      if (st.fly && (st.fly.t += dt) >= st.fly.T) landed();
      if (st.fly) dirty = true;
      // basılı tutunca kamera yaklaşır
      const zt = st.phase === 'aim' && st.hold > 0.12 ? 1.75 : st.phase === 'fly' ? st.zoom : 1; if (Math.abs(st.zoom - zt) > 0.002) { if (zt > 1 && st.zoom < 1.02) { st.zx = st.rx; st.zy = st.ry; } st.zoom += (zt - st.zoom) * Math.min(1, dt * 7); dirty = true; } else st.zoom = zt;
      if (st.zoom > 1.02 && st.phase === 'aim') { const k = Math.min(1, dt * 3); st.zx += (st.rx - st.zx) * k; st.zy += (st.ry - st.zy) * k; }
      if (m.born < this.frame - 1 && this.top() === m) {
        if (I.pressed('back')) { if (st.hold > 0) { st.hold = 0; st.key = false; D = null; } else { leave(); if (!m.alive) return; } }
        else if (!live()) { if (I.nav('left', dt)) pickBet(-1); if (I.nav('right', dt)) pickBet(1); const K = Object.keys(M), i = ['301', 'sum', 'clock'].indexOf(st.g.mode); if (I.pressed('tabL') || I.pressed('tabR')) setMode(['301', 'sum', 'clock'][(i + (I.pressed('tabR') ? 1 : 2)) % K.length]); else if (I.pressed('confirm')) { start(); st.wait = 0.15; } }
        else if (st.phase !== 'aim' && I.pressed('confirm')) st.fast = 2.6;
      }
      if (V.w && dirty) { dirty = false; DTV.draw(V, st); }
    };
    this.push(m); hud(); fit(); if (V.w) DTV.draw(V, st);
  },
});
