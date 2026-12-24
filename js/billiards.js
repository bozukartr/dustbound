'use strict';
/* ==========================================================
   FRONTIER'S END — bilardo (kulüp, zengin salonlar ve kumarhaneler)
   - 8 Top: düzler (1-7) ve çizgililer (9-15); ilk düşen top takımı belirler, takımını bitiren siyahı sokunca kazanır. Siyahı
     erken ya da beyazla birlikte sokan kaybeder. Kısa Oyun: yedi top, ilk dördü sokan kazanır.
   - Faul (beyaz deliğe düşer, hiçbir topa ya da önce yanlış topa değer): rakip beyazı istediği yere koyar.
   - Fizik: top önce kayar, sonra yuvarlanır (kayma sürtünmesi dönüşü ve hızı eşitler). Böylece alttan vuruş geri çeker, üstten
     vuruş izletir, yan falso bantta açıyı değiştirir. Bantlar ve cep ağızları doğru parçalarıdır; küçük alt adımlar.
   - Nişan: farede imleç, dokunmatikte masada parmak gezdirme (bağıl, ince), bir topa dokununca ona döner, tuşlarda ◀ ▶ (▲ ▼
     ince). Güç: soldaki istaka aşağı çekilip bırakılır; farede masada basılı tutup geri çekmek, tuşta onayı basılı tutmak da olur.
   - Bahis oyun başında konur, kazanan iki katını alır; bahis büyüdükçe rakip ustalaşır. Birim: masa 200 × 100.
   ========================================================== */
const BILLIARD_BETS = [1, 2.5, 5];
const BILLIARD_SALOON = [0.25, 0.5, 1];

const BL = {
  W: 224, H: 124, L: 12, T: 12, R: 212, B: 112, r: 2.8,
  VMAX: 600, G: 772, SLIDE: 0.2, ROLL: 18, DRAG: 0.14, ECUSH: 0.8, EBALL: 0.95, WIN: 4,
  COLS: ['#f2ead6', '#e3b02c', '#2c4f9c', '#c2331f', '#5b2f7a', '#dc6d22', '#23744a', '#7a2318', '#1d1815'],   // 1-8; 9-15 aynı renkler çizgili
  NOISE: [0.02, 0.0115, 0.0055],   // bahse göre rakibin nişan sapması (radyan)
  col: (n) => BL.COLS[n > 8 ? n - 8 : n],
  get MY() { return (this.T + this.B) / 2; }, get MX() { return (this.L + this.R) / 2; },
  get HEAD() { return this.L + (this.R - this.L) * 0.25; },
  get FOOT() { return this.L + (this.R - this.L) * 0.73; },
  CG: 9.2, SG: 6.7,   // köşe ve orta cebin ağzı (banttan kesilen boy)
  _p: null, _s: null,
  /* cepler: merkez ve topu yutan yarıçap */
  pockets() { if (this._p) return this._p; const { L, T, R, B, MX } = this, k = 2, d = 4.4; return (this._p = [[L - k, T - k, 6.6], [MX, T - d, 5.6], [R + k, T - k, 6.6], [L - k, B + k, 6.6], [MX, B + d, 5.6], [R + k, B + k, 6.6]]); },
  /* bant ve cep ağzı parçaları */
  segs() {
    if (this._s) return this._s;
    const { L, T, R, B, MX, CG, SG } = this, S = [], add = (...q) => S.push(q);
    for (const [y, o] of [[T, -1], [B, 1]]) {
      add(L + CG, y, MX - SG, y); add(MX + SG, y, R - CG, y);
      add(L + CG, y, L + CG - 6, y + o * 5); add(R - CG, y, R - CG + 6, y + o * 5); add(MX - SG, y, MX - SG + 1.3, y + o * 6); add(MX + SG, y, MX + SG - 1.3, y + o * 6);
    }
    for (const [x, o] of [[L, -1], [R, 1]]) { add(x, T + CG, x, B - CG); add(x, T + CG, x + o * 5, T + CG - 6); add(x, B - CG, x + o * 5, B - CG + 6); }
    return (this._s = S);
  },
  ball: (n, x, y) => ({ n, x, y, vx: 0, vy: 0, rx: 0, ry: 0, w: 0, cue: n === 0, black: n === 8, st: n > 8, in: false, m: null }),
  /* Üçgen: tepe ayak noktasında; 8 topta siyah ortada, arka köşelerde bir düz bir çizgili */
  rack(mode = '8') {
    const r = this.r, dx = r * 1.733 + 0.02, my = this.MY, fx = this.FOOT, mix = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const at = []; for (let k = 0; k < 5; k++) for (let j = -k; j <= k; j += 2) at.push([fx + k * dx, my + j * (r + 0.015)]);
    const jit = () => rnd(-0.02, 0.02), balls = [this.ball(0, this.HEAD, my)];
    if (mode === '7') { const c = mix([1, 2, 3, 4, 5, 6]); at.slice(0, 6).forEach(([x, y], i) => balls.push(this.ball(c[i], x + jit(), y + jit()))); balls.push(this.ball(7, fx + 3 * dx, my)); return balls; }
    let c; do c = mix([1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15]); while ((c[9] > 8) === (c[13] > 8));   // 8'in yeri (4. sıra) çıkınca köşeler: 10. ve 14. yer
    c.splice(4, 0, 8); at.forEach(([x, y], i) => balls.push(this.ball(c[i], x + jit(), y + jit())));
    return balls;
  },
  moving(st) { for (const b of st.balls) if (!b.in && (b.vx || b.vy || b.rx || b.ry)) return true; return false; },
  /* İstaka vuruşu: ang yön, pow 0-1, top (yukarı +) ve side (sağ +) falso -1..1 */
  strike(c, ang, pow, top = 0, side = 0) {
    const v = this.VMAX * clamp(pow, 0.03, 1), ux = Math.cos(ang), uy = Math.sin(ang), t = clamp(top, -1, 1) * 1.05;
    c.vx = ux * v; c.vy = uy * v; c.rx = ux * v * t; c.ry = uy * v * t; c.w = side * v * 0.62;
  },
  /* Bir alt adım: sürtünme, hareket, cepler, bantlar, top-top çarpışmaları */
  step(st, h) {
    const { L, T, R, B, r } = this, P = this.pockets(), bs = st.balls, n = bs.length, S = st.snd, fs = this.SLIDE * this.G * h;
    for (let i = 0; i < n; i++) {
      const b = bs[i]; if (b.in || (!b.vx && !b.vy && !b.rx && !b.ry)) continue;
      // kayma: yuvarlanma hızı (rx, ry) ile gerçek hız eşitlenene kadar
      const sx = b.vx - b.rx, sy = b.vy - b.ry, s = Math.hypot(sx, sy);
      if (s > 3.5 * fs) { const k = fs / s; b.vx -= sx * k; b.vy -= sy * k; b.rx += sx * k * 2.5; b.ry += sy * k * 2.5; }
      else {
        b.vx -= sx * 2 / 7; b.vy -= sy * 2 / 7; const v = Math.hypot(b.vx, b.vy), d = (this.ROLL + this.DRAG * v) * h;
        if (v <= d || v < 1.2) { b.vx = b.vy = b.rx = b.ry = 0; } else { const k = 1 - d / v; b.vx *= k; b.vy *= k; b.rx = b.vx; b.ry = b.vy; }
      }
      b.w *= 1 - 0.9 * h; if (Math.abs(b.w) < 1) b.w = 0;
      b.x += b.vx * h; b.y += b.vy * h; if (b.tx !== undefined) { b.tx += b.rx * h; b.ty += b.ry * h; }
      if (b.x > L + r && b.x < R - r && b.y > T + r && b.y < B - r) continue;
      for (let k = 0; k < 6; k++) { const p = P[k], dx = b.x - p[0], dy = b.y - p[1]; if (dx * dx + dy * dy < p[2] * p[2]) { b.in = true; b.px = p[0]; b.py = p[1]; b.vx = b.vy = b.rx = b.ry = b.w = 0; st.potted.push(b); S.pot = 1; break; } }
      if (b.in) continue;
      const G = this.segs();
      for (let k = 0; k < G.length; k++) {
        const g = G[k], ex = g[2] - g[0], ey = g[3] - g[1], t = clamp(((b.x - g[0]) * ex + (b.y - g[1]) * ey) / (ex * ex + ey * ey), 0, 1), nx0 = b.x - g[0] - ex * t, ny0 = b.y - g[1] - ey * t, d = Math.hypot(nx0, ny0);
        if (d >= r || d < 1e-6) continue;
        const nx = nx0 / d, ny = ny0 / d, vn = b.vx * nx + b.vy * ny; b.x += nx * (r - d); b.y += ny * (r - d);
        if (vn >= 0) continue;
        S.cush = Math.max(S.cush, -vn); st.rail = true;
        const e = this.ECUSH - Math.min(0.16, -vn / 2600), j = -(1 + e) * vn, tx = -ny, ty = nx, vt = b.vx * tx + b.vy * ty, sl = vt - b.w, f = clamp(sl * 2 / 7, -0.2 * j, 0.2 * j);
        b.vx += nx * j - tx * f; b.vy += ny * j - ty * f; b.w += f * 1.4;
        const rn = b.rx * nx + b.ry * ny; b.rx -= nx * rn * 1.3; b.ry -= ny * rn * 1.3;
      }
      // masadan taşan top en yakın cebe düşmüş sayılır
      if (b.x < L - 9 || b.x > R + 9 || b.y < T - 11 || b.y > B + 11) { b.in = true; b.px = clamp(b.x, L - 2, R + 2); b.py = clamp(b.y, T - 4, B + 4); b.vx = b.vy = b.rx = b.ry = 0; st.potted.push(b); S.pot = 1; }
    }
    const m = 2 * r;
    for (let i = 0; i < n; i++) {
      const a = bs[i]; if (a.in) continue; const am = a.vx || a.vy;
      for (let j = i + 1; j < n; j++) {
        const c = bs[j]; if (c.in || (!am && !c.vx && !c.vy)) continue;
        const dx = c.x - a.x, dy = c.y - a.y; if (dx > m || dx < -m || dy > m || dy < -m) continue;
        const d2 = dx * dx + dy * dy; if (d2 >= m * m || d2 < 1e-6) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, vn = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny;
        if (vn > 0) {
          const q = vn * (1 + this.EBALL) / 2; a.vx -= q * nx; a.vy -= q * ny; c.vx += q * nx; c.vy += q * ny;
          if (vn > S.click) S.click = vn;
          if (a.cue && !st.first) st.first = c;
          st.hit = true;
        }
        const o = (m - d) / 2; a.x -= nx * o; a.y -= ny * o; c.x += nx * o; c.y += ny * o;
      }
    }
  },
  /* (x0,y0)→(x1,y1) doğrusu bir topa (ignore dışındaki) değiyor mu */
  blocked(st, x0, y0, x1, y1, ignore) {
    const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1, m = 2 * this.r - 0.1;
    for (const b of st.balls) {
      if (b.in || ignore.includes(b)) continue;
      const t = clamp(((b.x - x0) * dx + (b.y - y0) * dy) / L2, 0, 1), px = x0 + dx * t - b.x, py = y0 + dy * t - b.y;
      if (px * px + py * py < m * m) return true;
    }
    return false;
  },
  /* Bir noktadan giden topun ilk değdiği top ya da bant */
  aimLine(st, ang, from = st.balls[0]) {
    const r = this.r, ux = Math.cos(ang), uy = Math.sin(ang); let best = Infinity, hit = null;
    for (const b of st.balls) {
      if (b === st.balls[0] || b.in) continue;
      const fx = b.x - from.x, fy = b.y - from.y, t = fx * ux + fy * uy; if (t <= 0) continue;
      const q = fx * fx + fy * fy - t * t, R2 = 4 * r * r; if (q > R2) continue;
      const tt = t - Math.sqrt(R2 - q); if (tt < best) { best = tt; hit = b; }
    }
    const { L, T, R, B } = this;
    const tx = ux > 0 ? (R - r - from.x) / ux : ux < 0 ? (L + r - from.x) / ux : Infinity, ty = uy > 0 ? (B - r - from.y) / uy : uy < 0 ? (T + r - from.y) / uy : Infinity, tw = Math.max(0, Math.min(tx, ty));
    if (!hit || best > tw) return { x: from.x + ux * tw, y: from.y + uy * tw, ball: null, flipX: tx < ty };
    const gx = from.x + ux * best, gy = from.y + uy * best;
    return { x: gx, y: gy, ball: hit, ox: hit.x - gx, oy: hit.y - gy };
  },

  /* ---------------- kurallar ---------------- */
  /* Vuran oyuncunun önce değebileceği toplar */
  legal(st, who) {
    const on = st.balls.filter(b => !b.cue && !b.in);
    if (st.mode === '7') return on;
    const g = st.group && st.group[who]; if (!g) return on.filter(b => !b.black);
    const own = on.filter(b => !b.black && b.st === (g === 'st')); return own.length ? own : on.filter(b => b.black);
  },
  left: (st, who) => (st.mode === '7' ? BL.WIN - st.score[who] : st.balls.filter(b => !b.cue && !b.black && !b.in && b.st === (st.group[who] === 'st')).length),
  /* Vuruşun sonucu: { foul, again, over, win }; takım, puan ve sıra burada değişir. ok: vuruştan önce değilebilecek toplar */
  judge(st, ok) {
    const who = st.turn, balls = st.potted.filter(b => !b.cue), scratch = st.potted.some(b => b.cue);
    const foul = scratch ? 'scratch' : !st.first ? 'none' : !ok.includes(st.first) ? 'wrong' : '';
    const out = { foul, again: false, over: false, win: false, got: balls.length, brk: st.brk };
    if (st.mode === '7') {
      st.score[who] += balls.length; out.again = balls.length > 0 && !foul;
      if (st.score[who] >= BL.WIN || st.balls.every(b => b.cue || b.in)) { out.over = true; out.win = st.score[0] === st.score[1] ? who === 0 : st.score[0] > st.score[1]; }
    } else {
      const black = balls.find(b => b.black), rest = balls.filter(b => !b.black);
      if (black && st.brk) { black.in = false; BL.spot(st, black, BL.FOOT, BL.MY); st.potted = st.potted.filter(b => b !== black); }
      else if (black) { out.over = true; out.win = (!foul && ok.includes(black)) === (who === 0); return out; }
      if (!st.group[0] && !st.brk && rest.length && !foul) { const g = rest[0].st ? 'st' : 'dz'; st.group[who] = g; st.group[1 - who] = g === 'st' ? 'dz' : 'st'; out.took = g; }
      const g = st.group[who]; out.again = !foul && (g ? rest.some(b => b.st === (g === 'st')) : rest.length > 0);
    }
    st.brk = false; if (!out.over && !out.again) st.turn = 1 - who;
    return out;
  },
  /* Topu (x, y)'ye ya da en yakın boş yere koyar */
  spot(st, b, x, y) {
    const { L, T, R, B, r } = this, free = (px, py) => px >= L + r && px <= R - r && py >= T + r && py <= B - r && !st.balls.some(q => q !== b && !q.in && (q.x - px) ** 2 + (q.y - py) ** 2 < (2 * r + 0.1) ** 2);
    x = clamp(x, L + r, R - r); y = clamp(y, T + r, B - r);
    for (let d = 0; d < 90; d += 1.5) for (let a = 0; a < (d ? 16 : 1); a++) { const px = x + Math.cos(a / 16 * TAU) * d, py = y + Math.sin(a / 16 * TAU) * d; if (free(px, py)) { b.x = px; b.y = py; b.vx = b.vy = b.rx = b.ry = b.w = 0; b.in = false; return d === 0; } }
    return false;
  },
  respot(st) { this.spot(st, st.balls[0], this.HEAD, this.MY); },

  /* ---------------- rakip ----------------
     Hayalet top yöntemiyle aday vuruşlar çıkarır, her birini masanın kopyasında oynatıp sonucuna bakar */
  tryShot(st, who, s, T = 7) {
    const c = { mode: st.mode, balls: st.balls.map(b => ({ ...b, tx: undefined })), potted: [], first: null, rail: false, snd: { click: 0, cush: 0, pot: 0 } };
    const ok = this.legal(st, who).map(b => b.n); this.strike(c.balls[0], s.ang, s.pow, s.top, s.side);
    for (let t = 0; t < T && this.moving(c); t += 1 / 240) this.step(c, 1 / 240);
    const pot = c.potted.filter(b => !b.cue), scratch = c.potted.some(b => b.cue), good = pot.filter(b => ok.includes(b.n)), foul = scratch || !c.first || !ok.includes(c.first.n);
    let v = foul ? -6 : good.length ? 6 + good.length : -0.6;
    if (st.mode !== '7' && pot.some(b => b.black)) v = ok.includes(8) && !foul ? 40 : -40;
    if (!foul && good.length && !ok.includes(8)) { const q = this.shots(c, who); v += q.length ? Math.min(2.2, q[0].ease * 2.6) : -0.8; }   // sonraki topa yer
    return { v, c };
  },
  /* Kolaylığa göre sıralı doğrudan vuruşlar */
  shots(st, who) {
    const cue = st.balls[0], r = this.r, out = [];
    for (const o of this.legal(st, who)) for (const [px, py] of this.pockets()) {
      const tx = clamp(px, this.L - 0.5, this.R + 0.5), ty = clamp(py, this.T - 1.5, this.B + 1.5), dx = tx - o.x, dy = ty - o.y, d2 = Math.hypot(dx, dy) || 1, ux = dx / d2, uy = dy / d2, side = px === this.MX;
      if (side && Math.abs(uy) < 0.55) continue;
      const gx = o.x - ux * 2 * r, gy = o.y - uy * 2 * r, ax = gx - cue.x, ay = gy - cue.y, d1 = Math.hypot(ax, ay);
      if (d1 < 0.5 || gx < this.L + r - 0.2 || gx > this.R - r + 0.2 || gy < this.T + r - 0.2 || gy > this.B - r + 0.2) continue;
      const cs = (ax * ux + ay * uy) / d1; if (cs < 0.22) continue;
      if (this.blocked(st, cue.x, cue.y, gx, gy, [cue, o]) || this.blocked(st, o.x, o.y, tx, ty, [cue, o])) continue;
      const vo = Math.sqrt(2 * 36 * d2 + 1200), v0 = Math.sqrt((vo / cs) ** 2 + 2 * 60 * d1);
      out.push({ ang: Math.atan2(ay, ax), pow: clamp(v0 * 1.12 / this.VMAX, 0.12, 0.95), top: 0, side: 0, ease: cs * cs / (1 + (d1 + d2 * 1.3) / 140), n: o.n });
    }
    return out.sort((a, b) => b.ease - a.ease);
  },
  /* Karar: adaylar her çağrıda birer ikişer denenir (kare takılmasın); biterse true */
  think(T) {
    const { st, who } = T;
    if (!T.list) {
      T.list = []; T.best = null;
      if (st.brk) { T.best = { ang: Math.atan2(this.MY - st.balls[0].y, this.FOOT - st.balls[0].x), pow: 0.97, top: 0.1, side: 0, v: 0 }; return true; }
      for (const s of this.shots(st, who).slice(0, 7)) for (const [k, top] of [[1, 0], [1.35, -0.55], [0.9, 0.5]]) T.list.push({ ...s, pow: Math.min(1, s.pow * k), top });
      if (T.list.length < 3) for (let i = 0; i < 26; i++) T.list.push({ ang: rnd(0, TAU), pow: rnd(0.3, 0.75), top: 0, side: 0, blind: true });   // açık atış yok: banttan dolaş
      for (const o of this.legal(st, who).slice(0, 4)) T.list.push({ ang: Math.atan2(o.y - st.balls[0].y, o.x - st.balls[0].x), pow: 0.38, top: 0, side: 0 });
    }
    for (let i = 0; i < (T.n || 2) && T.list.length; i++) { const s = T.list.shift(); s.v = this.tryShot(st, who, s).v + (s.ease || 0) * 2.4; if (!T.best || s.v > T.best.v) T.best = s; }
    return !T.list.length;
  },
  aiShot(st, who = st.turn) { const T = { st, who, n: 99 }; this.think(T); return T.best; },
  /* Rakip beyazı koyarken: en rahat atışı veren yer */
  aiPlace(st, who) {
    const c = st.balls[0]; let best = null, be = -1;
    for (let i = 0; i < 60; i++) { if (!this.spot(st, c, rnd(this.L + 6, this.R - 6), rnd(this.T + 6, this.B - 6))) continue; const s = this.shots(st, who)[0], e = s ? s.ease : 0; if (e > be) { be = e; best = [c.x, c.y]; } }
    if (best) { c.x = best[0]; c.y = best[1]; } else this.respot(st);
  },
};

/* ---------------- görünüm ---------------- */
const BLV = {
  geo: {}, dig: null,
  /* Topun üstündeki rakamlar: 24 × 24 örtü */
  digits() {
    if (this.dig) return this.dig;
    const c = makeCanvas(24, 24), g = c.getContext('2d', { willReadFrequently: true }), out = {};
    for (let n = 1; n < 16; n++) {
      g.clearRect(0, 0, 24, 24); g.fillStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `bold ${n > 9 ? 17 : 21}px Georgia, serif`;
      g.save(); g.translate(12, 13); if (n > 9) g.scale(0.86, 1); g.fillText(String(n), 0, 0); g.restore(); if (n === 6 || n === 9) g.fillRect(7, 21.4, 10, 1.6);
      const d = g.getImageData(0, 0, 24, 24).data, a = new Float32Array(576); for (let i = 0; i < 576; i++) a[i] = d[i * 4 + 3] / 255; out[n] = a;
    }
    return (this.dig = out);
  },
  /* Yarıçapı R olan topun piksel piksel yüzeyi: normal, ışık, kenar */
  sphere(R) {
    if (this.geo[R]) return this.geo[R];
    const N = R * 2 + 3, c = N / 2, n = N * N, G = { N, x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), a: new Float32Array(n), l: new Float32Array(n), k: new Float32Array(n), s: new Float32Array(n) };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const q = j * N + i, x = (i + 0.5 - c) / R, y = (j + 0.5 - c) / R, d = Math.hypot(x, y); G.a[q] = clamp((1 - d) * R + 0.6, 0, 1); if (!G.a[q]) continue;
      const z = Math.sqrt(Math.max(0, 1 - Math.min(1, d * d))), L = -0.42 * x - 0.58 * y + 0.7 * z;
      G.x[q] = x; G.y[q] = y; G.z[q] = z; G.l[q] = 0.5 + 0.62 * Math.max(0, L); G.k[q] = clamp((d - (1 - 2.1 / R)) * R / 1.6, 0, 1) * 0.82;
      const hx = x + 0.36, hy = y + 0.44, h = Math.hypot(hx * 0.9 + hy * 0.3, hy * 1.35 - hx * 0.3); G.s[q] = clamp((0.2 - h) * 9, 0, 1) * 0.85;
    }
    const keys = Object.keys(this.geo); if (keys.length > 4) delete this.geo[keys[0]];
    return (this.geo[R] = G);
  },
  /* Dönmüş topu kendi küçük tuvaline boyar */
  paint(b, R) {
    const G = this.sphere(R), N = G.N; if (!b.cv || b.cv.width !== N) { b.cv = makeCanvas(N, N); b.cx = b.cv.getContext('2d'); b.im = b.cx.createImageData(N, N); }
    const D = b.im.data, m = b.m, hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)], C = hex(BL.col(b.n)), I = [240, 229, 203], T = b.n ? this.digits()[b.n] : null;
    for (let q = 0; q < N * N; q++) {
      const a = G.a[q], o = q * 4; if (!a) { D[o + 3] = 0; continue; }
      const x = G.x[q], y = G.y[q], z = G.z[q], u = m[0] * x + m[3] * y + m[6] * z, v = m[1] * x + m[4] * y + m[7] * z, w = m[2] * x + m[5] * y + m[8] * z;
      let r, g, e, t = 1;   // t: rengin payı (kalanı fildişi)
      if (b.cue) { const k = Math.max(Math.abs(u), Math.abs(v), Math.abs(w)); t = clamp((k - 0.982) * 90, 0, 1); r = I[0] + (176 - I[0]) * t; g = I[1] + (48 - I[1]) * t; e = I[2] + (34 - I[2]) * t; }
      else {
        if (b.st) t = clamp((0.56 - Math.abs(v)) * R * 0.9 + 0.5, 0, 1);
        const s = 1 - w * w, aw = Math.abs(w); if (aw > 0.75) t *= clamp((Math.sqrt(s) - 0.5) * R + 0.5, 0, 1);
        r = I[0] + (C[0] - I[0]) * t; g = I[1] + (C[1] - I[1]) * t; e = I[2] + (C[2] - I[2]) * t;
        if (aw > 0.86) { const i = ((w > 0 ? u : -u) / 0.4 * 12 + 12) | 0, j = (v / 0.4 * 12 + 12) | 0; if (i >= 0 && i < 24 && j >= 0 && j < 24) { const k = T[j * 24 + i]; r += (30 - r) * k; g += (20 - g) * k; e += (14 - e) * k; } }
      }
      const l = G.l[q], k = G.k[q], s = G.s[q]; r = r * l; g = g * l; e = e * l; r += (255 - r) * s; g += (250 - g) * s; e += (232 - e) * s; r += (24 - r) * k; g += (15 - g) * k; e += (9 - e) * k;
      D[o] = r; D[o + 1] = g; D[o + 2] = e; D[o + 3] = a * 255;
    }
    b.cx.putImageData(b.im, 0, 0); b.R = R;
  },
  /* Yönü ekrandaki yuvarlanmaya göre çevirir */
  turn(b, ax, ay, az) {
    const t = Math.hypot(ax, ay, az); if (t < 1e-5) return; ax /= t; ay /= t; az /= t;
    const c = Math.cos(t), s = Math.sin(t), k = 1 - c, r = [c + ax * ax * k, ax * ay * k - az * s, ax * az * k + ay * s, ay * ax * k + az * s, c + ay * ay * k, ay * az * k - ax * s, az * ax * k - ay * s, az * ay * k + ax * s, c + az * az * k], m = b.m, o = new Array(9);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = r[i * 3] * m[j] + r[i * 3 + 1] * m[3 + j] + r[i * 3 + 2] * m[6 + j];
    b.m = o; b.R = 0;
  },
  ready(b) { if (b.m) return; b.m = [1, 0, 0, 0, 1, 0, 0, 0, 1]; b.tx = b.ty = b.tw = 0; this.turn(b, rnd(-0.75, 0.75), rnd(-0.75, 0.75), rnd(-0.8, 0.8)); },
  spin(b, dt) { this.ready(b); if (b.tx || b.ty || Math.abs(b.w) > 4) { this.turn(b, -b.ty / BL.r, b.tx / BL.r, b.w * dt / BL.r * 0.6); b.tx = b.ty = 0; } },

  /* Masa: ahşap çerçeve, bantlar, çuha, cepler (bir kez çizilir) */
  table(q) {
    const { W, H, L, T, R, B, CG, SG, MX, MY } = BL, cv = makeCanvas(Math.ceil(W * q), Math.ceil(H * q)), g = cv.getContext('2d'), INK = '#1c110a'; g.scale(q, q);
    const box = (d, r) => { g.beginPath(); g.roundRect(d, d, W - d * 2, H - d * 2, r); };
    box(0.6, 8); g.fillStyle = '#5b351d'; g.fill(); g.save(); g.clip();
    for (let k = 0; k < 84; k++) { const y = H * k / 84; g.strokeStyle = k % 3 ? 'rgba(28,14,6,0.24)' : 'rgba(222,164,98,0.17)'; g.lineWidth = 0.15 + hash2(k, 3, 7) * 0.35; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= W; x += 14) g.lineTo(x, y + (hash2(k, x, 9) - 0.5) * 1.3); g.stroke(); }
    g.fillStyle = 'rgba(20,10,4,0.3)'; g.fillRect(0, H - 3.4, W, 3.4); g.fillRect(W - 3, 0, 3, H); g.fillStyle = 'rgba(255,214,150,0.14)'; g.fillRect(0, 0, W, 2.2); g.restore();
    box(0.6, 8); g.lineWidth = 0.75; g.strokeStyle = INK; g.stroke(); box(1.4, 7.3); g.lineWidth = 0.35; g.strokeStyle = 'rgba(240,196,130,0.36)'; g.stroke();
    // çuha
    const E = 6.9; g.save(); g.beginPath(); g.rect(E, E, W - E * 2, H - E * 2); g.fillStyle = '#2f6a4c'; g.fill(); g.clip();
    const l = g.createRadialGradient(W / 2, H * 0.45, 6, W / 2, H / 2, W * 0.6); l.addColorStop(0, 'rgba(255,236,176,0.2)'); l.addColorStop(0.45, 'rgba(255,236,176,0)'); l.addColorStop(0.45, 'rgba(6,14,8,0)'); l.addColorStop(1, 'rgba(6,14,8,0.5)'); g.fillStyle = l; g.fillRect(0, 0, W, H);
    g.save(); g.scale(0.28, 0.28); if (!Cards.noise) Cards.cloth(makeCanvas(40, 40), 40, 40); g.fillStyle = g.createPattern(Cards.noise, 'repeat'); g.fillRect(0, 0, W * 4, H * 4); g.restore();
    g.strokeStyle = 'rgba(236,220,170,0.22)'; g.lineWidth = 0.4; g.beginPath(); g.moveTo(BL.HEAD, T); g.lineTo(BL.HEAD, B); g.stroke(); g.fillStyle = 'rgba(236,220,170,0.35)'; for (const x of [BL.HEAD, BL.FOOT]) { g.beginPath(); g.arc(x, MY, 0.8, 0, TAU); g.fill(); }
    // bant gölgesi: tarama
    g.strokeStyle = 'rgba(12,20,10,0.4)'; g.lineWidth = 0.3;
    for (let x = L; x < R + 4; x += 1.15) { const n = 3 + hash2(x * 9 | 0, 5, 3) * 2; g.beginPath(); g.moveTo(x, T); g.lineTo(x + n * 0.5, T + n); g.stroke(); }
    for (let y = T; y < B; y += 1.15) { const n = 2.4 + hash2(y * 9 | 0, 6, 3) * 1.6; g.beginPath(); g.moveTo(L, y); g.lineTo(L + n, y + n * 0.5); g.stroke(); }
    g.restore();
    // cepler
    BL.pockets().forEach(([x, y], i) => {
      const mid = i % 3 === 1, r = mid ? 5 : 6.1; g.fillStyle = '#6d4a26'; g.beginPath(); g.arc(x, y, r + 1.9, 0, TAU); g.fill(); g.lineWidth = 0.6; g.strokeStyle = INK; g.stroke();
      g.strokeStyle = 'rgba(236,190,120,0.5)'; g.lineWidth = 0.35; g.setLineDash([1, 0.9]); g.beginPath(); g.arc(x, y, r + 1, 0, TAU); g.stroke(); g.setLineDash([]);
      const d = g.createRadialGradient(x, y + 1.4, 0.5, x, y, r); d.addColorStop(0, '#050302'); d.addColorStop(0.8, '#0d0806'); d.addColorStop(1, '#2a1a10'); g.fillStyle = d; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.lineWidth = 0.6; g.strokeStyle = INK; g.stroke();
    });
    // bantlar
    const cush = (p, top) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = top ? '#24573c' : '#2f6d4c'; g.fill(); g.lineWidth = 0.55; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(); g.beginPath(); g.moveTo(...p[0]); g.lineTo(...p[1]); g.lineWidth = 0.5; g.strokeStyle = 'rgba(210,235,190,0.4)'; g.stroke(); };
    for (const [y, o] of [[T, -1], [B, 1]]) { cush([[L + CG, y], [MX - SG, y], [MX - SG + 1.2, y + o * 5], [L + CG - 5.6, y + o * 5]], o < 0); cush([[MX + SG, y], [R - CG, y], [R - CG + 5.6, y + o * 5], [MX + SG - 1.2, y + o * 5]], o < 0); }
    for (const [x, o] of [[L, -1], [R, 1]]) cush([[x, T + CG], [x, B - CG], [x + o * 5, B - CG + 5.6], [x + o * 5, T + CG - 5.6]], o < 0);
    // sedef nişanlar
    const dia = (x, y) => { g.beginPath(); g.moveTo(x, y - 1.25); g.lineTo(x + 0.85, y); g.lineTo(x, y + 1.25); g.lineTo(x - 0.85, y); g.closePath(); g.fillStyle = '#ecd9a8'; g.fill(); g.lineWidth = 0.3; g.strokeStyle = INK; g.stroke(); };
    for (let k = 1; k < 8; k++) if (k !== 4) { const x = L + (R - L) * k / 8; dia(x, 3.7); dia(x, H - 3.7); } for (let k = 1; k < 4; k++) { const y = T + (B - T) * k / 4; dia(3.7, y); dia(W - 3.7, y); }
    return cv;
  },
  /* İstaka: ucu (0,0), geriye doğru uzanır */
  cue(g, len) {
    const w = (x) => 0.55 + x / len * 0.95, sh = (a, b, c) => { g.beginPath(); g.moveTo(a, -w(a)); g.lineTo(b, -w(b)); g.lineTo(b, w(b)); g.lineTo(a, w(a)); g.closePath(); g.fillStyle = c; g.fill(); };
    sh(0, len, '#c99a58'); sh(0, 1.2, '#35608a'); sh(1.2, 3.4, '#efe5cc'); sh(len * 0.56, len, '#5a2a18'); sh(len * 0.56, len * 0.575, '#d8b050'); sh(len * 0.7, len * 0.9, '#241510'); sh(len * 0.7, len * 0.706, '#d8b050'); sh(len * 0.9, len * 0.906, '#d8b050');
    g.fillStyle = 'rgba(255,240,205,0.42)'; g.beginPath(); g.moveTo(3.4, -0.36); g.lineTo(len, -w(len) * 0.62); g.lineTo(len, -w(len) * 0.25); g.lineTo(3.4, -0.1); g.fill();
    g.beginPath(); g.moveTo(0, -w(0)); g.lineTo(len, -w(len)); g.lineTo(len, w(len)); g.lineTo(0, w(0)); g.closePath(); g.lineWidth = 0.42; g.strokeStyle = '#1c110a'; g.stroke();
  },
  /* V: { g, w, h (css), q (piksel oranı), s (css/birim), ox, oy, tab } */
  draw(V, st) {
    const { g, q, s, ox, oy } = V, r = BL.r, R = Math.max(4, Math.round(r * s * q)), aim = st.phase === 'aim' || st.phase === 'ai';
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, V.cv.width, V.cv.height); g.drawImage(V.tab, Math.round(ox * q), Math.round(oy * q));
    const k = s * q, X = (x) => ox * q + x * k, Y = (y) => oy * q + y * k, unit = () => g.setTransform(k, 0, 0, k, ox * q, oy * q);
    unit(); g.fillStyle = 'rgba(6,12,6,0.36)';
    for (const b of st.balls) if (!b.in) { const dx = (b.x - BL.MX) * 0.012 + 0.7, dy = (b.y - BL.MY) * 0.02 + 1.1; g.beginPath(); g.ellipse(b.x + dx, b.y + dy, r * 1.02, r * 0.96, 0, 0, TAU); g.fill(); }
    const c = st.balls[0], ball = (b, x, y, z = 1, a = 1) => { this.ready(b); if (b.R !== R) this.paint(b, R); const N = b.cv.width * z; g.globalAlpha = a; g.drawImage(b.cv, X(x) - N / 2, Y(y) - N / 2, N, N); g.globalAlpha = 1; };
    g.setTransform(1, 0, 0, 1, 0, 0);
    for (const b of st.balls) if (b.in && b.pt > 0) { const t = b.pt / 0.24; ball(b, b.px + (b.x - b.px) * t * t, b.py + (b.y - b.py) * t * t, 0.72 + 0.28 * t, Math.min(1, t * 1.6)); }
    let H = null;
    if (aim && !c.in && !st.move) {
      H = BL.aimLine(st, st.ang); unit(); const ux = Math.cos(st.ang), uy = Math.sin(st.ang), me = st.phase === 'aim', bad = me && H.ball && !st.ok.includes(H.ball), ink = bad ? 'rgba(255,150,120,0.95)' : 'rgba(255,246,214,0.9)';
      g.lineCap = 'round'; g.strokeStyle = ink; g.lineWidth = 0.55; g.globalAlpha = me ? 1 : 0.35; g.setLineDash([2.2, 1.7]); g.beginPath(); g.moveTo(c.x + ux * (r + 0.8), c.y + uy * (r + 0.8)); g.lineTo(H.x - ux * r, H.y - uy * r); g.stroke(); g.setLineDash([]);
      g.beginPath(); g.arc(H.x, H.y, r - 0.2, 0, TAU); g.stroke();
      if (bad) { g.beginPath(); g.moveTo(H.x - 1.3, H.y - 1.3); g.lineTo(H.x + 1.3, H.y + 1.3); g.moveTo(H.x + 1.3, H.y - 1.3); g.lineTo(H.x - 1.3, H.y + 1.3); g.stroke(); }
      else if (H.ball && me) {
        const d = Math.hypot(H.ox, H.oy) || 1, nx = H.ox / d, ny = H.oy / d, cs = ux * nx + uy * ny; let ex = 12 + 34 * cs;
        const far = BL.aimLine({ balls: [c, ...st.balls.slice(1).filter(b => b !== H.ball)] }, Math.atan2(ny, nx), H.ball); ex = Math.min(ex, Math.max(4, Math.hypot(far.x - H.ball.x, far.y - H.ball.y)));
        g.lineWidth = 0.7; g.beginPath(); g.moveTo(H.ball.x + nx * (r + 0.4), H.ball.y + ny * (r + 0.4)); g.lineTo(H.ball.x + nx * ex, H.ball.y + ny * ex); g.stroke();
        const tx = ux - nx * cs, ty = uy - ny * cs, tl = Math.hypot(tx, ty); if (tl > 0.08) { g.globalAlpha = 0.6; g.lineWidth = 0.45; g.beginPath(); g.moveTo(H.x + tx / tl * r, H.y + ty / tl * r); g.lineTo(H.x + tx / tl * (r + 14 * tl), H.y + ty / tl * (r + 14 * tl)); g.stroke(); }
      }
      g.globalAlpha = 1; g.setTransform(1, 0, 0, 1, 0, 0);
    }
    for (const b of st.balls) if (!b.in) ball(b, b.x, b.y);
    // beyaz serbest: çevresinde dört ok
    if (st.phase === 'aim' && st.hand) {
      unit(); const p = r + 2.1 + Math.sin(performance.now() / 260) * 0.45; g.fillStyle = '#ffe6a0'; g.strokeStyle = '#1c110a'; g.lineWidth = 0.35;
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, x = c.x + Math.cos(a) * p, y = c.y + Math.sin(a) * p; g.beginPath(); g.moveTo(x + Math.cos(a) * 1.9, y + Math.sin(a) * 1.9); g.lineTo(x - Math.sin(a) * 1.5, y + Math.cos(a) * 1.5); g.lineTo(x + Math.sin(a) * 1.5, y - Math.cos(a) * 1.5); g.closePath(); g.fill(); g.stroke(); }
    }
    const hit = st.phase === 'roll' && st.cueT > 0;
    if ((aim && !c.in && !st.move) || hit) {
      const o = hit ? st.cue0 : c, d = hit ? -r * 0.4 : r + 1.4 + st.pull * 34; unit(); g.translate(o.x, o.y); g.rotate(st.ang + Math.PI); g.translate(0, -st.side * r * 0.62); if (hit) g.globalAlpha = Math.min(1, st.cueT * 6);
      g.save(); g.translate(d + 1.4, 1.6); g.globalAlpha *= 0.28; g.fillStyle = '#000'; g.fillRect(0, -0.9, 150, 1.9); g.restore(); g.translate(d, 0); this.cue(g, 150); g.globalAlpha = 1;
    }
    // parmakla nişanda büyüteç
    if (st.lens && H && H.ball) {
      const mx = X(H.x + H.ox / 2), my = Y(H.y + H.oy / 2), Q = 46 * q, z = 2.3, lx = (H.x < BL.MX ? V.w - 52 : 52) * q, ly = (H.y < BL.MY ? V.h - 52 : 52) * q;
      g.setTransform(1, 0, 0, 1, 0, 0); g.save(); g.beginPath(); g.arc(lx, ly, Q, 0, TAU); g.clip(); g.drawImage(V.cv, mx - Q / z, my - Q / z, Q * 2 / z, Q * 2 / z, lx - Q, ly - Q, Q * 2, Q * 2); g.restore();
      g.beginPath(); g.arc(lx, ly, Q, 0, TAU); g.lineWidth = 4 * q; g.strokeStyle = '#1c110a'; g.stroke(); g.lineWidth = 2 * q; g.strokeStyle = '#d8b050'; g.stroke();
    }
  },
  /* Falso göstergesi: beyazın arkadan görünüşü */
  face(cv, st) {
    const n = cv.width, g = cv.getContext('2d'), c = n / 2, R = Math.round(n * 0.45); g.clearRect(0, 0, n, n); if (!this.fb) { this.fb = BL.ball(0, 0, 0); this.fb.m = [0.8, 0.6, 0, -0.42, 0.56, 0.714, 0.4284, -0.5712, 0.7]; } if (this.fb.R !== R) this.paint(this.fb, R); g.drawImage(this.fb.cv, c - this.fb.cv.width / 2, c - this.fb.cv.width / 2);
    g.strokeStyle = 'rgba(40,24,12,0.35)'; g.lineWidth = n / 90; g.beginPath(); g.moveTo(c - R * 0.7, c); g.lineTo(c + R * 0.7, c); g.moveTo(c, c - R * 0.7); g.lineTo(c, c + R * 0.7); g.stroke();
    g.beginPath(); g.arc(c + st.side * R * 0.62, c - st.top * R * 0.62, R * 0.17, 0, TAU); g.fillStyle = '#35608a'; g.fill(); g.lineWidth = n / 50; g.strokeStyle = '#1c110a'; g.stroke();
  },
};

Object.assign(UI, {
  openBilliards(b) {
    const P = G.player, club = !b || b.type === 'club', bets = club ? BILLIARD_BETS : BILLIARD_SALOON, sex = chance(0.85) ? 'm' : 'f';
    const opp = { name: randomName(sex), sex, age: rndi(24, 63) }, first = opp.name.split(' ')[0];
    const st = { phase: 'bet', mode: G.settings.billiards === '7' ? '7' : '8', bet: bets.includes(G.settings.blBet) ? G.settings.blBet : bets[1], balls: [], potted: [], group: [null, null], score: [0, 0], turn: 0, ang: 0, pull: 0, top: 0, side: 0, brk: true, hand: false, move: false, ok: [], first: null, rail: false, snd: { click: 0, cush: 0, pot: 0 }, opp: opp.name, games: 0, quitT: 0, msgT: 0, cueT: 0, fast: 1, rollT: 0 };
    st.balls = BL.rack(st.mode);
    const el = this.gameTable('billiards', Tr('Bilardo'), `<div class="gt-seg"><button type="button" data-v="8">${Tr('8 Top')}</button><button type="button" data-v="7">${Tr('Kısa Oyun')}</button></div>`), main = el.querySelector('.gt-main'), bar = el.querySelector('.gt-bar');
    main.innerHTML = '<div class="bl-pw"><div class="bl-tr"><i></i><b></b></div></div><div class="bl-st"><canvas class="bl-cv"></canvas><div class="gt-msg"></div></div>';
    const plate = (i, n) => `<div class="bl-pl" data-p="${i}"><canvas class="pk-face" width="100" height="120"></canvas><div><b>${n}</b><span class="bl-left"></span></div></div>`;
    bar.innerHTML = `${plate(1, escapeHtml(opp.name))}${plate(0, Tr('Sen'))}<div class="bl-sp"><canvas width="168" height="168"></canvas></div><div class="bl-act"></div>`;
    const $ = (s) => el.querySelector(s), cv = $('.bl-cv'), msg = $('.gt-msg'), pw = $('.bl-pw'), tr = $('.bl-tr'), fill = $('.bl-tr i'), stick = $('.bl-tr b'), spin = $('.bl-sp canvas'), pls = [$('[data-p="0"]'), $('[data-p="1"]')], key = Cards.key;
    drawFace(pls[1].querySelector('canvas'), opp); try { Spr.portrait(pls[0].querySelector('canvas').getContext('2d'), 100, 120, P.look, P.age || 30); } catch (e) { /* çerçeve boş kalır */ }
    const V = { cv, g: cv.getContext('2d'), w: 0 };
    let sig = '', sigV = '', T = null, acc = 0;
    const fit = () => {
      const bx = cv.parentElement.getBoundingClientRect(), w = Math.round(bx.width / (this.zoomK || 1)), h = Math.round(bx.height / (this.zoomK || 1)), W = cv.parentElement.clientWidth || w, H = cv.parentElement.clientHeight || h; if (!W || !H || (W === V.w && H === V.h)) return;
      V.w = W; V.h = H; V.q = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(W * V.q); cv.height = Math.round(H * V.q); V.s = Math.min(W / BL.W, H / BL.H); V.ox = (W - BL.W * V.s) / 2; V.oy = (H - BL.H * V.s) / 2; V.tab = BLV.table(V.s * V.q); sigV = '';
    };
    const say = (t, s = 2.4, cls = '') => { this.setT(msg, t); msg.className = 'gt-msg ' + cls; st.msgT = t ? s : 0; };
    const live = () => st.phase !== 'bet' && st.phase !== 'over';
    const B = (a, t, c = '') => `<button type="button" class="pk-b ${c}" data-a="${a}">${t}</button>`;
    const hud = () => {
      const k = bets.indexOf(st.bet), h = st.phase === 'bet' || st.phase === 'over' ? `<div class="pk-ante">${B('n-', '−', k ? '' : 'off')}<span><small>${Tr('Bahis')}</small><b>${fmtMoney(st.bet)}</b></span>${B('n+', '+', k < bets.length - 1 ? '' : 'off')}</div>${B('go', key('confirm') + (st.games ? Tr('Yeni Oyun') : Tr('Başla')), 'pref big')}` : st.phase === 'aim' && st.hand ? B('hand', key('alt2') + (st.move ? Tr('Beyazı Bırak') : Tr('Beyazı Taşı')), st.move ? 'pref' : '') : '';
      if (h !== sig) { sig = h; $('.bl-act').innerHTML = h; }
      el.classList.toggle('playing', live());
      for (const e of el.querySelectorAll('.gt-seg button')) { e.classList.toggle('on', e.dataset.v === st.mode); e.disabled = live(); }
      this.setT($('.gt-cash'), fmtMoney(P.money));
      pls.forEach((e, i) => {
        e.classList.toggle('turn', live() && st.turn === i); e.classList.toggle('win', st.phase === 'over' && st.won === (i === 0));
        const dot = (n, on) => `<i class="${n > 8 ? 'st' : ''}${on ? '' : ' gone'}" style="--c:${BL.col(n)}"></i>`, g = st.group[i]; let s = '';
        if (st.mode === '7') for (let k = 0; k < BL.WIN; k++) s += `<i class="${k < st.score[i] ? '' : 'gone'}" style="--c:#e3b02c"></i>`;
        else if (g) { const own = st.balls.filter(q => !q.cue && !q.black && q.st === (g === 'st')).sort((a, c) => a.n - c.n); s = own.some(q => !q.in) ? own.map(q => dot(q.n, !q.in)).join('') : dot(8, true); }
        this.setT(e.querySelector('.bl-left'), s);
      });
    };
    const start = () => {
      if (!G.spend(st.bet)) { say(Tr('Bu bahse yetecek paran yok.')); Audio_.ui('error'); return; }
      Audio_.ui('cash'); st.games++;
      Object.assign(st, { phase: 'aim', balls: BL.rack(st.mode), potted: [], group: [null, null], score: [0, 0], turn: 0, brk: true, hand: false, move: false, won: null, quitT: 0 });
      ready(); st.ang = 0;
      say(G.settings.blTip ? '' : Input.device === 'touch' ? Tr('Nişan al, istakayı aşağı çekip bırak') : Tr('Basılı tutup geri çek, bırak'), 5);
    };
    /* sıra: nişan al ya da rakip düşünsün */
    const ready = () => {
      st.pull = st.top = st.side = 0; st.potted = []; st.first = null; st.rail = false; st.ok = BL.legal(st, st.turn); st.cueT = 0;
      if (st.turn === 1) { if (st.hand) { BL.aiPlace(st, 1); st.hand = false; } st.phase = 'ai'; T = { st, who: 1, t: 0, a0: st.ang }; }
      else { st.phase = 'aim'; const s = BL.shots(st, 0)[0], o = st.ok[0], c = st.balls[0]; if (st.hand && Input.device !== 'touch') st.move = true; if (!st.brk) { const q = s && s.ease > 0.2 ? st.balls.find(v => v.n === s.n) : o; if (q) st.ang = Math.atan2(q.y - c.y, q.x - c.x); } }
      hud();
    };
    const shoot = (pow) => {
      const c = st.balls[0]; st.cue0 = { x: c.x, y: c.y }; st.cueT = 0.22; BL.strike(c, st.ang, pow, st.top, st.side); st.pull = 0; st.phase = 'roll'; st.hand = st.move = false; st.fast = 1; st.rollT = 0; acc = 0; st.lens = false;
      if (st.turn === 0 && !G.settings.blTip) { G.settings.blTip = 1; G.saveSettings(); } if (st.msgT > 2) say('');
      Audio_.play('pool_hit', { vol: 0.35 + pow * 0.7, rate: 0.82 }); hud();
    };
    const settle = () => {
      const who = st.turn, r = BL.judge(st, st.ok);
      if (r.over) { finish(r.win); return; }
      if (st.potted.some(q => q.cue)) BL.respot(st);
      st.hand = !!r.foul;
      if (r.foul) say({ scratch: Tr('Faul: beyaz deliğe düştü'), none: Tr('Faul: hiçbir topa değmedi'), wrong: Tr('Faul: önce yanlış topa değdi') }[r.foul], 2.6, 'end');
      else if (r.took) say(who ? (r.took === 'st' ? Tr('Düz toplar senin') : Tr('Çizgili toplar senin')) : (r.took === 'st' ? Tr('Çizgili toplar senin') : Tr('Düz toplar senin')), 2.8, 'won');
      if (who === 1 && st.turn === 0 && !r.foul) Audio_.ui('move');
      ready();
    };
    const finish = (win) => {
      st.phase = 'over'; st.won = win; st.hand = st.move = false;
      if (win) { G.earn(st.bet * 2, Tr('Bilardo')); G.stat('billiardsWon', 1); say(Tr`Kazandın! ${fmtMoney(st.bet * 2)}`, 99, 'won'); }
      else { Audio_.ui('error'); G.qEvent('gambleLost'); say(Tr`${escapeHtml(first)} kazandı`, 99, 'end'); }
      hud();
    };
    const leave = () => {
      if (live()) { if (!(st.quitT > 0)) { st.quitT = 2.5; say(Tr('Kalkarsan bahsi kaybedersin. Kalkmak için yeniden bas.'), 2.5, 'end'); return; } finish(false); }
      if (st.games) G.advanceClock(st.games * 25);
      this.pop(m);
    };
    const pickBet = (d) => { const k = clamp(bets.indexOf(st.bet) + d, 0, bets.length - 1); if (bets[k] === st.bet) return; st.bet = bets[k]; G.settings.blBet = st.bet; G.saveSettings(); Audio_.play('chip'); hud(); };
    const setMode = (v) => { if (live() || v === st.mode) return; st.mode = v; G.settings.billiards = v; G.saveSettings(); st.phase = 'bet'; st.balls = BL.rack(v); st.group = [null, null]; st.score = [0, 0]; say(''); Audio_.ui('move'); hud(); };
    /* ---- fare ve dokunma ---- */
    const at = (e) => { const R = cv.getBoundingClientRect(); return [((e.clientX - R.left) / R.width * V.w - V.ox) / V.s, ((e.clientY - R.top) / R.height * V.h - V.oy) / V.s]; };
    const moveTo = (x, y) => { const c = st.balls[0], ox = c.x, oy = c.y; if (!BL.spot(st, c, x, y)) { if (Math.hypot(c.x - x, c.y - y) > 9) { c.x = ox; c.y = oy; } } c.R = c.R || 0; };
    let D = null;
    cv.addEventListener('pointerdown', (e) => {
      if (e.button) return; e.preventDefault(); if (st.phase === 'roll') { st.fast = 3; return; } if (st.phase !== 'aim') return;
      const [x, y] = at(e), c = st.balls[0], near = Math.hypot(x - c.x, y - c.y), touch = e.pointerType !== 'mouse';
      if (st.move && !touch) { moveTo(x, y); st.move = false; Audio_.ui('pick'); hud(); return; }
      try { cv.setPointerCapture(e.pointerId); } catch (_) { /* yapay olay */ }
      if (st.hand && near < (touch ? 13 : 5)) { D = { k: 'move', id: e.pointerId }; st.move = true; hud(); return; }
      D = touch ? { k: 'turn', id: e.pointerId, x, y, sx: e.clientX, sy: e.clientY, t: performance.now(), n: 0 } : { k: 'pull', id: e.pointerId, x, y };
    });
    cv.addEventListener('pointermove', (e) => {
      if (st.phase !== 'aim') return; const [x, y] = at(e), c = st.balls[0];
      if (!D) { if (e.pointerType === 'mouse' && !st.hold) { if (st.move) moveTo(x, y); else if (Math.hypot(x - c.x, y - c.y) > 3) st.ang = Math.atan2(y - c.y, x - c.x); } return; }
      if (e.pointerId !== D.id) return;
      if (D.k === 'move') moveTo(x, y);
      else if (D.k === 'pull') st.pull = clamp(((D.x - x) * Math.cos(st.ang) + (D.y - y) * Math.sin(st.ang)) / 52, 0, 1);
      else {
        // beyazın çevresinde dönen parmak kadar döner; yakında fazla sıçramasın
        D.n = Math.max(D.n, Math.hypot(e.clientX - D.sx, e.clientY - D.sy)); if (D.n < 6) return;
        const d = Math.max(34, Math.hypot(x - c.x, y - c.y)), tx = -(y - c.y) / (Math.hypot(x - c.x, y - c.y) || 1), ty = (x - c.x) / (Math.hypot(x - c.x, y - c.y) || 1);
        st.ang += ((x - D.x) * tx + (y - D.y) * ty) / d * 0.8; D.x = x; D.y = y; st.lens = true;
      }
    });
    const up = (e) => {
      if (!D || (e.pointerId !== undefined && e.pointerId !== D.id)) return; const d = D; D = null; st.lens = false; if (st.phase !== 'aim') return;
      if (d.k === 'move') { st.move = false; Audio_.ui('pick'); hud(); }
      else if (d.k === 'pull') { if (st.pull > 0.04 && e.type === 'pointerup') shoot(st.pull); else st.pull = 0; }
      else if (d.k === 'turn' && d.n < 6 && e.type === 'pointerup') { const c = st.balls[0]; let o = null, bd = 8; for (const q of st.balls) if (!q.cue && !q.in) { const v = Math.hypot(q.x - d.x, q.y - d.y); if (v < bd) { bd = v; o = q; } } const p = o || d; if (Math.hypot(p.x - c.x, p.y - c.y) > 5) { st.ang = Math.atan2(p.y - c.y, p.x - c.x); Audio_.ui('move'); } }
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', (e) => e.preventDefault());
    cv.addEventListener('wheel', (e) => { if (st.phase === 'aim') { e.preventDefault(); st.ang += Math.sign(e.deltaY) * 0.0025; } }, { passive: false });
    // güç: istakayı aşağı çek, bırak
    let pd = null; const pull = (e) => { const R = tr.getBoundingClientRect(); st.pull = clamp((e.clientY - pd.y) / (R.height * 0.72), 0, 1); };
    pw.addEventListener('pointerdown', (e) => { if (e.button || st.phase !== 'aim' || st.move) return; e.preventDefault(); try { pw.setPointerCapture(e.pointerId); } catch (_) { /* yapay olay */ } pd = { id: e.pointerId, y: e.clientY }; });
    pw.addEventListener('pointermove', (e) => { if (pd && pd.id === e.pointerId && st.phase === 'aim') pull(e); });
    for (const t of ['pointerup', 'pointercancel']) pw.addEventListener(t, (e) => { if (!pd || pd.id !== e.pointerId) return; pd = null; if (st.phase !== 'aim') return; if (t === 'pointerup' && st.pull > 0.04) shoot(st.pull); else st.pull = 0; });
    // falso
    let sd = false; const spinTo = (e) => { const R = spin.getBoundingClientRect(); let x = (e.clientX - R.left - R.width / 2) / (R.width * 0.28), y = (R.top + R.height / 2 - e.clientY) / (R.height * 0.28); const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } if (d < 0.18) x = y = 0; st.side = x; st.top = y; };
    spin.addEventListener('pointerdown', (e) => { if (st.phase !== 'aim') return; e.preventDefault(); sd = true; try { spin.setPointerCapture(e.pointerId); } catch (_) { /* yapay olay */ } spinTo(e); });
    spin.addEventListener('pointermove', (e) => { if (sd && st.phase === 'aim') spinTo(e); }); for (const t of ['pointerup', 'pointercancel']) spin.addEventListener(t, () => { sd = false; });
    el.addEventListener('click', (e) => {
      const v = e.target.closest('.gt-seg [data-v]'); if (v) { setMode(v.dataset.v); return; }
      const a = e.target.closest('[data-a]'); if (!a) return; const k = a.dataset.a;
      if (k === 'n-') pickBet(-1); else if (k === 'n+') pickBet(1); else if (k === 'go') start(); else if (k === 'hand') { st.move = !st.move; Audio_.ui('move'); hud(); }
    });
    const m = this.makeModal(el, { customInput: true, noFocus: true, onBack: leave }); m.billiards = st;
    let dev = Input.device, ramp = 0;
    m.update = (dt) => {
      const I = Input; fit(); if (dev !== I.device) { dev = I.device; sig = ''; hud(); }
      if (st.quitT > 0) st.quitT -= dt; if (st.msgT > 0 && (st.msgT -= dt) <= 0) say(''); if (st.cueT > 0) st.cueT -= dt;
      for (const q of st.balls) if (q.in && q.pt > 0) q.pt -= dt;
      if (st.phase === 'roll') {
        st.rollT += dt; const f = Math.max(st.fast, st.rollT > 3 ? 1.8 : 1), h = 1 / 360; acc = Math.min(acc + Math.min(dt, 0.05) * f, 0.16);
        while (acc >= h) { acc -= h; BL.step(st, h); }
        for (const q of st.balls) { if (q.in) { if (q.pt === undefined) q.pt = 0.24; } else { q.pt = undefined; BLV.spin(q, Math.min(dt, 0.05) * f); } }
        const S = st.snd; if (S.click > 14) Audio_.play('pool_hit', { vol: clamp(S.click / 300, 0.1, 1.1) }); if (S.cush > 40) Audio_.thud(clamp(S.cush / 1600, 0.03, 0.16)); if (S.pot) Audio_.play('pool_pot') || Audio_.thud(0.18); S.click = S.cush = S.pot = 0;
        if (!BL.moving(st)) settle();
      } else if (st.phase === 'ai' && T) {
        // rakip düşünür, nişanını yavaşça alır, istakayı geri çeker ve vurur
        T.t += dt; if (!T.go) { if (BL.think(T) && T.t > 0.45) { const s = T.best, z = BL.NOISE[clamp(bets.indexOf(st.bet) - (club ? 0 : 1), 0, 2)]; T.go = { ang: s.ang + (Math.random() + Math.random() + Math.random() - 1.5) * z * 1.6, pow: clamp(s.pow * rnd(0.94, 1.06), 0.06, 1), top: s.top || 0 }; T.t = 0; T.a0 = st.ang; } }
        else {
          const k = Math.min(1, T.t / 0.75); st.ang = T.a0 + angDiff(T.a0, T.go.ang) * (k * k * (3 - 2 * k)); st.pull = T.t > 0.9 ? Math.min(T.go.pow, (T.t - 0.9) * 1.7) : 0;
          if (T.t > 0.95 && st.pull >= T.go.pow) { st.ang = T.go.ang; st.top = T.go.top; const p = T.go.pow; T = null; shoot(p); }
        }
      }
      if (m.born < this.frame - 1 && this.top() === m) {
        if (I.pressed('back')) { if (st.hold || (D && D.k === 'pull')) { st.hold = false; D = null; st.pull = 0; st.cancel = true; } else { leave(); if (!m.alive) return; } }
        else if (st.phase === 'bet' || st.phase === 'over') { if (I.nav('left', dt)) pickBet(-1); if (I.nav('right', dt)) pickBet(1); if (I.pressed('tabL') || I.pressed('tabR')) setMode(st.mode === '8' ? '7' : '8'); else if (I.pressed('confirm')) start(); }
        else if (st.phase === 'roll') { if (I.pressed('confirm')) st.fast = 3; }
        else if (st.phase === 'aim') {
          const x = (I.down('right') ? 1 : 0) - (I.down('left') ? 1 : 0), y = (I.down('down') ? 1 : 0) - (I.down('up') ? 1 : 0), c = st.balls[0];
          if (st.hand && I.pressed('alt2')) { st.move = !st.move; hud(); }
          if (st.move) { if (x || y) moveTo(clamp(c.x + x * dt * 60, BL.L + BL.r, BL.R - BL.r), clamp(c.y + y * dt * 60, BL.T + BL.r, BL.B - BL.r)); if (I.pressed('confirm')) { st.move = false; hud(); } }
          else if (I.down('alt')) { st.side = clamp(st.side + x * dt * 1.8, -1, 1); st.top = clamp(st.top - y * dt * 1.8, -1, 1); const d = Math.hypot(st.side, st.top); if (d > 1) { st.side /= d; st.top /= d; } }
          else {
            ramp = x ? Math.min(1, ramp + dt * 0.9) : 0; if (x) st.ang += x * dt * (0.05 + ramp * ramp * 1.5); if (y) st.ang += y * dt * 0.04;
            if (I.pressed('confirm')) st.cancel = false;
            if (I.down('confirm') && !st.cancel) { st.hold = true; st.pull = Math.min(1, st.pull + dt * 0.8); } else if (st.hold) { st.hold = false; if (st.pull > 0.04) shoot(st.pull); else st.pull = 0; }
          }
        }
      }
      if (fill._p !== st.pull) { fill._p = st.pull; fill.style.height = st.pull * 72 + '%'; stick.style.transform = `translateY(${(st.pull * tr.clientHeight * 0.72).toFixed(1)}px)`; }
      if (spin._t !== st.top || spin._s !== st.side) { spin._t = st.top; spin._s = st.side; BLV.face(spin, st); }
      const c = st.balls[0], s = V.w && `${st.phase}|${st.ang}|${st.pull}|${st.side}|${c.x}|${c.y}|${st.move}|${st.lens}|${V.w}`;
      if (V.w && (s !== sigV || st.phase === 'roll' || st.cueT > 0 || (st.hand && st.phase === 'aim'))) { sigV = s; BLV.draw(V, st); }
    };
    this.push(m); hud(); fit(); if (V.w) BLV.draw(V, st);
  },
});
