'use strict';
/* ==========================================================
   FRONTIER'S END — kement ipi: ip fiziği (Verlet) ve çizimi
   İp, oyuncunun avucundan uçan ilmeğe ya da kementteki canlıya uzanan ROPE.N noktalı bir zincirdir. Noktalar
   yerçekimiyle sarkar, yere değince sürtünür; ip uzayamaz ama gevşeyebilir (tek yönlü uzunluk kısıtı): gevşekken
   yerde kıvrılır, çekilince düzleşip gerilir.
   El: ip oyuncunun avucundan çıkar. 3B'de modelin sağ elinden (js/view3d.js handOf, o karede), 2B'de ipi tutan kolun
   ucundan (holdLocal; Melez ve Klasik kol çizimi aynı yeri kullanır). Kol ipin yönüne uzanır, ip arkadaysa kol geride
   sürükler; nişanda el baş üstünde ilmeği çevirir, fırlatışta baş üstünden öne iner.
   İlmek: uçarken açık, yataya yakın bir halkadır; düğümü (ipin bağlandığı yer) arkadadır, yay çizerek hedefe iner.
   Değince gövdede sıkılır ve ip sargısı olur: insanda göğüste kolların üstünden iki sargı (kollar gövdeye bağlı),
   hayvanda boyunda halka. 3B'de sargılar canlının kemiğine bağlı modeldir (js/models3d.js buildRopeBind), 2B'de
   gövdeyi enine saran şeritler; ip sargının oyuncuya bakan yanına bağlanır (anchor). Iskalayınca ilmek yere düşer,
   ip ele geri sarılır.
   Yükseklik (z) yerden piksel: 3B'de gerçek yüksekliğiyle; 2B'de uçlar gerçek yerinde, aradaki noktalar uçları
   birleştiren çizgiye göre (sarkma, yay) kayar. Nişanda dönen ilmek 3B'de elin üstünde (2B'de Juice.throwOver).
   ========================================================== */
const ROPE = {
  N: 14, G: 520, DAMP: 0.97, IT: 10, FRIC: 0.5,
  HAND: 16, HAND_HI: 30, RIDE: 8,   // ipi tutan el (2B ip fiziği), nişanda baş üstündeki el, atlıyken ek yükseklik
  HOLD: 50,                          // yakalayınca ipin boyu (sürükleme kısıtı 44: yakındayken sarkar, çekince gerilir)
  ARC: 9, BACK: 0.5,                 // uçuşta ilmeğin yay yüksekliği; ıskalayınca ipin geri sarılma süresi (sn)
  LOOP: 6, TIGHT_T: 0.28,            // ilmek yarıçapı; gövdede sıkılma süresi
  SPIN_UP: 3,                        // 3B: nişanda dönen ilmek elin bu kadar üstünde
  ZK: 0.25,                          // 2B'de yükseklik izdüşümü
  // 2B'de ipi tutan kol: ipin yönü bu adımla nicemlenir (Melez sprite önbelleği); bu açıdan geride kalan ip sürüklenir;
  // elin omuzdan uzaklığı
  QA: 0.35, BACK_A: 1.9, REACH: 6.2,
  // 2B sargılar: yatan kişide göğüsteki sargının yeri (öne) ve yarı boyu; hayvanda boynun yeri (boyunun oranı)
  CHEST: 0.6, BAND: 4.4, NECK: 0.32,
};
const Rope = {
  make(a) { const P = []; for (let i = 0; i < ROPE.N; i++) P.push({ x: a.x, y: a.y, z: a.z, px: a.x, py: a.y, pz: a.z }); return { P }; },
  /* a: el ucu, b: öbür uç ({x, y, z}; null: boşta, kopmuş uç); len: ipin boyu */
  step(r, a, b, len, dt) {
    const P = r.P, n = P.length, seg = Math.max(0.3, len / (n - 1)), g = ROPE.G * dt * dt;
    const M = b ? n - 1 : n;   // [1, M) serbest noktalar
    for (let i = 1; i < M; i++) {
      const p = P[i], vx = (p.x - p.px) * ROPE.DAMP, vy = (p.y - p.py) * ROPE.DAMP, vz = (p.z - p.pz) * ROPE.DAMP;
      p.px = p.x; p.py = p.y; p.pz = p.z;
      p.x += vx; p.y += vy; p.z += vz - g;
    }
    const A = P[0], B = P[n - 1];
    A.x = A.px = a.x; A.y = A.py = a.y; A.z = A.pz = a.z;
    if (b) { B.x = B.px = b.x; B.y = B.py = b.y; B.z = B.pz = b.z; }
    for (let it = 0; it < ROPE.IT; it++) {
      for (let i = 0; i < n - 1; i++) {
        const p = P[i], q = P[i + 1], dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d <= seg || d < 1e-6) continue;   // gevşek: ip kısalabilir
        const wa = i === 0 ? 0 : 1, wb = i + 1 === M ? 0 : 1, w = wa + wb;
        if (!w) continue;
        const k = (d - seg) / d / w;
        if (wa) { p.x += dx * k; p.y += dy * k; p.z += dz * k; }
        if (wb) { q.x -= dx * k; q.y -= dy * k; q.z -= dz * k; }
      }
      for (let i = 1; i < M; i++) { const p = P[i]; if (p.z < 0.3) p.z = 0.3; }
    }
    // yere değen nokta sürtünür (yerde sürünen ip)
    for (let i = 1; i < M; i++) { const p = P[i]; if (p.z <= 0.31) { p.pz = p.z; p.px = p.x - (p.x - p.px) * ROPE.FRIC; p.py = p.y - (p.y - p.py) * ROPE.FRIC; } }
  },
  /* 3B'de bu karede çizilen modelden alınan yer (js/view3d.js: avuç, ip halkası); 3B kapalıysa ya da eskiyse null */
  fresh(o) { return o && typeof D3 !== 'undefined' && D3.on3D && D3.on3D() && Math.abs(G.t - o.t) < 0.3 ? o : null; },
  /* 2B'de ipi tutan elin yerel konumu: [ileri, sağa, yükseklik (ip fiziği), kol parçasının yüksekliği (Melez)].
     rel: ipin gövdeye göre yönü (sağa +); sw: fırlatışın kalanı (1 → 0: el baş üstünden öne iner). Melez'deki kol
     çizimi de bunu kullanır (aynı nicem): ip tam elden çıkar */
  holdLocal(rel, sw = 0) {
    const q = Math.round(clamp(rel, -Math.PI, Math.PI) / ROPE.QA) * ROPE.QA, s = sw > 0 ? Math.ceil(Math.min(1, sw) * 3) / 3 : 0, e = s * s;
    let hx, hy;
    if (Math.abs(q) > ROPE.BACK_A) { hx = -4.4; hy = 4.4; }   // ip arkada: el kalçanın arkasında, sürükler
    else { const r = clamp(q, -0.9, 1.3); hx = -0.2 + ROPE.REACH * Math.cos(r); hy = 3.7 + ROPE.REACH * Math.sin(r); }
    return [hx + (1.2 - hx) * e, hy + (2.4 - hy) * e, ROPE.HAND + (ROPE.HAND_HI - ROPE.HAND) * e, s > 0.5 ? 30 : 18.6];
  },
  /* ipi tutan el (dünyada): 3B'de modelin sağ avucu; 2B'de ipi tutan kolun ucu, nişanda baş üstü */
  hand(o) {
    const H = this.fresh(o._hand3D);
    if (H) return { x: H.x, y: H.y, z: H.z };
    const rel = o.ropeRel ? o.ropeRel() : null, c = Math.cos(o.ang || 0), s = Math.sin(o.ang || 0);
    let lx = 5, ly = 2.4, z = ROPE.HAND, x = o.x, y = o.y;
    if (rel !== null) { const h = this.holdLocal(rel, o.swing || 0); lx = h[0]; ly = h[1]; z = h[2]; }
    else if (o.aiming && o.aimKind && o.aimKind() === 'lasso') { lx = 1.2; ly = 2.4; z = ROPE.HAND_HI; }
    if (o.riding) { x -= Math.cos(o.riding.ang); y -= Math.sin(o.riding.ang); z += ROPE.RIDE; }   // binici eyerde biraz geride
    return { x: x + c * lx - s * ly, y: y + s * lx + c * ly, z };
  },
  /* ipin bağlandığı yer: 3B'de ip halkasının (canlının kemiğine bağlı) elden yana noktası; 2B'de yatan kişinin
     göğsündeki sargının oyuncuya bakan ucu, hayvanın boynu, arabacının oturağı. from: ipi tutan el (verilmezse oyuncunun) */
  anchor(e, from) {
    if (!e) return null;
    const R = this.fresh(e._ring3D);
    if (R) {
      const h = from || this.hand(G.player), dx = h.x - R.x, dy = h.y - R.y, dz = h.z - R.z;
      const th = Math.atan2(R.V[0] * dx + R.V[1] * dy + R.V[2] * dz, R.U[0] * dx + R.U[1] * dy + R.U[2] * dz), c = Math.cos(th), s = Math.sin(th);
      return { x: R.x + R.U[0] * c + R.V[0] * s, y: R.y + R.U[1] * c + R.V[1] * s, z: R.z + R.U[2] * c + R.V[2] * s };
    }
    if (e.kind === 'wagon' && e.seat) return { x: e.seat.x, y: e.seat.y, z: 14 };
    const c = Math.cos(e.ang || 0), s = Math.sin(e.ang || 0);
    if (e.kind === 'animal') {
      const k = ((e.def && e.def.len) || 8) * ROPE.NECK;
      return { x: e.x + c * k, y: e.y + s * k, z: Math.max(3, Math.min(12, (e.r || 4) * 1.4)) };
    }
    const down = e.state === 'lassoed' || e.state === 'tied' || e.state === 'downed' || e.dead;
    if (!down) return { x: e.x, y: e.y, z: 12 + (e.mounted ? ROPE.RIDE : 0) };
    const P = G.player, px = P.x - e.x, py = P.y - e.y, ly = clamp(-s * px + c * py, -ROPE.BAND, ROPE.BAND);
    return { x: e.x + c * ROPE.CHEST - s * ly, y: e.y + s * ROPE.CHEST + c * ly, z: 4 };
  },
  /* uçan ilmeğin düğümü (arkada, ip buraya bağlı) ve eğimi: uçuşun başında önü kalkık, sonunda hedefin üstüne iner */
  tilt(p) { return 0.22 - 0.4 * Math.min(1, p.t / (p.dur || 0.4)); },
  knot(p) {
    const a = Math.atan2(p.vy, p.vx), R = ROPE.LOOP;
    return { x: p.x - Math.cos(a) * R, y: p.y - Math.sin(a) * R, z: Math.max(0.4, (p.z || 8) - R * this.tilt(p)) };
  },

  /* ---------------- 2B çizim (Klasik ve Melez) ---------------- */
  // b0, b1: uçların taban yüksekliği (verilmezse uçların kendisi: uçlar tam yerinde çizilir)
  draw2D(ctx, r, b0, b1) {
    const P = r.P, n = P.length, K = ROPE.ZK, z0 = b0 !== undefined ? b0 : P[0].z, z1 = b1 !== undefined ? b1 : P[n - 1].z;
    const Y = (p, i) => p.y - (p.z - (z0 + (z1 - z0) * i / (n - 1))) * K;
    ctx.strokeStyle = 'rgba(30,20,10,0.24)'; ctx.lineWidth = 1.3;
    ctx.beginPath(); P.forEach((p, i) => i ? ctx.lineTo(p.x + 0.4, Y(p, i) + 0.7) : ctx.moveTo(p.x + 0.4, Y(p, i) + 0.7)); ctx.stroke();
    ctx.strokeStyle = '#c8a870'; ctx.lineWidth = 0.9;
    ctx.beginPath(); P.forEach((p, i) => i ? ctx.lineTo(p.x, Y(p, i)) : ctx.moveTo(p.x, Y(p, i))); ctx.stroke();
  },
  /* uçan ilmek (2B, üstten): açık halka, düğüm arkada; dy: yayın yüksekliği (ekranda yukarı) */
  fly2D(ctx, p, dy) {
    const a = Math.atan2(p.vy, p.vx), R = ROPE.LOOP, x = p.x, y = p.y - dy;
    ctx.strokeStyle = 'rgba(30,20,10,0.22)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(x + 0.4, y + 0.7, R, R * 0.86, a, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#c8a870'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.ellipse(x, y, R, R * 0.86, a, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#8a6a3a'; ctx.fillRect(x - Math.cos(a) * R - 0.7, y - Math.sin(a) * R - 0.7, 1.4, 1.4);
  },
  /* gövdeyi ya da boynu enine saran ip şeridi (2B, üstten): ang gövdenin yönü, w yarı boy */
  band2D(ctx, x, y, ang, w) {
    const px = -Math.sin(ang) * w, py = Math.cos(ang) * w;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(40,26,12,0.55)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(x - px, y - py); ctx.lineTo(x + px, y + py); ctx.stroke();
    ctx.strokeStyle = '#c8a870'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x - px, y - py); ctx.lineTo(x + px, y + py); ctx.stroke();
    ctx.lineCap = 'butt';
  },
  /* hayvanın boynundaki ilmek (bağlıysa arka bacaklarında da ip) */
  neck2D(ctx, a) {
    const d = a.def || {}, c = Math.cos(a.ang || 0), s = Math.sin(a.ang || 0), k = (d.len || 8) * ROPE.NECK, w = (d.wid || 3) * 0.5 + 0.6;
    this.band2D(ctx, a.x + c * k, a.y + s * k, a.ang || 0, w);
    if (a.state === 'tied') this.band2D(ctx, a.x - c * k * 0.6, a.y - s * k * 0.6, a.ang || 0, (d.wid || 3) * 0.55 + 0.4);
  },
  /* ilmek gövdede sıkılırken (2B): göğsün ya da boynun çevresinde daralan halka; f: kalan (1 → 0) */
  cinch2D(ctx, e, f) {
    const c = Math.cos(e.ang || 0), s = Math.sin(e.ang || 0), k = e.kind === 'animal' ? ((e.def && e.def.len) || 8) * ROPE.NECK : ROPE.CHEST;
    ctx.strokeStyle = '#c8a870'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.arc(e.x + c * k, e.y + s * k, 3.2 + f * (ROPE.LOOP - 1), 0, TAU); ctx.stroke();
  },

  /* ---------------- 3B çizim (js/view3d.js: ekran izdüşümü w2s, zemin yüksekliği fz) ---------------- */
  // ip; h0, h1 verilirse uçlar bu karedeki gerçek yerlerine (avuç, halka, düğüm) çekilir
  draw3D(c, r, w2s, fz, h0, h1) {
    const P = r.P, n = P.length, at = (i) => (i === 0 && h0) || (i === n - 1 && h1) || P[i];
    c.strokeStyle = 'rgba(30,20,10,0.3)'; c.lineWidth = 1.3;
    c.beginPath();
    for (let i = 0; i < n; i++) { const p = at(i), q = w2s(p.x, p.y, fz(p.x, p.y) + 0.2); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }
    c.stroke();
    c.strokeStyle = '#d0b078'; c.lineWidth = 1;
    c.beginPath();
    for (let i = 0; i < n; i++) { const p = at(i), q = w2s(p.x, p.y, fz(p.x, p.y) + p.z); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }
    c.stroke();
  },
  loop3D(c, x, y, z, R, spin, w2s, fz, tilt = 0.25) {
    const f = fz(x, y), N = 14;
    c.strokeStyle = '#d0b078'; c.lineWidth = 1.1;
    c.beginPath();
    for (let i = 0; i <= N; i++) {
      const a = spin + i / N * TAU, px = x + Math.cos(a) * R, py = y + Math.sin(a) * R, pz = f + z + Math.sin(a + spin * 0.5) * R * tilt;
      const q = w2s(px, py, pz);
      if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]);
    }
    c.stroke();
  },
  /* 3B halka (canlının ip halkası, e._ring3D): merkez ve yarı eksenler dünyada; s ölçek (sıkılırken 1'e iner) */
  ring3D(c, R, s, w2s, fz) {
    const f = fz(R.x, R.y), N = 20;
    c.strokeStyle = '#d0b078'; c.lineWidth = 1.1;
    c.beginPath();
    for (let i = 0; i <= N; i++) {
      const a = i / N * TAU, ca = Math.cos(a) * s, sa = Math.sin(a) * s;
      const q = w2s(R.x + R.U[0] * ca + R.V[0] * sa, R.y + R.U[1] * ca + R.V[1] * sa, f + R.z + R.U[2] * ca + R.V[2] * sa);
      if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]);
    }
    c.stroke();
  },
  /* 3B: uçan ilmek: açık, yataya yakın halka; düğüm arkada, hafifçe yalpalar */
  fly3D(c, p, w2s, fz) {
    const R = ROPE.LOOP, f = fz(p.x, p.y), a = Math.atan2(p.vy, p.vx), cf = Math.cos(a), sf = Math.sin(a), tl = this.tilt(p), w = Math.sin(p.t * 9) * 0.08, N = 18;
    c.strokeStyle = '#d0b078'; c.lineWidth = 1.1;
    c.beginPath();
    for (let i = 0; i <= N; i++) {
      const b = i / N * TAU, fw = Math.cos(b) * R, sd = Math.sin(b) * R, q = w2s(p.x + cf * fw - sf * sd, p.y + sf * fw + cf * sd, f + (p.z || 8) + fw * tl + sd * w);
      if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]);
    }
    c.stroke();
    const k = this.knot(p), q = w2s(k.x, k.y, fz(k.x, k.y) + k.z);
    c.fillStyle = '#8a6a3a'; c.fillRect(q[0] - 1, q[1] - 1, 2, 2);
  },
  /* 3B: nişanda baş üstünde dönen ilmek: el ilmeğin kenarında (kısa ip elden ilmeğe), ilmek elin biraz üstünde döner */
  overhead3D(c, P, w2s, fz) {
    const h = this.hand(P), a = G.t * 11, R = ROPE.LOOP + 0.5, z = h.z + ROPE.SPIN_UP, cx = h.x + Math.cos(a) * R, cy = h.y + Math.sin(a) * R, tl = 0.15;
    this.loop3D(c, cx, cy, z, R, a, w2s, fz, tl);
    const na = a + Math.PI, f = fz(cx, cy), q0 = w2s(h.x, h.y, fz(h.x, h.y) + h.z), q1 = w2s(cx + Math.cos(na) * R, cy + Math.sin(na) * R, f + z + Math.sin(na + a * 0.5) * R * tl);
    c.strokeStyle = '#d0b078'; c.lineWidth = 1; c.beginPath(); c.moveTo(q0[0], q0[1]); c.lineTo(q1[0], q1[1]); c.stroke();
  },
  /* 3B'de kementle ilgili her şey: nişandaki ilmek, uçan ilmek ve ipi, geri sarılan ip, kementteki canlıya uzanan ip
     (ip avuçtan çıkar, halkaya bağlanır; sargının kendisi model, js/view3d.js ropeBound) */
  // benzin hortumu: pompadan depoya sarkan kauçuk boru (js/fuel.js); araba yanaştığı yandan dolar
  hose3D(c, f, w2s, fz) {
    const w = f.w, p = f.p, a = w.bang, s = Math.sign((p.y - w.by) * Math.cos(a) - (p.x - w.bx) * Math.sin(a)) || 1, x1 = w.bx - Math.cos(a) * 7 - Math.sin(a) * 7 * s, y1 = w.by - Math.sin(a) * 7 + Math.cos(a) * 7 * s;
    const z0 = fz(p.x, p.y) + 11, z1 = fz(x1, y1) + 8, L = Math.hypot(x1 - p.x, y1 - p.y), sag = clamp(60 / (L + 6), 1.5, 7), N = 12, k = (u) => w2s(lerp(p.x, x1, u), lerp(p.y, y1, u), Math.max(fz(lerp(p.x, x1, u), lerp(p.y, y1, u)) + 0.4, lerp(z0, z1, u) - Math.sin(u * Math.PI) * sag));
    for (const [col, lw] of [['rgba(0,0,0,0.35)', 2.4], ['#241d1a', 1.5]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); for (let i = 0; i <= N; i++) { const q = k(i / N); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); } c.stroke(); }
  },
  all3D(c, g, w2s, fz) {
    if (g._fill) this.hose3D(c, g._fill, w2s, fz);
    const P = g.player, H = this.fresh(P._hand3D);
    let mine = false;
    for (const p of g.projs) {
      if (p.type === 'ropeend') { this.draw3D(c, p.rope, w2s, fz, this.anchor(p.e, p.rope.P[3])); continue; }
      if ((p.type !== 'lasso' && p.type !== 'lassoback') || !p.rope) continue;
      const own = p.owner === P;
      if (own) mine = true;
      if (p.type === 'lasso') { this.draw3D(c, p.rope, w2s, fz, own ? H : null, this.knot(p)); this.fly3D(c, p, w2s, fz); }
      else this.draw3D(c, p.rope, w2s, fz, own ? H : null);
    }
    if (P.aiming && !P.carry && P.aimKind() === 'lasso' && !(P.swing > 0) && !P.rope && !mine) this.overhead3D(c, P, w2s, fz);
    if (P.rope && P.ropeSim) {
      const e = P.rope, R = this.fresh(e._ring3D), A = this.anchor(e, H || undefined), k = Math.min(1, (P.ropeCatchT || 0) / ROPE.TIGHT_T);
      this.draw3D(c, P.ropeSim, w2s, fz, H, A);
      if (R) { if (k < 1) this.ring3D(c, R, 1 + (1 - k) * 0.9, w2s, fz); }   // ilmek gövdede sıkılıyor (sonra sargı modeli)
      else this.loop3D(c, A.x, A.y, A.z, ROPE.LOOP * (1 - 0.6 * k), 0.6, w2s, fz, 0.05);
    }
  },
};
